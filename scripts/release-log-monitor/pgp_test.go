package main

import (
	"bytes"
	"crypto"
	stdecdsa "crypto/ecdsa"
	"crypto/elliptic"
	"crypto/x509"
	"testing"
	"time"

	"github.com/ProtonMail/go-crypto/openpgp"
	"github.com/ProtonMail/go-crypto/openpgp/armor"
	"github.com/ProtonMail/go-crypto/openpgp/ecdsa"
	"github.com/ProtonMail/go-crypto/openpgp/packet"
)

// Our key as a subkey of someone else's: it is a signer only of what names
// it as its issuer. (testdata/bodies.json has the other cases, as entries.)
func TestOpenPGPSubkey(t *testing.T) {
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	now := time.Unix(1700000000, 0)
	cfg := &packet.Config{Time: func() time.Time { return now }, DefaultHash: crypto.SHA256}
	e, err := openpgp.NewEntity("TEST-ONLY", "", "test@example.org", cfg)
	check(err)
	for _, id := range e.Identities {
		check(id.SelfSignature.SignUserId(id.UserId.Id, e.PrimaryKey, e.PrivateKey, cfg))
	}
	p256 := *cfg
	p256.Algorithm, p256.Curve = packet.PubKeyAlgoECDSA, packet.CurveNistP256
	ours, err := openpgp.NewEntity("TEST-ONLY 2", "", "test2@example.org", &p256)
	check(err)
	pub, err := stdecdsa.ParseUncompressedPublicKey(elliptic.P256(), ours.PrimaryKey.PublicKey.(*ecdsa.PublicKey).MarshalPoint())
	check(err)
	spki, err := x509.MarshalPKIXPublicKey(pub)
	check(err)
	k, err := parseKey(b64(spki))
	check(err)
	copied := *ours.PrimaryKey
	sub := &copied
	sub.IsSubkey = true
	bind := &packet.Signature{SigType: packet.SigTypeSubkeyBinding, PubKeyAlgo: e.PrimaryKey.PubKeyAlgo, Hash: crypto.SHA256, CreationTime: now, IssuerKeyId: &e.PrimaryKey.KeyId}
	check(bind.SignKey(sub, e.PrivateKey, cfg))
	e.Subkeys = []openpgp.Subkey{{PublicKey: sub, Sig: bind}}
	var ring bytes.Buffer
	w, err := armor.Encode(&ring, openpgp.PublicKeyType, nil)
	check(err)
	check(e.Serialize(w))
	check(w.Close())
	for name, by := range map[string]*openpgp.Entity{"ours": ours, "theirs": e} {
		var sig bytes.Buffer
		check(openpgp.ArmoredDetachSign(&sig, by, bytes.NewReader([]byte("x")), cfg))
		id, _ := verifierOf(b64(ring.Bytes()), sig.Bytes(), []manifestKey{k})
		if (id == k.ID) != (name == "ours") {
			t.Errorf("signed by %s: key %q", name, id)
		}
	}
}
