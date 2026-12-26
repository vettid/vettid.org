package main

import (
	"bufio"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/ecdsa"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/aws/retry"
)

// ---- a stand-in for the services ---------------------------------------------------------

const (
	testBucket  = "state-bucket"
	testAccount = "123456789012"
	testTopic   = "arn:aws:sns:us-east-1:" + testAccount + ":owner"
	testKeyID   = "AKIDTESTTESTTEST"
	testSecret  = "secret-access-key-of-the-test"
	testToken   = "session-token-of-the-test"
	testMailbox = "somebody@example.com"
	testCheck   = "/0123abcd-0123-4567-89ab-0123456789a"
)

func checkOf(name string) string {
	return testCheck + strconv.Itoa(slices.Index([]string{"prod", "staging", repositoryName}, name))
}

func testPings() string {
	all := map[string]string{}
	for _, n := range []string{"prod", "staging", repositoryName} {
		all[n] = "https://hc-ping.com" + checkOf(n)
	}
	return string(jsonOf(all))
}

type object struct {
	body       []byte
	etag, hash string
}

// fakeAWS stands for S3, SNS, CloudWatch and Healthchecks, each at its own
// host name. No request leaves this machine: toFake answers them all.
type fakeAWS struct {
	t        *testing.T
	mu       sync.Mutex
	dropped  bool // no answer
	noETag   bool
	refuse   string // SNS takes no message with this in it
	code     string // and says this
	subs     string // the topic's subscription (its ARN)
	protocol string
	hang     bool // SNS
	listed   int
	list     string // an error code instead of it
	docs     map[string]object
	puts     int
	down     map[string]string // by service: "refused", "lost" (done, but not answered) or an error code
	mails    []string          // subject, a line break, text
	metrics  []string
	pinged   []string
	answer   string // Healthchecks' instead of OK
}

func newFakeAWS(t *testing.T) *fakeAWS {
	return &fakeAWS{t: t, docs: map[string]object{}, down: map[string]string{}, code: "InvalidParameter", subs: testTopic + ":0123", protocol: "email"}
}

// toFake brings a request to a handler here or, if there is a URL, to the
// server of another process.
type toFake struct {
	to  http.Handler
	url string
}

func (d toFake) RoundTrip(r *http.Request) (*http.Response, error) {
	if err := r.Context().Err(); err != nil {
		return nil, err
	}
	c := r.Clone(r.Context())
	c.Host = r.URL.Host
	if d.url != "" {
		c.URL.Scheme, c.URL.Host = "http", strings.TrimPrefix(d.url, "http://")
		return http.DefaultTransport.RoundTrip(c)
	}
	if c.Body == nil {
		c.Body = http.NoBody
	}
	w := httptest.NewRecorder()
	d.to.ServeHTTP(w, c)
	if f, ok := d.to.(*fakeAWS); ok && f.hang && strings.HasPrefix(c.Host, "sns.") {
		<-r.Context().Done()
		return nil, r.Context().Err()
	}
	if f, ok := d.to.(*fakeAWS); ok && f.dropped {
		f.dropped = false
		return nil, io.ErrUnexpectedEOF
	}
	return w.Result(), nil
}

func fakeConfig(d toFake) aws.Config {
	return aws.Config{Region: "us-east-1", HTTPClient: &http.Client{Transport: d},
		Credentials: aws.CredentialsProviderFunc(func(context.Context) (aws.Credentials, error) {
			return aws.Credentials{AccessKeyID: testKeyID, SecretAccessKey: testSecret, SessionToken: testToken}, nil
		}),
		Retryer: func() aws.Retryer {
			return retry.NewStandard(func(o *retry.StandardOptions) {
				o.Backoff = retry.BackoffDelayerFunc(func(int, error) (time.Duration, error) { return 0, nil })
			})
		}}
}

// use puts a monitor on the stand-in, with a phone.
func (f *fakeAWS) use(m *monitor, p *memPush) { toFake{to: f}.use(m, p) }
func (d toFake) use(m *monitor, p *memPush) {
	m.onAWS(fakeConfig(d), testBucket, testTopic, 1, testPings())
	h := m.Hearts[1].(pings)
	h.http.Transport, h.pause = d, 0
	m.Hearts[1] = h
	m.Notifiers[0].(snsMail).pace.every = 0
	m.Notifiers = append(m.Notifiers, phone{p})
}

type memPush struct {
	limit int
	got   []string // severity, title, text
	fail  error
}

func (p *memPush) Limit() int { return p.limit }
func (p *memPush) Push(_ context.Context, severity, title, text string) error {
	if p.fail != nil {
		return p.fail
	}
	p.got = append(p.got, severity+"\n"+title+"\n"+text)
	return nil
}

func (f *fakeAWS) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	service := map[string]string{testBucket + ".s3.us-east-1.amazonaws.com": "s3", "sns.us-east-1.amazonaws.com": "sns", "monitoring.us-east-1.amazonaws.com": "cloudwatch", "hc-ping.com": "pings"}[r.Host]
	f.mu.Lock()
	defer f.mu.Unlock()
	down := f.down[service]
	body, _ := io.ReadAll(r.Body)
	switch {
	case service == "":
		f.t.Errorf("a request to %s", r.Host)
		w.WriteHeader(500)
		return
	case service != "pings" && !strings.Contains(r.Header.Get("Authorization"), "Credential="+testKeyID+"/"):
		f.t.Errorf("not signed: %s %s", r.Method, r.URL)
	case service == "pings" && len(body) > 0:
		f.t.Errorf("a ping says %q", body)
	}
	if down == "refused" {
		f.dropped = true
		return
	}
	if down != "" && down != "lost" {
		w.WriteHeader(map[bool]int{true: 409, false: 403}[down == "ConditionalRequestConflict"])
		text := fmt.Sprintf("<Error><Code>%s</Code><Message>User: arn:aws:sts::%s:assumed-role/x is not authorized with %s</Message></Error>", down, testAccount, testToken)
		if service != "s3" {
			text = "<ErrorResponse>" + text + "</ErrorResponse>"
		}
		fmt.Fprint(w, text)
		return
	}
	switch service {
	case "s3":
		f.object(w, r, body, down == "lost")
		return
	case "sns":
		q, err := queryOf(body)
		if q["Action"] == "ListSubscriptionsByTopic" && q["TopicArn"] == testTopic {
			f.listed++
			if f.list != "" {
				w.WriteHeader(403)
				fmt.Fprintf(w, "<ErrorResponse><Error><Code>%s</Code><Message>x</Message></Error></ErrorResponse>", f.list)
				return
			}
			fmt.Fprintf(w, "<ListSubscriptionsByTopicResponse><ListSubscriptionsByTopicResult><Subscriptions><member><SubscriptionArn>%s</SubscriptionArn><Endpoint>%s</Endpoint><Protocol>%s</Protocol></member></Subscriptions></ListSubscriptionsByTopicResult></ListSubscriptionsByTopicResponse>", f.subs, testMailbox, f.protocol)
			return
		}
		if err != nil || q["Action"] != "Publish" || q["TopicArn"] != testTopic || len(q["Subject"]) == 0 || len(q["Subject"]) > 99 || len(q["Message"]) > 262144 {
			f.t.Errorf("%v, %.200q", err, q)
		}
		if f.refuse != "" && strings.Contains(q["Message"], f.refuse) {
			w.WriteHeader(400)
			fmt.Fprint(w, "<ErrorResponse><Error><Code>"+f.code+"</Code><Message>x</Message></Error></ErrorResponse>")
			return
		}
		f.mails = append(f.mails, q["Subject"]+"\n"+q["Message"])
		fmt.Fprint(w, "<PublishResponse><PublishResult><MessageId>1</MessageId></PublishResult></PublishResponse>")
	case "cloudwatch":
		if !strings.HasSuffix(r.URL.Path, "/operation/PutMetricData") {
			f.t.Errorf("%s", r.URL)
		}
		if z, err := gzip.NewReader(bytes.NewReader(body)); err == nil {
			body, _ = io.ReadAll(z)
		}
		f.metrics = append(f.metrics, string(body)) // CBOR: its texts are there as they are
		w.Header().Set("Smithy-Protocol", "rpc-v2-cbor")
		w.Header().Set("Content-Type", "application/cbor")
		w.Write([]byte{0xa0})
	case "pings":
		f.pinged = append(f.pinged, r.URL.Path)
		if f.answer != "" {
			fmt.Fprint(w, f.answer)
			return
		}
		fmt.Fprint(w, "OK")
	}
}

func queryOf(body []byte) (map[string]string, error) {
	r := &http.Request{Method: "POST", Header: http.Header{"Content-Type": {"application/x-www-form-urlencoded"}}, Body: io.NopCloser(bytes.NewReader(body))}
	err := r.ParseForm()
	out := map[string]string{}
	for k, v := range r.PostForm {
		out[k] = v[0]
	}
	return out, err
}

func (f *fakeAWS) object(w http.ResponseWriter, r *http.Request, body []byte, lost bool) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	is, there := f.docs[name]
	refuse := func(status int, code string) {
		w.WriteHeader(status)
		fmt.Fprintf(w, "<Error><Code>%s</Code><Message>x</Message></Error>", code)
	}
	switch r.Method {
	case "GET", "HEAD":
		if !there {
			refuse(404, "NoSuchKey")
			return
		}
		if !f.noETag {
			w.Header().Set("ETag", is.etag)
		}
		w.Header().Set("x-amz-meta-sha256", is.hash)
		w.Header().Set("Content-Length", strconv.Itoa(len(is.body)))
		if r.Method == "GET" {
			w.Write(is.body)
		}
	case "PUT":
		none, match := r.Header.Get("If-None-Match"), r.Header.Get("If-Match")
		switch {
		case (none == "") == (match == "") || none != "" && none != "*":
			f.t.Errorf("a put with If-None-Match %q and If-Match %q", none, match)
			refuse(403, "AccessDenied")
			return
		case none != "" && there || match != "" && there && match != is.etag:
			refuse(412, "PreconditionFailed")
			return
		case match != "" && !there:
			refuse(404, "NoSuchKey")
			return
		}
		if strings.Contains(r.Header.Get("Content-Encoding"), "aws-chunked") {
			var err error
			if body, err = unchunk(body); err != nil {
				f.t.Error(err)
			}
		}
		f.puts++
		o := object{body, fmt.Sprintf(`"etag-%d"`, f.puts), r.Header.Get("x-amz-meta-sha256")}
		f.docs[name] = o
		if lost {
			f.dropped = true
			return
		}
		if !f.noETag {
			w.Header().Set("ETag", o.etag)
		}
	default:
		f.t.Errorf("%s %s", r.Method, r.URL)
		refuse(405, "MethodNotAllowed")
	}
}

func unchunk(b []byte) ([]byte, error) {
	var out []byte
	r := bufio.NewReader(bytes.NewReader(b))
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			return nil, err
		}
		size, _, _ := strings.Cut(strings.TrimSpace(line), ";")
		n, err := strconv.ParseInt(size, 16, 64)
		if err != nil || n == 0 {
			return out, err
		}
		piece := make([]byte, n+2)
		if _, err := io.ReadFull(r, piece); err != nil {
			return nil, err
		}
		out = append(out, piece[:n]...)
	}
}

// onFake is a world whose monitor has its state and its messages there.
func onFake(t *testing.T, name string) (*world, *fakeAWS, *memPush) {
	w, f, p := newWorld(t, name), newFakeAWS(t), &memPush{limit: 1024}
	f.use(w.mon, p)
	w.mon.Admin.Bootstrap = true
	if r := w.run(); r.Error != "" || !r.Heartbeat || len(r.Open) > 0 {
		t.Fatalf("%+v", r)
	}
	w.mon.Admin = admin{}
	return w, f, p
}

func (w *world) stateIn(f *fakeAWS) *state {
	w.t.Helper()
	s, err := parseState(f.docs[w.ch.Name+".json"].body, w.ch.Name)
	if err != nil {
		w.t.Fatal(err)
	}
	return s
}

// firsts counts the messages that tell of an entry for the first time.
func firsts(got []string, id string) (n int) {
	for _, m := range got {
		if strings.Contains(m, "ALARM") && strings.Contains(m, id) && !strings.Contains(m, "("+reminder+")") {
			n++
		}
	}
	return n
}

// ---- a run on it ------------------------------------------------------------------------------

func TestAWSRun(t *testing.T) {
	both(t, func(t *testing.T, x *world) {
		w, f, p := onFake(t, x.ch.Name)
		id := w.log.id(w.unknown(pemOf(w.key)))
		r := w.run()
		if r.Error != "" || !r.Heartbeat || !contains(r.Open, classUnknown) {
			t.Fatalf("%+v", r)
		}
		if firsts(f.mails, id) != 1 || firsts(p.got, id) != 1 {
			t.Errorf("%q\n%q", f.mails, p.got)
		}
		if m := f.metrics[len(f.metrics)-1]; len(f.metrics) != 2 || !strings.Contains(m, metricNamespace) || !strings.Contains(m, metricName) || !strings.Contains(m, w.ch.Name) {
			t.Errorf("%q", f.metrics)
		}
		if !slices.Equal(f.pinged, []string{checkOf(w.ch.Name), checkOf(w.ch.Name)}) {
			t.Errorf("%q", f.pinged)
		}
		if o := f.docs[w.ch.Name+".json"]; len(f.docs) != 1 || o.hash != version(o.body) {
			t.Errorf("%d objects, %s", len(f.docs), o.hash)
		}
	})
}

func TestS3Store(t *testing.T) {
	f, ctx := newFakeAWS(t), context.Background()
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	s := m.Store
	if raw, v, err := s.Load(ctx, "x"); raw != nil || v != "" || err != nil {
		t.Fatal(raw, v, err)
	}
	v, err := s.Save(ctx, "x", []byte("1"), "")
	if err != nil {
		t.Fatal(err)
	}
	for _, was := range []string{"", `"etag-0"`} {
		if _, err := s.Save(ctx, "x", []byte("2"), was); !errors.Is(err, errConflict) {
			t.Errorf("replaced a state it did not read (%q): %v", was, err)
		}
	}
	v, err = s.Save(ctx, "x", []byte("2"), v)
	if raw, is, _ := s.Load(ctx, "x"); err != nil || string(raw) != "2" || is != v {
		t.Errorf("%s %s %s %v", raw, is, v, err)
	}
	// Put, but the answer is lost: the second try is refused because of the first.
	f.down["s3"] = "lost"
	for i, was := range []string{v, ""} {
		name := []string{"x", "y"}[i]
		v, err := s.Save(ctx, name, []byte("3"), was)
		f.down["s3"] = ""
		if raw, is, _ := s.Load(ctx, name); err != nil || string(raw) != "3" || is != v {
			t.Errorf("%s %s %s %v", raw, is, v, err)
		}
		f.down["s3"] = "lost"
	}
	f.down["s3"] = ""
	// Two puts at the same time.
	f.down["s3"] = "ConditionalRequestConflict"
	if _, err := s.Save(ctx, "x", []byte("4"), v); !errors.Is(err, errConflict) {
		t.Errorf("409: %v", err)
	}
	f.down["s3"] = ""
	delete(f.docs, "x.json")
	if _, err := s.Save(ctx, "x", []byte("4"), v); !errors.Is(err, errConflict) {
		t.Errorf("a state that is gone: %v", err)
	}
	// Without a version, "" would mean that there was no state.
	f.noETag = true
	if _, err := s.Save(ctx, "z", []byte("5"), ""); err == nil {
		t.Error("saved without an ETag")
	}
	if _, _, err := s.Load(ctx, "z"); err == nil {
		t.Error("loaded without an ETag")
	}
	f.noETag = false
	// A refused read is not "no state".
	f.down["s3"] = "AccessDenied"
	if _, _, err := s.Load(ctx, "x"); err == nil {
		t.Error("read")
	}
}

func TestMail(t *testing.T) {
	f, ctx := newFakeAWS(t), context.Background()
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	// The stand-in refuses a subject or a text over the limit.
	title, body := strings.Repeat("title \u00e9 ", 30), strings.Repeat("line\n", 100_000)
	if err := m.Notifiers[0].Send(ctx, &message{Title: title, Body: body}); err != nil || len(f.mails) != 3 || !strings.Contains(f.mails[0], title) {
		t.Fatalf("%v, %d mails", err, len(f.mails))
	}
	n := 0
	for _, mail := range f.mails {
		n += strings.Count(mail, "line\n")
		if strings.ContainsRune(strings.SplitN(mail, "\n", 2)[0], '\u00e9') {
			t.Errorf("%.200q", mail)
		}
	}
	if n != 100_000 {
		t.Errorf("%d lines", n)
	}
}

// Of two runs at once, the second fails at its first save, and says so. What
// it found is neither lost nor told twice.
func TestTwoRuns(t *testing.T) {
	both(t, func(t *testing.T, x *world) {
		w, f, p := onFake(t, x.ch.Name)
		ids := []string{w.log.id(w.unknown(pemOf(w.key)))}
		var first *report
		w.src.loads = 0
		w.src.on = func(n int, _ *fakeSource) {
			if n == 1 { // the second run has loaded its state; the first one does all of its work now
				first = w.runNow(context.Background())
				ids = append(ids, w.log.id(w.unknown(pemOf(w.key)))) // only the second one finds this
			}
		}
		beats := len(f.pinged)
		second := w.run()
		w.src.on = nil
		if first.Error != "" || !first.Heartbeat {
			t.Errorf("%+v", first)
		}
		if !strings.Contains(second.Error, errConflict.Error()) || second.Heartbeat || len(f.pinged) != beats+1 {
			t.Errorf("%+v", second)
		}
		for _, got := range [][]string{f.mails, p.got} {
			if firsts(got, ids[0]) != 1 || firsts(got, ids[1]) != 0 || strings.Count(strings.Join(got, "\n"), "state not written") == 0 {
				t.Errorf("%q", got)
			}
		}
		if r := w.run(); r.Error != "" || !r.Heartbeat {
			t.Errorf("%+v", r)
		}
		for _, got := range [][]string{f.mails, p.got} {
			for _, id := range ids {
				if firsts(got, id) != 1 {
					t.Errorf("%s is told %d times: %q", id, firsts(got, id), got)
				}
			}
		}
	})
}

// An older state in the place of the present one hides nothing: what is newer
// is found and told again.
func TestOlderState(t *testing.T) {
	both(t, func(t *testing.T, x *world) {
		w, f, p := onFake(t, x.ch.Name)
		name := w.ch.Name + ".json"
		var older []object
		var ids []string
		for range 4 {
			older = append(older, f.docs[name])
			ids = append(ids, w.log.id(w.unknown(pemOf(w.key))))
			w.published(int64(41 + len(ids)))
			if r := w.run(); r.Error != "" || !r.Heartbeat {
				t.Fatalf("%+v", r)
			}
		}
		for n, o := range older {
			f.mails, p.got = nil, nil
			f.docs[name] = o
			r := w.run()
			if r.Error != "" || !r.Heartbeat || len(r.Open) != len(ids) {
				t.Fatalf("%+v", r)
			}
			for i, id := range ids {
				want := 0
				if i >= n {
					want = 1
				}
				if !strings.Contains(strings.Join(r.Open, "\n"), id) || firsts(f.mails, id) != want || firsts(p.got, id) != want {
					t.Errorf("state %d: entry %d is told %d and %d times", n, i, firsts(f.mails, id), firsts(p.got, id))
				}
			}
		}
	})
}

// Without a phone the mail has everything, and every run says that it is alone.
func TestNoPhone(t *testing.T) {
	w, f, _ := onFake(t, "prod")
	w.mon.Notifiers = w.mon.Notifiers[:1]
	id := w.log.id(w.unknown(pemOf(w.key)))
	r := w.run()
	if r.Error != "" || !r.Heartbeat || firsts(f.mails, id) != 1 || !contains(r.Warnings, "mail is the only way") {
		t.Errorf("%+v", r)
	}
}

// ---- 14 days without them -----------------------------------------------------------------------

func TestServicesDown(t *testing.T) {
	for _, down := range [][]string{{"s3"}, {"sns"}, {"cloudwatch"}, {"pings"}, {"s3", "sns", "cloudwatch", "pings"}} {
		t.Run(strings.Join(down, " "), func(t *testing.T) {
			w, f, p := onFake(t, "staging")
			off := func(s string) bool { return slices.Contains(down, s) }
			f.mails, p.got, f.pinged, f.metrics = nil, nil, nil, nil
			var ids []string
			for hour := range 14 * 24 {
				for _, s := range down {
					f.down[s] = []string{"refused", "AccessDenied"}[hour%2]
				}
				if hour%48 == 24 {
					ids = append(ids, w.log.id(w.unknown(pemOf(w.key))))
				}
				r := w.run()
				if r.Heartbeat {
					t.Fatalf("hour %d: %+v", hour, r)
				}
				if r.Heartbeat == (r.Error != "" || r.Unsent > 0 || len(r.Unchecked) > 0) {
					t.Fatalf("hour %d: %+v", hour, r)
				}
			}
			beats := func(service string, got []string) {
				want := 14 * 24
				if off("s3") || off("sns") || off(service) {
					want = 0
				}
				if len(got) != want {
					t.Errorf("%d signs of life at %s, not %d", len(got), service, want)
				}
			}
			beats("cloudwatch", f.metrics)
			beats("pings", f.pinged)
			for service, name := range map[string]string{"cloudwatch": "CloudWatch", "pings": "Healthchecks"} {
				told := func(got []string) (first, again int) {
					for _, m := range got {
						if strings.Contains(m, classHeartbeat) && strings.Contains(m, name+" did not take it") {
							if strings.Contains(m, "("+reminder+")") {
								again++
							} else {
								first++
							}
						}
					}
					return
				}
				wantFirst, wantAgain := 0, 0
				if off(service) && !off("s3") {
					wantFirst, wantAgain = 1, 13
				}
				for _, got := range [][]string{f.mails, p.got} {
					if first, again := told(got); first != wantFirst || again != wantAgain {
						t.Errorf("%s: told %d times, and again %d times", name, first, again)
					}
				}
			}

			f.down = map[string]string{}
			for range 3 {
				w.run()
			}
			r := w.run()
			if r.Error != "" || !r.Heartbeat || len(r.Open) != len(ids) || len(w.stateIn(f).Outbox) != 0 {
				t.Errorf("%+v", r)
			}
			for _, got := range [][]string{f.mails, p.got} {
				for _, id := range ids {
					if n := firsts(got, id); n != 1 {
						t.Errorf("an entry was told %d times", n)
					}
				}
			}
			over := 0
			for _, m := range f.mails {
				if strings.Contains(m, classHeartbeat+" (over)") {
					over++
				}
			}
			if want := len(slices.DeleteFunc(slices.Clone(down), func(s string) bool { return s != "cloudwatch" && s != "pings" })); !off("s3") && over != want {
				t.Errorf("its end was told %d times, not %d", over, want)
			}
		})
	}
}

// ---- the signs of life at Healthchecks -------------------------------------------------------------

func TestPings(t *testing.T) {
	f, ctx := newFakeAWS(t), context.Background()
	m := &monitor{Now: time.Now}
	f.use(m, &memPush{})
	h := m.Hearts[1].(pings)
	if err := h.Beat(ctx, "prod", "x"); err != nil || len(f.pinged) != 1 {
		t.Fatal(err)
	}
	for _, a := range []string{"OK (not found)", "OK (rate limited)", "<html>" + testCheck, " "} {
		f.answer, f.pinged = a, nil
		if err := h.Beat(ctx, "prod", "x"); err == nil || len(f.pinged) != 3 || strings.Contains(err.Error(), testCheck) {
			t.Errorf("%q: %v, after %d", a, err, len(f.pinged))
		}
	}
	f.answer, f.pinged = "", nil
	if err := h.Beat(ctx, "nobody", "x"); err == nil {
		t.Error("a check without an address")
	}
	for _, secret := range []string{"", "https://hc-ping.com" + checkOf("prod"), `{"prod":"http://hc-ping.com` + checkOf("prod") + `"}`, `{"prod":"https://hc-ping.com.example` + checkOf("prod") + `"}`, `{"prod":"https://hc-ping.com` + checkOf("prod") + `/fail"}`} {
		if err := newPings(secret).Beat(ctx, "prod", "x"); err == nil || strings.Contains(err.Error(), testCheck) {
			t.Errorf("%q: %v", secret, err)
		}
	}
	// A redirect is not followed.
	away := 0
	h.http.Transport = toFake{to: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		away++
		http.Redirect(w, r, "/elsewhere"+r.URL.Path, http.StatusFound)
	})}
	if err := h.Beat(ctx, "prod", "x"); err == nil || away != 3 || strings.Contains(err.Error(), testCheck) {
		t.Errorf("%v, %d requests", err, away)
	}
}

// ---- secrets ------------------------------------------------------------------------------------------

// Whatever fails, and however, no output, error or message has a secret in it,
// nor the account.
func TestNoSecretTold(t *testing.T) {
	for _, how := range []string{"refused", "AccessDenied", "ExpiredToken", "stopped"} {
		for _, down := range []string{"s3", "sns", "cloudwatch", "pings", "later s3"} {
			t.Run(down+" "+how, func(t *testing.T) {
				w, f, p := onFake(t, "prod")
				w.unknown(pemOf(w.key))
				set := func() { f.down[strings.TrimPrefix(down, "later ")] = how }
				if strings.HasPrefix(down, "later") { // the state can be read, but not written
					w.src.on = func(int, *fakeSource) { set() }
				} else {
					set()
				}
				ctx := context.Background()
				if how == "stopped" {
					f.down = map[string]string{}
					c, cancel := context.WithCancel(ctx)
					cancel()
					ctx = c
				}
				r := w.runNow(ctx)
				if how != "stopped" && r.Error == "" && r.Unsent == 0 {
					t.Errorf("nothing failed: %+v", r)
				}
				f.down, w.src.on = map[string]string{}, nil
				w.run()
				told := string(jsonOf(r)) + strings.Join(f.mails, "\n") + strings.Join(p.got, "\n") + string(f.docs["prod.json"].body)
				for _, secret := range []string{testCheck, testKeyID, testSecret, testToken, testAccount, testMailbox} {
					if strings.Contains(told, secret) {
						t.Errorf("%s is told: %.2000s", secret, told)
					}
				}
			})
		}
	}
	// The place where the task's credentials come from.
	const role = "/v2/credentials/of-the-task"
	m := &monitor{Now: time.Now}
	err := m.useAWS(func(n string) string {
		return map[string]string{"AWS_REGION": "us-east-1", "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI": role, "MONITOR_BUCKET": testBucket, "MONITOR_TOPIC": testTopic, "MONITOR_PINGS": testPings()}[n]
	})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if _, _, err := m.Store.Load(ctx, "prod"); err == nil || strings.Contains(err.Error(), role) {
		t.Errorf("%v", err)
	}
}

// git, which the monitor starts, gets none of it.
func TestGitGetsNoSecret(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(dir+"/git", []byte("#!/bin/sh\nenv\n"), 0o700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir+":"+os.Getenv("PATH"))
	t.Setenv("MONITOR_PINGS", testPings())
	t.Setenv("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI", "/v2/credentials/x")
	out, err := gitSource{Dir: "."}.git(context.Background(), "x")
	if err != nil || !strings.Contains(string(out), "PATH="+dir) || strings.Contains(string(out), "MONITOR_") || strings.Contains(string(out), "AWS_") {
		t.Errorf("%v %s", err, out)
	}
}

func TestAWSNeedsItsTask(t *testing.T) {
	for _, n := range []string{"AWS_REGION", "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI", "MONITOR_BUCKET", "MONITOR_TOPIC", "MONITOR_PINGS"} {
		t.Setenv(n, "")
	}
	var out, errs strings.Builder
	if code := command(context.Background(), []string{"-host", "aws"}, &out, &errs); code != 2 || !strings.Contains(errs.String(), "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI") {
		t.Errorf("%d %s", code, errs.String())
	}
}

// ---- the phone ----------------------------------------------------------------------------------------

func TestParts(t *testing.T) {
	long := strings.Repeat("a line of some words\n", 60)
	for _, text := range []string{"", "short", long, strings.Repeat("x", 1000), "x" + strings.Repeat("\u00e9", 400)} {
		got := parts(text, 100, 0)
		for _, p := range got {
			if len(p) > 100 || strings.ToValidUTF8(p, "") != p {
				t.Errorf("%q", p)
			}
		}
		if strings.Join(got, "") != text {
			t.Errorf("%q is not all of %q", got, text)
		}
	}
	for n, want := range map[int]int{1000: 10, 1001: 10, 5000: 10} {
		got := parts(strings.Repeat("x", n), 100, 10)
		if len(got) != want || len(got[9]) > 100 || strings.HasSuffix(got[9], seeMail) != (n > 1000) {
			t.Errorf("%d: %q", n, got)
		}
	}
	p := &memPush{limit: 100}
	n := phone{p}
	if err := n.Send(context.Background(), &message{Severity: sevAlarm, Title: "T", Body: "short\x00\xff"}); err != nil || p.got[0] != "alarm\nT\nshort?\ufffd" {
		t.Errorf("%v %q", err, p.got)
	}
	p.got = nil
	if err := n.Send(context.Background(), &message{Title: "T", Body: strings.Repeat("x", 250)}); err != nil || len(p.got) != 3 || !strings.Contains(p.got[2], "T (3/3)\n") {
		t.Errorf("%v %q", err, p.got)
	}
	p.fail = errDown
	if n.Send(context.Background(), &message{Title: "T", Body: "x"}) == nil {
		t.Error("a part that was not sent is an error")
	}
}

// ---- the monthly test ------------------------------------------------------------------------------------

func TestMonthlyTest(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, map[bool]string{true: `[]`, false: `{"protected":false,"protection":{}}`}[strings.HasSuffix(r.URL.Path, "rulesets")])
	}))
	defer srv.Close()
	f, p, clock := newFakeAWS(t), &memPush{limit: 1024}, t0
	mon := &monitor{Now: func() time.Time { return clock }, Rules: &rulesClient{Base: srv.URL, Repo: "o/r", HTTP: srv.Client()}}
	f.use(mon, p)
	run := func() *report { return mon.run(context.Background(), repositoryName, mon.checkRules) }
	count := func(got []string, date string) (n int) {
		for _, m := range got {
			if strings.Contains(m, "test message") && strings.Contains(m, "Sent on "+date+" by: mail, phone.") {
				n++
			}
		}
		return n
	}
	if run(); count(f.mails, "2027-03-01") != 0 {
		t.Error("a test message for a state that is not kept: it would come every hour")
	}
	mon.Admin.Bootstrap = true
	run()
	mon.Admin = admin{}
	for clock.Before(t0.AddDate(0, 2, 0)) {
		// The phone is down over the turn of the first month: it comes later.
		p.fail = nil
		if d := clock.Format("01-02"); d == "04-01" || d == "04-02" {
			p.fail = errDown
		}
		run()
		clock = clock.Add(time.Hour)
	}
	for _, got := range [][]string{f.mails, p.got} {
		for date, want := range map[string]int{"2027-03-01": 1, "2027-04-01": 1, "2027-05-01": 1} {
			if n := count(got, date); n != want {
				t.Errorf("%s: %d times, %q", date, n, got)
			}
		}
		if len(got) > 5 {
			t.Errorf("%q", got)
		}
	}
	mon.Notifiers = append(mon.Notifiers, &memNotifier{name: "new"})
	run()
	if got := mon.Notifiers[2].(*memNotifier).got; len(got) != 1 || got[0].Severity != sevTest {
		t.Errorf("a new way is not tested at once: %+v", got)
	}
}

// ---- the clone -------------------------------------------------------------------------------------------------

func TestClone(t *testing.T) {
	up, _ := newRepo(t)
	up.commit()
	up.git("tag", "a-tag")
	up.git("branch", "another")
	src := gitSource{Dir: t.TempDir() + "/a/b", From: "file://" + up.dir, Clone: true}
	for range 2 { // the second time it is there
		r, err := src.Load(context.Background(), "")
		if err != nil || r.Commit != up.git("rev-parse", "master") {
			t.Fatalf("%+v %v", r, err)
		}
	}
	if refs, err := src.git(context.Background(), "for-each-ref"); err != nil || strings.Contains(string(refs), "tag") || strings.Contains(string(refs), "another") {
		t.Errorf("more than master is cloned: %s %v", refs, err)
	}
	if !vettidRemote.MatchString(gitSource{}.origin()) {
		t.Error("-fetch would refuse what -clone clones")
	}
	src.Dir, src.From = t.TempDir()+"/c", "file:///nowhere"
	if _, err := src.Load(context.Background(), ""); err == nil {
		t.Error("cloned from nowhere")
	}
}

// ---- memory with the largest state ----------------------------------------------------------------------------------

// The run is a process of its own: this one has the log and the services.
func TestMemory(t *testing.T) {
	if url := os.Getenv("TEST_MEMORY_AWS"); url != "" {
		memoryChild(t, url)
		return
	}
	if testing.Short() {
		t.Skip()
	}
	w := newWorld(t, "prod")
	f := newFakeAWS(t)
	raw := jsonOf(largestState(w))
	f.docs["prod.json"] = object{raw, `"etag-0"`, version(raw)}
	srv := httptest.NewServer(f)
	defer srv.Close()
	cmd := exec.Command(os.Args[0], "-test.run=^TestMemory$", "-test.v")
	cmd.Env = append(os.Environ(), "TEST_MEMORY_AWS="+srv.URL, "TEST_MEMORY_LOG="+w.log.srv.URL, "TEST_MEMORY_KEYS="+b64(spkiOf(w.key))+" "+b64(spkiOf(w.log.key)), "TEST_MEMORY_NOW="+w.clock.Add(25*time.Hour).Format(time.RFC3339))
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("%v: %s", err, out)
	}
	peak := cmd.ProcessState.SysUsage().(*syscall.Rusage).Maxrss / 1024
	t.Logf("a state of %.1f MB; at its peak the run has %d MB, with git 250 more\n%s", float64(len(raw))/1e6, peak, out)
	f.mu.Lock()
	defer f.mu.Unlock()
	info, _ := debug.ReadBuildInfo()
	race := slices.Contains(info.Settings, debug.BuildSetting{Key: "-race", Value: "true"}) // takes far more
	if f.puts < 2 || peak > 700 && !race {
		t.Errorf("%d puts, %d MB", f.puts, peak)
	}
}

func memoryChild(t *testing.T, url string) {
	now, err := time.Parse(time.RFC3339, os.Getenv("TEST_MEMORY_NOW"))
	if err != nil {
		t.Fatal(err)
	}
	ours, theirs, _ := strings.Cut(os.Getenv("TEST_MEMORY_KEYS"), " ")
	key, err := parseKey(ours)
	if err != nil {
		t.Fatal(err)
	}
	logKey, err := parseKey(theirs)
	if err != nil {
		t.Fatal(err)
	}
	ch := channels[0]
	rec := &record{Commit: strings.Repeat("c", 40), Served: map[sigForm]string{}, Channels: map[string]*channelRecord{ch.Name: {Keys: []manifestKey{key}, Logs: (&fakeLog{host: ch.Host, key: &ecdsa.PrivateKey{PublicKey: *logKey.Pub}}).logs(), Start: &startFile{}}}}
	m := &monitor{Source: &fakeSource{rec: rec}, HTTP: http.DefaultClient, Now: func() time.Time { return now },
		Sleep: func(context.Context, time.Duration) error { return nil }, Base: func(string) string { return os.Getenv("TEST_MEMORY_LOG") }}
	toFake{url: url}.use(m, &memPush{limit: 1024})
	r := m.run(context.Background(), ch.Name, m.checkChannel(ch))
	t.Logf("%d entries, %d open, %d unsent, %.300s; unchecked %.300q", r.Entries, len(r.Open), r.Unsent, r.Error, r.Unchecked)
	if r.Entries == 0 || len(r.Open) < 5000 || r.Unsent > 0 {
		t.Errorf("no such run")
	}
}
