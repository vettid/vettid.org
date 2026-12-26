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
			if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "whether mail reaches you: the topic has no confirmed mailbox") || len(f.metrics) != n {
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
	mailboxes := ""
	env := func(n string) string {
		if n == "MONITOR_MAILBOXES" {
			return mailboxes
		}
		return "x"
	}
	m := &monitor{Now: time.Now}
	for v, want := range map[string]int{"": 1, "2": 2, "0": 0, "-1": 0, "two": 0} {
		mailboxes = v
		if err := m.useAWS(env); (err == nil) != (want > 0) || err == nil && m.Notifiers[0].(snsMail).mailboxes != want {
			t.Errorf("%q: %v", v, err)
		}
	}
	mailboxes = ""
	if err := m.useAWS(env); err != nil {
		t.Fatal(err)
	}
	if defaults.SendTime != 20*time.Second || defaults.FailTime != 30*time.Second {
		t.Error(defaults.SendTime, defaults.FailTime)
	}
	if m.RunTime != 48*time.Minute || m.KillTime != 56*time.Minute || m.Kill == nil {
		t.Errorf("%v %v", m.RunTime, m.KillTime)
	}
	pace := m.Notifiers[0].(snsMail).client.Options().HTTPClient.(*paced)
	if pace.every < 200*time.Millisecond {
		t.Error(pace.every)
	}
	if c := pace.next.(*http.Client); c.Timeout != 30*time.Second {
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

// ---- a channel that doesn't answer ---------------------------------------------------------------

// hanging answers nothing, as a service behind a dead line.
type hanging struct{ tries *int }

func (hanging) Name() string { return "mail" }
func (h hanging) Send(ctx context.Context, _ *message) error {
	*h.tries++
	<-ctx.Done()
	return errDown // and not what the context says
}

// The phone gets the first alarm in the same run, and mail is asked once.
func TestMailHangs(t *testing.T) {
	w := newWorld(t, "prod")
	w.limit(func(l *limits) { l.SendTime = 30 * time.Millisecond })
	n := 0
	w.mon.Notifiers = []notifier{hanging{&n}, w.phone}
	var ids []string
	for range 5 {
		ids = append(ids, w.log.id(w.unknown(pemOf(w.key))))
	}
	for run := 1; run <= 6; run++ {
		if r := w.run(); r.Heartbeat || n != run {
			t.Fatalf("run %d: %d tries, %+v", run, n, r)
		}
		for _, id := range ids {
			if firstOf(w.phone.got, id) != 1 {
				t.Errorf("run %d: the phone was told %d times", run, firstOf(w.phone.got, id))
			}
		}
	}
	// Also if the state can't be written.
	w.store.fail, n = errDown, 0
	if w.run(); n != 1 {
		t.Errorf("%d tries", n)
	}
}

// A mail service that fails slowly, inside the limit of each try, behind
// notices that wait: the phone gets the alarm in the same run all the same.
func TestMailFailsSlowly(t *testing.T) {
	w := newWorld(t, "prod")
	w.limit(func(l *limits) { l.FailTime = 50 * time.Millisecond })
	y := ways(w, "mail", "phone")
	y[0].how = func(*message) error { time.Sleep(30 * time.Millisecond); return errDown }
	var msgs []*message
	for range 9 {
		msgs = append(msgs, &message{Severity: sevNotice, Title: "T", Body: "x", To: []string{"mail"}})
	}
	msgs = append(msgs, &message{Severity: sevLow, Title: "T", Body: "low", To: []string{"mail", "phone"}}, &message{Severity: sevAlarm, Title: "T", Body: "alarm", To: []string{"mail", "phone"}})
	s := newState("prod")
	if r := w.outbox(s, msgs...); y[0].tries != 2 || r.Unsent != 11 || len(y[1].got) != 2 || y[1].got[0].Body != "alarm" {
		t.Errorf("%d tries, %+v", y[0].tries, r)
	}
	// Mail is back: its alarms come first, and the notices in their order.
	y[0].how = nil
	w.outbox(s)
	if n := len(y[0].got); n != 11 || y[0].got[0].Body != "alarm" || y[0].got[1].Body != "low" || y[0].got[2].ID != "m0" || y[0].got[10].ID != "m8" {
		t.Errorf("%q", all(y[0].got))
	}
	// Quick failures don't add up to that.
	y[0].how, y[0].tries = func(*message) error { return errDown }, 0
	w.limit(func(l *limits) { l.FailTime = time.Minute })
	msgs = nil
	for range 9 {
		msgs = append(msgs, &message{Severity: sevNotice, Title: "T", Body: "x", To: []string{"mail"}})
	}
	if w.outbox(s, msgs...); y[0].tries != 9 {
		t.Errorf("%d tries", y[0].tries)
	}
}

// Mails go out at a pace that SNS takes, its second tries included.
func TestMailPace(t *testing.T) {
	f := newFakeAWS(t)
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	mail := m.Notifiers[0].(snsMail)
	mail.pace.every = 60 * time.Millisecond
	began := time.Now()
	for range 3 {
		if err := mail.Send(context.Background(), &message{Title: "T", Body: "x"}); err != nil {
			t.Fatal(err)
		}
	}
	if d := time.Since(began); d < 120*time.Millisecond {
		t.Errorf("3 mails in %v", d)
	}
	f.down["sns"] = "refused"
	began = time.Now()
	if err := mail.Send(context.Background(), &message{Title: "T", Body: "x"}); err == nil || time.Since(began) < 180*time.Millisecond {
		t.Errorf("%v: three tries in %v", err, time.Since(began))
	}
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	mail.pace.every, began = 5*time.Second, time.Now()
	if err := mail.Send(ctx, &message{Title: "T", Body: "x"}); err == nil || time.Since(began) > 3*time.Second {
		t.Error("waited on")
	}
}

// The end of the time for all sends is not one channel's silence.
func TestTimeIsUp(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	mail.how = func(*message) error { return errDown }
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	r := &report{}
	if err := w.mon.send(ctx, "mail", &message{}, r); err == nil || len(r.off) != 0 {
		t.Errorf("%v %v", err, r.off)
	}
}

func TestSubscriptionsHang(t *testing.T) {
	w, f, p := onFake(t, "prod")
	w.limit(func(l *limits) { l.SendTime = 50 * time.Millisecond })
	id := w.log.id(w.unknown(pemOf(w.key)))
	f.hang = true
	r := w.run()
	if r.Heartbeat || firsts(p.got, id) != 1 || f.listed != 2 || !contains(r.Unchecked, "whether mail reaches you") {
		t.Errorf("listed %d times, %+v", f.listed, r)
	}
	f.hang = false
	if r := w.run(); !r.Heartbeat || firsts(f.mails, id) != 1 || f.listed != 3 { // once a run
		t.Errorf("listed %d times, %+v", f.listed, r)
	}
}

// ---- who gets the mails -----------------------------------------------------------------------------

func TestMailboxes(t *testing.T) {
	w, f, _ := onFake(t, "prod")
	if r := w.run(); !r.Heartbeat || !contains(r.Checked, "mail goes to confirmed mailboxes: 1") {
		t.Errorf("%+v", r)
	}
	f.protocol = "sqs"
	if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "whether mail reaches you: the topic has no confirmed mailbox") {
		t.Errorf("%+v", r)
	}
	f.protocol = "email"
	mail := w.mon.Notifiers[0].(snsMail)
	mail.mailboxes = 2
	w.mon.Notifiers[0] = mail
	id := w.log.id(w.unknown(pemOf(w.key)))
	if r := w.run(); r.Heartbeat || !contains(r.Unchecked, "whether mail reaches you: the topic has 1 confirmed mailboxes, and not 2") || firsts(f.mails, id) != 1 {
		t.Errorf("%+v", r)
	}
	// It is no check of the log: a run with nothing else in it checked nothing.
	w.src.err = errDown
	mail.mailboxes = 1
	w.mon.Notifiers[0] = mail
	if r := w.run(); contains(r.Checked, "mail goes") && len(r.Checked) == 1 {
		t.Errorf("%+v", r)
	}
}

// SNS took the mails of a run and then suspended the subscription: they come
// again once it is confirmed. Those before the last look at it don't.
func TestSuspended(t *testing.T) {
	w, f, _ := onFake(t, "prod")
	before := w.log.id(w.published(41).index)
	w.run()
	w.run()
	ids := []string{w.log.id(w.unknown(pemOf(w.key))), w.log.id(w.published(42).index)}
	r := w.run()
	if !r.Heartbeat {
		t.Fatalf("%+v", r)
	}
	went := w.stateIn(f).Went
	f.subs, f.mails = "PendingConfirmation", nil
	for range 2 {
		if r := w.run(); r.Heartbeat || r.Unsent == 0 || len(f.mails) != 0 {
			t.Errorf("%+v", r)
		}
	}
	f.subs = testTopic + ":0123"
	r = w.run()
	told := strings.Join(f.mails, "\n")
	if !r.Heartbeat || r.Unsent != 0 || !strings.Contains(told, ids[0]) || strings.Count(told, ids[1]) != strings.Count(all(went), ids[1]) || strings.Contains(told, before) {
		t.Errorf("%+v\n%q", r, f.mails)
	}
	// Once.
	f.mails = nil
	if w.run(); len(f.mails) != 0 || len(w.stateIn(f).Went) != 0 {
		t.Errorf("%q", f.mails)
	}
	// A run that sends in two goes notes each once.
	s, r := newState("prod"), &report{}
	s.Outbox = []*message{{ID: "1", Title: "T", Body: "x", To: []string{"mail"}}}
	w.mon.deliver(context.Background(), s, r)
	if w.mon.deliver(context.Background(), s, r); len(s.Went) != 1 {
		t.Errorf("%d", len(s.Went))
	}
	// While that can't be read, what goes out is remembered, up to a limit.
	s = newState("prod")
	s.went([]*message{{ID: "1", Body: strings.Repeat("x", 100)}, {ID: "2", Body: strings.Repeat("x", 100)}, {ID: "3"}}, 550)
	if len(s.Went) != 2 || s.Went[0].ID != "2" {
		t.Errorf("%d", len(s.Went))
	}
	// Another channel still has it, and this one not.
	m := (&message{ID: "1", Took: map[string]bool{"mail": true, "phone": true}}).again("mail")
	if !slices.Equal(m.whole(), []string{"phone"}) || !slices.Equal(m.To, []string{"mail"}) {
		t.Errorf("%+v", m)
	}
}

// ---- a text that a channel doesn't take, again and again ------------------------------------------------

// The reminders of an alarm whose text never goes through without a reason
// don't hold the heartbeat back, whether another channel has it or not.
func TestRemindersDontWait(t *testing.T) {
	for _, names := range [][]string{{"mail"}, {"mail", "phone"}} {
		t.Run(strings.Join(names, " "), func(t *testing.T) {
			w := newWorld(t, "prod")
			y := ways(w, names...)
			id := w.log.id(w.unknown(pemOf(w.key)))
			last := y[len(y)-1]
			last.how = func(m *message) error {
				if strings.Contains(m.Body, id) {
					return errDown
				}
				return nil
			}
			for run := 1; run <= 10*24; run++ {
				if r := w.run(); r.Heartbeat != (run >= 4) {
					t.Fatalf("run %d: %+v", run, r)
				}
			}
			if n := strings.Count(last.shorts(), "did not take message"); n < 9 {
				t.Errorf("%d short ones", n)
			}
			// It is up to the channel again once the text went through.
			last.how = nil
			for range 25 {
				w.run()
			}
			if n := len(w.state().GaveWay); n != 0 {
				t.Errorf("%d are remembered", n)
			}
		})
	}
}

func TestGaveWayIsForgotten(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	mail.how = notText(errNever)
	s := newState("prod")
	w.outbox(s, &message{Title: "T", Body: "x", To: []string{"mail"}})
	w.clock = w.clock.Add(2 * remind)
	w.outbox(s)
	if len(s.GaveWay) != 1 {
		t.Error("forgotten too early")
	}
	w.clock = w.clock.Add(2 * remind)
	w.outbox(s)
	if len(s.GaveWay) != 0 {
		t.Error("remembered for ever")
	}
}

// The phone always refuses the third part of a text that mail refuses too.
type thirdPart struct {
	*memPush
	broken bool
}

func (p *thirdPart) Push(ctx context.Context, severity, title, text string) error {
	if p.broken && strings.Contains(title, "(3/") {
		return errNever
	}
	return p.memPush.Push(ctx, severity, title, text)
}

func TestPartsAreSentOnce(t *testing.T) {
	w := newWorld(t, "prod")
	mail, p := ways(w, "mail")[0], &thirdPart{&memPush{limit: 500}, true}
	w.mon.Notifiers = append(w.mon.Notifiers, phone{p})
	mail.how = notText(errNever)
	s := newState("prod")
	w.outbox(s, &message{Title: "T", Body: strings.Repeat("x", 2250), To: []string{"mail", "phone"}})
	for range 20 {
		b := jsonOf(s) // as from one run to the next
		var err error
		if s, err = parseState(b, "prod"); err != nil {
			t.Fatal(err)
		}
		w.outbox(s)
	}
	count := func(part string) int { return strings.Count(strings.Join(p.got, "\n"), part) }
	if count("T (1/5)") != 1 || count("T (2/5)") != 1 || count("T (3/5)") != 0 || len(s.Kept) != 1 {
		t.Errorf("%q", p.got)
	}
	p.broken = false
	if w.outbox(s); count("T (1/5)") != 1 || count("T (3/5)") != 1 || count("T (5/5)") != 1 || len(s.Kept) != 0 {
		t.Errorf("%q", p.got)
	}
	// More text in the same message: from its beginning.
	s.Outbox = []*message{{Joined: true, Severity: sevAlarm, To: []string{"phone"}, Parts: map[string]int{"phone, 100": 3}}}
	s.post(w.clock, sevAlarm, "T", "y", []string{"phone"}, limits{MaxMessage: 1000})
	if len(s.Outbox) != 1 || s.Outbox[0].Parts != nil {
		t.Errorf("%+v", s.Outbox[0])
	}
}

// The owner read it and drops it.
func TestDropKept(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	mail.how = notText(errNever)
	id := w.log.id(w.published(41).index)
	w.run()
	kept := w.state().Kept
	if len(kept) != 1 {
		t.Fatal(len(kept))
	}
	w.mon.Admin.DropKept = "0123456789abcdef"
	if r := w.run(); !strings.Contains(r.Error, "no message with this ID is kept") || len(w.state().Kept) != 1 {
		t.Errorf("%+v", r)
	}
	w.mon.Admin.DropKept = kept[0].ID
	if r := w.run(); r.Error != "" || len(w.state().Kept) != 0 || !strings.Contains(strings.Join(r.Warnings, "\n"), id) {
		t.Errorf("%+v", r)
	}
	var out, errs strings.Builder
	if code := command(context.Background(), []string{"-dir", t.TempDir(), "-drop-kept", "x"}, &out, &errs); code != 2 {
		t.Errorf("without a name: %d", code)
	}
}

// Nothing is kept where there is no state to keep it in.
func TestShortOneWithoutState(t *testing.T) {
	w := newWorld(t, "prod")
	mail := ways(w, "mail")[0]
	mail.how = notText(errNever)
	w.store.docs = map[string][]byte{}
	r := w.run()
	if s := mail.shorts(); !strings.Contains(s, "There is no state to keep it in") || strings.Contains(s, "keeps it") || strings.Contains(strings.Join(r.Warnings, "\n"), "is kept in the state") {
		t.Errorf("%q\n%q", s, r.Warnings)
	}
}

// A start that says "ended" under a dropped log key: the line names the key.
func TestEndedCantBeProven(t *testing.T) {
	w := newWorld(t, "staging")
	id := dropped(t, w)
	size := uint64(len(w.log.shards[0].entries))
	w.mon.Admin.AcceptLogKey = id
	w.run()
	w.mon.Admin = admin{}
	w.open(w.run())
	k := mustKey(newKey(t))
	w.rec.Keys = append(slices.Clone(w.rec.Keys), k)
	w.rec.Start.Keys = append(w.rec.Start.Keys, keyStart{KeyID: k.ID, Shards: []shardStart{{TreeID: "1001", Start: size, Ended: true, unproven: id}}})
	line := fmt.Sprintf("the scan of tree 1001: its log key left the roots, and %d of its entries were never read. The start of key %s says that the tree had ended", size, k.ID)
	if r := w.run(); !contains(r.Unchecked, line) {
		t.Errorf("%q", r.Unchecked)
	}
	w.mon.Admin = admin{AcceptLogKey: id, Unread: size}
	w.run()
	w.mon.Admin = admin{}
	if r := w.run(); len(r.Unchecked) != 0 {
		t.Errorf("%q", r.Unchecked)
	}
}
