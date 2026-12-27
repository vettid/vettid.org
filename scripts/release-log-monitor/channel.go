package main

import (
	"cmp"
	"context"
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"maps"
	"math/rand/v2"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// channelRun is the check of one channel.
type channelRun struct {
	m   *monitor
	ch  channel
	s   *state
	r   *report
	ctx context.Context // the run's own
	rec *channelRecord  // master's, at the first reading, then at the second
	now time.Time
	out []finding
	// done are the scopes that this run looked at whole.
	done map[string]bool
	// keys are the watched keys: the pinned ones, and those whose removal the
	// owner has not accepted. foreign are the records of the channels whose
	// keys the scan looks for too, by key_id; all is both.
	// retired are the ones whose removal the owner accepted.
	keys, all, retired []manifestKey
	foreign            map[string]*channelRecord
	view               *logView
	client             *logClient // the searches' part of the requests
	// unavailable: a request of the log got no answer in this run.
	unavailable bool
	pinOK       bool
	searched    time.Time
	results     results
	complete    map[string]bool   // searches that answered, by results.in's name
	what        map[string]string // what each was for
	hold        map[string]bool   // the trees that the scan leaves alone in this run
	began       map[string]uint64 // where the scan of each tree stood before this run
	unserved    map[string]uint64 // by tree: entries in acknowledged ranges that the log served when they were acknowledged
	passedAgain int               // holes that could not even be counted for good
	retiredLeft bool              // a search for a retired key did not get to its end
	torn        int               // OpenPGP entries that could not be decoded whole
	masterOK    bool              // this master descends from the last one, or was accepted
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
func (c *channelRun) warn(format string, a ...any) {
	c.r.Warnings = append(c.r.Warnings, fmt.Sprintf(format, a...))
}

// trouble files what kept a part of the run from its end: no answer, an
// answer that is wrong, an endpoint that is gone, or the run's own budget. It
// never says "nothing found". Only the budget leaves the heartbeat alone.
func (c *channelRun) trouble(scope, what string, err error) {
	c.unchecked("%s: %v", what, err)
	if isStopped(err) && c.ctx.Err() != nil {
		return // the run was stopped from outside
	}
	if ends(err) {
		c.find(classIncomplete, sevAlarm, scope, scope, "%s: the run's requests or time are used up; the rest waits for the next run", what)
		return
	}
	c.r.silent = true
	switch {
	case isUnavailable(err):
		c.unavailable = true
	case errors.Is(err, errFlood):
		c.flood("%s: %v", what, err)
	case errors.Is(err, rekor.ErrInconsistent):
		c.find(classInconsistent, sevAlarm, scope, what, "%s: %v", what, err)
	case errors.Is(err, rekor.ErrUnverified):
		c.find(classUnverified, sevAlarm, scope, what, "%s: %v", what, err)
	default:
		c.find(classUnavailable, sevAlarm, scope, scope, "%s: %v", what, err)
	}
}

// notWatched is what an index that no longer covers a key means on a log that
// is not scanned.
const notWatched = "From now on this log is not watched for the key, beyond the searches for our own rows' manifests: it grows by some 2 to 10 million entries a day, and this program can't read them all. Sign and publish nothing with the key until you have decided how to go on: a new key, or a separate reader of the whole log (VAULT-RELEASES §7.1, choice 5)"

func (c *channelRun) flood(format string, a ...any) {
	more := "The search no longer covers this log. "
	if c.ch.Scan {
		more += "The scan still reads every entry"
	} else {
		more += notWatched
	}
	c.find(classFlood, sevAlarm, scopeFlood, "", "%s: %s. %s", c.ch.Host, fmt.Sprintf(format, a...), more)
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

func (m *monitor) base(host string) string {
	if m.Base != nil {
		return m.Base(host)
	}
	return "https://" + host
}

// checkChannel is a channel's whole check.
func (m *monitor) checkChannel(ch channel) func(ctx context.Context, s *state, r *report) runResult {
	return func(ctx context.Context, s *state, r *report) runResult {
		c := &channelRun{m: m, ch: ch, s: s, r: r, ctx: ctx, now: m.Now(), done: map[string]bool{},
			results: results{ids: map[string]bool{}, in: map[string]map[string]bool{}}, complete: map[string]bool{}, what: map[string]string{}, began: map[string]uint64{}, unserved: map[string]uint64{}}
		for tree, p := range s.Scan {
			c.began[tree] = p.To
		}
		res := runResult{complete: c.done, acked: func(finding) bool { return false }}
		rec, err := m.Source.Load(ctx, s.Commit)
		if !c.record(rec, err) {
			res.findings = c.out
			return res
		}
		if res.refused = c.owner(rec); res.refused != nil {
			return res
		}
		c.keySet(rec)
		if res.refused = c.log(ctx); res.refused != nil {
			return res
		}
		// The record again, now that the log was read: an approved row may
		// have landed on master, and its entry in the log, since the start.
		// The keys stay those that the log was read for.
		if len(c.keys) > 0 {
			rec, err = m.Source.Load(ctx, rec.Commit)
			if !c.record(rec, err) {
				// The entries are kept, and judged by the next run.
				r.Checked = []string{}
				c.holes()
				delete(c.done, scopeHoles) // what the owner acknowledged is not compared
				res.findings = c.out
				return res
			}
			c.descends(rec)
		}
		s.RecordFailures = 0
		r.Commit = rec.Commit
		if c.masterOK {
			s.Commit = rec.Commit
		}
		r.Warnings = append(r.Warnings, rec.Warnings...)
		c.others(rec)
		covers := c.acknowledged()
		c.holes()
		items := slices.Collect(maps.Values(s.Items))
		explained := map[string]bool{}
		for _, it := range items {
			for _, class := range []string{classUnknown, classSecond, classElsewhere} {
				explained[it.ID] = explained[it.ID] || covers[class+" "+it.ID] || c.rec.burned(it)
			}
		}
		v := classify(ch, c.rec, c.foreign, c.keys, c.retired, rec.known(), items, explained, m.Now())
		c.done[scopeEntries], c.done[scopeRecord] = true, true
		c.memory(v, func(f finding) bool { return covers[f.Class+" "+f.ID] })
		res.acked = func(f finding) bool { return f.ID != "" && covers[f.Class+" "+f.ID] }
		res.settle = func(s *state) {
			s.settle(v.settled, m.limits().MaxOthers)
		}
		res.findings = c.out
		return res
	}
}

// roomFor is how many more entries of ours can have an alarm. One that the
// owner acknowledged ends in this run.
func (c *channelRun) roomFor(acked func(finding) bool) int {
	n := c.m.limits().MaxItems
	for _, o := range c.s.Open {
		if o.Scope == scopeEntries && !acked(o.finding) {
			n--
		}
	}
	return n
}

// room: once there is some again for entries of ours that had no alarm, the
// scan's come back by reading, the index's by their names.
func (c *channelRun) room() {
	acked := func(f finding) bool { // as acknowledged() says once the log was asked
		it := c.s.Items[f.ID]
		return it != nil && slices.ContainsFunc(c.rec.Acks, func(a acknowledgment) bool { return a.UUID == f.ID && a.Finding == f.Class && a.names(it) })
	}
	if c.s.Cut && c.roomFor(acked) > 0 {
		c.s.Cut = false
		maps.DeleteFunc(c.s.Scan, func(tree string, _ *scanned) bool { sh := c.view.shard(tree); return sh == nil || !sh.closed })
	}
}

// memory bounds what the state keeps, and says so once it does. Nothing is
// lost silently: every entry is judged before it is left out, and what is left
// out is an alarm of its own that no other finding hides.
func (c *channelRun) memory(v verdict, acked func(finding) bool) {
	l, s := c.m.limits(), c.s
	var why []string
	full := s.known() >= l.MaxOthers
	if full {
		why = append(why, fmt.Sprintf("%d entries that need no more looking at are remembered, and no more can be", s.known()))
	}
	if n := s.waiting(); n >= l.MaxOutbox {
		full = true
		why = append(why, fmt.Sprintf("%d messages wait to be sent", len(s.Outbox)))
	}
	// The entries of ours that are alarms have one each, up to MaxItems.
	own, room := map[string]bool{}, c.roomFor(acked)
	for _, o := range s.Open {
		if o.Scope == scopeEntries {
			own[o.ID] = true
		}
	}
	left := map[string]bool{}
	stays := map[string]bool{} // not bounded here: the owner's list is
	for _, f := range v.findings {
		switch {
		case f.Severity != sevAlarm || f.Scope != scopeEntries || f.ID == "":
		case acked(f):
			stays[f.ID] = true
		case s.Open[f.Key] == nil:
			if room--; room < 0 {
				s.Cut, left[f.Key], left[f.ID] = true, true, true
			} else {
				own[f.ID] = true
			}
		}
	}
	// The rest gives way to those: not the rows' own, nor what settle moves.
	var ids []string
	for id := range s.Items {
		if !v.settled[id] && !v.main[id] && !stays[id] {
			ids = append(ids, id)
		}
	}
	slices.SortFunc(ids, func(a, b string) int {
		if own[a] != own[b] {
			if own[a] {
				return -1
			}
			return 1
		}
		return cmp.Compare(s.Items[a].LogIndex, s.Items[b].LogIndex)
	})
	gone := map[string]bool{}
	for _, id := range ids[min(len(ids), l.MaxItems):] {
		gone[id] = true
		delete(s.Items, id)
	}
	untold := 0
	for _, f := range v.findings {
		it := s.Items[f.ID]
		switch {
		case f.Severity == sevAlarm || f.Severity == sevLow:
			if left[f.Key] {
				continue
			}
		case left[f.ID]:
			continue // told with its alarm, once there is room
		case gone[f.ID], full && v.settled[f.ID]:
			// Anyone's: it would be told of again in every run.
			if it == nil || !it.Told {
				untold++
			}
			continue
		}
		c.out = append(c.out, f)
	}
	if untold > 0 {
		why = append(why, fmt.Sprintf("%d copies, mentions or forgeable entries were read in this run and are not told of one by one", untold))
	}
	if full {
		maps.DeleteFunc(s.Items, func(id string, _ *item) bool { return v.settled[id] })
	}
	if s.Cut {
		why = append(why, fmt.Sprintf("more than %d entries of ours are unexplained, and not each of them has an alarm of its own", l.MaxItems))
	}
	if len(why) > 0 {
		c.find(classFlood, sevAlarm, "memory", "memory", "%s: the monitor's memory is full: %s. Alarms are still raised (docs/RUNBOOK.md, \"index flooded\")", c.ch.Host, strings.Join(why, "; "))
	}
	c.done["memory"] = true
	// The log's answers: the rows' own first, then the oldest.
	ids = slices.SortedFunc(maps.Keys(s.Items), func(a, b string) int {
		if v.main[a] != v.main[b] {
			if v.main[a] {
				return -1
			}
			return 1
		}
		return cmp.Compare(s.Items[a].LogIndex, s.Items[b].LogIndex)
	})
	kept := 0
	for _, id := range ids {
		it := s.Items[id]
		if it.Entry == nil {
			continue
		}
		if kept += len(it.Entry.Body); !v.keep[id] || kept > l.MaxKeptAll {
			kept -= len(it.Entry.Body)
			it.Entry = nil
		}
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

// owner does the owner's steps about the record, or says why one does not
// apply. What they end is found again from the state in every run until then.
func (c *channelRun) owner(rec *record) error {
	a, s := c.m.Admin, c.s
	c.masterOK = true
	if a.AcceptMaster != "" {
		if !rec.Rewritten || a.AcceptMaster != rec.Commit {
			return fmt.Errorf("-accept-master names %s; master is %s, and descends from the last one read: %v", a.AcceptMaster, rec.Commit, !rec.Rewritten)
		}
	}
	c.descends(rec)
	if a.AcceptKeyRemoval != "" {
		pinned := func(k string) bool {
			return slices.ContainsFunc(c.rec.Keys, func(x manifestKey) bool { return base64.StdEncoding.EncodeToString(x.SPKI) == k })
		}
		i := slices.IndexFunc(s.Keys, func(k string) bool { x, _ := parseKey(k); return x.ID == a.AcceptKeyRemoval && !pinned(k) })
		if i < 0 {
			return fmt.Errorf("-accept-key-removal names %s, which is no watched key that left lib/config.ts", a.AcceptKeyRemoval)
		}
		s.Retired = append(s.Retired, s.Keys[i])
		s.Keys = slices.Delete(s.Keys, i, i+1)
	}
	if a.AcceptLogKey != "" {
		if !hex64.MatchString(a.AcceptLogKey) {
			return fmt.Errorf("-accept-log-key %.80q is no log ID (64 hex digits, lowercase)", a.AcceptLogKey)
		}
		if _, there := c.rec.Logs[a.AcceptLogKey]; there || !a.Bootstrap && !slices.Contains(slices.Concat(s.LogKeys, s.Dropped), a.AcceptLogKey) {
			return fmt.Errorf("-accept-log-key names %s, which is no log key that left the roots", a.AcceptLogKey)
		}
		s.LogKeys = slices.DeleteFunc(s.LogKeys, func(k string) bool { return k == a.AcceptLogKey })
		if !slices.Contains(s.Dropped, a.AcceptLogKey) {
			s.Dropped = append(s.Dropped, a.AcceptLogKey)
		}
	}
	for id := range c.rec.Logs {
		if !slices.Contains(s.LogKeys, id) {
			s.LogKeys = append(s.LogKeys, id)
		}
	}
	slices.Sort(s.LogKeys)
	s.Dropped = slices.DeleteFunc(s.Dropped, func(k string) bool { return c.rec.Logs[k] != nil })
	for _, id := range s.LogKeys {
		if c.rec.Logs[id] == nil {
			c.find(classLogKey, sevAlarm, scopeRecord, id, "the roots in %s no longer list the log key %s: the entries under it can't be verified any more", c.ch.Roots, id)
		}
	}
	return nil
}

func (c *channelRun) descends(rec *record) {
	if rec.Rewritten && c.m.Admin.AcceptMaster != rec.Commit {
		c.masterOK = false
		c.find(classRewritten, sevAlarm, scopeRecord, "", "master, now %s, does not descend from the last one read, %s: its history was replaced, and with it perhaps the record", rec.Commit, c.s.Commit)
	}
}

// keySet decides which keys the log is read for in this run, and records
// them. A key that left lib/config.ts is an alarm, and is watched on: apps in
// the field may still pin it.
func (c *channelRun) keySet(rec *record) {
	c.keys = slices.Clone(c.rec.Keys)
	had := len(c.s.Keys) > 0
	is := map[string]bool{}
	fresh := false
	for _, k := range c.rec.Keys {
		spki := base64.StdEncoding.EncodeToString(k.SPKI)
		is[spki] = true
		if !slices.Contains(c.s.Keys, spki) {
			fresh = true
			if had {
				c.find(classKeySet, sevNotice, "", k.ID, "key %s is watched from now on", k.ID)
			}
		}
	}
	for _, spki := range c.s.Keys {
		if !is[spki] {
			k, _ := parseKey(spki) // parseState saw to it
			is[spki] = true
			c.keys = append(c.keys, k)
			c.find(classKeyLeft, sevAlarm, scopeRecord, k.ID, "key %s left lib/config.ts. It is watched until you accept that with -accept-key-removal %s: only once no supported build pins it (VAULT-RELEASES §7.1 \"Keys\")", k.ID, k.ID)
		}
	}
	c.s.Keys = slices.Sorted(maps.Keys(is))
	c.s.Retired = slices.DeleteFunc(c.s.Retired, func(k string) bool { return is[k] })
	c.retired = nil
	for _, spki := range c.s.Retired {
		k, _ := parseKey(spki)
		c.retired = append(c.retired, k)
	}
	c.s.Fresh = c.s.Fresh || fresh
	c.others(rec)
}

// fresh has what is known read again for a key that was pinned since. What is
// in a tree that can't be read any more stays as it is known.
func (c *channelRun) fresh() {
	if !c.s.Fresh {
		return
	}
	readable := func(tree string) bool { sh := c.view.shard(tree); return sh == nil || !sh.closed }
	maps.DeleteFunc(c.s.Others, func(tree string, _ []byte) bool { return readable(tree) })
	c.s.others, c.s.Fresh = nil, false
	for id, it := range c.s.Items {
		it.Again = it.Entry == nil && readable(treeOf(id))
	}
}

// others takes the other channels' keys, which the scan looks for too: it
// reads every entry anyway, and a thief may try the wrong log first. They
// have no start of their own: they are looked for from where the scan is.
func (c *channelRun) others(rec *record) {
	c.all, c.foreign = slices.Concat(c.keys, c.retired), map[string]*channelRecord{}
	if !c.ch.Scan {
		return
	}
	for name, o := range rec.Channels {
		if name == c.ch.Name || o == nil || o.Err != nil {
			continue
		}
		for _, k := range o.Keys {
			if !slices.ContainsFunc(c.all, func(x manifestKey) bool { return x.ID == k.ID }) {
				c.all = append(c.all, k)
				c.foreign[k.ID] = o
			}
		}
	}
}

// log asks the channel's log: its checkpoint, the searches, the rows'
// entries and the scan.
func (c *channelRun) log(ctx context.Context) error {
	pinAdmin := c.m.Admin.Pin
	pinAdmin.Bootstrap = c.m.Admin.Bootstrap
	if len(c.keys) == 0 {
		c.r.silent, c.r.blind = true, true
		c.unchecked("the log %s: lib/config.ts pins no manifest key for this channel, so there is nothing to look for but the %d keys whose removal you accepted, and those only by searching", c.ch.Host, len(c.retired))
		if len(c.retired) == 0 {
			return nil
		}
	}
	l := c.m.limits()
	c.client = c.m.client(c.ch.Host, l.SearchRequests)
	sctx, cancel := context.WithTimeout(ctx, l.SearchTime)
	defer cancel()
	// A state that begins has no recorded checkpoint of an ended tree: the
	// log's of now is the first, as it is for the others.
	gone := func(s rekor.Shard) bool {
		was := c.s.Shards[s.TreeID].Final
		return len(c.s.Dropped) > 0 && was == final(s) || c.m.Admin.Bootstrap && was == "" && isUnder(s, c.s.Dropped, c.rec.Logs)
	}
	var err error
	if c.view, err = readLog(sctx, c.client, c.ch, c.rec.Logs, gone, c.m.Now); err != nil {
		if pinAdmin != (rekor.Admin{}) || c.m.Admin.ForgetShard+c.m.Admin.AcceptLogKey != "" {
			return fmt.Errorf("the owner-run step needs the log's checkpoint: %w", err)
		}
		c.trouble(scopePin, "the log's checkpoint", err)
		c.unchecked("the log %s was not looked at", c.ch.Host)
		c.r.blind, c.r.silent = true, true
		c.failures(ctx)
		return nil
	}
	if err := c.pin(sctx, pinAdmin); err != nil {
		return err
	}
	if err := c.unreadRest(); err != nil {
		return err
	}
	c.fresh()
	c.room()
	c.stored(ctx)
	c.search(sctx)
	if len(c.complete) == 0 {
		c.r.blind, c.r.silent = true, true
	}
	if c.ch.Scan {
		c.scan(ctx)
	}
	c.done[scopeHoles] = true
	c.canary()
	if c.torn > 0 {
		c.warn("%d entries with OpenPGP data that could not be decoded whole; what could was searched for our keys", c.torn)
	}
	c.failures(ctx)
	return nil
}

// unreadRest is the owner's step for a log key that left the roots, once the
// log is known: what the scan did not come to can't be read any more, and the
// owner says how much that is, so that it is not accepted unseen.
func (c *channelRun) unreadRest() error {
	for _, sh := range c.view.shards {
		if !sh.closed {
			delete(c.s.Unread, sh.cp.TreeID)
		}
	}
	a := c.m.Admin
	if a.AcceptLogKey == "" {
		return nil
	}
	if a.Bootstrap && !slices.ContainsFunc(c.view.shards, func(sh shard) bool {
		return sh.closed && isUnder(rekor.Shard{SignedTreeHead: sh.note}, []string{a.AcceptLogKey}, c.rec.Logs)
	}) {
		return fmt.Errorf("-accept-log-key %s: the log lists no tree under it, so a clean start does not need it", a.AcceptLogKey)
	}
	rest, trees, sum, before := map[string]*neverRead{}, []string{}, uint64(0), uint64(0)
	var none []string // the keys that the scan has no start for
	for _, k := range c.keys {
		if c.rec.Start == nil || c.rec.Start.of(k.ID) == nil {
			none = append(none, k.ID)
		}
	}
	for i := range c.view.shards {
		sh := &c.view.shards[i]
		if !sh.closed {
			continue
		}
		if n, from := c.unaccepted(sh); n == 0 {
			n, _ = c.unread(sh, c.keys)
			before += n
		} else {
			var ids []string // a key whose start says that the tree had ended before it can still get another one
			for _, k := range c.keys {
				if _, claims := c.unread(sh, []manifestKey{k}); claims != "" {
					ids = append(ids, k.ID)
				}
			}
			rest[sh.cp.TreeID] = &neverRead{Count: n, Keys: ids}
			trees = append(trees, fmt.Sprintf("%d of tree %s, counted from %s", n, sh.cp.TreeID, from))
			sum += n
		}
	}
	all := "every entry under it was read"
	if !c.ch.Scan {
		all = "this log is only searched, so its entries were not read one by one"
	} else if before > 0 {
		all = fmt.Sprintf("%d entries were never read, as you accepted before, and every other one was", before)
	}
	if c.ch.Scan && len(none) > 0 {
		all += "; but none for key " + strings.Join(none, ", ") + ", which has no start"
	}
	if sum != a.Unread {
		what := all
		if sum > 0 {
			what = fmt.Sprintf("%d entries under it were never read (%s), and never will be once it is accepted. Let a run finish with the key back in the roots, or accept that with -unread %d", sum, strings.Join(trees, ", "), sum)
		}
		return fmt.Errorf("-accept-log-key %s with -unread %d: %s", a.AcceptLogKey, a.Unread, what)
	}
	maps.Copy(c.s.Unread, rest)
	what := all
	if sum > 0 {
		what = fmt.Sprintf("%d entries were never read (%s), and nobody will be told what is in them", sum, strings.Join(trees, ", "))
	}
	c.checked("the log key %s left the roots, as you accepted: %s", a.AcceptLogKey, what)
	c.find(classLogKey, sevNotice, "", "accepted "+a.AcceptLogKey, "the log key %s left the roots, as you accepted: %s", a.AcceptLogKey, what)
	return nil
}

// read is what an entry's body (base64) holds of the keys that are looked for.
func (c *channelRun) read(b64 string) (facts, bool, error) {
	read := c.m.Read
	if read == nil {
		read = readBody
	}
	return readSafely(read, b64, c.all)
}

// failures counts the runs in a row in which the log gave no answer.
func (c *channelRun) failures(ctx context.Context) {
	n, alarm := rekor.Failures(c.s.LogFailures, c.unavailable && !errors.Is(ctx.Err(), context.Canceled), ctx.Err() != nil)
	c.s.LogFailures = n
	if alarm {
		c.find(classUnavailable, sevAlarm, scopePin, "runs", "%s gave no answer, or not every one, in %d runs in a row", c.ch.Host, n)
	}
}

// stored verifies the kept entries again, offline: the state may have been
// changed by something else than a run. What a body says is read again too,
// so that a key pinned since then is looked for in it.
func (c *channelRun) stored(ctx context.Context) {
	ok := true
	for id, it := range c.s.Items {
		if it.Entry == nil {
			continue
		}
		sh := c.view.shard(treeOf(id))
		if sh == nil || slices.Contains(c.s.Dropped, it.Entry.LogID) || slices.Contains(c.s.LogKeys, it.Entry.LogID) && c.rec.Logs[it.Entry.LogID] == nil {
			continue // its tree or its log key is gone, which is an alarm of its own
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
			c.find(classNoState, sevAlarm, "state", id, "the state's entry %s does not verify (%v): the state was changed by something else than the monitor", it.ID, err)
			continue
		}
		f, _, err := c.read(it.Entry.Body)
		if err != nil {
			ok = false
			c.find(classUnserved, sevAlarm, "state", "kept "+id, "entry %s, kept from an earlier run: %v", it.ID, err)
			continue
		}
		it.facts = f
	}
	c.done["state"] = ok
}

// pin checks the log's checkpoint against the recorded one and the one in
// the served document, which binds a run whose state was rolled back too.
func (c *channelRun) pin(ctx context.Context, a rekor.Admin) error {
	in := rekor.PinInput{Loaded: c.s.loadedPin(), Current: c.view.current(), Inactive: map[string]*rekor.Checkpoint{}, Admin: a, Prover: c.client}
	first := len(c.s.Pin) == 0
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
		c.find(f.Name, sevAlarm, scopePin, "", "%s: %s", c.ch.Host, f.Detail)
	}
	for _, e := range []error{res.Unavailable, res.Stopped} {
		if e != nil {
			c.trouble(scopePin, "the consistency of the log's checkpoint", e)
		}
	}
	if res.Next != nil {
		c.s.Pin = res.Next.Encode()
	}
	if a.ResetPin != "" {
		// What was read of this tree was read in another one.
		tree := c.view.current().TreeID
		c.s.drop(tree)
		delete(c.s.Acked, tree)
		delete(c.began, tree)
	}
	whole, err := c.inventory()
	if err != nil {
		return err
	}
	bad := !whole || slices.ContainsFunc(res.Findings, func(f rekor.Finding) bool { return f.Name != rekor.FindingStale })
	c.pinOK = !bad && res.Unavailable == nil && res.Stopped == nil
	c.done[scopePin] = res.Unavailable == nil && res.Stopped == nil
	if c.pinOK {
		how := "extends the recorded one"
		if first {
			how = "is the first one recorded"
		}
		c.checked("%s: the checkpoint at %d entries (tree %s) %s", c.ch.Host, c.view.current().Size, c.view.current().TreeID, how)
	}
	return nil
}

// inventory holds the log to every tree that it ever listed: an ended one
// never changes, none goes away, and none moves.
func (c *channelRun) inventory() (bool, error) {
	ok := true
	if t := c.m.Admin.ForgetShard; t != "" {
		gone, saved := c.s.Shards[t]
		if !saved || c.view.shard(t) != nil {
			return false, fmt.Errorf("-forget-shard names %s, which is no tree that the log stopped listing", t)
		}
		delete(c.s.Shards, t)
		c.s.drop(t)
		c.moveUp(gone)
	}
	for tree := range c.s.Shards {
		if c.view.shard(tree) == nil {
			ok = false
			c.find(classShard, sevAlarm, scopePin, tree, "%s no longer lists tree %s; what was read of it stays recorded, and the scan waits", c.ch.Host, tree)
		}
	}
	for _, sh := range c.view.shards {
		tree, is := sh.cp.TreeID, savedShard{Offset: sh.offset}
		if !sh.active {
			is.Final = fmt.Sprintf("%d:%x", sh.cp.Size, sh.cp.Root)
		}
		was, saved := c.s.Shards[tree]
		switch {
		case saved && was.Final != "" && was.Final != is.Final:
			ok = false
			c.find(classInconsistent, sevAlarm, scopePin, tree, "%s: tree %s ended at %s, and now says %s", c.ch.Host, tree, was.Final, is.Final)
			continue
		case saved && was.Offset != is.Offset && ok:
			ok = false
			c.find(classInconsistent, sevAlarm, scopePin, tree, "%s: tree %s began at index %d, and now at %d", c.ch.Host, tree, was.Offset, is.Offset)
			continue
		case saved && was.Offset != is.Offset:
			continue
		}
		c.s.Shards[tree] = is
	}
	return ok, nil
}

// moveUp moves the trees after a forgotten one up by its size, with all that
// is recorded by global index. A tree that began anywhere else than that is
// left as it was, and is an alarm.
func (c *channelRun) moveUp(gone savedShard) {
	size, err := strconv.ParseUint(strings.Split(gone.Final, ":")[0], 10, 64)
	if err != nil || size == 0 {
		return
	}
	for tree, was := range c.s.Shards {
		sh := c.view.shard(tree)
		if sh == nil || was.Offset <= gone.Offset || was.Offset != sh.offset+size {
			continue
		}
		c.find(classMoved, sevNotice, "", tree, "with the forgotten tree gone, tree %s begins at index %d and no longer at %d: the recorded indexes of its entries were moved by %d. The indexes in the record's rows and in the scan's start are as they were, and so are those of acknowledged entries, but for ranges, which name the tree", tree, sh.offset, was.Offset, size)
		was.Offset = sh.offset
		c.s.Shards[tree] = was
		for _, it := range c.s.Items {
			if treeOf(it.ID) == tree {
				it.LogIndex -= int64(size)
				it.Entry = nil // it says the index of before; the ID holds its hash
			}
		}
	}
}

// search is the part of the run that asks by name: the index for the watched
// keys and the rows' payload hashes, the log for the rows' entries, and then
// for every entry named that is not known yet. The order is that of what the
// owner loses if the budget runs out.
func (c *channelRun) search(ctx context.Context) {
	c.searched = c.m.Now()
	ok := true  // the searches of every run
	silent := 0 // searches without an answer: at two, the index is down
	flooded := map[string]bool{}
	ask := func(name, what string, query any) bool {
		c.what[name] = "the search for " + what
		ids, err := c.client.search(ctx, query)
		if err == nil {
			err = c.results.add(name, ids)
		}
		if errors.Is(err, errFlood) && c.gone(name) {
			c.unchecked("the search for %s: %v", what, err) // no alarm, for a key that is no longer in use
			return true
		}
		if errors.Is(err, errFlood) && !strings.Contains(name, " ") {
			c.r.silent, flooded[name] = true, true
			c.unchecked("the search for %s: %v", what, err)
			c.find(classFlood, sevAlarm, scopeFlood, name, "%s: the search for %s: %v. Who else signed or logged this manifest is no longer seen by it. The searches for the keys go on and have alarms of their own", c.ch.Host, what, err)
			return true
		}
		if err != nil {
			c.trouble(scopeSearch, "the search for "+what, err)
			if isUnavailable(err) {
				silent++
			}
			return !ends(err)
		}
		c.complete[name] = true
		return true
	}
	on := true
	ofKey := func(k manifestKey) {
		on = on && (silent > 1 || ask(k.ID+" hash", "key "+k.ID+" (as dsse entries have it)", byHash(pemHash(k))))
		on = on && (silent > 1 || ask(k.ID+" key", "key "+k.ID+" (as other entries have it)", byKey(k)))
		ok = ok && c.complete[k.ID+" hash"] && c.complete[k.ID+" key"]
	}
	for _, k := range c.keys {
		ofKey(k)
	}
	manifest := func(w row) {
		on = on && (silent > 1 || ask(w.ManifestSHA256, fmt.Sprintf("the manifest of serial %d", w.Serial), byHash(w.ManifestSHA256)))
	}
	// Rows in turn, from where the last run ended.
	inTurn := func(rows []row, place *int64, most int, more func() bool) {
		sort.Slice(rows, func(i, j int) bool { return rows[i].Serial < rows[j].Serial })
		from := slices.IndexFunc(rows, func(w row) bool { return w.Serial > *place })
		for i := range min(len(rows), most) {
			if !on || silent > 1 || !more() {
				return
			}
			w := rows[(max(from, 0)+i)%len(rows)]
			if manifest(w); on {
				*place = w.Serial
			}
		}
	}
	var open, others []row
	for _, w := range c.rec.Rows {
		if w.unpublished() {
			open = append(open, w)
		} else {
			others = append(others, w)
		}
	}
	// The open ones all, as long as that leaves half of the requests for what
	// comes after; then they take turns too.
	half := c.client.left() / 2
	inTurn(open, &c.s.OpenPlace, len(open), func() bool { return c.client.left() > half })
	left := 0
	for _, w := range open {
		if !c.complete[w.ManifestSHA256] && !flooded[w.ManifestSHA256] {
			left++
		}
	}
	if ok = ok && left == 0; left > 0 && on && silent < 2 {
		c.trouble(scopeSearch, fmt.Sprintf("the searches for %d of the %d manifests that are not published yet", left, len(open)), rekor.ErrCap)
	}
	if on {
		c.rows(ctx)
	}
	inTurn(others, &c.s.RowPlace, c.m.limits().RowSearches, func() bool { return true })
	live := ok // a flood under a key that is no longer in use keeps no alarm open
	for _, k := range c.retired {
		ofKey(k)
		c.retiredLeft = c.retiredLeft || !c.complete[k.ID+" hash"] || !c.complete[k.ID+" key"]
	}
	asked := 0
	for _, w := range c.rec.Rows {
		if c.complete[w.ManifestSHA256] {
			asked++
		}
	}
	if ok {
		c.checked("the index: %d keys, %d of %d manifests, %d entries named", len(c.keys), asked, len(c.rec.Rows), len(c.results.ids))
	}
	if on {
		c.requested(ctx)
		c.again(ctx)
	}
	left = c.names(ctx)
	if silent == 0 { // an outage has its own alarm
		if c.retiredLeft && !c.s.RetiredCut {
			c.find(classFlood, sevNotice, "", "retired", "%s: the searches for the keys whose removal you accepted no longer get to their end, so a use of one may go unseen; the run's output says why. You are told once each time that this begins", c.ch.Host)
		}
		c.s.RetiredCut = c.retiredLeft
	}
	c.done[scopeSearch] = live && left == 0
	c.done[scopeFlood] = live && left == 0
}

// gone says whether a search is one for a key whose removal was accepted.
func (c *channelRun) gone(search string) bool {
	return slices.ContainsFunc(c.retired, func(k manifestKey) bool { return strings.HasPrefix(search, k.ID+" ") })
}

// names fetches the entries that the searches named and that are not known,
// and returns how many are left. Half of the order is by how many searches
// name an entry, since anyone can fill one list; the other half is drawn by
// lot, so that no place in it is a safe one to hide in.
func (c *channelRun) names(ctx context.Context) int {
	leaves := map[string]bool{}
	for id := range c.s.Items {
		leaves[leafOf(id)] = true
	}
	var ids []string
	for id := range c.results.ids {
		it := c.s.Items[id]
		known := it != nil && !it.Again || len(id) == 64 && leaves[id] || c.s.other(id) || c.s.Holes[id] != nil || c.s.passedSet()[sha256.Sum256([]byte(id))]
		if sh := c.view.shard(treeOf(id)); known {
			continue
		} else if sh != nil && sh.closed {
			// Nothing can be verified there: it is told of, and not asked for.
			c.hole(id, "its log key left the roots")
			continue
		}
		ids = append(ids, id)
	}
	count := map[string]int{}
	old := map[string]bool{} // only a key that is no longer in use has them named: they come last
	for _, id := range ids {
		old[id] = true
		for name, in := range c.results.in {
			if in[leafOf(id)] {
				count[id]++
				old[id] = old[id] && c.gone(name)
			}
		}
	}
	sort.Slice(ids, func(i, j int) bool {
		if a, b := count[ids[i]], count[ids[j]]; a != b {
			return a > b
		}
		return ids[i] < ids[j]
	})
	lot := slices.Clone(ids)
	var seed [32]byte
	_, _ = crand.Read(seed[:])
	rand.New(rand.NewChaCha8(seed)).Shuffle(len(lot), func(i, j int) { lot[i], lot[j] = lot[j], lot[i] })
	order, in := make([]string, 0, len(ids)), map[string]bool{}
	for i := range ids {
		for _, id := range []string{ids[i], lot[i]} {
			if !in[id] {
				in[id] = true
				order = append(order, id)
			}
		}
	}
	slices.SortStableFunc(order, func(a, b string) int {
		switch {
		case old[a] == old[b]:
			return 0
		case old[b]:
			return -1
		}
		return 1
	})
	olds := 0
	for _, id := range order {
		if old[id] {
			olds++
		}
	}
	left, err := c.fetch(ctx, order, func(id string) {
		c.find(classUnverified, sevAlarm, scopeSearch, id, "the index names entry %s, and the log does not return it", id)
	})
	most := c.m.limits()
	if n := min(left, olds); n > 0 && ends(err) {
		c.unchecked("%d entries that the index names for a key whose removal you accepted", n)
		c.retiredLeft = true
		if left -= n; left == 0 {
			err = nil
		}
	}
	switch {
	case err != nil && !ends(err):
		c.trouble(scopeSearch, fmt.Sprintf("%d entries that the index names", left), err)
		return left
	case isStopped(err) && c.ctx.Err() != nil:
		c.unchecked("%d entries that the index names: the run was stopped", left)
		return left
	case left == 0:
		c.s.FloodRuns = 0
	default:
		c.s.FloodRuns++
	}
	switch {
	case left > most.FloodNames || c.s.FloodRuns >= floodRuns:
		c.unchecked("%d entries that the index names", left)
		c.flood("the index names %d entries that were not read yet, for %d runs in a row", left, c.s.FloodRuns)
	case left > 0:
		c.trouble(scopeSearch, fmt.Sprintf("%d entries that the index names", left), err)
	}
	return left
}

// fetch gets entries by ID, verifies them and takes them in, and returns how
// many it did not come to ask for. absent hears of each that the log answered
// without; one that it can't serve becomes a hole.
func (c *channelRun) fetch(ctx context.Context, ids []string, absentID func(id string)) (int, error) {
	for len(ids) > 0 {
		batch := ids[:min(len(ids), rekor.MaxBatch)]
		wants := make([]want, len(batch))
		for i, id := range batch {
			wants[i].id = id
		}
		got, err := c.ask(ctx, c.client, wants)
		for i, g := range got {
			switch g.state {
			case notAsked:
				return len(ids) - i, err
			case absent:
				absentID(batch[i])
			case refused:
				c.hole(batch[i], g.err.Error())
			case served:
				if _, err := c.take(ctx, g.id, g.entry, false); errors.Is(err, errBody) {
					c.hole(batch[i], err.Error())
				} else if err != nil {
					if !errors.Is(err, rekor.ErrUnverified) && !errors.Is(err, rekor.ErrInconsistent) {
						return len(ids) - i, err
					}
					c.trouble(scopeSearch, "entry "+g.id, err)
				}
			}
		}
		if err != nil {
			return len(ids) - len(batch), err
		}
		ids = ids[len(batch):]
	}
	return 0, nil
}

// take verifies an entry and keeps it if one of our keys is in it.
func (c *channelRun) take(ctx context.Context, id string, e *rekor.Entry, scanned bool) (*rekor.Verified, error) {
	v, err := c.view.verify(ctx, id, e)
	if err != nil {
		return nil, err
	}
	it := c.s.Items[v.ID]
	if it != nil && !it.Again || c.s.other(v.ID) {
		return v, nil
	}
	f, readable, err := c.read(e.Body)
	if err != nil {
		return v, err
	}
	if f.Torn {
		c.torn++
	}
	switch {
	case it != nil:
		it.facts, it.Again = f, false
	case readable && f.ours():
		it = &item{ID: v.ID, LogIndex: v.LogIndex, Integrated: v.Integrated, facts: f, Scanned: scanned}
		if len(e.Body) <= c.m.limits().MaxKept {
			it.Entry = e
		}
		c.s.Items[v.ID] = it
	case !readable:
		c.warn("entry %s is not JSON: no key can be looked for in it", v.ID)
	}
	if !scanned && it == nil {
		c.s.addOther(treeOf(v.ID), leafHash(v.ID), c.m.limits().MaxOthers)
	}
	return v, nil
}

// hole records an entry that a search named and that nobody can look at.
func (c *channelRun) hole(id, why string) {
	var by []string
	for name, in := range c.results.in {
		if in[leafOf(id)] {
			by = append(by, c.what[name])
		}
	}
	sort.Strings(by)
	switch {
	case len(by) == 0:
		by = []string{"the list of acknowledged entries"}
	case len(by) > 3:
		by = append(by[:3], fmt.Sprintf("%d more", len(by)-3))
	}
	c.addHole(id, &hole{Class: classUnserved, ID: id, Tree: treeOf(id), By: strings.Join(by, ", "), Why: why})
}

// addHole records an entry that was passed over. Beyond MaxHoles that the
// owner did not acknowledge, one is only counted: the search and the scan go
// on behind them, whatever their number.
func (c *channelRun) addHole(key string, h *hole) {
	h.Why, h.Since = h.Why[:min(len(h.Why), 200)], c.now
	if a := c.s.Acked[h.Tree]; h.ID == "" && h.Class == classUnserved && a.holds(h.Index, h.Index) {
		if a.Met++; a.Met > a.Count {
			a.Count = a.Met
			c.unserved[h.Tree]++
		}
		return
	}
	if was := c.s.Holes[key]; was != nil {
		h.Since, h.Told = was.Since, was.Told
	} else if !c.rec.unservedAck(h) {
		n := 0
		for _, x := range c.s.Holes {
			if !c.rec.unservedAck(x) {
				n++
			}
		}
		if n >= c.m.limits().MaxHoles {
			if !c.s.pass(h, c.m.limits().MaxPassed) {
				c.passedAgain++
			}
			return
		}
	}
	c.s.Holes[key] = h
}

// again asks for the holes once more, some in each run, each alone.
func (c *channelRun) again(ctx context.Context) {
	keys := slices.Sorted(maps.Keys(c.s.Holes))
	from, _ := slices.BinarySearch(keys, c.s.HolePlace)
	for i := range min(len(keys), c.m.limits().HoleAsks) {
		key := keys[(from+i)%len(keys)]
		h := c.s.Holes[key]
		w := want{id: h.ID}
		sh := c.view.shard(h.Tree)
		if sh != nil && sh.closed || sh == nil && h.ID == "" {
			c.s.HolePlace = key + "\x00"
			continue
		}
		if h.ID == "" {
			w.index = int64(sh.offset + h.Index)
		}
		got, err := c.client.entries(ctx, []want{w}, 1)
		if ends(err) || tooFast(err) {
			return // the holes stay, and so do their alarms
		}
		c.s.HolePlace = key + "\x00" // after this one
		for id, e := range got {
			if !validID(id) || h.ID != "" && !sameEntry(id, h.ID) || h.ID == "" && e.LogIndex != w.index {
				continue
			}
			if _, err := c.take(ctx, id, e, h.ID == ""); err == nil {
				delete(c.s.Holes, key)
			}
		}
	}
}

// holes: each is an alarm until the log serves it or the owner acknowledges
// it. One whose ID was acknowledged before it was met is told of once.
func (c *channelRun) holes() {
	host := "https://" + c.ch.Host
	asked, counted, acked := 0, uint64(0), uint64(0)
	for key, h := range c.s.Holes {
		what := "entry " + h.ID
		if h.ID == "" {
			what = fmt.Sprintf("entry %d of tree %s (index %d)", h.Index, h.Tree, c.s.Shards[h.Tree].Offset+h.Index)
		}
		said := fmt.Sprintf("%s gives no usable answer for the %s, and does for others (%s)", host, what, h.Why)
		if strings.HasPrefix(h.Why, errBody.Error()) {
			said = fmt.Sprintf("%s, the %s: %s", host, what, h.Why)
		}
		said += fmt.Sprintf(". Found by %s. It was passed over: nobody knows what is in it", h.By)
		if !c.rec.unservedAck(h) {
			asked++
			c.find(h.Class, sevAlarm, scopeHoles, key, "%s", said)
			c.out[len(c.out)-1].ID = key
		} else if acked++; !h.Told {
			c.find(h.Class, sevNotice, "", key, "%s. You acknowledged it beforehand", said)
		}
		h.Told = true
	}
	const atLeast = "at least "
	least, leastAcked := "", ""
	for tree, a := range c.s.Acked {
		acked += a.Count
		some := ""
		if a.Least {
			some, leastAcked = atLeast, atLeast
		}
		if a.Count == 0 {
			c.warn("%s names a range of tree %s that stands for no entry: none in it is unserved, or it holds only a part of those that are only counted, which are covered all together. It can be taken out", c.ch.Acknowledged, tree)
		} else if a.Count != a.Told {
			newly := ""
			if n := c.unserved[tree]; n > 0 {
				newly = fmt.Sprintf(". %d of them are new: the log served them when it was read before, and not now that it is read again. If that is for a new key, nobody knows whether they are signed with it", n)
			}
			c.find(classUnserved, sevNotice, "", "acknowledged "+tree, "%s: the ranges that you acknowledged in tree %s stand for %s%d entries without a usable answer. They have no alarm and are not asked for again: nobody knows what is in them%s", host, tree, some, a.Count, newly)
			a.Told = a.Count
		}
	}
	rest, lower := map[string]uint64{}, map[string]string{}
	for name, p := range c.s.PassedBy {
		if !c.s.exact(p, c.m.limits().MaxPassed) {
			least, lower[name] = atLeast, atLeast
		}
		n := c.passedAcked(p)
		acked += n
		rest[name] = p.Count - n
		counted += p.Count - n
	}
	numbers := fmt.Sprintf("without a usable answer: %d entries that are asked for again, %s%d that are only counted, %s%d that you acknowledged", asked, least, counted, leastAcked, acked)
	for name, p := range c.s.PassedBy {
		if rest[name] == 0 {
			continue
		}
		key := "more: " + name
		by := fmt.Sprintf("the scan; their indexes in tree %s are from %d to %d", p.Tree, p.Low, p.High)
		if p.Tree == "" {
			by = fmt.Sprintf("a search; their leaf hashes are from %s to %s", p.LowID, p.HighID)
		}
		c.find(p.Class, sevAlarm, scopeHoles, key, "%s: %s%d more entries without a usable answer, beyond those that have an alarm of their own. Found by %s. They were passed over and are not asked for again, also not once the log serves them: nobody knows what is in them, and only a new reading of the log does (docs/RUNBOOK.md, \"Entries that are only counted\"). In all, %s", host, lower[name], rest[name], by, numbers)
		c.out[len(c.out)-1].ID = key
		if p.Count >= 2*p.Told {
			p.Told = p.Count
			if o := c.s.Open[p.Class+" "+key]; o != nil {
				o.Sent = time.Time{} // say it now, or once nothing waits, and not with the daily reminder
			}
		}
	}
	if c.passedAgain > 0 {
		c.unchecked("%d entries without a usable answer that the index names can't be remembered any more, and are asked for in every run", c.passedAgain)
	}
	if asked > 0 || counted+acked > 0 {
		c.warn("%s", numbers)
	}
}

// passedAcked is how many of a search's holes without a record of their own
// the owner acknowledged.
func (c *channelRun) passedAcked(p *passedOver) (n uint64) {
	for _, a := range c.rec.Acks {
		if p.Tree == "" && a.Finding == classUnserved && a.UUID != "" && c.s.passedSet()[sha256.Sum256([]byte(a.UUID))] {
			n++
		}
	}
	return n
}

// ranges takes the acknowledged ranges into the state, and takes what they
// hold out of the holes. One range counts only if the scan had passed all of
// it before this run: so it never holds an entry that was logged later, and
// every entry in it had its alarm. One that was refused stays so until it is
// acknowledged again, with a later date, also if it left the list meanwhile
// (an older list may be restored). Several count as their union. It gives the
// keys of the holes that they covered.
func (c *channelRun) ranges() (covered []string) {
	listed := map[string][]span{}
	for _, a := range c.rec.Acks {
		if a.Tree == "" {
			continue
		}
		t := c.s.Acked[a.Tree]
		if at, was := c.s.Refused[a.key()]; !t.holds(a.First, a.Last) && (was && a.AcknowledgedAt <= at || a.Last >= c.began[a.Tree]) {
			if c.s.Refused == nil {
				c.s.Refused = map[string]string{}
			}
			c.s.Refused[a.key()] = max(at, a.AcknowledgedAt)
			c.find(classAck, sevAlarm, scopeRecord, a.key(), "%s names the unserved entries of tree %s from %d to %d, and the scan had not passed all of them when this acknowledgment (acknowledged_at %q) was first seen. It covers nothing, and never will: once the scan has passed the whole range (before this run it was at %d), acknowledge it again with a later acknowledged_at, or take it out", c.ch.Acknowledged, a.Tree, a.First, a.Last, a.AcknowledgedAt, c.began[a.Tree])
			continue
		}
		if t == nil {
			t = &ackedTree{}
			c.s.Acked[a.Tree] = t
		}
		x := span{a.First, a.Last}
		t.Spans, listed[a.Tree] = join(t.Spans, x), join(listed[a.Tree], x)
	}
	for tree, t := range c.s.Acked {
		if t.Count == 0 { // no entry went without its alarm: it may leave
			if t.Spans = listed[tree]; len(t.Spans) == 0 {
				delete(c.s.Acked, tree)
			}
		}
		for _, x := range t.Spans {
			if !within(listed[tree], x) {
				c.find(classAck, sevAlarm, scopeRecord, "left "+tree, "%s no longer names all of the unserved entries of tree %s from %d to %d that you acknowledged. They have no alarm, and get none again: put the range back", c.ch.Acknowledged, tree, x.First, x.Last)
			}
		}
	}
	take := func(tree, key string, first, last, n uint64) bool {
		t := c.s.Acked[tree]
		if !t.holds(first, last) {
			return false
		}
		t.Count += n
		covered = append(covered, key)
		return true
	}
	maps.DeleteFunc(c.s.Holes, func(key string, h *hole) bool {
		return h.ID == "" && h.Class == classUnserved && take(h.Tree, key, h.Index, h.Index, 1)
	})
	maps.DeleteFunc(c.s.PassedBy, func(name string, p *passedOver) bool {
		exact := c.s.exact(p, c.m.limits().MaxPassed)
		if p.Tree == "" || p.Class != classUnserved || !take(p.Tree, "more: "+name, p.Low, p.High, p.Count) {
			return false
		}
		c.s.Acked[p.Tree].Least = c.s.Acked[p.Tree].Least || !exact
		return true
	})
	return covered
}

// rows asks the log for each logged row's entry, in every run.
func (c *channelRun) rows(ctx context.Context) {
	c.r.Rows = len(c.rec.Rows)
	var logged []row
	for _, w := range c.rec.Rows {
		if w.State != "logged" {
			continue
		}
		if sh := c.view.shard(treeOf(w.EntryID)); sh != nil && sh.closed {
			c.warn("serial %d's entry is under a log key that left the roots: it is not looked at", w.Serial)
			continue
		}
		logged = append(logged, w)
	}
	for i := 0; i < len(logged); i += rekor.MaxBatch {
		batch := logged[i:min(i+rekor.MaxBatch, len(logged))]
		wants := make([]want, len(batch))
		for i, w := range batch {
			wants[i].id = w.EntryID
		}
		got, err := c.ask(ctx, c.client, wants)
		for i, w := range batch {
			g := got[i]
			missing := func(format string, a ...any) {
				c.find(classMissing, sevAlarm, scopeRows, w.EntryID, "serial %d's entry %s (index %d): %s", w.Serial, w.EntryID, w.LogIndex, fmt.Sprintf(format, a...))
				c.out[len(c.out)-1].ID = w.EntryID
			}
			switch g.state {
			case notAsked:
				c.trouble(scopeRows, "the entries of the record's rows", err)
				return
			case absent:
				missing("the log no longer returns it")
				continue
			case refused:
				missing("the log gives no answer for it, and does for others (%v)", g.err)
				continue
			}
			v, err := c.view.verify(ctx, g.id, g.entry)
			if err != nil {
				if errors.Is(err, rekor.ErrUnverified) || errors.Is(err, rekor.ErrInconsistent) {
					missing("it no longer verifies: %v", err)
					continue
				}
				c.trouble(scopeRows, "the entries of the record's rows", err)
				return
			}
			f, _, err := c.read(g.entry.Body)
			if err != nil {
				missing("%v", err)
				continue
			}
			// A key that the monitor never knew is not looked for in it.
			watched := slices.ContainsFunc(c.all, func(k manifestKey) bool { return k.ID == w.KeyID })
			if v.LogIndex != w.LogIndex || !v.Integrated.Equal(w.IntegratedTime) || f.Kind != "dsse" || f.Payload != w.ManifestSHA256 ||
				watched && !slices.ContainsFunc(f.Uses, func(u use) bool { return u.Key == w.KeyID && u.Sig == w.form }) {
				missing("it is not the entry that the row describes")
				continue
			}
			if _, err := c.take(ctx, g.id, g.entry, false); err != nil {
				c.trouble(scopeRows, "entry "+g.id, err)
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
		if c.s.Items[a.UUID] == nil && a.Finding != classMissing && a.Finding != classUnserved && !slices.Contains(ids, a.UUID) {
			ids = append(ids, a.UUID)
		}
	}
	left, err := c.fetch(ctx, ids, func(string) {})
	if err != nil {
		c.trouble(scopeSearch, fmt.Sprintf("%d acknowledged entries", left), err)
		return
	}
	c.done["acknowledged"] = true
}

// canary: what the index has to name. Every entry known here with a plain
// key as its verifier must be among its key's results, and a row's entry
// among its manifest's too.
func (c *channelRun) canary() {
	rows := 0
	for _, it := range c.s.Items {
		if c.searched.Sub(it.Integrated) <= indexGrace {
			continue
		}
		var missed []string
		all := true
		look := func(search, what string) {
			if !c.complete[search] {
				all = false
			} else if !c.results.in[search][leafOf(it.ID)] && !slices.Contains(missed, what) {
				missed = append(missed, what)
			}
		}
		w := c.rec.row(it.Payload)
		for _, u := range it.Uses {
			if !u.Bare || !slices.ContainsFunc(c.keys, func(k manifestKey) bool { return k.ID == u.Key }) {
				continue
			}
			switch it.Kind { // how Rekor v1.5.3 indexes each kind's key
			case "dsse", "intoto":
				look(u.Key+" hash", "its key")
			case "hashedrekord", "rekord", "cose":
				look(u.Key+" key", "its key")
			}
			if it.Kind == "dsse" && w != nil {
				rows++
				look(it.Payload, "its manifest's hash")
			}
		}
		if len(missed) > 0 {
			more := ""
			if !c.ch.Scan {
				more = ". The index is all that watches this log. " + notWatched
			}
			c.find(classIndexGap, sevAlarm, "canary "+it.ID, it.ID, "the index does not name it for %s: %s%s", strings.Join(missed, " and "), it.describe(c.ch), more)
			c.out[len(c.out)-1].ID = it.ID
		}
		// Whether it is over is known only once each of its searches answered;
		// a settled row's is asked for in turn.
		c.done["canary "+it.ID] = all
	}
	if rows == 0 {
		c.warn("no row's entry is in the log yet, so nothing shows that the index finds what it holds (no canary)")
	}
}

func (a acknowledgment) names(it *item) bool {
	return it.LogIndex == a.LogIndex && it.Payload == a.PayloadSHA256
}

// acknowledged checks the acknowledged list against the entries, and gives
// which findings it covers. One that could not be checked covers nothing yet.
func (c *channelRun) acknowledged() map[string]bool {
	covers := map[string]bool{}
	for _, key := range c.ranges() {
		covers[classUnserved+" "+key] = true
	}
	for _, a := range c.rec.Acks {
		ok := false
		switch it := c.s.Items[a.UUID]; {
		case a.Tree != "":
			continue // ranges
		case a.Finding == classUnserved:
			h := c.s.Holes[a.UUID]
			if h == nil && !c.s.passedSet()[sha256.Sum256([]byte(a.UUID))] {
				if len(c.keys) > 0 {
					c.warn("%s names the unserved %s, which the log serves now, or never failed to", c.ch.Acknowledged, a.UUID)
				}
				continue
			}
			ok = h == nil || h.Class == classUnserved
		case a.Finding == classMissing:
			ok = slices.ContainsFunc(c.rec.Rows, func(w row) bool {
				return w.EntryID == a.UUID && w.LogIndex == a.LogIndex && w.ManifestSHA256 == a.PayloadSHA256
			})
		case it != nil:
			ok = a.names(it)
		case !c.done["acknowledged"]:
			c.unchecked("%s: entry %s could not be compared with the log: it covers nothing yet", c.ch.Acknowledged, a.UUID)
			continue
		}
		if !ok {
			c.find(classAck, sevAlarm, scopeRecord, a.key(), "%s names entry %s (index %d), which is not in the log as it says: it covers nothing", c.ch.Acknowledged, a.UUID, a.LogIndex)
			continue
		}
		covers[a.Finding+" "+a.key()] = true
	}
	return covers
}
