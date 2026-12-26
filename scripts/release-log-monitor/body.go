package main

import (
	"bytes"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode"

	"golang.org/x/crypto/ssh"
)

// use is one signature of an entry whose verifier is a manifest key.
type use struct {
	Key string `json:"key"` // key_id
	// Sig is the signature; empty if the body holds none that can be read.
	Sig sigForm `json:"sig,omitempty"`
	// Bare: the verifier is the plain public key, which Rekor's index finds.
	// Otherwise it is in a certificate or another form, and only a scan does.
	Bare bool `json:"bare,omitempty"`
}

// facts is what the monitor reads in an entry's body.
type facts struct {
	Kind string `json:"kind"`
	API  string `json:"api"`
	// Payload is the hash the body gives for what was signed (hex).
	Payload string `json:"payload,omitempty"`
	// Envelope is the hash of the DSSE envelope as it was submitted (hex).
	Envelope string `json:"envelope,omitempty"`
	Uses     []use  `json:"uses,omitempty"`
	// Mentions names the keys that are in the body, but not as the verifier
	// of a signature.
	Mentions []string `json:"mentions,omitempty"`
	// OpenPGP: it holds an OpenPGP armor. Those are searched for our keys and
	// not read any further. Torn: not all of one could be decoded.
	OpenPGP bool `json:"openpgp,omitempty"`
	Torn    bool `json:"torn,omitempty"`
}

// decode64 reads base64 as Rekor's DSSE code does: the standard alphabet, or
// else the URL-safe one. Rekor stores the text as it was submitted, so anyone
// can log a copy of an envelope of ours in the other alphabet.
func decode64(s string) ([]byte, error) {
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		b, err = base64.URLEncoding.DecodeString(s)
	}
	return b, err
}

func (f facts) ours() bool { return len(f.Uses)+len(f.Mentions) > 0 }

func at(v any, path ...string) any {
	for _, p := range path {
		m, ok := v.(map[string]any)
		if !ok {
			return nil
		}
		v = m[p]
	}
	return v
}
func text(v any, path ...string) string { s, _ := at(v, path...).(string); return s }
func list(v any, path ...string) []any  { l, _ := at(v, path...).([]any); return l }

// maxUses is the most signatures of ours that are kept of one entry. Two over
// one payload under one key are an alarm already.
const maxUses = 8

// errBody: the program can't read the body of an entry that the log serves.
var errBody = errors.New("the monitor can't read its body")

// readSafely is read, whatever is in the body: what stops at one entry must
// not stop the run, or every run after it.
func readSafely(read func([]byte, []manifestKey) (facts, bool), b64 string, keys []manifestKey) (f facts, readable bool, err error) {
	defer func() {
		if p := recover(); p != nil {
			f, readable, err = facts{}, false, fmt.Errorf("%w: %s", errBody, cut(fmt.Sprint(p)))
		}
	}()
	body, _ := base64.StdEncoding.DecodeString(b64)
	f, readable = read(body, keys)
	return f, readable, nil
}

// readBody reads a canonicalized entry body: which signatures in it are a
// manifest key's. Rekor verified them when it took the entry; where the key
// is, is known for its kinds that carry an ECDSA key. In any other
// kind it is looked for in the two places that they have.
func readBody(body []byte, keys []manifestKey) (facts, bool) {
	var v any
	if json.Unmarshal(body, &v) != nil {
		return facts{}, false
	}
	f := facts{Kind: text(v, "kind"), API: text(v, "apiVersion")}
	add := func(verifier, sig string, double bool) {
		der, err := decode64(sig)
		if double && err == nil {
			if d, err := decode64(string(der)); err == nil {
				der = d
			}
		}
		key, bare := verifierOf(verifier, keys)
		if key == "" {
			return
		}
		form, _ := formDER(der)
		if u := (use{Key: key, Sig: form, Bare: bare}); len(f.Uses) < maxUses && !slices.Contains(f.Uses, u) {
			f.Uses = append(f.Uses, u)
		}
	}
	spec := at(v, "spec")
	switch f.Kind {
	case "dsse":
		f.Payload, f.Envelope = text(spec, "payloadHash", "value"), text(spec, "envelopeHash", "value")
		for _, s := range list(spec, "signatures") {
			add(text(s, "verifier"), text(s, "signature"), false)
		}
	case "hashedrekord", "rekord":
		f.Payload = text(spec, "data", "hash", "value")
		add(text(spec, "signature", "publicKey", "content"), text(spec, "signature", "content"), false)
	case "intoto":
		f.Payload, f.Envelope = text(spec, "content", "payloadHash", "value"), text(spec, "content", "hash", "value")
		if k := text(spec, "publicKey"); k != "" { // 0.0.1: the body has no signature
			add(k, "", false)
		}
		for _, s := range list(spec, "content", "envelope", "signatures") { // 0.0.2: base64 twice
			add(text(s, "publicKey"), text(s, "sig"), true)
		}
	default:
		f.Payload = text(spec, "data", "payloadHash", "value")
		// Only where a kind has its verifier: a tuf entry, say, holds JSON of
		// the submitter's, with any member in it.
		for _, k := range []any{at(spec, "publicKey"), at(spec, "signature", "publicKey")} {
			if t := text(k, "content"); t != "" {
				k = t
			}
			if t, ok := k.(string); ok {
				add(t, text(spec, "chart", "provenance", "signature", "content"), false)
			}
		}
	}
	f.Kind, f.API, f.Payload, f.Envelope = cut(f.Kind), cut(f.API), cut(f.Payload), cut(f.Envelope)
	look := newSearch(keys)
	look.all(v)
	f.OpenPGP, f.Torn = look.openpgp, look.torn
	for i, k := range keys {
		if look.found[i] && !slices.ContainsFunc(f.Uses, func(u use) bool { return u.Key == k.ID }) {
			f.Mentions = append(f.Mentions, k.ID)
		}
	}
	return f, true
}

// cut bounds what one entry's text may take in the state, and keeps it on
// its line in a message.
func cut(s string) string {
	return strings.Map(func(r rune) rune {
		if !unicode.IsPrint(r) {
			return '?'
		}
		return r
	}, s[:min(len(s), 128)])
}

// verifierOf is the key_id of the manifest key that a verifier is, or "". The
// verifier is base64 of a PEM key or certificate, or of an SSH key, as Rekor
// stores it. A verifier that only holds our key somewhere is not ours: anyone
// can make one. An OpenPGP key ring is never judged: that would take a reader
// for a format that others write, and an entry that holds our key is told of
// either way.
func verifierOf(b64 string, keys []manifestKey) (id string, bare bool) {
	raw, err := base64.StdEncoding.DecodeString(b64)
	if err != nil || len(raw) == 0 {
		return "", false
	}
	if bytes.HasPrefix(raw, []byte(beginPGP)) {
		return "", false
	}
	var is func(k manifestKey) bool
	if blk, _ := pem.Decode(raw); blk != nil {
		// The first block is the verifier; what follows is its chain.
		switch blk.Type {
		case "PUBLIC KEY":
			// With an error the key may be a nil pointer, not nil.
			pub, err := x509.ParsePKIXPublicKey(blk.Bytes)
			if err != nil {
				return "", false
			}
			is = func(k manifestKey) bool {
				bare = bytes.Equal(blk.Bytes, k.SPKI)
				return k.is(blk.Bytes, pub)
			}
		case "CERTIFICATE":
			c, err := x509.ParseCertificate(blk.Bytes)
			if err != nil {
				return "", false
			}
			is = func(k manifestKey) bool { return k.is(c.RawSubjectPublicKeyInfo, c.PublicKey) }
		default:
			return "", false
		}
	} else {
		pub, _, _, _, err := ssh.ParseAuthorizedKey(raw)
		if err != nil {
			return "", false
		}
		c, ok := pub.(ssh.CryptoPublicKey)
		if !ok {
			return "", false
		}
		is = func(k manifestKey) bool { return k.is(nil, c.CryptoPublicKey()) }
	}
	for _, k := range keys {
		if is(k) {
			return k.ID, bare
		}
	}
	return "", false
}

const beginPGP = "-----BEGIN PGP"

// armors searches each block of an OpenPGP armor, decoded and otherwise
// unread. If a part of one cannot be decoded, what comes before it is searched.
func (l *search) armors(ring []byte) {
	for _, block := range bytes.Split(ring, []byte(beginPGP))[1:] {
		text := make([]byte, 0, len(block))
		first := true
		for ln := range bytes.Lines(block) {
			ln = bytes.TrimSpace(ln)
			if bytes.HasPrefix(ln, []byte("-----END")) {
				break
			}
			// Without the BEGIN line, the headers and the checksum.
			if !first && len(ln) > 0 && ln[0] != '=' && !bytes.Contains(ln, []byte(":")) {
				text = append(text, ln...)
			}
			first = false
		}
		text = bytes.TrimRight(text, "=")
		out := make([]byte, base64.RawStdEncoding.DecodedLen(len(text)))
		n, err := base64.RawStdEncoding.Decode(out, text)
		l.raw(out[:n])
		l.openpgp, l.torn = true, l.torn || err != nil
	}
}

// search looks for the keys' x coordinates: every encoding of a key has it.
// Its cost is linear in what it is given: each text is decoded in a fixed
// number of ways, two levels deep, for all keys at once.
type search struct {
	xs            [][]byte
	found         []bool
	openpgp, torn bool
}

func newSearch(keys []manifestKey) *search {
	l := &search{found: make([]bool, len(keys))}
	for _, k := range keys {
		b, err := k.Pub.Bytes() // 4 || x || y
		if err != nil || len(b) != 65 {
			panic("a manifest key is a P-256 key: parseKey sees to it")
		}
		l.xs = append(l.xs, b[1:33])
	}
	return l
}

func (l *search) raw(b []byte) {
	for i, x := range l.xs {
		l.found[i] = l.found[i] || bytes.Contains(b, x)
	}
}

// text searches bytes as they are, in PEM, base64 or hex.
func (l *search) text(b []byte, depth int) {
	l.raw(b)
	if depth == 2 || len(b) < 32 {
		return
	}
	if bytes.Contains(b, []byte(beginPGP)) {
		l.armors(b)
	}
	for blk, rest := pem.Decode(b); blk != nil; blk, rest = pem.Decode(rest) {
		l.raw(blk.Bytes)
	}
	// The text as one piece, and each word (an SSH key's).
	words := strings.Fields(string(b))
	tries := []string{strings.Join(words, "")}
	for _, w := range words[:min(len(words), 16)] {
		if len(w) >= 43 && len(words) > 1 { // 32 bytes of base64
			tries = append(tries, w)
		}
	}
	for _, s := range tries {
		s = strings.TrimRight(s, "=")
		for _, enc := range []*base64.Encoding{base64.RawStdEncoding, base64.RawURLEncoding} {
			if d, err := enc.DecodeString(s); err == nil {
				l.text(d, depth+1)
				break // the alphabets differ in two characters: what both read is the same
			}
		}
		if d, err := hex.DecodeString(s); err == nil {
			l.text(d, depth+1)
		}
	}
}

// all searches every string of a body.
func (l *search) all(v any) {
	switch x := v.(type) {
	case string:
		l.text([]byte(x), 0)
	case []any:
		for _, y := range x {
			l.all(y)
		}
	case map[string]any:
		for _, y := range x {
			l.all(y)
		}
	}
}
