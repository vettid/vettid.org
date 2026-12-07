package main

import (
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	"encoding/asn1"
	"encoding/pem"
	"errors"
	"fmt"
	"math/big"
)

// The signing helpers. All crypto is Go's standard library: crypto/ecdsa
// signs deterministically (RFC 6979) when its random source is nil, so the
// vectors are byte-identical on every run. Every signature is normalized
// to low s (s ≤ n/2), as VAULT-RELEASES §7.1 requires of the envelope and
// `sig`; the checkpoint and SET signatures are normalized too, except in
// the one vector that gives them a high s (an app must accept it there).

var p256 = elliptic.P256()

type ecdsaSig struct{ R, S *big.Int }

// signDER signs SHA-256(msg) and returns a low-s ASN.1 DER signature.
func signDER(k *ecdsa.PrivateKey, msg []byte) []byte {
	r, s := signRS(k, msg)
	der, err := asn1.Marshal(ecdsaSig{r, s})
	if err != nil {
		panic(err)
	}
	return der
}

// signDERHighS is signDER with s replaced by n − s (a high s): the same
// signature in its other valid form, for the log's signatures only.
func signDERHighS(k *ecdsa.PrivateKey, msg []byte) []byte {
	r, s := signRS(k, msg)
	s = new(big.Int).Sub(p256.Params().N, s)
	d := sha256.Sum256(msg)
	if !ecdsa.Verify(&k.PublicKey, d[:], r, s) {
		panic("ecdsa: high-s signature does not verify")
	}
	der, err := asn1.Marshal(ecdsaSig{r, s})
	if err != nil {
		panic(err)
	}
	return der
}

// signP1363 signs SHA-256(msg) and returns r || s (32 bytes each), low s:
// the served document's `sig` (VAULT-MESSAGING §11.10.1).
func signP1363(k *ecdsa.PrivateKey, msg []byte) []byte {
	r, s := signRS(k, msg)
	out := make([]byte, 64)
	r.FillBytes(out[:32])
	s.FillBytes(out[32:])
	return out
}

func signRS(k *ecdsa.PrivateKey, msg []byte) (*big.Int, *big.Int) {
	if k.Curve != p256 {
		panic("not a P-256 key")
	}
	d := sha256.Sum256(msg)
	der, err := k.Sign(nil, d[:], crypto.SHA256) // nil: deterministic, RFC 6979
	if err != nil {
		panic(err)
	}
	var sig ecdsaSig
	if rest, err := asn1.Unmarshal(der, &sig); err != nil || len(rest) != 0 {
		panic("ecdsa: unexpected signature encoding")
	}
	n := p256.Params().N
	half := new(big.Int).Rsh(n, 1)
	if sig.S.Cmp(half) > 0 {
		sig.S = new(big.Int).Sub(n, sig.S)
	}
	if !ecdsa.Verify(&k.PublicKey, d[:], sig.R, sig.S) {
		panic("ecdsa: normalized signature does not verify")
	}
	return sig.R, sig.S
}

func spkiDER(k *ecdsa.PrivateKey) []byte {
	b, err := x509.MarshalPKIXPublicKey(&k.PublicKey)
	if err != nil {
		panic(err)
	}
	return b
}

func publicPEM(k *ecdsa.PrivateKey) []byte {
	return pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: spkiDER(k)})
}

// parsePrivatePEM reads a PKCS#8 "PRIVATE KEY" PEM holding a P-256 key.
func parsePrivatePEM(b []byte) (*ecdsa.PrivateKey, error) {
	blk, rest := pem.Decode(b)
	if blk == nil || blk.Type != "PRIVATE KEY" || len(rest) != 0 {
		return nil, errors.New("not a single PKCS#8 PRIVATE KEY PEM block")
	}
	k, err := x509.ParsePKCS8PrivateKey(blk.Bytes)
	if err != nil {
		return nil, err
	}
	ek, ok := k.(*ecdsa.PrivateKey)
	if !ok || ek.Curve != p256 {
		return nil, fmt.Errorf("not an ECDSA P-256 key")
	}
	return ek, nil
}

func privatePEM(k *ecdsa.PrivateKey) []byte {
	b, err := x509.MarshalPKCS8PrivateKey(k)
	if err != nil {
		panic(err)
	}
	return pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: b})
}
