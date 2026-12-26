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
		slices.Sort(ids)
		p := c.s.Scan[tree]
		if p != nil && p.To > sh.cp.Size {
			c.find(classInconsistent, sevAlarm, "place", tree, "the scan of tree %s stood at %d, and the tree has %d entries: it is read again from its start", tree, p.To, sh.cp.Size)
			p = nil
		}
		// A key that the entries read so far were not searched for, or a start
		// before theirs: they are read again.
		if p == nil || lowest < p.From || slices.ContainsFunc(ids, func(id string) bool { return !slices.Contains(p.Keys, id) }) {
			p = &scanned{From: lowest, To: lowest}
			c.s.Scan[tree] = p
		}
		// Only those that the entries from here on are searched for: one that
		// leaves and comes back is a new key.
		p.Keys = ids
	}
	c.done["place"] = true

	trouble := false
	for i := len(c.view.shards) - 1; i >= 0 && !trouble; i-- {
		sh := c.view.shards[i]
		p := c.s.Scan[sh.cp.TreeID]
		if p != nil && sh.closed && p.To < sh.cp.Size {
			c.unchecked("the scan of tree %s: its log key left the roots", sh.cp.TreeID)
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
	c.done[scopeScan] = c.done[scopeScan] || !trouble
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
		if p := c.s.Scan[sh.cp.TreeID]; p != nil && p.To < sh.cp.Size {
			c.r.Behind += sh.cp.Size - p.To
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
	hole := func(i int, class, why string) bool {
		return c.addHole(indexKey(wants[i].index), &hole{Class: class, Index: wants[i].index, Tree: sh.cp.TreeID, Why: why})
	}
	for i, g := range got {
		ok := true
		switch g.state {
		case notAsked:
			return uint64(i), err
		case absent:
			ok = hole(i, classUnserved, "left out of the answer")
		case refused:
			ok = hole(i, classUnserved, g.err.Error())
		case served:
			v, err := c.take(ctx, g.id, g.entry, true)
			if errors.Is(err, rekor.ErrUnverified) {
				ok = hole(i, classUnverified, err.Error())
				break
			}
			if err != nil {
				return uint64(i), err
			}
			if v.Integrated.After(p.Newest) {
				p.Newest = v.Integrated
			}
			p.Late = max(p.Late, int64(p.Newest.Sub(v.Integrated)/time.Second))
		}
		if !ok {
			return uint64(i), fmt.Errorf("%w: over %d entries that the log does not serve", rekor.ErrBadAnswer, c.m.limits().MaxHoles)
		}
	}
	return n, err
}

// starts gives, by key and tree ID, the index each shard is read from. A key
// without a start is an alarm: its entries would go unseen.
func (c *channelRun) starts(ctx context.Context) (map[string]map[string]uint64, bool) {
	from := map[string]map[string]uint64{}
	missing := false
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

// evidence proves the checkpoints that a key's start rests on consistent with
// the log's of now: the file itself was verified when it was read.
func (c *channelRun) evidence(ctx context.Context, keyID string, ks *keyStart) {
	ok := true
	for _, s := range ks.Shards {
		sh := c.view.shard(s.TreeID)
		if sh == nil || sh.closed {
			continue
		}
		for _, cp := range s.cps {
			err := c.view.link(ctx, cp, sh.cp)
			if err == nil {
				continue
			}
			ok = false
			c.trouble("evidence "+keyID, fmt.Sprintf("the evidence of key %s's start in tree %s", keyID, s.TreeID), err)
			if errors.Is(err, rekor.ErrInconsistent) {
				c.pinOK = false
			}
			break
		}
	}
	c.done["evidence "+keyID] = ok
}
