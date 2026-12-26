package main

import (
	"context"
	crand "crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"maps"
	"math/rand/v2"
	"slices"
	"sort"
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
	keys, all []manifestKey
	foreign   map[string]*channelRecord
	view      *logView
	client    *logClient // the searches' part of the requests
	// unavailable: a request of the log got no answer in this run.
	unavailable bool
	pinOK       bool
	searched    time.Time
	results     results
	complete    map[string]bool // searches that answered, by results.in's name
	masterOK    bool            // this master descends from the last one, or was accepted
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

func (c *channelRun) flood(format string, a ...any) {
	more := "The search no longer covers this log. "
	if c.ch.Scan {
		more += "The scan still reads every entry"
	} else {
		more += "Nothing else watches it: a full scan has to be added now (VAULT-RELEASES §7.1, choice 5)"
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
			results: results{ids: map[string]bool{}, in: map[string]map[string]bool{}}, complete: map[string]bool{}}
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
		items := slices.Collect(maps.Values(s.Items))
		explained := map[string]bool{}
		for _, it := range items {
			for _, class := range []string{classUnknown, classSecond, classElsewhere} {
				explained[it.ID] = explained[it.ID] || covers[class+" "+it.ID] || c.rec.burned(it)
			}
		}
		v := classify(ch, c.rec, c.foreign, c.keys, rec.known(), items, explained, m.Now())
		c.out = append(c.out, v.findings...)
		for id, it := range s.Items {
			if !v.keep[id] {
				it.Entry = nil
			}
		}
		c.done[scopeEntries], c.done[scopeRecord] = true, true
		res.acked = func(f finding) bool { return f.ID != "" && covers[f.Class+" "+f.ID] }
		res.settle = func(s *state) { s.settle(v.settled, m.limits().MaxOthers) }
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
		s.Keys = slices.Delete(s.Keys, i, i+1)
	}
	if a.AcceptLogKey != "" {
		if _, there := c.rec.Logs[a.AcceptLogKey]; there || !slices.Contains(s.LogKeys, a.AcceptLogKey) {
			return fmt.Errorf("-accept-log-key names %s, which is no log key that left the roots", a.AcceptLogKey)
		}
		s.LogKeys = slices.DeleteFunc(s.LogKeys, func(k string) bool { return k == a.AcceptLogKey })
		s.Dropped = append(s.Dropped, a.AcceptLogKey)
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
	if fresh {
		// The new key was not looked for in what is known.
		c.s.forgetOthers()
		for _, it := range c.s.Items {
			it.Again = it.Entry == nil
		}
	}
	c.others(rec)
}

// others takes the other channels' keys, which the scan looks for too: it
// reads every entry anyway, and a thief may try the wrong log first. They
// have no start of their own: they are looked for from where the scan is.
func (c *channelRun) others(rec *record) {
	c.all, c.foreign = slices.Clone(c.keys), map[string]*channelRecord{}
	if !c.ch.Scan {
		return
	}
	for name, o := range rec.Channels {
		if name == c.ch.Name || o == nil || o.Err != nil {
			continue
		}
		for _, k := range o.Keys {
			if !slices.ContainsFunc(c.keys, func(x manifestKey) bool { return x.ID == k.ID }) {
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
		c.unchecked("the log %s: lib/config.ts pins no manifest key for this channel, so there is nothing to look for", c.ch.Host)
		return nil
	}
	l := c.m.limits()
	c.client = c.m.client(c.ch.Host, l.SearchRequests)
	sctx, cancel := context.WithTimeout(ctx, l.SearchTime)
	defer cancel()
	saved := func(tree string) string {
		if len(c.s.Dropped) == 0 {
			return ""
		}
		return c.s.Shards[tree].Final
	}
	var err error
	if c.view, err = readLog(sctx, c.client, c.ch, c.rec.Logs, saved, c.m.Now); err != nil {
		if pinAdmin != (rekor.Admin{}) || c.m.Admin.ForgetShard != "" {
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
	if c.ch.Scan {
		c.scan(ctx)
	}
	c.holes()
	c.canary()
	c.failures(ctx)
	return nil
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
		body, _ := base64.StdEncoding.DecodeString(it.Entry.Body)
		it.facts, _ = readBody(body, c.all)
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
		delete(c.s.Scan, tree)
		maps.DeleteFunc(c.s.Holes, func(_ string, h *hole) bool { return h.Tree == tree })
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
		if _, saved := c.s.Shards[t]; !saved || c.view.shard(t) != nil {
			return false, fmt.Errorf("-forget-shard names %s, which is no tree that the log stopped listing", t)
		}
		delete(c.s.Shards, t)
		delete(c.s.Scan, t)
		for tree, was := range c.s.Shards { // the trees after it move up
			if sh := c.view.shard(tree); sh != nil {
				was.Offset = sh.offset
				c.s.Shards[tree] = was
			}
		}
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

// search is the part of the run that asks by name: the index for the watched
// keys and the rows' payload hashes, the log for the rows' entries, and then
// for every entry named that is not known yet. The order is that of what the
// owner loses if the budget runs out.
func (c *channelRun) search(ctx context.Context) {
	c.searched = c.m.Now()
	ok := true  // the searches of every run
	silent := 0 // searches without an answer: at two, the index is down
	ask := func(name, what string, query any) bool {
		ids, err := c.client.search(ctx, query)
		if err == nil {
			err = c.results.add(name, ids)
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
	for _, k := range c.keys {
		on = on && (silent > 1 || ask(k.ID+" hash", "key "+k.ID+" (as dsse entries have it)", byHash(pemHash(k))))
		on = on && (silent > 1 || ask(k.ID+" key", "key "+k.ID+" (as other entries have it)", byKey(k)))
		ok = ok && c.complete[k.ID+" hash"] && c.complete[k.ID+" key"]
	}
	manifest := func(w row) {
		on = on && (silent > 1 || ask(w.ManifestSHA256, fmt.Sprintf("the manifest of serial %d", w.Serial), byHash(w.ManifestSHA256)))
	}
	var turn []row
	for _, w := range c.rec.Rows {
		if w.unpublished() {
			manifest(w)
			ok = ok && c.complete[w.ManifestSHA256]
		} else {
			turn = append(turn, w)
		}
	}
	if on {
		c.rows(ctx)
	}
	// The other rows in turn, from where the last run ended.
	sort.Slice(turn, func(i, j int) bool { return turn[i].Serial < turn[j].Serial })
	from := slices.IndexFunc(turn, func(w row) bool { return w.Serial > c.s.RowPlace })
	most := min(len(turn), c.m.limits().RowSearches)
	for i := range most {
		w := turn[(max(from, 0)+i)%len(turn)]
		if manifest(w); on {
			c.s.RowPlace = w.Serial
		}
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
	left := c.names(ctx)
	c.done[scopeSearch] = ok && left == 0
	c.done[scopeFlood] = ok && left == 0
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
		known := it != nil && !it.Again || len(id) == 64 && leaves[id] || c.s.other(id) || c.s.Holes[id] != nil
		if sh := c.view.shard(treeOf(id)); known || sh != nil && sh.closed {
			continue
		}
		ids = append(ids, id)
	}
	count := map[string]int{}
	for _, id := range ids {
		for _, in := range c.results.in {
			if in[leafOf(id)] {
				count[id]++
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
	left, err := c.fetch(ctx, order, func(id string) {
		c.find(classUnverified, sevAlarm, scopeSearch, id, "the index names entry %s, and the log does not return it", id)
	})
	most := c.m.limits()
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
	full := len(c.s.Others)/32 >= most.MaxOthers
	switch {
	case left > most.FloodNames || c.s.FloodRuns >= floodRuns || full && left > 0:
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
				if !c.addHole(batch[i], &hole{Class: classUnserved, ID: batch[i], Index: -1, Tree: treeOf(batch[i]), Why: g.err.Error()}) {
					return len(ids) - i, fmt.Errorf("%w: over %d entries that the log does not serve", rekor.ErrBadAnswer, c.m.limits().MaxHoles)
				}
			case served:
				if _, err := c.take(ctx, g.id, g.entry, false); err != nil {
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
	body, _ := base64.StdEncoding.DecodeString(e.Body)
	f, readable := readBody(body, c.all)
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
		c.s.addOther(leafHash(v.ID), c.m.limits().MaxOthers)
	}
	return v, nil
}

// addHole records an entry that the log did not serve; false if there are too
// many to go past another.
func (c *channelRun) addHole(key string, h *hole) bool {
	if c.s.Holes[key] == nil && len(c.s.Holes) >= c.m.limits().MaxHoles {
		return false
	}
	if was := c.s.Holes[key]; was != nil {
		h.Since = was.Since
	} else {
		h.Since = c.now
	}
	h.Why = h.Why[:min(len(h.Why), 200)]
	c.s.Holes[key] = h
	return true
}

// again asks for the holes once more, some in each run, each alone.
func (c *channelRun) again(ctx context.Context) {
	keys := slices.Sorted(maps.Keys(c.s.Holes))
	from, _ := slices.BinarySearch(keys, c.s.HolePlace)
	for i := range min(len(keys), c.m.limits().HoleAsks) {
		key := keys[(from+i)%len(keys)]
		h := c.s.Holes[key]
		w := want{id: h.ID}
		if h.ID == "" {
			w.index = h.Index
		}
		got, err := c.client.entries(ctx, []want{w}, 1)
		if ends(err) || tooFast(err) {
			return // the holes stay, and so do their alarms
		}
		c.s.HolePlace = key + "\x00" // after this one
		for id, e := range got {
			if !validID(id) || h.ID != "" && !sameEntry(id, h.ID) || h.ID == "" && e.LogIndex != h.Index {
				continue
			}
			if _, err := c.take(ctx, id, e, h.ID == ""); err == nil {
				delete(c.s.Holes, key)
			}
		}
	}
}

// holes: each is an alarm until the log serves it or the owner acknowledges it.
func (c *channelRun) holes() {
	for key, h := range c.s.Holes {
		what := "entry " + h.ID
		if h.ID == "" {
			what = fmt.Sprintf("entry at index %d", h.Index)
		}
		c.find(h.Class, sevAlarm, scopeHoles, key, "https://%s gives no usable answer for the %s, and does for others (%s). It was passed over: nobody knows what is in it", c.ch.Host, what, h.Why)
		c.out[len(c.out)-1].ID = key
	}
	c.done[scopeHoles] = true
	if n := len(c.s.Holes); n > 0 {
		c.warn("%d entries were passed over, since the log does not serve them", n)
	}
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
			body, _ := base64.StdEncoding.DecodeString(g.entry.Body)
			f, _ := readBody(body, c.keys)
			// A key that is no longer watched is not looked for in it.
			watched := slices.ContainsFunc(c.keys, func(k manifestKey) bool { return k.ID == w.KeyID })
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
				more = ". The index is all that watches this log: a full scan has to be added now (VAULT-RELEASES §7.1, choice 5)"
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

// acknowledged checks the acknowledged list against the entries, and gives
// which findings it covers. One that could not be checked covers nothing yet.
func (c *channelRun) acknowledged() map[string]bool {
	covers := map[string]bool{}
	for _, a := range c.rec.Acks {
		ok := false
		switch it := c.s.Items[a.UUID]; {
		case a.Finding == classUnserved:
			h := c.s.Holes[a.key()]
			ok = h != nil && h.Class == classUnserved
			if h == nil && len(c.keys) > 0 {
				c.warn("%s names the unserved %s, which the log serves now, or never failed to", c.ch.Acknowledged, a.key())
				continue
			}
		case a.Finding == classMissing:
			ok = slices.ContainsFunc(c.rec.Rows, func(w row) bool {
				return w.EntryID == a.UUID && w.LogIndex == a.LogIndex && w.ManifestSHA256 == a.PayloadSHA256
			})
		case it != nil:
			ok = it.LogIndex == a.LogIndex && it.Payload == a.PayloadSHA256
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
