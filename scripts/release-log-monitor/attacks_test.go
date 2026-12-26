package main

import (
	"context"
	"crypto/ecdsa"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/vettid/votes/rekor"
)

// What anyone who can write to a public log may try, and what a run has to
// say when it did not see everything.

func (w *world) limit(change func(l *limits)) {
	l := w.mon.limits()
	change(&l)
	w.mon.Limits = &l
}

// unknown logs a manifest that no row approves, and gives its index.
func (w *world) unknown(verifier []byte) int64 {
	p := randomBytes(8)
	return w.log.add(dsseBody(sha(p), signDSSE(w.t, w.key, p), verifier), w.clock)
}

// foreign logs n entries of others.
func (w *world) foreign(n int) []string {
	other := newKey(w.t)
	var ids []string
	for range n {
		ids = append(ids, w.log.id(w.log.add(recordBody("hashedrekord", hashOf(sha(randomBytes(8))), signDER(w.t, other, nil), pemOf(other)), w.clock)))
	}
	return ids
}

func all(got []*message) string {
	var b strings.Builder
	for _, m := range got {
		b.WriteString(m.Title + "\n" + m.Body + "\n")
	}
	return b.String()
}

// ---- nothing stops the search or the scan ---------------------------------------------

// An entry the log answers 500 for, or an answer over the size limit, beside
// a manifest that nobody approved.
func TestEntryNotServed(t *testing.T) {
	for name, what := range map[string]func(l *fakeLog) map[int64]bool{
		"500":  func(l *fakeLog) map[int64]bool { return l.refuse },
		"huge": func(l *fakeLog) map[int64]bool { return l.huge },
	} {
		t.Run(name, func(t *testing.T) {
			both(t, func(t *testing.T, w *world) {
				bad := w.unknown(pemOf(w.key))
				what(w.log)[bad] = true
				theft := w.unknown(pemOf(w.key))
				w.log.fill(20, w.clock)
				behind := w.unknown(certOf(t, w.key)) // the scan's alone to find
				r := w.run()
				want := []string{classUnserved, classUnknown}
				if w.ch.Scan {
					want = append(want, classUnserved, classUnknown)
				}
				w.open(r, want...)
				open := strings.Join(r.Open, "\n")
				if !r.Heartbeat || r.Behind != 0 || !strings.Contains(open, w.log.id(bad)) || !strings.Contains(open, w.log.id(theft)) || strings.Contains(open, w.log.id(behind)) != w.ch.Scan {
					t.Fatalf("%+v", r)
				}
				// Asked for again in each run; the owner's word ends it.
				w.open(w.run(), want...)
				w.rec.Acks = []acknowledgment{{UUID: w.log.id(bad), Finding: classUnserved}, w.span(bad, bad)}
				want = slices.DeleteFunc(want, func(c string) bool { return c == classUnserved })
				if !w.ch.Scan {
					w.rec.Acks = w.rec.Acks[:1]
				}
				w.open(w.run(), want...)
				// Served after all: what is in it counts, unless a range holds it.
				delete(what(w.log), bad)
				w.open(w.run(), append(want, classUnknown)...)
				if len(w.state().Holes) != 0 {
					t.Error("still a hole")
				}
			})
		})
	}
}

// The log answers for no entry at all: that is no hole, but an outage.
func TestNoEntryServed(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		for i := range w.unknown(pemOf(w.key)) + 1 {
			w.log.refuse[i] = true
		}
		for range 2 {
			r := w.run()
			w.open(r)
			if len(w.state().Holes) != 0 || r.Heartbeat {
				t.Fatalf("%+v", r)
			}
		}
		// So does one that asks to be asked less often.
		w.log.refuse = map[int64]bool{}
		w.log.down["/api/v1/log/entries/retrieve"] = 429
		before := w.log.calls["/api/v1/log/entries/retrieve"]
		w.open(w.run(), classUnavailable)
		if len(w.state().Holes) != 0 {
			t.Error("a hole for a log that is busy")
		}
		most := allTries // each part of the run tries its request again, and asks for nothing smaller
		if w.ch.Scan {
			most *= 2
		}
		if n := w.log.calls["/api/v1/log/entries/retrieve"] - before; n != most {
			t.Errorf("%d requests to a busy log, not %d", n, most)
		}
	})
}

// A row's entry that alone is not served is missing, and the others are looked at.
func TestRowNotServed(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		a, b := w.published(41), w.published(42)
		w.open(w.run())
		w.log.refuse[a.index] = true
		w.log.hideIndex[b.index] = true
		w.open(w.run(), classMissing, classMissing)
		w.unknown(pemOf(w.key))
		w.open(w.run(), classMissing, classMissing, classUnknown)
	})
}

// A whole request's worth of entries left out of the answer is no row of
// holes: the scan stays where it is.
func TestWholeBatchLeftOut(t *testing.T) {
	w := newWorld(t, "staging")
	from := len(w.log.active().entries)
	w.log.fill(30, w.clock)
	for i := range 30 {
		w.log.hideIndex[int64(from+10+i)] = true
	}
	r := w.run()
	w.open(r, classUnverified)
	if to := w.state().Scan["1001"].To; to != uint64(from+10) || len(w.state().Holes) != 0 || r.Heartbeat {
		t.Errorf("read to %d from %d; %+v", to, from, r)
	}
}

// More such entries than get an alarm of their own: the rest is counted under
// one, and nothing behind them is missed.
func TestTooManyHoles(t *testing.T) {
	w := newWorld(t, "staging")
	w.limit(func(l *limits) { l.MaxHoles = 2 })
	from := int64(len(w.log.active().entries))
	w.log.fill(12, w.clock)
	for i := range int64(4) {
		w.log.refuse[from+3+i] = true
	}
	w.unknown(certOf(t, w.key))
	r := w.run()
	w.open(r, classUnserved, classUnserved, classUnserved, classUnknown)
	if more := strings.Join(r.Open, "\n"); r.Behind != 0 || !strings.Contains(more, "2 more entries without a usable answer") || !strings.Contains(more, fmt.Sprintf("in tree 1001 are from %d to %d", from+5, from+6)) || !strings.Contains(more, "Found by the scan") {
		t.Errorf("%+v", r)
	}
	if more := strings.Join(r.Open, "\n"); !strings.Contains(more, "2 entries that are asked for again, 2 that are only counted, 0 that you acknowledged") {
		t.Errorf("%s", more)
	}
	// Those acknowledged leave their alarms and make room for the next. The
	// counted ones do once all of them are.
	w.rec.Acks = []acknowledgment{w.span(from+3, from+3), w.span(from+5, from+5)}
	r = w.run()
	w.open(r, classUnserved, classUnserved, classUnknown)
	if !strings.Contains(strings.Join(r.Open, "\n"), "1 entries that are asked for again, 2 that are only counted, 1 that you acknowledged") || !contains(classesOf(w.mail.got), classUnserved+" (acknowledged)") {
		t.Errorf("%q, %q", r.Open, classesOf(w.mail.got))
	}
	next := int64(len(w.log.active().entries))
	w.log.fill(2, w.clock)
	w.log.refuse[next] = true
	w.open(w.run(), classUnserved, classUnserved, classUnserved, classUnknown)
	if w.state().Holes[indexKey("1001", uint64(next))] == nil {
		t.Error("no room was made")
	}
	// Several count as their union.
	w.rec.Acks = append(w.rec.Acks, w.span(from+6, next), w.span(from+4, from+4))
	r = w.run()
	w.open(r, classUnknown)
	if s := w.state(); len(s.Holes)+len(s.PassedBy) != 0 || len(s.Acked["1001"].Spans) != 1 || s.Acked["1001"].Count != 5 || !contains(r.Warnings, "without a usable answer: 0 entries that are asked for again, 0 that are only counted, 5 that you acknowledged") {
		t.Errorf("%+v, %q", s.Acked["1001"], r.Warnings)
	}
}

// The same with entries that the index names, whatever their number.
func TestManyUnservedNames(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxHoles = 3; l.HoleAsks = 1 })
		w.mon.ScanRequests = 2000
		var ids []string
		for range 60 {
			at := w.unknown(pemOf(w.key))
			w.log.refuse[at] = true
			ids = append(ids, w.log.id(at))
		}
		w.unknown(pemOf(w.key))
		for range 3 {
			w.run()
		}
		s := w.state()
		if n := len(s.Items); n != 1 {
			t.Fatalf("%d entries of ours were read", n)
		}
		open := ""
		for _, o := range s.Open {
			open += o.Detail + "\n"
		}
		if !strings.Contains(open, "57 more entries") || !strings.Contains(open, "Found by the search for key "+w.keyID()) || !strings.Contains(open, "Found by a search; their leaf hashes are from") {
			t.Errorf("%s", open)
		}
		// Not asked for again in every run.
		before := w.log.calls["/api/v1/log/entries/retrieve"]
		w.mon.ScanRequests = 1
		w.run()
		if n := w.log.calls["/api/v1/log/entries/retrieve"] - before; n > 5 {
			t.Errorf("%d requests", n)
		}
		for _, id := range ids {
			w.rec.Acks = append(w.rec.Acks, acknowledgment{UUID: id, Finding: classUnserved})
		}
		w.run()
		for _, o := range w.state().Open {
			if o.Class == classUnserved && !(w.ch.Scan && strings.Contains(o.Detail, "index")) {
				t.Errorf("%s", o.Detail)
			}
		}
	})
}

// One bad entry among ten costs few requests, and no pause once the log is
// known to answer for others.
func TestCostOfUnserved(t *testing.T) {
	w := newWorld(t, "staging")
	w.log.refuse = map[int64]bool{}
	from := len(w.log.active().entries)
	w.log.fill(200, w.clock)
	for i := 7; i < 200; i += 10 {
		w.log.refuse[int64(from+i)] = true
	}
	pause := time.Duration(0)
	w.mon.Sleep = func(ctx context.Context, d time.Duration) error {
		if d != rekor.Gap {
			pause += d
		}
		return ctx.Err()
	}
	before := w.log.calls["/api/v1/log/entries/retrieve"]
	r := w.run()
	if n := w.log.calls["/api/v1/log/entries/retrieve"] - before; r.Behind != 0 || len(w.state().Holes) != 20 || n > 200 || pause > 20*time.Second {
		t.Errorf("%d requests, pauses of %v, %d holes, %d behind", n, pause, len(w.state().Holes), r.Behind)
	}
	t.Logf("pauses of %v, %d requests", pause, w.log.calls["/api/v1/log/entries/retrieve"]-before)
}

// The log stops answering in the middle of a request's parts: no hole.
func TestOutageAmongHoles(t *testing.T) {
	w := newWorld(t, "staging")
	from := int64(len(w.log.active().entries))
	w.log.fill(10, w.clock)
	w.log.refuse[from+9] = true
	n := 0
	w.log.onRetrieve = func() {
		if n++; n > allTries+1 { // the whole, and its first half
			for i := range from + 20 {
				w.log.refuse[i] = true
			}
		}
	}
	w.run()
	if h := w.state().Holes; len(h) != 0 {
		t.Errorf("%d holes", len(h))
	}
}

// A new one is told of once, also if it was acknowledged beforehand.
func TestAcknowledgedBeforehand(t *testing.T) {
	w := newWorld(t, "prod")
	w.limit(func(l *limits) { l.MaxHoles = 0 }) // it needs no room among the others
	at := w.unknown(pemOf(w.key))
	w.log.refuse[at] = true
	w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), Finding: classUnserved}}
	for range 3 {
		w.open(w.run())
	}
	if s := all(w.mail.got); strings.Count(s, "You acknowledged it beforehand") != 1 || !strings.Contains(s, w.log.id(at)) {
		t.Errorf("%s", s)
	}
}

// Names of others: read once, whatever their number, and ours is among them
// in the end.
func TestNamesOfOthers(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.alsoNames = w.foreign(200)
		w.unknown(pemOf(w.key))
		w.log.alsoNames = append(w.log.alsoNames, w.foreign(200)...)
		w.limit(func(l *limits) { l.SearchRequests = 14 })
		last := 0
		for i := 0; ; i++ {
			if i == 12 {
				t.Fatalf("not done after %d runs: %d known", i, last)
			}
			w.run()
			s := w.state()
			n := s.known() + len(s.Items)
			if n == 401 {
				break
			}
			if n <= last {
				t.Fatalf("run %d: %d known after %d", i, n, last)
			}
			last = n
		}
		w.open(w.run(), classUnknown)
	})
}

// No place in the list is a safe one to be missed in.
func TestNamesByLot(t *testing.T) {
	w := newWorld(t, "prod")
	ids := w.foreign(300)
	w.log.alsoNames = ids
	w.limit(func(l *limits) { l.SearchRequests = 6 })
	w.run()
	slices.Sort(ids)
	n := w.state().otherSet()
	if len(n) == 0 || len(n) > 60 {
		t.Fatalf("%d read", len(n))
	}
	for _, id := range ids[60:] {
		if n[leafHash(id)] {
			return
		}
	}
	t.Error("only the first ones were read")
}

// An entry that two searches name, as ours is by its key and its payload,
// comes before a flood that fills one of them.
func TestNamesOfTwoSearchesFirst(t *testing.T) {
	w := newWorld(t, "prod")
	w.log.alsoFor = map[string][]string{"sha256:" + pemHash(w.rec.Keys[0]): w.foreign(400)}
	s := w.approve(41)
	w.submit(&s)
	w.limit(func(l *limits) { l.SearchRequests = 6 })
	w.run()
	if w.state().Items[w.log.id(s.index)] == nil {
		t.Error("ours was left for later")
	}
}

func TestOthersWhole(t *testing.T) {
	s := newState("x")
	id := strings.Repeat("ab", 40)
	if !s.addOther(treeOf(id), leafHash(id), 1) || !s.other(id) || s.other(id[:78]+"00") {
		t.Error("not by the whole hash")
	}
	if s.addOther(treeOf(id), leafHash(id[:78]+"00"), 1) || !s.other(id) || !s.addOther(treeOf(id), leafHash(id), 1) {
		t.Error("one was forgotten for another")
	}
}

// A flood that can't be worked off is an alarm of its own on both channels.
func TestFlood(t *testing.T) {
	says := func(t *testing.T, w *world, r *report) {
		t.Helper()
		if s := strings.Join(r.Open, ""); strings.Contains(s, "not watched for the key") == w.ch.Scan || strings.Contains(s, "scan has to be added") {
			t.Errorf("%q", s)
		}
	}
	both(t, func(t *testing.T, w *world) { // an answer over the limit
		w.log.hugeIndex = true
		r := w.run()
		w.open(r, classFlood)
		says(t, w, r)
		if r.Heartbeat {
			t.Error("a heartbeat")
		}
		w.log.hugeIndex = false
		w.open(w.run())
	})
	both(t, func(t *testing.T, w *world) { // far more than a run can read
		w.log.alsoNames = w.foreign(200)
		w.limit(func(l *limits) { l.SearchRequests, l.FloodNames = 14, 50 })
		r := w.run()
		w.open(r, classFlood)
		says(t, w, r)
	})
	both(t, func(t *testing.T, w *world) { // more in every run
		w.limit(func(l *limits) { l.SearchRequests = 6 })
		w.log.alsoNames = w.foreign(400)
		for range floodRuns - 1 {
			w.open(w.run(), classIncomplete)
		}
		w.open(w.run(), classFlood, classIncomplete)
	})
	both(t, func(t *testing.T, w *world) { // the memory is full
		w.limit(func(l *limits) { l.MaxOthers = 5; l.SearchRequests = 6 })
		w.log.alsoNames = w.foreign(100)
		r := w.run()
		w.open(r, classFlood, classIncomplete)
		if !contains(r.Open, classFlood+": "+w.ch.Host+": the monitor's memory is full") {
			t.Errorf("%q", r.Open)
		}
	})
}

// One budget for all of the searches, the index's requests and repeats included.
func TestOneBudget(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		for i := range int64(12) {
			w.published(41 + i)
		}
		w.log.alsoNames = w.foreign(100)
		w.mon.ScanRequests = 1
		w.limit(func(l *limits) { l.SearchRequests = 9 })
		w.log.calls = map[string]int{}
		w.run()
		n := 0
		for _, c := range w.log.calls {
			n += c
		}
		scan := 0
		if w.ch.Scan {
			scan = 1
		}
		if n > 9+scan {
			t.Errorf("%d requests: %v", n, w.log.calls)
		}
	})
}

// An index that is down is not asked again for every row.
func TestIndexDown(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		for i := range int64(6) {
			w.approve(41 + i)
		}
		k := mustKey(newKey(t))
		w.rec.Keys = append(w.rec.Keys, k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.log.down["/api/v1/index/retrieve"] = 503
		w.log.calls = map[string]int{}
		w.run()
		if n := w.log.calls["/api/v1/index/retrieve"]; n != 10 {
			t.Errorf("%d requests", n)
		}
		if p := w.state().OpenPlace; p != 0 {
			t.Errorf("the turn moved to %d with nothing asked", p)
		}
	})
}

// The run's time ends: that is no silence of the log.
func TestTimeUsedUp(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.SearchTime = time.Nanosecond })
		for range failedRuns + 1 {
			w.open(w.run(), classIncomplete)
		}
		if n := w.state().LogFailures; n != 0 {
			t.Errorf("%d failures", n)
		}
	})
}

// Rows still open are searched for in every run, the others in turn.
func TestRowsInTurn(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		var hashes []string
		for i := range int64(7) {
			hashes = append(hashes, sha(w.published(41+i).payload))
		}
		open := sha(w.approve(60).payload)
		w.limit(func(l *limits) { l.RowSearches = 3 })
		seen := map[string]int{}
		for range 5 {
			w.log.terms = map[string]int{}
			w.open(w.run())
			for h := range w.log.terms {
				seen[h]++
			}
		}
		if seen["sha256:"+open] != 5 {
			t.Errorf("the open row: %d of 5", seen["sha256:"+open])
		}
		for i, h := range hashes {
			if n := seen["sha256:"+h]; n < 2 || n > 3 {
				t.Errorf("row %d: %d times", i, n)
			}
		}
	})
}

// ---- no alarm that anyone can raise ------------------------------------------------------

func bodies(t *testing.T) (spki string, get func(name string) []byte) {
	raw, err := os.ReadFile("testdata/bodies.json")
	if err != nil {
		t.Fatal(err)
	}
	var file struct {
		SPKI   string
		Bodies []struct {
			Name string
			Body []byte
		}
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatal(err)
	}
	return file.SPKI, func(name string) []byte {
		for _, b := range file.Bodies {
			if b.Name == name {
				return b.Body
			}
		}
		t.Fatal(name)
		return nil
	}
}

// A stranger's SSH or OpenPGP key with our key's numbers somewhere in it.
func TestForeignContainers(t *testing.T) {
	spki, get := bodies(t)
	for name, want := range map[string][]string{"ssh-foreign": nil, "pgp-foreign": nil, "rekord-ssh": {classElsewhere}, "pgp-ours": nil} {
		w := newWorld(t, "staging")
		k, err := parseKey(spki)
		if err != nil {
			t.Fatal(err)
		}
		w.rec.Keys = append(w.rec.Keys, k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.log.add(get(name), w.clock)
		w.open(w.run(), want...)
		if want == nil && !contains(classesOf(w.mail.got), classMention) {
			t.Errorf("%s: %q", name, classesOf(w.mail.got))
		}
		if strings.HasPrefix(name, "pgp") != strings.Contains(all(w.mail.got), "an OpenPGP entry; the monitor doesn't judge who signed it") {
			t.Errorf("%s: %s", name, all(w.mail.got))
		}
	}
}

// Our own envelope, with its signature in the other base64 alphabet, and one
// whose signature can't be read.
func TestOtherAlphabet(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		other := string(jsonOf(string(b64(s.envelope))))
		body := dsseBody(sha(s.payload), s.envelope, pemOf(w.key))
		urlsafe := strings.NewReplacer("+", "-", "/", "_").Replace(other)
		w.log.add([]byte(strings.Replace(string(body), other, urlsafe, 1)), w.clock)
		w.open(w.run())
		w.log.add([]byte(strings.Replace(string(body), other, `"?"`, 1)), w.clock)
		r := w.run()
		w.open(r, classSecond)
		if !strings.Contains(r.Open[0], "can't be read") {
			t.Errorf("%q", r.Open)
		}
	})
}

func intoto(key []byte, payload string) []byte {
	return jsonOf(m{"kind": "intoto", "apiVersion": "0.0.1", "spec": m{"publicKey": b64(key), "content": m{"hash": hashOf(sha(randomBytes(4))), "payloadHash": hashOf(payload)}}})
}

func TestAbandonedAsIntoto(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		b := newKey(t)
		k, _ := parseKey(b64(spkiOf(b)))
		w.rec.Keys = append(w.rec.Keys, k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		s := w.approve(41)
		r := &w.rec.Rows[0]
		r.State, r.DsseSig, r.Submitted, r.SigSHA256 = "abandoned", s.envelope, &w.clock, sha(s.sig)
		if err := r.check(w.ch); err != nil {
			t.Fatal(err)
		}
		w.log.add(intoto(pemOf(w.key), sha(s.payload)), w.clock)
		w.open(w.run())
		if !strings.Contains(all(w.mail.got), "an envelope of the approved manifest of serial 41") {
			t.Errorf("%s", all(w.mail.got))
		}
		w.log.add(intoto(pemOf(b), sha(s.payload)), w.clock) // not the row's key
		w.open(w.run(), classElsewhere)
	})
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41) // abandoned unsigned: nothing of it can be in the log
		w.rec.Rows[0].State = "abandoned"
		w.log.add(intoto(pemOf(w.key), sha(s.payload)), w.clock)
		w.open(w.run(), classElsewhere)
	})
}

// Copies of an entry that the owner acknowledged.
func TestCopiesOfAcknowledged(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte("x")
		sig := signDSSE(t, w.key, p)
		at := w.log.add(dsseBody(sha(p), sig, pemOf(w.key)), w.clock)
		w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classUnknown}}
		w.log.add(dsseBody(sha(p), otherForm(t, sig), pemOf(w.key)), w.clock)
		w.log.add(intoto(pemOf(w.key), sha(p)), w.clock)
		w.log.add(recordBody("rekord", hashOf(sha(p)), sig, pemOf(w.key)), w.clock)
		w.open(w.run())
		w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock) // a new signature
		w.open(w.run(), classUnknown)
		// Without the acknowledgment the entry itself is an alarm again; its
		// copies say no more than it does.
		w.rec.Acks = nil
		w.open(w.run(), classUnknown, classUnknown)
	})
}

// ---- nothing lost, nothing passed over --------------------------------------------------

// The owner accepts another tree: it is read from the start.
func TestResetReadsAgain(t *testing.T) {
	w := newWorld(t, "staging")
	w.open(w.run())
	w.log.rewrite(3, w.clock)
	w.unknown(certOf(t, w.key))
	w.log.fill(40, w.clock)
	w.open(w.run(), classInconsistent)
	p := w.state().loadedPin().State
	w.mon.Admin.Pin.ResetPin = itoa(p.TreeSize) + ":" + p.RootHash
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run(), classUnknown)

	// A place beyond the tree's end is never "nothing left to read".
	st := w.state()
	st.Scan["1001"].To += 1000
	w.store.docs["staging"] = jsonOf(st)
	w.rec.Acks = []acknowledgment{{Tree: "1001", Last: 500, Finding: classUnserved}}
	r := w.run()
	w.open(r, classUnknown, classInconsistent, classAck)
	if r.Scanned != uint64(len(w.log.active().entries)) {
		t.Errorf("%d read again", r.Scanned)
	}
}

// A key that lands on master between a run's two readings was not looked for.
func TestKeyDuringTheRun(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		b := newKey(t)
		k, _ := parseKey(b64(spkiOf(b)))
		p := []byte("x")
		w.log.alsoNames = []string{w.log.id(w.log.add(dsseBody(sha(p), signDSSE(t, b, p), pemOf(b)), w.clock))}
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.src.loads = 0
		w.src.on = func(n int, s *fakeSource) {
			if n == 2 {
				c := *w.rec
				c.Keys = append(slices.Clone(c.Keys), k)
				s.rec.Channels = map[string]*channelRecord{w.ch.Name: &c}
			}
		}
		w.open(w.run())
		if n := len(w.state().Keys); n != 1 {
			t.Errorf("%d keys recorded", n)
		}
		w.open(w.run(), classUnknown)
		if !contains(classesOf(w.mail.got), classKeySet) {
			t.Error("no notice of the key")
		}
	})
}

// A key that left lib/config.ts is watched until the owner accepts it; one
// that comes back is looked for in what was read without it.
func TestKeyRemoved(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		keys := w.rec.Keys
		id := w.keyID()
		w.rec.Keys = nil
		w.unknown(pemOf(w.key))
		w.open(w.run(), classKeyLeft, classUnknown)
		w.open(w.run(), classKeyLeft, classUnknown)
		w.mon.Admin.AcceptKeyRemoval = strings.Repeat("0", 16)
		if r := w.run(); r.Error == "" {
			t.Error("another key's removal was accepted")
		}
		b := newKey(t)
		k, _ := parseKey(b64(spkiOf(b)))
		w.rec.Keys = []manifestKey{k}
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.mon.Admin.AcceptKeyRemoval = id
		w.open(w.run(), classUnknown)
		w.mon.Admin = admin{}
		w.unknown(certOf(t, w.key))
		w.unknown(pemOf(w.key))
		w.open(w.run(), classUnknown)
		w.rec.Keys = append(keys, k)
		want := []string{classUnknown, classUnknown}
		if w.ch.Scan {
			want = append(want, classUnknown)
		}
		w.open(w.run(), want...)
	})
	// The same with a key that stays all the time.
	w := newWorld(t, "staging")
	b := newKey(t)
	k, _ := parseKey(b64(spkiOf(b)))
	keys := []manifestKey{w.rec.Keys[0], k}
	w.rec.Keys = keys
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
	w.open(w.run())
	w.rec.Keys = keys[1:]
	w.mon.Admin.AcceptKeyRemoval = keys[0].ID
	w.open(w.run())
	w.mon.Admin = admin{}
	w.unknown(certOf(t, w.key))
	w.open(w.run())
	w.rec.Keys = keys
	w.open(w.run(), classUnknown)
}

// An entry too large to be kept is read again for a key that is pinned later.
func TestNewKeyInKeptEntry(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxKept = 10 })
		b := newKey(t)
		p := []byte("x")
		one := func(k *ecdsa.PrivateKey) m { return m{"signature": b64(signDSSE(t, k, p)), "verifier": b64(pemOf(k))} }
		at := w.log.add(jsonOf(m{"apiVersion": "0.0.1", "kind": "dsse", "spec": m{"envelopeHash": hashOf(sha(nil)), "payloadHash": hashOf(sha(p)), "signatures": []any{one(w.key), one(b)}}}), w.clock)
		w.open(w.run(), classUnknown)
		k, _ := parseKey(b64(spkiOf(b)))
		w.rec.Keys = append(w.rec.Keys, k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.run()
		if n := len(w.state().Items[w.log.id(at)].Uses); n != 2 {
			t.Errorf("%d of its keys known", n)
		}
	})
}

// A tree the log no longer lists: what was read stays, and it is an alarm.
func TestShardGone(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.addShard(1002)
		w.log.fill(3, w.clock)
		w.run()
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
		to := w.state().Scan
		old := w.log.shards[0]
		w.log.shards = w.log.shards[1:]
		r := w.run()
		if len(r.Open) != 1 || !contains(r.Open, classShard) || !strings.Contains(r.Open[0], "no longer lists tree 1001") {
			t.Fatalf("%q", r.Open)
		}
		if w.ch.Scan && (r.Scanned != 0 || w.state().Scan["1001"] == nil || w.state().Scan["1001"].To != to["1001"].To) {
			t.Errorf("the place was lost: %+v", w.state().Scan)
		}
		w.log.shards = append([]*fakeShard{old}, w.log.shards...)
		w.open(w.run())
		w.mon.Admin.ForgetShard = "1001"
		if r := w.run(); r.Error == "" {
			t.Error("forgot a tree that is listed")
		}
		w.log.shards = w.log.shards[1:]
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
	})
}

// Every entry is named in a message that is stored before it counts as told.
func TestManyNotices(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.limit(func(l *limits) { l.MaxMessage = 4000 })
		var ids []string
		for range 130 {
			x := randomBytes(8)
			ids = append(ids, w.log.id(w.log.add(recordBody("hashedrekord", hashOf(sha(x)), signDER(t, w.key, x), pemOf(w.key)), w.clock)))
		}
		w.phone.fail = nil
		w.open(w.run())
		text := all(w.mail.got)
		for _, id := range ids {
			if !strings.Contains(text, id) {
				t.Fatalf("%s is in no message", id)
			}
		}
		for _, m := range w.mail.got {
			if len(m.Body) > 4000 {
				t.Errorf("a message of %d bytes", len(m.Body))
			}
		}
		n := len(w.mail.got)
		w.run()
		if s := w.state(); len(w.mail.got) != n || len(s.Items) != 0 {
			t.Errorf("told again, or kept: %d messages, %d items", len(w.mail.got)-n, len(s.Items))
		}
	})
}

// Two signatures on a pending row's manifest: once the row says which is its
// own, that entry is cleared and the other stays an alarm.
func TestPendingRowDecides(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		thief := w.log.id(w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock))
		w.submit(&s)
		r := w.run()
		w.open(r, classSecond)
		if !strings.Contains(r.Open[0], thief) || !strings.Contains(r.Open[0], w.log.id(s.index)) {
			t.Errorf("it does not name both: %q", r.Open)
		}
		w.complete(s)
		r = w.run()
		w.open(r, classSecond)
		if strings.Contains(r.Open[0], w.log.id(s.index)) || !strings.Contains(r.Open[0], thief) {
			t.Errorf("the wrong entry: %q", r.Open)
		}
	})
}

type deadlines struct {
	stateStore
	notifier
	heartbeat
	at map[string]time.Time
}

func (d *deadlines) Name() string                          { return d.notifier.Name() }
func (d *deadlines) mark(ctx context.Context, what string) { d.at[what], _ = ctx.Deadline() }
func (d *deadlines) Save(ctx context.Context, name string, b []byte, was string) (string, error) {
	d.mark(ctx, "save")
	return d.stateStore.Save(ctx, name, b, was)
}
func (d *deadlines) Send(ctx context.Context, m *message) error {
	d.mark(ctx, "send")
	return d.notifier.Send(ctx, m)
}
func (d *deadlines) Beat(ctx context.Context, name, what string) error {
	d.mark(ctx, "beat")
	return d.heartbeat.Beat(ctx, name, what)
}

// The time for saving, sending and the heartbeat starts after the check.
func TestTimeAfterTheCheck(t *testing.T) {
	w := newWorld(t, "prod")
	d := &deadlines{w.store, w.phone, w.heart, map[string]time.Time{}}
	w.mon.Store, w.mon.Notifiers, w.mon.Hearts = d, []notifier{d}, []heartbeat{d}
	w.unknown(pemOf(w.key))
	var checked time.Time
	w.src.loads = 0
	w.src.on = func(int, *fakeSource) { time.Sleep(10 * time.Millisecond); checked = time.Now() }
	w.run()
	for what, least := range map[string]time.Duration{"save": time.Minute, "send": defaults.SendTime, "beat": time.Minute} {
		if d.at[what].Before(checked.Add(least)) {
			t.Errorf("%s has until %v; the check ended at %v", what, d.at[what], checked)
		}
	}
}

// An acknowledgment that can't be compared with the log covers nothing.
func TestAcknowledgmentUnchecked(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		at := w.unknown(pemOf(w.key))
		w.open(w.run(), classUnknown)
		it := w.state().Items[w.log.id(at)]
		st := w.state()
		st.Items = nil
		w.store.docs[w.ch.Name] = jsonOf(st)
		w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: it.Payload, Finding: classUnknown}}
		w.log.down[""] = 503
		r := w.run()
		w.open(r, classUnknown)
		if !strings.Contains(strings.Join(r.Unchecked, ""), "it covers nothing yet") {
			t.Errorf("%q", r.Unchecked)
		}
		w.log.down = map[string]int{}
		w.open(w.run())
	})
}

func TestMasterRewritten(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		was := w.state().Commit
		w.src.rec.Commit = strings.Repeat("d", 40)
		w.src.rewritten = was
		for range 2 {
			w.open(w.run(), classRewritten)
			if w.state().Commit != was {
				t.Fatal("moved past it")
			}
		}
		w.mon.Admin.AcceptMaster = strings.Repeat("e", 40)
		if r := w.run(); r.Error == "" {
			t.Error("another commit was accepted")
		}
		w.mon.Admin.AcceptMaster = w.src.rec.Commit
		w.open(w.run())
		w.mon.Admin = admin{}
		w.open(w.run())
	})
}

// Not after a run whose search or scan ended for another reason than its
// budget.
func TestHeartbeatNeedsTheRun(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.alsoNames = []string{"nonsense"}
		if r := w.run(); r.Heartbeat {
			t.Errorf("the search: %+v", r)
		}
		w.log.alsoNames = w.foreign(100)
		w.limit(func(l *limits) { l.SearchRequests = 7 })
		if r := w.run(); !r.Heartbeat || !contains(r.Open, classIncomplete) {
			t.Errorf("the budget: %+v", r)
		}
	})
	w := newWorld(t, "staging")
	w.log.down["/api/v1/log/entries/retrieve"] = 501
	if r := w.run(); r.Heartbeat {
		t.Errorf("the scan: %+v", r)
	}
}

func TestNothingCheckedIsNoSuccess(t *testing.T) {
	if exitCode([]*report{{Checked: []string{}}}) != 3 || exitCode([]*report{{Checked: []string{"x"}}}) != 0 {
		t.Error("the exit code")
	}
}

// The whole answer is kept for alarms and rows alone, and not a huge one.
func TestStateSize(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
		p := w.approve(42)
		w.submit(&p)
		w.log.add(dsseBody(sha(p.payload), p.envelope, pemOf(w.key)), w.clock) // a copy, while the row is open
		at := w.unknown(pemOf(w.key))
		big := w.log.add(jsonOf(m{"kind": "\n" + strings.Repeat("k", 1000), "apiVersion": "1", "spec": m{"publicKey": b64(pemOf(w.key)), "pad": strings.Repeat("p", 100_000)}}), w.clock)
		w.log.alsoNames = []string{w.log.id(big)}
		w.open(w.run(), classUnknown, classElsewhere)
		for id, it := range w.state().Items {
			if keep := id == w.log.id(at) || id == w.log.id(s.index) || id == w.log.id(p.index); (it.Entry != nil) != keep || len(it.Kind) > 128 || strings.Contains(it.Kind, "\n") {
				t.Errorf("index %d: kept %v, kind of %d bytes", it.LogIndex, it.Entry != nil, len(it.Kind))
			}
		}
		if n := len(w.store.docs[w.ch.Name]); n > 50_000 {
			t.Errorf("a state of %d bytes", n)
		}
	})
}

// A state or a row that is malformed is an alarm, not a crash.
func TestMalformed(t *testing.T) {
	w := newWorld(t, "staging")
	good := string(w.store.docs["staging"])
	for _, bad := range []string{
		`"items":{"x":null}`, `"scan":{"1001":null}`, `"open":{"x":null}`, `"unread":{"1001":null}`, `"holes":{"x":null}`, `"outbox":[null]`, `"kept":[null]`, `"keys":["AAAA"]`, `"others":"AAAA"`,
	} {
		var st map[string]json.RawMessage
		_ = json.Unmarshal([]byte(good), &st)
		var change map[string]json.RawMessage
		if err := json.Unmarshal([]byte("{"+bad+"}"), &change); err != nil {
			t.Fatal(err)
		}
		for k, v := range change {
			st[k] = v
		}
		if _, err := parseState(jsonOf(st), "staging"); err == nil || strings.Contains(err.Error(), "unknown field") {
			t.Errorf("%s: %v", bad, err)
		}
	}
	s := w.approve(41)
	w.submit(&s)
	r := w.complete(s)
	r.SecondEntryID = "x"
	if r.check(w.ch) == nil {
		t.Error("second_entry_id")
	}
}

// The roots drop the log key that an ended shard was signed with.
func TestLogKeyDropped(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.log.addShard(1002)
		w.log.fill(3, w.clock)
		w.run()
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
		// The log goes on under another key; the old shard keeps its own.
		old := w.log.key
		w.log.oldKey, w.log.key = old, newKey(t)
		logs := w.rec.Logs
		var dropped string
		for id := range logs {
			dropped = id
		}
		w.rec.Logs = w.log.logs()
		r := w.run()
		if !contains(r.Open, classLogKey) || r.Heartbeat {
			t.Fatalf("%+v", r)
		}
		w.mon.Admin.AcceptLogKey = strings.Repeat("0", 64)
		if r := w.run(); r.Error == "" {
			t.Error("another log key was accepted")
		}
		w.mon.Admin.AcceptLogKey = dropped
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
		if r := w.run(); !r.Heartbeat || !contains(r.Warnings, "serial 41's entry is under a log key that left the roots") {
			t.Errorf("%+v", r)
		}
		_ = s
	})
}

// The same body in two shards: an entry each.
func TestSameBodyInTwoShards(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte("x")
		body := dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key))
		a := w.log.id(w.log.add(body, w.clock))
		w.open(w.run(), classUnknown)
		w.log.addShard(1002)
		b := w.log.id(w.log.add(body, w.clock))
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run(), classUnknown, classUnknown)
		if text := all(w.mail.got); !strings.Contains(text, a) || !strings.Contains(text, b) || leafOf(a) != leafOf(b) {
			t.Error("not both were told")
		}
	})
}

// ---- the scan's start --------------------------------------------------------------------

// Times that are out of order are measured, and a start from the future refused.
func TestDisorder(t *testing.T) {
	w := newWorld(t, "staging")
	w.log.fill(1, w.clock)
	w.log.fill(1, w.clock.Add(-7*time.Second))
	w.log.fill(1, w.clock.Add(-2*time.Second))
	r := w.run()
	if !strings.HasPrefix(r.Disorder["1001"], "at most 7 seconds") {
		t.Errorf("%q", r.Disorder)
	}
	w.run()
	if w.state().Scan["1001"].Late != 7 {
		t.Error("forgotten")
	}
	_, err := findStart(context.Background(), w.mon.client(w.ch.Host, 100).rekor, w.ch, w.rec.Logs, nil, "k", w.clock.Add(time.Second), "a test", func() time.Time { return w.clock })
	if err == nil || !strings.Contains(err.Error(), "in the future") {
		t.Errorf("%v", err)
	}
}

// An entry in the scan that does not verify is passed over as one that is
// not served, and can't be acknowledged.
func TestUnverifiedInScan(t *testing.T) {
	w := newWorld(t, "staging")
	bad := int64(len(w.log.active().entries))
	w.log.fill(12, w.clock)
	w.log.breakSETOf[bad] = true
	r := w.run()
	w.open(r, classUnverified)
	if r.Behind != 0 {
		t.Errorf("%+v", r)
	}
	w.rec.Acks = []acknowledgment{w.span(bad, bad)}
	r = w.run()
	w.open(r, classUnverified)
	if !contains(r.Warnings, w.ch.Acknowledged+" names a range of tree 1001 that stands for no entry") {
		t.Errorf("%q", r.Warnings)
	}
}

// A thief's entry that the owner acknowledged is not what a pending row is
// held to.
func TestAcknowledgedFirstEntry(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		at := w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock)
		w.submit(&s)
		w.open(w.run(), classSecond)
		w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(s.payload), Finding: classSecond}}
		w.open(w.run())
	})
}

// The evidence of a start is of the tree that the log shows now, and an
// ended shard of the log is the one that the file names.
func TestStartIsOfThisLog(t *testing.T) {
	setup := func(t *testing.T) *world {
		w := newWorld(t, "staging")
		w.log.addShard(1002)
		w.log.fill(20, t0.Add(100*time.Hour))
		w.clock = t0.Add(101 * time.Hour)
		k, err := findStart(context.Background(), w.mon.client(w.ch.Host, 1000).rekor, w.ch, w.rec.Logs, nil, w.keyID(), t0.Add(90*time.Hour), "a test", func() time.Time { return w.clock })
		if err != nil {
			t.Fatal(err)
		}
		if !k.Shards[0].Ended {
			t.Fatalf("%+v", k.Shards)
		}
		w.rec.Start = &startFile{Keys: []keyStart{*k}}
		if err := w.rec.Start.check(w.ch, w.rec.Logs); err != nil {
			t.Fatal(err)
		}
		w.store.docs = map[string][]byte{}
		w.mon.Admin.Bootstrap = true
		return w
	}
	w := setup(t)
	w.open(w.run())
	w.mon.Admin = admin{}
	w.open(w.run())
	// It is proven with the scan's requests, not with what the searches left.
	w.log.alsoNames = w.foreign(100)
	w.limit(func(l *limits) { l.SearchRequests = 6 })
	if r := w.run(); r.Behind != 0 || len(r.Open) != 1 || !contains(r.Open, classIncomplete+": 80 entries") {
		t.Errorf("%+v", r)
	}

	w = setup(t)
	w.log.rewrite(30, w.clock)
	r := w.run()
	w.open(r, classInconsistent)
	if r.Scanned != 0 {
		t.Error("scanned a tree that is not the evidence's")
	}

	// The recorded checkpoint alone is of another tree.
	w = setup(t)
	good := *w.log.active()
	w.log.rewrite(15, w.clock)
	w.rec.Start.Keys[0].Shards[1].Checkpoint = w.log.checkpoint(1)
	*w.log.active() = good
	if err := w.rec.Start.check(w.ch, w.rec.Logs); err != nil {
		t.Fatal(err)
	}
	w.open(w.run(), classInconsistent)

	w = setup(t)
	w.rec.Start.Keys[0].Shards[0].Start--
	w.open(w.run(), classNoStart)
}

// ---- other channels' keys, and acknowledged commits ----------------------------------------

func TestOtherChannelsKeys(t *testing.T) {
	w := newWorld(t, "staging")
	b := newKey(t)
	k, _ := parseKey(b64(spkiOf(b)))
	s := w.approve(1) // over there it is approved; here it is not
	approved := w.rec.Rows[0]
	w.rec.Rows = nil
	approved.KeyID = k.ID
	other := &channelRecord{Keys: []manifestKey{k}, Rows: []row{approved}}
	w.src.rec.Channels["prod"] = other
	w.open(w.run())
	sig := signDSSE(t, b, s.payload)
	w.log.add(dsseBody(sha(s.payload), sig, pemOf(b)), w.clock)
	x := []byte("x")
	w.log.add(recordBody("hashedrekord", hashOf(sha(x)), signDER(t, b, x), pemOf(b)), w.clock)
	w.open(w.run())
	if got := all(w.mail.got); !strings.Contains(got, "approved manifest of serial 1 of another channel") || !strings.Contains(got, classForgeable) {
		t.Errorf("%s", got)
	}
	w.log.add(dsseBody(sha(x), signDSSE(t, b, x), certOf(t, b)), w.clock)
	r := w.run()
	w.open(r, classElsewhere)
	if !strings.Contains(r.Open[0], "another channel's") {
		t.Errorf("%q", r.Open)
	}
	// Its record can't be read: nothing new is said.
	w.src.rec.Channels["prod"] = &channelRecord{Err: errors.New("x")}
	w.open(w.run(), classElsewhere)
}

// Only the whole ID with its index counts, as the reason of a commit.
func TestBurnedNeedsBoth(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		at := w.unknown(pemOf(w.key))
		w.rec.Burned = map[string]int64{w.log.id(at): at + 1}
		w.open(w.run(), classUnknown)
		w.rec.Burned = map[string]int64{w.log.id(at): at}
		w.open(w.run(), classUnknown) // an alarm that was raised needs the owner
	})
	if got := burnedEntry.FindAllStringSubmatch(fmt.Sprintf("entry %s (index 7); entry %s; entry %s (index 8)", strings.Repeat("a", 80), strings.Repeat("b", 80), strings.Repeat("c", 64)), -1); len(got) != 1 {
		t.Errorf("%q", got)
	}
}
