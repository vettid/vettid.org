package main

import (
	"bytes"
	"context"
	"encoding/hex"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/sigstore/rekor/pkg/util"

	"github.com/vettid/votes/rekor"
)

// startFile is where a channel's scan starts, per key and shard, with the
// evidence (VAULT-RELEASES §7.1 "Where a scan starts"). It is made by
// `find-start`, and changes only by a pull request that the owner approves.
type startFile struct {
	Comment string     `json:"comment"`
	Keys    []keyStart `json:"keys"`
}

type keyStart struct {
	KeyID string `json:"key_id"`
	// Created is the key's creation, and Source who or what says so.
	Created time.Time `json:"created"`
	Source  string    `json:"source"`
	// T is Created minus 24 hours.
	T      time.Time    `json:"t"`
	Shards []shardStart `json:"shards"`
}

type shardStart struct {
	TreeID string `json:"tree_id"`
	// Offset is the number of entries in the shards before it.
	Offset uint64 `json:"offset"`
	// Checkpoint is the shard's signed checkpoint at the search.
	Checkpoint string `json:"checkpoint"`
	// Ended: its last entry is older than T, and it is not scanned.
	Ended bool `json:"ended,omitempty"`
	// Start is the index within the shard of the first entry at or after T.
	Start uint64 `json:"start"`
	// Probes are the entries the search asked for, by index: among them the
	// last one before T and the first one after it, if the shard has them.
	Probes []probe `json:"probes"`

	// cps are the checkpoints that the evidence rests on, verified: the
	// recorded one, and those of the proofs on both sides of the start.
	cps []*rekor.Checkpoint
	// unproven is the log key (its ID, or the hint in the checkpoint) that the
	// evidence is under, if the roots do not have it: then nothing here was
	// verified, and nothing may rest on it.
	unproven string
}

type probe struct {
	Index uint64       `json:"index"`
	ID    string       `json:"id"`
	Entry *rekor.Entry `json:"entry"`
}

func (s *startFile) of(keyID string) *keyStart {
	for i := range s.Keys {
		if s.Keys[i].KeyID == keyID {
			return &s.Keys[i]
		}
	}
	return nil
}

// saysEnded: a key's start says that a tree had ended before it, with evidence
// that can't be proven.
func (f *startFile) saysEnded(key, tree string) bool {
	if f == nil || f.of(key) == nil {
		return false
	}
	return slices.ContainsFunc(f.of(key).Shards, func(s shardStart) bool { return s.TreeID == tree && s.Ended && s.unproven != "" })
}

// check verifies the file's own evidence: T, and that the entries on both
// sides of each start are the log's and lie on both sides of T.
func (s *startFile) check(ch channel, logs rekor.Logs) error {
	for _, k := range s.Keys {
		if s.of(k.KeyID).T != k.T {
			return fmt.Errorf("key %s is there twice", k.KeyID)
		}
		if k.Created.IsZero() || k.T.After(k.Created.Add(-startMargin)) {
			return fmt.Errorf("key %s: T is not 24 hours before the key's creation", k.KeyID)
		}
		for i := range k.Shards {
			sh := &k.Shards[i]
			if err := sh.check(ch, logs, k.T); err != nil {
				return fmt.Errorf("key %s, tree %s: %w", k.KeyID, sh.TreeID, err)
			}
		}
	}
	return nil
}

func (sh *shardStart) check(ch channel, logs rekor.Logs, t time.Time) error {
	sh.cps, sh.unproven = nil, ""
	// A log key that left the roots takes the evidence under it along. That
	// is no malformed file: the record is still read, so that the owner's step
	// (-accept-log-key) can be taken, and the scan does not use the start.
	for _, p := range sh.Probes {
		if p.Entry != nil && p.Entry.LogID != "" && logs[p.Entry.LogID] == nil {
			sh.unproven = cut(p.Entry.LogID)
			return nil
		}
	}
	if hint := strangeHint(sh.Checkpoint, logs); hint != "" {
		sh.unproven = hint + "..."
		return nil
	}
	if sh.Start == 0 && len(sh.Probes) == 0 && !sh.Ended {
		return nil // read from its beginning, which needs no evidence (findStart)
	}
	times := map[uint64]time.Time{}
	var last time.Time
	var size uint64
	for _, p := range sh.Probes {
		if p.Entry == nil {
			return errors.New("a probe without its entry")
		}
		v, err := rekor.VerifyEntry(context.Background(), p.ID, p.Entry, ch.Host, logs, nil, rekor.Place{TreeID: sh.TreeID, Offset: int64(sh.Offset), Inactive: true}, time.Unix(p.Entry.IntegratedTime, 0))
		if !logHolds(err) {
			return fmt.Errorf("index %d: %w", p.Index, err)
		}
		if uint64(v.ShardIndex) != p.Index {
			return fmt.Errorf("the probe of index %d is entry %d", p.Index, v.ShardIndex)
		}
		times[p.Index], last = v.Integrated, v.Integrated
		if p.Index == sh.Start || p.Index+1 == sh.Start {
			sh.cps = append(sh.cps, v.Proof)
		}
	}
	at := last
	if at.IsZero() {
		at = time.Now()
	}
	cp, err := rekor.VerifyCheckpoint(sh.Checkpoint, ch.Host, logs, at)
	if err != nil {
		return err
	}
	sh.cps = append(sh.cps, cp)
	if size = cp.Size; cp.TreeID != sh.TreeID || sh.Start > size || sh.Ended && sh.Start != size {
		return errors.New("the start does not fit the checkpoint")
	}
	if sh.Start > 0 {
		if b, ok := times[sh.Start-1]; !ok || !b.Before(t) {
			return fmt.Errorf("nothing shows that index %d is before T", sh.Start-1)
		}
	}
	if sh.Start < size {
		if a, ok := times[sh.Start]; !ok || a.Before(t) {
			return fmt.Errorf("nothing shows that index %d is at or after T", sh.Start)
		}
	}
	return nil
}

// strangeHint is the key hint of a checkpoint's signature if every one is of
// a key that the logs do not have.
func strangeHint(note string, logs rekor.Logs) string {
	var sc util.SignedCheckpoint
	if sc.UnmarshalText([]byte(note)) != nil {
		return ""
	}
	hint := ""
	for _, s := range sc.Signatures {
		hint = fmt.Sprintf("%08x", s.Hash)
		for id := range logs {
			if strings.HasPrefix(id, hint) {
				return ""
			}
		}
	}
	return hint
}

// isUnder: a tree's checkpoint is signed by one of these log keys, which the
// logs do not have.
func isUnder(s rekor.Shard, keys []string, logs rekor.Logs) bool {
	hint := strangeHint(s.SignedTreeHead, logs)
	return hint != "" && slices.ContainsFunc(keys, func(k string) bool { return strings.HasPrefix(k, hint) })
}

// final names a tree's checkpoint as savedShard does.
func final(s rekor.Shard) string {
	return fmt.Sprintf("%d:%s", s.TreeSize, strings.ToLower(s.RootHash))
}

// logHolds: the entry passed the log's checks, whatever its body is.
func logHolds(err error) bool {
	return err == nil || errors.Is(err, rekor.ErrWrongKind) || errors.Is(err, rekor.ErrNotAnchor) || errors.Is(err, rekor.ErrUnparsed)
}

// shard is one tree of a log as the run sees it: its verified checkpoint and
// the sizes, from verified checkpoints, of those before it.
type shard struct {
	cp     *rekor.Checkpoint
	note   string
	offset uint64
	active bool
	// closed: its log key left the roots, and the owner accepted that. Its
	// size and root are those recorded before; nothing in it can be verified.
	closed bool
}

// logView is a log's shards in one run, oldest first, the active one last.
type logView struct {
	ch     channel
	logs   rekor.Logs
	now    func() time.Time // an entry may be newer than the run's start
	shards []shard
	prover rekor.Prover
	linked map[string]error // by tree ID, size and root
}

// logReader is what reads a log: a run's logClient, or votes' client.
type logReader interface {
	LogInfo(ctx context.Context) (*rekor.LogInfo, error)
	rekor.Prover
}

// readLog asks for the log's checkpoints and verifies each.
// gone says whether an ended tree that does not verify is to be taken as it is
// listed, since the owner let its log key go.
func readLog(ctx context.Context, c logReader, ch channel, logs rekor.Logs, gone func(rekor.Shard) bool, now func() time.Time) (*logView, error) {
	li, err := c.LogInfo(ctx)
	if err != nil {
		return nil, err
	}
	v := &logView{ch: ch, logs: logs, now: now, prover: c, linked: map[string]error{}}
	offset := uint64(0)
	for i, s := range append(append([]rekor.Shard(nil), li.InactiveShards...), li.Shard) {
		active := i == len(li.InactiveShards)
		cp, err := rekor.VerifyCheckpoint(s.SignedTreeHead, ch.Host, logs, now())
		if err != nil && !active {
			// An old shard's key may have ended with it.
			for _, l := range logs {
				if cp == nil && !l.ValidityPeriodEnd.IsZero() {
					cp, err = rekor.VerifyCheckpoint(s.SignedTreeHead, ch.Host, logs, l.ValidityPeriodEnd)
				}
			}
		}
		closed := false
		if err != nil && !active {
			if root, bad := hex.DecodeString(s.RootHash); bad == nil && len(root) == 32 && s.TreeSize > 0 && gone != nil && gone(s) {
				cp, err, closed = &rekor.Checkpoint{Origin: ch.Host + " - " + s.TreeID, TreeID: s.TreeID, Size: uint64(s.TreeSize), Root: root}, nil, true
			}
		}
		if err != nil {
			return nil, err
		}
		if cp.TreeID != s.TreeID {
			return nil, fmt.Errorf("%w: the checkpoint of tree %s is tree %s's", rekor.ErrInconsistent, s.TreeID, cp.TreeID)
		}
		if v.shard(cp.TreeID) != nil {
			return nil, fmt.Errorf("%w: tree %s is there twice", rekor.ErrInconsistent, cp.TreeID)
		}
		v.shards = append(v.shards, shard{cp: cp, note: s.SignedTreeHead, offset: offset, active: active, closed: closed})
		offset += cp.Size
	}
	return v, nil
}

func (v *logView) shard(tree string) *shard {
	for i := range v.shards {
		if v.shards[i].cp.TreeID == tree {
			return &v.shards[i]
		}
	}
	return nil
}

func (v *logView) current() *rekor.Checkpoint { return v.shards[len(v.shards)-1].cp }

// verify checks an entry the log gave: its own evidence, and that the tree
// its proof is for is the run's, or proven consistent with it.
func (v *logView) verify(ctx context.Context, id string, e *rekor.Entry) (*rekor.Verified, error) {
	if len(id) != 80 {
		return nil, fmt.Errorf("%w: the ID %.100q is not 80 hex digits", rekor.ErrUnverified, id)
	}
	n, err := strconv.ParseUint(id[:16], 16, 64)
	if err != nil {
		return nil, fmt.Errorf("%w: the ID %.100q is not hex", rekor.ErrUnverified, id)
	}
	sh := v.shard(strconv.FormatUint(n, 10))
	if sh == nil {
		return nil, fmt.Errorf("%w: entry %s is of a tree that the log does not list", rekor.ErrUnverified, id)
	}
	pl := rekor.Place{TreeID: sh.cp.TreeID, Offset: int64(sh.offset), Inactive: !sh.active}
	if sh.active {
		pl.CheckpointAt = v.now()
	}
	got, err := rekor.VerifyEntry(ctx, id, e, v.ch.Host, v.logs, nil, pl, v.now())
	if !logHolds(err) {
		return nil, err
	}
	if err := v.link(ctx, got.Proof, sh.cp); err != nil {
		return nil, err
	}
	return got, nil
}

// link proves two checkpoints of one tree consistent, asking for each size
// once a run.
func (v *logView) link(ctx context.Context, a, b *rekor.Checkpoint) error {
	if a.Size == b.Size && bytes.Equal(a.Root, b.Root) {
		return nil
	}
	key := fmt.Sprintf("%s %d %x", a.TreeID, a.Size, a.Root)
	if err, ok := v.linked[key]; ok {
		return err
	}
	from, to := a, b
	if a.Size > b.Size {
		from, to = b, a
	}
	var hashes []string
	var err error
	if from.Size > 0 && from.Size < to.Size {
		if hashes, err = v.prover.ConsistencyProof(ctx, int64(from.Size), int64(to.Size), a.TreeID); err != nil {
			return err // not remembered: no answer is no result
		}
	}
	if from.Size > 0 {
		err = rekor.VerifyConsistency(from, to, hashes)
	}
	v.linked[key] = err
	return err
}

// findStart finds where the scan for a key starts in every shard, by binary
// search over verified entries. Times are in index order only roughly, so an
// entry at or after T can stand some minutes' worth of entries before the
// index found. That none from after the key's creation can is an assumption:
// T is 24 hours before it, and the disorder has to stay below that. Of an ended
// tree under one of the dropped log keys nothing can be verified: its start is
// its beginning, which claims nothing.
func findStart(ctx context.Context, c *rekor.Client, ch channel, logs rekor.Logs, dropped []string, keyID string, created time.Time, source string, now func() time.Time) (*keyStart, error) {
	if created.After(now()) {
		return nil, fmt.Errorf("the key's creation, %s, is in the future", created.UTC().Format(time.RFC3339))
	}
	v, err := readLog(ctx, c, ch, logs, func(s rekor.Shard) bool { return isUnder(s, dropped, logs) }, now)
	if err != nil {
		return nil, err
	}
	k := &keyStart{KeyID: keyID, Created: created.UTC(), Source: source, T: created.UTC().Add(-startMargin)}
	for _, sh := range v.shards {
		s := shardStart{TreeID: sh.cp.TreeID, Offset: sh.offset, Checkpoint: sh.note, Probes: []probe{}}
		if sh.closed {
			k.Shards = append(k.Shards, s)
			continue
		}
		seen := map[uint64]probe{}
		before := func(i uint64) (bool, error) { // is entry i older than T?
			global := int64(sh.offset + i)
			got, err := c.EntriesAt(ctx, []int64{global})
			if err != nil {
				return false, err
			}
			for id, e := range got {
				w, err := v.verify(ctx, id, e)
				if err != nil {
					return false, err
				}
				if w.LogIndex == global {
					seen[i] = probe{Index: i, ID: id, Entry: e}
					return w.Integrated.Before(k.T), nil
				}
			}
			return false, fmt.Errorf("the log does not return its entry %d", global)
		}
		size := sh.cp.Size
		if size > 0 {
			old, err := before(size - 1)
			if err != nil {
				return nil, err
			}
			if old {
				s.Start, s.Ended = size, !sh.active
			} else if old, err = before(0); err != nil {
				return nil, err
			} else if old {
				lo, hi := uint64(0), size-1 // lo is older than T, hi is not
				for hi-lo > 1 {
					mid := lo + (hi-lo)/2
					if old, err := before(mid); err != nil {
						return nil, err
					} else if old {
						lo = mid
					} else {
						hi = mid
					}
				}
				s.Start = hi
			}
		}
		for _, p := range seen {
			s.Probes = append(s.Probes, p)
		}
		sort.Slice(s.Probes, func(i, j int) bool { return s.Probes[i].Index < s.Probes[j].Index })
		k.Shards = append(k.Shards, s)
	}
	return k, nil
}
