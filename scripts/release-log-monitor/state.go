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
	// Items are the entries with a manifest key in them, by leaf hash.
	Items map[string]*item `json:"items,omitempty"`
	// Others are leaf hashes (their first 32 hex) that the index named and
	// that turned out to have no key of ours in them.
	Others []string `json:"others,omitempty"`
	others map[string]bool
	// Frozen is each inactive shard's final checkpoint, "<size>:<root hash>",
	// by tree ID: it never changes again.
	Frozen map[string]string `json:"frozen,omitempty"`
	// Open are the alarms that are open, by finding key.
	Open map[string]*openAlarm `json:"open,omitempty"`
	// Outbox is what is still to be sent.
	Outbox []*message `json:"outbox,omitempty"`
	// Keys are the watched keys' SPKIs (base64) at the last run.
	Keys []string `json:"keys,omitempty"`
	// Runs in a row without an answer: of the log, of master.
	LogFailures    int `json:"log_failures"`
	RecordFailures int `json:"record_failures"`
	// LagRuns counts the runs in a row that ended further behind than scanLag.
	LagRuns int `json:"lag_runs"`
	// Commit is master's at the last run; LastWhole when a run last checked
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

func newState(name string) *state {
	return &state{V: 1, Name: name, Scan: map[string]*scanned{}, Items: map[string]*item{}, Open: map[string]*openAlarm{}, Frozen: map[string]string{}}
}

func parseState(raw []byte, name string) (*state, error) {
	s := &state{}
	if err := strict(raw, s); err != nil {
		return nil, err
	}
	if s.V != 1 || s.Name != name {
		return nil, errors.New("not a state of this version and name")
	}
	if s.Frozen == nil {
		s.Frozen = map[string]string{}
	}
	if s.Scan == nil {
		s.Scan = map[string]*scanned{}
	}
	if s.Items == nil {
		s.Items = map[string]*item{}
	}
	if s.Open == nil {
		s.Open = map[string]*openAlarm{}
	}
	for leaf, it := range s.Items {
		if it == nil || !validID(it.ID) || it.leaf() != leaf {
			return nil, fmt.Errorf("entry %.80q is not what its name says", leaf)
		}
	}
	for tree, p := range s.Scan {
		if p == nil || p.To < p.From {
			return nil, fmt.Errorf("the scan of tree %.20q is malformed", tree)
		}
	}
	return s, nil
}

func (s *state) loadedPin() rekor.LoadedState { return rekor.ParseState(s.Pin) }

// other says whether a leaf hash is remembered as not ours.
func (s *state) other(leaf string) bool {
	if s.others == nil {
		s.others = map[string]bool{}
		for _, o := range s.Others {
			s.others[o] = true
		}
	}
	return s.others[leaf[:32]]
}

func (s *state) addOther(leaf string) {
	if s.other(leaf) {
		return
	}
	s.Others = append(s.Others, leaf[:32])
	s.others[leaf[:32]] = true
	if n := len(s.Others) - maxOthers; n > 0 {
		s.Others = s.Others[n:]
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
func (s *state) merge(now time.Time, found []finding, complete map[string]bool, acked func(finding) bool, to []string) {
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
			case now.Sub(o.Sent) >= remind:
				o.finding, o.Sent = f, now
				say(f.Severity, f.Class, "still open", f.Detail)
			default:
				o.finding = f
			}
		default:
			if it := s.Items[f.Leaf]; it != nil {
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
		case now.Sub(o.Sent) >= remind:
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
		body := strings.Join(details[:min(len(details), 50)], "\n")
		if len(details) > 50 {
			body += fmt.Sprintf("\nand %d more, in the run's output", len(details)-50)
		}
		s.post(now, severity, fmt.Sprintf("%s: %d", title, len(details)), body, to)
	}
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
