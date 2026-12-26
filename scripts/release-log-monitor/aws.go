package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials/endpointcreds"
	"github.com/aws/aws-sdk-go-v2/service/cloudwatch"
	cwtypes "github.com/aws/aws-sdk-go-v2/service/cloudwatch/types"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	s3types "github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/aws-sdk-go-v2/service/sns"
	"github.com/aws/smithy-go"
)

// awsRunTime is when a run on the AWS host stops itself. What it has still to
// write and send then takes at most 4 minutes and 20 seconds more. One whose
// check ended by itself just before may need up to 10 minutes and 20 seconds,
// if every step takes all of its time (the signs of life, and telling that one
// failed, come on top). awsKillTime cuts that short, as it does a run that
// hangs where nothing stops it: under the hour in all. The state was written
// before that, and what it still says is to be sent, the next run sends.
const awsRunTime, awsKillTime = 48 * time.Minute, 56 * time.Minute

// useAWS takes a run's surroundings from the task's environment. Credentials
// come from the task's own role alone: outside a task there are none, so
// nobody's own are ever used.
func (m *monitor) useAWS(env func(string) string) error {
	var missing []string
	need := func(name string) string {
		v := env(name)
		if v == "" {
			missing = append(missing, name)
		}
		return v
	}
	region, role := need("AWS_REGION"), need("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI")
	bucket, topic := need("MONITOR_BUCKET"), need("MONITOR_TOPIC")
	if missing != nil {
		return fmt.Errorf("-host aws needs %s in the environment", strings.Join(missing, ", "))
	}
	mailboxes := 1
	if v := env("MONITOR_MAILBOXES"); v != "" {
		var err error
		if mailboxes, err = strconv.Atoi(v); err != nil || mailboxes < 1 {
			return errors.New("MONITOR_MAILBOXES is no number above 0")
		}
	}
	m.onAWS(aws.Config{Region: region, HTTPClient: &http.Client{Timeout: 30 * time.Second},
		Credentials: aws.NewCredentialsCache(endpointcreds.New("http://169.254.170.2" + role))}, bucket, topic, mailboxes, env("MONITOR_PINGS"))
	return nil
}

func (m *monitor) onAWS(c aws.Config, bucket, topic string, mailboxes int, pings string) {
	m.RunTime, m.KillTime = awsRunTime, awsKillTime
	m.Kill = func() {
		fmt.Fprintln(os.Stderr, "release-log-monitor: the run did not end by itself and is ended now")
		os.Exit(1)
	}
	m.Store = s3Store{s3.NewFromConfig(c), bucket}
	// The phone's service is not chosen yet. It goes here, as
	// phone{service}, after the mail.
	pace := &paced{next: c.HTTPClient, every: mailPause}
	m.Notifiers = []notifier{snsMail{sns.NewFromConfig(c, func(o *sns.Options) { o.HTTPClient = pace }), topic, mailboxes, pace}}
	m.Hearts = []heartbeat{cloudWatchBeat{cloudwatch.NewFromConfig(c), m.Now}, newPings(pings)}
}

// awsError is what may be told of an AWS error: its code, or what went wrong
// on the way. The rest can name accounts, roles and addresses.
func awsError(what string, err error) error {
	if api := smithy.APIError(nil); errors.As(err, &api) {
		return fmt.Errorf("%s: %s", what, api.ErrorCode())
	}
	return fmt.Errorf("%s: %w", what, cause(err))
}

// cause is the innermost error, without the address that net/http puts around it.
func cause(err error) error {
	for {
		in := errors.Unwrap(err)
		if in == nil {
			return err
		}
		err = in
	}
}

// ---- the state, in S3 -----------------------------------------------------------------

// s3Store keeps each document as one object. A version is its ETag, and S3
// itself refuses to replace any other.
type s3Store struct {
	client *s3.Client
	bucket string
}

// hashHeader is the object's own word (user metadata) for what is in it.
const hashHeader = "sha256"

func (s s3Store) Load(ctx context.Context, name string) ([]byte, string, error) {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	o, err := s.client.GetObject(ctx, &s3.GetObjectInput{Bucket: &s.bucket, Key: aws.String(name + ".json")})
	if none := (*s3types.NoSuchKey)(nil); errors.As(err, &none) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", awsError("S3", err)
	}
	defer o.Body.Close()
	b, err := io.ReadAll(o.Body)
	if err != nil {
		return nil, "", awsError("S3", err)
	}
	if aws.ToString(o.ETag) == "" {
		return nil, "", errors.New("S3: an object without an ETag")
	}
	return b, *o.ETag, nil
}

func (s s3Store) Save(ctx context.Context, name string, raw []byte, was string) (string, error) {
	hash, key := version(raw), aws.String(name+".json")
	in := &s3.PutObjectInput{Bucket: &s.bucket, Key: key, Body: bytes.NewReader(raw), ContentType: aws.String("application/json"), Metadata: map[string]string{hashHeader: hash}}
	if was == "" {
		in.IfNoneMatch = aws.String("*")
	} else {
		in.IfMatch = &was
	}
	o, err := s.client.PutObject(ctx, in)
	if err == nil && aws.ToString(o.ETag) == "" {
		err = errors.New("no ETag")
	}
	if err == nil {
		return *o.ETag, nil
	}
	api := smithy.APIError(nil)
	if !errors.As(err, &api) || !slices.Contains([]string{"PreconditionFailed", "ConditionalRequestConflict", "NoSuchKey"}, api.ErrorCode()) {
		return was, awsError("S3", err)
	}
	// A put whose answer was lost is tried again, and then refused because of
	// itself.
	if h, err := s.client.HeadObject(ctx, &s3.HeadObjectInput{Bucket: &s.bucket, Key: key}); err == nil && h.Metadata[hashHeader] == hash && aws.ToString(h.ETag) != "" {
		return *h.ETag, nil
	}
	return was, errConflict
}

// ---- mail, through SNS -------------------------------------------------------------------

type snsMail struct {
	client    *sns.Client
	topic     string
	mailboxes int // that the owner has there
	pace      *paced
}

// mailPause is the least time between two requests to SNS. Above 10 mails a
// second it suspends a mailbox's subscription, and goes on taking messages:
// three names at once stay below that.
const mailPause = 400 * time.Millisecond

// paced lets a time pass after each request before the next one. It is below
// the SDK's own second tries, since each of them can be a mail as well.
type paced struct {
	next  aws.HTTPClient
	every time.Duration
	last  time.Time // when the latest one ended
}

func (p *paced) Do(r *http.Request) (*http.Response, error) {
	if wait := p.every - time.Since(p.last); wait > 0 {
		select {
		case <-r.Context().Done():
			return nil, r.Context().Err()
		case <-time.After(wait):
		}
	}
	defer func() { p.last = time.Now() }()
	return p.next.Do(r)
}

// SNS takes 262,144 bytes and a subject of less than 100 characters.
const maxMail = 250_000

func (snsMail) Name() string { return "mail" }

// Reaches reads the topic's subscriptions: SNS takes messages also when there
// is none, or one that nobody confirmed or that was ended by its mails' link.
func (n snsMail) Reaches(ctx context.Context) (string, error) {
	o, err := n.client.ListSubscriptionsByTopic(ctx, &sns.ListSubscriptionsByTopicInput{TopicArn: &n.topic})
	if err != nil {
		return "", awsError("SNS", err)
	}
	confirmed := 0
	for _, s := range o.Subscriptions {
		if aws.ToString(s.Protocol) == "email" && strings.HasPrefix(aws.ToString(s.SubscriptionArn), "arn:") { // else "PendingConfirmation" or "Deleted"
			confirmed++
		}
	}
	if confirmed == 0 {
		return "", errNobody
	}
	if confirmed < n.mailboxes {
		return "", fmt.Errorf("the topic has %d confirmed mailboxes, and not %d", confirmed, n.mailboxes)
	}
	return fmt.Sprintf("mail goes to confirmed mailboxes: %d", confirmed), nil
}

func (n snsMail) Send(ctx context.Context, m *message) error {
	title := printable(m.Title)
	subject := strings.Map(func(r rune) rune {
		if r < ' ' || r > '~' {
			return '?'
		}
		return r
	}, title)
	for _, text := range parts(title+"\n\n"+printable(m.Body), maxMail, 0) {
		if _, err := n.client.Publish(ctx, &sns.PublishInput{TopicArn: &n.topic, Subject: aws.String(subject[:min(len(subject), 99)]), Message: &text}); err != nil {
			told := awsError("SNS", err)
			if api := smithy.APIError(nil); errors.As(err, &api) && slices.Contains([]string{"InvalidParameter", "ParameterValueInvalid", "ValidationException"}, api.ErrorCode()) {
				return fmt.Errorf("%w: %w", errRefused, told)
			}
			return told
		}
	}
	return nil
}

// ---- the signs of life ------------------------------------------------------------------

type cloudWatchBeat struct {
	client *cloudwatch.Client
	now    func() time.Time
}

const metricNamespace, metricName = "VettID/ReleaseLogMonitor", "Heartbeat"

func (cloudWatchBeat) Name() string { return "CloudWatch" }
func (c cloudWatchBeat) Beat(ctx context.Context, name, _ string) error {
	_, err := c.client.PutMetricData(ctx, &cloudwatch.PutMetricDataInput{Namespace: aws.String(metricNamespace), MetricData: []cwtypes.MetricDatum{{
		MetricName: aws.String(metricName), Dimensions: []cwtypes.Dimension{{Name: aws.String("Name"), Value: &name}},
		Timestamp: aws.Time(c.now()), Value: aws.Float64(1), Unit: cwtypes.StandardUnitCount}}})
	if err != nil {
		return awsError("CloudWatch", err)
	}
	return nil
}

// pings puts the signs of life at Healthchecks.io, one check per name. Each
// check's address is a secret: who has it can fake them. So no error says it.
type pings struct {
	http  *http.Client
	urls  map[string]string
	base  string // instead of https://hc-ping.com (tests)
	pause time.Duration
}

var pingURL = regexp.MustCompile(`^https://hc-ping\.com(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$`)

// newPings takes the addresses by name, as a JSON object. Without a usable one
// a sign of life fails, and that is told like any other failure of it.
func newPings(secret string) pings {
	p := pings{pause: 2 * time.Second, base: "https://hc-ping.com",
		http: &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	_ = json.Unmarshal([]byte(secret), &p.urls)
	return p
}

func (pings) Name() string { return "Healthchecks" }
func (p pings) Beat(ctx context.Context, name, _ string) error {
	at := pingURL.FindStringSubmatch(p.urls[name])
	if at == nil {
		return errors.New("its address is missing or malformed")
	}
	for other, address := range p.urls {
		if other != name && address == p.urls[name] { // one's signs of life would hide the other's silence
			return errors.New("another name has the same address")
		}
	}
	var err error
	for try := range 3 {
		if try > 0 {
			select {
			case <-ctx.Done():
				return err
			case <-time.After(p.pause):
			}
		}
		if err = p.ping(ctx, p.base+at[1]); err == nil {
			return nil
		}
	}
	return err
}

// noAnswer is what may be told of it: any error's own text could have the address in it.
func noAnswer(err error) error {
	if t := net.Error(nil); errors.As(err, &t) && t.Timeout() {
		return errors.New("no answer in time")
	}
	return errors.New("no connection, or no whole answer")
}

func (p pings) ping(ctx context.Context, address string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, address, nil)
	if err != nil {
		return errors.New("its address is malformed")
	}
	res, err := p.http.Do(req)
	if err != nil {
		return noAnswer(err)
	}
	defer res.Body.Close()
	// "OK (not found)" and "OK (rate limited)" come with status 200 too.
	b, err := io.ReadAll(io.LimitReader(res.Body, 100))
	if err != nil {
		return noAnswer(err)
	}
	if text := strings.TrimSpace(string(b)); res.StatusCode != http.StatusOK || text != "OK" {
		if !slices.Contains([]string{"OK (not found)", "OK (rate limited)"}, text) {
			text = "no OK"
		}
		return fmt.Errorf("HTTP %d, %s", res.StatusCode, text)
	}
	return nil
}
