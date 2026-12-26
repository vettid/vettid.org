package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// hashSearch asks Rekor's index by hash, which votes' rekor package does not
// do: Rekor indexes the key of a `dsse` or `intoto` entry as
// `sha256:<SHA-256 of its PEM>`, and only a search by `hash` finds that. Its
// search by `publicKey` finds the entries of the other kinds. This sends one
// request, POST /api/v1/index/retrieve, which adds nothing to the log.
type hashSearch struct {
	Base  string
	HTTP  *http.Client
	Sleep func(ctx context.Context, d time.Duration) error
	Max   int
	n     int
}

const maxIndexAnswer = 16 << 20

var searchPauses = []time.Duration{time.Second, 2 * time.Second, 4 * time.Second, 8 * time.Second}

func (h *hashSearch) find(ctx context.Context, sha string) ([]string, error) {
	const path = "/api/v1/index/retrieve"
	body, _ := json.Marshal(map[string]string{"hash": "sha256:" + sha})
	hc := *h.HTTP
	hc.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	try := func() ([]string, error) {
		actx, cancel := context.WithTimeout(ctx, attemptTime)
		defer cancel()
		req, err := http.NewRequestWithContext(actx, http.MethodPost, h.Base+path, bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/json")
		req.Header.Set("Content-Type", "application/json")
		resp, err := hc.Do(req)
		if err != nil {
			return nil, fmt.Errorf("%w: %s: %v", rekor.ErrUnavailable, path, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil, &rekor.StatusError{Path: path, Status: resp.StatusCode}
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, maxIndexAnswer+1))
		if err != nil {
			return nil, fmt.Errorf("%w: %s: %v", rekor.ErrUnavailable, path, err)
		}
		var ids []string
		if len(b) > maxIndexAnswer {
			return nil, fmt.Errorf("%w: %s: over %d bytes", rekor.ErrBadAnswer, path, maxIndexAnswer)
		}
		if err := json.Unmarshal(b, &ids); err != nil || ids == nil {
			return nil, fmt.Errorf("%w: %s did not answer with a list of entry IDs", rekor.ErrBadAnswer, path)
		}
		return ids, nil
	}
	for i := 0; ; i++ {
		if h.n >= h.Max {
			return nil, rekor.ErrCap
		}
		h.n++
		if err := h.Sleep(ctx, rekor.Gap); err != nil {
			return nil, err
		}
		ids, err := try()
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if err == nil || !isUnavailable(err) || i == len(searchPauses) {
			return ids, err
		}
		if err := h.Sleep(ctx, searchPauses[i]); err != nil {
			return nil, err
		}
	}
}

// results are the entry IDs of a run's searches, by leaf hash.
type results struct {
	ids map[string]string
	// by search: the key's (key_id) and the payload's (its hash)
	in map[string]map[string]bool
}

func (r *results) add(search string, ids []string) error {
	if r.in[search] == nil {
		r.in[search] = map[string]bool{}
	}
	for _, id := range ids {
		id = strings.ToLower(id)
		if !validID(id) {
			return fmt.Errorf("%w: the index names %.100q, which is not an entry ID", rekor.ErrBadAnswer, id)
		}
		leaf := leafOf(id)
		r.in[search][leaf] = true
		if have := r.ids[leaf]; len(have) < len(id) {
			r.ids[leaf] = id
		}
	}
	return nil
}

func pemHash(k manifestKey) string {
	sum := sha256.Sum256(k.pem())
	return hex.EncodeToString(sum[:])
}
