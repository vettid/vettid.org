package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/sigstore/sigstore-go/pkg/root"

	"github.com/vettid/votes/rekor"
)

// row is one row of a channel's record (`signed`, VAULT-RELEASES §7.1 "The
// record of signed manifests"; the form is lib/vault/release-list.ts's,
// which check:manifest holds it to).
type row struct {
	Serial         int64           `json:"serial"`
	State          string          `json:"state"`
	KeyID          string          `json:"key_id"`
	ManifestSHA256 string          `json:"manifest_sha256"`
	IssuedAt       time.Time       `json:"issued_at"`
	ReleasePatch   json.RawMessage `json:"release_patch"`
	SigSHA256      string          `json:"sig_sha256"`
	Sig            []byte          `json:"sig"`
	DsseSig        []byte          `json:"dsse_sig"`
	Log            string          `json:"log"`
	EntryID        string          `json:"entry_id"`
	LogIndex       int64           `json:"log_index"`
	IntegratedTime time.Time       `json:"integrated_time"`
	Submitted      *time.Time      `json:"submitted"`
	SecondEntryID  string          `json:"second_entry_id"`
	IndexDown      bool            `json:"index_down"`
	Unserved       bool            `json:"unserved"`

	form sigForm // dsse_sig's
}

// acknowledgment is one finding of one entry that the owner approved, by PR.
type acknowledgment struct {
	UUID     string `json:"uuid"`
	LogIndex int64  `json:"log_index"`
	// Tree, First and Last name unserved entries that the scan met, which have
	// no ID here: a tree's ID and the indexes in that tree, both included. A
	// global index would name another entry once a tree is forgotten.
	Tree           string `json:"tree_id,omitempty"`
	First          uint64 `json:"first,omitempty"`
	Last           uint64 `json:"last,omitempty"`
	PayloadSHA256  string `json:"payload_sha256"`
	Finding        string `json:"finding"`
	Reason         string `json:"reason"`
	AcknowledgedAt string `json:"acknowledged_at"`
}

// acknowledgeable are the findings about one entry that the log itself
// proves. An answer that fails the log's checks is never acknowledged.
// For an unserved entry it names what the alarm names: the ID, or the tree and
// the index in it.
var acknowledgeable = []string{classUnknown, classSecond, classElsewhere, classIndexGap, classMissing, classUnserved}

// key is what the finding it acknowledges is about.
func (a *acknowledgment) key() string {
	if a.Tree != "" {
		return fmt.Sprintf("tree %s from %d to %d", a.Tree, a.First, a.Last)
	}
	return a.UUID
}

// unservedAck: the owner acknowledged the unserved entry by its ID. What the
// scan met is acknowledged by ranges (state.Acked).
func (c *channelRecord) unservedAck(h *hole) bool {
	return h.ID != "" && slices.ContainsFunc(c.Acks, func(a acknowledgment) bool { return a.Finding == classUnserved && a.UUID == h.ID })
}

func (a *acknowledgment) valid() bool {
	if _, err := time.Parse(time.DateOnly, a.AcknowledgedAt); err != nil || strings.TrimSpace(a.Reason) == "" || !slices.Contains(acknowledgeable, a.Finding) || a.LogIndex < 0 {
		return false
	}
	if a.Tree != "" {
		return a.Finding == classUnserved && a.UUID == "" && a.LogIndex == 0 && a.PayloadSHA256 == "" && a.First <= a.Last
	}
	return hexID.MatchString(a.UUID) && a.First == 0 && a.Last == 0 && (a.Finding != classUnserved || a.LogIndex == 0 && a.PayloadSHA256 == "")
}

func indexKey(tree string, i uint64) string { return fmt.Sprintf("tree %s index %d", tree, i) }

// channelRecord is what master holds for a channel. Err is set, and nothing
// else is to be used, if any of it can't be read.
type channelRecord struct {
	Keys  []manifestKey
	Rows  []row
	Logs  rekor.Logs
	Start *startFile
	Acks  []acknowledgment
	// Burned are the entries (ID and global index) that the reasons of the
	// commits check:manifest acknowledges name (§7.1 "a way back"), in the one
	// form `entry <80 hex> (index <n>)`: they have no row.
	Burned map[string]int64
	// ServedCheckpoint is the signed checkpoint in the served document's
	// `tlog`, and when its entry was integrated.
	ServedCheckpoint string
	ServedAt         time.Time
	Err              error
}

func (c *channelRecord) row(payload string) *row {
	for i := range c.Rows {
		if payload != "" && c.Rows[i].ManifestSHA256 == payload {
			return &c.Rows[i]
		}
	}
	return nil
}

// record is what the monitor compares the logs with, from one commit.
type record struct {
	Commit   string
	Channels map[string]*channelRecord
	// Served is every `sig` in the history of both channels' served files.
	Served map[sigForm]string
	// Warnings are versions of a served file that can't be read, and that the
	// record was not fetched.
	Warnings []string
	// Rewritten: it does not descend from the commit it was asked against.
	Rewritten bool
}

// known gathers the known signatures of both channels.
func (r *record) known() known {
	k := known{sigs: map[sigForm]string{}, hashes: map[string]string{}}
	for f, w := range r.Served {
		k.sigs[f] = w
	}
	for _, ch := range channels {
		c := r.Channels[ch.Name]
		if c == nil {
			continue
		}
		for _, w := range c.Rows {
			at := fmt.Sprintf("%s serial %d", ch.Name, w.Serial)
			if w.form != "" {
				k.sigs[w.form] = at + " (its log entry's)"
			}
			if f, ok := formRaw(w.Sig); ok {
				k.sigs[f] = at + " (its served one)"
			}
			if w.SigSHA256 != "" {
				k.hashes[w.SigSHA256] = at + " (its served one, never published)"
			}
		}
	}
	return k
}

// source gives the record as master holds it now, and says whether that
// descends from the commit last, if one is given. An error means that it
// could not be asked, never that there is nothing.
type source interface {
	Load(ctx context.Context, last string) (*record, error)
}

// gitSource reads the record from a clone with the full history.
type gitSource struct {
	Dir string
	// Clone makes the clone first, if there is none. Fetch updates
	// origin/master first. Remote is what origin must be.
	Clone, Fetch bool
	Remote       *regexp.Regexp
	From         string // instead of the repository on GitHub (tests)
	// Time bounds one reading, its fetch included.
	Time time.Duration
}

// origin is what Clone clones.
func (g gitSource) origin() string {
	if g.From != "" {
		return g.From
	}
	return "https://github.com/vettid/vettid.org"
}

const masterRef = "refs/remotes/origin/master"

var vettidRemote = regexp.MustCompile(`^(https://github\.com/|git@github\.com:|ssh://git@github\.com/)vettid/vettid\.org(\.git)?$`)

func (g gitSource) git(ctx context.Context, args ...string) ([]byte, error) {
	cmd := exec.CommandContext(ctx, "git", append([]string{"--no-replace-objects", "-C", g.Dir}, args...)...)
	for _, e := range os.Environ() {
		// Nor does git get what is the monitor's own, such as its secrets.
		if !strings.HasPrefix(e, "GIT_") && !strings.HasPrefix(e, "AWS_") && !strings.HasPrefix(e, "MONITOR_") {
			cmd.Env = append(cmd.Env, e)
		}
	}
	cmd.Env = append(cmd.Env, "GIT_TERMINAL_PROMPT=0")
	// At the end of its time git is asked to stop, and with it what it
	// started; soon after, nothing is waited for any more.
	cmd.Cancel = func() error { return cmd.Process.Signal(syscall.SIGTERM) }
	cmd.WaitDelay = 5 * time.Second
	var out, errs bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errs
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("git %s: %w: %s", args[0], err, strings.TrimSpace(errs.String()))
	}
	return out.Bytes(), nil
}

func (g gitSource) Load(ctx context.Context, last string) (*record, error) {
	limit := g.Time
	if limit == 0 {
		limit = defaults.LoadTime
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	if g.Clone {
		if _, err := os.Stat(filepath.Join(g.Dir, ".git")); errors.Is(err, os.ErrNotExist) {
			if err := os.MkdirAll(g.Dir, 0o700); err != nil {
				return nil, err
			}
			if _, err := g.git(ctx, "clone", "--quiet", "--no-tags", "--no-checkout", "--single-branch", "--branch", "master", g.origin(), "."); err != nil {
				return nil, err
			}
		}
	}
	shallow, err := g.git(ctx, "rev-parse", "--is-shallow-repository")
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(string(shallow)) != "false" {
		return nil, errors.New("the clone is shallow: the served files' full history is needed")
	}
	if g.Fetch {
		remote, err := g.git(ctx, "remote", "get-url", "origin")
		if err != nil {
			return nil, err
		}
		if u := strings.TrimSpace(string(remote)); g.Remote == nil || !g.Remote.MatchString(u) {
			return nil, fmt.Errorf("origin is %s, not this repository on GitHub", u)
		}
		if _, err := g.git(ctx, "fetch", "--quiet", "--no-tags", "origin", "+refs/heads/master:"+masterRef); err != nil {
			return nil, err
		}
	}
	commit, err := g.git(ctx, "rev-parse", "--verify", masterRef+"^{commit}")
	if err != nil {
		return nil, err
	}
	r := &record{Commit: strings.TrimSpace(string(commit)), Channels: map[string]*channelRecord{}, Served: map[sigForm]string{}}
	if last != "" {
		// A commit that is not here was in no history of this one either.
		_, err := g.git(ctx, "merge-base", "--is-ancestor", last, r.Commit)
		if r.Rewritten = err != nil; ctx.Err() != nil {
			return nil, ctx.Err()
		}
	}
	if !g.Fetch {
		when, err := g.git(ctx, "show", "-s", "--format=%ct", r.Commit)
		if err != nil {
			return nil, err
		}
		at, _ := strconv.ParseInt(strings.TrimSpace(string(when)), 10, 64)
		age := time.Since(time.Unix(at, 0))
		r.Warnings = append(r.Warnings, fmt.Sprintf("read without -fetch: the clone's origin/master is %.12s, committed %s, %d hours ago", r.Commit, time.Unix(at, 0).UTC().Format(time.RFC3339), int(age.Hours())))
	}
	files, err := g.git(ctx, "ls-tree", "-r", "-z", "--name-only", r.Commit)
	if err != nil {
		return nil, err
	}
	names := strings.Split(strings.TrimSuffix(string(files), "\x00"), "\x00")
	read := func(path string) ([]byte, error) {
		if !slices.Contains(names, path) {
			return nil, os.ErrNotExist
		}
		return g.git(ctx, "cat-file", "blob", r.Commit+":"+path)
	}
	config, err := read(configPath)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", configPath, err)
	}
	for _, ch := range channels {
		if err := g.served(ctx, r, ch); err != nil {
			return nil, err
		}
		c, err := readChannel(ch, config, names, read)
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if err != nil {
			c = &channelRecord{Err: err}
		}
		r.Channels[ch.Name] = c
	}
	return r, nil
}

// served reads every version of a channel's served file, on every parent's
// side of the history, for its `sig`.
func (g gitSource) served(ctx context.Context, r *record, ch channel) error {
	commits, err := g.git(ctx, "rev-list", "--full-history", r.Commit, "--", ch.Served)
	if err != nil {
		return err
	}
	seen := map[string]bool{}
	for _, c := range strings.Fields(string(commits)) {
		line, err := g.git(ctx, "ls-tree", c, "--", ch.Served)
		if err != nil {
			return err
		}
		f := strings.Fields(string(line))
		if len(f) < 3 || seen[f[2]] {
			continue // deleted there, or a version already read
		}
		seen[f[2]] = true
		var doc struct {
			Sig []byte `json:"sig"`
		}
		var form sigForm
		ok := f[1] == "blob"
		if ok {
			b, err := g.git(ctx, "cat-file", "blob", f[2])
			if err != nil {
				return err
			}
			if ok = json.Unmarshal(b, &doc) == nil; ok {
				form, ok = formRaw(doc.Sig)
			}
		}
		if !ok {
			r.Warnings = append(r.Warnings, fmt.Sprintf("%s at %.12s has no signature that can be read: a replay of it would be an alarm", ch.Served, c))
			continue
		}
		r.Served[form] = fmt.Sprintf("the served file %s at %.12s", ch.Served, c)
	}
	return nil
}

// strict decodes one JSON value with no unknown member and nothing after it.
func strict(b []byte, v any) error {
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		return err
	}
	if _, err := d.Token(); !errors.Is(err, io.EOF) {
		return errors.New("data after the JSON value")
	}
	return nil
}

var hexID = regexp.MustCompile(`^[0-9a-f]{80}$`)
var burnedEntry = regexp.MustCompile(`\bentry ([0-9a-f]{80}) \(index ([0-9]+)\)`)
var hex64 = regexp.MustCompile(`^[0-9a-f]{64}$`)

func readChannel(ch channel, config []byte, names []string, read func(string) ([]byte, error)) (*channelRecord, error) {
	c := &channelRecord{Logs: rekor.Logs{}, Burned: map[string]int64{}}
	fail := func(path string, err error) (*channelRecord, error) { return nil, fmt.Errorf("%s: %w", path, err) }
	var err error
	if c.Keys, err = manifestKeys(config, ch.Name); err != nil {
		return fail(configPath, err)
	}

	b, err := read(ch.List)
	if err != nil {
		return fail(ch.List, err)
	}
	var file struct {
		Channel string            `json:"channel"`
		Signed  []json.RawMessage `json:"signed"`
	}
	if err := json.Unmarshal(b, &file); err != nil {
		return fail(ch.List, err)
	}
	if file.Channel != ch.Name {
		return fail(ch.List, fmt.Errorf("it is channel %q's", file.Channel))
	}
	for i, raw := range file.Signed {
		var w row
		if err := strict(raw, &w); err != nil {
			return fail(ch.List, fmt.Errorf("row %d of signed: %w", i+1, err))
		}
		if err := w.check(ch); err != nil {
			return fail(ch.List, fmt.Errorf("signed serial %d: %w", w.Serial, err))
		}
		if c.row(w.ManifestSHA256) != nil {
			return fail(ch.List, fmt.Errorf("signed serial %d: another row has its manifest_sha256", w.Serial))
		}
		c.Rows = append(c.Rows, w)
	}

	roots := 0
	for _, n := range names {
		if !strings.HasPrefix(n, ch.Roots) {
			continue
		}
		b, err := read(n)
		if err != nil {
			return fail(n, err)
		}
		if err := addRoot(c.Logs, b, "https://"+ch.Host); err != nil {
			return fail(n, err)
		}
		roots++
	}
	if roots == 0 {
		return fail(ch.Roots, errors.New("no TrustedRoot"))
	}

	if b, err = read(ch.Acknowledged); err != nil {
		return fail(ch.Acknowledged, err)
	}
	if err := strict(b, &c.Acks); err != nil {
		return fail(ch.Acknowledged, err)
	}
	seen := map[string]bool{}
	for _, a := range c.Acks {
		key := a.Finding + " " + a.key()
		if !a.valid() || seen[key] {
			return fail(ch.Acknowledged, fmt.Errorf("the entry for %q (%q) is not a valid one, or is there twice", a.UUID, a.Finding))
		}
		seen[key] = true
	}

	if b, err = read(ch.Start); err == nil {
		c.Start = &startFile{}
		if err := strict(b, c.Start); err != nil {
			return fail(ch.Start, err)
		}
		if err := c.Start.check(ch, c.Logs); err != nil {
			return fail(ch.Start, err)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return fail(ch.Start, err)
	}

	if b, err = read(ch.AckCommits); err == nil {
		var commits []struct{ Commit, Reason string }
		if err := json.Unmarshal(b, &commits); err != nil {
			return fail(ch.AckCommits, err)
		}
		for _, x := range commits {
			for _, m := range burnedEntry.FindAllStringSubmatch(x.Reason, -1) {
				if i, err := strconv.ParseInt(m[2], 10, 64); err == nil {
					c.Burned[m[1]] = i
				}
			}
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return fail(ch.AckCommits, err)
	}

	if b, err = read(ch.Served); err == nil {
		if err := c.served(b); err != nil {
			return fail(ch.Served, err)
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return fail(ch.Served, err)
	}
	return c, nil
}

// check holds a row to what the monitor relies on, and fills its form.
func (w *row) check(ch channel) error {
	raw := w.DsseSig
	var ok bool
	if len(raw) > 0 {
		if w.form, ok = formDER(raw); !ok {
			return errors.New("dsse_sig is not a DER P-256 signature")
		}
	}
	if w.Serial < 1 || !hex64.MatchString(w.ManifestSHA256) || len(w.KeyID) != 16 {
		return errors.New("serial, manifest_sha256 or key_id is missing or malformed")
	}
	if w.SigSHA256 != "" && !hex64.MatchString(w.SigSHA256) {
		return errors.New("sig_sha256 is malformed")
	}
	if w.SecondEntryID != "" && !hexID.MatchString(w.SecondEntryID) {
		return errors.New("second_entry_id is malformed")
	}
	if len(w.Sig) > 0 {
		if f, ok := formRaw(w.Sig); !ok || f.sha() != w.SigSHA256 {
			return errors.New("sig is malformed or not the one of sig_sha256")
		}
	}
	switch w.State {
	case "pending":
		if w.form != "" || w.EntryID != "" || w.SigSHA256 != "" {
			return errors.New("a pending row with a signature or an entry")
		}
	case "abandoned":
		if (w.Submitted != nil) != (w.form != "") || w.EntryID != "" {
			return errors.New("an abandoned row with submitted or dsse_sig alone, or with an entry")
		}
	case "logged":
		if w.form == "" || w.SigSHA256 == "" || !hexID.MatchString(w.EntryID) || w.IntegratedTime.IsZero() || w.Log != "https://"+ch.Host {
			return errors.New("a logged row without its signature, entry, time or the channel's log")
		}
	default:
		return fmt.Errorf("unknown state %q", w.State)
	}
	return nil
}

// addRoot adds a TrustedRoot's logs whose baseUrl is exactly the channel's.
// A key that several roots have counts for the widest of their times: every
// entry that any app accepts has to be seen.
func addRoot(logs rekor.Logs, b []byte, baseURL string) error {
	tr, err := root.NewTrustedRootFromJSON(b)
	if err != nil {
		return err
	}
	found := false
	for id, l := range tr.RekorLogs() {
		if l.BaseURL != baseURL {
			continue
		}
		found = true
		have, ok := logs[id]
		if !ok {
			logs[id] = l
			continue
		}
		if l.ValidityPeriodStart.Before(have.ValidityPeriodStart) {
			have.ValidityPeriodStart = l.ValidityPeriodStart
		}
		if l.ValidityPeriodEnd.IsZero() || !have.ValidityPeriodEnd.IsZero() && l.ValidityPeriodEnd.After(have.ValidityPeriodEnd) {
			have.ValidityPeriodEnd = l.ValidityPeriodEnd
		}
	}
	if !found {
		return fmt.Errorf("lists no log at %s", baseURL)
	}
	return nil
}

// served reads the checkpoint of the served document's `tlog`, if it has one.
func (c *channelRecord) served(b []byte) error {
	var doc struct {
		Tlog string `json:"tlog"`
	}
	if err := json.Unmarshal(b, &doc); err != nil {
		return err
	}
	if doc.Tlog == "" {
		return nil
	}
	raw, err := base64.StdEncoding.DecodeString(doc.Tlog)
	if err != nil {
		return fmt.Errorf("tlog: %w", err)
	}
	var bundle struct {
		VerificationMaterial struct {
			TlogEntries []struct {
				IntegratedTime int64 `json:"integratedTime,string"`
				InclusionProof struct {
					Checkpoint struct {
						Envelope string `json:"envelope"`
					} `json:"checkpoint"`
				} `json:"inclusionProof"`
			} `json:"tlogEntries"`
		} `json:"verificationMaterial"`
	}
	if err := json.Unmarshal(raw, &bundle); err != nil {
		return fmt.Errorf("tlog: %w", err)
	}
	if len(bundle.VerificationMaterial.TlogEntries) != 1 {
		return errors.New("tlog: not one entry")
	}
	e := bundle.VerificationMaterial.TlogEntries[0]
	c.ServedCheckpoint, c.ServedAt = e.InclusionProof.Checkpoint.Envelope, time.Unix(e.IntegratedTime, 0)
	return nil
}

var (
	channelLine = regexp.MustCompile(`^\s*channel: '([a-z]+)', account: `)
	keyLine     = regexp.MustCompile(`^'([A-Za-z0-9+/]+=*)',$`)
)

// manifestKeys reads a channel's `manifestKeys` in the text of lib/config.ts,
// the one source of the pinned keys. It knows one form: the list on lines of
// its own, each a comment or one quoted key. Anything else is an error, not
// an empty list (test/release-log-monitor.test.ts compares it with what
// TypeScript reads).
func manifestKeys(config []byte, name string) ([]manifestKey, error) {
	var keys []manifestKey
	current, found := "", 0
	lines := strings.Split(string(config), "\n")
	for i := 0; i < len(lines); i++ {
		if m := channelLine.FindStringSubmatch(lines[i]); m != nil {
			current = m[1]
		}
		l := strings.TrimSpace(lines[i])
		if !strings.HasPrefix(l, "manifestKeys:") {
			continue
		}
		if l != "manifestKeys: [" && l != "manifestKeys: []," || current == "" {
			return nil, fmt.Errorf("line %d: manifestKeys in a form the monitor does not know", i+1)
		}
		mine := current == name
		if mine {
			found++
		}
		if l == "manifestKeys: []," {
			continue
		}
		for i++; ; i++ {
			if i >= len(lines) {
				return nil, errors.New("manifestKeys does not end")
			}
			l := strings.TrimSpace(lines[i])
			if l == "]," {
				break
			}
			if strings.HasPrefix(l, "//") {
				continue
			}
			m := keyLine.FindStringSubmatch(l)
			if m == nil {
				return nil, fmt.Errorf("line %d: not one quoted manifest key", i+1)
			}
			k, err := parseKey(m[1])
			if err != nil {
				return nil, fmt.Errorf("line %d: %w", i+1, err)
			}
			if mine {
				keys = append(keys, k)
			}
		}
	}
	if found != 1 {
		return nil, fmt.Errorf("%d lists of manifestKeys for channel %s, not one", found, name)
	}
	return keys, nil
}

// leafOf is an entry ID's last 64 hex digits, which name the entry whatever
// shard prefix it has.
func leafOf(id string) string { return id[len(id)-64:] }

// sameEntry compares two entry IDs; one without a shard prefix is of any shard.
func sameEntry(a, b string) bool {
	return a == b || len(a) != len(b) && leafOf(a) == leafOf(b)
}

func treeOf(id string) string {
	if len(id) != 80 {
		return ""
	}
	n, _ := strconv.ParseUint(id[:16], 16, 64)
	return strconv.FormatUint(n, 10)
}

func validID(id string) bool {
	_, err := hex.DecodeString(id)
	return err == nil && (len(id) == 64 || len(id) == 80)
}
