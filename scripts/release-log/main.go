// Command release-log builds the release log check's mutation-only test
// vectors in testdata/release-log/ (VAULT-MESSAGING §11.10.1 "The release
// log check" and its 0.99.0 changelog entry; VAULT-RELEASES §7.1) from the
// committed TEST-ONLY keys, deterministically: two runs give the same bytes.
//
//	go run .            write the vectors
//	go run . -check     parse every file and compare it with a fresh build (CI)
//	go run . -verify    check served documents offline against TrustedRoots
//	                    (a JSON request on standard input: check.go; run by
//	                    check:manifest)
//	go run . -timestamp-query, go run . -check-timestamp
//	                    the sign step's RFC 3161 request, and the check of the
//	                    answer (timestamp.go; scripts/vault/sign-manifest.ts)
//	go run . -init-keys make any missing test key (once; changes every vector)
//
// Nothing here touches the network.
package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"unicode/utf8"

	protobundle "github.com/sigstore/protobuf-specs/gen/pb-go/bundle/v1"
	prototrustroot "github.com/sigstore/protobuf-specs/gen/pb-go/trustroot/v1"
	"github.com/sigstore/sigstore-go/pkg/root"
	"google.golang.org/protobuf/encoding/protojson"
)

func main() {
	dir := flag.String("dir", filepath.Join("..", "..", "testdata", "release-log"), "the vectors' directory")
	check := flag.Bool("check", false, "parse every file and compare with a fresh build; write nothing")
	initKeys := flag.Bool("init-keys", false, "create any missing test key")
	verify := flag.Bool("verify", false, "check the served documents of a JSON request on standard input; write the results as JSON")
	query := flag.Bool("timestamp-query", false, "write the RFC 3161 request for the signature of a JSON request on standard input")
	checkTimestamp := flag.Bool("check-timestamp", false, "check the RFC 3161 response of a JSON request on standard input against its roots")
	flag.Parse()
	for _, c := range []struct {
		on   bool
		name string
		run  func(io.Reader, io.Writer) error
	}{{*verify, "verify", runVerify}, {*query, "timestamp-query", runTimestampQuery}, {*checkTimestamp, "check-timestamp", runCheckTimestamp}} {
		if !c.on {
			continue
		}
		if err := c.run(os.Stdin, os.Stdout); err != nil {
			fmt.Fprintf(os.Stderr, "release-log %s: %v\n", c.name, err)
			os.Exit(1)
		}
		return
	}
	if err := run(*dir, *check, *initKeys); err != nil {
		fmt.Fprintln(os.Stderr, "release-log vectors:", err)
		os.Exit(1)
	}
}

func keyPath(name string) string { return "synthetic/keys/" + name + ".key.pem" }

func run(dir string, check, initKeys bool) error {
	if initKeys && !check {
		for _, n := range keyNames {
			p := filepath.Join(dir, keyPath(n))
			if _, err := os.Stat(p); err == nil {
				continue
			}
			k, err := ecdsa.GenerateKey(p256, rand.Reader)
			if err != nil {
				return err
			}
			if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
				return err
			}
			if err := os.WriteFile(p, privatePEM(k), 0o644); err != nil {
				return err
			}
			fmt.Println("created", p)
		}
	}
	k, priv, err := loadKeys(dir)
	if err != nil {
		return err
	}
	files := generate(k, priv)
	if !check {
		for p, b := range files {
			full := filepath.Join(dir, p)
			if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
				return err
			}
			if err := os.WriteFile(full, b, 0o644); err != nil {
				return err
			}
		}
		fmt.Printf("wrote %d files to %s\n", len(files), dir)
	}
	return verifyDir(dir, files, priv)
}

func loadKeys(dir string) (keySet, map[string][]byte, error) {
	priv := map[string][]byte{}
	keys := map[string]*ecdsa.PrivateKey{}
	for _, n := range keyNames {
		b, err := os.ReadFile(filepath.Join(dir, keyPath(n)))
		if err != nil {
			return keySet{}, nil, fmt.Errorf("test key %s: %w (go run . -init-keys makes missing keys)", n, err)
		}
		k, err := parsePrivatePEM(b)
		if err != nil {
			return keySet{}, nil, fmt.Errorf("test key %s: %w", n, err)
		}
		priv[keyPath(n)], keys[n] = b, k
	}
	return keySet{log: keys["test-log"], manifest: keys["test-manifest"], otherLog: keys["other-host-log"], unpinned: keys["unpinned-log"], expiredLog: keys["expired-log"]}, priv, nil
}

// verifyDir checks that the directory holds exactly the generated files
// (byte for byte) and the private keys, and that every file parses.
func verifyDir(dir string, files, priv map[string][]byte) error {
	var problems []string
	seen := map[string]bool{}
	err := filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		rel, _ := filepath.Rel(dir, path)
		rel = filepath.ToSlash(rel)
		seen[rel] = true
		b, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		want, generated := files[rel]
		_, isKey := priv[rel]
		switch {
		case generated && !bytes.Equal(b, want):
			problems = append(problems, rel+": differs from the generator's output (run go run . in scripts/release-log)")
		case !generated && !isKey:
			problems = append(problems, rel+": not a file the generator makes")
		}
		if err := parses(rel, b); err != nil {
			problems = append(problems, rel+": does not parse: "+err.Error())
		}
		return nil
	})
	if err != nil {
		return err
	}
	for p := range files {
		if !seen[p] {
			problems = append(problems, p+": missing")
		}
	}
	if len(problems) > 0 {
		sort.Strings(problems)
		return errors.New("\n  " + strings.Join(problems, "\n  "))
	}
	fmt.Printf("%s: %d files parse and match the generator\n", dir, len(seen))
	return nil
}

var strictProto = protojson.UnmarshalOptions{DiscardUnknown: false}

// parses checks one file by its kind.
func parses(rel string, b []byte) error {
	switch {
	case strings.HasSuffix(rel, ".key.pem"):
		_, err := parsePrivatePEM(b)
		return err
	case strings.HasSuffix(rel, ".pub.pem"):
		blk, rest := pem.Decode(b)
		if blk == nil || blk.Type != "PUBLIC KEY" || len(rest) != 0 {
			return errors.New("not one PUBLIC KEY block")
		}
		_, err := x509.ParsePKIXPublicKey(blk.Bytes)
		return err
	case strings.HasSuffix(rel, ".md"):
		if !utf8.Valid(b) {
			return errors.New("not UTF-8")
		}
		return nil
	case rel == "synthetic/trusted_root.json":
		return parseTrustedRoot(b)
	case rel == "synthetic/config.json":
		var c struct {
			Comment      string            `json:"comment"`
			TrustedRoot  string            `json:"trusted_root"`
			LogBaseURL   string            `json:"log_base_url"`
			FromSerial   int               `json:"from_serial"`
			ManifestKeys []manifestKeyJSON `json:"manifest_keys"`
		}
		return strictJSON(b, &c)
	case rel == "mutation/expected.json":
		var e struct {
			Comment string         `json:"comment"`
			Config  string         `json:"config"`
			Vectors []expectedJSON `json:"vectors"`
		}
		return strictJSON(b, &e)
	case strings.HasPrefix(rel, "mutation/") && strings.HasSuffix(rel, ".json"):
		_, err := parseServed(b)
		return err
	}
	return errors.New("unknown kind of file")
}

func strictJSON(b []byte, v any) error {
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		return err
	}
	if d.More() {
		return errors.New("trailing data")
	}
	return nil
}

func parseTrustedRoot(b []byte) error {
	var tr prototrustroot.TrustedRoot
	if err := strictProto.Unmarshal(b, &tr); err != nil {
		return err
	}
	_, err := root.NewTrustedRootFromJSON(b)
	return err
}

type servedDoc struct {
	Manifest string `json:"manifest"`
	Sig      string `json:"sig"`
	KeyID    string `json:"key_id"`
	Tlog     string `json:"tlog"`
}

// parseServed parses a served document and its tlog as a strict Sigstore
// bundle (protobuf-specs).
func parseServed(b []byte) (*protobundle.Bundle, error) {
	var d servedDoc
	if err := strictJSON(b, &d); err != nil {
		return nil, err
	}
	for _, f := range []string{d.Manifest, d.Sig, d.Tlog} {
		if _, err := base64.StdEncoding.Strict().DecodeString(f); err != nil {
			return nil, err
		}
	}
	raw, _ := base64.StdEncoding.DecodeString(d.Tlog)
	var bundle protobundle.Bundle
	if err := strictProto.Unmarshal(raw, &bundle); err != nil {
		return nil, fmt.Errorf("tlog: %w", err)
	}
	return &bundle, nil
}
