// Command fetchroot fetches a Sigstore instance's TrustedRoot through its
// TUF repository with sigstore-go's TUF client (go-tuf v2), which verifies
// the whole metadata chain from the root embedded in sigstore-go, and
// writes the target's bytes unchanged (VAULT-RELEASES §7.1 "The trusted
// roots"). Read-only: it only fetches.
//
//	go run ./fetchroot -instance staging -out ../../vault/release-log/staging/trusted_root.json
//	go run ./fetchroot -instance production -out ../../vault/release-log/production/trusted_root.json
//
// It prints the TUF root version the fetch was verified under and the
// file's sha256, for SOURCE.md.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"github.com/sigstore/sigstore-go/pkg/tuf"
)

func main() {
	instance := flag.String("instance", "", "staging or production (required)")
	out := flag.String("out", "", "where to write trusted_root.json")
	flag.Parse()
	rootJSON, mirror := tuf.StagingRoot(), tuf.StagingMirror
	switch {
	case *out == "" || *instance == "":
		fmt.Fprintln(os.Stderr, "usage: fetchroot -instance staging|production -out <file>")
		os.Exit(2)
	case *instance == "production":
		rootJSON, mirror = tuf.DefaultRoot(), tuf.DefaultMirror
	case *instance != "staging":
		fmt.Fprintln(os.Stderr, "fetchroot: unknown instance", *instance)
		os.Exit(2)
	}
	cache, err := os.MkdirTemp("", "fetchroot-tuf-")
	if err != nil {
		fail(err)
	}
	defer os.RemoveAll(cache)
	opts := tuf.DefaultOptions().
		WithRoot(rootJSON).
		WithRepositoryBaseURL(mirror).
		WithCachePath(cache).
		WithCacheValidity(0)
	c, err := tuf.New(opts)
	if err != nil {
		fail(err)
	}
	b, err := c.GetTarget("trusted_root.json")
	if err != nil {
		fail(err)
	}
	// The root the metadata was verified under: the client persists the
	// newest trusted root.json in its cache.
	var root struct {
		Signed struct {
			Version int    `json:"version"`
			Expires string `json:"expires"`
		} `json:"signed"`
	}
	rb, err := os.ReadFile(filepath.Join(cache, tuf.URLToPath(mirror), "root.json"))
	if err != nil {
		fail(err)
	}
	if err := json.Unmarshal(rb, &root); err != nil {
		fail(err)
	}
	if err := os.WriteFile(*out, b, 0o644); err != nil {
		fail(err)
	}
	sum := sha256.Sum256(b)
	fmt.Printf("mirror %s\ntuf_root_version %d (expires %s)\nsha256 %s  %s\n", mirror, root.Signed.Version, root.Signed.Expires, hex.EncodeToString(sum[:]), *out)
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "fetchroot:", err)
	os.Exit(1)
}
