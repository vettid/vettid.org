package main

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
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
	// ours that were told and can become nothing else (settle). By tree. None
	// is forgotten while the watched keys stay the same, and none of a tree
	// that can't be read any more ever is.
	Others map[string][]byte `json:"others,omitempty"`
	others map[[32]byte]bool
	// Fresh: a key was pinned, and what is known was not yet gone through for it.
	Fresh bool `json:"fresh,omitempty"`
	// Holes are the entries that the log gives no usable answer for, while it
	// does for others: by ID, or by tree and the index in it (indexKey).
	Holes     map[string]*hole `json:"holes,omitempty"`
	HolePlace string           `json:"hole_place,omitempty"`
	// PassedBy counts the holes beyond MaxHoles, by class and by who came
	// across them: the scan of a tree, or the searches. Passed are the SHA-256
	// hashes, one after the other, of the IDs of the latter, which the index
	// names again in every run.
	Passed   []byte                 `json:"passed,omitempty"`
	PassedBy map[string]*passedOver `json:"passed_by,omitempty"`
	passed   map[[32]byte]bool
	// Acked are the ranges of unserved entries that the owner acknowledged, by
	// tree, with how many entries they stand for: none has a record of its own.
	Acked map[string]*ackedTree `json:"acked,omitempty"`
	// Good is an entry that the log served (its ID).
	Good string `json:"good,omitempty"`
	// Refused are the ranges that were ever refused, by key, with the latest
	// acknowledged_at that was: none takes effect later by itself.
	Refused map[string]string `json:"refused,omitempty"`
	// Shards is every tree that the log ever listed.
	Shards map[string]savedShard `json:"shards,omitempty"`
	// RowPlace is the serial that was last searched for in turn, and OpenPlace
	// the one among the rows that are searched for in every run.
	RowPlace  int64 `json:"row_place,omitempty"`
	OpenPlace int64 `json:"open_place,omitempty"`
	// Cut: there were more entries of ours that are alarms than MaxItems, so
	// some have none and may not be here.
	Cut bool `json:"cut,omitempty"`
	// LogKeys are the log keys (their IDs) that the roots had; Dropped those
	// whose removal the owner accepted.
	LogKeys []string `json:"log_keys,omitempty"`
	Dropped []string `json:"dropped,omitempty"`
	// Unread is, by tree, what the owner accepted as never read, with its log
	// key. It ends when the tree can be verified again.
	Unread map[string]*neverRead `json:"unread,omitempty"`
	// Open are the alarms that are open, by finding key.
	Open map[string]*openAlarm `json:"open,omitempty"`
	// Outbox is what is still to be sent.
	Outbox []*message `json:"outbox,omitempty"`
	// Kept are the messages that no channel took whole, and that no channel
	// waits for any more (deliver).
	Kept []*message `json:"kept,omitempty"`
	// GaveWay is when a text last gave way to a short one, by channel and text.
	GaveWay map[string]time.Time `json:"gave_way,omitempty"`
	// Went are the messages that a channel took since it was last seen to reach
	// the owner: if it turns out not to, they are sent again (reached).
	Went []*message `json:"went,omitempty"`
	lost bool       // there is no state, and this one is not written
	// Keys are the SPKIs (base64) of the keys that the log was last read
	// for, and that are watched until the owner accepts that one is gone.
	Keys []string `json:"keys,omitempty"`
	// Retired are the SPKIs of the keys whose removal the owner accepted:
	// their uses are told as notices.
	Retired []string `json:"retired,omitempty"`
	// RetiredCut: the last searches for those did not get to their end.
	RetiredCut bool `json:"retired_cut,omitempty"`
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
	// Saved is when this state was written.
	Saved time.Time `json:"saved,omitzero"`
	// Rules is the accepted snapshot of the repository's rules.
	Rules *rules `json:"rules,omitempty"`
	// Tested is the month of the last test message, and the ways it went.
	Tested string `json:"tested,omitempty"`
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

// neverRead: so many entries of a tree were never read for these keys
// (key_ids), those that the tree was to be read for.
type neverRead struct {
	Count uint64   `json:"count"`
	Keys  []string `json:"keys"`
}

// hole is an entry that the log did not serve, or not so that it verifies.
type hole struct {
	Class string `json:"class"`
	ID    string `json:"id,omitempty"`
	Tree  string `json:"tree,omitempty"`
	Index uint64 `json:"index"` // in the tree, if there is no ID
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
	Tree  string `json:"tree,omitempty"` // the scan's
	Count uint64 `json:"count"`
	Met   uint64 `json:"met"`  // in this reading of the tree: one that begins again meets the same ones
	Told  uint64 `json:"told"` // the count that the owner was last told of at once
	// The lowest and the highest: indexes in the tree, or leaf hashes.
	Low    uint64 `json:"low"`
	High   uint64 `json:"high"`
	LowID  string `json:"low_id,omitempty"`
	HighID string `json:"high_id,omitempty"`
}

// span is a range of indexes in a tree, both ends included.
type span struct {
	First uint64 `json:"first"`
	Last  uint64 `json:"last"`
}

// join adds a span to others, which stay in order and apart from each other.
func join(spans []span, x span) []span {
	var out []span
	for _, s := range spans {
		if s.Last+1 < x.First || x.Last+1 < s.First {
			out = append(out, s)
		} else {
			x = span{min(x.First, s.First), max(x.Last, s.Last)}
		}
	}
	out = append(out, x)
	slices.SortFunc(out, func(a, b span) int { return cmp.Compare(a.First, b.First) })
	return out
}

// within: joined spans hold all of x.
func within(spans []span, x span) bool {
	return slices.ContainsFunc(spans, func(s span) bool { return s.First <= x.First && x.Last <= s.Last })
}

// ackedTree is what the owner acknowledged in one tree, and how many unserved
// entries that stands for.
type ackedTree struct {
	Spans []span `json:"spans"`
	Count uint64 `json:"count"`
	Met   uint64 `json:"met"`
	Told  uint64 `json:"told"`
	// Least: the tree was read again since, so there may have been more.
	Least bool `json:"least,omitempty"`
}

func (a *ackedTree) holds(first, last uint64) bool {
	return a != nil && within(a.Spans, span{first, last})
}

// again: the scan of a tree begins again, and meets what it met before.
func (s *state) again(tree string) {
	if a := s.Acked[tree]; a != nil {
		a.Met, a.Least = 0, true
	}
	for _, p := range s.PassedBy {
		if p.Tree == tree {
			p.Met = 0
		}
	}
}

// exact says whether a count is one of all that it names, and not only a lower
// bound. The scan's is if the present reading went over all of it, and then it
// is that reading's; a search's, as long as each ID could be remembered.
func (s *state) exact(p *passedOver, most int) bool {
	if p.Tree == "" {
		return len(s.Passed)/32 < most
	}
	at := s.Scan[p.Tree]
	if at == nil || at.From > p.Low || at.To <= p.High {
		return false
	}
	p.Count = p.Met
	p.Told = min(p.Told, p.Count) // or it would have to double from more than there are
	return true
}

// drop forgets what the scan met in a tree.
func (s *state) drop(tree string) {
	delete(s.Scan, tree)
	maps.DeleteFunc(s.Holes, func(_ string, h *hole) bool { return h.Tree == tree })
	maps.DeleteFunc(s.PassedBy, func(_ string, p *passedOver) bool { return p.Tree == tree })
}

const byScan = "the scan"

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
	// Took are the channels that it arrived on: whole, or (false) only its beginning.
	Took map[string]bool `json:"took,omitempty"`
	// Parts are how many of its parts arrived, by channel and its limit (phone).
	Parts  map[string]int `json:"parts,omitempty"`
	Joined bool           `json:"joined,omitempty"` // of several (post)
	Short  bool           `json:"short,omitempty"`  // stands for one that a channel did not take
}

// on names its text on a channel.
func (m *message) on(channel string) string { return channel + " " + version([]byte(m.Body))[:32] }

// again is the message for one channel, as if that had not had it.
func (m *message) again(channel string) *message {
	c := &message{ID: m.ID, At: m.At, Severity: m.Severity, Title: m.Title, Body: m.Body, Joined: m.Joined, Short: m.Short, To: []string{channel}, Took: maps.Clone(m.Took)}
	delete(c.Took, channel)
	return c
}

// went notes what a channel took. Of more than most bytes the oldest go.
func (s *state) went(msgs []*message, most int) {
	s.Went = append(s.Went, msgs...)
	n := 0
	for i := len(s.Went) - 1; i >= 0; i-- {
		if n += s.Went[i].size(); n > most {
			s.Went = s.Went[i+1:]
			return
		}
	}
}

// size is about how many bytes it has in the state.
func (m *message) size() int { return len(m.Title) + len(m.Body) + 200 }

// whole are the channels that have all of it.
func (m *message) whole() (names []string) {
	for name, whole := range m.Took {
		if whole {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	return names
}

// short is what a channel gets, and then the others, for a message that it
// does not take.
func (m *message) short(s *state, channel string, err error) *message {
	name := s.Name
	title := fmt.Sprintf("VettID release log, %s: %s did not take a message", name, channel)
	if m.Severity == sevAlarm {
		title = "ALARM " + title
	}
	what, where := fmt.Sprintf("%.200q", m.Title), ""
	if has := m.whole(); m.Short {
		what = "itself a short one" // nothing of it is said again
	} else if has != nil {
		where = " Read it in " + strings.Join(has, ", ") + "."
	} else if s.lost {
		where = " No channel has taken it whole yet. There is no state to keep it in: the next run finds it again."
	} else {
		where = fmt.Sprintf(" No channel has taken it whole yet. The monitor keeps it in its state (%s.json) and sends it again with every run until one does.", name)
	}
	return &message{ID: version([]byte(m.ID + channel))[:16], At: m.At, Severity: m.Severity, Short: true, Title: title,
		Body: fmt.Sprintf("%s did not take message %s of %s: %s (%.200s).%s", channel, m.ID, m.At.UTC().Format(time.RFC3339), what, err, where)}
}

// keptAlready: a reminder says again what is kept.
func (s *state) keptAlready(m *message) bool {
	return strings.Contains(m.Title, "("+reminder+")") && slices.ContainsFunc(s.Kept, func(k *message) bool { return k.Body == m.Body })
}

// canKeep says whether there is room for it in most bytes.
func (s *state) canKeep(m *message, most int) bool {
	n := m.size()
	for _, k := range s.Kept {
		n += k.size()
	}
	return n <= most || s.keptAlready(m)
}

func (s *state) keep(m *message) {
	if !s.keptAlready(m) {
		s.Kept = append(s.Kept, m)
	}
}

// stateV is the state's format. It changes with every change of its members:
// there is no conversion.
const stateV = 6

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
	if s.Others == nil {
		s.Others = map[string][]byte{}
	}
	if s.Acked == nil {
		s.Acked = map[string]*ackedTree{}
	}
	if s.PassedBy == nil {
		s.PassedBy = map[string]*passedOver{}
	}
	if s.GaveWay == nil {
		s.GaveWay = map[string]time.Time{}
	}
	if s.Unread == nil {
		s.Unread = map[string]*neverRead{}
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
	if s.V != stateV || s.Name != name || len(s.Passed)%32 != 0 {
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
	for tree, o := range s.Others {
		if len(o)%32 != 0 {
			return nil, fmt.Errorf("the remembered entries of tree %.80q are malformed", tree)
		}
	}
	for tree, a := range s.Acked {
		if a == nil {
			return nil, fmt.Errorf("the acknowledged ranges of tree %.80q are malformed", tree)
		}
	}
	for tree, n := range s.Unread {
		if n == nil {
			return nil, fmt.Errorf("the unread entries of tree %.80q are malformed", tree)
		}
	}
	for k, o := range s.Open {
		if o == nil {
			return nil, fmt.Errorf("the open alarm %.80q is malformed", k)
		}
	}
	for _, m := range append(slices.Clone(s.Outbox), s.Kept...) {
		if m == nil {
			return nil, errors.New("a message that waits is malformed")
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
		s.others = map[[32]byte]bool{}
		for _, o := range s.Others {
			for ; len(o) >= 32; o = o[32:] {
				s.others[[32]byte(o)] = true
			}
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

// known is how many are remembered so.
func (s *state) known() int { return len(s.otherSet()) }

// addOther remembers it, unless there are too many already; it never forgets
// one for another, or a run would come round to the same names again.
func (s *state) addOther(tree string, h [32]byte, most int) bool {
	set := s.otherSet()
	if set[h] {
		return true
	}
	if len(set) >= most {
		return false
	}
	set[h] = true
	s.Others[tree] = append(s.Others[tree], h[:]...)
	return true
}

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
func (s *state) pass(h *hole, most int) bool {
	name, leaf := h.Class+", a search", ""
	if h.ID == "" {
		name = h.Class + ", tree " + h.Tree
	} else {
		set, k := s.passedSet(), sha256.Sum256([]byte(h.ID))
		if set[k] {
			return true
		}
		if len(set) >= most {
			return false
		}
		set[k] = true
		s.Passed = append(s.Passed, k[:]...)
		leaf = leafOf(h.ID)
	}
	p := s.PassedBy[name]
	if p == nil {
		p = &passedOver{Class: h.Class, Low: h.Index, High: h.Index, LowID: leaf, HighID: leaf}
		if h.ID == "" {
			p.Tree = h.Tree
		}
		s.PassedBy[name] = p
	}
	p.Met++
	p.Count = max(p.Count, p.Met)
	p.Low, p.High = min(p.Low, h.Index), max(p.High, h.Index)
	p.LowID, p.HighID = min(p.LowID, leaf), max(p.HighID, leaf)
	return true
}

// waiting is about how many bytes the outbox has.
func (s *state) waiting() (n int) {
	for _, m := range s.Outbox {
		n += m.size()
	}
	return n
}

// settle moves entries that the owner was told of, and that can become no
// alarm, out of Items: anyone can log any number of those.
func (s *state) settle(ids map[string]bool, most int) {
	for id, settled := range ids {
		if it := s.Items[id]; settled && it != nil && it.Told && s.addOther(treeOf(id), sha256.Sum256([]byte(id)), most) {
			delete(s.Items, id)
		}
	}
}

// test posts the month's test message: a way to the owner that is dead shows
// only when something has to go out on it.
func (s *state) test(now time.Time, to []string, l limits) {
	month, by := now.UTC().Format("January 2006"), strings.Join(to, ", ")
	if s.Tested == month+", "+by {
		return
	}
	s.Tested = month + ", " + by // a new way is tested at once
	s.post(now, sevTest, "VettID release log: test message, "+month, fmt.Sprintf("Sent on %s by: %s. Nothing is wrong. It comes on each of these ways with the first run of a month; if one is missing, that way is broken.", now.UTC().Format("2006-01-02"), by), to, l)
}

// post puts a message in the outbox. Alarms and the test go out on every
// channel, the rest on the first alone. None is ever dropped; but once l.MaxOutbox waits,
// what comes is joined, by severity and channel, into messages of
// l.MaxMessage, each of which still names every entry.
func (s *state) post(now time.Time, severity, title, body string, to []string, l limits) {
	if severity != sevAlarm && severity != sevLow && severity != sevTest && len(to) > 1 {
		to = to[:1]
	}
	id := func(m *message) {
		sum := sha256.Sum256([]byte(s.Name + "\x00" + now.UTC().Format(time.RFC3339Nano) + "\x00" + strings.Join(m.To, " ") + "\x00" + m.Title + "\x00" + m.Body))
		m.ID = hex.EncodeToString(sum[:8])
	}
	if s.waiting() < l.MaxOutbox {
		m := &message{At: now.UTC(), Severity: severity, Title: title, Body: body, To: append([]string(nil), to...)}
		id(m)
		s.Outbox = append(s.Outbox, m)
		return
	}
	for _, name := range to {
		i := slices.IndexFunc(s.Outbox, func(m *message) bool {
			return m.Joined && m.Severity == severity && m.To[0] == name && len(m.Body)+len(title)+len(body) < l.MaxMessage
		})
		if i < 0 {
			i = len(s.Outbox)
			t := fmt.Sprintf("VettID release log, %s: several findings, joined since many messages wait", s.Name)
			if severity == sevAlarm {
				t = "ALARM " + t
			}
			s.Outbox = append(s.Outbox, &message{At: now.UTC(), Severity: severity, Title: t, To: []string{name}, Joined: true})
		}
		m := s.Outbox[i]
		m.Parts = nil
		m.Body = strings.TrimPrefix(m.Body+"\n"+title+"\n"+body, "\n")
		id(m)
	}
}

const reminder = "still open"

// idle are the channels on which nothing waits.
func (s *state) idle(to []string) []string {
	return slices.DeleteFunc(slices.Clone(to), func(name string) bool {
		return slices.ContainsFunc(s.Outbox, func(m *message) bool { return slices.Contains(m.To, name) })
	})
}

// merge takes a run's findings into the state and the outbox. An alarm that
// is no longer found ends only if the part of the run that would have found
// it was complete, and a sticky one only by an acknowledgment. acked says
// which findings the owner acknowledged.
func (s *state) merge(now time.Time, found []finding, complete map[string]bool, acked func(finding) bool, to []string, l limits) {
	idle := s.idle(to) // where something waits, what was said once is not said again
	remindNow := len(idle) > 0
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
				say(f.Severity, f.Class, reminder, f.Detail)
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
			say(o.Severity, o.Class, reminder, o.Detail)
		}
	}
	for _, k := range order {
		p := strings.SplitN(k, "\x00", 3)
		severity, class, how, details := p[0], p[1], p[2], groups[k]
		to := to
		if how == reminder {
			to = idle
		}
		title := fmt.Sprintf("VettID release log, %s: %s", s.Name, class)
		if severity == sevAlarm {
			title = "ALARM " + title
		}
		if how != "" {
			title += " (" + how + ")"
		}
		if severity != sevReport && len(details) <= maxSingles {
			for _, d := range details {
				s.post(now, severity, title, d, to, l)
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
			s.post(now, severity, t, body, to, l)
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

// errRefused: a channel will never take this message, however often it is sent.
var errRefused = errors.New("refused for good")

// errCut: only the message's beginning fits the channel, and that arrived.
var errCut = errors.New("only its beginning was sent")

// errNobody: what is sent on this channel reaches nobody.
var errNobody = errors.New("the topic has no confirmed mailbox, so what is sent to it reaches nobody")

var errConflict = errors.New("another run has changed the state meanwhile")

// notifier is one way to the owner. An error means that the message may not
// have arrived; it is sent again by the next run. One that wraps errRefused
// means that sending it again is no use. One that can tell whether it reaches
// the owner at all has a method Reaches (run).
type notifier interface {
	Name() string
	Send(ctx context.Context, m *message) error
}

// heartbeat is put after a run that did its work for a name. Whoever takes
// it alarms when none comes: that is not the monitor's to do, since it is
// the monitor's own silence that it shows.
type heartbeat interface {
	Name() string // who takes it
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

func (fileHeartbeat) Name() string { return "the folder" }
func (f fileHeartbeat) Beat(_ context.Context, name, checked string) error {
	b, _ := json.Marshal(map[string]string{"name": name, "at": f.Now().UTC().Format(time.RFC3339), "checked": checked})
	return rekor.WriteFileAtomic(filepath.Join(f.Dir, "heartbeat-"+name+".json"), append(b, '\n'))
}
