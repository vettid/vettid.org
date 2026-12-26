package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// monitor is one run's surroundings. What depends on the host it runs on is
// behind the interfaces.
type monitor struct {
	Source    source
	Store     stateStore
	Notifiers []notifier // the first is the main channel, the second reaches the phone
	Hearts    []heartbeat
	Rules     *rulesClient
	HTTP      *http.Client
	Now       func() time.Time
	Sleep     func(ctx context.Context, d time.Duration) error
	// Base is a log's URL by host (tests).
	Base func(host string) string
	// Limits are defaults unless a test says otherwise.
	Limits *limits
	// ScanRequests and ScanTime override the scan's caps (an owner-run catch-up).
	ScanRequests int
	ScanTime     time.Duration
	Admin        admin
	// Read is readBody unless a test says otherwise.
	Read func(body []byte, keys []manifestKey) (facts, bool)
}

// admin is what an owner-run job asks for; the zero value asks nothing.
type admin struct {
	Bootstrap         bool
	BootstrapReplaces string // the SHA-256 of a state that can't be read
	Pin               rekor.Admin
	AcceptRules       string // the hash of the repository's rules as they are now
	AcceptMaster      string // the commit of a master that was rewritten
	AcceptKeyRemoval  string // the key_id of a key that left lib/config.ts
	AcceptLogKey      string // the ID of a log key that left the roots
	Unread            uint64 // with it: how many entries were never read
	ForgetShard       string // the ID of a tree that the log no longer lists
}

func (m *monitor) limits() limits {
	if m.Limits != nil {
		return *m.Limits
	}
	return defaults
}

// report is what a run did for one name, as its output.
type report struct {
	Name string `json:"name"`
	// Checked says what was looked at, in words; Unchecked what was not, and
	// why. A run that checked nothing says so and puts no heartbeat.
	Checked   []string `json:"checked"`
	Unchecked []string `json:"unchecked"`
	Entries   int      `json:"entries"`
	Rows      int      `json:"rows"`
	Behind    uint64   `json:"behind"` // entries the scan has still to read
	Scanned   uint64   `json:"scanned"`
	Warnings  []string `json:"warnings"`
	Findings  []string `json:"findings"`
	Open      []string `json:"open_alarms"`
	Unsent    int      `json:"unsent"`
	Commit    string   `json:"commit,omitempty"`
	Error     string   `json:"error,omitempty"`
	Heartbeat bool     `json:"heartbeat"`
	// Disorder is, by tree, how far entries read by the scan were out of the
	// order of their times.
	Disorder map[string]string `json:"disorder,omitempty"`
	// silent: no heartbeat, since something other than the budget kept the
	// search or the scan from its end.
	silent bool
	// blind: not one search of the log had an answer, or no key is pinned to
	// search it for.
	blind bool
}

func isUnavailable(err error) bool { return errors.Is(err, rekor.ErrUnavailable) }
func isStopped(err error) bool {
	return errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded)
}

func (m *monitor) to() []string {
	var out []string
	for _, n := range m.Notifiers {
		out = append(out, n.Name())
	}
	return out
}

// run does one name (a channel, or the repository's rules): loads its state,
// checks, writes the state back, sends what there is to send, and puts the
// heartbeat if it did its work.
func (m *monitor) run(ctx context.Context, name string, check func(ctx context.Context, s *state, r *report) runResult) *report {
	r := &report{Name: name, Checked: []string{}, Unchecked: []string{}, Warnings: []string{}, Findings: []string{}, Open: []string{}}
	if to := m.to(); len(to) == 1 {
		r.Warnings = append(r.Warnings, to[0]+" is the only way to the owner")
	}
	raw, was, err := m.Store.Load(ctx, name)
	if err != nil {
		r.Error = "the state could not be read: " + err.Error()
		return r
	}
	s := newState(name)
	var saved time.Time // when the state that was read was written
	keep := true        // the state can be written back
	var noState *finding
	if raw == nil || version(raw) == version([]byte{}) {
		if !m.Admin.Bootstrap {
			noState = &finding{Class: classNoState, Severity: sevAlarm, Key: classNoState, Detail: "there is no state: a first run, or a lost state, needs the owner's -bootstrap"}
		}
	} else if s, err = parseState(raw, name); err != nil {
		s = newState(name)
		if !m.Admin.Bootstrap || strings.ToLower(m.Admin.BootstrapReplaces) != version(raw) {
			noState = &finding{Class: classNoState, Severity: sevAlarm, Key: classNoState, Detail: fmt.Sprintf("the state can't be read: %v. To start clean: -channel %s -bootstrap -bootstrap-replaces %s", err, name, version(raw))}
		}
	} else if m.Admin.Bootstrap && (len(s.Pin) > 0 || s.Rules != nil) {
		r.Error = "-bootstrap refused: there is a state"
		return r
	}
	keep, saved = noState == nil, s.Saved

	res := check(ctx, s, r)
	if res.refused != nil {
		r.Error = res.refused.Error()
		return r
	}
	now := m.Now()
	if noState != nil {
		// What a checkpoint that is not there looks like says nothing more.
		res.findings = slices.DeleteFunc(res.findings, func(f finding) bool { return f.Key == classNoState })
		res.findings = append([]finding{*noState}, res.findings...)
	}
	s.merge(now, res.findings, res.complete, res.acked, m.to(), m.limits())
	if res.settle != nil {
		res.settle(s)
	}
	for _, f := range res.findings {
		r.Findings = append(r.Findings, f.Class+": "+f.Detail)
	}
	if keep && name == repositoryName {
		s.test(now, m.to(), m.limits())
	}
	open := func() {
		r.Open = []string{}
		for _, o := range s.Open {
			r.Open = append(r.Open, o.Class+": "+o.Detail)
		}
		sort.Strings(r.Open)
	}
	open()
	r.Entries = len(s.Items)
	whole := len(r.Unchecked) == 0 && len(r.Checked) > 0
	if whole {
		s.LastWhole = now.UTC()
	}
	// Writing back and sending go on when the run itself is stopped, each with
	// its own time from here on.
	step := func(d time.Duration, f func(ctx context.Context)) {
		sctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), d)
		defer cancel()
		f(sctx)
	}
	save := func() bool {
		step(time.Minute, func(ctx context.Context) { was, err = m.save(ctx, s, was) })
		if err != nil {
			r.Error = "the state could not be written: " + err.Error()
		}
		return err == nil
	}
	// The outbox is stored before anything is sent: a message may go out
	// twice, but none is lost with the run.
	if keep && !save() {
		// Another run may have found and sent the same. What this one found
		// is not in the state, so the next run finds it again.
		r.Unsent = len(s.Outbox)
		if age := now.Sub(saved); !saved.IsZero() && age >= 3*time.Hour && age%(24*time.Hour) > 65*time.Minute {
			r.Warnings = append(r.Warnings, "nobody was told of it by this run: that is done at first, and then once a day")
			return r
		}
		msg := &message{ID: version([]byte(name + now.UTC().Format(time.RFC3339Nano)))[:16], At: now.UTC(), Severity: sevAlarm,
			Title: "ALARM VettID release log, " + name + ": state not written", Body: r.Error + ". What this run found was not sent; the next run looks again."}
		step(time.Minute, func(ctx context.Context) {
			for _, n := range m.Notifiers {
				if err := n.Send(ctx, msg); err != nil {
					r.Warnings = append(r.Warnings, fmt.Sprintf("%s could not be told either: %v", n.Name(), err))
				}
			}
		})
		return r
	}
	deliver := func() { step(2*time.Minute, func(ctx context.Context) { m.deliver(ctx, s, r) }) }
	deliver()
	if keep && save() && !r.silent && len(r.Checked) > 0 && r.Unsent == 0 && r.Error == "" && ctx.Err() == nil {
		// Who takes them alarms when none comes, and the monitor when one of
		// them takes none.
		var failed []finding
		for _, h := range m.Hearts {
			step(time.Minute, func(ctx context.Context) { err = h.Beat(ctx, name, strings.Join(r.Checked, "; ")) })
			if err != nil {
				f := finding{Class: classHeartbeat, Severity: sevLow, Key: classHeartbeat + " " + h.Name(), Scope: scopeBeat,
					Detail: fmt.Sprintf("%s did not take it, so its alarm for a silent monitor can't be relied on: %v", h.Name(), err)}
				failed = append(failed, f)
				r.Findings = append(r.Findings, f.Class+": "+f.Detail)
				r.Error = "the heartbeat could not be put: " + f.Detail
			}
		}
		r.Heartbeat = len(failed) == 0
		s.merge(now, failed, map[string]bool{scopeBeat: true}, func(finding) bool { return false }, m.to(), m.limits())
		open()
		if len(s.Outbox) > 0 && save() {
			deliver()
			save()
		}
	}
	if ctx.Err() != nil && r.Error == "" {
		r.Error = "the run was stopped before its end"
	}
	return r
}

func (m *monitor) save(ctx context.Context, s *state, was string) (string, error) {
	s.Saved = m.Now().UTC()
	b, err := json.Marshal(s)
	if err != nil {
		return was, err
	}
	return m.Store.Save(ctx, s.Name, b, was)
}

// deliver sends what waits. A message that a channel refuses for good, or
// that has waited for shortAfter, gives way there to a short one that names it, so
// that it does not hold up the rest; but only once the short one has arrived,
// which it does not while the channel is down.
func (m *monitor) deliver(ctx context.Context, s *state, r *report) {
	var left []*message
	down := map[string]bool{} // these took no short one either
	for i := 0; i < len(s.Outbox); i++ {
		msg := s.Outbox[i]
		var to []string
		for _, name := range msg.To {
			i := slices.IndexFunc(m.Notifiers, func(n notifier) bool { return n.Name() == name })
			err := errors.New("no such channel")
			if i >= 0 {
				err = m.Notifiers[i].Send(ctx, msg)
			}
			if err != nil && i >= 0 && !down[name] && (errors.Is(err, errRefused) || m.Now().Sub(msg.At) >= shortAfter) {
				others := slices.DeleteFunc(m.to(), func(n string) bool { return n == name })
				short := msg.short(s.Name, name, others, err)
				if m.Notifiers[i].Send(ctx, short) == nil {
					r.Warnings = append(r.Warnings, fmt.Sprintf("%s did not take message %s (%v), and got a short one instead. The message: %s\n%s", name, msg.ID, err, msg.Title, msg.Body))
					if !msg.Short && len(others) > 0 {
						short.To = others
						s.Outbox = append(s.Outbox, short)
					}
					continue
				}
				down[name] = true
			}
			if err != nil {
				to = append(to, name)
				r.Warnings = append(r.Warnings, fmt.Sprintf("message %s was not sent by %s: %v", msg.ID, name, err))
			}
		}
		if msg.To = to; len(to) > 0 {
			left = append(left, msg)
		}
	}
	s.Outbox, r.Unsent = left, len(left)
}

// runResult is what a check gives back to run.
type runResult struct {
	findings []finding
	complete map[string]bool
	acked    func(finding) bool
	settle   func(*state) // after the findings are in the outbox
	refused  error        // an owner-run step that does not apply: nothing is recorded
}
