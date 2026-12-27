package main

import (
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/vettid/votes/rekor"
)

// ---- ranges of unserved entries ------------------------------------------------------------

// A range counts only if the scan had passed all of it before the run, so it
// holds nothing that is logged later.
func TestRangeAhead(t *testing.T) {
	w := newWorld(t, "staging")
	bad := int64(len(w.log.active().entries))
	w.log.fill(3, w.clock)
	w.log.refuse[bad] = true
	ahead := w.span(bad, bad)
	ahead.Last += 500
	w.rec.Acks = []acknowledgment{ahead}
	r := w.run()
	w.open(r, classUnserved, classAck)
	if len(w.state().Acked) != 0 || !strings.Contains(strings.Join(r.Open, ""), fmt.Sprintf("tree 1001 from %d to %d, and the scan had not passed all of them", bad, bad+500)) {
		t.Errorf("%q", r.Open)
	}
	// Also one that ends with the first entry that was not read then.
	to := int64(w.state().Scan["1001"].To)
	w.rec.Acks = []acknowledgment{w.span(bad, to)}
	w.open(w.run(), classUnserved, classAck)
	w.rec.Acks = []acknowledgment{w.span(bad, to-1)}
	r = w.run()
	w.open(r)
	if len(w.state().Holes) != 0 || strings.Count(all(w.mail.got), "in tree 1001 stand for 1 entries") != 1 {
		t.Errorf("%s", all(w.mail.got))
	}
	// What comes later has its own alarm; the notice comes once.
	next := int64(len(w.log.active().entries))
	w.log.refuse[next] = true
	w.open(w.run(), classUnserved)
	if strings.Count(all(w.mail.got), "stand for") != 1 {
		t.Error("told again")
	}
	// Read again for another key, the same ones are the same, and one that
	// was served then is told of.
	k := newKey(t)
	w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: mustKey(k).ID})
	w.log.refuse[bad+1] = true
	// It stays in force while the scan has not come to it again.
	w.mon.ScanRequests = 1
	w.log.fill(20, w.clock)
	w.log.onRetrieve = func() { w.log.down["/api/v1/log/entries/retrieve"] = 503 }
	w.open(w.run(), classUnserved, classIncomplete)
	if to := int64(w.state().Scan["1001"].To); to >= bad {
		t.Fatalf("read to %d", to)
	}
	w.log.onRetrieve, w.log.down, w.mon.ScanRequests = nil, map[string]int{}, 0
	w.open(w.run(), classUnserved)
	if a := w.state().Acked["1001"]; a.Count != 2 || !strings.Contains(all(w.mail.got), "in tree 1001 stand for at least 2 entries") || strings.Count(all(w.mail.got), "1 of them are new: the log served them when it was read before") != 1 {
		t.Errorf("%+v", a)
	}
	// The list can't lose it unseen.
	w.rec.Acks = nil
	r = w.run()
	w.open(r, classUnserved, classAck)
	if !strings.Contains(strings.Join(r.Open, ""), "no longer names all of the unserved entries of tree 1001") {
		t.Errorf("%q", r.Open)
	}
}

// One that was refused never takes effect by itself, only by a fresh
// acknowledgment.
func TestRefusedStaysRefused(t *testing.T) {
	w := newWorld(t, "staging")
	next := int64(w.state().Scan["1001"].To)
	ahead := acknowledgment{Tree: "1001", First: uint64(next), Last: uint64(next) + 4, Finding: classUnserved, AcknowledgedAt: "2027-03-01"}
	w.rec.Acks = []acknowledgment{ahead}
	w.open(w.run(), classAck)
	w.log.refuse[next+4] = true
	for range 3 {
		r := w.run()
		w.open(r, classAck, classUnserved)
		if !strings.Contains(strings.Join(r.Open, ""), "acknowledge it again with a later acknowledged_at") {
			t.Errorf("%q", r.Open)
		}
	}
	// Taken out, its alarm ends. An older list that is restored, or an earlier
	// date, is no fresh acknowledgment.
	w.rec.Acks = nil
	w.open(w.run(), classUnserved)
	for _, day := range []string{"2027-03-01", "2027-02-28", "2027-03-01"} {
		ahead.AcknowledgedAt = day
		w.rec.Acks = []acknowledgment{ahead}
		w.open(w.run(), classAck, classUnserved)
	}
	ahead.AcknowledgedAt = "2027-03-02"
	w.rec.Acks = []acknowledgment{ahead}
	w.open(w.run())
	if s := w.state(); s.Acked["1001"].Count != 1 {
		t.Errorf("%+v", s)
	}
	w.open(w.run())
}

// A count is a lower bound while the tree is being read again.
func TestCountDuringRescan(t *testing.T) {
	setup := func() (*world, func()) {
		w := newWorld(t, "staging")
		w.limit(func(l *limits) { l.MaxHoles = 0 })
		w.log.fill(60, w.clock)
		w.log.refuse[60] = true
		r := w.run()
		w.open(r, classUnserved)
		if !strings.Contains(r.Open[0], ": 1 more entries") {
			t.Errorf("%q", r.Open)
		}
		return w, func() {
			k := newKey(t)
			w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
			w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: mustKey(k).ID})
			w.log.refuse[2] = true
			w.mon.ScanRequests = 12
		}
	}
	w, again := setup()
	again()
	r := w.run()
	if to := w.state().Scan["1001"].To; to <= 2 || to >= 60 {
		t.Fatalf("read to %d", to)
	}
	w.open(r, classUnserved)
	if !strings.Contains(r.Open[0], "at least 1 more entries") || !strings.Contains(r.Open[0], "at least 1 that are only counted") {
		t.Errorf("%q", r.Open)
	}
	w.mon.ScanRequests = 0
	r = w.run()
	if !strings.Contains(r.Open[0], ": 2 more entries") {
		t.Errorf("%q", r.Open)
	}
	// What the log serves by then was read, and is not counted.
	again()
	w.log.refuse = map[int64]bool{}
	w.mon.ScanRequests = 0
	w.open(w.run())

	// So with an acknowledged range, for good.
	w, again = setup()
	w.rec.Acks = []acknowledgment{w.span(0, 60)}
	r = w.run()
	if !contains(r.Warnings, "without a usable answer: 0 entries that are asked for again, 0 that are only counted, 1 that you acknowledged") {
		t.Errorf("%q", r.Warnings)
	}
	again()
	r = w.run()
	if !contains(r.Warnings, "without a usable answer: 0 entries that are asked for again, 0 that are only counted, at least 1 that you acknowledged") {
		t.Errorf("%q", r.Warnings)
	}
}

func TestExact(t *testing.T) {
	for name, c := range map[string]struct {
		at    *scanned
		exact bool
	}{
		"no place":    {nil, false},
		"not all yet": {&scanned{From: 2, To: 60}, false},
		"all":         {&scanned{From: 2, To: 61}, true},
		"later start": {&scanned{From: 3, To: 61}, false},
	} {
		s := newState("staging")
		if c.at != nil {
			s.Scan["1"] = c.at
		}
		p := &passedOver{Tree: "1", Count: 5, Told: 5, Met: 3, Low: 2, High: 60}
		if s.exact(p, 0) != c.exact || (p.Count == 3) != c.exact || p.Told != p.Count {
			t.Errorf("%s: %+v", name, p)
		}
	}
}

// One that is acknowledged in the middle of a new reading is a lower bound too.
func TestAcknowledgedDuringRescan(t *testing.T) {
	c := &channelRun{m: &monitor{}, r: &report{}, ch: channels[1], s: newState("staging"), began: map[string]uint64{"1": 70},
		rec: &channelRecord{Acks: []acknowledgment{{Tree: "1", Last: 60, Finding: classUnserved}}}}
	c.s.Scan["1"] = &scanned{To: 10}
	c.s.PassedBy["x"] = &passedOver{Class: classUnserved, Tree: "1", Count: 1, Met: 1, Low: 2, High: 60}
	c.ranges()
	if a := c.s.Acked["1"]; a.Count != 1 || !a.Least {
		t.Errorf("%+v", a)
	}
}

// The counted ones, read again for another key, are not counted twice.
func TestCountedOnce(t *testing.T) {
	w := newWorld(t, "staging")
	w.limit(func(l *limits) { l.MaxHoles = 1 })
	from := int64(len(w.log.active().entries))
	w.log.fill(5, w.clock)
	for i := range int64(4) {
		w.log.refuse[from+i] = true
	}
	w.open(w.run(), classUnserved, classUnserved)
	k := newKey(t)
	w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: mustKey(k).ID})
	w.open(w.run(), classUnserved, classUnserved)
	for _, p := range w.state().PassedBy {
		if p.Count != 3 {
			t.Errorf("%d", p.Count)
		}
	}
}

// A production log is not scanned: no entry there is known by its place.
func TestRangeWithoutScan(t *testing.T) {
	w := newWorld(t, "prod")
	w.rec.Acks = []acknowledgment{w.span(0, 1)}
	w.open(w.run(), classAck)
}

// A forgotten tree moves the ones after it; a range means what it meant.
func TestRangeAfterForget(t *testing.T) {
	w := newWorld(t, "staging")
	w.log.addShard(1002)
	w.log.fill(6, w.clock)
	size := w.log.offset(1)
	bad := size + 2
	w.log.refuse[bad] = true
	w.mon.Admin.Pin.AcceptShard = "1002"
	w.run()
	w.mon.Admin = admin{}
	w.rec.Acks = []acknowledgment{w.span(bad, bad)}
	w.open(w.run())
	w.log.shards = w.log.shards[1:]
	w.log.refuse = map[int64]bool{2: true, 4: true}
	w.mon.Admin.ForgetShard = "1001"
	w.open(w.run())
	w.mon.Admin = admin{}
	// Read again whole: 2 is held, and 4 is not.
	k := newKey(t)
	w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: mustKey(k).ID})
	w.open(w.run(), classUnserved)
	if w.state().Holes[indexKey("1002", 4)] == nil {
		t.Errorf("%v", w.state().Holes)
	}
}

// What was met in a tree goes with it, or with a tree that is another one now.
func TestTreeGone(t *testing.T) {
	setup := func(refused int64) (*world, int64) {
		w := newWorld(t, "staging")
		w.limit(func(l *limits) { l.MaxHoles = 1 })
		bad := int64(len(w.log.active().entries))
		w.log.fill(6, w.clock)
		for i := range refused {
			w.log.refuse[bad+i] = true
		}
		return w, bad
	}
	w, _ := setup(3)
	w.open(w.run(), classUnserved, classUnserved)
	shard := w.log.shards[0]
	w.log.addShard(1002)
	w.log.fill(3, w.clock)
	w.mon.Admin.Pin.AcceptShard = "1002"
	w.run()
	w.mon.Admin = admin{}
	w.log.shards, w.log.refuse = w.log.shards[1:], map[int64]bool{}
	w.open(w.run(), classUnserved, classUnserved, classShard)
	w.mon.Admin.ForgetShard = fmt.Sprint(shard.tree)
	w.open(w.run())

	w, bad := setup(1)
	w.open(w.run(), classUnserved)
	w.rec.Acks = []acknowledgment{w.span(bad, bad)}
	w.open(w.run())
	p := w.state().loadedPin().State
	w.log.rewrite(60, w.clock)
	w.mon.Admin.Pin.ResetPin = itoa(p.TreeSize) + ":" + p.RootHash
	w.open(w.run(), classAck, classUnserved) // the range was of another tree's entry
	if len(w.state().Acked) != 0 {
		t.Errorf("%+v", w.state().Acked)
	}
}

// The jump of a count is told at once, the rest once a day.
func TestCountDoubles(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxHoles = 0; l.MaxPassed = 6 })
		w.mon.ScanRequests = 1000
		told := func(n int) int {
			for range n {
				w.log.refuse[w.unknown(pemOf(w.key))] = true
			}
			was := len(w.phone.got)
			w.run()
			return len(w.phone.got) - was
		}
		groups := 1
		if w.ch.Scan {
			groups = 2
		}
		for i, c := range []struct{ more, told int }{{2, groups}, {0, 0}, {1, 0}, {1, groups}, {1, 0}} {
			if n := told(c.more); n != c.told {
				t.Errorf("step %d: %d messages", i, n)
			}
		}
		// More names than can be told apart: the count is a lower bound.
		told(3)
		open := ""
		for _, o := range w.state().Open {
			open += o.Detail
		}
		if !strings.Contains(open, "at least 6 more entries") || !strings.Contains(open, "0 entries that are asked for again, at least ") {
			t.Errorf("%s", open)
		}
	})
}

// ---- a start that is not proven --------------------------------------------------------------

func TestUnprovenStartLeavesNothing(t *testing.T) {
	w := evidenced(t)
	start := *w.rec.Start
	size := func() uint64 { return uint64(len(w.log.active().entries)) }
	unproven := func(is bool) {
		s := start
		s.Keys = slices.Clone(start.Keys)
		s.Keys[0].Shards = slices.Clone(start.Keys[0].Shards)
		if is {
			s.Keys[0].Shards[0].cps, s.Keys[0].Shards[0].unproven = nil, "x"
		}
		w.rec.Start = &s
	}
	// Without a place yet: none is written, and all of the tree is unread.
	w.store.docs = map[string][]byte{}
	w.mon.Admin.Bootstrap = true
	w.open(w.run())
	docs := w.store.docs
	w.store.docs = map[string][]byte{}
	unproven(true)
	w.mon.Admin.Bootstrap = true
	r := w.run()
	w.open(r, classNoStart)
	if len(w.state().Scan) != 0 || r.Heartbeat || r.Behind != size() || !strings.Contains(strings.Join(r.Unchecked, ""), "counted from the tree's beginning, since no start is proven") {
		t.Errorf("%+v", r)
	}
	// With one that a proven start led to: it stays, and counts.
	w.store.docs, w.mon.Admin = docs, admin{}
	unproven(false)
	w.open(w.run())
	to := w.state().Scan["1001"].To
	if w.state().Scan["1001"].From == 0 {
		t.Fatal("the start is the beginning")
	}
	unproven(true)
	for range 2 {
		r = w.run()
		w.open(r, classNoStart)
		if w.state().Scan["1001"].To != to || r.Heartbeat || r.Behind != size()-to || !strings.Contains(strings.Join(r.Unchecked, ""), "counted from the place that the scan had come to") {
			t.Errorf("%+v", r)
		}
	}
	unproven(false)
	if r = w.run(); r.Behind != 0 || !r.Heartbeat {
		t.Errorf("%+v", r)
	}
}

// -accept-log-key with no place and a start under that key: the whole tree
// counts, also if the file says that it had ended before.
func TestUnreadWithoutPlace(t *testing.T) {
	for _, ended := range []bool{false, true} {
		w := newWorld(t, "staging")
		w.log.addShard(1002)
		w.log.oldKey, w.log.key = w.log.key, newKey(t)
		w.log.fill(3, w.clock)
		old, both := w.rec.Logs, w.log.logs()
		id := ""
		for k, l := range old {
			both[k], id = l, k
		}
		w.rec.Logs = both
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		size := uint64(len(w.log.shards[0].entries))
		s := w.state()
		delete(s.Scan, "1001")
		w.store.docs["staging"] = jsonOf(s)
		w.rec.Logs = w.log.logs()
		start := size - 1
		if ended {
			start = size
		}
		w.rec.Start.Keys[0].Shards = []shardStart{{TreeID: "1001", Start: start, Ended: ended, unproven: id}}
		w.mon.Admin = admin{AcceptLogKey: id, Unread: 1}
		if r := w.run(); !strings.Contains(r.Error, fmt.Sprintf("%d of tree 1001, counted from the tree's beginning, since no start is proven", size)) {
			t.Errorf("ended %v: %q", ended, r.Error)
		}
		w.mon.Admin.Unread = size
		w.run()
		w.mon.Admin = admin{}
		r := w.run()
		w.open(r)
		if !r.Heartbeat || w.state().Scan["1001"] != nil || !contains(r.Warnings, fmt.Sprintf("%d entries of tree 1001 were never read", size)) {
			t.Errorf("ended %v: %+v", ended, r)
		}
	}
}

// ---- many entries -----------------------------------------------------------------------------

// Only entries with an alarm count as ours: anyone can log the others.
func TestStrangersAreNotOurs(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxItems = 20 })
		x := newKey(t)
		for range 40 {
			w.log.add(recordBody("rekord", hashOf(sha(randomBytes(8))), signDER(t, x, nil), []byte(armorOf(newSearch(w.rec.Keys).xs[0]))), w.clock)
		}
		w.open(w.run())
		s := w.approve(41)
		w.submit(&s)
		copies := func(n int) {
			for range n {
				w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
			}
		}
		copies(15)
		w.open(w.run())
		copies(25)
		r := w.run()
		w.open(r, classFlood)
		if !strings.Contains(r.Open[0], "20 copies, mentions or forgeable entries were read in this run and are not told of one by one") {
			t.Errorf("%q", r.Open)
		}
		if st := w.state(); st.Cut || len(st.Items) > 21 {
			t.Errorf("cut %v, %d items", st.Cut, len(st.Items))
		}
		w.complete(s).Sig = s.sig
		w.run()
		w.open(w.run())
	})
}

// A copy gives way to an alarm's entry, however old it is.
func TestCopiesGiveWay(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxItems = 3 })
		s := w.approve(41)
		w.submit(&s)
		for range 3 {
			w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
		}
		w.open(w.run())
		at := w.unknown(pemOf(w.key))
		for range 3 {
			w.run()
			if w.state().Items[w.log.id(at)] == nil || w.state().Open[classUnknown+" "+w.log.id(at)] == nil {
				t.Fatal("the alarm's entry gave way")
			}
		}
	})
}

// The unread entries are counted from the lowest start of any key.
func TestUnreadFromTheLowestStart(t *testing.T) {
	w := newWorld(t, "staging")
	b := mustKey(newKey(t))
	c := &channelRun{ch: w.ch, s: newState("staging"), keys: []manifestKey{w.rec.Keys[0], b}, rec: &channelRecord{Start: &startFile{Keys: []keyStart{
		{KeyID: w.keyID(), Shards: []shardStart{{TreeID: "1", Start: 70}}}, {KeyID: b.ID, Shards: []shardStart{{TreeID: "1", Start: 40}}}}}}}
	if n, from := c.unread(&shard{cp: &rekor.Checkpoint{TreeID: "1", Size: 100}}, c.keys); n != 60 || from != "the scan's start" {
		t.Errorf("%d from %s", n, from)
	}
}

// Once the owner explained some, there is room for those without an alarm.
func TestRoomAgain(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxItems = 3 })
		var acks []acknowledgment
		verifier := pemOf(w.key)
		if w.ch.Scan {
			verifier = certOf(t, w.key) // the index does not name those: only reading brings them back
		}
		for range 5 {
			p := randomBytes(8)
			at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), verifier), w.clock)
			acks = append(acks, acknowledgment{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classUnknown})
		}
		w.open(w.run(), classUnknown, classUnknown, classUnknown, classFlood)
		if r := w.run(); w.ch.Scan && r.Scanned != 3 {
			t.Errorf("%d entries read while there is no room", r.Scanned)
		}
		// An acknowledgment that covers nothing makes no room, and has nothing read again.
		bad := acks[0]
		bad.LogIndex++
		w.rec.Acks = []acknowledgment{bad}
		if r := w.run(); w.ch.Scan && r.Scanned != 3 || !w.state().Cut {
			t.Errorf("%d entries read again for nothing", r.Scanned)
		}
		w.rec.Acks = acks[:3]
		w.run() // the same run that takes the acknowledgments
		var told []string
		for _, o := range w.state().Open {
			told = append(told, o.ID)
		}
		if !sameSet(told, []string{acks[3].UUID, acks[4].UUID}) {
			t.Errorf("open: %q", told)
		}
		w.open(w.run(), classUnknown, classUnknown)
		for _, a := range acks {
			if !strings.Contains(all(w.phone.got), a.UUID) {
				t.Errorf("no alarm for %s", a.UUID)
			}
		}
	})
}

// What is known of a tree that can't be read any more stays known when a key
// is pinned.
func TestNewKeyAndClosedTree(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.limit(func(l *limits) { l.MaxKept = 10 }) // what is known of the row's entry is not kept whole
		for range 5 {
			w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
		}
		w.run()
		w.run()
		old := w.log.logs()
		w.log.addShard(1002)
		w.log.oldKey, w.log.key = w.log.key, newKey(t)
		w.log.fill(3, w.clock)
		logs := w.log.logs()
		id := ""
		for k, l := range old {
			logs[k], id = l, k
		}
		w.rec.Logs = logs
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		here := w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
		w.mon.Admin = admin{}
		w.open(w.run())
		w.rec.Logs = w.log.logs()
		w.mon.Admin = admin{AcceptLogKey: id}
		if r := w.run(); r.Error != "" {
			t.Fatal(r.Error)
		}
		w.mon.Admin = admin{}
		w.open(w.run())
		k := newKey(t)
		w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: mustKey(k).ID, Shards: []shardStart{{TreeID: "1001", Start: uint64(len(w.log.shards[0].entries)), Ended: true}}})
		// Also if the log does not answer in the run that sees the key first.
		w.log.down[""] = 503
		w.run()
		if !w.state().Fresh {
			t.Error("forgotten that a key is new")
		}
		w.log.down = map[string]int{}
		before := w.log.calls["/api/v1/log/entries/retrieve"]
		w.open(w.run())
		w.open(w.run())
		if w.state().Fresh || w.log.calls["/api/v1/log/entries/retrieve"] == before || !w.state().other(w.log.id(here)) {
			t.Error("the tree that can be read was not read again")
		}
		// Neither is it read again once there is room for more of ours.
		w.limit(func(l *limits) { l.MaxItems = 1 })
		var acks []acknowledgment
		for range 2 {
			p := randomBytes(8)
			at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
			acks = append(acks, acknowledgment{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classUnknown})
		}
		w.open(w.run(), classUnknown, classFlood)
		w.rec.Acks = acks
		for range 3 {
			w.run()
		}
		r := w.run()
		w.open(r)
		if w.ch.Scan && w.state().Scan["1001"] == nil || len(r.Unchecked) != 0 {
			t.Errorf("%+v", r)
		}
	})
}

// ---- keys that are no longer in use -------------------------------------------------------------

func TestLastKeyRetired(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		id := w.keyID()
		w.rec.Keys = nil
		w.mon.Admin.AcceptKeyRemoval = id
		w.run()
		w.mon.Admin = admin{}
		at := w.unknown(pemOf(w.key))
		r := w.run()
		w.open(r)
		if s := all(w.mail.got); !strings.Contains(s, "key "+id+", whose removal you accepted, was used") || !strings.Contains(s, w.log.id(at)) || r.Heartbeat || exitCode([]*report{r}) != 3 || !contains(r.Unchecked, "the log "+w.ch.Host+": lib/config.ts pins no manifest key") {
			t.Errorf("%+v: %s", r, s)
		}
		// A search that can't be completed: told once each time it begins.
		for i := range 2 {
			w.log.hugeFor = pemHash(mustKey(w.key))
			w.open(w.run())
			w.open(w.run())
			if n := strings.Count(all(w.mail.got), "no longer get to their end"); n != i+1 || len(w.phone.got) != 0 {
				t.Errorf("told %d times", n)
			}
			w.log.hugeFor = ""
			w.open(w.run())
		}
	})
}

// So for names that the requests don't suffice for, and not for an outage.
func TestRetiredNamesLeft(t *testing.T) {
	w := newWorld(t, "prod")
	b := newKey(t)
	id := w.keyID()
	w.rec.Keys = []manifestKey{mustKey(b)}
	w.mon.Admin.AcceptKeyRemoval = id
	w.run()
	w.mon.Admin = admin{}
	w.log.down["/api/v1/index/retrieve"] = 503
	w.run()
	w.log.down = map[string]int{}
	if strings.Contains(all(w.mail.got), "no longer get to their end") {
		t.Error("an outage")
	}
	w.log.alsoFor = map[string][]string{"sha256:" + pemHash(mustKey(w.key)): w.foreign(200)}
	w.limit(func(l *limits) { l.SearchRequests = 10 })
	w.open(w.run())
	if !strings.Contains(all(w.mail.got), "no longer get to their end") {
		t.Errorf("%s", all(w.mail.got))
	}
}

// ---- messages -------------------------------------------------------------------------------------

// With much waiting, what is new is joined, for each channel by itself, and
// names every entry.
func TestJoinedMessages(t *testing.T) {
	w := newWorld(t, "prod")
	w.limit(func(l *limits) { l.MaxOutbox = 1; l.MaxMessage = 2500 })
	w.mail.fail = errDown
	var ids []string
	for range 12 {
		ids = append(ids, w.log.id(w.unknown(pemOf(w.key))))
		w.run()
	}
	var alarms, notices int
	for _, m := range w.state().Outbox {
		if !slices.Equal(m.To, []string{"mail"}) || len(m.Body) > 2500 {
			t.Errorf("%v, %d bytes", m.To, len(m.Body))
		}
		if !m.Joined && strings.Contains(m.Body, "\n") {
			t.Errorf("joined to %q", m.Title)
		}
		if m.Severity == sevAlarm {
			alarms++
		} else {
			notices++
		}
	}
	if alarms > 5 || notices > 5 {
		t.Errorf("%d and %d messages wait", alarms, notices)
	}
	w.mail.fail = nil
	w.run()
	for _, n := range []*memNotifier{w.mail, w.phone} {
		alarm := ""
		for _, m := range n.got {
			if m.Severity == sevAlarm {
				alarm += m.Title + m.Body
			}
		}
		for _, id := range ids {
			if strings.Count(alarm, id) != 1 {
				t.Errorf("%s heard %d times of %s", n.name, strings.Count(alarm, id), id)
			}
		}
	}
	if w.mustWait() != 0 {
		t.Error("something waits")
	}
}

// ---- small ----------------------------------------------------------------------------------------

func TestSaysTheRightHash(t *testing.T) {
	w := newWorld(t, "prod")
	w.store.docs["prod"] = []byte(`{"v":1}`)
	r := w.run()
	if open := strings.Join(append(r.Open, r.Findings...), "\n"); strings.Contains(open, version([]byte{})) || strings.Count(open, version(w.store.docs["prod"])) != 2 {
		t.Errorf("%s", open)
	}
}

func TestManifestSearchFlooded(t *testing.T) {
	w := newWorld(t, "prod")
	s := w.published(41)
	w.open(w.run())
	w.log.hugeFor = "sha256:" + sha(s.payload)
	r := w.run()
	w.open(r, classFlood)
	if r.Heartbeat || !strings.Contains(r.Open[0], "The searches for the keys go on") || strings.Contains(r.Open[0], "not watched") {
		t.Errorf("%+v", r)
	}
	w.log.hugeFor = ""
	w.clock = w.clock.Add(time.Hour)
	w.open(w.run())
	// Neither the requests nor the time are used up if the row is still open.
	s = w.approve(42)
	w.log.hugeFor = "sha256:" + sha(s.payload)
	if r = w.run(); r.Heartbeat {
		t.Errorf("%+v", r)
	}
	w.open(r, classFlood)
	if w.state().Open[classFlood+" "+sha(s.payload)] == nil {
		t.Errorf("%q", r.Open)
	}
}
