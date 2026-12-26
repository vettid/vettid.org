package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"strings"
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
		key, bare := verifierOf(verifier, keys)
		if key == "" {
			return
		}
		der, err := base64.StdEncoding.DecodeString(sig)
		if double && err == nil {
			if d, err := base64.StdEncoding.DecodeString(string(der)); err == nil {
				der = d
			}
		}
		form, _ := formDER(der)
		f.Uses = append(f.Uses, use{Key: key, Sig: form, Bare: bare})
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
				add(t, "", false)
			}
		}
	}
	for _, k := range keys {
		used := false
		for _, u := range f.Uses {
			used = used || u.Key == k.ID
		}
		if !used && mentions(v, k) {
			f.Mentions = append(f.Mentions, k.ID)
		}
	}
	return f, true
}

// verifierOf is the key_id of the manifest key that a verifier (base64 of a
// PEM key or certificate, as Rekor stores it, or of another form) is, or "".
func verifierOf(b64 string, keys []manifestKey) (id string, bare bool) {
	raw, err := base64.StdEncoding.DecodeString(b64)
	if err != nil || len(raw) == 0 {
		return "", false
	}
	if blk, _ := pem.Decode(raw); blk != nil {
		// The first block is the verifier; what follows is its chain.
		switch blk.Type {
		case "PUBLIC KEY":
			pub, _ := x509.ParsePKIXPublicKey(blk.Bytes)
			for _, k := range keys {
				if k.is(blk.Bytes, pub) {
					return k.ID, bytes.Equal(blk.Bytes, k.SPKI)
				}
			}
			return "", false
		case "CERTIFICATE":
			if c, err := x509.ParseCertificate(blk.Bytes); err == nil {
				for _, k := range keys {
					if k.is(c.RawSubjectPublicKeyInfo, c.PublicKey) {
						return k.ID, false
					}
				}
				return "", false
			}
		}
		raw = blk.Bytes
	}
	// Another form (an SSH or OpenPGP key, DER): the key's point is in it.
	for _, k := range keys {
		if holds(raw, k.Pub, 0) {
			return k.ID, false
		}
	}
	return "", false
}

// xOf is the key's x coordinate: every encoding of the key has it.
func xOf(p *ecdsa.PublicKey) []byte {
	b, err := p.Bytes() // 4 || x || y
	if err != nil || len(b) != 65 {
		panic("a manifest key is a P-256 key: parseKey sees to it")
	}
	return b[1:33]
}

// holds looks for the key in bytes: as they are, in PEM, base64 or hex, two
// levels deep.
func holds(b []byte, p *ecdsa.PublicKey, depth int) bool {
	x := xOf(p)
	if bytes.Contains(b, x) {
		return true
	}
	if depth == 2 || len(b) < 32 {
		return false
	}
	rest := b
	for range 16 {
		i := bytes.Index(rest, []byte("-----BEGIN "))
		if i < 0 {
			break
		}
		rest = rest[i:]
		if blk, r := pem.Decode(rest); blk != nil {
			if bytes.Contains(blk.Bytes, x) {
				return true
			}
			rest = r
		} else {
			rest = rest[len("-----BEGIN "):]
		}
	}
	// The text as one piece, its lines without an armor's (OpenPGP), and each
	// word (an SSH key's).
	str := string(b)
	var lines []string
	for l := range strings.Lines(str) {
		if l = strings.TrimSpace(l); l != "" && !strings.ContainsAny(l[:1], "-=") && !strings.Contains(l, ":") {
			lines = append(lines, l)
		}
	}
	words := strings.Fields(str)
	tries := []string{strings.Join(words, ""), strings.Join(lines, "")}
	for _, w := range words[:min(len(words), 16)] {
		if len(w) >= 43 { // 32 bytes of base64
			tries = append(tries, w)
		}
	}
	for i, s := range tries {
		if i > 0 && s == tries[0] {
			continue
		}
		s = strings.TrimRight(s, "=")
		for _, enc := range []*base64.Encoding{base64.RawStdEncoding, base64.RawURLEncoding} {
			if d, err := enc.DecodeString(s); err == nil && holds(d, p, depth+1) {
				return true
			}
		}
		if d, err := hex.DecodeString(s); err == nil && holds(d, p, depth+1) {
			return true
		}
	}
	return false
}

// mentions looks for the key in every string of a body.
func mentions(v any, k manifestKey) bool {
	switch x := v.(type) {
	case string:
		return holds([]byte(x), k.Pub, 0)
	case []any:
		for _, y := range x {
			if mentions(y, k) {
				return true
			}
		}
	case map[string]any:
		for _, y := range x {
			if mentions(y, k) {
				return true
			}
		}
	}
	return false
}
