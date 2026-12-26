package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	"encoding/asn1"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"errors"
	"fmt"
	"math/big"
)

// manifestKey is one watched key, compared as its SubjectPublicKeyInfo DER,
// never as PEM.
type manifestKey struct {
	ID   string // key_id: the first 16 hex of the SPKI's SHA-256
	SPKI []byte
	Pub  *ecdsa.PublicKey
}

func parseKey(b64 string) (manifestKey, error) {
	der, err := base64.StdEncoding.Strict().DecodeString(b64)
	if err != nil {
		return manifestKey{}, err
	}
	pk, err := x509.ParsePKIXPublicKey(der)
	if err != nil {
		return manifestKey{}, err
	}
	ec, ok := pk.(*ecdsa.PublicKey)
	if !ok || ec.Curve != elliptic.P256() {
		return manifestKey{}, errors.New("not an ECDSA P-256 key")
	}
	sum := sha256.Sum256(der)
	return manifestKey{ID: hex.EncodeToString(sum[:])[:16], SPKI: der, Pub: ec}, nil
}

// pem is the key's canonical PEM, whose SHA-256 Rekor indexes it by.
func (k manifestKey) pem() []byte {
	return pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: k.SPKI})
}

// sigForm is a P-256 signature as r || s in 64 bytes of hex, with the lower
// of s and n − s: the same for both forms anyone can make of one signature.
type sigForm string

func formOf(r, s *big.Int) (sigForm, bool) {
	n := elliptic.P256().Params().N
	if r == nil || s == nil || r.Sign() <= 0 || s.Sign() <= 0 || r.Cmp(n) >= 0 || s.Cmp(n) >= 0 {
		return "", false
	}
	if other := new(big.Int).Sub(n, s); other.Cmp(s) < 0 {
		s = other
	}
	return sigForm(fmt.Sprintf("%064x%064x", r, s)), true
}

// formDER reads an ASN.1 DER signature.
func formDER(der []byte) (sigForm, bool) {
	var v struct{ R, S *big.Int }
	if rest, err := asn1.Unmarshal(der, &v); err != nil || len(rest) != 0 {
		return "", false
	}
	return formOf(v.R, v.S)
}

// formRaw reads r || s, 64 bytes, as the served `sig` is.
func formRaw(b []byte) (sigForm, bool) {
	if len(b) != 64 {
		return "", false
	}
	return formOf(new(big.Int).SetBytes(b[:32]), new(big.Int).SetBytes(b[32:]))
}

// sha is the SHA-256 (hex) of r || low s: a row's `sig_sha256`.
func (f sigForm) sha() string {
	b, _ := hex.DecodeString(string(f))
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

// known is every signature VettID's manifest keys are known to have made,
// and where each is from; sigs by themselves, hashes by `sig_sha256`.
type known struct {
	sigs   map[sigForm]string
	hashes map[string]string
}

func (k known) of(f sigForm) (string, bool) {
	if f == "" {
		return "", false
	}
	if w, ok := k.sigs[f]; ok {
		return w, true
	}
	w, ok := k.hashes[f.sha()]
	return w, ok
}

// is says whether a DER public key (SPKI) or certificate is this key's.
func (k manifestKey) is(spki []byte, pub any) bool {
	ec, ok := pub.(*ecdsa.PublicKey)
	return bytes.Equal(spki, k.SPKI) || ok && k.Pub.Equal(ec)
}
