package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"slices"
	"strings"
	"testing"
	"time"
)

// ---- a text is always somewhere --------------------------------------------------------------------

// way is a channel that does with each message what how says, and counts the tries.
type way struct {
	*memNotifier
	tries int
	how   func(*message) error
}

func (y *way) Send(ctx context.Context, m *message) error {
	y.tries++
	if y.how != nil {
		if err := y.how(m); err != nil {
			return err
		}
	}
	return y.memNotifier.Send(ctx, m)
}

func (y *way) full(text string) (n int) {
	for _, m := range y.got {
		if !m.Short && strings.Contains(m.Body, text) {
			n++
		}
	}
	return n
}

func (y *way) shorts() string {
	return all(slices.DeleteFunc(slices.Clone(y.got), func(m *message) bool { return !m.Short }))
}

func ways(w *world, names ...string) (out []*way) {
	w.mon.Notifiers = nil
	for _, n := range names {
		y := &way{memNotifier: &memNotifier{name: n}}
		out = append(out, y)
		w.mon.Notifiers = append(w.mon.Notifiers, y)
	}
	return out
}

var errNever = fmt.Errorf("%w: x", errRefused)

// notText fails for every message in full and lets the short ones through.
func notText(err error) func(*message) error {
	return func(m *message) error {
		if m.Short {
			return nil
		}
		return err
	}
}

// passing fails once more, and then takes everything.
func passing() func(*message) error {
	n := 0
	return func(*message) error {
		if n++; n == 1 {
			return errDown
		}
		return nil
	}
}

// Mail alone is down for hours and comes back during a run: the notice of a
// new entry, which is sent only once, arrives.
func TestPassingFaultLosesNothing(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	id := w.log.id(w.published(41).index)
	mail.how = func(*message) error { return errDown }
	for range 4 {
		if r := w.run(); r.Heartbeat || r.Unsent == 0 {
			t.Fatalf("%+v", r)
		}
	}
	mail.how = passing()
	if r := w.run(); !r.Heartbeat || r.Unsent != 0 || mail.full(id) != 1 || len(w.state().Kept) != 0 {
		t.Errorf("%+v\n%q", r, all(mail.got))
	}
}

// Mail refuses the alarm for good, and the phone is down and then has one
// more fault. It has the text in the end, and nobody is sent to a channel
// that doesn't.
func TestNeitherNamesTheOther(t *testing.T) {
	w := newWorld(t, "prod")
	y := ways(w, "mail", "phone")
	id := w.log.id(w.unknown(pemOf(w.key)))
	y[0].how = func(m *message) error {
		if strings.Contains(m.Body, id) {
			return errNever
		}
		return nil
	}
	y[1].how = func(*message) error { return errDown }
	for range 4 {
		w.run()
	}
	y[1].how = passing()
	if r := w.run(); !r.Heartbeat || y[1].full(id) != 2 || // the alarm, and the notice that mail refused too
		len(w.state().Kept) != 0 {
		t.Errorf("%+v", r)
	}
	if s := y[0].shorts(); strings.Contains(s, "Read it in") || !strings.Contains(s, "keeps it in its state (prod.json)") || strings.Contains(y[1].shorts(), "Read it in mail") {
		t.Errorf("%q\n%q", s, y[1].shorts())
	}
}

// No channel takes it. The run's output may be lost with the task: the state
// has it, everything else goes on, and it arrives by itself.
func TestKeptUntilTaken(t *testing.T) {
	for name, c := range map[string]struct {
		err   error
		after int
		names []string
	}{"one, for good": {errNever, 1, []string{"mail"}}, "one, without a reason": {errDown, 4, []string{"mail"}}, "two, for good": {errNever, 1, []string{"mail", "phone"}}, "two, without a reason": {errDown, 4, []string{"mail", "phone"}}} {
		t.Run(name, func(t *testing.T) {
			w := newWorld(t, "prod")
			y := ways(w, c.names...)
			ids := []string{w.log.id(w.unknown(pemOf(w.key))), w.log.id(w.published(41).index)} // an alarm with its notice, and a notice
			for _, x := range y {
				x.how = func(m *message) error {
					if strings.Contains(m.Body, ids[0]) || strings.Contains(m.Body, ids[1]) {
						return c.err
					}
					return nil
				}
			}
			for run := 1; run <= 14*24; run++ {
				r := w.run()
				s := w.state()
				if run < c.after {
					if r.Heartbeat || len(s.Kept) != 0 {
						t.Fatalf("run %d: %+v", run, r)
					}
					continue
				}
				kept := all(s.Kept)
				// Its reminders are not kept beside it.
				if len(s.Kept) != 3 || !strings.Contains(kept, ids[0]) || !strings.Contains(kept, ids[1]) || !contains(r.Warnings, "message "+s.Kept[0].ID) {
					t.Fatalf("run %d: %+v\n%q", run, r, classesOf(s.Kept))
				}
				if c.after == 1 && (!r.Heartbeat || r.Unsent != 0) {
					t.Fatalf("run %d: %+v", run, r)
				}
			}
			for _, x := range y {
				if s := x.shorts(); strings.Contains(s, "Read it in") || !strings.Contains(s, "keeps it in its state (prod.json) and sends it again") {
					t.Errorf("%s: %q", x.name, s)
				}
			}
			last := y[len(y)-1]
			last.how = nil
			w.run()
			w.run()
			for _, id := range ids {
				if last.full(id) == 0 {
					t.Errorf("%s did not come", id)
				}
			}
			if last.full(ids[1]) != 1 || len(w.state().Kept) != 0 {
				t.Errorf("%d times, %d kept", last.full(ids[1]), len(w.state().Kept))
			}
		})
	}
}

// The task ends after the short one has gone out and before that is saved.
func TestEndsBeforeItIsKept(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	id := w.log.id(w.published(41).index)
	mail.how = func(m *message) error {
		w.store.fail = errDown // from here on nothing is saved
		return notText(errNever)(m)
	}
	if r := w.run(); r.Heartbeat || !strings.Contains(mail.shorts(), "mail did not take") {
		t.Fatalf("%+v", r)
	}
	w.store.fail, mail.how = nil, nil
	if r := w.run(); !r.Heartbeat || mail.full(id) != 1 {
		t.Errorf("%+v", r)
	}
}

// outbox delivers messages directly.
func (w *world) outbox(s *state, msgs ...*message) *report {
	r := &report{}
	for i, m := range msgs {
		if m.ID == "" {
			m.ID = fmt.Sprintf("m%d", i)
		}
		if m.At.IsZero() {
			m.At = w.clock
		}
	}
	s.Outbox = append(s.Outbox, msgs...)
	w.mon.deliver(context.Background(), s, r)
	return r
}

// Without room for it in the state, a message goes on waiting.
func TestNoRoomToKeep(t *testing.T) {
	w := newWorld(t, "prod")
	y := ways(w, "mail", "phone")
	y[0].how = notText(errNever)
	w.limit(func(l *limits) { l.MaxKeptTexts = 700 })
	text := func(n int) *message {
		return &message{ID: fmt.Sprint(n), Title: "T", Body: strings.Repeat("x", 300), To: []string{"mail"}}
	}
	y[1].how = notText(errNever)
	s := newState("prod")
	if r := w.outbox(s, text(1), text(2)); r.Unsent != 1 || len(s.Kept) != 1 || strings.Contains(all(y[0].got), "message 2") {
		t.Fatalf("%+v, %d kept", r, len(s.Kept))
	}
	// One that another channel has needs none.
	y[1].how = func(m *message) error {
		if m.ID == "3" {
			return nil
		}
		return notText(errNever)(m)
	}
	both := text(3)
	both.To = []string{"mail", "phone"}
	if r := w.outbox(s, both); r.Unsent != 1 || len(s.Kept) != 1 || !strings.Contains(y[0].shorts(), "Read it in phone.") {
		t.Errorf("%+v, %d kept", r, len(s.Kept))
	}
	y[0].how = nil
	if r := w.outbox(s); r.Unsent != 0 || len(s.Kept) != 0 || y[0].full("xxx") != 2 {
		t.Errorf("%+v, %d kept", r, len(s.Kept))
	}
	if defaults.MaxKeptTexts != 1<<20 {
		t.Error("RUNBOOK says 1 MB")
	}
}

// The phone has only the beginning of a long text: that is not the text, and
// it is not sent there again.
func TestBeginningIsNotTheText(t *testing.T) {
	w := newWorld(t, "prod")
	mail, p := ways(w, "mail")[0], &memPush{limit: 100}
	w.mon.Notifiers = append(w.mon.Notifiers, phone{p})
	mail.how = notText(errNever)
	s := newState("prod")
	w.outbox(s, &message{Title: "T", Body: strings.Repeat("x", 5000), To: []string{"mail", "phone"}})
	n := len(p.got)
	r := w.outbox(s)
	if len(s.Kept) != 1 || r.Unsent != 0 || strings.Contains(mail.shorts(), "Read it in") || len(p.got) != n {
		t.Errorf("%+v, %d kept, %q", r, len(s.Kept), mail.shorts())
	}
	mail.how = nil
	if w.outbox(s); len(s.Kept) != 0 || mail.full("xxx") != 1 {
		t.Errorf("%d kept", len(s.Kept))
	}
	// A notice is for mail alone. The phone gets its beginning once.
	mail.how, p.got = notText(errNever), nil
	w.outbox(s, &message{Title: "T", Body: strings.Repeat("y", 5000), To: []string{"mail"}})
	w.outbox(s)
	if n := strings.Count(strings.Join(p.got, "\n"), "(1/10)"); len(s.Kept) != 1 || n != 1 {
		t.Errorf("%d kept, sent %d times", len(s.Kept), n)
	}
}

// The other channel has the text. The one with the passing fault gets it all
// the same; one that refuses it for good is not asked twice.
func TestSentOnceMore(t *testing.T) {
	w := newWorld(t, "prod")
	y := ways(w, "mail", "phone")
	msg := func() *message {
		return &message{Title: "T", Body: "the text", To: []string{"mail", "phone"}, At: w.clock.Add(-shortAfter)}
	}
	y[0].how = passing()
	if r := w.outbox(newState("prod"), msg()); r.Unsent != 0 || y[0].full("the text") != 1 || y[1].full("the text") != 1 || y[1].shorts() != "" {
		t.Errorf("%+v %q", r, all(y[0].got))
	}
	y[0].how, y[0].tries = notText(errNever), 0
	if r := w.outbox(newState("prod"), msg()); r.Unsent != 0 || y[0].tries != 2 || !strings.Contains(y[0].shorts(), "Read it in phone.") {
		t.Errorf("%d tries, %+v", y[0].tries, r)
	}
}

// A message waits for a channel that a newer program doesn't have.
func TestChannelIsGone(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	s := newState("prod")
	r := w.outbox(s, &message{Title: "T", Body: "nobody has it", To: []string{"phone"}},
		&message{Title: "T", Body: "mail has it", To: []string{"phone"}, Took: map[string]bool{"mail": true}},
		&message{Title: "T", Body: "for both", To: []string{"mail", "phone"}})
	if r.Unsent != 0 || mail.full("nobody has it") != 1 || mail.full("mail has it") != 0 || mail.full("for both") != 1 {
		t.Errorf("%+v %q", r, all(mail.got))
	}
	// One that nobody has is not less unsent for it.
	mail.how = func(*message) error { return errDown }
	if r := w.outbox(newState("prod"), &message{Title: "T", Body: "x", To: []string{"phone"}}); r.Unsent != 1 {
		t.Errorf("%+v", r)
	}
	if n := strings.Count(strings.Join(r.Warnings, "\n"), "waited for a channel that is no longer there (phone)"); n != 2 {
		t.Errorf("%q", r.Warnings)
	}
}

// A channel that is down is tried once per message, and with one short one a run.
func TestDownIsNotTriedTwice(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	mail.how = func(*message) error { return errDown }
	var msgs []*message
	for range 5 {
		msgs = append(msgs, &message{Title: "T", Body: "x", To: []string{"mail"}, At: w.clock.Add(-shortAfter)})
	}
	if r := w.outbox(newState("prod"), msgs...); r.Unsent != 5 || mail.tries != 6 {
		t.Errorf("%d tries, %+v", mail.tries, r)
	}
}

// ---- a state that can't be written, and runs of different lengths -------------------------------------

// The time is taken after the check, whose length differs: every day has a
// message all the same.
func TestStateNotWrittenLateRuns(t *testing.T) {
	w := newWorld(t, "prod")
	w.store.fail = errDown
	start, told := w.clock, map[int]int{}
	for hour := 1; hour < 10*24; hour++ {
		w.clock = start.Add(time.Duration(hour) * time.Hour)
		if hour%24 == 0 {
			w.clock = w.clock.Add(-7 * time.Minute)
		} else if hour%24 == 1 {
			w.clock = w.clock.Add(40 * time.Minute)
		}
		n := len(w.phone.got)
		w.runNow(context.Background())
		told[(hour+1)/24] += len(w.phone.got) - n
	}
	for day := range 10 {
		if told[day] < 1 || told[day] > 3 {
			t.Errorf("day %d: told %d times", day, told[day])
		}
	}
}

// ---- entries that were never read ------------------------------------------------------------------------

// A later start file has the tree not ended any more for one of the keys that
// the owner accepted it for. That key's entries are fewer than the number
// accepted for another one, and still not accepted.
func TestAcceptedPerKey(t *testing.T) {
	w := newWorld(t, "staging")
	id := dropped(t, w)
	size := uint64(len(w.log.shards[0].entries))
	w.mon.Admin.AcceptLogKey = id
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run())
	pin := func(s shardStart) *keyStart {
		k := mustKey(newKey(t))
		w.rec.Keys = append(slices.Clone(w.rec.Keys), k)
		w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID, Shards: []shardStart{s}})
		return &w.rec.Start.Keys[len(w.rec.Start.Keys)-1]
	}
	pin(shardStart{TreeID: "1001"}) // unread from its beginning
	ended := pin(shardStart{TreeID: "1001", Checkpoint: w.log.checkpoint(0), Ended: true})
	w.mon.Admin = admin{AcceptLogKey: id, Unread: size}
	if r := w.run(); r.Error != "" {
		t.Fatal(r.Error)
	}
	w.mon.Admin = admin{}
	if r := w.run(); len(r.Unchecked) != 0 {
		t.Fatalf("%q", r.Unchecked)
	}
	// More are unread than were accepted.
	was := w.store.docs[w.ch.Name]
	st := w.state()
	st.Unread["1001"].Count = size - 1
	w.store.docs[w.ch.Name] = jsonOf(st)
	if r := w.run(); !contains(r.Unchecked, "the scan of tree 1001: its log key left the roots") {
		t.Errorf("%+v", r)
	}
	w.store.docs[w.ch.Name] = was
	if r := w.run(); len(r.Unchecked) != 0 {
		t.Errorf("%q", r.Unchecked)
	}
	ended.Shards[0].Ended = false
	if r := w.run(); !contains(r.Unchecked, "the scan of tree 1001: its log key left the roots") {
		t.Errorf("%+v", r)
	}
}

// ---- the AWS host -----------------------------------------------------------------------------------------

// Two names with one address: one's signs of life would hide the other's silence.
func TestSamePing(t *testing.T) {
	w, f, p := onFake(t, "prod")
	h := w.mon.Hearts[1].(pings)
	h.urls["staging"] = h.urls["prod"]
	n := len(f.pinged)
	r := w.run()
	if r.Heartbeat || len(f.pinged) != n || !contains(r.Open, classHeartbeat) || !strings.Contains(strings.Join(f.mails, "\n"), "another name has the same address") {
		t.Errorf("%+v", r)
	}
	for _, name := range []string{"staging", repositoryName} {
		if err := h.Beat(context.Background(), name, "x"); (err == nil) != (name == repositoryName) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if told := string(jsonOf(r)) + strings.Join(f.mails, "\n") + strings.Join(p.got, "\n"); strings.Contains(told, testCheck) {
		t.Errorf("%s", told)
	}
	// The alarm is sent by the run that raised it, not by the next one.
	if len(w.stateIn(f).Outbox) != 0 || !strings.Contains(strings.Join(p.got, "\n"), classHeartbeat) {
		t.Errorf("%q", p.got)
	}
}

type failing struct{ err error }

func (f failing) RoundTrip(*http.Request) (*http.Response, error) { return nil, f.err }

func TestNoAddressInErrors(t *testing.T) {
	address := "https://hc-ping.com" + checkOf("prod")
	for _, err := range []error{errors.New("dial " + address), errors.Join(io.EOF, errors.New(address)), fmt.Errorf("a %w", fmt.Errorf("%s: %w and %w", address, io.EOF, io.EOF)),
		&url.Error{Op: "Post", URL: address, Err: errors.New(address)}} {
		h := newPings(testPings())
		h.http.Transport, h.pause = failing{err}, 0
		if got := h.Beat(context.Background(), "prod", "x"); got == nil || strings.Contains(got.Error(), testCheck[1:]) {
			t.Errorf("%v", got)
		}
	}
	h := newPings(testPings())
	h.http.Transport, h.pause = failing{context.DeadlineExceeded}, 0
	if got := h.Beat(context.Background(), "prod", "x"); got == nil || got.Error() != "no answer in time" {
		t.Errorf("%v", got)
	}
	const role = "http://169.254.170.2/v2/credentials/of-the-task"
	if got := awsError("S3", fmt.Errorf("credentials: %w", &url.Error{Op: "Get", URL: role, Err: io.EOF})).Error(); got != "S3: EOF" {
		t.Error(got)
	}
}

// Only what SNS says of the message itself is for good.
func TestRefusalCodes(t *testing.T) {
	f := newFakeAWS(t)
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	f.refuse = "x"
	for code, forGood := range map[string]bool{"InvalidParameter": true, "ParameterValueInvalid": true, "ValidationException": true,
		"AccessDenied": false, "AuthorizationError": false, "Throttling": false, "Throttled": false, "NotFound": false, "InternalError": false, "ExpiredToken": false, "KMSThrottling": false} {
		f.code = code
		if err := m.Notifiers[0].Send(context.Background(), &message{Title: "T", Body: "x"}); err == nil || errors.Is(err, errRefused) != forGood || !strings.Contains(err.Error(), code) {
			t.Errorf("%s: %v", code, err)
		}
	}
}

func TestMailIsPrintable(t *testing.T) {
	f := newFakeAWS(t)
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	if err := m.Notifiers[0].Send(context.Background(), &message{Title: "T", Body: "a\x00b\x1b\xffc\nd"}); err != nil || len(f.mails) != 1 || f.mails[0] != "T\nT\n\na?b?\ufffdc\nd" {
		t.Errorf("%v %q", err, f.mails)
	}
}

// Without a confirmed subscription SNS takes the mails and nobody gets them.
func TestNobodyGetsTheMail(t *testing.T) {
	for _, subs := range []string{"PendingConfirmation", "Deleted", ""} {
		t.Run(subs, func(t *testing.T) {
			w, f, _ := onFake(t, "prod")
			n := len(f.metrics)
			f.subs = subs
			if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "whether mail reaches you: the topic has no confirmed subscription") || len(f.metrics) != n {
				t.Errorf("%+v", r)
			}
			id := w.log.id(w.published(41).index)
			for range 5 { // also after three hours
				w.run()
			}
			if len(f.mails) != 0 {
				t.Errorf("%q", f.mails)
			}
			f.subs = testTopic + ":0123"
			if r := w.run(); !r.Heartbeat || !strings.Contains(strings.Join(f.mails, "\n"), id) {
				t.Errorf("%+v", r)
			}
		})
	}
	// Whether there is one can't be read: that is no reason not to send.
	w, f, _ := onFake(t, "prod")
	id := w.log.id(w.published(41).index)
	f.list = "AuthorizationError"
	if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "whether mail reaches you: SNS: AuthorizationError") || !strings.Contains(strings.Join(f.mails, "\n"), id) {
		t.Errorf("%+v", r)
	}
}

// What a run on this host may take.
func TestRunTimes(t *testing.T) {
	m := &monitor{Now: time.Now}
	if err := m.useAWS(func(string) string { return "x" }); err != nil {
		t.Fatal(err)
	}
	if m.RunTime != 48*time.Minute || m.KillTime != 56*time.Minute || m.Kill == nil {
		t.Errorf("%v %v", m.RunTime, m.KillTime)
	}
	if c := m.Notifiers[0].(snsMail).client.Options().HTTPClient.(*http.Client); c.Timeout != 30*time.Second {
		t.Errorf("%v", c.Timeout)
	}
	w, _, _ := onFake(t, "prod")
	w.mon.Source = deadlined{t, w.src}
	w.mon.all(context.Background(), "prod")
}

type deadlined struct {
	t *testing.T
	*fakeSource
}

func (d deadlined) Load(ctx context.Context, last string) (*record, error) {
	if at, ok := ctx.Deadline(); !ok || time.Until(at) > 48*time.Minute {
		d.t.Errorf("%v %v", at, ok)
	}
	return d.fakeSource.Load(ctx, last)
}

// A run that hangs where no context reaches it is ended from outside, with
// exit code 1 and without a sign of life.
func TestHangingRunIsEnded(t *testing.T) {
	if os.Getenv("TEST_HANG") != "" {
		w, f, _ := onFake(t, "prod")
		beats := len(f.metrics)
		w.mon.RunTime, w.mon.KillTime = 20*time.Millisecond, 200*time.Millisecond
		w.src.on = func(int, *fakeSource) {
			fmt.Println("hangs,", len(f.metrics)-beats, "beats")
			select {}
		}
		w.mon.all(context.Background(), "prod")
		return
	}
	cmd := exec.Command(os.Args[0], "-test.run=^TestHangingRunIsEnded$", "-test.timeout=20s")
	cmd.Env = append(os.Environ(), "TEST_HANG=1")
	out, err := cmd.CombinedOutput()
	if exit := (*exec.ExitError)(nil); !errors.As(err, &exit) || exit.ExitCode() != 1 || !strings.Contains(string(out), "hangs, 0 beats") || !strings.Contains(string(out), "is ended now") {
		t.Errorf("%v: %s", err, out)
	}
}
