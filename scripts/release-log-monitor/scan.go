package main

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/vettid/votes/rekor"
)

// scan reads the entries of each shard that are not read yet, the active
// shard first, so that what is logged now reaches the owner while the
// backlog of older shards is still being read.
func (c *channelRun) scan(ctx context.Context) {
	l := c.m.limits()
	requests, limit := l.ScanRequests, l.ScanTime
	if c.m.ScanRequests > 0 {
		requests = c.m.ScanRequests
	}
	if c.m.ScanTime > 0 {
		limit = c.m.ScanTime
	}
	client := c.m.client(c.ch.Host, requests)
	c.view.prover = client
	sctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	from, ok := c.starts(sctx)
	if !ok {
		return
	}
	if !c.pinOK {
		c.unchecked("the scan: the log's checkpoint is not proven to extend the recorded one, so nothing is read past it")
		return
	}

	// Every shard's place, before any is read.
	for _, sh := range c.view.shards {
		tree := sh.cp.TreeID
		lowest, ids := sh.cp.Size, []string{}
		for id, trees := range from {
			if i, ok := trees[tree]; ok {
				ids = append(ids, id)
				lowest = min(lowest, i)
			}
		}
		if len(ids) == 0 {
			delete(c.s.Scan, tree)
			continue
		}
		if c.hold[tree] {
			continue // nothing of a start that is not proven goes into the state
		}
		slices.Sort(ids)
		p := c.s.Scan[tree]
		if p != nil && p.To > sh.cp.Size {
			c.find(classInconsistent, sevAlarm, "place", tree, "the scan of tree %s stood at %d, and the tree has %d entries: it is read again from its start", tree, p.To, sh.cp.Size)
			p = nil
			delete(c.began, tree)
		}
		// A key that the entries read so far were not searched for, or a start
		// before theirs: they are read again.
		if p == nil || lowest < p.From || slices.ContainsFunc(ids, func(id string) bool { return !slices.Contains(p.Keys, id) }) {
			p = &scanned{From: lowest, To: lowest}
			c.s.again(tree)
			c.s.Scan[tree] = p
		}
		// Only those that the entries from here on are searched for: one that
		// leaves and comes back is a new key.
		p.Keys = ids
	}
	c.done["place"] = true

	trouble, held := false, false
	for i := len(c.view.shards) - 1; i >= 0 && !trouble; i-- {
		sh := c.view.shards[i]
		p := c.s.Scan[sh.cp.TreeID]
		n, start := c.unread(&sh, c.keys)
		if sh.closed {
			if more, _ := c.unaccepted(&sh); more > 0 {
				why := ""
				for _, k := range c.keys {
					if a := c.s.Unread[sh.cp.TreeID]; (a == nil || !slices.Contains(a.Keys, k.ID)) && c.rec.Start.saysEnded(k.ID, sh.cp.TreeID) {
						why += fmt.Sprintf(". The start of key %s says that the tree had ended before that key was made, which can't be proven without the log key", k.ID)
					}
				}
				c.unchecked("the scan of tree %s: its log key left the roots, and %d of its entries were never read%s", sh.cp.TreeID, n, why)
			} else if n > 0 {
				c.warn("%d entries of tree %s were never read: its log key left the roots, and you accepted that", n, sh.cp.TreeID)
			}
			continue
		}
		if c.hold[sh.cp.TreeID] {
			held = true
			c.unchecked("the scan of tree %s waits: the evidence of where it starts is not proven to be this log's. %d entries are unread, counted from %s", sh.cp.TreeID, n, start)
			continue
		}
		for p != nil && p.To < sh.cp.Size {
			n := min(uint64(rekor.MaxBatch), sh.cp.Size-p.To)
			read, err := c.batch(sctx, client, sh, p, n)
			p.To += read
			c.r.Scanned += read
			if err == nil {
				continue
			}
			trouble = true
			if ends(err) && c.r.Scanned > 0 {
				c.done[scopeScan] = true // what is left is the next run's
				break
			}
			c.trouble(scopeScan, fmt.Sprintf("the scan, at index %d of tree %s", p.To, sh.cp.TreeID), err)
			break
		}
	}
	c.behind()
	if c.r.Scanned > 0 || c.r.Behind == 0 {
		c.checked("the scan: %d entries read", c.r.Scanned)
	}
	c.done[scopeScan] = (c.done[scopeScan] || !trouble) && !held
	if c.r.Behind > 0 {
		c.unchecked("the scan: %d entries are still to be read; an entry among them reaches the owner only then", c.r.Behind)
	}
	if ctx.Err() == nil {
		if c.r.Behind > scanLag {
			c.s.LagRuns++
		} else {
			c.s.LagRuns = 0
		}
	}
	if c.s.LagRuns >= lagRuns {
		c.find(classScanLag, sevAlarm, "lag", "", "%s: the scan ended %d entries behind the log, more than %d, for %d runs in a row: this log's alarms are late by as much", c.ch.Host, c.r.Behind, scanLag, c.s.LagRuns)
	} else if c.s.LagRuns == 0 && ctx.Err() == nil {
		c.done["lag"] = true
	}
	c.r.Disorder = map[string]string{}
	for tree, p := range c.s.Scan {
		if p.To > p.From {
			c.r.Disorder[tree] = fmt.Sprintf("at most %d seconds, in %d entries", p.Late, p.To-p.From)
		}
	}
}

func (c *channelRun) behind() {
	c.r.Behind = 0
	for _, sh := range c.view.shards {
		if n, _ := c.unread(&sh, c.keys); !sh.closed {
			c.r.Behind += n
		}
	}
}

// batch reads the next n entries of a shard, and returns how many of them, in
// order, were dealt with: verified and looked at, or recorded as one that the
// log does not serve.
func (c *channelRun) batch(ctx context.Context, l *logClient, sh shard, p *scanned, n uint64) (uint64, error) {
	wants := make([]want, n)
	for i := range wants {
		wants[i].index = int64(sh.offset + p.To + uint64(i))
	}
	got, err := c.ask(ctx, l, wants)
	if err == nil && !slices.ContainsFunc(got, func(g given) bool { return g.state != absent }) {
		return 0, fmt.Errorf("%w: the log returns none of its entries from %d to %d", rekor.ErrUnverified, wants[0].index, wants[n-1].index)
	}
	hole := func(i int, class, why string) {
		at := p.To + uint64(i)
		c.addHole(indexKey(sh.cp.TreeID, at), &hole{Class: class, Index: at, Tree: sh.cp.TreeID, By: byScan, Why: why})
	}
	for i, g := range got {
		switch g.state {
		case notAsked:
			return uint64(i), err
		case absent:
			hole(i, classUnserved, "left out of the answer")
		case refused:
			hole(i, classUnserved, g.err.Error())
		case served:
			v, err := c.take(ctx, g.id, g.entry, true)
			if errors.Is(err, rekor.ErrUnverified) {
				hole(i, classUnverified, err.Error())
				break
			}
			if errors.Is(err, errBody) {
				hole(i, classUnserved, err.Error())
				err = nil
			}
			if err != nil {
				return uint64(i), err
			}
			if v.Integrated.After(p.Newest) {
				p.Newest = v.Integrated
			}
			p.Late = max(p.Late, int64(p.Newest.Sub(v.Integrated)/time.Second))
		}
	}
	return n, err
}

// starts gives, by key and tree ID, the index each shard is read from. A key
// without a start is an alarm: its entries would go unseen.
func (c *channelRun) starts(ctx context.Context) (map[string]map[string]uint64, bool) {
	from := map[string]map[string]uint64{}
	missing := false
	c.hold = map[string]bool{}
	for _, k := range c.keys {
		var ks *keyStart
		if c.rec.Start != nil {
			ks = c.rec.Start.of(k.ID)
		}
		if ks == nil {
			missing = true
			c.find(classNoStart, sevAlarm, "starts", k.ID, "%s has no start for key %s: the log is not scanned for it (find-start makes one)", c.ch.Start, k.ID)
			c.unchecked("the scan for key %s: it has no start", k.ID)
			continue
		}
		from[k.ID] = map[string]uint64{}
		c.evidence(ctx, k.ID, ks)
		listed := map[string]shardStart{}
		for _, s := range ks.Shards {
			listed[s.TreeID] = s
			sh := c.view.shard(s.TreeID)
			if sh == nil || sh.offset != s.Offset {
				c.find(classShard, sevAlarm, "starts", s.TreeID, "%s no longer lists tree %s at offset %d, which the scan's start names", c.ch.Host, s.TreeID, s.Offset)
				missing = true
			}
		}
		for _, sh := range c.view.shards {
			s, ok := listed[sh.cp.TreeID]
			switch {
			case !ok: // begun since the start was found: it is read whole
				from[k.ID][sh.cp.TreeID] = 0
			case !s.Ended:
				from[k.ID][sh.cp.TreeID] = s.Start
			case sh.active || sh.cp.Size != s.Start:
				missing = true
				c.find(classNoStart, sevAlarm, "starts", k.ID+" "+sh.cp.TreeID, "%s says that tree %s ended at %d entries, before key %s was made; the log says otherwise, so the tree is read from there", c.ch.Start, sh.cp.TreeID, s.Start, k.ID)
				from[k.ID][sh.cp.TreeID] = s.Start
			}
		}
	}
	c.done["starts"] = !missing
	return from, len(from) > 0
}

// unaccepted is unread, but 0 if the owner accepted that: those entries, for
// each of the keys.
func (c *channelRun) unaccepted(sh *shard) (uint64, string) {
	if a := c.s.Unread[sh.cp.TreeID]; a != nil {
		var known, others []manifestKey
		for _, k := range c.keys {
			if slices.Contains(a.Keys, k.ID) {
				known = append(known, k)
			} else {
				others = append(others, k)
			}
		}
		n, _ := c.unread(sh, known)
		m, _ := c.unread(sh, others)
		if n <= a.Count && m == 0 {
			return 0, ""
		}
	}
	return c.unread(sh, c.keys)
}

// unread is how many entries of a tree the scan has not come to for these
// keys, and from where that is counted. A start that is not proven counts for nothing: then it
// is the place that a proven one led to, or the tree's beginning.
func (c *channelRun) unread(sh *shard, keys []manifestKey) (uint64, string) {
	if !c.ch.Scan {
		return 0, ""
	}
	tree, lowest, from := sh.cp.TreeID, sh.cp.Size, ""
	p := c.s.Scan[tree]
	again := p == nil
	for _, k := range keys {
		var ks *keyStart
		if c.rec.Start != nil {
			ks = c.rec.Start.of(k.ID)
		}
		if ks == nil {
			continue
		}
		read := p != nil && slices.Contains(p.Keys, k.ID)
		start, where := uint64(0), "the tree's beginning"
		if i := slices.IndexFunc(ks.Shards, func(s shardStart) bool { return s.TreeID == tree }); i >= 0 {
			switch s := ks.Shards[i]; {
			case (s.unproven != "" || c.hold[tree]) && read:
				start = p.From
			case s.unproven != "" || c.hold[tree]:
				where += ", since no start is proven"
			case s.Ended:
				continue
			default:
				start, where = s.Start, "the scan's start"
			}
		}
		if from == "" || start < lowest {
			lowest, from = start, where
		}
		again = again || lowest < p.From || !read
	}
	switch {
	case from == "":
		return 0, ""
	case again:
		return sh.cp.Size - lowest, from
	}
	return sh.cp.Size - min(p.To, sh.cp.Size), "the place that the scan had come to"
}

// evidence proves the checkpoints that a key's start rests on consistent with
// the log's of now: the file itself was verified when it was read. A tree
// without that proof is not read any further in this run: its place would
// move past entries on the word of a start that may be another log's.
func (c *channelRun) evidence(ctx context.Context, keyID string, ks *keyStart) {
	ok := true
	for _, s := range ks.Shards {
		sh := c.view.shard(s.TreeID)
		if sh != nil && s.unproven != "" {
			c.hold[s.TreeID] = true
		}
		if sh == nil || sh.closed {
			continue
		}
		if s.unproven != "" {
			ok, c.r.silent = false, true
			c.find(classNoStart, sevAlarm, "evidence "+keyID, keyID+" "+s.TreeID, "%s: the evidence of key %s's start in tree %s is under the log key %s, which the roots don't list, so it can't be verified: the tree is not read any further. The key has to come back, or find-start has to make a new start (with -accept-log-key, if the log still lists an ended tree under a dropped key)", c.ch.Start, keyID, s.TreeID, s.unproven)
			continue
		}
		for _, cp := range s.cps {
			err := c.view.link(ctx, cp, sh.cp)
			if err == nil {
				continue
			}
			ok, c.hold[s.TreeID], c.r.silent = false, true, true
			c.trouble("evidence "+keyID, fmt.Sprintf("the evidence of key %s's start in tree %s", keyID, s.TreeID), err)
			if errors.Is(err, rekor.ErrInconsistent) {
				c.pinOK = false
			}
			break
		}
	}
	c.done["evidence "+keyID] = ok
}
