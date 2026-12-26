package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// logClient is one part of a run's requests of a log, under one budget for
// all of them, retries included: votes' client for the checkpoint, proofs and
// entries, and the index search below. It is not for concurrent use.
type logClient struct {
	rekor *rekor.Client
	index indexSearch
	max   int
	tap   *statusTap
	// quick: the request may be sent once; no pause follows its failure.
	quick bool
	// split: an entry was not served in this run while the log answered for
	// others, so a request for several that fails is not repeated as a whole.
	split bool
}

// statusTap remembers the last answer's status: a request that votes' client
// may send only once comes back as "over the cap", without it.
type statusTap struct {
	next http.RoundTripper
	last int
}

func (t *statusTap) RoundTrip(r *http.Request) (*http.Response, error) {
	t.last = 0
	resp, err := t.next.RoundTrip(r)
	if err == nil {
		t.last = resp.StatusCode
	}
	return resp, err
}

const allTries = 5 // votes' client: one request and four repeats

func (m *monitor) client(host string, budget int) *logClient {
	hc := http.Client{}
	if m.HTTP != nil {
		hc = *m.HTTP
	}
	if hc.Transport == nil {
		hc.Transport = http.DefaultTransport
	}
	l := &logClient{max: budget, tap: &statusTap{next: hc.Transport}}
	hc.Transport = l.tap
	hc.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	l.rekor = &rekor.Client{Base: m.base(host), HTTP: &hc, Attempt: m.limits().AttemptTime, Now: m.Now, Sleep: func(ctx context.Context, d time.Duration) error {
		if l.quick && d == time.Second {
			return ctx.Err()
		}
		return m.sleep(ctx, d)
	}}
	l.index = indexSearch{base: m.base(host), http: &hc, sleep: m.sleep, attempt: m.limits().AttemptTime}
	return l
}

func (l *logClient) left() int { return l.max - l.rekor.Requests() - l.index.n }

// allow lets the next call send up to n requests.
func (l *logClient) allow(n int) error {
	left := l.left()
	if left <= 0 {
		return rekor.ErrCap
	}
	l.rekor.Max, l.quick, l.tap.last = l.rekor.Requests()+min(n, left), n == 1, 0
	return nil
}

func (l *logClient) LogInfo(ctx context.Context) (*rekor.LogInfo, error) {
	if err := l.allow(allTries); err != nil {
		return nil, err
	}
	return l.rekor.LogInfo(ctx)
}

func (l *logClient) ConsistencyProof(ctx context.Context, first, last int64, tree string) ([]string, error) {
	if err := l.allow(allTries); err != nil {
		return nil, err
	}
	return l.rekor.ConsistencyProof(ctx, first, last, tree)
}

func (l *logClient) search(ctx context.Context, query any) ([]string, error) {
	l.index.max = l.index.n + l.left()
	return l.index.find(ctx, query)
}

// want is an entry to ask for: by its ID, or by its global index.
type want struct {
	id    string
	index int64
}

func (l *logClient) entries(ctx context.Context, wants []want, tries int) (map[string]*rekor.Entry, error) {
	if err := l.allow(tries); err != nil {
		return nil, err
	}
	var ids []string
	var indexes []int64
	for _, w := range wants {
		if w.id != "" {
			ids = append(ids, w.id)
		} else {
			indexes = append(indexes, w.index)
		}
	}
	var got map[string]*rekor.Entry
	var err error
	if len(ids) > 0 {
		got, err = l.rekor.Entries(ctx, ids)
	} else {
		got, err = l.rekor.EntriesAt(ctx, indexes)
	}
	if errors.Is(err, rekor.ErrCap) && l.left() > 0 {
		// Not the budget: the last try allowed here got no answer.
		err = fmt.Errorf("%w: the request for entries", rekor.ErrUnavailable)
		if l.tap.last != 0 {
			err = &rekor.StatusError{Path: "/api/v1/log/entries/retrieve", Status: l.tap.last}
		}
	}
	return got, err
}

// What came of asking for one entry.
const (
	notAsked = iota
	served
	absent  // the log answered, without it
	refused // the log gives no answer for it, and does for others
)

type given struct {
	state int
	id    string
	entry *rekor.Entry
	err   error // of a refused one
}

// ends: the run's budget or time ended a request, not the log.
func ends(err error) bool {
	return errors.Is(err, rekor.ErrCap) || isStopped(err)
}

func tooFast(err error) bool {
	var s *rekor.StatusError
	return errors.As(err, &s) && s.Status == http.StatusTooManyRequests
}

// ask asks for up to MaxBatch entries. If the log gives no whole answer for
// them together, it asks for each half, and so on: one entry that the log
// can't serve must not keep the others from being seen. An error means that
// the log answers nothing now, or that the run ended; what has an answer is
// given with it, in order.
func (c *channelRun) ask(ctx context.Context, l *logClient, wants []want) ([]given, error) {
	out := make([]given, len(wants))
	match := func(i int, got map[string]*rekor.Entry) {
		out[i] = given{state: absent}
		for id, e := range got {
			if !validID(id) || wants[i].id == "" && e.LogIndex != wants[i].index || wants[i].id != "" && !sameEntry(id, wants[i].id) {
				continue
			}
			out[i] = given{state: served, id: id, entry: e}
			c.s.Good = id
		}
	}
	tries := allTries
	if l.split {
		tries = 1
	}
	sure := false   // since the first failure, the log answered for another entry
	var since []int // what was refused after the last answer for another one
	var part func(from, to, tries int) error
	part = func(from, to, tries int) error {
		got, err := l.entries(ctx, wants[from:to], tries)
		if err != nil && !ends(err) && !tooFast(err) && to-from > 1 {
			mid := from + (to-from+1)/2
			if err := part(from, mid, 1); err != nil {
				return err
			}
			return part(mid, to, 1)
		}
		if err != nil && !ends(err) && !tooFast(err) {
			// One alone. Whether that is about the entry, another one tells.
			if !sure {
				var stop error
				if sure, stop = c.answers(ctx, l, wants); stop != nil {
					return stop
				}
			}
			if !sure {
				return err
			}
			if got, err = l.entries(ctx, wants[from:to], 1); err != nil && !ends(err) && !tooFast(err) {
				out[from] = given{state: refused, err: err}
				since = append(since, from)
				l.split = true
				return nil
			}
		}
		if err != nil {
			return err
		}
		sure, since = true, nil
		for i := from; i < to; i++ {
			match(i, got)
		}
		return nil
	}
	if err := part(0, len(wants), tries); err != nil || len(since) == 0 {
		return out, err
	}
	// The log may have stopped answering in the middle of it.
	still, err := c.answers(ctx, l, wants)
	if err == nil && !still {
		err = out[since[0]].err
	}
	if err != nil {
		for i := since[0]; i < len(out); i++ {
			out[i] = given{}
		}
	}
	return out, err
}

// answers says whether the log serves an entry that it has served before,
// or its first one: then its silence on another is about that entry.
func (c *channelRun) answers(ctx context.Context, l *logClient, but []want) (bool, error) {
	known := []want{{index: 0}}
	if c.s.Good != "" {
		known = []want{{id: c.s.Good}, {index: 0}}
	}
	for _, w := range known {
		if slices.Contains(but, w) {
			continue
		}
		got, err := l.entries(ctx, []want{w}, 2)
		if ends(err) || tooFast(err) {
			return false, err
		}
		if err == nil && len(got) > 0 {
			return true, nil
		}
	}
	return false, nil
}

// indexSearch asks Rekor's index: POST /api/v1/index/retrieve, which adds
// nothing to the log. votes' client searches by `publicKey` alone, and Rekor
// indexes the key of a `dsse` or `intoto` entry as `sha256:<SHA-256 of its
// PEM>`, which only a search by `hash` finds.
type indexSearch struct {
	base    string
	http    *http.Client
	sleep   func(ctx context.Context, d time.Duration) error
	attempt time.Duration
	max, n  int
}

const maxIndexAnswer = 16 << 20

// errFlood: the index names more entries than an answer may hold.
var errFlood = errors.New("more entries than an answer may name")

var searchPauses = []time.Duration{time.Second, 2 * time.Second, 4 * time.Second, 8 * time.Second}

func byHash(sha string) any { return map[string]string{"hash": "sha256:" + sha} }

// byKey finds the entries of the kinds that Rekor indexes by the PEM itself.
func byKey(k manifestKey) any {
	return map[string]any{"publicKey": map[string]any{"format": "x509", "content": k.pem()}}
}

func (h *indexSearch) find(ctx context.Context, query any) ([]string, error) {
	const path = "/api/v1/index/retrieve"
	body, _ := json.Marshal(query)
	try := func() ([]string, error) {
		actx, cancel := context.WithTimeout(ctx, h.attempt)
		defer cancel()
		req, err := http.NewRequestWithContext(actx, http.MethodPost, h.base+path, bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/json")
		req.Header.Set("Content-Type", "application/json")
		resp, err := h.http.Do(req)
		if err != nil {
			return nil, fmt.Errorf("%w: %s: %v", rekor.ErrUnavailable, path, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil, &rekor.StatusError{Path: path, Status: resp.StatusCode}
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, maxIndexAnswer+1))
		if len(b) > maxIndexAnswer {
			return nil, fmt.Errorf("%w: over %d bytes", errFlood, maxIndexAnswer)
		}
		if err != nil {
			return nil, fmt.Errorf("%w: %s: %v", rekor.ErrUnavailable, path, err)
		}
		var ids []string
		if err := json.Unmarshal(b, &ids); err != nil || ids == nil {
			return nil, fmt.Errorf("%w: %s did not answer with a list of entry IDs", rekor.ErrBadAnswer, path)
		}
		return ids, nil
	}
	for i := 0; ; i++ {
		if h.n >= h.max {
			return nil, rekor.ErrCap
		}
		h.n++
		if err := h.sleep(ctx, rekor.Gap); err != nil {
			return nil, err
		}
		ids, err := try()
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if err == nil || !isUnavailable(err) || i == len(searchPauses) {
			return ids, err
		}
		if err := h.sleep(ctx, searchPauses[i]); err != nil {
			return nil, err
		}
	}
}

// results are the entry IDs of a run's searches.
type results struct {
	ids map[string]bool
	// in: by search, the leaf hashes it named.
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
		r.in[search][leafOf(id)] = true
		r.ids[id] = true
	}
	return nil
}

func pemHash(k manifestKey) string {
	sum := sha256.Sum256(k.pem())
	return hex.EncodeToString(sum[:])
}
