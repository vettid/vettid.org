package main

import (
	"bytes"
	"context"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/asn1"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/sigstore/rekor/pkg/util"
	"github.com/sigstore/sigstore-go/pkg/root"
	"github.com/sigstore/sigstore/pkg/signature"
	"github.com/sigstore/sigstore/pkg/signature/options"
	"github.com/transparency-dev/merkle/rfc6962"
	"github.com/transparency-dev/merkle/testonly"

	"github.com/vettid/votes/rekor"
)

// ---- a stand-in Rekor v1, on this machine, with its own key -------------------------

type fakeEntry struct {
	body []byte
	at   time.Time
}

type fakeShard struct {
	tree    int64
	entries []fakeEntry
	merkle  *testonly.Tree
}

type fakeLog struct {
	t      *testing.T
	host   string
	key    *ecdsa.PrivateKey
	shards []*fakeShard
	srv    *httptest.Server
	calls  map[string]int

	// What goes wrong.
	down       map[string]int      // status by path; "" is every path
	hideIndex  map[int64]bool      // global indexes it does not return
	unindexed  map[string]bool     // leaf hashes the index does not name
	alsoNames  []string            // IDs that every search names besides
	alsoFor    map[string][]string // or one, by its term
	breakSETOf map[int64]bool
	onRetrieve func()
	mu         sync.Mutex        // held while a request is answered
	fork       *fakeShard        // its entries come from this tree, not the active one
	refuse     map[int64]bool    // a request that names one of them gets a 500
	huge       map[int64]bool    // or an answer over the size limit
	terms      map[string]int    // the searches, if someone counts them
	oldKey     *ecdsa.PrivateKey // the inactive shards', if it is another
	hugeIndex  bool              // so do the searches
	hugeFor    string            // or one, by its term
	noProof    uint64            // no consistency proof from this size
	view       int               // entries of the active shard that it shows; 0: all
}

func newFakeLog(t *testing.T, host string) *fakeLog {
	l := &fakeLog{t: t, host: host, key: newKey(t), calls: map[string]int{}, down: map[string]int{}, hideIndex: map[int64]bool{}, unindexed: map[string]bool{}, refuse: map[int64]bool{}, huge: map[int64]bool{}, breakSETOf: map[int64]bool{}}
	l.addShard(1001)
	l.srv = httptest.NewServer(l)
	t.Cleanup(l.srv.Close)
	return l
}

func newKey(t testing.TB) *ecdsa.PrivateKey {
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return k
}

func spkiOf(k *ecdsa.PrivateKey) []byte { b, _ := x509.MarshalPKIXPublicKey(&k.PublicKey); return b }

func (l *fakeLog) logs() rekor.Logs {
	sum := sha256.Sum256(spkiOf(l.key))
	return rekor.Logs{hex.EncodeToString(sum[:]): &root.TransparencyLog{BaseURL: "https://" + l.host, PublicKey: &l.key.PublicKey, HashFunc: crypto.SHA256, ValidityPeriodStart: time.Unix(0, 0), ID: sum[:]}}
}

func (l *fakeLog) keyOf(shard int) *ecdsa.PrivateKey {
	if l.oldKey != nil && shard < len(l.shards)-1 {
		return l.oldKey
	}
	return l.key
}

func (l *fakeLog) addShard(tree int64) {
	l.shards = append(l.shards, &fakeShard{tree: tree, merkle: testonly.New(rfc6962.DefaultHasher)})
}

func (l *fakeLog) active() *fakeShard { return l.shards[len(l.shards)-1] }

// add logs a body and returns its global index.
func (l *fakeLog) add(body []byte, at time.Time) int64 {
	s := l.active()
	s.entries = append(s.entries, fakeEntry{body, at})
	s.merkle.AppendData(body)
	return l.offset(len(l.shards)-1) + int64(len(s.entries)) - 1
}

// fill logs n entries that are nobody's.
func (l *fakeLog) fill(n int, at time.Time) {
	for range n {
		l.add(fmt.Appendf(nil, `{"apiVersion":"0.0.1","kind":"hashedrekord","spec":{"n":"%x"}}`, randomBytes(8)), at)
	}
}

func randomBytes(n int) []byte { b := make([]byte, n); rand.Read(b); return b }

// rewrite replaces the active tree by one with other entries.
func (l *fakeLog) rewrite(size int, at time.Time) {
	s := l.active()
	s.entries, s.merkle = nil, testonly.New(rfc6962.DefaultHasher)
	l.fill(size, at)
}

func (l *fakeLog) offset(i int) (n int64) {
	for _, s := range l.shards[:i] {
		n += int64(len(s.entries))
	}
	return n
}

func (l *fakeLog) size(i int) uint64 {
	if i == len(l.shards)-1 && l.view > 0 {
		return uint64(l.view)
	}
	return uint64(len(l.shards[i].entries))
}

func (l *fakeLog) checkpoint(i int) string {
	s := l.shards[i]
	signer, err := signature.LoadECDSASignerVerifier(l.keyOf(i), crypto.SHA256)
	if err != nil {
		l.t.Fatal(err)
	}
	sc, err := util.CreateSignedCheckpoint(util.Checkpoint{Origin: fmt.Sprintf("%s - %d", l.host, s.tree), Size: l.size(i), Hash: s.merkle.HashAt(l.size(i))})
	if err != nil {
		l.t.Fatal(err)
	}
	if _, err := sc.Sign(l.host, signer, options.WithContext(context.Background())); err != nil {
		l.t.Fatal(err)
	}
	b, _ := sc.MarshalText()
	return string(b)
}

func (l *fakeLog) id(global int64) string {
	i, k := l.find(global)
	return fmt.Sprintf("%016x%x", l.shards[i].tree, l.shards[i].merkle.LeafHash(uint64(k)))
}

func (l *fakeLog) find(global int64) (shard int, index int64) {
	for i, s := range l.shards {
		if n := int64(len(s.entries)); global < n {
			return i, global
		} else {
			global -= n
		}
	}
	return -1, 0
}

func (l *fakeLog) entry(global int64) *rekor.Entry {
	i, k := l.find(global)
	s := l.shards[i]
	e := &rekor.Entry{Body: base64.StdEncoding.EncodeToString(s.entries[k].body), IntegratedTime: s.entries[k].at.Unix(), LogIndex: global}
	key := l.keyOf(i)
	sum := sha256.Sum256(spkiOf(key))
	e.LogID = hex.EncodeToString(sum[:])
	payload, _ := json.Marshal(map[string]any{"body": e.Body, "integratedTime": e.IntegratedTime, "logID": e.LogID, "logIndex": e.LogIndex})
	h := sha256.Sum256(payload)
	set, err := ecdsa.SignASN1(rand.Reader, key, h[:])
	if err != nil {
		l.t.Fatal(err)
	}
	if l.breakSETOf[global] {
		set[len(set)-1] ^= 1
	}
	proof, err := s.merkle.InclusionProof(uint64(k), l.size(i))
	if err != nil {
		l.t.Fatal(err)
	}
	hashes := []string{}
	for _, p := range proof {
		hashes = append(hashes, hex.EncodeToString(p))
	}
	raw, _ := json.Marshal(map[string]any{"inclusionProof": map[string]any{"checkpoint": l.checkpoint(i), "hashes": hashes, "logIndex": k,
		"rootHash": hex.EncodeToString(s.merkle.HashAt(l.size(i))), "treeSize": l.size(i)}, "signedEntryTimestamp": set})
	if err := json.Unmarshal(raw, &e.Verification); err != nil {
		l.t.Fatal(err)
	}
	return e
}

// terms are what Rekor v1.5.3 indexes an entry by, for the kinds used here
// (testdata/bodies.json has Rekor's own).
func terms(body []byte) []string {
	var v any
	_ = json.Unmarshal(body, &v)
	sha := func(b64 string) string {
		b, _ := base64.StdEncoding.DecodeString(b64)
		sum := sha256.Sum256(b)
		return hex.EncodeToString(sum[:])
	}
	spec := at(v, "spec")
	switch text(v, "kind") {
	case "dsse":
		out := []string{"sha256:" + text(spec, "payloadHash", "value")}
		for _, s := range list(spec, "signatures") {
			out = append(out, "sha256:"+sha(text(s, "verifier")))
		}
		return out
	case "intoto":
		return []string{"sha256:" + text(spec, "content", "payloadHash", "value"), "sha256:" + sha(text(spec, "publicKey"))}
	}
	if text(v, "kind") == "cose" {
		return []string{sha(text(spec, "publicKey"))}
	}
	return []string{sha(text(spec, "signature", "publicKey", "content")), "sha256:" + text(spec, "data", "hash", "value")}
}

func (l *fakeLog) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.fork != nil && r.URL.Path == "/api/v1/log/entries/retrieve" {
		was := l.active()
		l.shards[len(l.shards)-1] = l.fork
		defer func() { l.shards[len(l.shards)-1] = was }()
	}
	l.calls[r.URL.Path]++
	for _, p := range []string{"", r.URL.Path} {
		if c := l.down[p]; c != 0 {
			w.WriteHeader(c)
			return
		}
	}
	answer := func(v any) { _ = json.NewEncoder(w).Encode(v) }
	switch r.Method + " " + r.URL.Path {
	case "GET /api/v1/log":
		shard := func(i int) map[string]any {
			return map[string]any{"treeID": strconv.FormatInt(l.shards[i].tree, 10), "treeSize": l.size(i), "rootHash": hex.EncodeToString(l.shards[i].merkle.HashAt(l.size(i))), "signedTreeHead": l.checkpoint(i)}
		}
		out := shard(len(l.shards) - 1)
		old := []any{}
		for i := range l.shards[:len(l.shards)-1] {
			old = append(old, shard(i))
		}
		out["inactiveShards"] = old
		answer(out)
	case "GET /api/v1/log/proof":
		q := r.URL.Query()
		first, _ := strconv.ParseUint(q.Get("firstSize"), 10, 64)
		last, _ := strconv.ParseUint(q.Get("lastSize"), 10, 64)
		if l.noProof > 0 && first == l.noProof {
			w.WriteHeader(503)
			return
		}
		for _, s := range l.shards {
			if strconv.FormatInt(s.tree, 10) == q.Get("treeID") {
				hashes := []string{}
				if p, err := s.merkle.ConsistencyProof(first, last); err == nil {
					for _, h := range p {
						hashes = append(hashes, hex.EncodeToString(h))
					}
				}
				answer(map[string]any{"hashes": hashes})
				return
			}
		}
		w.WriteHeader(400)
	case "POST /api/v1/index/retrieve":
		var q struct {
			Hash      string
			PublicKey struct{ Content []byte }
		}
		_ = json.NewDecoder(r.Body).Decode(&q)
		want := q.Hash
		if want == "" {
			sum := sha256.Sum256(q.PublicKey.Content)
			want = hex.EncodeToString(sum[:])
		}
		if l.terms != nil {
			l.terms[want]++
		}
		ids := append(append([]string{}, l.alsoNames...), l.alsoFor[want]...)
		for i, s := range l.shards {
			for k, e := range s.entries {
				id := l.id(l.offset(i) + int64(k))
				for _, term := range terms(e.body) {
					if term == want && !l.unindexed[leafOf(id)] {
						ids = append(ids, id)
					}
				}
			}
		}
		if l.hugeIndex || l.hugeFor == want {
			_, _ = w.Write(bytes.Repeat([]byte(" "), maxIndexAnswer+2))
			return
		}
		answer(ids)
	case "POST /api/v1/log/entries/retrieve":
		if l.onRetrieve != nil {
			l.onRetrieve()
		}
		var q struct {
			EntryUUIDs []string
			LogIndexes []int64
		}
		_ = json.NewDecoder(r.Body).Decode(&q)
		if len(q.EntryUUIDs)+len(q.LogIndexes) > 10 {
			w.WriteHeader(422)
			return
		}
		out := []any{}
		bad, huge := false, false
		give := func(global int64) {
			bad, huge = bad || l.refuse[global], huge || l.huge[global]
			if i, k := l.find(global); i >= 0 && uint64(k) < l.size(i) && !l.hideIndex[global] {
				out = append(out, map[string]any{l.id(global): l.entry(global)})
			}
		}
		for _, x := range q.LogIndexes {
			give(x)
		}
		for _, id := range q.EntryUUIDs {
			for x := range l.offset(len(l.shards)) {
				if leafOf(l.id(x)) == leafOf(id) {
					give(x)
				}
			}
		}
		if bad {
			w.WriteHeader(500)
			return
		}
		if huge {
			_, _ = w.Write(bytes.Repeat([]byte(" "), 16<<20+2))
			return
		}
		answer(out)
	default:
		l.t.Errorf("the monitor sent %s %s", r.Method, r.URL.Path)
		w.WriteHeader(405)
	}
}

// ---- entries -----------------------------------------------------------------------

const manifestType = "application/vnd.vettid.pcr-manifest+json"

func sha(b []byte) string { sum := sha256.Sum256(b); return hex.EncodeToString(sum[:]) }

func signDER(t testing.TB, k *ecdsa.PrivateKey, message []byte) []byte {
	h := sha256.Sum256(message)
	s, err := ecdsa.SignASN1(rand.Reader, k, h[:])
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func signDSSE(t testing.TB, k *ecdsa.PrivateKey, payload []byte) []byte {
	return signDER(t, k, fmt.Appendf(nil, "DSSEv1 %d %s %d %s", len(manifestType), manifestType, len(payload), payload))
}

// otherForm is (r, n − s) of a signature.
func otherForm(t testing.TB, der []byte) []byte {
	var v struct{ R, S *big.Int }
	if _, err := asn1.Unmarshal(der, &v); err != nil {
		t.Fatal(err)
	}
	v.S.Sub(elliptic.P256().Params().N, v.S)
	b, _ := asn1.Marshal(v)
	return b
}

func rawSig(t testing.TB, der []byte) []byte {
	f, ok := formDER(der)
	if !ok {
		t.Fatal("not a signature")
	}
	b, _ := hex.DecodeString(string(f))
	return b
}

func derOf(raw []byte) []byte {
	b, _ := asn1.Marshal(struct{ R, S *big.Int }{new(big.Int).SetBytes(raw[:32]), new(big.Int).SetBytes(raw[32:])})
	return b
}

func pemOf(k *ecdsa.PrivateKey) []byte {
	return pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: spkiOf(k)})
}

func certOf(t testing.TB, k *ecdsa.PrivateKey) []byte {
	c := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "TEST-ONLY"}, NotBefore: time.Unix(0, 0), NotAfter: time.Unix(4e9, 0)}
	b, err := x509.CreateCertificate(rand.Reader, c, c, &k.PublicKey, k)
	if err != nil {
		t.Fatal(err)
	}
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: b})
}

func jsonOf(v any) []byte { b, _ := json.Marshal(v); return b }

type m = map[string]any

func hashOf(v string) m { return m{"algorithm": "sha256", "value": v} }

func dsseBody(payload string, sig, verifier []byte) []byte {
	return jsonOf(m{"apiVersion": "0.0.1", "kind": "dsse", "spec": m{"envelopeHash": hashOf(sha(randomBytes(8))), "payloadHash": hashOf(payload),
		"signatures": []any{m{"signature": base64.StdEncoding.EncodeToString(sig), "verifier": base64.StdEncoding.EncodeToString(verifier)}}}})
}

func recordBody(kind string, data m, sig, verifier []byte) []byte {
	return jsonOf(m{"apiVersion": "0.0.1", "kind": kind, "spec": m{"data": m{"hash": data},
		"signature": m{"content": base64.StdEncoding.EncodeToString(sig), "format": "x509", "publicKey": m{"content": base64.StdEncoding.EncodeToString(verifier)}}}})
}

// ---- the rest of the surroundings --------------------------------------------------

type fakeSource struct {
	rewritten string // the commit that master no longer descends from
	rec       *record
	err       error
	loads     int
	on        func(n int, s *fakeSource) // before the n-th load
}

func (s *fakeSource) Load(_ context.Context, last string) (*record, error) {
	s.loads++
	if s.on != nil {
		s.on(s.loads, s)
	}
	if s.err != nil {
		return nil, s.err
	}
	rec := *s.rec
	rec.Rewritten = last != "" && last == s.rewritten
	return &rec, nil
}

type memStore struct {
	docs map[string][]byte
	fail error
	n    int
}

func (s *memStore) Load(_ context.Context, name string) ([]byte, string, error) {
	return s.docs[name], version(s.docs[name]), nil
}
func (s *memStore) Save(_ context.Context, name string, raw []byte, was string) (string, error) {
	s.n++
	if s.fail != nil {
		return was, s.fail
	}
	if version(s.docs[name]) != was {
		return was, errConflict
	}
	s.docs[name] = raw
	return version(raw), nil
}

type memNotifier struct {
	name string
	fail error
	got  []*message
}

func (n *memNotifier) Name() string { return n.name }
func (n *memNotifier) Send(_ context.Context, m *message) error {
	if n.fail != nil {
		return n.fail
	}
	c := *m
	n.got = append(n.got, &c)
	return nil
}

type memHeart struct{ beats []string }

func (h *memHeart) Name() string { return "heart" }
func (h *memHeart) Beat(_ context.Context, name, _ string) error {
	h.beats = append(h.beats, name)
	return nil
}

// world is a monitor of one channel with everything it needs on this machine.
type world struct {
	t           *testing.T
	ch          channel
	log         *fakeLog
	key         *ecdsa.PrivateKey
	rec         *channelRecord
	src         *fakeSource
	store       *memStore
	mail, phone *memNotifier
	heart       *memHeart
	clock       time.Time
	mon         *monitor
}

var t0 = time.Date(2027, 3, 1, 12, 0, 0, 0, time.UTC)

// newWorld: a scanned channel ("staging") or a searched one ("prod"), with
// one key, a few entries of others in the log, and a first run behind it.
func newWorld(t *testing.T, name string) *world {
	w := &world{t: t, key: newKey(t), clock: t0, store: &memStore{docs: map[string][]byte{}}, mail: &memNotifier{name: "mail"}, phone: &memNotifier{name: "phone"}, heart: &memHeart{}}
	for _, c := range channels {
		if c.Name == name {
			w.ch = c
		}
	}
	w.log = newFakeLog(t, w.ch.Host)
	w.log.fill(5, t0.Add(-time.Hour))
	k, err := parseKey(base64.StdEncoding.EncodeToString(spkiOf(w.key)))
	if err != nil {
		t.Fatal(err)
	}
	w.rec = &channelRecord{Keys: []manifestKey{k}, Logs: w.log.logs(), Start: &startFile{Keys: []keyStart{{KeyID: k.ID}}}}
	rec := &record{Commit: strings.Repeat("c", 40), Channels: map[string]*channelRecord{w.ch.Name: w.rec}, Served: map[sigForm]string{}}
	w.src = &fakeSource{rec: rec}
	w.mon = &monitor{Source: w.src, Store: w.store, Notifiers: []notifier{w.mail, w.phone}, Hearts: []heartbeat{w.heart}, HTTP: w.log.srv.Client(),
		Now:   func() time.Time { return w.clock },
		Sleep: func(ctx context.Context, _ time.Duration) error { return ctx.Err() },
		Base:  func(string) string { return w.log.srv.URL }}
	w.mon.Admin.Bootstrap = true
	if r := w.run(); r.Error != "" || len(r.Open) > 0 || !r.Heartbeat {
		t.Fatalf("the first run: %+v", r)
	}
	w.mon.Admin = admin{}
	return w
}

func (w *world) keyID() string { return w.rec.Keys[0].ID }

// run moves the clock an hour, grows the log and runs the monitor.
func (w *world) run() *report {
	w.clock = w.clock.Add(time.Hour)
	w.log.fill(3, w.clock.Add(-time.Minute))
	return w.runNow(context.Background())
}

func (w *world) runNow(ctx context.Context) *report {
	return w.mon.run(ctx, w.ch.Name, w.mon.checkChannel(w.ch))
}

func (w *world) state() *state {
	s, err := parseState(w.store.docs[w.ch.Name], w.ch.Name)
	if err != nil {
		w.t.Fatal(err)
	}
	return s
}

// signed is an approved serial: its manifest, row and both signatures.
type signed struct {
	payload       []byte
	envelope, sig []byte // DER, and r || s
	index         int64
}

func (w *world) approve(serial int64) signed {
	p := fmt.Appendf(nil, `{"v":1,"serial":%d}`, serial)
	s := signed{payload: p, envelope: derOf(rawSig(w.t, signDSSE(w.t, w.key, p))), sig: rawSig(w.t, signDER(w.t, w.key, append([]byte("vettid/pcr-manifest/1\x00"), p...)))}
	w.rec.Rows = append(w.rec.Rows, row{Serial: serial, State: "pending", KeyID: w.keyID(), ManifestSHA256: sha(p)})
	return s
}

func (w *world) submit(s *signed) {
	s.index = w.log.add(dsseBody(sha(s.payload), s.envelope, pemOf(w.key)), w.clock)
}

// complete fills in the row as the sign step does.
func (w *world) complete(s signed) *row {
	r := &w.rec.Rows[len(w.rec.Rows)-1]
	e := w.log.entry(s.index)
	r.State, r.DsseSig, r.SigSHA256 = "logged", s.envelope, sha(s.sig)
	r.form, _ = formDER(s.envelope)
	r.Log, r.EntryID, r.LogIndex, r.IntegratedTime = "https://"+w.ch.Host, w.log.id(s.index), s.index, time.Unix(e.IntegratedTime, 0).UTC()
	if err := r.check(w.ch); err != nil {
		w.t.Fatal(err)
	}
	return r
}

// published is an approved, logged and published serial.
func (w *world) published(serial int64) signed {
	s := w.approve(serial)
	w.submit(&s)
	w.complete(s).Sig = s.sig
	return s
}

func classesOf(messages []*message) []string {
	var out []string
	for _, x := range messages {
		_, c, _ := strings.Cut(x.Title, ": ")
		out = append(out, c)
	}
	return out
}

// open fails unless exactly these alarm classes are open, and each reached
// both ways to the owner.
func (w *world) open(r *report, classes ...string) {
	w.t.Helper()
	var is []string
	for _, o := range w.state().Open {
		is = append(is, o.Class)
	}
	if !sameSet(is, classes) {
		w.t.Fatalf("open alarms %q, not %q\nfindings: %q\nunchecked: %q\nerror: %s", is, classes, r.Findings, r.Unchecked, r.Error)
	}
	for _, n := range []*memNotifier{w.mail, w.phone} {
		for _, c := range classes {
			if !contains(classesOf(n.got), c) {
				w.t.Fatalf("%s did not hear of %q: %q", n.name, c, classesOf(n.got))
			}
		}
	}
}

func contains(list []string, prefix string) bool {
	for _, x := range list {
		if strings.HasPrefix(x, prefix) {
			return true
		}
	}
	return false
}

func sameSet(a, b []string) bool {
	n := map[string]int{}
	for _, x := range a {
		n[x]++
	}
	for _, x := range b {
		n[x]--
	}
	for _, c := range n {
		if c != 0 {
			return false
		}
	}
	return true
}

var errDown = errors.New("down")

func b64(b []byte) string  { return base64.StdEncoding.EncodeToString(b) }
func itoa(n uint64) string { return strconv.FormatUint(n, 10) }

func mustKey(k *ecdsa.PrivateKey) manifestKey {
	x, err := parseKey(b64(spkiOf(k)))
	if err != nil {
		panic(err)
	}
	return x
}

// span is the acknowledgment of the unserved entries between two global
// indexes of one tree.
func (w *world) span(from, to int64) acknowledgment {
	i, first := w.log.find(from)
	return acknowledgment{Tree: strconv.FormatInt(w.log.shards[i].tree, 10), First: uint64(first), Last: uint64(first + to - from), Finding: classUnserved}
}
