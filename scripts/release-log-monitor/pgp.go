package main

// OpenPGP is read with the maintained fork of the package that Rekor v1 reads
// it with (golang.org/x/crypto/openpgp, which is not maintained any more).
// Nothing is signed or decrypted.
import (
	"bytes"
	stdecdsa "crypto/ecdsa"
	"crypto/elliptic"

	"github.com/ProtonMail/go-crypto/openpgp"
	"github.com/ProtonMail/go-crypto/openpgp/armor"
	"github.com/ProtonMail/go-crypto/openpgp/ecdsa"
	"github.com/ProtonMail/go-crypto/openpgp/packet"
)

// pgpSigners gives the P-256 keys of an OpenPGP keyring that are shown to
// have signed: the one that a detached signature names as its issuer, unless
// another key in the ring has the same (short) ID, and each entity's primary
// key, whose signature over its own user ID the parser verifies. Rekor
// verified the detached signature against the ring when it took the entry.
// Any other key in it, an encryption subkey for one, can be a stranger's
// copy of ours.
func pgpSigners(ring, sig []byte) []*stdecdsa.PublicKey {
	var keys openpgp.EntityList
	if !bytes.HasPrefix(ring, []byte("-----BEGIN PGP")) {
		return nil
	}
	for rest := ring; ; {
		i := bytes.Index(rest, []byte("-----BEGIN PGP"))
		if i < 0 {
			break
		}
		rest = rest[i:]
		end := bytes.Index(rest, []byte("-----END PGP"))
		if end < 0 {
			break
		}
		if nl := bytes.IndexByte(rest[end:], '\n'); nl >= 0 {
			end += nl + 1
		} else {
			end = len(rest)
		}
		if blk, err := armor.Decode(bytes.NewReader(rest[:end])); err == nil {
			if es, err := openpgp.ReadKeyRing(blk.Body); err == nil {
				keys = append(keys, es...)
			}
		}
		rest = rest[end:]
	}
	var out []*stdecdsa.PublicKey
	add := func(p *packet.PublicKey) {
		k, ok := p.PublicKey.(*ecdsa.PublicKey)
		if curve, err := p.Curve(); !ok || err != nil || curve != packet.CurveNistP256 {
			return
		}
		if pub, err := stdecdsa.ParseUncompressedPublicKey(elliptic.P256(), k.MarshalPoint()); err == nil {
			out = append(out, pub)
		}
	}
	for _, e := range keys {
		add(e.PrimaryKey)
	}
	if issuer, ok := pgpIssuer(sig); ok {
		if with := keys.KeysById(issuer); len(with) == 1 {
			add(with[0].PublicKey)
		}
	}
	return out
}

func pgpIssuer(sig []byte) (uint64, bool) {
	packets := packet.NewReader(bytes.NewReader(sig))
	if blk, err := armor.Decode(bytes.NewReader(sig)); err == nil {
		packets = packet.NewReader(blk.Body)
	}
	p, err := packets.Next()
	if err != nil {
		return 0, false
	}
	if s, ok := p.(*packet.Signature); ok && s.IssuerKeyId != nil {
		return *s.IssuerKeyId, true
	}
	return 0, false
}
