package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/asn1"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"io"
	"math/big"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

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

// refCheck is the check's own reason: the first rule broken, or "".
func refCheck(served []byte, c config, tlogs []rootTlog) string {
	if all := refCheckAll(served, c, tlogs); len(all) > 0 {
		return all[0]
	}
	return ""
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
			// sigstore-go already refuses these two while reading the bundle.
			if e.File != "mutation/entry-api-version.json" && e.File != "mutation/body-signature-url-safe.json" {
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

// `-verify` (check:manifest's offline check) gives each vector's reasons
// under the synthetic root, one result per document and root, and refuses
// a request or a root it cannot check against.
func TestVerifyCommand(t *testing.T) {
	c, _ := loadSetting(t)
	rootBytes, err := os.ReadFile(filepath.Join(dir, "synthetic", c.TrustedRoot))
	if err != nil {
		t.Fatal(err)
	}
	staging, err := os.ReadFile(filepath.Join("..", "..", "vault", "release-log", "staging", "trusted_root.json"))
	if err != nil {
		t.Fatal(err)
	}
	req := verifyRequest{BaseURL: c.LogBaseURL, FromSerial: c.FromSerial, ManifestKeys: []string{c.ManifestKeys[0].SPKI}, Roots: []namedFile{{"a", rootBytes}, {"b", rootBytes}}}
	want := map[string]string{}
	for _, v := range loadExpected(t) {
		b, err := os.ReadFile(filepath.Join(dir, v.File))
		if err != nil {
			t.Fatal(err)
		}
		req.Documents = append(req.Documents, namedFile{v.File, b})
		if v.Reason != nil {
			want[v.File] = *v.Reason
		}
	}
	run := func(r verifyRequest) ([]verifyResult, error) {
		in, _ := json.Marshal(r)
		var out bytes.Buffer
		if err := runVerify(bytes.NewReader(in), &out); err != nil {
			return nil, err
		}
		var res struct {
			Results []verifyResult `json:"results"`
		}
		if err := json.Unmarshal(out.Bytes(), &res); err != nil {
			t.Fatal(err)
		}
		return res.Results, nil
	}
	got, err := run(req)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2*len(req.Documents) {
		t.Errorf("%d results for %d documents and 2 roots", len(got), len(req.Documents))
	}
	for _, r := range got {
		if strings.Join(r.Reasons, ",") != want[r.Document] {
			t.Errorf("%s under %s: %q, want %q", r.Document, r.Root, r.Reasons, want[r.Document])
		}
	}
	for name, edit := range map[string]func(r *verifyRequest){
		"no documents": func(r *verifyRequest) { r.Documents = nil },
		"no roots":     func(r *verifyRequest) { r.Roots = nil },
		"no keys":      func(r *verifyRequest) { r.ManifestKeys = nil },
	} {
		r := req
		edit(&r)
		if _, err := run(r); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// A root that cannot be used is a result for its documents, not a failed run: it is in some commit, and only there.
	for name, edit := range map[string]func(r *verifyRequest){
		"a root without the log": func(r *verifyRequest) { r.Roots = []namedFile{{"staging", staging}} },
		"a root with an unknown member": func(r *verifyRequest) {
			r.Roots = []namedFile{{"x", bytes.Replace(rootBytes, []byte(`"mediaType"`), []byte(`"unknown": 1, "mediaType"`), 1)}}
		},
		"a root that is not a root": func(r *verifyRequest) { r.Roots = []namedFile{{"x", []byte("{")}} },
		"a logId not its key's": func(r *verifyRequest) {
			id := b64(sha256Of(t, r.ManifestKeys[0]))
			var tr map[string]any
			_ = json.Unmarshal(rootBytes, &tr)
			tr["tlogs"].([]any)[0].(map[string]any)["logId"] = map[string]any{"keyId": id}
			b, _ := json.Marshal(tr)
			r.Roots = []namedFile{{"x", b}}
		},
	} {
		r := req
		edit(&r)
		r.Roots = append(r.Roots, namedFile{"good", rootBytes})
		got, err := run(r)
		if err != nil || len(got) != 2*len(r.Documents) {
			t.Fatalf("%s: %d results, %v", name, len(got), err)
		}
		for _, x := range got {
			if x.Root != "good" && (len(x.Reasons) != 1 || !strings.HasPrefix(x.Reasons[0], "root_unusable: ")) {
				t.Errorf("%s: %s: %q", name, x.Document, x.Reasons)
			}
			if x.Root == "good" && strings.Join(x.Reasons, ",") != want[x.Document] {
				t.Errorf("%s: %s under the good root: %q", name, x.Document, x.Reasons)
			}
		}
	}
	// from_serial is used: the positive document's serial is below it.
	positive, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	r := req
	r.Documents, r.Roots = []namedFile{{"positive", positive}}, r.Roots[:1]
	for from, reasons := range map[int]string{manifestSerial: "", manifestSerial + 1: "serial_below_cutover"} {
		r.FromSerial = from
		if got, err := run(r); err != nil || strings.Join(got[0].Reasons, ",") != reasons {
			t.Errorf("from_serial %d: %q, %v", from, got, err)
		}
	}
}

func sha256Of(t *testing.T, s string) []byte {
	t.Helper()
	h := sha256.Sum256([]byte(s))
	return h[:]
}

// An entry without a proof or a log ID is refused, not a crash.
func TestEntryWithoutProofOrLogID(t *testing.T) {
	c, tlogs := loadSetting(t)
	good, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	for member, want := range map[string]string{"inclusionProof": "inclusion_proof", "logId": "log_unknown", "inclusionPromise": "set_invalid"} {
		var d servedDoc
		_ = json.Unmarshal(good, &d)
		raw, _ := base64.StdEncoding.DecodeString(d.Tlog)
		var b map[string]any
		_ = json.Unmarshal(raw, &b)
		delete(b["verificationMaterial"].(map[string]any)["tlogEntries"].([]any)[0].(map[string]any), member)
		nb, _ := json.Marshal(b)
		d.Tlog = base64.StdEncoding.EncodeToString(nb)
		doc, _ := json.Marshal(d)
		if got := strings.Join(refCheckAll(doc, c, tlogs), ","); got != want {
			t.Errorf("without %s: %q, want %q", member, got, want)
		}
	}
}

// Every rule of the check is held by a test: each edit of the positive
// vector breaks the rule (and, where the edit is under a signature or a
// hash, others too), and the check reports it.
func TestEachRuleIsReported(t *testing.T) {
	c, tlogs := loadSetting(t)
	k, _, err := loadKeys(dir)
	if err != nil {
		t.Fatal(err)
	}
	good, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	type m = map[string]any
	entry := func(b m) m { return b["verificationMaterial"].(m)["tlogEntries"].([]any)[0].(m) }
	envSigs := func(b m) []any { return b["dsseEnvelope"].(m)["signatures"].([]any) }
	bundle := func(f func(d *servedDoc, b m)) []byte {
		var d servedDoc
		_ = json.Unmarshal(good, &d)
		raw, _ := base64.StdEncoding.DecodeString(d.Tlog)
		var b m
		_ = json.Unmarshal(raw, &b)
		f(&d, b)
		nb, _ := json.Marshal(b)
		d.Tlog = base64.StdEncoding.EncodeToString(nb)
		out, _ := json.Marshal(d)
		return out
	}
	body := func(f func(x m)) []byte {
		return bundle(func(_ *servedDoc, b m) {
			raw, _ := base64.StdEncoding.DecodeString(entry(b)["canonicalizedBody"].(string))
			var x m
			_ = json.Unmarshal(raw, &x)
			f(x)
			entry(b)["canonicalizedBody"] = b64(jcs(x))
		})
	}
	spec := func(x m) m { return x["spec"].(m) }
	sig0 := func(x m) m { return spec(x)["signatures"].([]any)[0].(m) }
	doc := func(f func(d *servedDoc)) []byte { return bundle(func(d *servedDoc, _ m) { f(d) }) }
	highS := func(rs []byte) []byte {
		s := new(big.Int).Sub(p256.Params().N, new(big.Int).SetBytes(rs[32:]))
		return append(append([]byte{}, rs[:32]...), s.FillBytes(make([]byte, 32))...)
	}
	note := func(f func(text, sigs string) string) []byte {
		return bundle(func(_ *servedDoc, b m) {
			cp := entry(b)["inclusionProof"].(m)["checkpoint"].(m)
			text, sigs, _ := strings.Cut(cp["envelope"].(string), "\n\n")
			cp["envelope"] = f(text, sigs)
		})
	}
	manifest := manifestBytes()

	for _, v := range []struct {
		name, want string
		doc        []byte
	}{
		{"another member in the document", "line1", append(append([]byte{}, good[:len(good)-1]...), []byte(`,"x":1}`)...)},
		{"a key_id that is not pinned", "line1", doc(func(d *servedDoc) { d.KeyID = "0000000000000000" })},
		{"a sig by another key", "line1", doc(func(d *servedDoc) {
			d.Sig = b64(signP1363(k.unpinned, append(append([]byte(manifestLabel), 0), manifest...)))
		})},
		{"a sig over other bytes", "line1", doc(func(d *servedDoc) { d.Sig = b64(signP1363(k.manifest, manifest)) })},
		{"a high-s sig", "line1", doc(func(d *servedDoc) {
			raw, _ := base64.StdEncoding.DecodeString(d.Sig)
			d.Sig = b64(highS(raw))
		})},
		{"a sig of 63 bytes", "line1", doc(func(d *servedDoc) { d.Sig = b64(make([]byte, 63)) })},
		{"a sig of 65 bytes, s with a leading zero", "line1", doc(func(d *servedDoc) {
			raw, _ := base64.StdEncoding.DecodeString(d.Sig)
			d.Sig = b64(append(append(append([]byte{}, raw[:32]...), 0), raw[32:]...))
		})},
		{"a tlog that is not base64", "bundle_malformed", func() []byte {
			var d servedDoc
			_ = json.Unmarshal(good, &d)
			d.Tlog = "*" + d.Tlog
			b, _ := json.Marshal(d)
			return b
		}()},
		{"no tlog", "tlog_missing", func() []byte {
			var d servedDoc
			_ = json.Unmarshal(good, &d)
			d.Tlog = ""
			b, _ := json.Marshal(d)
			return b
		}()},
		{"a tlog over the limit", "tlog_too_large", note(func(text, sigs string) string { return text + strings.Repeat("\nx", 9000) + "\n\n" + sigs })},
		{"a certificate in place of the key", "bundle_malformed", bundle(func(_ *servedDoc, b m) {
			vm := b["verificationMaterial"].(m)
			delete(vm, "publicKey")
			vm["certificate"] = m{"rawBytes": "AA=="}
		})},
		{"two entries", "bundle_malformed", bundle(func(_ *servedDoc, b m) {
			vm := b["verificationMaterial"].(m)
			vm["tlogEntries"] = append(vm["tlogEntries"].([]any), entry(b))
		})},
		{"two envelope signatures", "envelope_signature_count", bundle(func(_ *servedDoc, b m) {
			b["dsseEnvelope"].(m)["signatures"] = append(envSigs(b), envSigs(b)[0])
		})},
		{"a high-s envelope signature", "envelope_signature_encoding", bundle(func(_ *servedDoc, b m) {
			envSigs(b)[0].(m)["sig"] = b64(signDERHighS(k.manifest, pae(payloadType, manifest)))
		})},
		{"an envelope signature with a byte after it", "envelope_signature_encoding", bundle(func(_ *servedDoc, b m) {
			envSigs(b)[0].(m)["sig"] = b64(append(signDER(k.manifest, pae(payloadType, manifest)), 0))
		})},
		{"a hashedrekord body", "entry_kind", body(func(x m) { x["kind"] = "hashedrekord" })},
		{"another payloadHash", "body_payload_hash", body(func(x m) { spec(x)["payloadHash"].(m)["value"] = strings.Repeat("0", 64) })},
		{"another payloadHash algorithm", "body_payload_hash", body(func(x m) { spec(x)["payloadHash"].(m)["algorithm"] = "sha512" })},
		{"two body signatures", "body_signature", body(func(x m) { spec(x)["signatures"] = append(spec(x)["signatures"].([]any), sig0(x)) })},
		{"another body signature", "body_signature", body(func(x m) { sig0(x)["signature"] = b64(signDER(k.manifest, []byte("x"))) })},
		{"a body signature with a line break in its base64", "body_signature", body(func(x m) {
			s := sig0(x)["signature"].(string)
			sig0(x)["signature"] = s[:8] + "\n" + s[8:]
		})},
		{"a verifier with a line break in its base64", "body_verifier", body(func(x m) {
			s := sig0(x)["verifier"].(string)
			sig0(x)["verifier"] = s[:8] + "\n" + s[8:]
		})},
		{"a verifier that is another key", "body_verifier", body(func(x m) { sig0(x)["verifier"] = b64(publicPEM(k.unpinned)) })},
		{"a verifier that is a CERTIFICATE block", "body_verifier", body(func(x m) {
			sig0(x)["verifier"] = b64(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: spkiDER(k.manifest)}))
		})},
		{"a note without its blank line", "checkpoint_malformed", note(func(text, sigs string) string { return text + "\n" + sigs })},
		{"a note of two lines", "checkpoint_malformed", note(func(text, sigs string) string {
			return strings.Join(strings.Split(text, "\n")[:2], "\n") + "\n\n" + sigs
		})},
		{"a signature line that is none", "checkpoint_malformed", note(func(text, sigs string) string { return text + "\n\n" + sigs + "x\n" })},
	} {
		got := refCheckAll(v.doc, c, tlogs)
		found := false
		for _, r := range got {
			found = found || r == v.want
		}
		if !found {
			t.Errorf("%s: %q, want %s among them", v.name, got, v.want)
		}
	}
}

// A log ID that both sides lack, or that is no SHA-256, matches nothing.
func TestLogIDMustBeASHA256(t *testing.T) {
	c, tlogs := loadSetting(t)
	good, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	for name, id := range map[string][]byte{"none": nil, "two bytes": {1, 2}} {
		var d servedDoc
		_ = json.Unmarshal(good, &d)
		raw, _ := base64.StdEncoding.DecodeString(d.Tlog)
		var b map[string]any
		_ = json.Unmarshal(raw, &b)
		e := b["verificationMaterial"].(map[string]any)["tlogEntries"].([]any)[0].(map[string]any)
		delete(e, "logId")
		if id != nil {
			e["logId"] = map[string]any{"keyId": b64(id)}
		}
		nb, _ := json.Marshal(b)
		d.Tlog = b64(nb)
		doc, _ := json.Marshal(d)
		ts := append([]rootTlog{}, tlogs...)
		ts[0].LogID.KeyID = id
		if got := refCheckAll(doc, c, ts); strings.Join(got, ",") != "log_unknown" {
			t.Errorf("%s: %q", name, got)
		}
	}
}

// `-verify` refuses a request it does not understand in full.
func TestVerifyRequestIsStrict(t *testing.T) {
	c, _ := loadSetting(t)
	rootBytes, err := os.ReadFile(filepath.Join(dir, "synthetic", c.TrustedRoot))
	if err != nil {
		t.Fatal(err)
	}
	good, err := os.ReadFile(filepath.Join(dir, "mutation", "positive.json"))
	if err != nil {
		t.Fatal(err)
	}
	p384, err := ecdsa.GenerateKey(elliptic.P384(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der384, _ := x509.MarshalPKIXPublicKey(&p384.PublicKey)
	req := func(f func(r map[string]any)) string {
		r := map[string]any{"base_url": c.LogBaseURL, "from_serial": c.FromSerial, "manifest_keys": []string{c.ManifestKeys[0].SPKI},
			"documents": []namedFile{{"d", good}}, "roots": []namedFile{{"r", rootBytes}}}
		f(r)
		b, _ := json.Marshal(r)
		return string(b)
	}
	if err := runVerify(strings.NewReader(req(func(map[string]any) {})), io.Discard); err != nil {
		t.Fatal(err)
	}
	for name, v := range map[string]struct{ in, want string }{
		"an unknown member": {req(func(r map[string]any) { r["x"] = 1 }), "unknown field"},
		"trailing data":     {req(func(map[string]any) {}) + " {}", "trailing data"},
		"no base_url":       {req(func(r map[string]any) { delete(r, "base_url") }), "the request needs"},
		"from_serial 0":     {req(func(r map[string]any) { r["from_serial"] = 0 }), "the request needs"},
		"a key in loose base64": {req(func(r map[string]any) {
			r["manifest_keys"] = []string{strings.Replace(c.ManifestKeys[0].SPKI, "w==", "x==", 1)}
		}), "a manifest key"},
		"a key that is no key": {req(func(r map[string]any) { r["manifest_keys"] = []string{"AAAA"} }), "a manifest key"},
		"a P-384 key":          {req(func(r map[string]any) { r["manifest_keys"] = []string{b64(der384)} }), "not ECDSA P-256"},
	} {
		err := runVerify(strings.NewReader(v.in), io.Discard)
		if err == nil || !strings.Contains(err.Error(), v.want) {
			t.Errorf("%s: %v, want %q", name, err, v.want)
		}
	}
}
