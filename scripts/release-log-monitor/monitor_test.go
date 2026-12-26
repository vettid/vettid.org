package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/transparency-dev/merkle/rfc6962"
	"github.com/transparency-dev/merkle/testonly"
)

func both(t *testing.T, f func(t *testing.T, w *world)) {
	for _, name := range []string{"staging", "prod"} {
		t.Run(name, func(t *testing.T) { f(t, newWorld(t, name)) })
	}
}

// Nothing of ours in the log: clean, and the output says what was looked at
// and that nothing shows the index works yet.
func TestNoRowsYet(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		r := w.run()
		w.open(r)
		if len(w.mail.got) != 0 || !r.Heartbeat || len(r.Checked) < 2 || !contains(r.Warnings, "no row's entry is in the log yet") || exitCode([]*report{r}) != 0 {
			t.Fatalf("%+v %q", r, classesOf(w.mail.got))
		}
	})
}

// No pinned key: no alarm, no heartbeat, and no exit code of a good run,
// since it looked at nothing.
func TestNoKeys(t *testing.T) {
	w := newWorld(t, "prod")
	s := w.state()
	s.Keys = nil
	w.store.docs["prod"] = jsonOf(s)
	w.heart.beats = nil
	w.rec.Keys = nil
	before := w.log.calls["/api/v1/index/retrieve"]
	r := w.run()
	w.open(r)
	if r.Heartbeat || len(w.heart.beats) > 0 || len(r.Checked) != 0 || !contains(r.Unchecked, "the log rekor.sigstore.dev: lib/config.ts pins no manifest key") || w.log.calls["/api/v1/index/retrieve"] != before || exitCode([]*report{r}) != 3 {
		t.Fatalf("%+v", r)
	}
}

// The whole life of an approved serial raises no alarm: one notice for its
// entry, whatever state the row is in, and none again later.
func TestApprovedSerial(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		w.open(w.run())
		w.submit(&s)
		r := w.run()
		w.open(r)
		if got := classesOf(w.mail.got); len(got) != 1 || got[0] != classEntry || len(w.phone.got) != 0 {
			t.Fatalf("notices %q, phone %q", got, classesOf(w.phone.got))
		}
		for _, part := range []string{w.ch.Name, w.ch.Host, w.log.id(s.index), "dsse", sha(s.payload), "serial 41"} {
			if !strings.Contains(w.mail.got[0].Title+w.mail.got[0].Body, part) {
				t.Errorf("the notice lacks %q: %s", part, w.mail.got[0].Body)
			}
		}
		row := w.complete(s)
		w.open(w.run())
		row.Sig = s.sig
		r = w.run()
		w.open(r)
		if len(w.mail.got) != 1 || !contains(r.Checked, "the entries of 1 logged rows") || contains(r.Warnings, "no row's entry") {
			t.Fatalf("%q %+v", classesOf(w.mail.got), r)
		}
	})
}

func TestUnknownManifest(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte(`{"v":1,"serial":666}`)
		at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
		w.open(w.run(), classUnknown)
		if !contains(classesOf(w.mail.got), classEntry) || w.phone.got[0].Severity != sevAlarm || !strings.HasPrefix(w.phone.got[0].Title, "ALARM") {
			t.Errorf("mail %q phone %+v", classesOf(w.mail.got), w.phone.got[0])
		}
		// It does not repeat within a day, and does after one.
		n := len(w.phone.got)
		w.open(w.run(), classUnknown)
		if len(w.phone.got) != n {
			t.Error("sent again within the day")
		}
		w.clock = w.clock.Add(remind)
		w.open(w.run(), classUnknown)
		if len(w.phone.got) != n+1 {
			t.Error("not sent again after a day")
		}
		// A row that appears later does not make it approved.
		w.rec.Rows = append(w.rec.Rows, row{Serial: 666, State: "pending", KeyID: w.keyID(), ManifestSHA256: sha(p)})
		w.open(w.run(), classUnknown)
		// Only the owner's acknowledgment ends it, and only one that is true.
		w.rec.Rows = nil
		w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at + 1, PayloadSHA256: sha(p), Finding: classUnknown}}
		w.open(w.run(), classUnknown, classAck)
		w.rec.Acks[0].LogIndex = at
		w.rec.Acks[0].Finding = classSecond
		w.open(w.run(), classUnknown)
		w.rec.Acks[0].Finding = classUnknown
		w.open(w.run())
		w.open(w.run())
	})
}

// The wrong key in a certificate: only a scan finds it.
func TestCertificate(t *testing.T) {
	for name, want := range map[string][]string{"staging": {classUnknown}, "prod": nil} {
		w := newWorld(t, name)
		p := []byte("x")
		w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), certOf(t, w.key)), w.clock.Add(-time.Hour))
		w.open(w.run(), want...) // and no index gap: the index is not expected to name it
	}
}

func TestAbandonedRow(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		// Never submitted: any entry is unknown.
		s := w.approve(41)
		w.rec.Rows[0].State = "abandoned"
		w.submit(&s)
		w.open(w.run(), classUnknown)
	})
	both(t, func(t *testing.T, w *world) {
		// Submitted without an answer: its own late entry, in either form, is
		// a notice that names the row; another signature is unknown.
		s := w.approve(41)
		r := &w.rec.Rows[0]
		r.State, r.DsseSig, r.Submitted, r.SigSHA256 = "abandoned", s.envelope, &w.clock, sha(s.sig)
		if err := r.check(w.ch); err != nil {
			t.Fatal(err)
		}
		w.submit(&s)
		w.log.add(dsseBody(sha(s.payload), otherForm(t, s.envelope), pemOf(w.key)), w.clock)
		w.open(w.run())
		if len(w.mail.got) != 2 || !strings.Contains(w.mail.got[0].Body, "the late entry of serial 41") {
			t.Fatalf("%q", classesOf(w.mail.got))
		}
		r.SecondEntryID = w.log.id(w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock))
		w.open(w.run(), classUnknown)
	})
}

// The log can't be asked for an acknowledged entry: the list is not wrong.
func TestAcknowledgedUnanswered(t *testing.T) {
	w := newWorld(t, "prod")
	p := []byte("x")
	at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classUnknown}}
	w.log.down[""] = 503
	w.open(w.run())
	w.log.down = map[string]int{}
	w.open(w.run())
}

func TestSecondSignature(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.open(w.run())
		// The row's own signature again, in either form: notices.
		w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
		w.log.add(dsseBody(sha(s.payload), otherForm(t, s.envelope), pemOf(w.key)), w.clock)
		w.open(w.run())
		if len(w.mail.got) != 3 || !strings.Contains(w.mail.got[2].Body, "another entry of the envelope of serial 41") {
			t.Fatalf("%q", classesOf(w.mail.got))
		}
		at := w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock)
		w.open(w.run(), classSecond)
		// Naming it in the row silences nothing.
		w.rec.Rows[0].SecondEntryID = w.log.id(at)
		w.open(w.run(), classSecond)
		if !strings.Contains(strings.Join(w.run().Open, ""), "second_entry_id") {
			t.Error("the alarm does not say that the row names it")
		}
	})
}

// While the row is pending, its first entry's signature is the one expected.
func TestSecondSignatureWhilePending(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		w.submit(&s)
		w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock)
		w.open(w.run(), classSecond)
	})
	both(t, func(t *testing.T, w *world) {
		// The thief's came first: once the row says which is approved, it is the
		// other that alarms.
		s := w.approve(41)
		w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), pemOf(w.key)), w.clock)
		w.submit(&s)
		w.complete(s)
		r := w.run()
		w.open(r, classSecond)
		if !strings.Contains(r.Open[0], "(index 9,") && !strings.Contains(r.Open[0], w.log.id(s.index-1)) {
			t.Errorf("the wrong entry: %q", r.Open)
		}
	})
}

// Another manifest key of the channel than the row names is not approved.
func TestOtherKeyOfTheChannel(t *testing.T) {
	w := newWorld(t, "prod")
	b := newKey(t)
	k, _ := parseKey(b64(spkiOf(b)))
	w.rec.Keys = append(w.rec.Keys, k)
	s := w.approve(1)
	w.log.add(dsseBody(sha(s.payload), signDSSE(t, b, s.payload), pemOf(b)), w.clock)
	w.open(w.run(), classSecond)
	if !contains(classesOf(w.mail.got), classKeySet) {
		t.Errorf("no notice of the new key: %q", classesOf(w.mail.got))
	}
}

func TestKeyUsedElsewhere(t *testing.T) {
	for _, kind := range []string{"rekord", "cose"} {
		both(t, func(t *testing.T, w *world) {
			sig := signDER(t, w.key, []byte("an artifact"))
			body := recordBody(kind, hashOf(sha([]byte("an artifact"))), sig, pemOf(w.key))
			if kind == "cose" {
				body = jsonOf(m{"kind": "cose", "apiVersion": "0.0.1", "spec": m{"publicKey": b64(pemOf(w.key)), "data": m{"payloadHash": hashOf(sha(nil))}}})
			}
			w.log.add(body, w.clock)
			w.open(w.run(), classElsewhere)
		})
	}
	both(t, func(t *testing.T, w *world) {
		w.log.add(jsonOf(m{"kind": "intoto", "apiVersion": "0.0.1", "spec": m{"publicKey": b64(pemOf(w.key)), "content": m{"hash": hashOf(sha(nil)), "payloadHash": hashOf(sha([]byte("x")))}}}), w.clock)
		w.open(w.run(), classElsewhere)
	})
}

// Every known signature of the key, in both forms, as an entry of any kind
// and digest: reports, in one message a run, and no alarm.
func TestReplayed(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		published := w.published(41)
		canary := w.approve(42)
		w.submit(&canary)
		w.complete(canary).Unserved = true // its sig is known only by its hash
		pending := w.approve(43)
		w.submit(&pending)
		old := rawSig(t, signDER(t, w.key, []byte("a manifest from before the cutover")))
		form, _ := formRaw(old)
		w.src.rec.Served[form] = "the history"
		w.open(w.run())
		n := len(w.mail.got)
		count := 0
		for i, sig := range [][]byte{derOf(published.sig), published.envelope, derOf(canary.sig), canary.envelope, pending.envelope, derOf(old)} {
			for _, x := range [][]byte{sig, otherForm(t, sig)} {
				w.log.add(recordBody("rekord", hashOf(sha([]byte{byte(i)})), x, pemOf(w.key)), w.clock)
				w.log.add(recordBody("hashedrekord", m{"algorithm": "sha512", "value": strings.Repeat("ab", 64)}, x, pemOf(w.key)), w.clock)
				count += 2
			}
		}
		r := w.run()
		w.open(r)
		if got := w.mail.got[n:]; len(got) != 1 || got[0].Severity != sevReport || !strings.Contains(got[0].Title, "replayed: 24") || count != 24 {
			t.Fatalf("%q", classesOf(got))
		}
		w.run()
		if len(w.mail.got) != n+1 {
			t.Error("told again")
		}
	})
}

// Our envelope as an intoto 0.0.1 entry, whose body has no signature.
func TestEnvelopeAsIntoto(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		var v any
		_ = json.Unmarshal(w.log.active().entries[s.index].body, &v)
		body := func(envelope string) []byte {
			return jsonOf(m{"kind": "intoto", "apiVersion": "0.0.1", "spec": m{"publicKey": b64(pemOf(w.key)), "content": m{"hash": hashOf(envelope), "payloadHash": hashOf(sha(s.payload))}}})
		}
		w.log.add(body(text(v, "spec", "envelopeHash", "value")), w.clock)
		w.log.add(body(sha([]byte("another layout"))), w.clock)
		w.open(w.run())
		if got := classesOf(w.mail.got); !contains(got, classReplayed) || len(got) != 3 {
			t.Fatalf("%q", got)
		}
	})
}

func TestForgeable(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.add(recordBody("hashedrekord", hashOf(sha([]byte("x"))), signDER(t, w.key, []byte("x")), pemOf(w.key)), w.clock)
		w.log.add(recordBody("hashedrekord", hashOf(sha([]byte("y"))), signDER(t, w.key, []byte("y")), pemOf(w.key)), w.clock)
		w.open(w.run())
		if got := w.mail.got; len(got) != 1 || !strings.Contains(got[0].Title, "forgeable: 2") {
			t.Fatalf("%q", classesOf(got))
		}
	})
}

// Our key in another's entry, not as its verifier: a report.
func TestMentioned(t *testing.T) {
	w := newWorld(t, "staging")
	other := newKey(t)
	body := recordBody("rekord", hashOf(sha([]byte("x"))), signDER(t, other, []byte("x")), append(certOf(t, other), pemOf(w.key)...))
	w.log.add(body, w.clock)
	w.open(w.run())
	if got := w.mail.got; len(got) != 1 || !strings.Contains(got[0].Title, classMention) {
		t.Fatalf("%q", classesOf(got))
	}
}

// Another's entry over our approved manifest is nothing of ours.
func TestOthersEntries(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		other := newKey(t)
		w.log.add(dsseBody(sha(s.payload), signDSSE(t, other, s.payload), pemOf(other)), w.clock)
		w.log.add(recordBody("hashedrekord", hashOf(sha(w.rec.Keys[0].pem())), signDER(t, other, w.rec.Keys[0].pem()), pemOf(other)), w.clock)
		w.open(w.run())
		if len(w.mail.got) != 1 {
			t.Fatalf("%q", classesOf(w.mail.got))
		}
	})
}

func TestStalePending(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		// The row alone, however old, trips nothing.
		w.clock = w.clock.Add(30 * 24 * time.Hour)
		w.open(w.run())
		w.submit(&s)
		w.clock = w.clock.Add(stalePending - 2*time.Hour)
		w.open(w.run())
		w.clock = w.clock.Add(2 * time.Hour)
		r := w.run()
		w.open(r, classStalePending)
		if w.phone.got[0].Severity != sevLow {
			t.Errorf("%+v", w.phone.got[0])
		}
		w.complete(s).Unserved = true
		w.open(w.run())
		if !contains(classesOf(w.mail.got), classStalePending+" (over)") {
			t.Errorf("%q", classesOf(w.mail.got))
		}
	})
}

func TestUnpublished(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		w.submit(&s)
		row := w.complete(s)
		w.clock = w.clock.Add(unpublishedAfter - 2*time.Hour)
		w.open(w.run())
		w.clock = w.clock.Add(2 * time.Hour)
		w.open(w.run(), classUnpublished)
		row.Unserved = true
		w.open(w.run())
		row.Unserved, row.Sig = false, s.sig
		w.open(w.run())
	})
}

func TestMissingEntry(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.open(w.run())
		w.log.hideIndex[s.index] = true
		w.open(w.run(), classMissing)
		// No answer is not "it is back".
		w.log.down["/api/v1/log/entries/retrieve"] = 503
		w.open(w.run(), classMissing)
		w.log.down = map[string]int{}
		w.log.hideIndex = map[int64]bool{}
		w.open(w.run())
		// No longer verifies.
		w.log.breakSETOf[s.index] = true
		w.open(w.run(), classMissing)
		delete(w.log.breakSETOf, s.index)
		// Not the entry the row describes.
		w.rec.Rows[0].LogIndex++
		w.open(w.run(), classMissing)
		w.rec.Rows[0].LogIndex--
		w.rec.Rows[0].IntegratedTime = w.rec.Rows[0].IntegratedTime.Add(time.Second)
		w.open(w.run(), classMissing)
	})
}

// A log that gives no answer: no entry is "missing", nothing is cleared,
// and after three runs it is an alarm.
func TestUnavailable(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		w.open(w.run())
		before := w.state()
		w.log.down[""] = 503
		w.heart.beats = nil
		for i := range 2 {
			r := w.run()
			w.open(r)
			if r.Heartbeat || len(r.Checked) > 0 || len(r.Unchecked) == 0 {
				t.Fatalf("run %d looks healthy: %+v", i, r)
			}
		}
		w.open(w.run(), classUnavailable)
		if string(w.state().Pin) != string(before.Pin) || len(w.heart.beats) > 0 {
			t.Error("the pin moved, or a heartbeat was put, without an answer")
		}
		w.log.down = map[string]int{}
		w.open(w.run())
	})
}

func TestIndexUnreachable(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		w.open(w.run())
		w.log.down["/api/v1/index/retrieve"] = 500
		r := w.run()
		w.open(r)
		if r.Heartbeat || len(r.Checked) == 0 {
			t.Errorf("a heartbeat without the search: %+v", r)
		}
		w.open(w.run())
		w.open(w.run(), classUnavailable)
		w.log.down = map[string]int{}
		w.open(w.run())
		// Gone, as in Rekor v2: at once.
		w.log.down["/api/v1/index/retrieve"] = 404
		w.open(w.run(), classUnavailable)
	})
}

// A log that takes every attempt's whole time counts as one without an answer.
func TestLogHangs(t *testing.T) {
	w := newWorld(t, "prod")
	hang := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
		case <-hang:
		}
	}))
	defer srv.Close()
	defer close(hang)
	w.mon.Base = func(string) string { return srv.URL }
	l := defaults
	l.AttemptTime = 20 * time.Millisecond
	w.mon.Limits = &l
	w.open(w.run())
	w.open(w.run())
	w.open(w.run(), classUnavailable)
}

// The rows' entries alone get no answer.
func TestRowsUnanswered(t *testing.T) {
	w := newWorld(t, "prod")
	w.published(41)
	w.open(w.run())
	w.log.down["/api/v1/log/entries/retrieve"] = 503
	for range 2 {
		if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "the entries of the record's rows") {
			t.Fatalf("%+v", r)
		}
	}
	w.open(w.run(), classUnavailable)
}

func TestIndexGap(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		leaf := leafOf(w.log.id(s.index))
		w.log.unindexed[leaf] = true
		w.open(w.runNow(context.Background())) // within the index's ten minutes
		r := w.run()
		w.open(r, classIndexGap)
		if says := strings.Contains(r.Open[0], "a full scan has to be added"); says != (w.ch.Name == "prod") {
			t.Errorf("%q", r.Open)
		}
		// A search without an answer does not clear it.
		w.log.down["/api/v1/index/retrieve"] = 503
		w.open(w.run(), classIndexGap)
		w.log.down = map[string]int{}
		w.log.unindexed = map[string]bool{}
		w.open(w.run())
	})
	// The scan finds what the index leaves out.
	w := newWorld(t, "staging")
	p := []byte("x")
	at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.log.unindexed[leafOf(w.log.id(at))] = true
	w.open(w.run(), classUnknown, classIndexGap)
	w.log.down["/api/v1/index/retrieve"] = 503
	w.open(w.run(), classUnknown, classIndexGap)
}

// The index names an entry that the log does not return, or something that
// is no entry ID.
func TestIndexNamesNothing(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.alsoNames = []string{"00000000000003e9" + strings.Repeat("ab", 32)}
		w.open(w.run(), classUnverified)
		w.log.alsoNames = []string{"nonsense"}
		w.open(w.run(), classUnverified, classUnavailable)
		w.log.alsoNames = nil
		w.open(w.run())
	})
}

func TestUnverifiedEntry(t *testing.T) {
	w := newWorld(t, "prod")
	p := []byte("x")
	at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.log.breakSETOf[at] = true
	r := w.run()
	w.open(r, classUnverified)
	if len(w.state().Items) != 0 {
		t.Error("an entry that does not verify was kept")
	}
	// An acknowledgment does not cover an answer that may be forged.
	if slices.Contains(acknowledgeable, classUnverified) || slices.Contains(acknowledgeable, classInconsistent) {
		t.Error("acknowledgeable")
	}
}

// More entries than a run's requests: an alarm, and the rest carries over.
func TestSearchCap(t *testing.T) {
	w := newWorld(t, "prod")
	other := newKey(t)
	var ids []string
	for range 40 { // real ones, of others: remembered, so not asked for again
		ids = append(ids, w.log.id(w.log.add(recordBody("hashedrekord", hashOf(sha(randomBytes(4))), signDER(t, other, nil), pemOf(other)), w.clock)))
	}
	w.log.alsoNames = ids
	w.open(w.run())
	if n := len(w.state().Others) / 32; n != 40 {
		t.Fatalf("%d remembered", n)
	}
	before := w.log.calls["/api/v1/log/entries/retrieve"]
	w.open(w.run())
	if n := w.log.calls["/api/v1/log/entries/retrieve"] - before; n != 0 {
		t.Errorf("%d requests for entries already known", n)
	}

	c := &channelRun{m: w.mon, ch: w.ch, s: newState("prod"), r: &report{}, rec: w.rec, now: w.clock, done: map[string]bool{}}
	c.client = w.mon.client(w.ch.Host, 3)
	var err error
	if c.view, err = readLog(context.Background(), c.client, w.ch, w.rec.Logs, func(string) string { return "" }, w.mon.Now); err != nil {
		t.Fatal(err)
	}
	if left, err := c.fetch(context.Background(), ids, func(string) {}); left != 20 || !ends(err) || len(c.s.Others) != 20*32 {
		t.Errorf("%d left (%v), %d taken", left, err, len(c.s.Others)/32)
	}
}

func TestInconsistentLog(t *testing.T) {
	for name, change := range map[string]func(w *world){
		"shrinks": func(w *world) { w.log.rewrite(2, w.clock) },
		"forks":   func(w *world) { w.log.rewrite(60, w.clock) },
	} {
		t.Run(name, func(t *testing.T) {
			both(t, func(t *testing.T, w *world) {
				w.open(w.run())
				before := w.state()
				change(w)
				r := w.runNow(context.Background())
				w.open(r, classInconsistent)
				w.open(w.run(), classInconsistent) // every run, until the owner clears it
				s := w.state()
				if string(s.Pin) != string(before.Pin) {
					t.Error("the pin moved")
				}
				if w.ch.Scan && s.Scan["1001"].To != before.Scan["1001"].To {
					t.Error("the scan went on in a log that contradicts itself")
				}
				p := s.loadedPin().State
				w.mon.Admin.Pin.ResetPin = "1:" + p.RootHash
				if r := w.run(); r.Error == "" {
					t.Error("a reset of another checkpoint was taken")
				}
				w.mon.Admin.Pin.ResetPin = itoa(p.TreeSize) + ":" + p.RootHash
				w.run()
				w.mon.Admin = admin{}
				w.open(w.run())
			})
		})
	}
}

// The checkpoint in the served document binds a run whose state was rolled
// back or begun again.
func TestServedCheckpoint(t *testing.T) {
	w := newWorld(t, "prod")
	w.rec.ServedCheckpoint, w.rec.ServedAt = w.log.checkpoint(0), w.clock
	w.open(w.run())
	w.log.rewrite(60, w.clock)
	w.store.docs = map[string][]byte{}
	w.mon.Admin.Bootstrap = true
	if r := w.run(); r.Error == "" || w.store.docs["prod"] != nil {
		t.Fatalf("a bootstrap on a log that contradicts the served document: %+v", r)
	}
}

func TestStaleLog(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.runNow(context.Background())
		w.open(w.runNow(context.Background()), classStale)
		w.open(w.run())
	})
}

func TestShardChange(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		w.open(w.run())
		w.log.fill(4, w.clock) // the old shard's tail, not read yet
		w.log.addShard(1002)
		p := []byte("x")
		w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
		w.open(w.run(), classShard, classUnknown) // the search goes on
		w.mon.Admin.Pin.AcceptShard = "1003"
		if r := w.run(); r.Error == "" {
			t.Error("another shard than the log's was accepted")
		}
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		r := w.run()
		w.open(r, classUnknown)
		if w.ch.Scan {
			s := w.state()
			if s.Scan["1001"].To != uint64(len(w.log.shards[0].entries)) || s.Scan["1002"].To != uint64(len(w.log.shards[1].entries)) || r.Behind != 0 {
				t.Errorf("the tail or the new shard was not read: %+v %+v", s.Scan["1001"], s.Scan["1002"])
			}
		}
	})
}

// An inactive shard is frozen: one that says something else later is a fork.
func TestFrozenShard(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.addShard(1002)
		w.log.fill(1, w.clock)
		w.run()
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run())
		// The active shard goes on as before: only the old one differs.
		old, active := w.log.shards[0], w.log.shards[1]
		w.log.shards = []*fakeShard{old}
		w.log.rewrite(len(old.entries), w.clock)
		w.log.shards = append(w.log.shards, active)
		r := w.run()
		if !contains(r.Open, classInconsistent+": "+w.ch.Host+": tree 1001 ended at") {
			t.Fatalf("%q", r.Open)
		}
		if w.ch.Scan && r.Scanned != 0 {
			t.Error("the scan went on")
		}
	})
}

// Entries of a tree that is not the one the log shows as its own, each with
// a good proof under a checkpoint the log signed.
func TestEntriesOfAnotherTree(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		fork := &fakeShard{tree: w.log.active().tree, merkle: testonly.New(rfc6962.DefaultHasher)}
		for i, e := range w.log.active().entries {
			if i == 0 {
				e.body = []byte("{}")
			}
			fork.entries = append(fork.entries, e)
			fork.merkle.AppendData(e.body)
		}
		w.log.fork = fork
		r := w.run()
		if !contains(r.Open, classMissing) || !contains(r.Open, classInconsistent) || len(w.state().Items) != 0 || w.ch.Scan && r.Scanned != 0 {
			t.Fatalf("%q", r.Open)
		}
	})
}

// ---- the scan ----------------------------------------------------------------------

func TestScanCarriesOver(t *testing.T) {
	w := newWorld(t, "staging")
	w.log.fill(200, w.clock)
	w.mon.ScanRequests = 3
	r := w.run()
	w.open(r)
	if r.Scanned != 30 || r.Behind != 173 || !contains(r.Unchecked, "the scan: 173 entries are still to be read") {
		t.Fatalf("%+v", r)
	}
	to := w.state().Scan["1001"].To
	w.run()
	if got := w.state().Scan["1001"].To; got != to+30 {
		t.Errorf("read to %d after %d", got, to)
	}
	w.mon.ScanRequests = 0
	if r = w.run(); r.Behind != 0 || w.state().LastWhole != w.clock {
		t.Errorf("%+v", r)
	}
}

func TestScanLag(t *testing.T) {
	w := newWorld(t, "staging")
	s := w.state()
	s.LagRuns = lagRuns - 1
	w.store.docs["staging"] = jsonOf(s)
	// One run that keeps up starts the count over.
	w.open(w.run())
	if w.state().LagRuns != 0 {
		t.Fatal("a run that kept up counts")
	}
	w.log.fill(scanLag+100, w.clock)
	w.mon.ScanRequests = 1
	w.open(w.run())
	w.open(w.run())
	w.open(w.run(), classScanLag)
	// An unanswered run neither clears it nor counts.
	w.log.down[""] = 503
	w.open(w.run(), classScanLag)
	w.log.down = map[string]int{}
	w.mon.ScanRequests = 20
	w.open(w.run())
}

// An entry the log leaves out of its answer: the scan says so at once, goes
// on behind it, and asks for it again in every run.
func TestScanGap(t *testing.T) {
	w := newWorld(t, "staging")
	from := w.state().Scan["1001"].To
	w.log.fill(12, w.clock)
	p := []byte("x")
	gap := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), certOf(t, w.key)), w.clock)
	w.log.fill(17, w.clock)
	if gap != int64(from)+12 {
		t.Fatal(gap)
	}
	w.log.hideIndex[gap] = true
	r := w.run()
	w.open(r, classUnserved)
	if to := w.state().Scan["1001"].To; to < from+30 || r.Behind != 0 || !r.Heartbeat {
		t.Fatalf("read to %d from %d: %+v", to, from, r)
	}
	n := len(w.phone.got)
	w.open(w.run(), classUnserved)
	if len(w.phone.got) != n {
		t.Error("the same gap was sent twice")
	}
	w.log.hideIndex = map[int64]bool{}
	w.open(w.run(), classUnknown)
	if len(w.state().Holes) != 0 {
		t.Error("still a hole")
	}
}

// A run stopped in the middle keeps what it verified, is no healthy run, and
// counts as no failure of the log.
func TestInterruptedRun(t *testing.T) {
	w := newWorld(t, "staging")
	from := w.state().Scan["1001"].To
	w.log.fill(100, w.clock)
	p := []byte("x")
	w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), certOf(t, w.key)), w.clock)
	ctx, stop := context.WithCancel(context.Background())
	n := 0
	w.log.onRetrieve = func() {
		if n++; n == 4 {
			stop()
		}
	}
	w.clock = w.clock.Add(time.Hour)
	w.heart.beats = nil
	r := w.runNow(ctx)
	s := w.state()
	if r.Error == "" || len(w.heart.beats) > 0 || s.Scan["1001"].To != from+30 || s.LogFailures != 0 {
		t.Fatalf("%+v; read to %d from %d; %d failures", r, s.Scan["1001"].To, from, s.LogFailures)
	}
	w.log.mu.Lock() // the stopped request may still be being answered
	w.log.onRetrieve = nil
	w.log.mu.Unlock()
	w.open(w.run(), classUnknown)
}

// A scan's start: none is an alarm; one that moves back, or a new key, makes
// the scan begin there.
func TestScanStart(t *testing.T) {
	w := newWorld(t, "staging")
	start := w.rec.Start
	w.rec.Start = nil
	r := w.run()
	w.open(r, classNoStart)
	w.rec.Start = start
	w.open(w.run())

	b := newKey(t)
	p := []byte("x")
	w.log.add(dsseBody(sha(p), signDSSE(t, b, p), certOf(t, b)), w.clock)
	w.open(w.run()) // read already, before the key was pinned
	k, _ := parseKey(b64(spkiOf(b)))
	w.rec.Keys = append(w.rec.Keys, k)
	w.open(w.run(), classNoStart)
	w.rec.Start = &startFile{Keys: []keyStart{{KeyID: w.keyID()}, {KeyID: k.ID}}}
	w.open(w.run(), classUnknown)
}

func TestFindStart(t *testing.T) {
	w := newWorld(t, "staging")
	l := newFakeLog(t, w.ch.Host)
	created := t0
	T := t0.Add(-startMargin)
	l.shards[0].tree = 7
	l.fill(20, T.Add(-48*time.Hour)) // a shard that ended before T
	l.addShard(8)
	for i := range 101 { // T falls into this one, at index 57
		l.fill(1, T.Add(time.Duration(i-57)*time.Minute))
	}
	l.addShard(9) // one begun after T
	l.fill(3, T.Add(72*time.Hour))
	w.mon.Base = func(string) string { return l.srv.URL }
	find := func(created time.Time) *keyStart {
		k, err := findStart(context.Background(), w.mon.client(w.ch.Host, 1000).rekor, w.ch, l.logs(), "k", created, "a test", func() time.Time { return t0.Add(2000 * time.Hour) })
		if err != nil {
			t.Fatal(err)
		}
		return k
	}
	k := find(created)
	s := k.Shards
	if len(s) != 3 || !s[0].Ended || s[0].Start != 20 || s[1].Start != 57 || s[1].Offset != 20 || s[2].Start != 0 || s[2].Ended || !k.T.Equal(T) {
		t.Fatalf("%+v", s)
	}
	check := func(k *keyStart) error { return (&startFile{Keys: []keyStart{*k}}).check(w.ch, l.logs()) }
	if err := check(k); err != nil {
		t.Fatal(err)
	}
	for name, change := range map[string]func(k *keyStart){
		"later start":     func(k *keyStart) { k.Shards[1].Start++ },
		"earlier start":   func(k *keyStart) { k.Shards[1].Start-- },
		"shard skipped":   func(k *keyStart) { k.Shards[1].Ended, k.Shards[1].Start = true, 101 },
		"no evidence":     func(k *keyStart) { k.Shards[1].Probes = nil },
		"T too late":      func(k *keyStart) { k.T = k.T.Add(time.Hour) },
		"key is older":    func(k *keyStart) { k.Created = k.Created.Add(-time.Hour) },
		"T moved":         func(k *keyStart) { k.T, k.Created = k.T.Add(time.Hour), k.Created.Add(time.Hour) },
		"another tree":    func(k *keyStart) { k.Shards[1].TreeID = "9" },
		"another offset":  func(k *keyStart) { k.Shards[1].Offset++ },
		"a probe's index": func(k *keyStart) { k.Shards[1].Probes[3].Index++ },
	} {
		bad := find(created)
		change(bad)
		if check(bad) == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// All before T in the active shard: it starts at its end.
	if s := find(t0.Add(1000 * time.Hour)).Shards[2]; s.Start != 3 || s.Ended {
		t.Errorf("%+v", s)
	}
	w.rec.Logs, w.rec.Start.Keys[0].Shards = l.logs(), find(created).Shards
	w.log, w.store.docs, w.mon.Admin.Bootstrap = l, map[string][]byte{}, true
	w.clock = t0.Add(80 * time.Hour)
	if r := w.runNow(context.Background()); r.Scanned != 101-57+3 || r.Behind != 0 {
		t.Errorf("%+v", r)
	}
	// A shard that the start names and the log no longer lists.
	w.mon.Admin = admin{}
	l.shards[0].tree = 77
	w.open(w.run(), classShard)
}

// ---- the record --------------------------------------------------------------------

// An approved row that lands on master, with its entry, during the run.
func TestRowLandsDuringTheRun(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.approve(41)
		rows := w.rec.Rows
		w.rec.Rows = nil
		w.src.loads = 0
		w.src.on = func(n int, _ *fakeSource) {
			if n == 2 {
				w.rec.Rows = rows
			}
		}
		w.submit(&s)
		w.open(w.run())
	})
}

// An entry that is logged after the run began is no forgery.
func TestEntryDuringTheRun(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		s := w.approve(42)
		w.src.loads = 0
		w.src.on = func(n int, _ *fakeSource) {
			if n == 1 {
				w.clock = w.clock.Add(5 * time.Minute)
			}
		}
		start := w.clock.Add(time.Hour)
		s.index = w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), start.Add(4*time.Minute))
		w.open(w.run())
		if len(w.mail.got) != 2 {
			t.Errorf("%q", classesOf(w.mail.got))
		}
	})
}

// A key pinned later is looked for in the entries that were not ours before.
func TestNewKeyInKnownEntries(t *testing.T) {
	w := newWorld(t, "prod")
	b := newKey(t)
	p := []byte("x")
	w.log.alsoNames = []string{w.log.id(w.log.add(dsseBody(sha(p), signDSSE(t, b, p), pemOf(b)), w.clock))}
	w.open(w.run())
	if len(w.state().Others) != 32 {
		t.Fatal("not remembered")
	}
	k, _ := parseKey(b64(spkiOf(b)))
	w.rec.Keys = append(w.rec.Keys, k)
	w.open(w.run(), classUnknown)
}

func TestRecordUnreadable(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte("x")
		w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
		w.open(w.run(), classUnknown)
		// No answer: nothing is cleared or concluded, no heartbeat; an alarm
		// after three runs.
		w.src.err = errDown
		for range 2 {
			if r := w.run(); r.Heartbeat || len(r.Checked) > 0 {
				t.Fatalf("%+v", r)
			}
		}
		w.open(w.run(), classUnknown, classRecord)
		w.src.err = nil
		w.open(w.run(), classUnknown)
		// Lost between the two readings: the entries found are kept, unjudged.
		q := []byte("y")
		w.log.add(dsseBody(sha(q), signDSSE(t, w.key, q), pemOf(w.key)), w.clock)
		w.src.loads = 0
		w.src.on = func(n int, s *fakeSource) {
			if s.err = nil; n == 2 {
				s.err = errDown
			}
		}
		r := w.run()
		w.open(r, classUnknown)
		if r.Heartbeat || len(w.state().Items) != 2 {
			t.Errorf("%+v", r)
		}
		w.src.on, w.src.err = nil, nil
		w.open(w.run(), classUnknown, classUnknown)
		// Content that can't be read: at once.
		w.src.rec.Channels[w.ch.Name] = &channelRecord{Err: errors.New("signed serial 3: malformed")}
		w.open(w.run(), classUnknown, classUnknown, classRecord)
		_ = at
	})
}

// A manifest of a commit that check:manifest acknowledged has no row; the
// commit's reason names its entry.
func TestBurnedEntry(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte("x")
		at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
		w.rec.Burned = map[string]int64{w.log.id(at): at}
		w.open(w.run())
		if !strings.Contains(w.mail.got[0].Body, "acknowledged commit") {
			t.Errorf("%s", w.mail.got[0].Body)
		}
	})
}

// ---- the state and the ways out -------------------------------------------------------

func TestNoState(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		good := w.store.docs[w.ch.Name]
		for _, doc := range [][]byte{nil, {}, []byte(`{"v":1}`), []byte(`{"v":1,"name":"` + w.ch.Name + `","more":1}`), append(slices.Clone(good), 'x')} {
			w.store.docs[w.ch.Name] = doc
			w.phone.got, w.heart.beats = nil, nil
			r := w.run()
			if !contains(classesOf(w.phone.got), classNoState) || r.Heartbeat || len(w.heart.beats) > 0 || string(w.store.docs[w.ch.Name]) != string(doc) || exitCode([]*report{r}) == 0 {
				t.Fatalf("state %.10q: %q %+v", doc, classesOf(w.phone.got), r)
			}
		}
		// A state that can't be read is replaced only by its name.
		w.mon.Admin.Bootstrap = true
		if r := w.run(); r.Heartbeat {
			t.Error("replaced without its hash")
		}
		w.mon.Admin.BootstrapReplaces = version(w.store.docs[w.ch.Name])
		if r := w.run(); !r.Heartbeat {
			t.Errorf("%+v", r)
		}
		if r := w.run(); r.Error == "" {
			t.Error("a good state was bootstrapped again")
		}
	})
}

// A state in which an entry was changed.
func TestStateTampered(t *testing.T) {
	w := newWorld(t, "prod")
	s := w.published(41)
	w.open(w.run())
	st := w.state()
	st.Items[w.log.id(s.index)].LogIndex++
	w.store.docs["prod"] = jsonOf(st)
	w.open(w.run(), classNoState)
}

// The state was refused: only that is said. What was found is not recorded
// as told, so the next run tells it.
func TestStateWriteFails(t *testing.T) {
	w := newWorld(t, "prod")
	p := []byte("x")
	w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.store.fail = errConflict
	w.heart.beats = nil
	r := w.run()
	if len(w.phone.got) != 1 || !strings.Contains(w.phone.got[0].Title, "state not written") || strings.Contains(all(w.phone.got), classUnknown) || r.Error == "" || len(w.heart.beats) > 0 || exitCode([]*report{r}) != 1 {
		t.Fatalf("%+v %q", r, classesOf(w.phone.got))
	}
	w.store.fail = nil
	w.open(w.run(), classUnknown)
}

// A message that one of the ways does not take is sent again on that one,
// and the run is not healthy meanwhile.
func TestDeliveryFails(t *testing.T) {
	w := newWorld(t, "prod")
	p := []byte("x")
	w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.phone.fail = errDown
	r := w.run()
	mails := len(w.mail.got)
	if r.Unsent != 1 || r.Heartbeat || mails != 2 || exitCode([]*report{r}) != 3 {
		t.Fatalf("%+v, %d mails", r, mails)
	}
	w.phone.fail = nil
	w.open(w.run(), classUnknown)
	if len(w.mail.got) != mails || len(w.phone.got) != 1 {
		t.Errorf("mail %d, phone %d", len(w.mail.got), len(w.phone.got))
	}
}

func TestFileHost(t *testing.T) {
	ctx, dir := context.Background(), t.TempDir()
	f := fileStore{dir}
	if raw, v, err := f.Load(ctx, "x"); raw != nil || v != "" || err != nil {
		t.Fatal(raw, v, err)
	}
	v, err := f.Save(ctx, "x", []byte("1"), "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.Save(ctx, "x", []byte("2"), ""); !errors.Is(err, errConflict) {
		t.Errorf("replaced a state it did not read: %v", err)
	}
	if v2, err := f.Save(ctx, "x", []byte("2"), v); err != nil || v2 != version([]byte("2")) {
		t.Error(err)
	}
	if err := (fileNotifier{"mail", dir}).Send(ctx, &message{ID: "1", At: t0}); err != nil {
		t.Error(err)
	}
	if err := (fileHeartbeat{dir, func() time.Time { return t0 }}).Beat(ctx, "x", "all"); err != nil {
		t.Error(err)
	}
	for _, p := range []string{"mail/20270301T120000Z-1.json", "heartbeat-x.json"} {
		if _, err := os.Stat(dir + "/" + p); err != nil {
			t.Error(err)
		}
	}
}

// ---- the repository's rules -----------------------------------------------------------

func TestRules(t *testing.T) {
	answers := map[string]string{
		"/repos/o/r/rulesets":        `[{"id":7}]`,
		"/repos/o/r/rulesets/7":      `{"id":7,"name":"master","enforcement":"active","rules":[],"updated_at":"1","_links":{"x":1}}`,
		"/repos/o/r/branches/master": `{"protected":true,"protection":{"enabled":false},"commit":{"sha":"1"}}`,
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		a, ok := answers[r.URL.Path]
		if !ok || r.Method != http.MethodGet || r.Header.Get("Authorization") != "" {
			w.WriteHeader(403)
			return
		}
		w.Write([]byte(a))
	}))
	defer srv.Close()
	phone, heart, clock := &memNotifier{name: "phone"}, &memHeart{}, t0
	mon := &monitor{Store: &memStore{docs: map[string][]byte{}}, Notifiers: []notifier{&memNotifier{name: "mail"}, phone}, Heart: heart, Now: func() time.Time { return clock },
		Rules: &rulesClient{Base: srv.URL, Repo: "o/r", HTTP: srv.Client()}}
	run := func(classes ...string) *report {
		t.Helper()
		clock = clock.Add(time.Hour)
		r := mon.run(context.Background(), repositoryName, mon.checkRules)
		if len(r.Open) != len(classes) {
			t.Fatalf("%q, not %q; %s", r.Open, classes, r.Error)
		}
		for _, c := range classes {
			if !contains(r.Open, c) || !contains(classesOf(phone.got), c) {
				t.Fatalf("%q, not %q", r.Open, classes)
			}
		}
		return r
	}
	run(classNoState)
	mon.Admin.Bootstrap = true
	run()
	mon.Admin = admin{}
	run()
	good := answers["/repos/o/r/rulesets/7"]
	for path, changed := range map[string]string{
		"/repos/o/r/rulesets/7":      strings.Replace(good, `"updated_at":"1"`, `"updated_at":"2"`, 1), // a bypass, say
		"/repos/o/r/rulesets":        `[]`,
		"/repos/o/r/branches/master": `{"protected":true,"protection":{"enabled":true}}`, // classic protection
	} {
		was := answers[path]
		answers[path] = changed
		run(classRules)
		answers[path] = was
		run(classRules) // put back: still for the owner to see
		now, err := mon.Rules.read(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		mon.Admin.AcceptRules = strings.Repeat("0", 64)
		if r := mon.run(context.Background(), repositoryName, mon.checkRules); r.Error == "" {
			t.Error("accepted by another hash")
		}
		mon.Admin.AcceptRules = now.hash()
		run()
		mon.Admin = admin{}
		run()
		phone.got = nil
	}
	// No answer: not "no rulesets".
	delete(answers, "/repos/o/r/rulesets/7")
	heart.beats = nil
	run()
	run()
	run(classRulesBlind)
	if len(heart.beats) > 0 {
		t.Error("a heartbeat without an answer")
	}
	answers["/repos/o/r/rulesets/7"] = good
	run()
}

// The two searches ask for a key the ways Rekor indexes it, and the client
// can send nothing that adds to a log (the stand-in refuses anything else).
func TestOnlyReads(t *testing.T) {
	w := newWorld(t, "staging")
	w.published(41)
	w.run()
	for path := range w.log.calls {
		if !slices.Contains([]string{"/api/v1/log", "/api/v1/log/proof", "/api/v1/index/retrieve", "/api/v1/log/entries/retrieve"}, path) {
			t.Errorf("asked %s", path)
		}
	}
}
