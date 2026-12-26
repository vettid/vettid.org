package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// monitor is one run's surroundings. What depends on the host it runs on is
// behind the interfaces.
type monitor struct {
	Source    source
	Store     stateStore
	Notifiers []notifier // the first is the main channel, the second reaches the phone
	Heart     heartbeat
	Rules     *rulesClient
	HTTP      *http.Client
	Now       func() time.Time
	Sleep     func(ctx context.Context, d time.Duration) error
	// Base is a log's URL by host (tests).
	Base func(host string) string
	// ScanRequests and ScanTime override the scan's caps (an owner-run catch-up).
	ScanRequests int
	ScanTime     time.Duration
	Admin        admin
}

// admin is what an owner-run job asks for; the zero value asks nothing.
type admin struct {
	Bootstrap         bool
	BootstrapReplaces string // the SHA-256 of a state that can't be read
	Pin               rekor.Admin
	AcceptRules       string
}

// report is what a run did for one name, as its output.
type report struct {
	Name string `json:"name"`
	// Checked says what was looked at, in words; Unchecked what was not, and
	// why. A run that checked nothing says so and puts no heartbeat.
	Checked   []string `json:"checked"`
	Unchecked []string `json:"unchecked"`
	Entries   int      `json:"entries"`
	Rows      int      `json:"rows"`
	Behind    uint64   `json:"behind"` // entries the scan has still to read
	Scanned   uint64   `json:"scanned"`
	Warnings  []string `json:"warnings"`
	Findings  []string `json:"findings"`
	Open      []string `json:"open_alarms"`
	Unsent    int      `json:"unsent"`
	Commit    string   `json:"commit,omitempty"`
	Error     string   `json:"error,omitempty"`
	Heartbeat bool     `json:"heartbeat"`
	// silent: no heartbeat, since the log left something unanswered.
	silent bool
}

func isUnavailable(err error) bool { return errors.Is(err, rekor.ErrUnavailable) }
func isStopped(err error) bool {
	return errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded)
}

func (m *monitor) to() []string {
	var out []string
	for _, n := range m.Notifiers {
		out = append(out, n.Name())
	}
	return out
}

// run does one name (a channel, or the repository's rules): loads its state,
// checks, writes the state back, sends what there is to send, and puts the
// heartbeat if it did its work.
func (m *monitor) run(ctx context.Context, name string, check func(ctx context.Context, s *state, r *report) runResult) *report {
	r := &report{Name: name, Checked: []string{}, Unchecked: []string{}, Warnings: []string{}, Findings: []string{}, Open: []string{}}
	// Writing back and sending go on when the run itself is stopped.
	after, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Minute)
	defer cancel()
	raw, was, err := m.Store.Load(ctx, name)
	if err != nil {
		r.Error = "the state could not be read: " + err.Error()
		return r
	}
	s := newState(name)
	keep := true // the state can be written back
	var noState *finding
	if raw == nil || version(raw) == version([]byte{}) {
		if !m.Admin.Bootstrap {
			noState = &finding{Class: classNoState, Severity: sevAlarm, Key: classNoState, Detail: "there is no state: a first run, or a lost state, needs the owner's -bootstrap"}
		}
	} else if s, err = parseState(raw, name); err != nil {
		s = newState(name)
		if !m.Admin.Bootstrap || strings.ToLower(m.Admin.BootstrapReplaces) != version(raw) {
			noState = &finding{Class: classNoState, Severity: sevAlarm, Key: classNoState, Detail: fmt.Sprintf("the state can't be read (%v); -bootstrap has to name its SHA-256, %s", err, version(raw))}
		}
	} else if m.Admin.Bootstrap && (len(s.Pin) > 0 || s.Rules != nil) {
		r.Error = "-bootstrap refused: there is a state"
		return r
	}
	keep = noState == nil

	res := check(ctx, s, r)
	if res.refused != nil {
		r.Error = res.refused.Error()
		return r
	}
	now := m.Now()
	if noState != nil {
		res.findings = append([]finding{*noState}, res.findings...)
	}
	s.merge(now, res.findings, res.complete, res.acked, m.to())
	for _, f := range res.findings {
		r.Findings = append(r.Findings, f.Class+": "+f.Detail)
	}
	for _, o := range s.Open {
		r.Open = append(r.Open, o.Class+": "+o.Detail)
	}
	sort.Strings(r.Open)
	r.Entries = len(s.Items)
	whole := len(r.Unchecked) == 0 && len(r.Checked) > 0
	if whole {
		s.LastWhole = now.UTC()
	}
	// The outbox is stored before anything is sent: a message may go out
	// twice, but none is lost with the run.
	saved := keep
	if keep {
		if was, err = m.save(after, s, was); err != nil {
			saved, r.Error = false, "the state could not be written: "+err.Error()
		}
	}
	m.deliver(after, s, r)
	if saved {
		if _, err = m.save(after, s, was); err != nil {
			saved, r.Error = false, "the state could not be written: "+err.Error()
		}
	}
	if saved && !r.silent && len(r.Checked) > 0 && r.Unsent == 0 && r.Error == "" && ctx.Err() == nil {
		if err := m.Heart.Beat(after, name, strings.Join(r.Checked, "; ")); err != nil {
			r.Error = "the heartbeat could not be put: " + err.Error()
		} else {
			r.Heartbeat = true
		}
	}
	if ctx.Err() != nil && r.Error == "" {
		r.Error = "the run was stopped before its end"
	}
	return r
}

func (m *monitor) save(ctx context.Context, s *state, was string) (string, error) {
	b, err := json.Marshal(s)
	if err != nil {
		return was, err
	}
	return m.Store.Save(ctx, s.Name, b, was)
}

func (m *monitor) deliver(ctx context.Context, s *state, r *report) {
	var left []*message
	for _, msg := range s.Outbox {
		var to []string
		for _, name := range msg.To {
			i := slices.IndexFunc(m.Notifiers, func(n notifier) bool { return n.Name() == name })
			err := errors.New("no such channel")
			if i >= 0 {
				err = m.Notifiers[i].Send(ctx, msg)
			}
			if err != nil {
				to = append(to, name)
				r.Warnings = append(r.Warnings, fmt.Sprintf("message %s was not sent by %s: %v", msg.ID, name, err))
			}
		}
		if msg.To = to; len(to) > 0 {
			left = append(left, msg)
		}
	}
	s.Outbox, r.Unsent = left, len(left)
}

// runResult is what a check gives back to run.
type runResult struct {
	findings []finding
	complete map[string]bool
	acked    func(finding) bool
	refused  error // an owner-run step that does not apply: nothing is recorded
}

// channelRun is the check of one channel.
type channelRun struct {
	m      *monitor
	ch     channel
	s      *state
	r      *report
	rec    *channelRecord
	now    time.Time
	out    []finding
	done   map[string]bool
	view   *logView
	client *rekor.Client
	// unavailable: a request of the log got no answer in this run.
	unavailable bool
	pinOK       bool
	searched    time.Time
	results     results
	complete    map[string]bool // searches that answered, by results.in's name
}

func (c *channelRun) find(class, severity, scope, key, format string, a ...any) {
	c.out = append(c.out, finding{Class: class, Severity: severity, Key: strings.TrimSpace(class + " " + key), Scope: scope, Detail: fmt.Sprintf(format, a...)})
}

func (c *channelRun) unchecked(format string, a ...any) {
	c.r.Unchecked = append(c.r.Unchecked, fmt.Sprintf(format, a...))
}
func (c *channelRun) checked(format string, a ...any) {
	c.r.Checked = append(c.r.Checked, fmt.Sprintf(format, a...))
}

// trouble files an error of the log: no answer, an answer that is wrong, an
// endpoint that is gone, or the run's own end. It never says "nothing found".
func (c *channelRun) trouble(scope, what string, err error) {
	c.unchecked("%s: %v", what, err)
	switch {
	case isUnavailable(err):
		c.unavailable = true
	case errors.Is(err, context.Canceled):
	case errors.Is(err, context.DeadlineExceeded):
		// The time for the log ran out while waiting for it.
		c.unavailable = true
	case errors.Is(err, rekor.ErrCap):
		c.find(classIncomplete, sevAlarm, scope, scope, "%s needs more requests than a run may make: the rest waits for the next run", what)
	case errors.Is(err, rekor.ErrInconsistent):
		c.find(classInconsistent, sevAlarm, scope, what, "%s: %v", what, err)
	case errors.Is(err, rekor.ErrUnverified):
		c.find(classUnverified, sevAlarm, scope, what, "%s: %v", what, err)
	default:
		c.find(classUnavailable, sevAlarm, scope, scope, "%s: %v", what, err)
	}
}

func (m *monitor) sleep(ctx context.Context, d time.Duration) error {
	if m.Sleep != nil {
		return m.Sleep(ctx, d)
	}
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}

func (m *monitor) rekor(host string, limit int) *rekor.Client {
	return &rekor.Client{Base: m.base(host), HTTP: m.HTTP, Max: limit, Attempt: attemptTime, Now: m.Now, Sleep: m.sleep}
}

func (m *monitor) base(host string) string {
	if m.Base != nil {
		return m.Base(host)
	}
	return "https://" + host
}

// checkChannel is a channel's whole check.
func (m *monitor) checkChannel(ch channel) func(ctx context.Context, s *state, r *report) runResult {
	return func(ctx context.Context, s *state, r *report) runResult {
		c := &channelRun{m: m, ch: ch, s: s, r: r, now: m.Now(), done: map[string]bool{},
			results: results{ids: map[string]string{}, in: map[string]map[string]bool{}}, complete: map[string]bool{}}
		res := runResult{complete: c.done, acked: func(finding) bool { return false }}
		rec, err := m.Source.Load(ctx)
		if !c.record(rec, err) {
			res.findings = c.out
			return res
		}
		if refused := c.log(ctx); refused != nil {
			res.refused = refused
			return res
		}
		// The record again, now that the log was read: an approved row may
		// have landed on master, and its entry in the log, since the start.
		if len(c.rec.Keys) > 0 {
			rec, err = m.Source.Load(ctx)
			if !c.record(rec, err) {
				// The entries are kept, and judged by the next run.
				r.Checked = []string{}
				res.findings = c.out
				return res
			}
		}
		s.RecordFailures = 0
		s.Commit, r.Commit = rec.Commit, rec.Commit
		r.Warnings = append(r.Warnings, rec.Warnings...)
		c.keySet()
		items := make([]*item, 0, len(s.Items))
		for _, it := range s.Items {
			items = append(items, it)
		}
		c.out = append(c.out, classify(ch, c.rec, rec.known(), items, m.Now())...)
		c.done[scopeEntries], c.done[scopeRecord] = true, true
		res.acked = c.acknowledged()
		res.findings = c.out
		return res
	}
}

// record takes what the source gave; false if there is none to work with.
// Content on master that can't be read is an alarm at once; a source that
// gives no answer after failedRuns runs.
func (c *channelRun) record(rec *record, err error) bool {
	if err == nil {
		if err = rec.Channels[c.ch.Name].Err; err == nil {
			c.rec = rec.Channels[c.ch.Name]
			return true
		}
		c.unchecked("the record: %v", err)
		c.find(classRecord, sevAlarm, scopeRecord, "", "master at %.12s: %v. Nothing can be compared with it", rec.Commit, err)
		return false
	}
	c.unchecked("the record: %v", err)
	if !errors.Is(err, context.Canceled) {
		c.s.RecordFailures++
	}
	if c.s.RecordFailures >= failedRuns {
		c.find(classRecord, sevAlarm, scopeRecord, "", "master could not be read in %d runs in a row: %v", c.s.RecordFailures, err)
	}
	return false
}

// keySet tells the owner of a change of the watched keys. A set that is
// empty from the start is said, not alarmed; one that was not empty is.
func (c *channelRun) keySet() {
	var is []string
	for _, k := range c.rec.Keys {
		is = append(is, base64.StdEncoding.EncodeToString(k.SPKI))
	}
	sort.Strings(is)
	name := func(spki string) string { k, _ := parseKey(spki); return k.ID }
	if len(is) == 0 && len(c.s.Keys) > 0 {
		c.find(classKeysGone, sevAlarm, scopeRecord, "", "lib/config.ts pins no manifest key any more; there were %d: nothing of this channel is watched", len(c.s.Keys))
		return // what it was is kept, so the alarm stays until a key is back
	}
	for _, k := range is {
		if !slices.Contains(c.s.Keys, k) && len(c.s.Keys) > 0 {
			c.find(classKeySet, sevNotice, "", name(k), "key %s is watched from now on", name(k))
		}
	}
	for _, k := range c.s.Keys {
		if !slices.Contains(is, k) {
			c.find(classKeySet, sevNotice, "", name(k), "key %s left lib/config.ts and is no longer looked for (VAULT-RELEASES §7.1 \"Keys\": only once no supported build pins it)", name(k))
		}
	}
	c.s.Keys = is
}

// log asks the channel's log: its checkpoint, the searches, the rows'
// entries and the scan.
func (c *channelRun) log(ctx context.Context) error {
	pinAdmin := c.m.Admin.Pin
	pinAdmin.Bootstrap = c.m.Admin.Bootstrap
	if len(c.rec.Keys) == 0 {
		c.unchecked("the log %s: lib/config.ts pins no manifest key for this channel, so there is nothing to look for", c.ch.Host)
		return nil
	}
	for _, k := range c.rec.Keys {
		if !slices.Contains(c.s.Keys, base64.StdEncoding.EncodeToString(k.SPKI)) {
			c.s.Others, c.s.others = nil, nil // a new key was not looked for in them
		}
	}
	c.client = c.m.rekor(c.ch.Host, searchRequests)
	sctx, cancel := context.WithTimeout(ctx, searchTime)
	defer cancel()
	var err error
	if c.view, err = readLog(sctx, c.client, c.ch, c.rec.Logs, c.m.Now); err != nil {
		if pinAdmin != (rekor.Admin{}) {
			return fmt.Errorf("the owner-run step needs the log's checkpoint: %w", err)
		}
		c.trouble(scopePin, "the log's checkpoint", err)
		c.unchecked("the log %s was not looked at", c.ch.Host)
		c.failures(ctx)
		return nil
	}
	if err := c.pin(sctx, pinAdmin); err != nil {
		return err
	}
	c.stored(ctx)
	c.search(sctx)
	c.rows(sctx)
	c.requested(sctx)
	if c.ch.Scan {
		c.scan(ctx)
	}
	c.canary()
	c.failures(ctx)
	return nil
}

// failures counts the runs in a row in which the log gave no answer.
func (c *channelRun) failures(ctx context.Context) {
	n, alarm := rekor.Failures(c.s.LogFailures, c.unavailable && !errors.Is(ctx.Err(), context.Canceled), ctx.Err() != nil)
	c.s.LogFailures = n
	c.r.silent = c.unavailable
	if alarm {
		c.find(classUnavailable, sevAlarm, scopePin, "runs", "%s gave no answer, or not every one, in %d runs in a row", c.ch.Host, n)
	}
}

// stored verifies the kept entries again, offline: the state may have been
// changed by something else than a run. What a body says is read again too,
// so that a key pinned since then is looked for in it.
func (c *channelRun) stored(ctx context.Context) {
	ok := true
	keys := c.allKeys()
	for leaf, it := range c.s.Items {
		if it.Entry == nil {
			continue
		}
		n, _ := strconv.ParseUint(it.ID[:16], 16, 64)
		sh := c.view.shard(strconv.FormatUint(n, 10))
		if len(it.ID) != 80 || sh == nil {
			continue // a shard the log no longer lists: nothing to count its index with
		}
		v, err := rekor.VerifyEntry(ctx, it.ID, it.Entry, c.ch.Host, c.rec.Logs, nil, rekor.Place{TreeID: sh.cp.TreeID, Offset: int64(sh.offset), Inactive: true}, c.now)
		if logHolds(err) {
			err = nil
			if v.LogIndex != it.LogIndex || !v.Integrated.Equal(it.Integrated) {
				err = errors.New("its index or time is not the one recorded")
			}
		}
		if err != nil {
			ok = false
			c.find(classNoState, sevAlarm, "state", leaf, "the state's entry %s does not verify (%v): the state was changed by something else than the monitor, or a root file lost the log's key", it.ID, err)
			continue
		}
		body, _ := base64.StdEncoding.DecodeString(it.Entry.Body)
		it.facts, _ = readBody(body, keys)
	}
	c.done["state"] = ok
}

// allKeys are the keys now watched and those of the last run, which kept
// entries may be of.
func (c *channelRun) allKeys() []manifestKey {
	keys := slices.Clone(c.rec.Keys)
	for _, s := range c.s.Keys {
		if k, err := parseKey(s); err == nil && !slices.ContainsFunc(keys, func(x manifestKey) bool { return x.ID == k.ID }) {
			keys = append(keys, k)
		}
	}
	return keys
}

// pin checks the log's checkpoint against the recorded one and the one in
// the served document, which binds a run whose state was rolled back too.
func (c *channelRun) pin(ctx context.Context, a rekor.Admin) error {
	in := rekor.PinInput{Loaded: c.s.loadedPin(), Current: c.view.current(), Inactive: map[string]*rekor.Checkpoint{}, Admin: a, Prover: c.client}
	for _, sh := range c.view.shards {
		if !sh.active {
			in.Inactive[sh.cp.TreeID] = sh.cp
		}
	}
	if c.rec.ServedCheckpoint != "" {
		cp, err := rekor.VerifyCheckpoint(c.rec.ServedCheckpoint, c.ch.Host, c.rec.Logs, c.rec.ServedAt)
		if err != nil {
			c.find(classUnverified, sevAlarm, scopePin, "served", "the checkpoint in the served document on master: %v", err)
		}
		in.Bundle = cp
	}
	res, err := rekor.CheckPin(ctx, in)
	if err != nil {
		return err
	}
	for _, f := range res.Findings {
		class := f.Name
		c.find(class, sevAlarm, scopePin, "", "%s: %s", c.ch.Host, f.Detail)
	}
	for _, e := range []error{res.Unavailable, res.Stopped} {
		if e != nil {
			c.trouble(scopePin, "the consistency of the log's checkpoint", e)
		}
	}
	if res.Next != nil {
		c.s.Pin = res.Next.Encode()
	}
	frozen := true
	for tree, cp := range in.Inactive {
		is := fmt.Sprintf("%d:%x", cp.Size, cp.Root)
		if was := c.s.Frozen[tree]; was != "" && was != is {
			frozen = false
			c.find(classInconsistent, sevAlarm, scopePin, tree, "%s: tree %s ended at %s, and now says %s", c.ch.Host, tree, was, is)
			continue
		}
		c.s.Frozen[tree] = is
	}
	bad := !frozen || slices.ContainsFunc(res.Findings, func(f rekor.Finding) bool { return f.Name != rekor.FindingStale })
	c.pinOK = !bad && res.Unavailable == nil && res.Stopped == nil
	c.done[scopePin] = res.Unavailable == nil && res.Stopped == nil
	if c.pinOK {
		c.checked("%s: the checkpoint at %d entries (tree %s) extends the recorded one", c.ch.Host, c.view.current().Size, c.view.current().TreeID)
	}
	return nil
}

// search asks the index for every watched key, both ways it knows a key, and
// for every row's payload hash.
func (c *channelRun) search(ctx context.Context) {
	c.searched = c.m.Now()
	h := &hashSearch{Base: c.m.base(c.ch.Host), HTTP: c.m.HTTP, Sleep: c.m.sleep, Max: searchRequests}
	ok := true
	ask := func(name, what string, f func() ([]string, error)) {
		ids, err := f()
		if err == nil {
			err = c.results.add(name, ids)
		}
		if err != nil {
			ok = false
			c.trouble(scopeSearch, "the search for "+what, err)
			return
		}
		c.complete[name] = true
	}
	for _, k := range c.rec.Keys {
		ask(k.ID+" hash", "key "+k.ID+" (as dsse entries have it)", func() ([]string, error) { return h.find(ctx, pemHash(k)) })
		ask(k.ID+" key", "key "+k.ID+" (as other entries have it)", func() ([]string, error) { return c.client.SearchKey(ctx, k.pem()) })
	}
	for _, w := range c.rec.Rows {
		ask(w.ManifestSHA256, fmt.Sprintf("the manifest of serial %d", w.Serial), func() ([]string, error) { return h.find(ctx, w.ManifestSHA256) })
	}
	c.done[scopeSearch] = ok
	if ok {
		c.checked("the index: %d keys, %d manifests, %d entries named", len(c.rec.Keys), len(c.rec.Rows), len(c.results.ids))
	}
	// What the state does not know yet.
	var ids []string
	for leaf, id := range c.results.ids {
		if c.s.Items[leaf] == nil && !c.s.other(leaf) {
			ids = append(ids, id)
		}
	}
	// Named by more searches first: the lists can be filled by anyone.
	count := func(id string) (n int) {
		for _, in := range c.results.in {
			if in[leafOf(id)] {
				n++
			}
		}
		return n
	}
	sort.Slice(ids, func(i, j int) bool {
		if a, b := count(ids[i]), count(ids[j]); a != b {
			return a > b
		}
		return ids[i] < ids[j]
	})
	if !c.fetch(ctx, scopeSearch, ids, func(id string) {
		c.find(classUnverified, sevAlarm, scopeSearch, leafOf(id), "the index names entry %s, and the log does not return it", id)
	}) {
		c.done[scopeSearch] = false
	}
}

// fetch gets entries by ID, verifies them and takes them in. It returns
// false if it could not ask for all of them; absent hears of each that the
// log answered without.
func (c *channelRun) fetch(ctx context.Context, scope string, ids []string, absent func(id string)) bool {
	ok := true
	for len(ids) > 0 {
		batch := ids[:min(len(ids), rekor.MaxBatch)]
		got, err := c.client.Entries(ctx, batch)
		if err != nil {
			c.trouble(scope, fmt.Sprintf("%d entries that the index or the record names", len(ids)), err)
			return false
		}
		byLeaf := map[string]string{}
		for id := range got {
			if validID(id) {
				byLeaf[leafOf(id)] = id
			}
		}
		for _, want := range batch {
			id, there := byLeaf[leafOf(want)]
			if !there {
				absent(want)
				continue
			}
			if err := c.take(ctx, id, got[id], false); err != nil {
				ok = false
				c.trouble(scope, "entry "+id, err)
				if !errors.Is(err, rekor.ErrUnverified) && !errors.Is(err, rekor.ErrInconsistent) {
					return false
				}
			}
		}
		ids = ids[len(batch):]
	}
	return ok
}

// take verifies an entry and keeps it if one of our keys is in it.
func (c *channelRun) take(ctx context.Context, id string, e *rekor.Entry, scanned bool) error {
	v, err := c.view.verify(ctx, id, e)
	if err != nil {
		return err
	}
	if c.s.Items[v.Leaf] != nil {
		return nil
	}
	body, _ := base64.StdEncoding.DecodeString(e.Body)
	f, readable := readBody(body, c.rec.Keys)
	switch {
	case readable && f.ours():
		it := &item{ID: v.ID, LogIndex: v.LogIndex, Integrated: v.Integrated, facts: f, Scanned: scanned}
		if f.Kind != "hashedrekord" {
			it.Entry = e
		}
		c.s.Items[v.Leaf] = it
	case !readable:
		c.r.Warnings = append(c.r.Warnings, fmt.Sprintf("entry %s is not JSON: no key can be looked for in it", v.ID))
	}
	if !scanned && c.s.Items[v.Leaf] == nil {
		c.s.addOther(v.Leaf)
	}
	return nil
}

// rows asks the log for each logged row's entry, in every run.
func (c *channelRun) rows(ctx context.Context) {
	c.r.Rows = len(c.rec.Rows)
	var logged []row
	for _, w := range c.rec.Rows {
		if w.State == "logged" {
			logged = append(logged, w)
		}
	}
	for i := 0; i < len(logged); i += rekor.MaxBatch {
		batch := logged[i:min(i+rekor.MaxBatch, len(logged))]
		var ids []string
		for _, w := range batch {
			ids = append(ids, w.EntryID)
		}
		got, err := c.client.Entries(ctx, ids)
		if err != nil {
			c.trouble(scopeRows, "the entries of the record's rows", err)
			return
		}
		for _, w := range batch {
			var id string
			for x := range got {
				if validID(x) && leafOf(x) == leafOf(w.EntryID) {
					id = x
				}
			}
			missing := func(format string, a ...any) {
				c.find(classMissing, sevAlarm, scopeRows, leafOf(w.EntryID), "serial %d's entry %s (index %d): %s", w.Serial, w.EntryID, w.LogIndex, fmt.Sprintf(format, a...))
				c.out[len(c.out)-1].Leaf = leafOf(w.EntryID)
			}
			if id == "" {
				missing("the log no longer returns it")
				continue
			}
			v, err := c.view.verify(ctx, id, got[id])
			if err != nil {
				if errors.Is(err, rekor.ErrUnverified) || errors.Is(err, rekor.ErrInconsistent) {
					missing("it no longer verifies: %v", err)
					continue
				}
				c.trouble(scopeRows, "the entries of the record's rows", err)
				return
			}
			body, _ := base64.StdEncoding.DecodeString(got[id].Body)
			f, _ := readBody(body, c.rec.Keys)
			// A key that left the set is not looked for in it.
			watched := slices.ContainsFunc(c.rec.Keys, func(k manifestKey) bool { return k.ID == w.KeyID })
			if v.LogIndex != w.LogIndex || !v.Integrated.Equal(w.IntegratedTime) || f.Kind != "dsse" || f.Payload != w.ManifestSHA256 ||
				watched && !slices.ContainsFunc(f.Uses, func(u use) bool { return u.Key == w.KeyID && u.Sig == w.form }) {
				missing("it is not the entry that the row describes")
				continue
			}
			if err := c.take(ctx, id, got[id], false); err != nil {
				c.trouble(scopeRows, "entry "+id, err)
				return
			}
		}
	}
	c.done[scopeRows] = true
	if len(logged) > 0 {
		c.checked("the entries of %d logged rows", len(logged))
	}
}

// requested asks for the acknowledged entries that the state does not have.
func (c *channelRun) requested(ctx context.Context) {
	var ids []string
	for _, a := range c.rec.Acks {
		if c.s.Items[leafOf(a.UUID)] == nil && a.Finding != classMissing && !slices.Contains(ids, a.UUID) {
			ids = append(ids, a.UUID)
		}
	}
	if !c.fetch(ctx, scopeSearch, ids, func(string) {}) {
		c.done[scopeSearch] = false
	}
}

// canary: what the index has to name. Every entry known here with a plain
// key as its verifier must be among its key's results, and a row's entry
// among its manifest's too.
func (c *channelRun) canary() {
	rows, all := 0, true
	for _, it := range c.s.Items {
		if c.searched.Sub(it.Integrated) <= indexGrace {
			continue
		}
		for _, u := range it.Uses {
			if !u.Bare || !slices.ContainsFunc(c.rec.Keys, func(k manifestKey) bool { return k.ID == u.Key }) {
				continue
			}
			var search string
			switch it.Kind { // how Rekor v1.5.3 indexes each kind's key
			case "dsse", "intoto":
				search = u.Key + " hash"
			case "hashedrekord", "rekord", "cose":
				search = u.Key + " key"
			default:
				continue
			}
			var missed []string
			if !c.complete[search] {
				all = false
			} else if !c.results.in[search][it.leaf()] {
				missed = append(missed, "its key")
			}
			if w := c.rec.row(it.Payload); it.Kind == "dsse" && w != nil {
				rows++
				if !c.complete[it.Payload] {
					all = false
				} else if !c.results.in[it.Payload][it.leaf()] {
					missed = append(missed, "its manifest's hash")
				}
			}
			if len(missed) > 0 {
				more := ""
				if !c.ch.Scan {
					more = ". The index is all that watches this log: a full scan has to be added now (VAULT-RELEASES §7.1, choice 5)"
				}
				c.find(classIndexGap, sevAlarm, "canary", it.leaf(), "the index does not name it for %s: %s%s", strings.Join(missed, " and "), it.describe(c.ch), more)
				c.out[len(c.out)-1].Leaf = it.leaf()
			}
		}
	}
	c.done["canary"] = all
	if rows == 0 {
		c.r.Warnings = append(c.r.Warnings, "no row's entry is in the log yet, so nothing shows that the index finds what it holds (no canary)")
	}
}

// acknowledged checks the acknowledged list against the entries, and gives
// which findings it covers.
func (c *channelRun) acknowledged() func(finding) bool {
	covers := map[string]bool{}
	for _, a := range c.rec.Acks {
		leaf := leafOf(a.UUID)
		ok := false
		if a.Finding == classMissing {
			ok = slices.ContainsFunc(c.rec.Rows, func(w row) bool {
				return w.EntryID == a.UUID && w.LogIndex == a.LogIndex && w.ManifestSHA256 == a.PayloadSHA256
			})
		} else if it := c.s.Items[leaf]; it != nil {
			ok = it.LogIndex == a.LogIndex && it.Payload == a.PayloadSHA256
		} else if !c.done[scopePin] || !c.done[scopeSearch] {
			ok = true // it could not be asked for
		}
		if !ok {
			c.find(classAck, sevAlarm, scopeRecord, a.UUID, "%s names entry %s (index %d), which is not in the log as it says: it covers nothing", c.ch.Acknowledged, a.UUID, a.LogIndex)
			continue
		}
		covers[a.Finding+" "+leaf] = true
	}
	return func(f finding) bool { return f.Leaf != "" && covers[f.Class+" "+f.Leaf] }
}
