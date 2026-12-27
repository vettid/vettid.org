package main

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"
)

// ---- after a log key was dropped ---------------------------------------------------------------

// dropped is a channel whose log has an ended tree (1001) under a log key that
// the roots no longer list, and an active one (1002). It gives that key's ID.
// The monitor has read both, and the owner has not yet let the key go.
func dropped(t *testing.T, w *world) string {
	id := sha(spkiOf(w.log.key))
	both := w.rec.Logs
	w.log.addShard(1002)
	w.log.oldKey, w.log.key = w.log.key, newKey(t)
	w.log.fill(12, w.clock)
	now := w.log.logs()
	for k, l := range now {
		both[k] = l
	}
	w.mon.Admin.Pin.AcceptShard = "1002"
	w.open(w.run())
	w.mon.Admin = admin{}
	w.open(w.run())
	w.rec.Logs = now
	return id
}

// A new key gets a start although an ended tree can't be verified any more:
// there, it claims nothing.
func TestFindStartAfterDroppedKey(t *testing.T) {
	w := newWorld(t, "staging")
	whole := w.rec.Logs
	id := dropped(t, w)
	w.mon.Admin.AcceptLogKey = id
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run())
	place := *w.state().Scan["1001"]

	k := newKey(t)
	find := func(dropped ...string) (*keyStart, error) {
		return findStart(context.Background(), w.mon.client(w.ch.Host, 1000).rekor, w.ch, w.rec.Logs, dropped, mustKey(k).ID, w.clock, "a test", func() time.Time { return w.clock })
	}
	for _, ids := range [][]string{nil, {sha(nil)}} {
		if _, err := find(ids...); err == nil {
			t.Errorf("%q: a tree that nobody let go was taken", ids)
		}
	}
	ks, err := find(sha(nil), id)
	if err != nil {
		t.Fatal(err)
	}
	old, size := ks.Shards[0], uint64(len(w.log.shards[0].entries))
	if len(ks.Shards) != 2 || old.TreeID != "1001" || old.Start != 0 || old.Ended || len(old.Probes) != 0 || ks.Shards[1].Offset != size {
		t.Fatalf("%+v", ks.Shards)
	}
	check := func() {
		t.Helper()
		if err := (&startFile{Keys: []keyStart{*ks}}).check(w.ch, w.rec.Logs); err != nil {
			t.Fatal(err)
		}
	}
	w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
	w.rec.Start.Keys = append(w.rec.Start.Keys, *ks)
	check()
	r := w.run()
	w.open(r)
	never := fmt.Sprintf("the scan of tree 1001: its log key left the roots, and %d of its entries were never read", size)
	if !r.Heartbeat || !contains(r.Unchecked, never) || w.state().Scan["1001"].To != place.To || len(w.state().Scan["1002"].Keys) != 2 {
		t.Errorf("%+v", r)
	}
	// The owner accepts that too, by the same step.
	w.mon.Admin = admin{AcceptLogKey: id, Unread: size}
	if r = w.run(); r.Error != "" {
		t.Fatal(r.Error)
	}
	w.mon.Admin = admin{}
	r = w.run()
	w.open(r)
	if len(r.Unchecked) != 0 || len(w.state().Dropped) != 1 {
		t.Errorf("%+v", r)
	}
	// With the log key back, the tree is read for the new key from its beginning.
	w.rec.Logs = whole
	check()
	r = w.run()
	w.open(r)
	if p := w.state().Scan["1001"]; p.From != 0 || p.To != size || len(p.Keys) != 2 || !r.Heartbeat {
		t.Errorf("%+v, %+v", p, r)
	}
}

// A state that is lost after -accept-log-key can be begun again, and the owner
// is told what can't be read any more.
func TestStateLostAfterDroppedKey(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		id := dropped(t, w)
		w.mon.Admin.AcceptLogKey = id
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
		at := w.unknown(pemOf(w.key))
		w.store.docs = map[string][]byte{}
		for _, a := range []admin{{Bootstrap: true}, {Bootstrap: true, AcceptLogKey: sha(nil)}} {
			w.mon.Admin = a
			if r := w.run(); r.Error == "" && len(w.state().Shards) > 0 {
				t.Errorf("%+v: %+v", a, r)
			}
			w.store.docs = map[string][]byte{}
		}
		w.mon.Admin = admin{Bootstrap: true, AcceptLogKey: id}
		if w.ch.Scan {
			size := uint64(len(w.log.shards[0].entries))
			if r := w.run(); !strings.Contains(r.Error, fmt.Sprintf("accept that with -unread %d", size)) || w.store.docs["staging"] != nil {
				t.Fatalf("%+v", r)
			}
			w.mon.Admin.Unread = size
		}
		if r := w.run(); r.Error != "" {
			t.Fatal(r.Error)
		}
		w.mon.Admin = admin{}
		r := w.run()
		w.open(r, classUnknown)
		if !r.Heartbeat || len(r.Unchecked) != 0 || !strings.Contains(r.Open[0], w.log.id(at)) {
			t.Errorf("%+v", r)
		}
		// From then on the tree is held to what was recorded.
		w.log.shards[0].entries = append(w.log.shards[0].entries, fakeEntry{[]byte("x"), w.clock})
		w.log.shards[0].merkle.AppendData([]byte("x"))
		if r = w.run(); r.Heartbeat || len(r.Open) < 2 {
			t.Errorf("a changed tree was taken: %+v", r)
		}
	})
}

// ---- counts and ranges -------------------------------------------------------------------------

// A count that doubles while nothing can be sent is told once something can.
func TestCountDoublesWhileWaiting(t *testing.T) {
	w := newWorld(t, "prod")
	w.limit(func(l *limits) { l.MaxHoles = 0 })
	refuse := func(n int) {
		for range n {
			w.log.refuse[w.unknown(pemOf(w.key))] = true
		}
		w.run()
	}
	w.mail.fail, w.phone.fail = errDown, errDown
	refuse(2)
	refuse(3)
	w.mail.fail, w.phone.fail = nil, nil
	for range 4 {
		w.run()
	}
	for _, n := range []*memNotifier{w.mail, w.phone} {
		for _, count := range []string{": 2 more entries", ": 5 more entries"} {
			if got := strings.Count(all(n.got), count); got != 1 {
				t.Errorf("%s heard %d times of%s", n.name, got, count)
			}
		}
	}
}

// A range that stands for no entry says why, and may leave the list.
func TestRangeForNothing(t *testing.T) {
	w := newWorld(t, "staging")
	w.limit(func(l *limits) { l.MaxHoles = 0 })
	from := int64(len(w.log.active().entries))
	w.log.fill(3, w.clock)
	for i := range int64(3) {
		w.log.refuse[from+i] = true
	}
	w.open(w.run(), classUnserved)
	w.rec.Acks = []acknowledgment{w.span(from, from+1)}
	for range 2 {
		r := w.run()
		w.open(r, classUnserved)
		if !contains(r.Warnings, w.ch.Acknowledged+" names a range of tree 1001 that stands for no entry: none in it is unserved, or it holds only a part") {
			t.Errorf("%q", r.Warnings)
		}
	}
	w.rec.Acks = nil
	w.open(w.run(), classUnserved)
	if len(w.state().Acked) != 0 {
		t.Errorf("%+v", w.state().Acked)
	}
}

// ---- 14 days without the log, or without a way to the owner ---------------------------------------

// Nothing of the state is lost over it, and what happened meanwhile is told
// once on each channel.
func TestLongOutage(t *testing.T) {
	for name, down := range map[string]struct{ log, messages bool }{
		"log": {log: true}, "messages": {messages: true}, "both": {true, true},
	} {
		t.Run(name, func(t *testing.T) {
			both(t, func(t *testing.T, w *world) {
				w.published(41)
				before := w.log.id(w.unknown(pemOf(w.key)))
				w.open(w.run(), classUnknown)
				was := w.state()

				if down.log {
					w.log.down[""] = 503
				}
				if down.messages {
					w.mail.fail, w.phone.fail = errDown, errDown
				}
				beats := len(w.heart.beats)
				var during []string
				for hour := range 14 * 24 {
					if hour%48 == 0 {
						during = append(during, w.log.id(w.unknown(pemOf(w.key))))
					}
					w.run()
				}
				if len(w.heart.beats) != beats {
					t.Error("a heartbeat during the outage")
				}
				if n := len(w.state().Outbox); n > 30 {
					t.Errorf("%d messages wait", n)
				}
				if down.log && (w.state().Scan["1001"] == nil) == w.ch.Scan {
					t.Error("the scan's place was lost")
				}

				w.log.down, w.mail.fail, w.phone.fail = map[string]int{}, nil, nil
				for range 4 {
					w.run()
				}
				r := w.run()
				w.open(r, append(slices.Repeat([]string{classUnknown}, len(during)), classUnknown)...)
				s := w.state()
				if !r.Heartbeat || r.Behind != 0 || len(s.Outbox) != 0 || len(s.Items) != len(was.Items)+len(during) {
					t.Errorf("%+v, %d wait, %d items", r, len(s.Outbox), len(s.Items))
				}
				for _, n := range []*memNotifier{w.mail, w.phone} {
					first, ids, ends := "", map[string]bool{}, 0
					for _, m := range n.got {
						if ids[m.ID] {
							t.Errorf("%s got a message twice: %s", n.name, m.Title)
						}
						ids[m.ID] = true
						if !strings.Contains(m.Title, reminder) && m.Severity == sevAlarm {
							first += m.Title + m.Body
						}
						if strings.HasSuffix(m.Title, classUnavailable+" (over)") {
							ends++
						}
					}
					for _, id := range append(during, before) {
						if got := strings.Count(first, id); got != 1 {
							t.Errorf("%s heard %d times of %s", n.name, got, id)
						}
					}
					want := 0
					if down.log {
						want = 1
					}
					if got := strings.Count(first, "ALARM VettID release log, "+w.ch.Name+": "+classUnavailable); got != want {
						t.Errorf("%s heard %d times of the outage", n.name, got)
					}
					if n == w.mail && ends != want {
						t.Errorf("its end was told %d times", ends)
					}
				}
			})
		})
	}
}

// With one way down, the other is reminded on, and the one that is back gets no
// pile of reminders.
func TestReminders(t *testing.T) {
	w := newWorld(t, "prod")
	w.mail.fail = errDown
	w.unknown(pemOf(w.key))
	for range 14 * 24 {
		w.run()
	}
	w.mail.fail = nil
	w.run()
	count := func(n *memNotifier) int { return strings.Count(all(n.got), reminder) }
	if p, m := count(w.phone), count(w.mail); p < 13 || p > 14 || m > 1 {
		t.Errorf("%d reminders by phone, %d by mail", p, m)
	}
	// With both down, the reminder that was due comes as soon as one is back.
	w.mail.fail, w.phone.fail = errDown, errDown
	w.unknown(pemOf(w.key))
	for range 30 {
		w.run()
	}
	w.mail.fail, w.phone.fail = nil, nil
	before := count(w.phone)
	w.run()
	w.run()
	if n := count(w.phone) - before; n != 2 {
		t.Errorf("%d reminders after the outage", n)
	}
}

// What the owner accepted as never read holds for the keys that were watched
// then: each key that is added later is accepted by itself, and none on the
// word of the one before it.
func TestUnreadAcceptedKeyByKey(t *testing.T) {
	w := newWorld(t, "staging")
	id := dropped(t, w)
	w.mon.Admin.AcceptLogKey = id
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run())
	size := uint64(len(w.log.shards[0].entries))
	never := fmt.Sprintf("the scan of tree 1001: its log key left the roots, and %d of its entries were never read", size)
	for i := range 3 {
		k := newKey(t)
		ks, err := findStart(context.Background(), w.mon.client(w.ch.Host, 1000).rekor, w.ch, w.rec.Logs, []string{id}, mustKey(k).ID, w.clock, "a test", func() time.Time { return w.clock })
		if err != nil {
			t.Fatal(err)
		}
		w.rec.Keys = append(slices.Clone(w.rec.Keys), mustKey(k))
		w.rec.Start.Keys = append(w.rec.Start.Keys, *ks)
		for range 2 { // not only in the first run
			r := w.run()
			w.open(r)
			if !contains(r.Unchecked, never) {
				t.Errorf("key %d: nobody accepted it, and unchecked is %q, warnings %q", i, r.Unchecked, r.Warnings)
			}
		}
		w.mon.Admin = admin{AcceptLogKey: id, Unread: size}
		if r := w.run(); r.Error != "" {
			t.Fatalf("key %d: %s", i, r.Error)
		}
		w.mon.Admin = admin{}
		r := w.run()
		w.open(r)
		if len(r.Unchecked) != 0 {
			t.Errorf("key %d: accepted, and unchecked is %q", i, r.Unchecked)
		}
	}
}
