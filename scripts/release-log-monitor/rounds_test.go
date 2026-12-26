package main

import (
	"bytes"
	"context"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// ---- a body that is hard to read ----------------------------------------------------------

// armorOf is an OpenPGP armor around bytes: nothing in it need be a packet.
func armorOf(b []byte) string {
	text := b64(b)
	var s strings.Builder
	s.WriteString("-----BEGIN PGP PUBLIC KEY BLOCK-----\nComment: a test\n\n")
	for len(text) > 0 {
		n := min(64, len(text))
		s.WriteString(text[:n] + "\n")
		text = text[n:]
	}
	return s.String() + "=AAAA\n-----END PGP PUBLIC KEY BLOCK-----\n"
}

// The keys' numbers are found in OpenPGP data wherever they are, also in what
// can be decoded of data that can't be decoded whole.
func TestOpenPGP(t *testing.T) {
	k := newKey(t)
	key, _ := parseKey(b64(spkiOf(k)))
	keys := []manifestKey{key}
	x := newSearch(keys).xs[0]
	for name, c := range map[string]struct {
		ring              string
		mentioned, broken bool
	}{
		"in it":         {armorOf(append(randomBytes(500), x...)), true, false},
		"not in it":     {armorOf(randomBytes(500)), false, false},
		"second block":  {armorOf(randomBytes(500)) + armorOf(append(randomBytes(77), x...)), true, false},
		"before a tear": {strings.Replace(armorOf(slices.Concat(randomBytes(1500), x, randomBytes(500))), "\n=AAAA", "\n!!!!\n=AAAA", 1), true, true},
		"torn, without": {strings.Replace(armorOf(randomBytes(500)), "\n=AAAA", "\n!!!!\n=AAAA", 1), false, true},
	} {
		f, ok := readBody(recordBody("rekord", hashOf(sha(nil)), nil, []byte(c.ring)), keys)
		if !ok || len(f.Uses) != 0 || (len(f.Mentions) == 1) != c.mentioned || !f.OpenPGP || f.Torn != c.broken {
			t.Errorf("%s: %+v", name, f)
		}
	}
	// A key that is ours in every other form is no use of it here.
	if id, _ := verifierOf(b64([]byte(armorOf(nil)+string(pemOf(k)))), keys); id != "" {
		t.Error("an OpenPGP verifier was judged")
	}

	w := newWorld(t, "staging")
	w.log.add(recordBody("rekord", hashOf(sha(nil)), nil, []byte(strings.Replace(armorOf(randomBytes(99)), "\n=AAAA", "\n!!!!\n=AAAA", 1))), w.clock)
	r := w.run()
	w.open(r)
	if !contains(r.Warnings, "1 entries with OpenPGP data that could not be decoded whole") {
		t.Errorf("%q", r.Warnings)
	}
}

func offCurve(t *testing.T) []byte {
	der := slices.Clone(spkiOf(newKey(t)))
	der[len(der)-1] ^= 1
	if _, err := x509.ParsePKIXPublicKey(der); err == nil {
		t.Fatal("on the curve")
	}
	return pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: der})
}

// Verifiers that can't be parsed, and ones that take long to read: the run
// goes on.
func TestHardBodies(t *testing.T) {
	key, _ := parseKey(b64(spkiOf(newKey(t))))
	keys := []manifestKey{key}
	big := bytes.Repeat([]byte("-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nAAAA\n"), 200_000)
	for name, v := range map[string][]byte{
		"off the curve":  offCurve(t),
		"many armors":    big,
		"one big armor":  []byte(armorOf(make([]byte, 8<<20))),
		"many PEM heads": bytes.Repeat([]byte("-----BEGIN X-----\n"), 400_000),
		"many words":     bytes.Repeat([]byte("ssh-rsa AAAA\n"), 600_000),
	} {
		at := time.Now()
		f, ok := readBody(recordBody("rekord", hashOf(sha(nil)), nil, v), keys)
		if !ok || f.ours() {
			t.Errorf("%s: %+v", name, f)
		}
		if d := time.Since(at); d > 20*time.Second {
			t.Errorf("%s: %v", name, d)
		} else {
			t.Logf("%s: %d bytes in %v", name, len(v), d)
		}
	}
	both(t, func(t *testing.T, w *world) {
		at := w.log.add(recordBody("rekord", hashOf(sha(nil)), nil, offCurve(t)), w.clock)
		w.log.alsoNames = []string{w.log.id(at)}
		w.unknown(pemOf(w.key))
		w.open(w.run(), classUnknown)
	})
}

// A body on which the reading itself fails: the entry is told of, and the run
// goes on behind it.
func TestReadingFails(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		bad := w.log.add([]byte(`{"kind":"trap"}`), w.clock)
		w.log.alsoNames = []string{w.log.id(bad)}
		w.unknown(pemOf(w.key))
		trapped := []byte("trap")
		w.mon.Read = func(b []byte, keys []manifestKey) (facts, bool) {
			if bytes.Contains(b, trapped) {
				panic("a trap")
			}
			return readBody(b, keys)
		}
		want := []string{classUnserved, classUnknown}
		if w.ch.Scan {
			want = append(want, classUnserved)
		}
		r := w.run()
		w.open(r, want...)
		if !strings.Contains(strings.Join(r.Open, ""), "the monitor can't read its body: a trap") || strings.Contains(strings.Join(r.Open, ""), "and does for others") || !r.Heartbeat {
			t.Errorf("%+v", r)
		}
		// One that was read before, and a row's.
		s := w.published(41)
		w.open(w.run(), want...)
		trapped = []byte(sha(s.payload))
		w.log.alsoNames = nil
		w.open(w.run(), classUnserved, classMissing, classUnknown)
	})
}

// ---- the scan's start, and its place ------------------------------------------------------

// evidenced gives a world whose log was scanned from a start with evidence.
func evidenced(t *testing.T) *world {
	w := newWorld(t, "staging")
	w.clock = t0.Add(101 * time.Hour)
	w.log.fill(20, t0.Add(100*time.Hour))
	k, err := findStart(context.Background(), w.mon.client(w.ch.Host, 1000).rekor, w.ch, w.rec.Logs, nil, w.keyID(), t0.Add(90*time.Hour), "a test", func() time.Time { return w.clock })
	if err != nil {
		t.Fatal(err)
	}
	w.rec.Start = &startFile{Comment: "x", Keys: []keyStart{*k}}
	if err := w.rec.Start.check(w.ch, w.rec.Logs); err != nil {
		t.Fatal(err)
	}
	return w
}

func TestPlaceWaitsForTheProof(t *testing.T) {
	w := evidenced(t)
	w.store.docs = map[string][]byte{}
	w.mon.Admin.Bootstrap = true
	w.log.down["/api/v1/log/proof"] = 503
	w.unknown(pemOf(w.key)) // the search finds it meanwhile
	r := w.run()
	w.open(r, classUnknown)
	start := w.rec.Start.Keys[0].Shards[0].Start
	if p := w.state().Scan["1001"]; p != nil || r.Behind != uint64(len(w.log.active().entries)) || !contains(r.Unchecked, "the scan: ") || r.Scanned != 0 || r.Heartbeat || !contains(r.Unchecked, "the scan of tree 1001 waits") {
		t.Fatalf("%+v %+v", p, r)
	}
	w.mon.Admin = admin{}
	w.log.down = map[string]int{}
	r = w.run()
	if want := uint64(len(w.log.active().entries)) - start; r.Scanned != want || r.Behind != 0 {
		t.Errorf("%d read, not %d", r.Scanned, want)
	}
	w.open(r, classUnknown)
	// What the scan raised is not over while it waits.
	w.log.down["/api/v1/log/entries/retrieve"] = 501
	w.open(w.run(), classUnknown, classUnavailable)
	w.log.down, w.log.noProof = map[string]int{}, w.rec.Start.Keys[0].Shards[0].cps[0].Size
	r = w.run() // the log's checkpoint is proven, and the evidence is not
	w.open(r, classUnknown, classUnavailable)
	if !contains(r.Unchecked, "the scan of tree 1001 waits") || r.Scanned != 0 {
		t.Errorf("%+v", r)
	}
	w.log.noProof = 0
	w.open(w.run(), classUnknown)
}

// An ended tree whose log key ended with it is still read as one of the log's.
func TestKeyEndedWithItsTree(t *testing.T) {
	w := newWorld(t, "staging")
	logs := w.log.logs()
	w.log.addShard(1002)
	w.log.fill(3, w.clock)
	w.log.oldKey, w.log.key = w.log.key, newKey(t)
	for _, l := range logs {
		l.ValidityPeriodEnd = w.clock
	}
	for id, l := range w.log.logs() {
		logs[id] = l
	}
	later := func() time.Time { return w.clock.Add(time.Hour) }
	read := func() (*logView, error) {
		return readLog(context.Background(), w.mon.client(w.ch.Host, 5), w.ch, logs, nil, later)
	}
	if v, err := read(); err != nil || len(v.shards) != 2 || v.shards[0].closed {
		t.Fatalf("%+v %v", v, err)
	}
	// The active one's has to be valid now.
	w.log.shards = w.log.shards[:1]
	w.log.key, w.log.oldKey = w.log.oldKey, nil
	if _, err := read(); err == nil {
		t.Error("a log under a key that has ended")
	}
}

// Evidence of which only a part is under a key that the roots don't have.
func TestEvidencePartlyUnproven(t *testing.T) {
	w := evidenced(t)
	T := w.rec.Start.Keys[0].T
	old := w.log.logs()
	w.log.key = newKey(t)
	for name, change := range map[string]func(s *shardStart){
		"the probes":     func(s *shardStart) { s.Checkpoint = w.log.checkpoint(0) },
		"the checkpoint": func(s *shardStart) { s.Probes, s.Start = nil, 0 },
	} {
		s := w.rec.Start.Keys[0].Shards[0]
		change(&s)
		if err := s.check(w.ch, w.log.logs(), T); err != nil || s.unproven == "" {
			t.Errorf("%s: %v, %q", name, err, s.unproven)
		}
	}
	s := w.rec.Start.Keys[0].Shards[0]
	if err := s.check(w.ch, old, T); err != nil || s.unproven != "" {
		t.Errorf("%v, %q", err, s.unproven)
	}
}

// ---- rows that wait ------------------------------------------------------------------------

func TestOpenRowsInTurn(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		var open []string
		for i := range int64(10) {
			open = append(open, "sha256:"+sha(w.approve(41+i).payload))
		}
		w.limit(func(l *limits) { l.SearchRequests = 9 })
		w.log.terms = map[string]int{}
		for range 4 {
			w.open(w.run(), classIncomplete)
		}
		for i, h := range open {
			if w.log.terms[h] == 0 {
				t.Errorf("open row %d was not searched for in 4 runs", i)
			}
		}
		// They leave something for the entries that the searches name.
		w.unknown(pemOf(w.key))
		w.mon.ScanRequests = 1
		w.open(w.run(), classIncomplete, classUnknown)
	})
}

// ---- a log key that leaves the roots -------------------------------------------------------

// rootOf is a trusted root with the log keys, as the repository has them.
func rootOf(host string, keys ...[]byte) string {
	var logs []any
	for _, k := range keys {
		sum := sha(k)
		id := make([]byte, 32)
		_, _ = fmt.Sscanf(sum, "%x", &id)
		logs = append(logs, m{"baseUrl": "https://" + host, "hashAlgorithm": "SHA2_256", "publicKey": m{"rawBytes": b64(k), "keyDetails": "PKIX_ECDSA_P256_SHA_256", "validFor": m{"start": "1970-01-01T00:00:00Z"}}, "logId": m{"keyId": b64(id)}})
	}
	return string(jsonOf(m{"mediaType": "application/vnd.dev.sigstore.trustedroot+json;version=0.1", "tlogs": logs}))
}

// The committed evidence of the scan's start is under a log key that the
// roots drop: through the record as it is read from the repository.
func TestDroppedKeyAndEvidence(t *testing.T) {
	w := evidenced(t)
	ch := w.ch
	start := w.rec.Start
	load := func(root string) (*channelRecord, error) {
		files := map[string]string{ch.List: `{"channel":"staging","signed":[]}`, ch.Roots + "trusted_root.json": root, ch.Acknowledged: "[]", ch.Start: string(jsonOf(start))}
		names := []string{}
		for p := range files {
			names = append(names, p)
		}
		config := "channel: 'staging', account: '2',\nmanifestKeys: [\n'" + b64(w.rec.Keys[0].SPKI) + "',\n],\nchannel: 'prod', account: '1',\nmanifestKeys: [],\n"
		return readChannel(ch, []byte(config), names, func(p string) ([]byte, error) {
			if b, ok := files[p]; ok {
				return []byte(b), nil
			}
			return nil, os.ErrNotExist
		})
	}
	use := func(root string) {
		t.Helper()
		rec, err := load(root)
		if err != nil {
			t.Fatal(err)
		}
		w.src.rec.Channels[ch.Name] = rec
	}
	oldKey := w.log.key
	use(rootOf(ch.Host, spkiOf(oldKey)))
	w.open(w.run())
	w.log.addShard(1002)
	w.log.oldKey, w.log.key = oldKey, newKey(t)
	w.log.fill(3, w.clock)
	whole := rootOf(ch.Host, spkiOf(oldKey), spkiOf(w.log.key))
	use(whole)
	w.mon.Admin.Pin.AcceptShard = "1002"
	// What the old tree got at its end is not read before its key is dropped.
	w.mon.ScanRequests = 1
	last := w.log.shards[0]
	active := w.log.shards[1]
	w.log.shards = w.log.shards[:1]
	key := w.log.key
	w.log.oldKey, w.log.key = nil, oldKey
	w.log.fill(34, w.clock)
	w.log.shards = append(w.log.shards, active)
	w.log.oldKey, w.log.key = oldKey, key
	w.run()
	w.mon.Admin = admin{}
	at := w.state().Scan["1001"].To
	unread := uint64(len(last.entries)) - at
	if unread == 0 {
		t.Fatal("nothing is unread")
	}

	use(rootOf(ch.Host, spkiOf(w.log.key)))
	if s := w.src.rec.Channels[ch.Name].Start.Keys[0].Shards[0]; s.unproven == "" || len(s.cps) != 0 {
		t.Fatal("evidence that can't be verified counts as verified")
	}
	r := w.run()
	if !contains(r.Open, classLogKey) || r.Heartbeat || contains(r.Open, classRecord) {
		t.Fatalf("%+v", r)
	}
	id := sha(spkiOf(oldKey))
	for _, n := range []uint64{0, unread - 1, unread + 1} { // not unseen
		w.mon.Admin = admin{AcceptLogKey: id, Unread: n}
		if r := w.run(); !strings.Contains(r.Error, fmt.Sprintf("accept that with -unread %d", unread)) {
			t.Fatalf("-unread %d: %+v", n, r)
		}
		if w.state().Scan["1001"].To != at || len(w.state().Dropped) != 0 {
			t.Fatal("a refused step was recorded")
		}
	}
	w.mon.Admin = admin{AcceptLogKey: id, Unread: unread}
	r = w.run()
	if r.Error != "" || !contains(r.Checked, "the log key "+id+" left the roots, as you accepted: "+fmt.Sprint(unread)+" entries were never read") {
		t.Fatalf("%+v", r)
	}
	w.mon.Admin, w.mon.ScanRequests = admin{}, 0
	r = w.run()
	w.open(r)
	if !r.Heartbeat || r.Behind != 0 || len(r.Unchecked) != 0 || !contains(r.Warnings, fmt.Sprintf("%d entries of tree 1001 were never read", unread)) {
		t.Errorf("%+v", r)
	}
	// An entry that the index names there can't be looked at.
	w.log.alsoNames = []string{w.log.id(int64(len(last.entries) - 1))}
	r = w.run()
	w.open(r, classUnserved)
	if !strings.Contains(r.Open[0], "its log key left the roots") {
		t.Errorf("%q", r.Open)
	}

	// The evidence of a tree that is still read can't be verified: it is not
	// read on the word of it.
	w = evidenced(t)
	other := rootOf(w.ch.Host, spkiOf(newKey(t)))
	ch, start = w.ch, w.rec.Start
	rec, err := load(other)
	if err != nil {
		t.Fatal(err)
	}
	rec.Logs = w.rec.Logs
	w.src.rec.Channels[ch.Name] = rec
	r = w.run()
	w.open(r, classNoStart)
	if r.Scanned != 0 || !strings.Contains(r.Open[0], "can't be verified") {
		t.Errorf("%+v", r)
	}
	// Any other fault in it is one of the file.
	start.Keys[0].Shards[0].Start++
	if _, err := load(rootOf(ch.Host, spkiOf(w.log.key))); err == nil {
		t.Error("a start that its evidence does not show was read")
	}
}

// ---- the state ------------------------------------------------------------------------------

func TestStateOfAnotherFormat(t *testing.T) {
	w := newWorld(t, "staging")
	var st map[string]json.RawMessage
	_ = json.Unmarshal(w.store.docs["staging"], &st)
	st["v"], st["frozen"] = json.RawMessage("1"), json.RawMessage(`{"1":"x"}`)
	w.store.docs["staging"] = jsonOf(st)
	r := w.run()
	h := version(w.store.docs["staging"])
	if !contains(r.Findings, classNoState+": the state can't be read: it is of format 1, and this program knows format 5 alone and converts none") || !strings.HasSuffix(r.Findings[0], "To start clean: -channel staging -bootstrap -bootstrap-replaces "+h) {
		t.Fatalf("%q", r.Findings)
	}
	w.mon.Admin = admin{Bootstrap: true, BootstrapReplaces: h}
	if r := w.run(); !r.Heartbeat {
		t.Errorf("%+v", r)
	}
}

// With the memory full, copies that anyone can log neither grow the state nor
// repeat their notices, and an unknown manifest is still an alarm.
func TestMemoryFull(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		s := w.published(41)
		w.limit(func(l *limits) { l.MaxOthers = 20 })
		copies := func() {
			for range 30 {
				w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
			}
		}
		copies()
		w.run()
		w.open(w.run(), classFlood)
		size, told := len(w.store.docs[w.ch.Name]), 0
		for i := range 3 {
			copies()
			r := w.run()
			w.open(r, classFlood)
			if s := w.state(); len(s.Items) != 1 || len(w.store.docs[w.ch.Name]) > size+600 {
				t.Fatalf("%d items, %d bytes after %d", len(s.Items), len(w.store.docs[w.ch.Name]), size)
			}
			if i > 0 && len(w.mail.got) != told {
				t.Errorf("%q", classesOf(w.mail.got[told:]))
			}
			told = len(w.mail.got)
			if !strings.Contains(r.Open[0], "the monitor's memory is full: 20 entries") || !strings.Contains(r.Open[0], "are not told of one by one") {
				t.Errorf("%q", r.Open)
			}
		}
		at := w.unknown(pemOf(w.key))
		w.open(w.run(), classFlood, classUnknown)
		w.open(w.run(), classFlood, classUnknown)
		if n := strings.Count(all(w.mail.got), "no row: dsse 0.0.1, https://"+w.ch.Host+" entry "+w.log.id(at)); n != 1 {
			t.Errorf("told %d times", n)
		}
	})
}

// More unexplained entries than have an alarm each.
func TestMoreUsesThanAlarms(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		w.limit(func(l *limits) { l.MaxItems = 4 })
		for range 7 {
			w.unknown(pemOf(w.key))
		}
		r := w.run()
		w.open(r, classUnknown, classUnknown, classUnknown, classUnknown, classFlood)
		told := len(w.mail.got)
		for range 2 {
			w.open(w.run(), classUnknown, classUnknown, classUnknown, classUnknown, classFlood)
		}
		if s := w.state(); len(s.Items) != 5 || len(w.mail.got) != told {
			t.Errorf("%d items; told again: %q", len(s.Items), classesOf(w.mail.got[told:]))
		}
		if strings.Contains(strings.Join(r.Open, ""), "not told of one by one") {
			t.Errorf("%q", r.Open)
		}
		if !strings.Contains(strings.Join(r.Open, ""), "more than 4 entries of ours are unexplained") {
			t.Errorf("%q", r.Open)
		}
	})
}

// An entry whose alarm is open is not the one that gives way.
func TestAlarmsKeepTheirEntries(t *testing.T) {
	w := newWorld(t, "staging")
	w.limit(func(l *limits) { l.MaxItems = 1 })
	p := []byte("x")
	at := w.log.add(dsseBody(sha(p), signDSSE(t, w.key, p), pemOf(w.key)), w.clock)
	w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classUnknown}}
	s := w.approve(41)
	w.submit(&s)
	second := w.log.add(dsseBody(sha(s.payload), signDSSE(t, w.key, s.payload), certOf(t, w.key)), w.clock)
	w.log.unindexed[leafOf(w.log.id(second))] = true // the scan's alone
	for range 3 {
		w.open(w.run(), classSecond)
	}
}

// The kept answers together, and the messages that wait, are bounded too.
func TestKeptAndWaiting(t *testing.T) {
	w := newWorld(t, "prod")
	s := w.published(41)
	for range 6 {
		w.unknown(pemOf(w.key))
	}
	w.limit(func(l *limits) { l.MaxKeptAll = 2500 })
	w.run()
	kept, sum := 0, 0
	for _, it := range w.state().Items {
		if it.Entry != nil {
			kept++
			sum += len(it.Entry.Body)
		}
	}
	if sum > 2500 || kept < 2 || w.state().Items[w.log.id(s.index)].Entry == nil {
		t.Errorf("%d kept, %d bytes", kept, sum)
	}
	// Nothing can be sent for days: the reminders do not pile up.
	w.limit(func(l *limits) { l.MaxOutbox = 9000 })
	w.mail.fail, w.phone.fail = errDown, errDown
	most := 0
	for range 40 {
		w.clock = w.clock.Add(25 * time.Hour)
		w.run()
		most = max(most, w.mustWait())
	}
	if most > 9000+6000 {
		t.Errorf("%d bytes wait", most)
	}
	at := w.unknown(pemOf(w.key))
	w.run()
	w.mail.fail, w.phone.fail = nil, nil
	w.run()
	if !strings.Contains(all(w.phone.got), w.log.id(at)) {
		t.Error("a new alarm was left out")
	}
}

func (w *world) mustWait() int { s := w.state(); return s.waiting() }

// The largest state there can be, near enough (docs/RUNBOOK.md).
func TestLargestState(t *testing.T) {
	b := jsonOf(largestState(newWorld(t, "prod")))
	t.Logf("%.1f MB", float64(len(b))/1e6)
	if len(b) > 45e6 {
		t.Errorf("%d bytes", len(b))
	}
}

func largestState(e *world) *state {
	l := defaults
	s := newState("prod")
	s.Others["1"] = make([]byte, 32*l.MaxOthers)
	s.Passed = make([]byte, 32*l.MaxPassed)
	at := e.unknown(pemOf(e.key))
	entry := e.log.entry(at)
	body := l.MaxKeptAll
	for i := range l.MaxItems {
		id := fmt.Sprintf("%016x%064x", 1, i)
		it := &item{ID: id, facts: facts{Kind: "dsse", API: "0.0.1", Payload: strings.Repeat("a", 64), Envelope: strings.Repeat("a", 64), Uses: slices.Repeat([]use{{Key: strings.Repeat("a", 16), Sig: sigForm(strings.Repeat("a", 128)), Bare: true}}, maxUses)}}
		if body -= len(entry.Body); body > 0 {
			it.Entry = entry
		}
		s.Items[id] = it
		detail := strings.Repeat("d", 420)
		s.Open["u"+id] = &openAlarm{finding: finding{Class: classUnknown, Severity: sevAlarm, Key: classUnknown + " " + id, Detail: detail, Scope: scopeEntries, Sticky: true, ID: id}}
	}
	for i := range l.MaxHoles {
		id := fmt.Sprintf("%016x%064x", 2, i)
		s.Holes[id] = &hole{Class: classUnserved, ID: id, By: strings.Repeat("b", 180), Why: strings.Repeat("w", 200), Told: true}
		s.Open["h"+id] = &openAlarm{finding: finding{Class: classUnserved, Severity: sevAlarm, Key: classUnserved + " " + id, Detail: strings.Repeat("d", 650), Scope: scopeHoles, ID: id}}
	}
	for range l.MaxOutbox / l.MaxMessage {
		s.Outbox = append(s.Outbox, &message{Severity: sevAlarm, Title: "ALARM", Body: strings.Repeat("m", l.MaxMessage), To: []string{"mail", "phone"}})
	}
	return s
}

// ---- a key whose removal was accepted --------------------------------------------------------

func TestRetiredKey(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.published(41)
		b := newKey(t)
		k, _ := parseKey(b64(spkiOf(b)))
		id := w.keyID()
		w.rec.Keys = []manifestKey{w.rec.Keys[0], k}
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID})
		w.open(w.run())
		w.rec.Keys = w.rec.Keys[1:]
		w.mon.Admin.AcceptKeyRemoval = id
		w.open(w.run())
		w.mon.Admin = admin{}
		w.mail.got, w.phone.got = nil, nil
		at := w.unknown(pemOf(w.key))
		for range 2 {
			w.open(w.run())
		}
		s := all(w.mail.got)
		if strings.Count(s, "key "+id+", whose removal you accepted, was used: no row") != 1 || !strings.Contains(s, w.log.id(at)) || len(w.phone.got) != 0 {
			t.Errorf("%s", s)
		}
		if n := len(w.state().Items); n != 1 { // the row's own
			t.Errorf("%d kept", n)
		}
		// Its flood takes nothing from the keys in use.
		w.log.alsoFor = map[string][]string{"sha256:" + pemHash(mustKey(w.key)): w.foreign(400)}
		p := randomBytes(8)
		w.log.add(dsseBody(sha(p), signDSSE(t, b, p), pemOf(b)), w.clock)
		was := w.mon.limits()
		w.limit(func(l *limits) { l.SearchRequests, l.FloodNames = 10, 50 })
		w.open(w.run(), classUnknown)
		w.mon.Limits, w.log.alsoFor = &was, nil
		w.log.hugeFor = pemHash(mustKey(w.key))
		w.log.down["/api/v1/log/entries/retrieve"] = 501
		w.unknown(pemOf(b))
		w.run()
		w.log.down = map[string]int{}
		w.open(w.run(), classUnknown, classUnknown) // what the outage raised is over
	})
}

// ---- copies ------------------------------------------------------------------------------------

// An acknowledged signature over bytes that were no envelope makes no
// envelope over the same bytes a copy.
func TestAcknowledgedRecordIsNoEnvelope(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		p := []byte("x")
		at := w.log.add(recordBody("rekord", hashOf(sha(p)), signDER(t, w.key, p), pemOf(w.key)), w.clock)
		w.rec.Acks = []acknowledgment{{UUID: w.log.id(at), LogIndex: at, PayloadSHA256: sha(p), Finding: classElsewhere}}
		w.open(w.run())
		w.log.add(intoto(pemOf(w.key), sha(p)), w.clock)
		w.open(w.run(), classElsewhere)
	})
}

// ---- what a run says it did ----------------------------------------------------------------------

func TestNoSearchAnswered(t *testing.T) {
	both(t, func(t *testing.T, w *world) {
		w.log.down["/api/v1/index/retrieve"] = 503
		r := w.run()
		if len(r.Checked) == 0 || len(r.Open) != 0 || exitCode([]*report{r}) != 3 || r.Heartbeat {
			t.Errorf("%+v: %d", r, exitCode([]*report{r}))
		}
		w.log.down = map[string]int{}
		if r := w.run(); exitCode([]*report{r}) != 0 {
			t.Errorf("%+v", r)
		}
	})
}

// git is asked to stop at the end of a reading's time, and is not waited for
// for long if it, or what it started, does not.
func TestGitHangs(t *testing.T) {
	for name, script := range map[string]string{
		"stops":     "trap 'kill $!; echo > \"$(dirname \"$0\")/stopped\"; exit 1' TERM\nsleep 25 &\nwait\n",
		"goes on":   "trap '' TERM\nsleep 25 &\nwait\n",
		"a process": "sleep 25 &\nwait\n",
	} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			if err := os.WriteFile(filepath.Join(dir, "git"), []byte("#!/bin/sh\n"+script), 0o755); err != nil {
				t.Fatal(err)
			}
			t.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
			at := time.Now()
			_, err := (gitSource{Dir: dir, Time: 300 * time.Millisecond}).Load(context.Background(), "")
			if d := time.Since(at); err == nil || d > 15*time.Second {
				t.Errorf("%v after %v", err, d)
			}
			if _, err := os.Stat(filepath.Join(dir, "stopped")); (err == nil) != (name == "stops") {
				t.Errorf("asked to stop: %v", err == nil)
			}
		})
	}
}

// Neither are GitHub's answers about the rules waited for without end.
func TestRulesHang(t *testing.T) {
	stop := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-stop }))
	defer srv.Close()
	defer close(stop)
	l := defaults
	l.RulesTime = 100 * time.Millisecond
	m := &monitor{Now: time.Now, Limits: &l, Rules: &rulesClient{Base: srv.URL, Repo: "x/y", HTTP: srv.Client()}}
	at := time.Now()
	r := &report{}
	m.checkRules(context.Background(), newState(repositoryName), r)
	if d := time.Since(at); d > 10*time.Second || len(r.Unchecked) != 1 {
		t.Errorf("%v: %q", d, r.Unchecked)
	}
}

// One entry with any number of our signatures takes a bounded place.
func TestManySignatures(t *testing.T) {
	k := newKey(t)
	var sigs []any
	for range 3 * maxUses {
		sigs = append(sigs, m{"signature": b64(signDSSE(t, k, nil)), "verifier": b64(pemOf(k))})
	}
	f, _ := readBody(jsonOf(m{"kind": "dsse", "spec": m{"signatures": sigs}}), []manifestKey{mustKey(k)})
	if len(f.Uses) != maxUses {
		t.Errorf("%d", len(f.Uses))
	}
}

// Forgetting a tree moves those after it, by its size alone, and says so.
func TestForgetMovesTheRest(t *testing.T) {
	setup := func(t *testing.T) (*world, int64) {
		w := newWorld(t, "staging")
		w.log.addShard(1002)
		w.log.fill(6, w.clock)
		bad := w.log.offset(1) + 2
		w.log.refuse[bad] = true
		w.unknown(pemOf(w.key))
		w.mon.Admin.Pin.AcceptShard = "1002"
		w.run()
		w.mon.Admin = admin{}
		w.open(w.run(), classUnserved, classUnknown)
		return w, bad
	}
	w, bad := setup(t)
	size := w.log.offset(1)
	was := w.state()
	w.log.shards = w.log.shards[1:]
	w.log.refuse = map[int64]bool{bad - size: true}
	w.mon.Admin.ForgetShard = "1001"
	w.open(w.run(), classUnserved, classUnknown)
	w.mon.Admin = admin{}
	w.open(w.run(), classUnserved, classUnknown)
	s := w.state()
	if h := s.Holes[indexKey("1002", 2)]; h == nil || len(s.Holes) != 1 {
		t.Errorf("%v", s.Holes)
	}
	for id, it := range s.Items {
		if it.LogIndex != was.Items[id].LogIndex-size {
			t.Errorf("index %d, was %d", it.LogIndex, was.Items[id].LogIndex)
		}
	}
	if !strings.Contains(all(w.mail.got), fmt.Sprintf("tree 1002 begins at index 0 and no longer at %d", size)) {
		t.Errorf("%s", all(w.mail.got))
	}

	// It began somewhere else than that explains: an alarm, as before.
	w, _ = setup(t)
	w.log.shards = w.log.shards[1:]
	w.log.shards = append([]*fakeShard{{tree: 7, merkle: w.log.active().merkle, entries: w.log.active().entries[:2]}}, w.log.shards...)
	w.mon.Admin.ForgetShard = "1001"
	if r := w.run(); !contains(r.Open, classInconsistent) || strings.Contains(all(w.mail.got), "no longer at") {
		t.Errorf("%q", r.Open)
	}
}
