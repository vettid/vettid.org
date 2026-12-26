package main

import (
	"bytes"
	"crypto"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"time"

	"github.com/digitorus/timestamp"
	"github.com/sigstore/sigstore-go/pkg/root"
)

// The sign step's RFC 3161 timestamp (VAULT-RELEASES §7.1 "Profile and
// instances" and "Signing", steps 5 and 7): one token over SHA-256 of the
// envelope signature's DER bytes, without certificates; the authority's
// chain comes from the channel's TrustedRoots. The apps never read it.

type queryRequest struct {
	Signature []byte `json:"signature"`
}

// runTimestampQuery writes the DER time-stamp request for a signature.
func runTimestampQuery(in io.Reader, out io.Writer) error {
	var req queryRequest
	if err := readRequest(in, &req); err != nil {
		return err
	}
	if len(req.Signature) == 0 {
		return errors.New("the request needs a signature")
	}
	h := sha256.Sum256(req.Signature)
	q, err := (&timestamp.Request{HashAlgorithm: crypto.SHA256, HashedMessage: h[:]}).Marshal()
	if err != nil {
		return err
	}
	return json.NewEncoder(out).Encode(struct {
		Query []byte `json:"query"`
	}{q})
}

type timestampRequest struct {
	Signature []byte      `json:"signature"`
	Timestamp []byte      `json:"timestamp"`
	Roots     []namedFile `json:"roots"`
}

type timestampResult struct {
	Root    string   `json:"root"`
	Reasons []string `json:"reasons"`
}

// runCheckTimestamp checks a time-stamp response against the timestamp
// authorities of each root, and writes its time (RFC 3339, whole seconds)
// and what each root finds wrong with it: nothing, when it verifies.
func runCheckTimestamp(in io.Reader, out io.Writer) error {
	var req timestampRequest
	if err := readRequest(in, &req); err != nil {
		return err
	}
	if len(req.Signature) == 0 || len(req.Timestamp) == 0 || len(req.Roots) == 0 {
		return errors.New("the request needs signature, timestamp and roots")
	}
	var at string
	var broken []string
	ts, err := timestamp.ParseResponse(req.Timestamp)
	if err != nil {
		broken = append(broken, "timestamp_malformed: "+err.Error())
	} else {
		at = ts.Time.UTC().Truncate(time.Second).Format(time.RFC3339)
		if ts.HashAlgorithm != crypto.SHA256 {
			broken = append(broken, "timestamp_hash: the message imprint is not SHA-256")
		} else if h := sha256.Sum256(req.Signature); !bytes.Equal(ts.HashedMessage, h[:]) {
			broken = append(broken, "timestamp_signature: it is over another signature")
		}
		if len(ts.Certificates) != 0 {
			broken = append(broken, "timestamp_certificates: the bundle holds no certificates")
		}
	}
	results := []timestampResult{}
	for _, r := range req.Roots {
		reasons := append([]string{}, broken...)
		if len(broken) == 0 {
			if err := verifyTimestamp(req.Timestamp, req.Signature, r.Bytes); err != nil {
				reasons = append(reasons, "timestamp_invalid: "+err.Error())
			}
		}
		results = append(results, timestampResult{r.Name, reasons})
	}
	return json.NewEncoder(out).Encode(struct {
		Time    string            `json:"time"`
		Results []timestampResult `json:"results"`
	}{at, results})
}

// verifyTimestamp: one of the root's authorities issued the token over the
// signature, within its validity (sigstore-go).
func verifyTimestamp(token, signature, rootJSON []byte) error {
	if err := parseTrustedRoot(rootJSON); err != nil {
		return fmt.Errorf("the root is not usable: %w", err)
	}
	tr, err := root.NewTrustedRootFromJSON(rootJSON)
	if err != nil {
		return fmt.Errorf("the root is not usable: %w", err)
	}
	errs := []error{errors.New("no timestamp authority of the root issued it")}
	for _, tsa := range tr.TimestampingAuthorities() {
		if _, err := tsa.Verify(token, signature); err == nil {
			return nil
		} else {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

func readRequest(in io.Reader, v any) error {
	b, err := io.ReadAll(in)
	if err != nil {
		return err
	}
	if err := strictJSON(b, v); err != nil {
		return fmt.Errorf("the request: %w", err)
	}
	return nil
}
