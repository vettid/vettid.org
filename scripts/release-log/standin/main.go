// Command standin plays a timestamp authority for the sign step's tests
// (test/release-log-standin.ts), with a key and chain it makes itself.
// It opens no connection: a JSON request on standard input, a JSON answer
// on standard output.
//
//	{"op":"init"}   a new authority: {"key", "leaf", "root"} (DER, base64)
//	{"op":"reply"}  the response to "query", at "time" (RFC 3339), under
//	                "key" and "leaf"; "embed" puts the certificate in it
package main

import (
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/asn1"
	"encoding/json"
	"fmt"
	"math/big"
	"os"
	"time"

	"github.com/digitorus/timestamp"
)

type request struct {
	Op    string    `json:"op"`
	Query []byte    `json:"query"`
	Time  time.Time `json:"time"`
	Key   []byte    `json:"key"`
	Leaf  []byte    `json:"leaf"`
	Embed bool      `json:"embed"`
}

func main() {
	var r request
	err := json.NewDecoder(os.Stdin).Decode(&r)
	var answer map[string][]byte
	if err == nil {
		switch r.Op {
		case "init":
			answer, err = authority()
		case "reply":
			answer, err = reply(r)
		default:
			err = fmt.Errorf("unknown op %q", r.Op)
		}
	}
	if err == nil {
		err = json.NewEncoder(os.Stdout).Encode(answer)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "standin:", err)
		os.Exit(1)
	}
}

func authority() (map[string][]byte, error) {
	rootKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	leafKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	from, to := time.Date(2025, 1, 1, 0, 0, 0, 0, time.UTC), time.Date(2045, 1, 1, 0, 0, 0, 0, time.UTC)
	ca := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "TEST-ONLY stand-in root"}, NotBefore: from, NotAfter: to,
		KeyUsage: x509.KeyUsageCertSign, BasicConstraintsValid: true, IsCA: true}
	root, err := x509.CreateCertificate(rand.Reader, ca, ca, &rootKey.PublicKey, rootKey)
	if err != nil {
		return nil, err
	}
	// RFC 3161 §2.3: the one extended key usage, time stamping, is critical.
	eku, err := asn1.Marshal([]asn1.ObjectIdentifier{{1, 3, 6, 1, 5, 5, 7, 3, 8}})
	if err != nil {
		return nil, err
	}
	leafCert := &x509.Certificate{SerialNumber: big.NewInt(2), Subject: pkix.Name{CommonName: "TEST-ONLY stand-in timestamps"}, NotBefore: from, NotAfter: to,
		KeyUsage: x509.KeyUsageDigitalSignature, ExtraExtensions: []pkix.Extension{{Id: asn1.ObjectIdentifier{2, 5, 29, 37}, Critical: true, Value: eku}}}
	leaf, err := x509.CreateCertificate(rand.Reader, leafCert, ca, &leafKey.PublicKey, rootKey)
	if err != nil {
		return nil, err
	}
	key, err := x509.MarshalPKCS8PrivateKey(leafKey)
	if err != nil {
		return nil, err
	}
	return map[string][]byte{"key": key, "leaf": leaf, "root": root}, nil
}

func reply(r request) (map[string][]byte, error) {
	q, err := timestamp.ParseRequest(r.Query)
	if err != nil {
		return nil, err
	}
	key, err := x509.ParsePKCS8PrivateKey(r.Key)
	if err != nil {
		return nil, err
	}
	leaf, err := x509.ParseCertificate(r.Leaf)
	if err != nil {
		return nil, err
	}
	ts := timestamp.Timestamp{HashAlgorithm: q.HashAlgorithm, HashedMessage: q.HashedMessage, Time: r.Time, Nonce: q.Nonce,
		Policy: asn1.ObjectIdentifier{1, 2, 3, 4, 1}, AddTSACertificate: r.Embed || q.Certificates}
	b, err := ts.CreateResponseWithOpts(leaf, key.(crypto.Signer), crypto.SHA256)
	return map[string][]byte{"response": b}, err
}
