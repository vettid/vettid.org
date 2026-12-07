package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/asn1"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"math/big"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	protobundle "github.com/sigstore/protobuf-specs/gen/pb-go/bundle/v1"
	"github.com/sigstore/sigstore-go/pkg/bundle"
	"github.com/sigstore/sigstore-go/pkg/root"
	"github.com/sigstore/sigstore-go/pkg/verify"
	"github.com/sigstore/sigstore/pkg/signature"
	"github.com/transparency-dev/merkle/proof"
	"github.com/transparency-dev/merkle/rfc6962"
)

var dir = filepath.Join("..", "..", "testdata", "release-log")

// Two builds from the same keys are byte-identical, and equal what is
// committed.
func TestDeterministic(t *testing.T) {
	k, priv, err := loadKeys(dir)
	if err != nil {
		t.Fatal(err)
	}
	a, b := generate(k, priv), generate(k, priv)
	for p := range a {
		if !bytes.Equal(a[p], b[p]) {
			t.Errorf("%s differs between two runs", p)
		}
	}
	if err := verifyDir(dir, a, priv); err != nil {
		t.Error(err)
	}
}

// The committed staging root parses as a TrustedRoot and lists the v1
// staging log (VAULT-RELEASES §7.1).
func TestStagingRoot(t *testing.T) {
	b, err := os.ReadFile(filepath.Join("..", "..", "vault", "release-log", "staging", "trusted_root.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := parseTrustedRoot(b); err != nil {
		t.Fatal(err)
	}
	if !bytes.Contains(b, []byte(`"baseUrl": "https://rekor.sigstage.dev"`)) {
		t.Error("the staging root does not list https://rekor.sigstage.dev")
	}
}

type config struct {
	TrustedRoot  string            `json:"trusted_root"`
	LogBaseURL   string            `json:"log_base_url"`
	FromSerial   int               `json:"from_serial"`
	ManifestKeys []manifestKeyJSON `json:"manifest_keys"`
}

type rootTlog struct {
	BaseURL   string `json:"baseUrl"`
	PublicKey struct {
		RawBytes   []byte `json:"rawBytes"`
		KeyDetails string `json:"keyDetails"`
		ValidFor   struct {
			Start time.Time  `json:"start"`
			End   *time.Time `json:"end"`
		} `json:"validFor"`
	} `json:"publicKey"`
	LogID struct {
		KeyID []byte `json:"keyId"`
	} `json:"logId"`
}

func loadSetting(t *testing.T) (config, []rootTlog) {
	t.Helper()
	var c config
	b, err := os.ReadFile(filepath.Join(dir, "synthetic", "config.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(b, &c); err != nil {
		t.Fatal(err)
	}
	var r struct {
		Tlogs []rootTlog `json:"tlogs"`
	}
	rb, err := os.ReadFile(filepath.Join(dir, "synthetic", c.TrustedRoot))
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(rb, &r); err != nil {
		t.Fatal(err)
	}
	return c, r.Tlogs
}

// refCheckAll is a reference implementation of the release log check
// (VAULT-MESSAGING §11.10.1 "The check", steps 1–5) that collects every
// rule a document breaks, in the check's order, rather than stopping at
// the first: a vector whose set is exactly {its reason} has a single fault,
// so no app can pass it by failing another rule first. Where a rule cannot
// be evaluated (its input does not parse), it reports that and skips the
// rules that need the input. Line 1 (the served signature and format) is
// checked first, and stops.
func refCheckAll(served []byte, c config, tlogs []rootTlog) []string {
	var out []string
	fail := func(r string) {
		for _, x := range out {
			if x == r {
				return
			}
		}
		out = append(out, r)
	}
	var d servedDoc
	if strictJSON(served, &d) != nil {
		return []string{"line1"}
	}
	manifest, err1 := base64.StdEncoding.Strict().DecodeString(d.Manifest)
	sig, err2 := base64.StdEncoding.Strict().DecodeString(d.Sig)
	var key *ecdsa.PublicKey
	var keySPKI []byte
	for _, mk := range c.ManifestKeys {
		if mk.KeyID == d.KeyID {
			keySPKI, _ = base64.StdEncoding.DecodeString(mk.SPKI)
			pk, _ := x509.ParsePKIXPublicKey(keySPKI)
			key, _ = pk.(*ecdsa.PublicKey)
		}
	}
	if err1 != nil || err2 != nil || len(sig) != 64 || key == nil {
		return []string{"line1"}
	}
	r, s := new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])
	h := sha256.Sum256(append(append([]byte(manifestLabel), 0), manifest...))
	if !ecdsa.Verify(key, h[:], r, s) || s.Cmp(new(big.Int).Rsh(p256.Params().N, 1)) > 0 {
		return []string{"line1"}
	}
	var m struct {
		Serial int `json:"serial"`
	}
	if json.Unmarshal(manifest, &m) != nil {
		return []string{"line1"}
	}

	// 1. The serial.
	if m.Serial < c.FromSerial {
		fail("serial_below_cutover")
	}
	// 2. The bundle.
	if d.Tlog == "" {
		fail("tlog_missing")
		return out
	}
	raw, err := base64.StdEncoding.Strict().DecodeString(d.Tlog)
	if err != nil {
		fail("bundle_malformed")
		return out
	}
	if len(raw) > 16384 {
		fail("tlog_too_large")
	}
	var b protobundle.Bundle
	if strictProto.Unmarshal(raw, &b) != nil || b.GetDsseEnvelope() == nil || len(b.GetVerificationMaterial().GetTlogEntries()) != 1 {
		fail("bundle_malformed")
		return out
	}
	if b.MediaType != bundleMediaType || b.GetVerificationMaterial().GetPublicKey() == nil {
		fail("bundle_malformed")
	}
	env := b.GetDsseEnvelope()
	if len(env.Payload) != 0 {
		fail("payload_not_empty")
	}
	// 3. The envelope, with the payload restored.
	if env.PayloadType != payloadType {
		fail("envelope_payload_type")
	}
	var esig []byte
	if len(env.Signatures) != 1 {
		fail("envelope_signature_count")
	}
	if len(env.Signatures) > 0 {
		esig = env.Signatures[0].Sig
		if !strictLowS(esig) {
			fail("envelope_signature_encoding")
		}
		ph := sha256.Sum256(pae(env.PayloadType, manifest))
		if !ecdsa.VerifyASN1(key, ph[:], esig) {
			fail("envelope_signature_invalid")
		}
	}
	// 4. The entry is this envelope.
	e := b.GetVerificationMaterial().GetTlogEntries()[0]
	body := e.CanonicalizedBody
	var bd struct {
		APIVersion string `json:"apiVersion"`
		Kind       string `json:"kind"`
		Spec       struct {
			PayloadHash struct {
				Algorithm string `json:"algorithm"`
				Value     string `json:"value"`
			} `json:"payloadHash"`
			Signatures []struct {
				Signature string `json:"signature"`
				Verifier  string `json:"verifier"`
			} `json:"signatures"`
		} `json:"spec"`
	}
	if json.Unmarshal(body, &bd) != nil || bd.Kind != "dsse" {
		fail("entry_kind")
	} else {
		if bd.APIVersion != "0.0.1" {
			fail("entry_api_version")
		}
		if bd.Spec.PayloadHash.Algorithm != "sha256" || bd.Spec.PayloadHash.Value != hexSHA256(manifest) {
			fail("body_payload_hash")
		}
		if len(bd.Spec.Signatures) != 1 {
			fail("body_signature")
		}
		if len(bd.Spec.Signatures) > 0 {
			vpem, err := base64.StdEncoding.DecodeString(bd.Spec.Signatures[0].Verifier)
			blk, _ := pem.Decode(vpem)
			if err != nil || blk == nil || blk.Type != "PUBLIC KEY" || !bytes.Equal(blk.Bytes, keySPKI) {
				fail("body_verifier")
			}
			bsig, err := base64.StdEncoding.DecodeString(bd.Spec.Signatures[0].Signature)
			if err != nil || !bytes.Equal(bsig, esig) {
				fail("body_signature")
			}
		}
	}
	// 5. The log. A log the root lists for another host is refused, and
	// its entry is still checked under that log's key and host, so its
	// other rules are shown to hold.
	var tl *rootTlog
	for i := range tlogs {
		if bytes.Equal(tlogs[i].LogID.KeyID, e.LogId.KeyId) {
			tl = &tlogs[i]
		}
	}
	if tl == nil {
		fail("log_unknown")
		return out
	}
	if tl.BaseURL != c.LogBaseURL || tl.PublicKey.KeyDetails != "PKIX_ECDSA_P256_SHA_256" {
		fail("log_not_accepted")
	}
	lk, err := x509.ParsePKIXPublicKey(tl.PublicKey.RawBytes)
	logKey, ok := lk.(*ecdsa.PublicKey)
	if err != nil || !ok {
		return out
	}
	u, _ := url.Parse(tl.BaseURL)
	host := u.Host
	ip := e.InclusionProof
	leaf := rfc6962.DefaultHasher.HashLeaf(body)
	if ip.LogIndex < 0 || ip.TreeSize <= 0 || proof.VerifyInclusion(rfc6962.DefaultHasher, uint64(ip.LogIndex), uint64(ip.TreeSize), leaf, ip.Hashes, ip.RootHash) != nil {
		fail("inclusion_proof")
	}
	checkpoint(ip.GetCheckpoint().GetEnvelope(), host, tl.LogID.KeyID[:4], logKey, uint64(ip.TreeSize), ip.RootHash, fail)
	setMsg := jcs(map[string]any{
		"body":           base64.StdEncoding.EncodeToString(body),
		"integratedTime": e.IntegratedTime,
		"logID":          hex.EncodeToString(e.LogId.KeyId),
		"logIndex":       e.LogIndex,
	})
	sh := sha256.Sum256(setMsg)
	if e.InclusionPromise == nil || !ecdsa.VerifyASN1(logKey, sh[:], e.InclusionPromise.SignedEntryTimestamp) {
		fail("set_invalid")
	}
	at := time.Unix(e.IntegratedTime, 0)
	if at.Before(tl.PublicKey.ValidFor.Start) || (tl.PublicKey.ValidFor.End != nil && at.After(*tl.PublicKey.ValidFor.End)) {
		fail("log_key_not_valid")
	}
	return out
}

// checkpoint checks the signed note against the proof's size and root and
// the log's host, note key ID and key, reporting every rule it breaks.
func checkpoint(note, host string, noteKeyID []byte, logKey *ecdsa.PublicKey, size uint64, root []byte, fail func(string)) {
	text, sigs, ok := strings.Cut(note, "\n\n")
	if !ok {
		fail("checkpoint_malformed")
		return
	}
	text += "\n"
	lines := strings.Split(strings.TrimSuffix(text, "\n"), "\n")
	if len(lines) < 3 {
		fail("checkpoint_malformed")
		return
	}
	for _, l := range lines[3:] {
		if l == "" {
			fail("checkpoint_malformed")
		}
	}
	// The size and the root are compared each where it parses: one
	// malformed line does not hide a mismatch in the other.
	cpSize, err := strconv.ParseUint(lines[1], 10, 64)
	sizeOK := err == nil && strconv.FormatUint(cpSize, 10) == lines[1]
	cpRoot, err := base64.StdEncoding.Strict().DecodeString(lines[2])
	rootOK := err == nil && len(cpRoot) == 32
	if !sizeOK || !rootOK {
		fail("checkpoint_malformed")
	}
	if (sizeOK && cpSize != size) || (rootOK && !bytes.Equal(cpRoot, root)) {
		fail("proof_checkpoint_mismatch")
	}
	var match [][]byte
	for _, l := range strings.Split(strings.TrimSuffix(sigs, "\n"), "\n") {
		rest, ok := strings.CutPrefix(l, "— ")
		name, sb, ok2 := strings.Cut(rest, " ")
		raw, err := base64.StdEncoding.DecodeString(sb)
		if !ok || !ok2 || err != nil || len(raw) < 5 {
			fail("checkpoint_malformed")
			continue
		}
		if name == host && bytes.Equal(raw[:4], noteKeyID) {
			match = append(match, raw[4:])
		}
	}
	if len(match) == 0 {
		fail("checkpoint_no_signature")
	}
	if len(match) > 1 {
		fail("checkpoint_duplicate_signature")
	}
	// Every matching line is verified, so two lines are refused for being
	// two, and a bad one among them shows too.
	th := sha256.Sum256([]byte(text))
	for _, sig := range match {
		if !ecdsa.VerifyASN1(logKey, th[:], sig) {
			fail("checkpoint_no_signature")
		}
	}
	if !regexp.MustCompile(`^` + regexp.QuoteMeta(host) + ` - [0-9]+$`).MatchString(lines[0]) {
		fail("checkpoint_origin")
	}
}

// refCheck is the check's own reason: the first rule broken, or "".
func refCheck(served []byte, c config, tlogs []rootTlog) string {
	if all := refCheckAll(served, c, tlogs); len(all) > 0 {
		return all[0]
	}
	return ""
}

// strictLowS: strict DER (it re-encodes to the same bytes) and s ≤ n/2.
func strictLowS(der []byte) bool {
	var s ecdsaSig
	rest, err := asn1.Unmarshal(der, &s)
	if err != nil || len(rest) != 0 || s.R.Sign() <= 0 || s.S.Sign() <= 0 {
		return false
	}
	re, err := asn1.Marshal(s)
	return err == nil && bytes.Equal(re, der) && s.S.Cmp(new(big.Int).Rsh(p256.Params().N, 1)) <= 0
}

func loadExpected(t *testing.T) []expectedJSON {
	t.Helper()
	var e struct {
		Vectors []expectedJSON `json:"vectors"`
	}
	b, err := os.ReadFile(filepath.Join(dir, "mutation", "expected.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(b, &e); err != nil {
		t.Fatal(err)
	}
	if len(e.Vectors) != len(vectors) {
		t.Fatalf("%d vectors in expected.json, %d in the generator", len(e.Vectors), len(vectors))
	}
	return e.Vectors
}

// Each vector gives its expected reason under the reference check.
func TestReferenceCheck(t *testing.T) {
	c, tlogs := loadSetting(t)
	msgs := map[string]string{}
	for _, r := range reasons {
		msgs[r.code] = r.msg
	}
	for _, v := range loadExpected(t) {
		b, err := os.ReadFile(filepath.Join(dir, v.File))
		if err != nil {
			t.Fatal(err)
		}
		want := []string{}
		if v.Reason != nil {
			want = []string{*v.Reason}
		}
		// The single-fault property: the vector breaks exactly its rule.
		got := refCheckAll(b, c, tlogs)
		if got == nil {
			got = []string{}
		}
		if strings.Join(got, ",") != strings.Join(want, ",") {
			t.Errorf("%s: breaks %q, want exactly %q", v.File, got, want)
		}
		if (v.Result == "pass") != (len(want) == 0) {
			t.Errorf("%s: result %s with reason %q", v.File, v.Result, want)
		}
		if len(want) > 0 && (len(v.Acceptable) == 0 || v.Acceptable[0] != want[0]) {
			t.Errorf("%s: acceptable_reasons %q do not start with the reason", v.File, v.Acceptable)
		}
		if v.Message != nil {
			for _, r := range v.Acceptable {
				if msgs[r] != *v.Message {
					t.Errorf("%s: message %s, reason %s's is %s", v.File, *v.Message, r, msgs[r])
				}
			}
		}
	}
}

// The single-fault check is not vacuous: a vector with a second fault is
// seen as two.
func TestSingleFaultCatchesTwoFaults(t *testing.T) {
	c, tlogs := loadSetting(t)
	k, _, err := loadKeys(dir)
	if err != nil {
		t.Fatal(err)
	}
	got := refCheckAll(served(k, mutation{origin: otherHost + " - 7", setIndexDelta: 1}), c, tlogs)
	if strings.Join(got, ",") != "checkpoint_origin,set_invalid" {
		t.Errorf("two faults: %q", got)
	}
}

// What SOURCE.md and the vectors claim of the entries' indices and proofs.
func TestEntryShape(t *testing.T) {
	for _, v := range loadExpected(t) {
		raw, err := os.ReadFile(filepath.Join(dir, v.File))
		if err != nil {
			t.Fatal(err)
		}
		b, err := parseServed(raw)
		if err != nil {
			t.Fatal(err)
		}
		e := b.GetVerificationMaterial().GetTlogEntries()[0]
		// The global logIndex is not the proof's index (a later shard).
		if e.LogIndex == e.InclusionProof.LogIndex {
			t.Errorf("%s: the global logIndex equals the proof's index", v.File)
		}
		ip := e.InclusionProof
		leaf := rfc6962.DefaultHasher.HashLeaf(e.CanonicalizedBody)

		// High s on the log's signatures in log-signatures-high-s only; low s
		// on every envelope signature.
		highS := v.File == "mutation/log-signatures-high-s.json"
		for _, ls := range logSignatures(t, ip.Checkpoint.Envelope, e.InclusionPromise.SignedEntryTimestamp) {
			if isHighS(t, ls) != highS {
				t.Errorf("%s: a log signature's s is high: %v, want %v", v.File, !highS, highS)
			}
		}
		env := b.GetDsseEnvelope()
		for _, es := range env.Signatures {
			if isHighS(t, es.Sig) {
				t.Errorf("%s: an envelope signature has a high s", v.File)
			}
		}
		// keyid and hint are set in envelope-keyid-and-hint only.
		hasKeyidHint := env.Signatures[0].Keyid != "" && b.GetVerificationMaterial().GetPublicKey().GetHint() != ""
		noKeyidHint := env.Signatures[0].Keyid == "" && b.GetVerificationMaterial().GetPublicKey().GetHint() == ""
		if v.File == "mutation/envelope-keyid-and-hint.json" {
			if !hasKeyidHint {
				t.Errorf("%s: no keyid or no hint", v.File)
			}
		} else if !noKeyidHint {
			t.Errorf("%s: a keyid or a hint", v.File)
		}
		// entry-api-version's body and kindVersion are both 0.0.2.
		wantVersion := "0.0.1"
		if v.File == "mutation/entry-api-version.json" {
			wantVersion = "0.0.2"
		}
		var bd struct {
			APIVersion string `json:"apiVersion"`
		}
		_ = json.Unmarshal(e.CanonicalizedBody, &bd)
		if bd.APIVersion != wantVersion || e.KindVersion.Version != wantVersion || e.KindVersion.Kind != "dsse" {
			t.Errorf("%s: body apiVersion %s, kindVersion %s %s, want dsse %s", v.File, bd.APIVersion, e.KindVersion.Kind, e.KindVersion.Version, wantVersion)
		}
		if v.File == "mutation/proof-other-size.json" {
			// The same path also verifies at the checkpoint's size (7), so an
			// app that ignores the proof's own size passes inclusion and must
			// still refuse the mismatch.
			lines := strings.Split(ip.Checkpoint.Envelope, "\n")
			size, _ := strconv.ParseUint(lines[1], 10, 64)
			if size == uint64(ip.TreeSize) {
				t.Fatal("proof-other-size: the checkpoint's size is the proof's")
			}
			if err := proof.VerifyInclusion(rfc6962.DefaultHasher, uint64(ip.LogIndex), size, leaf, ip.Hashes, ip.RootHash); err != nil {
				t.Errorf("proof-other-size: the path does not verify at the checkpoint's size: %v", err)
			}
		}
	}
}

// logSignatures returns the DER signatures of a checkpoint's signature
// lines (after the 4-byte key ID) and the SET.
func logSignatures(t *testing.T, note string, set []byte) [][]byte {
	t.Helper()
	_, sigs, _ := strings.Cut(note, "\n\n")
	out := [][]byte{set}
	for _, l := range strings.Split(strings.TrimSuffix(sigs, "\n"), "\n") {
		f := strings.Fields(l)
		raw, err := base64.StdEncoding.DecodeString(f[len(f)-1])
		if err != nil || len(raw) < 5 {
			t.Fatalf("signature line %q", l)
		}
		out = append(out, raw[4:])
	}
	return out
}

func isHighS(t *testing.T, der []byte) bool {
	t.Helper()
	var sig ecdsaSig
	if rest, err := asn1.Unmarshal(der, &sig); err != nil || len(rest) != 0 {
		t.Fatalf("not DER: %x", der)
	}
	return sig.S.Cmp(new(big.Int).Rsh(p256.Params().N, 1)) > 0
}

// Two matching lines with either or both broken: refused as two, and as
// unverified, since every matching line is verified (mutants A11, both
// broken, and A11-firstonly, which verifies only the first line).
func TestTwoSignatureLinesOneOrBothBroken(t *testing.T) {
	c, tlogs := loadSetting(t)
	raw, err := os.ReadFile(filepath.Join(dir, "mutation", "checkpoint-two-signatures.json"))
	if err != nil {
		t.Fatal(err)
	}
	for name, broken := range map[string][]bool{"both": {true, true}, "second": {false, true}, "first": {true, false}} {
		var d servedDoc
		_ = json.Unmarshal(raw, &d)
		braw, _ := base64.StdEncoding.DecodeString(d.Tlog)
		var b map[string]any
		_ = json.Unmarshal(braw, &b)
		cp := b["verificationMaterial"].(map[string]any)["tlogEntries"].([]any)[0].(map[string]any)["inclusionProof"].(map[string]any)["checkpoint"].(map[string]any)
		text, sigs, _ := strings.Cut(cp["envelope"].(string), "\n\n")
		var lines []string
		for i, l := range strings.Split(strings.TrimSuffix(sigs, "\n"), "\n") {
			if broken[i] {
				f := strings.Fields(l)
				sb, _ := base64.StdEncoding.DecodeString(f[len(f)-1])
				sb[len(sb)-1] ^= 1 // breaks the DER signature's last byte
				f[len(f)-1] = base64.StdEncoding.EncodeToString(sb)
				l = strings.Join(f, " ")
			}
			lines = append(lines, l)
		}
		cp["envelope"] = text + "\n\n" + strings.Join(lines, "\n") + "\n"
		nb, _ := json.Marshal(b)
		d.Tlog = base64.StdEncoding.EncodeToString(nb)
		doc, _ := json.Marshal(d)
		if got := strings.Join(refCheckAll(doc, c, tlogs), ","); got != "checkpoint_duplicate_signature,checkpoint_no_signature" {
			t.Errorf("%s broken: %q", name, got)
		}
	}
}

// checkpoint() directly: a malformed size line with another root reports
// both, so one malformed line does not hide a mismatch in the other
// (mutant N1-elseif).
func TestCheckpointMalformedSizeAndOtherRoot(t *testing.T) {
	k, _, err := loadKeys(dir)
	if err != nil {
		t.Fatal(err)
	}
	root := sha256.Sum256([]byte("a root"))
	other := sha256.Sum256([]byte("another root"))
	text := testHost + " - 7\neight\n" + b64(other[:]) + "\n"
	line := "\u2014 " + testHost + " " + b64(append(append([]byte{}, logIDOf(k.log)[:4]...), signDER(k.log, []byte(text))...)) + "\n"
	var got []string
	checkpoint(text+"\n"+line, testHost, logIDOf(k.log)[:4], &k.log.PublicKey, treeSize, root[:], func(r string) { got = append(got, r) })
	if strings.Join(got, ",") != "checkpoint_malformed,proof_checkpoint_mismatch" {
		t.Errorf("malformed size and another root: %q", got)
	}
	// A malformed root with another size reports both too.
	got = nil
	text = testHost + " - 7\n7\nnot-a-root\n"
	line = "\u2014 " + testHost + " " + b64(append(append([]byte{}, logIDOf(k.log)[:4]...), signDER(k.log, []byte(text))...)) + "\n"
	checkpoint(text+"\n"+line, testHost, logIDOf(k.log)[:4], &k.log.PublicKey, treeSize, root[:], func(r string) { got = append(got, r) })
	if strings.Join(got, ",") != "checkpoint_malformed,proof_checkpoint_mismatch" {
		t.Errorf("malformed root and another size: %q", got)
	}
	// And the size alone: malformed only.
	got = nil
	text = testHost + " - 7\neight\n" + b64(root[:]) + "\n"
	line = "\u2014 " + testHost + " " + b64(append(append([]byte{}, logIDOf(k.log)[:4]...), signDER(k.log, []byte(text))...)) + "\n"
	checkpoint(text+"\n"+line, testHost, logIDOf(k.log)[:4], &k.log.PublicKey, treeSize, root[:], func(r string) { got = append(got, r) })
	if strings.Join(got, ",") != "checkpoint_malformed" {
		t.Errorf("malformed size, same root: %q", got)
	}
}

// entry-other-host's only fault is its host: its checkpoint and SET verify
// under the other log's key (refCheckAll checks them under the listed
// log's key, and finds only log_not_accepted); here directly too.
func TestOtherHostEntryValidUnderItsLog(t *testing.T) {
	c, tlogs := loadSetting(t)
	raw, err := os.ReadFile(filepath.Join(dir, "mutation", "entry-other-host.json"))
	if err != nil {
		t.Fatal(err)
	}
	cc := c
	cc.LogBaseURL = "https://" + otherHost
	if got := refCheckAll(raw, cc, tlogs); len(got) != 0 {
		t.Errorf("with the other host as the channel's, it breaks %q", got)
	}
}

// The reference check is not vacuous: breaking the positive vector at
// each step gives that step's reason.
func TestReferenceCheckRefuses(t *testing.T) {
	c, tlogs := loadSetting(t)
	good, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	edit := func(f func(d *servedDoc, b map[string]any)) []byte {
		var d servedDoc
		_ = json.Unmarshal(good, &d)
		raw, _ := base64.StdEncoding.DecodeString(d.Tlog)
		var b map[string]any
		_ = json.Unmarshal(raw, &b)
		f(&d, b)
		nb, _ := json.Marshal(b)
		d.Tlog = base64.StdEncoding.EncodeToString(nb)
		out, _ := json.Marshal(d)
		return out
	}
	entry := func(b map[string]any) map[string]any {
		return b["verificationMaterial"].(map[string]any)["tlogEntries"].([]any)[0].(map[string]any)
	}
	flip := func(s string) string {
		raw, _ := base64.StdEncoding.DecodeString(s)
		raw[len(raw)/2] ^= 1
		return base64.StdEncoding.EncodeToString(raw)
	}
	for want, doc := range map[string][]byte{
		"serial_below_cutover": good, // with C above the serial, below
		"payload_not_empty":    edit(func(d *servedDoc, b map[string]any) { b["dsseEnvelope"].(map[string]any)["payload"] = d.Manifest }),
		"envelope_signature_invalid": edit(func(_ *servedDoc, b map[string]any) {
			// a strict, low-s DER signature by another key over other bytes
			b["dsseEnvelope"].(map[string]any)["signatures"].([]any)[0].(map[string]any)["sig"] = entry(b)["inclusionPromise"].(map[string]any)["signedEntryTimestamp"]
		}),
		"log_unknown": edit(func(_ *servedDoc, b map[string]any) {
			entry(b)["logId"] = map[string]any{"keyId": flip(entry(b)["logId"].(map[string]any)["keyId"].(string))}
		}),
		"inclusion_proof": edit(func(_ *servedDoc, b map[string]any) {
			p := entry(b)["inclusionProof"].(map[string]any)
			p["logIndex"] = "5"
		}),
		"set_invalid": edit(func(_ *servedDoc, b map[string]any) {
			entry(b)["inclusionPromise"] = map[string]any{"signedEntryTimestamp": flip(entry(b)["inclusionPromise"].(map[string]any)["signedEntryTimestamp"].(string))}
		}),
		"bundle_malformed": edit(func(_ *servedDoc, b map[string]any) { b["mediaType"] = "application/vnd.dev.sigstore.bundle.v0.2+json" }),
	} {
		cc := c
		if want == "serial_below_cutover" {
			cc.FromSerial = manifestSerial + 1
		}
		if got := refCheck(doc, cc, tlogs); got != want {
			t.Errorf("%s: got %q", want, got)
		}
	}
}

// The failing vectors whose rule sigstore-go's tlog check also applies.
var sigstoreRefuses = map[string]bool{
	"mutation/checkpoint-unpinned-key.json":   true,
	"mutation/set-other-log-index.json":       true,
	"mutation/set-other-integrated-time.json": true,
	"mutation/set-other-log-id.json":          true,
	"mutation/set-other-body.json":            true,
	"mutation/proof-other-root.json":          true,
	"mutation/log-key-expired.json":           true,
}

// sigstore-go, an independent verifier, accepts the passing vectors under
// the synthetic root: the formats (bundle, body, proof, checkpoint, SET)
// are what Sigstore's own client reads.
func TestSigstoreGoAcceptsPassingVectors(t *testing.T) {
	c, _ := loadSetting(t)
	tr, err := root.NewTrustedRootFromPath(filepath.Join(dir, "synthetic", c.TrustedRoot))
	if err != nil {
		t.Fatal(err)
	}
	spki, _ := base64.StdEncoding.DecodeString(c.ManifestKeys[0].SPKI)
	pk, _ := x509.ParsePKIXPublicKey(spki)
	ver, err := signature.LoadVerifier(pk, 5 /* crypto.SHA256 */)
	if err != nil {
		t.Fatal(err)
	}
	keys := root.NewTrustedPublicKeyMaterial(func(string) (root.TimeConstrainedVerifier, error) {
		return root.NewExpiringKey(ver, time.Time{}, time.Time{}), nil
	})
	tm := root.TrustedMaterialCollection{tr, keys}
	for _, e := range loadExpected(t) {
		raw, err := os.ReadFile(filepath.Join(dir, e.File))
		if err != nil {
			t.Fatal(err)
		}
		var d servedDoc
		_ = json.Unmarshal(raw, &d)
		pb, err := parseServed(raw)
		if err != nil {
			t.Fatal(err)
		}
		pb.GetDsseEnvelope().Payload, _ = base64.StdEncoding.DecodeString(d.Manifest) // the app restores the payload
		b, err := bundle.NewBundle(pb)
		if err != nil {
			// sigstore-go refuses an entry of an apiVersion it lacks while
			// reading the bundle.
			if e.File != "mutation/entry-api-version.json" {
				t.Errorf("%s: %v", e.File, err)
			}
			continue
		}
		// The log's part: body, inclusion proof, checkpoint and SET, under
		// the root's log key (sigstore-go's full Verify needs an in-toto
		// payload, which this envelope is not).
		_, err = verify.VerifyTlogEntry(b, tm, 1, true)
		if sigstoreRefuses[e.File] {
			// A vector whose failure sigstore-go also checks: it agrees.
			if err == nil {
				t.Errorf("%s: sigstore-go accepts the entry", e.File)
			}
			continue
		}
		if e.Result != "pass" {
			// sigstore-go does not check this vector's rule (the origin,
			// duplicate note signatures, the proof's size against the
			// checkpoint's, the payload type, the channel's host).
			continue
		}
		if err != nil {
			t.Errorf("%s: sigstore-go refuses the entry: %v", e.File, err)
		}
		// The envelope's signature over PAE under the manifest key.
		sc, err := b.SignatureContent()
		if err != nil {
			t.Fatal(err)
		}
		vc, err := b.VerificationContent()
		if err != nil {
			t.Fatal(err)
		}
		if e.File == "mutation/envelope-keyid-and-hint.json" {
			// sigstore-go matches an envelope signature's keyid with the
			// verifier's; the check ignores keyid (VAULT-MESSAGING §11.10.1).
			continue
		}
		if err := verify.VerifySignature(sc, vc, tm); err != nil {
			t.Errorf("%s: sigstore-go refuses the envelope: %v", e.File, err)
		}
	}
}
