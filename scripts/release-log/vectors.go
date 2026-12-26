package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strconv"

	"github.com/cyberphone/json-canonicalization/go/src/webpki.org/jsoncanonicalizer"
	"github.com/transparency-dev/merkle/proof"
	"github.com/transparency-dev/merkle/rfc6962"
)

// The synthetic setting (VAULT-MESSAGING §11.10.1 "The release log
// check", the 0.99.0 changelog entry on its vectors). Every value is
// fixed, so a run is reproducible byte for byte.
const (
	// The channel's log host in the synthetic setting: a fake host under the
	// reserved .test TLD (RFC 6761). An app's test uses it in place of its
	// channel's host (https://rekor.sigstore.dev, https://rekor.sigstage.dev).
	testHost = "rekor.vectors.test"
	// A second log the synthetic root lists, at another host: an entry from
	// it is "a v1 entry from another host".
	otherHost = "rekor.other.test"

	payloadType      = "application/vnd.vettid.pcr-manifest+json"
	otherPayloadType = "application/vnd.in-toto+json"
	bundleMediaType  = "application/vnd.dev.sigstore.bundle.v0.3+json"
	rootMediaType    = "application/vnd.dev.sigstore.trustedroot+json;version=0.1"
	manifestLabel    = "vettid/pcr-manifest/1"

	fromSerial     = 5 // the synthetic cutover serial C
	manifestSerial = 7
	treeID         = 7
	treeSize       = 8
	leafIndex      = 4                 // the entry's index in its tree (the proof's logIndex)
	globalOffset   = 1000000           // the tree's first global index (a later shard)
	integratedTime = int64(1764547200) // 2025-12-01T00:00:00Z
	keysValidFrom  = "2025-01-01T00:00:00Z"
)

// The test keys, PKCS#8 PEM under synthetic/keys/ (TEST-ONLY: committed,
// protecting nothing).
var keyNames = []string{"test-log", "test-manifest", "other-host-log", "unpinned-log", "expired-log"}

type keySet struct {
	log, manifest, otherLog, unpinned, expiredLog *ecdsa.PrivateKey
}

func (k keySet) byName() map[string]*ecdsa.PrivateKey {
	return map[string]*ecdsa.PrivateKey{"test-log": k.log, "test-manifest": k.manifest, "other-host-log": k.otherLog, "unpinned-log": k.unpinned, "expired-log": k.expiredLog}
}

// The expired log's key: listed at the channel's host, valid only until
// before every entry's integratedTime.
const expiredLogEnd = "2025-06-01T00:00:00Z"

// The synthetic manifest: well formed under VAULT-MESSAGING §11.10.1, one
// active release with dummy PCRs and a dummy key ARN.
func manifestBytes() []byte {
	pcr := func(s string) string {
		h := sha256.Sum256([]byte("vettid release-log vectors: " + s))
		return hex.EncodeToString(h[:]) + hex.EncodeToString(h[:16])
	}
	return []byte(`{"v":1,"serial":` + strconv.Itoa(manifestSerial) + `,"issued_at":"2025-12-01T00:00:00Z","releases":[{"release":1,` +
		`"pcr0":"` + pcr("pcr0") + `","pcr1":"` + pcr("pcr1") + `","pcr2":"` + pcr("pcr2") + `",` +
		`"seal_key":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","status":"active",` +
		`"published_at":"2025-12-01T00:00:00Z","notes":"https://vectors.test/releases/1/"}]}`)
}

// pae is DSSE v1's pre-authentication encoding.
func pae(typ string, body []byte) []byte {
	var b bytes.Buffer
	fmt.Fprintf(&b, "DSSEv1 %d %s %d ", len(typ), typ, len(body))
	b.Write(body)
	return b.Bytes()
}

// jcs is RFC 8785 canonical JSON of v (cyberphone's canonicalizer, the
// one Rekor uses).
func jcs(v any) []byte {
	raw, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	out, err := jsoncanonicalizer.Transform(raw)
	if err != nil {
		panic(err)
	}
	return out
}

func b64(b []byte) string { return base64.StdEncoding.EncodeToString(b) }

func hexSHA256(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

func logIDOf(k *ecdsa.PrivateKey) []byte {
	h := sha256.Sum256(spkiDER(k))
	return h[:]
}

// The tree: treeSize leaves, the entry's body at leafIndex, the others
// filler. Returns the leaf hashes' root and the entry's audit path.
func tree(body []byte, filler func(i int) []byte) (root []byte, path [][]byte) {
	hs := rfc6962.DefaultHasher
	level := make([][]byte, treeSize)
	for i := range level {
		if i == leafIndex {
			level[i] = hs.HashLeaf(body)
		} else {
			level[i] = hs.HashLeaf(filler(i))
		}
	}
	idx := leafIndex
	for len(level) > 1 { // treeSize is a power of two
		path = append(path, level[idx^1])
		next := make([][]byte, len(level)/2)
		for i := range next {
			next[i] = hs.HashChildren(level[2*i], level[2*i+1])
		}
		level, idx = next, idx/2
	}
	root = level[0]
	if err := proof.VerifyInclusion(hs, leafIndex, treeSize, hs.HashLeaf(body), path, root); err != nil {
		panic(err)
	}
	return root, path
}

func filler(i int) []byte {
	return []byte(fmt.Sprintf("vettid release-log vectors: filler leaf %d", i))
}

func otherFiller(i int) []byte {
	if i == treeSize-1 {
		return []byte("vettid release-log vectors: another last leaf")
	}
	return filler(i)
}

// mutation is what a vector changes from the positive one. The zero value
// is the positive vector.
type mutation struct {
	payloadType   string            // the envelope's (and the entry's) payloadType
	otherHostLog  bool              // logged in the other host's log
	origin        string            // the checkpoint's origin
	cpSize        uint64            // the checkpoint's tree size
	cpOtherRoot   bool              // the checkpoint's root is another tree's
	cpExtra       []string          // note lines after the root hash
	cpSigner      *ecdsa.PrivateKey // signs the checkpoint in place of the log key
	cpTwice       bool              // two matching signature lines
	setIndexDelta int64             // the SET is over another logIndex
	setTimeDelta  int64             // the SET is over another integratedTime
	setLogID      []byte            // the SET is over another logID
	setBody       []byte            // the SET is over another body
	apiVersion    string            // the body's (and kindVersion's) apiVersion
	highSLog      bool              // the checkpoint and SET signatures with a high s
	keyid, hint   string            // the envelope signature's keyid; the publicKey hint
	expiredLog    bool              // logged in the expired log
	bodySigURL    bool              // the body's signature in the URL-safe base64 alphabet
	cpSizeText    string            // the checkpoint's size line, as text
}

// Bundle JSON in the protobuf JSON mapping (camelCase names, int64 as
// decimal strings, bytes as standard base64), members in field order.
type bundleJSON struct {
	MediaType            string               `json:"mediaType"`
	VerificationMaterial verificationMaterial `json:"verificationMaterial"`
	DSSEEnvelope         envelopeJSON         `json:"dsseEnvelope"`
}

type verificationMaterial struct {
	PublicKey   publicKeyID `json:"publicKey"` // a key, not a certificate
	TlogEntries []tlogEntry `json:"tlogEntries"`
}

type publicKeyID struct {
	Hint string `json:"hint,omitempty"`
}

type tlogEntry struct {
	LogIndex    string `json:"logIndex"`
	LogID       keyID  `json:"logId"`
	KindVersion struct {
		Kind    string `json:"kind"`
		Version string `json:"version"`
	} `json:"kindVersion"`
	IntegratedTime   string `json:"integratedTime"`
	InclusionPromise struct {
		SignedEntryTimestamp string `json:"signedEntryTimestamp"`
	} `json:"inclusionPromise"`
	InclusionProof struct {
		LogIndex   string   `json:"logIndex"`
		RootHash   string   `json:"rootHash"`
		TreeSize   string   `json:"treeSize"`
		Hashes     []string `json:"hashes"`
		Checkpoint struct {
			Envelope string `json:"envelope"`
		} `json:"checkpoint"`
	} `json:"inclusionProof"`
	CanonicalizedBody string `json:"canonicalizedBody"`
}

type keyID struct {
	KeyID string `json:"keyId"`
}

type envelopeJSON struct {
	Payload     string        `json:"payload"`
	PayloadType string        `json:"payloadType"`
	Signatures  []envelopeSig `json:"signatures"`
}

type envelopeSig struct {
	Sig   string `json:"sig"`
	KeyID string `json:"keyid"`
}

// compact marshals v without HTML escaping and without a trailing newline.
func compact(v any) []byte {
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	if err := e.Encode(v); err != nil {
		panic(err)
	}
	return bytes.TrimSuffix(b.Bytes(), []byte("\n"))
}

func indented(v any) []byte {
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	e.SetIndent("", "  ")
	if err := e.Encode(v); err != nil {
		panic(err)
	}
	return b.Bytes()
}

func manifestKeyID(k *ecdsa.PrivateKey) string {
	h := sha256.Sum256(spkiDER(k))
	return hex.EncodeToString(h[:8])
}

// served builds the served document {manifest, sig, key_id, tlog} of a
// vector (VAULT-MESSAGING §11.10.1; VAULT-RELEASES §7.1 "tlog and size").
func served(k keySet, m mutation) []byte {
	manifest := manifestBytes()
	sig := signP1363(k.manifest, append(append([]byte(manifestLabel), 0), manifest...))

	pt := payloadType
	if m.payloadType != "" {
		pt = m.payloadType
	}
	dsseSig := signDER(k.manifest, pae(pt, manifest))
	apiVersion := "0.0.1"
	if m.apiVersion != "" {
		apiVersion = m.apiVersion
	}
	logSign := signDER
	if m.highSLog {
		logSign = signDERHighS
	}

	// The Rekor v1 dsse 0.0.1 canonicalized body, as Rekor writes it
	// (RFC 8785). envelopeHash is of the envelope as submitted (with its
	// payload); the apps do not use it.
	submitted := compact(envelopeJSON{Payload: b64(manifest), PayloadType: pt, Signatures: []envelopeSig{{Sig: b64(dsseSig), KeyID: m.keyid}}})
	bodySig := b64(dsseSig)
	if m.bodySigURL {
		bodySig = base64.URLEncoding.EncodeToString(dsseSig)
	}
	body := jcs(map[string]any{
		"apiVersion": apiVersion,
		"kind":       "dsse",
		"spec": map[string]any{
			"envelopeHash": map[string]any{"algorithm": "sha256", "value": hexSHA256(submitted)},
			"payloadHash":  map[string]any{"algorithm": "sha256", "value": hexSHA256(manifest)},
			"signatures": []any{map[string]any{
				"signature": bodySig,
				"verifier":  b64(publicPEM(k.manifest)),
			}},
		},
	})

	logKey, host := k.log, testHost
	if m.otherHostLog {
		logKey, host = k.otherLog, otherHost
	}
	if m.expiredLog {
		logKey = k.expiredLog
	}
	root, path := tree(body, filler)

	// The checkpoint, a signed note.
	origin := host + " - " + strconv.Itoa(treeID)
	if m.origin != "" {
		origin = m.origin
	}
	size := uint64(treeSize)
	if m.cpSize != 0 {
		size = m.cpSize
	}
	cpRoot := root
	if m.cpOtherRoot {
		cpRoot, _ = tree(body, otherFiller)
	}
	sizeText := strconv.FormatUint(size, 10)
	if m.cpSizeText != "" {
		sizeText = m.cpSizeText
	}
	text := origin + "\n" + sizeText + "\n" + b64(cpRoot) + "\n"
	for _, l := range m.cpExtra {
		text += l + "\n"
	}
	signer := logKey
	if m.cpSigner != nil {
		signer = m.cpSigner
	}
	noteKeyID := logIDOf(signer)[:4]
	line := "— " + host + " " + b64(append(append([]byte{}, noteKeyID...), logSign(signer, []byte(text))...)) + "\n"
	note := text + "\n" + line
	if m.cpTwice {
		note += line
	}

	// The signed entry timestamp.
	logID := logIDOf(logKey)
	globalIndex := int64(globalOffset + leafIndex)
	setID, setBody := logID, body
	if m.setLogID != nil {
		setID = m.setLogID
	}
	if m.setBody != nil {
		setBody = m.setBody
	}
	set := logSign(logKey, jcs(map[string]any{
		"body":           b64(setBody),
		"integratedTime": integratedTime + m.setTimeDelta,
		"logID":          hex.EncodeToString(setID),
		"logIndex":       globalIndex + m.setIndexDelta,
	}))

	var e tlogEntry
	e.LogIndex = strconv.FormatInt(globalIndex, 10)
	e.LogID = keyID{b64(logID)}
	e.KindVersion.Kind, e.KindVersion.Version = "dsse", apiVersion
	e.IntegratedTime = strconv.FormatInt(integratedTime, 10)
	e.InclusionPromise.SignedEntryTimestamp = b64(set)
	e.InclusionProof.LogIndex = strconv.Itoa(leafIndex)
	e.InclusionProof.RootHash = b64(root)
	e.InclusionProof.TreeSize = strconv.Itoa(treeSize)
	for _, h := range path {
		e.InclusionProof.Hashes = append(e.InclusionProof.Hashes, b64(h))
	}
	e.InclusionProof.Checkpoint.Envelope = note
	e.CanonicalizedBody = b64(body)

	bundle := compact(bundleJSON{
		MediaType:            bundleMediaType,
		VerificationMaterial: verificationMaterial{PublicKey: publicKeyID{m.hint}, TlogEntries: []tlogEntry{e}},
		DSSEEnvelope:         envelopeJSON{Payload: "", PayloadType: pt, Signatures: []envelopeSig{{Sig: b64(dsseSig), KeyID: m.keyid}}},
	})
	if len(bundle) > 16384 {
		panic("bundle over 16,384 bytes")
	}
	return compact(struct {
		Manifest string `json:"manifest"`
		Sig      string `json:"sig"`
		KeyID    string `json:"key_id"`
		Tlog     string `json:"tlog"`
	}{b64(manifest), b64(sig), manifestKeyID(k.manifest), b64(bundle)})
}

// The two member-facing outcomes (VAULT-MESSAGING §11.10.1 "A failure";
// ANDROID-PLAN message keys).
const (
	msgUpdateApp = "release_log_update_app"
	msgFailed    = "release_log_failed"
)

var messageText = map[string]string{
	msgUpdateApp: "Update the app to continue",
	msgFailed:    "VettID's release list could not be checked against the public log",
}

type vector struct {
	Name    string
	Tests   string
	Reason  string   // "" when it passes
	Also    []string // other reasons an app may give, where the spec does not order the rules
	Message string   // "" when it passes
	mut     func(k keySet) mutation
}

// The mutation-only vectors: what the 0.99.0 changelog entry lists as
// what a live log cannot produce validly signed, and the positive vector.
var vectors = []vector{
	{Name: "positive", Tests: "a good served document under the synthetic root and keys: passes",
		mut: func(keySet) mutation { return mutation{} }},
	{Name: "checkpoint-extra-lines", Tests: "a checkpoint with further non-empty note lines after the root hash (signed with the rest): passes",
		mut: func(keySet) mutation {
			return mutation{cpExtra: []string{"Timestamp: 1764547200123456789", "vettid release-log vectors: an extra note line"}}
		}},
	{Name: "checkpoint-other-origin", Tests: "a checkpoint whose origin is another host's (\"rekor.other.test - 7\"), validly signed by the log key", Reason: "checkpoint_origin", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{origin: otherHost + " - " + strconv.Itoa(treeID)} }},
	{Name: "checkpoint-two-signatures", Tests: "a checkpoint with two signature lines that both match the log's name and key ID (both valid)", Reason: "checkpoint_duplicate_signature", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{cpTwice: true} }},
	{Name: "checkpoint-unpinned-key", Tests: "a checkpoint signed by a key the root does not list (its signature line names the log's host, with that key's key ID)", Reason: "checkpoint_no_signature", Message: msgFailed,
		mut: func(k keySet) mutation { return mutation{cpSigner: k.unpinned} }},
	{Name: "set-other-log-index", Tests: "a SET, validly signed by the log key, over a logIndex one above the bundle's", Reason: "set_invalid", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{setIndexDelta: 1} }},
	{Name: "set-other-integrated-time", Tests: "a SET, validly signed by the log key, over an integratedTime one second after the bundle's", Reason: "set_invalid", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{setTimeDelta: 1} }},
	{Name: "set-other-log-id", Tests: "a SET, validly signed by the log key, over another logID (the other host's log's)", Reason: "set_invalid", Message: msgFailed,
		mut: func(k keySet) mutation { return mutation{setLogID: logIDOf(k.otherLog)} }},
	{Name: "set-other-body", Tests: "a SET, validly signed by the log key, over another body (another leaf of the same tree)", Reason: "set_invalid", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{setBody: filler(3)} }},
	{Name: "proof-other-size", Tests: "an inclusion proof that verifies to its own root at its own size (8), under a checkpoint of size 7 with the same root (the same path also verifies at size 7)", Reason: "proof_checkpoint_mismatch", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{cpSize: treeSize - 1} }},
	{Name: "proof-other-root", Tests: "an inclusion proof that verifies to its own root at its own size, under a checkpoint of the same size with another root", Reason: "proof_checkpoint_mismatch", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{cpOtherRoot: true} }},
	{Name: "envelope-other-payload-type", Tests: "an envelope (and entry) with payloadType " + otherPayloadType + ", validly signed over PAE with that type and validly logged", Reason: "envelope_payload_type", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{payloadType: otherPayloadType} }},
	{Name: "entry-other-host", Tests: "a valid v1 entry from a log the root lists at another host (https://" + otherHost + "), not the channel's", Reason: "log_not_accepted", Message: msgUpdateApp,
		mut: func(keySet) mutation { return mutation{otherHostLog: true} }, Also: []string{"log_unknown"}},
	{Name: "log-signatures-high-s", Tests: "the checkpoint's and the SET's signatures with a high s (valid ECDSA; the spec requires low s only of `sig` and the envelope, and live log signatures can be high s): passes",
		mut: func(keySet) mutation { return mutation{highSLog: true} }},
	{Name: "envelope-keyid-and-hint", Tests: "an envelope signature with a non-empty `keyid` and a bundle `publicKey.hint`, both of which the check ignores: passes",
		mut: func(keySet) mutation { return mutation{keyid: "vectors-keyid", hint: "vectors-hint"} }},
	{Name: "entry-api-version", Tests: "a valid dsse entry whose body (and kindVersion) has apiVersion 0.0.2", Reason: "entry_api_version", Message: msgUpdateApp,
		mut: func(keySet) mutation { return mutation{apiVersion: "0.0.2"} }},
	{Name: "log-key-expired", Tests: "a valid entry from a log the root lists at the channel's host, whose key's validFor.end (" + expiredLogEnd + ") is before the entry's integratedTime", Reason: "log_key_not_valid", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{expiredLog: true} }},
	{Name: "checkpoint-origin-host-prefix", Tests: "a checkpoint whose origin has the log's host only as a prefix (\"" + testHost + ".evil - 7\"), validly signed by the log key", Reason: "checkpoint_origin", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{origin: testHost + ".evil - " + strconv.Itoa(treeID)} }},
	{Name: "checkpoint-origin-tree-id-not-decimal", Tests: "a checkpoint whose origin's tree ID is not decimal (\"" + testHost + " - abc\"), validly signed by the log key", Reason: "checkpoint_origin", Also: []string{"checkpoint_malformed"}, Message: msgFailed,
		mut: func(keySet) mutation { return mutation{origin: testHost + " - abc"} }},
	{Name: "checkpoint-origin-no-tree-id", Tests: "a checkpoint whose origin is the bare host (\"" + testHost + "\"), validly signed by the log key", Reason: "checkpoint_origin", Also: []string{"checkpoint_malformed"}, Message: msgFailed,
		mut: func(keySet) mutation { return mutation{origin: testHost} }},
	{Name: "checkpoint-size-not-decimal", Tests: "a checkpoint whose tree size line is not decimal (\"eight\"), validly signed by the log key; an app that compares the size line with the proof's size before parsing it gives proof_checkpoint_mismatch", Reason: "checkpoint_malformed", Also: []string{"proof_checkpoint_mismatch"}, Message: msgFailed,
		mut: func(keySet) mutation { return mutation{cpSizeText: "eight"} }},
	{Name: "body-signature-url-safe", Tests: "an entry whose body has the envelope's signature in the URL-safe base64 alphabet, validly logged: only canonical standard base64 is accepted there", Reason: "body_signature", Message: msgFailed,
		mut: func(keySet) mutation { return mutation{bodySigURL: true} }},
}

func trustedRoot(k keySet) []byte {
	type tlog struct {
		BaseURL       string `json:"baseUrl"`
		HashAlgorithm string `json:"hashAlgorithm"`
		PublicKey     struct {
			RawBytes   string `json:"rawBytes"`
			KeyDetails string `json:"keyDetails"`
			ValidFor   struct {
				Start string `json:"start"`
				End   string `json:"end,omitempty"`
			} `json:"validFor"`
		} `json:"publicKey"`
		LogID keyID `json:"logId"`
	}
	mk := func(host string, key *ecdsa.PrivateKey) tlog {
		var t tlog
		t.BaseURL = "https://" + host
		t.HashAlgorithm = "SHA2_256"
		t.PublicKey.RawBytes = b64(spkiDER(key))
		t.PublicKey.KeyDetails = "PKIX_ECDSA_P256_SHA_256"
		t.PublicKey.ValidFor.Start = keysValidFrom
		t.LogID = keyID{b64(logIDOf(key))}
		return t
	}
	expired := mk(testHost, k.expiredLog)
	expired.PublicKey.ValidFor.End = expiredLogEnd
	return indented(struct {
		MediaType              string `json:"mediaType"`
		Tlogs                  []tlog `json:"tlogs"`
		CertificateAuthorities []any  `json:"certificateAuthorities"`
		Ctlogs                 []any  `json:"ctlogs"`
		TimestampAuthorities   []any  `json:"timestampAuthorities"`
	}{rootMediaType, []tlog{mk(testHost, k.log), mk(otherHost, k.otherLog), expired}, []any{}, []any{}, []any{}})
}

type manifestKeyJSON struct {
	KeyID string `json:"key_id"`
	SPKI  string `json:"spki"`
}

// configJSON is what an app's test loads in place of its pinned values.
func configJSON(k keySet) []byte {
	return indented(struct {
		Comment      string            `json:"comment"`
		TrustedRoot  string            `json:"trusted_root"`
		LogBaseURL   string            `json:"log_base_url"`
		FromSerial   int               `json:"from_serial"`
		ManifestKeys []manifestKeyJSON `json:"manifest_keys"`
	}{
		Comment:      "TEST-ONLY synthetic values: never in a shipped build, release or staging (see SOURCE.md)",
		TrustedRoot:  "trusted_root.json",
		LogBaseURL:   "https://" + testHost,
		FromSerial:   fromSerial,
		ManifestKeys: []manifestKeyJSON{{manifestKeyID(k.manifest), b64(spkiDER(k.manifest))}},
	})
}

type expectedJSON struct {
	File        string   `json:"file"`
	Kind        string   `json:"kind"`
	Tests       string   `json:"tests"`
	Result      string   `json:"result"`
	Reason      *string  `json:"reason"`
	Acceptable  []string `json:"acceptable_reasons"`
	Message     *string  `json:"message"`
	MessageText *string  `json:"message_text"`
	Line        *int     `json:"attestation_line"`
}

func expected() []byte {
	out := []expectedJSON{}
	for _, v := range vectors {
		e := expectedJSON{File: "mutation/" + v.Name + ".json", Kind: "mutation-only", Tests: v.Tests, Result: "pass", Acceptable: []string{}}
		if v.Reason != "" {
			e.Acceptable = append([]string{v.Reason}, v.Also...)
			reason, msg, text, line := v.Reason, v.Message, messageText[v.Message], 2
			e.Result, e.Reason, e.Message, e.MessageText, e.Line = "fail", &reason, &msg, &text, &line
		}
		out = append(out, e)
	}
	return indented(struct {
		Comment string         `json:"comment"`
		Config  string         `json:"config"`
		Vectors []expectedJSON `json:"vectors"`
	}{"Generated by scripts/release-log (go run .). Do not edit. Load synthetic/config.json in place of the pinned values; see SOURCE.md.", "synthetic/config.json", out})
}

// generate returns every generated file, by path under testdata/release-log/.
// The private keys are inputs, not outputs.
func generate(k keySet, privateKeyFiles map[string][]byte) map[string][]byte {
	files := map[string][]byte{}
	for name, key := range k.byName() {
		files["synthetic/keys/"+name+".pub.pem"] = publicPEM(key)
	}
	files["synthetic/trusted_root.json"] = trustedRoot(k)
	files["synthetic/config.json"] = configJSON(k)
	for _, v := range vectors {
		files["mutation/"+v.Name+".json"] = served(k, v.mut(k))
	}
	files["mutation/expected.json"] = expected()
	all := map[string][]byte{}
	for p, b := range files {
		all[p] = b
	}
	for p, b := range privateKeyFiles {
		all[p] = b
	}
	files["SOURCE.md"] = []byte(sourceMD(k, all))
	return files
}

func shaHex(b []byte) string { return hexSHA256(b) }
