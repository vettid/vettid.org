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

// refCheck is a reference implementation of the release log check
// (VAULT-MESSAGING §11.10.1 "The check", steps 1–5, in order) that returns
// the check's own reason, or "" when the document passes. It exists to
// show that each vector fails for its intended reason and at no earlier
// step. Line 1 (the served signature and format) is checked first.
func refCheck(served []byte, c config, tlogs []rootTlog) string {
	var d servedDoc
	if strictJSON(served, &d) != nil {
		return "line1"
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
		return "line1"
	}
	r, s := new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])
	h := sha256.Sum256(append(append([]byte(manifestLabel), 0), manifest...))
	if !ecdsa.Verify(key, h[:], r, s) || s.Cmp(new(big.Int).Rsh(p256.Params().N, 1)) > 0 {
		return "line1"
	}
	var m struct {
		Serial int `json:"serial"`
	}
	if json.Unmarshal(manifest, &m) != nil {
		return "line1"
	}

	// 1. The serial.
	if m.Serial < c.FromSerial {
		return "serial_below_cutover"
	}
	// 2. The bundle.
	if d.Tlog == "" {
		return "tlog_missing"
	}
	raw, err := base64.StdEncoding.Strict().DecodeString(d.Tlog)
	if err != nil {
		return "bundle_malformed"
	}
	if len(raw) > 16384 {
		return "tlog_too_large"
	}
	var b protobundle.Bundle
	if strictProto.Unmarshal(raw, &b) != nil || b.MediaType != bundleMediaType || b.GetDsseEnvelope() == nil ||
		len(b.GetVerificationMaterial().GetTlogEntries()) != 1 || b.GetVerificationMaterial().GetPublicKey() == nil {
		return "bundle_malformed"
	}
	env := b.GetDsseEnvelope()
	if len(env.Payload) != 0 {
		return "payload_not_empty"
	}
	// 3. The envelope, with the payload restored.
	if env.PayloadType != payloadType {
		return "envelope_payload_type"
	}
	if len(env.Signatures) != 1 {
		return "envelope_signature_count"
	}
	esig := env.Signatures[0].Sig
	if !strictLowS(esig) {
		return "envelope_signature_encoding"
	}
	ph := sha256.Sum256(pae(env.PayloadType, manifest))
	if !ecdsa.VerifyASN1(key, ph[:], esig) {
		return "envelope_signature_invalid"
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
	if json.Unmarshal(body, &bd) != nil {
		return "entry_kind"
	}
	if bd.Kind != "dsse" {
		return "entry_kind"
	}
	if bd.APIVersion != "0.0.1" {
		return "entry_api_version"
	}
	if bd.Spec.PayloadHash.Algorithm != "sha256" || bd.Spec.PayloadHash.Value != hexSHA256(manifest) {
		return "body_payload_hash"
	}
	if len(bd.Spec.Signatures) != 1 {
		return "body_signature"
	}
	vpem, err := base64.StdEncoding.DecodeString(bd.Spec.Signatures[0].Verifier)
	blk, _ := pem.Decode(vpem)
	if err != nil || blk == nil || blk.Type != "PUBLIC KEY" || !bytes.Equal(blk.Bytes, keySPKI) {
		return "body_verifier"
	}
	bsig, err := base64.StdEncoding.DecodeString(bd.Spec.Signatures[0].Signature)
	if err != nil || !bytes.Equal(bsig, esig) {
		return "body_signature"
	}
	// 5. The log.
	var tl *rootTlog
	for i := range tlogs {
		if bytes.Equal(tlogs[i].LogID.KeyID, e.LogId.KeyId) {
			tl = &tlogs[i]
		}
	}
	if tl == nil {
		return "log_unknown"
	}
	if tl.BaseURL != c.LogBaseURL || tl.PublicKey.KeyDetails != "PKIX_ECDSA_P256_SHA_256" {
		return "log_not_accepted"
	}
	lk, _ := x509.ParsePKIXPublicKey(tl.PublicKey.RawBytes)
	logKey := lk.(*ecdsa.PublicKey)
	u, _ := url.Parse(tl.BaseURL)
	host := u.Host
	ip := e.InclusionProof
	leaf := rfc6962.DefaultHasher.HashLeaf(body)
	if ip.LogIndex < 0 || ip.TreeSize <= 0 || proof.VerifyInclusion(rfc6962.DefaultHasher, uint64(ip.LogIndex), uint64(ip.TreeSize), leaf, ip.Hashes, ip.RootHash) != nil {
		return "inclusion_proof"
	}
	text, sigs, ok := strings.Cut(ip.GetCheckpoint().GetEnvelope(), "\n\n")
	if !ok {
		return "checkpoint_malformed"
	}
	text += "\n"
	lines := strings.Split(strings.TrimSuffix(text, "\n"), "\n")
	if len(lines) < 3 {
		return "checkpoint_malformed"
	}
	for _, l := range lines[3:] {
		if l == "" {
			return "checkpoint_malformed"
		}
	}
	size, err := strconv.ParseUint(lines[1], 10, 64)
	cpRoot, err2 := base64.StdEncoding.Strict().DecodeString(lines[2])
	if err != nil || err2 != nil || len(cpRoot) != 32 {
		return "checkpoint_malformed"
	}
	if size != uint64(ip.TreeSize) || !bytes.Equal(cpRoot, ip.RootHash) {
		return "proof_checkpoint_mismatch"
	}
	var match [][]byte
	for _, l := range strings.Split(strings.TrimSuffix(sigs, "\n"), "\n") {
		rest, ok := strings.CutPrefix(l, "— ")
		if !ok {
			return "checkpoint_malformed"
		}
		name, sb, ok := strings.Cut(rest, " ")
		raw, err := base64.StdEncoding.DecodeString(sb)
		if !ok || err != nil || len(raw) < 5 {
			return "checkpoint_malformed"
		}
		if name == host && bytes.Equal(raw[:4], tl.LogID.KeyID[:4]) {
			match = append(match, raw[4:])
		}
	}
	switch {
	case len(match) == 0:
		return "checkpoint_no_signature"
	case len(match) > 1:
		return "checkpoint_duplicate_signature"
	}
	th := sha256.Sum256([]byte(text))
	if !ecdsa.VerifyASN1(logKey, th[:], match[0]) {
		return "checkpoint_no_signature"
	}
	if !regexp.MustCompile(`^` + regexp.QuoteMeta(host) + ` - [0-9]+$`).MatchString(lines[0]) {
		return "checkpoint_origin"
	}
	setMsg := jcs(map[string]any{
		"body":           base64.StdEncoding.EncodeToString(body),
		"integratedTime": e.IntegratedTime,
		"logID":          hex.EncodeToString(e.LogId.KeyId),
		"logIndex":       e.LogIndex,
	})
	sh := sha256.Sum256(setMsg)
	if e.InclusionPromise == nil || !ecdsa.VerifyASN1(logKey, sh[:], e.InclusionPromise.SignedEntryTimestamp) {
		return "set_invalid"
	}
	at := time.Unix(e.IntegratedTime, 0)
	if at.Before(tl.PublicKey.ValidFor.Start) || (tl.PublicKey.ValidFor.End != nil && at.After(*tl.PublicKey.ValidFor.End)) {
		return "log_key_not_valid"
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
	for _, v := range loadExpected(t) {
		b, err := os.ReadFile(filepath.Join(dir, v.File))
		if err != nil {
			t.Fatal(err)
		}
		got := refCheck(b, c, tlogs)
		want := ""
		if v.Reason != nil {
			want = *v.Reason
		}
		if got != want {
			t.Errorf("%s: reason %q, want %q", v.File, got, want)
		}
		if (v.Result == "pass") != (want == "") {
			t.Errorf("%s: result %s with reason %q", v.File, v.Result, want)
		}
		if v.Message != nil {
			msgs := map[string]string{}
			for _, r := range reasons {
				msgs[r.code] = r.msg
			}
			if msgs[want] != *v.Message {
				t.Errorf("%s: message %s, the reason's is %s", v.File, *v.Message, msgs[want])
			}
		}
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
			t.Fatalf("%s: %v", e.File, err)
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
		if err := verify.VerifySignature(sc, vc, tm); err != nil {
			t.Errorf("%s: sigstore-go refuses the envelope: %v", e.File, err)
		}
	}
}
