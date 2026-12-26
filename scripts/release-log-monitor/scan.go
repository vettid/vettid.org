package main

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/vettid/votes/rekor"
)

// scan reads the entries of each shard that are not read yet, the active
// shard first, so that what is logged now reaches the owner while the
// backlog of older shards is still being read.
func (c *channelRun) scan(ctx context.Context) {
	from, ok := c.starts()
	if !ok {
		return
	}
	if !c.pinOK {
		c.unchecked("the scan: the log's checkpoint is not proven to extend the recorded one, so nothing is read past it")
		return
	}
	requests, limit := scanRequests, scanTime
	if c.m.ScanRequests > 0 {
		requests = c.m.ScanRequests
	}
	if c.m.ScanTime > 0 {
		limit = c.m.ScanTime
	}
	c.client = c.m.rekor(c.ch.Host, requests)
	c.view.prover = c.client
	sctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()

	// Every shard's place, before any is read.
	for _, sh := range c.view.shards {
		tree := sh.cp.TreeID
		want := map[string]uint64{}
		for id, trees := range from {
			if i, ok := trees[tree]; ok {
				want[id] = i
			}
		}
		if len(want) == 0 {
			delete(c.s.Scan, tree)
			continue
		}
		p := c.s.Scan[tree]
		again := p == nil
		lowest := sh.cp.Size
		var ids []string
		for id, i := range want {
			ids = append(ids, id)
			lowest = min(lowest, i)
			// A key that the entries read so far were not searched for, or a
			// start before theirs: they are read again.
			again = again || !slices.Contains(p.Keys, id) || i < p.From
		}
		slices.Sort(ids)
		if again {
			c.s.Scan[tree] = &scanned{From: lowest, To: lowest, Keys: ids}
		}
	}

	trouble := false
	for i := len(c.view.shards) - 1; i >= 0 && !trouble; i-- {
		sh := c.view.shards[i]
		p := c.s.Scan[sh.cp.TreeID]
		for p != nil && p.To < sh.cp.Size {
			n := min(uint64(rekor.MaxBatch), sh.cp.Size-p.To)
			read, err := c.batch(sctx, sh, p.To, n)
			p.To += read
			c.r.Scanned += read
			if err == nil {
				continue
			}
			trouble = true
			if (errors.Is(err, rekor.ErrCap) || isStopped(err)) && c.r.Scanned > 0 {
				break // what is left is the next run's
			}
			c.trouble(scopeScan, fmt.Sprintf("the scan, at index %d of tree %s", p.To, sh.cp.TreeID), err)
			break
		}
	}
	c.behind()
	if c.r.Scanned > 0 || c.r.Behind == 0 {
		c.checked("the scan: %d entries read", c.r.Scanned)
	}
	c.done[scopeScan] = !trouble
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
}

func (c *channelRun) behind() {
	c.r.Behind = 0
	for _, sh := range c.view.shards {
		if p := c.s.Scan[sh.cp.TreeID]; p != nil && p.To < sh.cp.Size {
			c.r.Behind += sh.cp.Size - p.To
		}
	}
}

// batch reads n entries of a shard from index at, and returns how many of
// them, in order and without a gap, were verified and looked at.
func (c *channelRun) batch(ctx context.Context, sh shard, at, n uint64) (uint64, error) {
	var indexes []int64
	for i := range n {
		indexes = append(indexes, int64(sh.offset+at+i))
	}
	got, err := c.client.EntriesAt(ctx, indexes)
	if err != nil {
		return 0, err
	}
	byIndex := map[int64]string{}
	for id, e := range got {
		byIndex[e.LogIndex] = id
	}
	for i, x := range indexes {
		id, ok := byIndex[x]
		if !ok {
			return uint64(i), fmt.Errorf("%w: the log does not return its entry %d", rekor.ErrUnverified, x)
		}
		if err := c.take(ctx, id, got[id], true); err != nil {
			return uint64(i), err
		}
	}
	return n, nil
}

// starts gives, by key and tree ID, the index each shard is read from. A key
// without a start is an alarm: its entries would go unseen.
func (c *channelRun) starts() (map[string]map[string]uint64, bool) {
	from := map[string]map[string]uint64{}
	missing := false
	for _, k := range c.rec.Keys {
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
			// A shard begun since the start was found is read whole.
			if s, ok := listed[sh.cp.TreeID]; !ok {
				from[k.ID][sh.cp.TreeID] = 0
			} else if !s.Ended {
				from[k.ID][sh.cp.TreeID] = s.Start
			}
		}
	}
	c.done["starts"] = !missing
	return from, len(from) > 0
}
