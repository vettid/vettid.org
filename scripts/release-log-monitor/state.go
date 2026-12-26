package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"syscall"
	"time"

	"github.com/vettid/votes/rekor"
)

// state is what the monitor keeps of one channel (or of the repository's
// rules) between runs. One document, so that it is written whole or not.
type state struct {
	V    int    `json:"v"`
	Name string `json:"name"`
	// Pin is the recorded checkpoint, as votes' rekor package keeps it.
	Pin json.RawMessage `json:"pin,omitempty"`
	// Scan is how far each shard is read, by tree ID.
	Scan map[string]*scanned `json:"scan,omitempty"`
	// Items are the entries with a manifest key in them, by entry ID.
	Items map[string]*item `json:"items,omitempty"`
	// Others are SHA-256 hashes, one after the other, of what needs no more
	// looking at: the leaf hashes of entries that the index named and that
	// have no key of ours in them, and the hashes of the IDs of entries of
	// ours that were told and can become nothing else (settle). None is
	// forgotten while the watched keys stay the same.
	Others []byte `json:"others,omitempty"`
	others map[[32]byte]bool
	// Holes are the entries that the log gives no usable answer for, while it
	// does for others: by ID, or by global index ("index 123").
	Holes     map[string]*hole `json:"holes,omitempty"`
	HolePlace string           `json:"hole_place,omitempty"`
	// Passed are the SHA-256 hashes, one after the other, of the holes beyond
	// MaxHoles (passKey), and PassedBy what is said of them together, by class
	// and by who came across them.
	Passed   []byte                 `json:"passed,omitempty"`
	PassedBy map[string]*passedOver `json:"passed_by,omitempty"`
	passed   map[[32]byte]bool
	// Good is an entry that the log served (its ID).
	Good string `json:"good,omitempty"`
	// Shards is every tree that the log ever listed.
	Shards map[string]savedShard `json:"shards,omitempty"`
	// RowPlace is the serial that was last searched for in turn, and OpenPlace
	// the one among the rows that are searched for in every run.
	RowPlace  int64 `json:"row_place,omitempty"`
	OpenPlace int64 `json:"open_place,omitempty"`
	// Cut: there were more entries of ours, or alarms about them, than
	// MaxItems, so some are not here.
	Cut bool `json:"cut,omitempty"`
	// LogKeys are the log keys (their IDs) that the roots had; Dropped those
	// whose removal the owner accepted.
	LogKeys []string `json:"log_keys,omitempty"`
	Dropped []string `json:"dropped,omitempty"`
	// Unread is, by tree, how many entries of it the owner accepted as never
	// read, with its log key.
	Unread map[string]uint64 `json:"unread,omitempty"`
	// Open are the alarms that are open, by finding key.
	Open map[string]*openAlarm `json:"open,omitempty"`
	// Outbox is what is still to be sent.
	Outbox []*message `json:"outbox,omitempty"`
	// Keys are the SPKIs (base64) of the keys that the log was last read
	// for, and that are watched until the owner accepts that one is gone.
	Keys []string `json:"keys,omitempty"`
	// Retired are the SPKIs of the keys whose removal the owner accepted:
	// their uses are told as notices.
	Retired []string `json:"retired,omitempty"`
	// Runs in a row without an answer: of the log, of master.
	LogFailures    int `json:"log_failures"`
	RecordFailures int `json:"record_failures"`
	// LagRuns counts the runs in a row that ended further behind than scanLag.
	LagRuns int `json:"lag_runs"`
	// FloodRuns counts the runs in a row that left names of the index unread.
	FloodRuns int `json:"flood_runs"`
	// Commit is master's at the last run, or the last one that the owner
	// accepted; LastWhole when a run last checked
	// everything there was to check.
	Commit    string    `json:"commit,omitempty"`
	LastWhole time.Time `json:"last_whole,omitzero"`
	// Rules is the accepted snapshot of the repository's rules.
	Rules *rules `json:"rules,omitempty"`
}

// scanned: the shard's entries From (included) to To (not included) were
// read, looking for Keys (key_ids).
type scanned struct {
	From uint64   `json:"from"`
	To   uint64   `json:"to"`
	Keys []string `json:"keys"`
	// Newest is the latest integrated time among them, and Late the most
	// seconds that an entry was behind an earlier one's: times are in index
	// order only roughly.
	Newest time.Time `json:"newest,omitzero"`
	Late   int64     `json:"late,omitempty"`
}

// hole is an entry that the log did not serve, or not so that it verifies.
type hole struct {
	Class string `json:"class"`
	ID    string `json:"id,omitempty"`
	Index int64  `json:"index"`
	Tree  string `json:"tree,omitempty"`
	// By is what came across it: the scan, or the searches that name it.
	By    string    `json:"by"`
	Why   string    `json:"why"`
	Since time.Time `json:"since"`
	// Told: the owner heard of it, by an alarm or, if it was acknowledged
	// beforehand, by a notice.
	Told bool `json:"told,omitempty"`
}

// passedOver counts holes that have no record of their own.
type passedOver struct {
	Class string `json:"class"`
	By    string `json:"by"`
	Count int    `json:"count"`
	// The lowest and the highest: global indexes, or leaf hashes.
	Low    int64     `json:"low"`
	High   int64     `json:"high"`
	LowID  string    `json:"low_id,omitempty"`
	HighID string    `json:"high_id,omitempty"`
	Since  time.Time `json:"since"`
}

const byScan, bySearch = "the scan", "a search"

// savedShard is a tree's place in the log and, once it has ended, its final
// checkpoint, "<size>:<root hash>".
type savedShard struct {
	Offset uint64 `json:"offset"`
	Final  string `json:"final,omitempty"`
}

type openAlarm struct {
	finding
	Since time.Time `json:"since"`
	Sent  time.Time `json:"sent"`
}

// message is one text to the owner. To names the channels it still has to
// go out on.
type message struct {
	ID       string    `json:"id"`
	At       time.Time `json:"at"`
	Severity string    `json:"severity"`
	Title    string    `json:"title"` // short: an SMS is this alone
	Body     string    `json:"body"`
	To       []string  `json:"to"`
}

// stateV is the state's format. It changes with every change of its members:
// there is no conversion.
const stateV = 2

func newState(name string) *state {
	s := &state{V: stateV, Name: name}
	s.fill()
	return s
}

func (s *state) fill() {
	if s.Scan == nil {
		s.Scan = map[string]*scanned{}
	}
	if s.Items == nil {
		s.Items = map[string]*item{}
	}
	if s.Open == nil {
		s.Open = map[string]*openAlarm{}
	}
	if s.Holes == nil {
		s.Holes = map[string]*hole{}
	}
	if s.Shards == nil {
		s.Shards = map[string]savedShard{}
	}
	if s.PassedBy == nil {
		s.PassedBy = map[string]*passedOver{}
	}
	if s.Unread == nil {
		s.Unread = map[string]uint64{}
	}
}

func parseState(raw []byte, name string) (*state, error) {
	var is struct {
		V int `json:"v"`
	}
	if json.Unmarshal(raw, &is) == nil && is.V != stateV {
		return nil, fmt.Errorf("it is of format %d, and this program knows format %d alone and converts none, so a clean one has to be started, and that tells again what is in the log", is.V, stateV)
	}
	s := &state{}
	if err := strict(raw, s); err != nil {
		return nil, err
	}
	if s.V != stateV || s.Name != name || len(s.Others)%32 != 0 || len(s.Passed)%32 != 0 {
		return nil, errors.New("not a state of this version and name")
	}
	s.fill()
	for id, it := range s.Items {
		if it == nil || it.ID != id || !hexID.MatchString(id) {
			return nil, fmt.Errorf("entry %.80q is not what its name says", id)
		}
	}
	for tree, p := range s.Scan {
		if p == nil || p.To < p.From {
			return nil, fmt.Errorf("the scan of tree %.20q is malformed", tree)
		}
	}
	for k, h := range s.Holes {
		if h == nil {
			return nil, fmt.Errorf("the unserved entry %.80q is malformed", k)
		}
	}
	for k, p := range s.PassedBy {
		if p == nil {
			return nil, fmt.Errorf("the count of %.80q is malformed", k)
		}
	}
	for k, o := range s.Open {
		if o == nil {
			return nil, fmt.Errorf("the open alarm %.80q is malformed", k)
		}
	}
	for _, m := range s.Outbox {
		if m == nil {
			return nil, errors.New("a message in the outbox is malformed")
		}
	}
	for _, k := range append(append([]string(nil), s.Keys...), s.Retired...) {
		if _, err := parseKey(k); err != nil {
			return nil, fmt.Errorf("a watched key is malformed: %w", err)
		}
	}
	return s, nil
}

func (s *state) loadedPin() rekor.LoadedState { return rekor.ParseState(s.Pin) }

func (s *state) otherSet() map[[32]byte]bool {
	if s.others == nil {
		s.others = make(map[[32]byte]bool, len(s.Others)/32)
		for o := s.Others; len(o) >= 32; o = o[32:] {
			s.others[[32]byte(o)] = true
		}
	}
	return s.others
}

func leafHash(id string) (h [32]byte) {
	b, _ := hex.DecodeString(leafOf(id))
	copy(h[:], b)
	return h
}

// other says whether an entry needs no more looking at.
func (s *state) other(id string) bool {
	set := s.otherSet()
	return set[leafHash(id)] || len(id) == 80 && set[sha256.Sum256([]byte(id))]
}

// addOther remembers it, unless there are too many already; it never forgets
// one for another, or a run would come round to the same names again.
func (s *state) addOther(h [32]byte, most int) bool {
	set := s.otherSet()
	if set[h] {
		return true
	}
	if len(set) >= most {
		return false
	}
	set[h] = true
	s.Others = append(s.Others, h[:]...)
	return true
}

// passKey is a hole's hash in Passed.
func passKey(class, key string) [32]byte { return sha256.Sum256([]byte(class + " " + key)) }

func (s *state) passedSet() map[[32]byte]bool {
	if s.passed == nil {
		s.passed = make(map[[32]byte]bool, len(s.Passed)/32)
		for o := s.Passed; len(o) >= 32; o = o[32:] {
			s.passed[[32]byte(o)] = true
		}
	}
	return s.passed
}

// pass counts a hole that gets no record of its own. A search names the same
// ones again in every run, so one that it named is counted only if it can be
// remembered; false if it can't.
func (s *state) pass(key string, h *hole, most int) bool {
	set, k := s.passedSet(), passKey(h.Class, key)
	if set[k] {
		return true
	}
	if len(set) < most {
		set[k] = true
		s.Passed = append(s.Passed, k[:]...)
	} else if h.ID != "" {
		return false
	}
	by := byScan
	if h.ID != "" {
		by = bySearch
	}
	p := s.PassedBy[h.Class+", "+by]
	if p == nil {
		p = &passedOver{Class: h.Class, By: by, Low: h.Index, High: h.Index, Since: h.Since}
		s.PassedBy[h.Class+", "+by] = p
	}
	p.Count++
	if h.ID == "" {
		p.Low, p.High = min(p.Low, h.Index), max(p.High, h.Index)
	} else {
		leaf := leafOf(h.ID)
		if p.LowID == "" {
			p.LowID, p.HighID = leaf, leaf
		}
		p.LowID, p.HighID = min(p.LowID, leaf), max(p.HighID, leaf)
	}
	return true
}

// waiting is about how many bytes the outbox has.
func (s *state) waiting() (n int) {
	for _, m := range s.Outbox {
		n += len(m.Title) + len(m.Body) + 200
	}
	return n
}

func (s *state) forgetOthers() { s.Others, s.others = nil, nil }

// settle moves entries that the owner was told of, and that can become no
// alarm, out of Items: anyone can log any number of those.
func (s *state) settle(ids map[string]bool, most int) {
	for id, settled := range ids {
		if it := s.Items[id]; settled && it != nil && it.Told && s.addOther(sha256.Sum256([]byte(id)), most) {
			delete(s.Items, id)
		}
	}
}

// cuts are the entries that may be left out beyond a bound, newest first: not
// the rows' own.
func (s *state) cuts(v verdict) []string {
	var ids []string
	for id := range s.Items {
		if !v.main[id] {
			ids = append(ids, id)
		}
	}
	sort.Slice(ids, func(i, j int) bool { return s.Items[ids[i]].LogIndex > s.Items[ids[j]].LogIndex })
	return ids
}

// cut leaves out entries beyond the bound, after their alarms were raised.
func (s *state) cut(v verdict, most int) {
	ids := s.cuts(v)
	for _, id := range ids[:max(len(ids)-most, 0)] {
		delete(s.Items, id)
	}
}

// post puts a message in the outbox. Alarms go out on every channel, the
// rest on the first alone.
func (s *state) post(now time.Time, severity, title, body string, to []string) {
	if severity != sevAlarm && severity != sevLow && len(to) > 1 {
		to = to[:1]
	}
	sum := sha256.Sum256([]byte(s.Name + "\x00" + now.UTC().Format(time.RFC3339Nano) + "\x00" + title + "\x00" + body))
	s.Outbox = append(s.Outbox, &message{ID: hex.EncodeToString(sum[:8]), At: now.UTC(), Severity: severity, Title: title, Body: body, To: append([]string(nil), to...)})
}

// merge takes a run's findings into the state and the outbox. An alarm that
// is no longer found ends only if the part of the run that would have found
// it was complete, and a sticky one only by an acknowledgment. acked says
// which findings the owner acknowledged.
func (s *state) merge(now time.Time, found []finding, complete map[string]bool, acked func(finding) bool, to []string, l limits) {
	// With so much waiting already, what was said once is not said again.
	remindNow := s.waiting() < l.MaxOutbox
	is := map[string]bool{}
	groups := map[string][]string{}
	var order []string
	say := func(severity, class, how, detail string) {
		k := severity + "\x00" + class + "\x00" + how
		if groups[k] == nil {
			order = append(order, k)
		}
		groups[k] = append(groups[k], detail)
	}
	for _, f := range found {
		switch f.Severity {
		case sevAlarm, sevLow:
			if acked(f) {
				continue
			}
			is[f.Key] = true
			o := s.Open[f.Key]
			switch {
			case o == nil:
				s.Open[f.Key] = &openAlarm{finding: f, Since: now, Sent: now}
				say(f.Severity, f.Class, "", f.Detail)
			case remindNow && now.Sub(o.Sent) >= remind:
				o.finding, o.Sent = f, now
				say(f.Severity, f.Class, "still open", f.Detail)
			default:
				o.finding = f
			}
		default:
			if it := s.Items[f.ID]; it != nil {
				if it.Told {
					continue
				}
				it.Told = true
			}
			say(f.Severity, f.Class, "", f.Detail)
		}
	}
	keys := make([]string, 0, len(s.Open))
	for k := range s.Open {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		o := s.Open[k]
		switch {
		case is[k]:
		case acked(o.finding):
			delete(s.Open, k)
			say(sevNotice, o.Class, "acknowledged", o.Detail)
		case !o.Sticky && complete[o.Scope]:
			delete(s.Open, k)
			say(sevNotice, o.Class, "over", o.Detail)
		case remindNow && now.Sub(o.Sent) >= remind:
			o.Sent = now
			say(o.Severity, o.Class, "still open", o.Detail)
		}
	}
	for _, k := range order {
		p := strings.SplitN(k, "\x00", 3)
		severity, class, how, details := p[0], p[1], p[2], groups[k]
		title := fmt.Sprintf("VettID release log, %s: %s", s.Name, class)
		if severity == sevAlarm {
			title = "ALARM " + title
		}
		if how != "" {
			title += " (" + how + ")"
		}
		if severity != sevReport && len(details) <= maxSingles {
			for _, d := range details {
				s.post(now, severity, title, d, to)
			}
			continue
		}
		// Every one of them is in a message that is stored with this state.
		parts := chunks(details, l.MaxMessage)
		for i, body := range parts {
			t := fmt.Sprintf("%s: %d", title, len(details))
			if len(parts) > 1 {
				t += fmt.Sprintf(" (part %d of %d)", i+1, len(parts))
			}
			s.post(now, severity, t, body, to)
		}
	}
}

// chunks joins lines into texts of at most about size bytes.
func chunks(lines []string, size int) []string {
	var out []string
	var b strings.Builder
	for _, l := range lines {
		if b.Len() > 0 && b.Len()+len(l) > size {
			out = append(out, b.String())
			b.Reset()
		}
		if b.Len() > 0 {
			b.WriteByte('\n')
		}
		b.WriteString(l)
	}
	return append(out, b.String())
}

// ---- what depends on the host -------------------------------------------------------

// stateStore keeps the state documents. Load's version is given back to
// Save, which refuses to replace anything else (errConflict): two runs at a
// time never undo each other's work. A document that is not there is nil.
type stateStore interface {
	Load(ctx context.Context, name string) (raw []byte, version string, err error)
	Save(ctx context.Context, name string, raw []byte, version string) (now string, err error)
}

var errConflict = errors.New("another run has changed the state meanwhile")

// notifier is one way to the owner. An error means that the message may not
// have arrived; it is sent again by the next run.
type notifier interface {
	Name() string
	Send(ctx context.Context, m *message) error
}

// heartbeat is put after a run that did its work for a name. Whoever takes
// it alarms when none comes: that is not the monitor's to do, since it is
// the monitor's own silence that it shows.
type heartbeat interface {
	Beat(ctx context.Context, name, checked string) error
}

// fileStore keeps each document in a folder of one machine.
type fileStore struct{ Dir string }

func (f fileStore) path(name string) string { return filepath.Join(f.Dir, name+".json") }

func version(b []byte) string {
	if b == nil {
		return ""
	}
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func (f fileStore) Load(_ context.Context, name string) ([]byte, string, error) {
	b, err := os.ReadFile(f.path(name))
	if errors.Is(err, os.ErrNotExist) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	if b == nil {
		b = []byte{}
	}
	return b, version(b), nil
}

func (f fileStore) Save(ctx context.Context, name string, raw []byte, was string) (string, error) {
	lock, err := os.OpenFile(f.path(name)+".lock", os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return was, err
	}
	defer lock.Close()
	if err := syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		return was, errConflict
	}
	_, is, err := f.Load(ctx, name)
	if err != nil {
		return was, err
	}
	if is != was {
		return was, errConflict
	}
	return version(raw), rekor.WriteFileAtomic(f.path(name), raw)
}

// fileNotifier writes each message as a file into a folder, for tests and
// for a host whose own job sends them.
type fileNotifier struct{ name, Dir string }

func (f fileNotifier) Name() string { return f.name }
func (f fileNotifier) Send(_ context.Context, m *message) error {
	b, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Join(f.Dir, f.name), 0o700); err != nil {
		return err
	}
	return rekor.WriteFileAtomic(filepath.Join(f.Dir, f.name, m.At.UTC().Format("20060102T150405Z")+"-"+m.ID+".json"), append(b, '\n'))
}

type fileHeartbeat struct {
	Dir string
	Now func() time.Time
}

func (f fileHeartbeat) Beat(_ context.Context, name, checked string) error {
	b, _ := json.Marshal(map[string]string{"name": name, "at": f.Now().UTC().Format(time.RFC3339), "checked": checked})
	return rekor.WriteFileAtomic(filepath.Join(f.Dir, "heartbeat-"+name+".json"), append(b, '\n'))
}
