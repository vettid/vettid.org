package main

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"
)

// ---- a message that a channel never takes ----------------------------------------------------------

// picky takes every message but those that never tells of.
type picky struct {
	*memNotifier
	never func(*message) error
}

func (p picky) Send(ctx context.Context, m *message) error {
	if err := p.never(m); err != nil {
		return err
	}
	return p.memNotifier.Send(ctx, m)
}

// One that is refused gives way to a short one, at once if the service says
// that it is for good and else after three hours, and the channel hears on of
// everything else.
func TestRefusedMessage(t *testing.T) {
	for name, c := range map[string]struct {
		err   error
		after int // runs until the short one
	}{"for good": {fmt.Errorf("%w: too long", errRefused), 1}, "without a reason": {errDown, 4}} {
		for i, channel := range []string{"mail", "phone"} {
			t.Run(name+" "+channel, func(t *testing.T) {
				w := newWorld(t, "prod")
				id := w.log.id(w.unknown(pemOf(w.key)))
				got := []*memNotifier{w.mail, w.phone}
				took, other := got[i], got[1-i]
				w.mon.Notifiers[i] = picky{took, func(m *message) error {
					if strings.Contains(m.Body, id) {
						return c.err
					}
					return nil
				}}
				var report string
				for run := 1; run <= 14*24; run++ {
					r := w.run()
					report += strings.Join(r.Warnings, "\n")
					short := strings.Contains(all(took.got), "did not take a message")
					if short != (run >= c.after) {
						t.Fatalf("run %d: the short message has come: %v", run, short)
					}
					if run == 48 {
						id2 := w.log.id(w.unknown(pemOf(w.key)))
						w.run()
						if firstOf(took.got, id2) != 1 || firstOf(other.got, id2) != 1 {
							t.Error("another alarm did not come")
						}
					}
				}
				first := slices.IndexFunc(took.got, func(m *message) bool { return m.Short })
				if m := took.got[first]; m.Severity != sevAlarm || !strings.Contains(m.Body, classUnknown) || !strings.Contains(m.Body, "Read it in "+other.name) {
					t.Errorf("%+v", m)
				}
				// The other channel has the message itself, and hears of this too.
				if firstOf(other.got, id) != 1 || !strings.Contains(all(other.got), channel+" did not take a message") || !strings.Contains(report, id) {
					t.Errorf("%q", classesOf(other.got))
				}
				// Reminders go on: of the other alarm by itself, of this one by a short message.
				reminded, shorts := 0, 0
				for _, m := range took.got {
					if m.Short {
						shorts++
					} else if strings.Contains(m.Title, reminder) {
						reminded++
					}
				}
				if reminded < 10 || shorts < 12 {
					t.Errorf("%d reminders, %d short messages", reminded, shorts)
				}
				if s := w.state(); c.after == 1 && len(s.Outbox) != 0 {
					t.Errorf("%d wait", len(s.Outbox))
				}
			})
		}
	}
}

func firstOf(got []*message, id string) (n int) {
	for _, m := range got {
		if m.Severity == sevAlarm && !strings.Contains(m.Title, reminder) && strings.Contains(m.Body, id) {
			n++
		}
	}
	return n
}

// No message is dropped without its short one having arrived, and two channels
// that refuse the same one do not answer each other for ever.
func TestRefusedWhileDown(t *testing.T) {
	w := newWorld(t, "prod")
	id := w.log.id(w.unknown(pemOf(w.key)))
	refused := fmt.Errorf("%w: x", errRefused)
	everything := true
	never := func(m *message) error {
		if everything || strings.Contains(m.Body, id) {
			return refused
		}
		return nil
	}
	w.mon.Notifiers = []notifier{picky{w.mail, never}, picky{w.phone, never}}
	for range 60 {
		if r := w.run(); r.Unsent == 0 || r.Heartbeat {
			t.Fatalf("%+v", r)
		}
	}
	n := len(w.state().Outbox)
	everything = false
	w.run()
	if r := w.run(); r.Unsent != 0 || !r.Heartbeat || n > 4 {
		t.Errorf("%d waited, %+v", n, r)
	}
	for _, c := range []*memNotifier{w.mail, w.phone} {
		if !strings.Contains(all(c.got), c.name+" did not take a message") || len(c.got) > 2*n+4 {
			t.Errorf("%s: %q", c.name, classesOf(c.got))
		}
	}
}

// A short message that is refused itself is not told of again elsewhere.
func TestShortOneRefused(t *testing.T) {
	w := newWorld(t, "prod")
	id := w.log.id(w.unknown(pemOf(w.key)))
	refuse := func(text string) func(*message) error {
		return func(m *message) error {
			if strings.Contains(m.Body, text) {
				return errRefused
			}
			return nil
		}
	}
	w.mon.Notifiers = []notifier{picky{w.mail, refuse(id)}, picky{w.phone, refuse("mail did not take")}}
	if r := w.run(); r.Unsent != 0 || !strings.Contains(all(w.phone.got), "phone did not take") || strings.Contains(all(w.mail.got), "phone did not take") {
		t.Errorf("%+v\n%q\n%q", r, classesOf(w.mail.got), classesOf(w.phone.got))
	}
}

func TestSNSRefuses(t *testing.T) {
	w, f, p := onFake(t, "prod")
	id := w.log.id(w.unknown(pemOf(w.key)))
	f.refuse = id
	r := w.run()
	if !r.Heartbeat || r.Unsent != 0 || !strings.Contains(strings.Join(f.mails, ""), "mail did not take a message") || firsts(p.got, id) != 1 || !strings.Contains(strings.Join(p.got, ""), "mail did not take a message") {
		t.Errorf("%+v\n%q\n%q", r, f.mails, p.got)
	}
}

// ---- a state that can be read and not written ---------------------------------------------------------

// Told in the first runs, and then once a day.
func TestStateNotWrittenForDays(t *testing.T) {
	w := newWorld(t, "prod")
	w.store.fail = errDown
	var told []int
	for hour := 1; hour <= 5*24; hour++ {
		n := len(w.phone.got)
		w.run()
		if len(w.phone.got) != n {
			told = append(told, hour)
		}
	}
	if fmt.Sprint(told) != "[1 2 24 25 48 49 72 73 96 97 120]" && fmt.Sprint(told) != "[1 2 24 48 72 96 120]" || len(w.mail.got) != len(w.phone.got) {
		t.Errorf("told in hours %v", told)
	}
	w.store.fail = nil
	w.run()
	w.store.fail = errDown
	n := len(w.phone.got)
	if w.run(); len(w.phone.got) != n+1 {
		t.Error("a new outage is not told at once")
	}
}

// ---- entries that were never read ----------------------------------------------------------------------

// What the owner accepted as unread was accepted for the keys of then.
func TestUnreadIsForItsKeys(t *testing.T) {
	w := newWorld(t, "staging")
	whole := w.rec.Logs
	id := dropped(t, w)
	w.mon.Admin.AcceptLogKey = id
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run())
	size := uint64(len(w.log.shards[0].entries))
	never := fmt.Sprintf("the scan of tree 1001: its log key left the roots, and %d of its entries were never read", size)
	pin := func() string {
		k := mustKey(newKey(t))
		w.rec.Keys = append(slices.Clone(w.rec.Keys), k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		return k.ID
	}
	accept := func(n uint64) *report {
		w.mon.Admin = admin{AcceptLogKey: id, Unread: n}
		defer func() { w.mon.Admin = admin{} }()
		return w.run()
	}
	for range 2 { // the second new key is as unread as the first
		pin()
		if r := w.run(); !contains(r.Unchecked, never) {
			t.Fatalf("%+v", r)
		}
		if r := accept(0); !strings.Contains(r.Error, fmt.Sprintf("accept that with -unread %d", size)) {
			t.Fatalf("%+v", r)
		}
		if r := accept(size); r.Error != "" {
			t.Fatal(r.Error)
		}
		if r := w.run(); len(r.Unchecked) != 0 || !contains(r.Warnings, fmt.Sprintf("%d entries of tree 1001 were never read", size)) {
			t.Errorf("%+v", r)
		}
	}
	// The step again: they were still never read.
	r := accept(0)
	if r.Error != "" || !contains(r.Checked, "the log key "+id+" left the roots, as you accepted: "+fmt.Sprintf("%d entries were never read, as you accepted before", size)) {
		t.Errorf("%+v", r)
	}
	// A key without a start has none of them read either.
	none := mustKey(newKey(t))
	w.rec.Keys = append(slices.Clone(w.rec.Keys), none)
	if r := accept(0); !strings.Contains(strings.Join(r.Checked, "\n"), "but none for key "+none.ID+", which has no start") {
		t.Errorf("%+v", r)
	}
	pin()
	if r := accept(size); r.Error != "" { // for the keys with a start, and not for that one
		t.Fatal(r.Error)
	}
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: none.ID})
	if r := w.run(); !contains(r.Unchecked, never) {
		t.Errorf("%+v", r)
	}

	// The log key comes back, and leaves again before all is read.
	accept(size)
	left := w.rec.Logs
	w.rec.Logs = whole
	w.mon.ScanRequests = 1
	w.run() // the active tree first
	for range 20 {
		if p := w.state().Scan["1001"]; len(p.Keys) == 5 && p.To > 0 {
			break
		}
		w.mon.ScanRequests = 1
		w.run()
	}
	at := w.state().Scan["1001"].To
	if at == 0 || at >= size {
		// The tree is too short to be left halfway by the caps: put the place there.
		s := w.state()
		at = size / 2
		s.Scan["1001"].To = at
		w.store.docs[w.ch.Name] = jsonOf(s)
	}
	if n := len(w.state().Unread); n != 0 {
		t.Errorf("%d trees are still accepted as unread", n)
	}
	w.rec.Logs = left
	w.mon.ScanRequests = 0
	if r := accept(0); !strings.Contains(r.Error, fmt.Sprintf("accept that with -unread %d", size-at)) {
		t.Errorf("%+v", r)
	}
	if r := accept(size - at); r.Error != "" {
		t.Error(r.Error)
	}
}

// Only the owner's first run takes a tree under a dropped key as the log
// lists it; an ordinary one does not, if it never recorded the tree.
func TestUnrecordedTreeIsNotTaken(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		id := dropped(t, w)
		w.mon.Admin.AcceptLogKey = id
		said := "left the roots, as you accepted: every entry under it was read"
		if !w.ch.Scan {
			said = "left the roots, as you accepted: this log is only searched"
		}
		if r := w.run(); !strings.Contains(strings.Join(r.Checked, "\n"), said) {
			t.Errorf("%q", r.Checked)
		}
		w.mon.Admin = admin{}
		w.open(w.run())
		w.log.addShard(1003)
		s := w.log.shards
		w.log.shards = []*fakeShard{s[0], s[2], s[1]}
		s[2].entries = append(s[2].entries, fakeEntry{[]byte("x"), w.clock})
		s[2].merkle.AppendData([]byte("x"))
		r := w.run()
		if r.Heartbeat || !contains(r.Unchecked, "the log "+w.ch.Host+" was not looked at") || w.state().Shards["1003"].Final != "" {
			t.Errorf("%+v", r)
		}
	})
}

// With -bootstrap the log ID is checked too.
func TestBootstrapNamesATree(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.store.docs = map[string][]byte{}
		for id, want := range map[string]string{"zz-not-a-key": "is no log ID", strings.ToUpper(sha([]byte("x"))): "is no log ID", sha([]byte("x")): "the log lists no tree under it"} {
			w.mon.Admin = admin{Bootstrap: true, AcceptLogKey: id}
			if r := w.run(); !strings.Contains(r.Error, want) || len(w.store.docs) != 0 {
				t.Errorf("%s: %+v", id, r)
			}
		}
	})
}

// "Ended" needs its evidence, also at index 0.
func TestEndedStartWithoutEvidence(t *testing.T) {
	w := newWorld(t, "staging")
	for _, ended := range []bool{false, true} {
		f := &startFile{Keys: []keyStart{{KeyID: "a", Created: t0, T: t0.Add(-startMargin), Shards: []shardStart{{TreeID: "1001", Checkpoint: w.log.checkpoint(0), Ended: ended}}}}}
		if err := f.check(w.ch, w.rec.Logs); (err != nil) != ended {
			t.Errorf("ended %v: %v", ended, err)
		}
	}
}
