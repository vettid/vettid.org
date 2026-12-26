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
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	protobundle "github.com/sigstore/protobuf-specs/gen/pb-go/bundle/v1"
	"github.com/transparency-dev/merkle/proof"
	"github.com/transparency-dev/merkle/rfc6962"
)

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

// refCheckAll is a reference implementation of the release log check
// (VAULT-MESSAGING §11.10.1 "The check", steps 1–5) that collects every
// rule a document breaks, in the check's order, rather than stopping at
// the first: a vector whose set is exactly {its reason} has a single fault,
// so no app can pass it by failing another rule first. Where a rule cannot
// be evaluated (its input does not parse), it reports that and skips the
// rules that need the input. Line 1 (the served signature and format) is
// checked first, and stops. The vectors' tests use it, and `-verify`
// (below), which check:manifest runs on the committed served documents.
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
			vpem, err := canonical64(bd.Spec.Signatures[0].Verifier)
			blk, _ := pem.Decode(vpem)
			if err != nil || blk == nil || blk.Type != "PUBLIC KEY" || !bytes.Equal(blk.Bytes, keySPKI) {
				fail("body_verifier")
			}
			bsig, err := canonical64(bd.Spec.Signatures[0].Signature)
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
		// A log ID is a SHA-256; an absent one on both sides is no match.
		if id := e.GetLogId().GetKeyId(); len(id) == sha256.Size && bytes.Equal(tlogs[i].LogID.KeyID, id) {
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
	if ip == nil {
		fail("inclusion_proof")
		return out
	}
	leaf := rfc6962.DefaultHasher.HashLeaf(body)
	if ip.LogIndex < 0 || ip.TreeSize <= 0 || proof.VerifyInclusion(rfc6962.DefaultHasher, uint64(ip.LogIndex), uint64(ip.TreeSize), leaf, ip.Hashes, ip.RootHash) != nil {
		fail("inclusion_proof")
	}
	checkpoint(ip.GetCheckpoint().GetEnvelope(), host, tl.LogID.KeyID[:4], logKey, uint64(ip.TreeSize), ip.RootHash, fail)
	setMsg := jcs(map[string]any{
		"body":           base64.StdEncoding.EncodeToString(body),
		"integratedTime": e.IntegratedTime,
		"logID":          hex.EncodeToString(tl.LogID.KeyID),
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

// verifyRequest is what `-verify` reads from standard input: the served
// documents, the channel's TrustedRoots, its log's baseUrl, its cutover
// serial and its pinned manifest keys (SPKI, base64).
type verifyRequest struct {
	BaseURL      string      `json:"base_url"`
	FromSerial   int         `json:"from_serial"`
	ManifestKeys []string    `json:"manifest_keys"`
	Documents    []namedFile `json:"documents"`
	Roots        []namedFile `json:"roots"`
}

type namedFile struct {
	Name  string `json:"name"`
	Bytes []byte `json:"bytes"`
}

// verifyResult is one document under one root: the rules it breaks, none
// when it passes.
type verifyResult struct {
	Document string   `json:"document"`
	Root     string   `json:"root"`
	Reasons  []string `json:"reasons"`
}

// runVerify checks every document of the request offline, as an app does
// (VAULT-MESSAGING §11.10.1 "The check"), against every root (VAULT-RELEASES
// §7.1 "The trusted roots"), and writes one result per pair. The caller
// (scripts/vault/release-record.ts) refuses an answer that lacks a pair.
func runVerify(in io.Reader, out io.Writer) error {
	b, err := io.ReadAll(in)
	if err != nil {
		return err
	}
	var req verifyRequest
	if err := strictJSON(b, &req); err != nil {
		return fmt.Errorf("the request: %w", err)
	}
	if req.BaseURL == "" || req.FromSerial < 1 || len(req.ManifestKeys) == 0 || len(req.Documents) == 0 || len(req.Roots) == 0 {
		return errors.New("the request needs base_url, from_serial, manifest_keys, documents and roots")
	}
	c := config{LogBaseURL: req.BaseURL, FromSerial: req.FromSerial}
	for _, k := range req.ManifestKeys {
		der, err := base64.StdEncoding.Strict().DecodeString(k)
		if err != nil {
			return fmt.Errorf("a manifest key: %w", err)
		}
		pk, err := x509.ParsePKIXPublicKey(der)
		if err != nil {
			return fmt.Errorf("a manifest key: %w", err)
		}
		if ek, ok := pk.(*ecdsa.PublicKey); !ok || ek.Curve != p256 {
			return errors.New("a manifest key is not ECDSA P-256")
		}
		c.ManifestKeys = append(c.ManifestKeys, manifestKeyJSON{hexSHA256(der)[:16], k})
	}
	results := []verifyResult{}
	for _, r := range req.Roots {
		tlogs, err := rootTlogs(r.Bytes, req.BaseURL)
		for _, d := range req.Documents {
			var reasons []string
			if err != nil {
				// A fact about the committed file, not a failure of the check.
				reasons = []string{"root_unusable: " + err.Error()}
			} else {
				reasons = refCheckAll(d.Bytes, c, tlogs)
			}
			if reasons == nil {
				reasons = []string{}
			}
			results = append(results, verifyResult{d.Name, r.Name, reasons})
		}
	}
	return json.NewEncoder(out).Encode(struct {
		Results []verifyResult `json:"results"`
	}{results})
}

// rootTlogs reads a TrustedRoot's logs. It must list the channel's log, and
// each log of the channel's host by the SHA-256 of its key's SPKI DER.
func rootTlogs(b []byte, baseURL string) ([]rootTlog, error) {
	if err := parseTrustedRoot(b); err != nil {
		return nil, err
	}
	var r struct {
		Tlogs []rootTlog `json:"tlogs"`
	}
	if err := json.Unmarshal(b, &r); err != nil {
		return nil, err
	}
	found := false
	for _, t := range r.Tlogs {
		if t.BaseURL != baseURL {
			continue
		}
		found = true
		if h := sha256.Sum256(t.PublicKey.RawBytes); !bytes.Equal(h[:], t.LogID.KeyID) {
			return nil, fmt.Errorf("the logId of a log at %s is not the SHA-256 of its key", baseURL)
		}
	}
	if !found {
		return nil, fmt.Errorf("lists no log at %s", baseURL)
	}
	return r.Tlogs, nil
}

// canonical64 reads standard base64 with its padding, and only the one text
// that encodes the bytes: the decoder alone skips line breaks and leaves the
// last character's unused bits unread.
func canonical64(s string) ([]byte, error) {
	b, err := base64.StdEncoding.DecodeString(s)
	if err == nil && base64.StdEncoding.EncodeToString(b) != s {
		err = errors.New("not canonical base64")
	}
	return b, err
}
