package main

import (
	"context"
	"encoding/base64"
	"encoding/json"

	"fmt"
	"math/big"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
)

const top = "../.."

// The paths and hosts are those of lib/vault/release-list.ts.
func TestChannelsAreTheRepositorys(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(top, "lib/vault/release-list.ts"))
	if err != nil {
		t.Fatal(err)
	}
	for _, ch := range channels {
		for _, line := range []string{
			fmt.Sprintf("  %s: 'https://%s',\n", ch.Name, ch.Host),
			fmt.Sprintf("  %s: '%s',\n", ch.Name, strings.TrimSuffix(ch.Roots, "/")),
			fmt.Sprintf("  %s: '%s',\n", ch.Name, ch.Served),
		} {
			if !strings.Contains(string(b), line) {
				t.Errorf("release-list.ts has no %q", line)
			}
		}
		for _, p := range []string{ch.List, ch.Acknowledged} {
			if _, err := os.Stat(filepath.Join(top, p)); err != nil {
				t.Error(err)
			}
		}
		if _, err := os.Stat(filepath.Join(top, ch.Start)); (err == nil) != ch.Scan {
			t.Errorf("%s: %v", ch.Start, err)
		}
	}
}

// What this commit holds can be read, and every watched key of a scanned
// channel has its start, with evidence that verifies.
func TestThisCommit(t *testing.T) {
	names := []string{}
	for _, dir := range []string{"vault", "lib", "website/.well-known", monitorDir} {
		_ = filepath.WalkDir(filepath.Join(top, dir), func(p string, d os.DirEntry, err error) error {
			if err == nil && !d.IsDir() {
				rel, _ := filepath.Rel(top, p)
				names = append(names, rel)
			}
			return err
		})
	}
	read := func(p string) ([]byte, error) { return os.ReadFile(filepath.Join(top, p)) }
	config, err := read(configPath)
	if err != nil {
		t.Fatal(err)
	}
	for _, ch := range channels {
		c, err := readChannel(ch, config, names, read)
		if err != nil {
			t.Fatal(err)
		}
		if len(c.Logs) == 0 {
			t.Errorf("%s: no log", ch.Name)
		}
		for _, k := range c.Keys {
			if ch.Scan && (c.Start == nil || c.Start.of(k.ID) == nil) {
				t.Errorf("%s: key %s has no scan start", ch.Name, k.ID)
			}
		}
	}
}

func TestManifestKeys(t *testing.T) {
	a, b := b64(spkiOf(newKey(t))), b64(spkiOf(newKey(t)))
	config := func(prod, staging string) []byte {
		return []byte("  /** manifestKeys: [ in a comment */\n  readonly manifestKeys: readonly string[];\n" +
			"      channel: 'prod', account: '1',\n      manifestKeys: [" + prod + "],\n" +
			"      channel: 'staging', account: '2',\n      manifestKeys: [" + staging + "],\n")
	}
	one := "\n        // Key A: it's pinned [here]\n        '" + a + "',\n      "
	keys, err := manifestKeys(config(one, "\n '"+a+"',\n '"+b+"',\n"), "staging")
	if err != nil || len(keys) != 2 || b64(keys[1].SPKI) != b {
		t.Fatalf("%v %v", keys, err)
	}
	if keys, err := manifestKeys(config("", one), "prod"); err != nil || len(keys) != 0 {
		t.Errorf("an empty list: %v %v", keys, err)
	}
	for name, bad := range map[string][]byte{
		"on one line":   config("'"+a+"'", one),
		"spread":        config("\n        ...KEYS,\n      ", one),
		"block comment": config("\n        /* '"+a+"',\n */\n      ", one),
		"not a key":     config("\n        'AAAA',\n      ", one),
		"no such":       []byte("nothing"),
		"twice":         append(config(one, one), "      channel: 'prod', account: '1',\n      manifestKeys: [],\n"...),
		"variable":      []byte("      channel: 'prod', account: '1',\n      manifestKeys: KEYS,\n"),
	} {
		if keys, err := manifestKeys(bad, "prod"); err == nil {
			t.Errorf("%s: read as %d keys", name, len(keys))
		}
	}
}

// testdata/bodies.json: entry bodies made by Rekor's own code. Each is read
// as our key's use, with its signature if it has one, and the search that
// finds it is the one the canary expects.
func TestBodiesOfRekor(t *testing.T) {
	raw, err := os.ReadFile("testdata/bodies.json")
	if err != nil {
		t.Fatal(err)
	}
	var file struct {
		SPKI          string
		PayloadSHA256 string `json:"payload_sha256"`
		Bodies        []struct {
			Name, Sig string
			Body      []byte
			Index     []string
		}
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatal(err)
	}
	key, err := parseKey(file.SPKI)
	if err != nil {
		t.Fatal(err)
	}
	other, _ := parseKey(b64(spkiOf(newKey(t))))
	bare := map[string]string{"dsse": "sha256:", "intoto-1": "sha256:", "intoto-2": "sha256:", "rekord": "", "hashedrekord": "", "cose": "", "dsse-urlsafe": "sha256:", "intoto-2-urlsafe": "sha256:"}
	signed := map[string]bool{"dsse": true, "dsse-cert": true, "intoto-2": true, "rekord": true, "hashedrekord": true, "dsse-urlsafe": true, "intoto-2-urlsafe": true}
	// A stranger's, with our key's numbers in it, and every OpenPGP one.
	foreign := map[string]bool{"ssh-foreign": true, "pgp-foreign": true, "pgp-ours": true, "pgp-self-signed": true}
	if len(file.Bodies) != 14 {
		t.Fatalf("%d bodies", len(file.Bodies))
	}
	for _, b := range file.Bodies {
		f, ok := readBody(b.Body, []manifestKey{other, key})
		if foreign[b.Name] {
			if !ok || len(f.Uses) != 0 || !slices.Equal(f.Mentions, []string{key.ID}) || f.OpenPGP != strings.HasPrefix(b.Name, "pgp") || f.Torn {
				t.Errorf("%s: %+v", b.Name, f)
			}
			continue
		}
		if !ok || len(f.Uses) != 1 || len(f.Mentions) != 0 || f.Uses[0].Key != key.ID {
			t.Errorf("%s: %+v", b.Name, f)
			continue
		}
		der, _ := base64.StdEncoding.DecodeString(b.Sig)
		want, _ := formDER(der)
		if !signed[b.Name] {
			want = ""
		}
		if f.Uses[0].Sig != want {
			t.Errorf("%s: signature %q, not %q", b.Name, f.Uses[0].Sig, want)
		}
		prefix, plain := bare[b.Name]
		if f.Uses[0].Bare != plain || slices.Contains(b.Index, prefix+pemHash(key)) != plain {
			t.Errorf("%s: bare %v, indexed by the key %v", b.Name, f.Uses[0].Bare, b.Index)
		}
		if (f.Kind == "dsse" || f.Kind == "intoto") && (f.Payload != file.PayloadSHA256 || !slices.Contains(b.Index, "sha256:"+f.Payload) || f.Envelope == "") {
			t.Errorf("%s: payload %s", b.Name, f.Payload)
		}
		if f, _ := readBody(b.Body, []manifestKey{other}); f.ours() {
			t.Errorf("%s: read as another key's", b.Name)
		}
	}
}

func TestSignatureForms(t *testing.T) {
	k := newKey(t)
	der := signDER(t, k, []byte("x"))
	a, ok1 := formDER(der)
	b, ok2 := formDER(otherForm(t, der))
	c, ok3 := formRaw(rawSig(t, der))
	if !ok1 || !ok2 || !ok3 || a != b || a != c || a.sha() != sha(rawSig(t, der)) {
		t.Fatalf("%s %s %s", a, b, c)
	}
	if _, ok := formDER(append(der, 0)); ok {
		t.Error("data after the signature")
	}
	if _, ok := formOf(big.NewInt(0), big.NewInt(1)); ok {
		t.Error("r = 0")
	}
	if _, ok := formRaw(make([]byte, 63)); ok {
		t.Error("63 bytes")
	}
}

// ---- the record in git ----------------------------------------------------------------

type repo struct {
	t   *testing.T
	dir string
}

func (r repo) git(args ...string) string {
	r.t.Helper()
	cmd := exec.Command("git", append([]string{"-C", r.dir, "-c", "user.name=t", "-c", "user.email=t@example.org", "-c", "commit.gpgsign=false"}, args...)...)
	out, err := cmd.CombinedOutput()
	if err != nil {
		r.t.Fatalf("git %v: %v\n%s", args, err, out)
	}
	return strings.TrimSpace(string(out))
}

func (r repo) write(path string, b []byte) {
	p := filepath.Join(r.dir, path)
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		r.t.Fatal(err)
	}
	if err := os.WriteFile(p, b, 0o644); err != nil {
		r.t.Fatal(err)
	}
}

func (r repo) commit() { r.git("add", "-A"); r.git("commit", "-q", "--allow-empty", "-m", "x") }

func newRepo(t *testing.T) (repo, string) {
	r := repo{t, t.TempDir()}
	r.git("init", "-q", "-b", "master")
	key := b64(spkiOf(newKey(t)))
	r.write(configPath, []byte("channel: 'prod', account: '1',\nmanifestKeys: [\n'"+key+"',\n],\nchannel: 'staging', account: '2',\nmanifestKeys: [],\n"))
	for _, ch := range channels {
		b, err := os.ReadFile(filepath.Join(top, ch.Roots, "trusted_root.json"))
		if err != nil {
			t.Fatal(err)
		}
		r.write(ch.Roots+"trusted_root.json", b)
		r.write(ch.List, []byte(`{"channel":"`+ch.Name+`","signed_serial":0,"releases":[]}`))
		r.write(ch.Acknowledged, []byte("[]\n"))
	}
	r.commit()
	return r, key
}

func TestGitSource(t *testing.T) {
	ctx := context.Background()
	up, key := newRepo(t)
	k := newKey(t)
	var sigs []sigForm
	serve := func(ch channel) {
		s := rawSig(t, signDER(t, k, randomBytes(4)))
		f, _ := formRaw(s)
		sigs = append(sigs, f)
		up.write(ch.Served, jsonOf(m{"manifest": "", "sig": b64(s), "key_id": ""}))
		up.commit()
	}
	serve(channels[0])
	serve(channels[1])
	serve(channels[1])
	// A version that only a merged branch had, and one that was deleted.
	up.git("checkout", "-q", "-b", "side")
	serve(channels[1])
	up.git("checkout", "-q", "master")
	up.git("merge", "-q", "--no-ff", "-s", "ours", "-m", "x", "side")
	up.write(channels[0].Served, []byte("broken"))
	up.commit()
	up.git("rm", "-q", channels[0].Served)
	up.commit()

	clone := repo{t, filepath.Join(t.TempDir(), "clone")}
	up.git("clone", "-q", up.dir, clone.dir)
	src := gitSource{Dir: clone.dir, Fetch: true, Remote: regexp.MustCompile("^" + regexp.QuoteMeta(up.dir) + "$")}
	rec, err := src.Load(ctx, "")
	if err != nil {
		t.Fatal(err)
	}
	for i, f := range sigs {
		if rec.Served[f] == "" {
			t.Errorf("the served signature %d is not known", i)
		}
	}
	if len(rec.Served) != 4 || len(rec.Warnings) != 1 {
		t.Errorf("%d served, warnings %q", len(rec.Served), rec.Warnings)
	}
	if c := rec.Channels["prod"]; c.Err != nil || len(c.Keys) != 1 || b64(c.Keys[0].SPKI) != key || len(rec.Channels["staging"].Keys) != 0 {
		t.Errorf("%+v", c)
	}

	// Only origin/master counts: not the working tree, HEAD or an index.
	clone.write(channels[0].List, []byte("broken"))
	clone.commit()
	if rec, err := src.Load(ctx, ""); err != nil || rec.Channels["prod"].Err != nil {
		t.Errorf("read from the clone's own commit: %v", err)
	}
	// What lands on master is seen by the next load.
	up.write(channels[0].List, []byte(`{"channel":"prod","signed":[{"serial":1}]}`))
	up.commit()
	if rec, err := src.Load(ctx, ""); err != nil || rec.Channels["prod"].Err == nil || rec.Channels["staging"].Err != nil {
		t.Errorf("a row that can't be read: %v", err)
	}

	// Master's history: a later commit, the same one, one that is not in it,
	// and one that this clone never saw.
	was := rec.Commit
	for last, rewritten := range map[string]bool{"": false, was: false, strings.Repeat("0", 40): true} {
		if rec, err := src.Load(ctx, last); err != nil || rec.Rewritten != rewritten || contains(rec.Warnings, "read without -fetch") {
			t.Errorf("after %q: %+v %v", last, rec, err)
		}
	}
	up.git("checkout", "-q", "--orphan", "other")
	up.commit()
	up.git("branch", "-q", "-M", "other", "master")
	if rec, err := src.Load(ctx, was); err != nil || !rec.Rewritten || rec.Commit == was {
		t.Errorf("a replaced history: %+v %v", rec, err)
	}
	if rec, err := (gitSource{Dir: clone.dir, Remote: src.Remote}).Load(ctx, ""); err != nil || !contains(rec.Warnings, "read without -fetch: the clone's origin/master is "+rec.Commit[:12]) {
		t.Errorf("without -fetch: %+v %v", rec, err)
	}

	src.Remote = vettidRemote
	if _, err := src.Load(ctx, ""); err == nil {
		t.Error("another origin was accepted")
	}
	shallow := repo{t, filepath.Join(t.TempDir(), "shallow")}
	up.git("clone", "-q", "--depth", "1", "file://"+up.dir, shallow.dir)
	if _, err := (gitSource{Dir: shallow.dir}).Load(ctx, ""); err == nil {
		t.Error("a shallow clone was accepted")
	}
}

func TestRemote(t *testing.T) {
	for u, want := range map[string]bool{
		"https://github.com/vettid/vettid.org.git": true, "git@github.com:vettid/vettid.org": true,
		"https://github.com/vettid/vettid.org.git.example": false, "https://github.com/vettid/vettidXorg": false, "https://example.org/vettid/vettid.org": false,
	} {
		if vettidRemote.MatchString(u) != want {
			t.Errorf("%s", u)
		}
	}
}

func TestReadChannel(t *testing.T) {
	ch := channels[0]
	r, _ := newRepo(t)
	files := map[string][]byte{}
	for _, p := range []string{configPath, ch.List, ch.Roots + "trusted_root.json", ch.Acknowledged} {
		files[p], _ = os.ReadFile(filepath.Join(r.dir, p))
	}
	load := func(change map[string]string) (*channelRecord, error) {
		var names []string
		all := map[string]string{}
		for p, b := range files {
			all[p] = string(b)
		}
		for p, b := range change {
			if all[p] = b; b == "" {
				delete(all, p)
			}
		}
		for p := range all {
			names = append(names, p)
		}
		return readChannel(ch, []byte(all[configPath]), names, func(p string) ([]byte, error) {
			if b, ok := all[p]; ok {
				return []byte(b), nil
			}
			return nil, os.ErrNotExist
		})
	}
	hex := strings.Repeat
	k := newKey(t)
	env, sig := derOf(rawSig(t, signDER(t, k, []byte("a")))), rawSig(t, signDER(t, k, []byte("b")))
	rowOf := func(change m) string {
		v := m{"serial": 1, "state": "logged", "key_id": hex("a", 16), "manifest_sha256": hex("b", 64), "issued_at": "2027-01-01T00:00:00Z", "release_patch": m{}, "sig_sha256": sha(sig), "sig": b64(sig),
			"dsse_sig": b64(env), "log": "https://" + ch.Host, "entry_id": hex("c", 80), "log_index": 7, "integrated_time": "2027-01-01T00:00:01Z"}
		for k, x := range change {
			if v[k] = x; x == nil {
				delete(v, k)
			}
		}
		return string(jsonOf(m{"channel": "prod", "signed": []any{v}}))
	}
	c, err := load(map[string]string{ch.List: rowOf(nil), ch.AckCommits: `[{"commit":"x","reason":"serial 5: entry ` + hex("d", 80) + ` (index 123), and entry ` + hex("e", 80) + `"}]`})
	if err != nil || len(c.Rows) != 1 || c.Rows[0].form == "" || len(c.Burned) != 1 || c.Burned[hex("d", 80)] != 123 {
		t.Fatalf("%+v %v", c, err)
	}
	ack := func(change m) string {
		v := m{"uuid": hex("c", 80), "log_index": 1, "payload_sha256": "", "finding": classUnknown, "reason": "why", "acknowledged_at": "2027-01-01"}
		for k, x := range change {
			v[k] = x
		}
		return string(jsonOf([]any{v}))
	}
	if c, err := load(map[string]string{ch.Acknowledged: ack(nil)}); err != nil || len(c.Acks) != 1 {
		t.Fatal(err)
	}
	if c, err := load(map[string]string{ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "log_index": 0, "tree_id": "1", "first": 7, "last": 9})}); err != nil || c.Acks[0].key() != "tree 1 from 7 to 9" {
		t.Fatal(err)
	}
	for name, change := range map[string]map[string]string{
		"no list":               {ch.List: ""},
		"another channel's":     {ch.List: `{"channel":"staging"}`},
		"unknown member":        {ch.List: rowOf(m{"more": 1})},
		"unknown state":         {ch.List: rowOf(m{"state": "done"})},
		"logged, no entry":      {ch.List: rowOf(m{"entry_id": nil})},
		"another log":           {ch.List: rowOf(m{"log": "https://rekor.sigstage.dev"})},
		"sig of another hash":   {ch.List: rowOf(m{"sig_sha256": hex("d", 64)})},
		"pending with an entry": {ch.List: rowOf(m{"state": "pending"})},
		"abandoned, half":       {ch.List: rowOf(m{"state": "abandoned", "entry_id": nil})},
		"no root":               {ch.Roots + "trusted_root.json": ""},
		"broken root":           {ch.Roots + "trusted_root.json": "{}"},
		"no acknowledged list":  {ch.Acknowledged: ""},
		"ack: finding":          {ch.Acknowledged: ack(m{"finding": classUnverified})},
		"ack: no reason":        {ch.Acknowledged: ack(m{"reason": " "})},
		"ack: hole, negative":   {ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "log_index": -1})},
		"ack: hole, payload":    {ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "payload_sha256": hex("a", 64)})},
		"ack: range, back":      {ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "log_index": 0, "payload_sha256": "", "tree_id": "1", "first": 7, "last": 6})},
		"ack: range, index":     {ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "log_index": 7, "payload_sha256": "", "tree_id": "1", "last": 7})},
		"ack: range, payload":   {ch.Acknowledged: ack(m{"finding": classUnserved, "uuid": "", "log_index": 0, "payload_sha256": hex("a", 64), "tree_id": "1", "last": 7})},
		"ack: range, no tree":   {ch.Acknowledged: ack(m{"finding": classUnserved, "log_index": 0, "payload_sha256": "", "last": 7})},
		"ack: range, an ID":     {ch.Acknowledged: ack(m{"finding": classUnserved, "log_index": 0, "payload_sha256": "", "tree_id": "1", "last": 9})},
		"ack: range, others":    {ch.Acknowledged: ack(m{"uuid": "", "log_index": 0, "payload_sha256": "", "tree_id": "1", "last": 9})},
		"ack: no ID":            {ch.Acknowledged: ack(m{"uuid": ""})},
		"ack: short ID":         {ch.Acknowledged: ack(m{"uuid": hex("c", 64)})},
		"ack: date":             {ch.Acknowledged: ack(m{"acknowledged_at": "today"})},
		"ack: member":           {ch.Acknowledged: ack(m{"more": 1})},
		"broken start":          {ch.Start: "{"},
		"broken ack'd commits":  {ch.AckCommits: "{"},
		"broken served file":    {ch.Served: "{"},
	} {
		if _, err := load(change); err == nil {
			t.Errorf("%s: read", name)
		}
	}
	staging, _ := os.ReadFile(filepath.Join(top, channels[1].Roots, "trusted_root.json"))
	if _, err := load(map[string]string{ch.Roots + "trusted_root.json": string(staging)}); err == nil {
		t.Error("the other channel's root")
	}
}

func TestCommandUsage(t *testing.T) {
	var out, errs strings.Builder
	for _, args := range [][]string{{"nonsense"}, {"run"}, {"run", "-dir", "x", "-accept-shard", "1"}, {"-dir", "x", "-channel", "nope"}, {"-dir", "x", "-accept-rules", "1"},
		{"find-start", "-channel", "staging"}, {"-dir", "x", "-bootstrap", "-bootstrap-replaces", "1"}, {"-dir", "x", "-channel", "staging", "-unread", "1"}} {
		if code := command(context.Background(), args, &out, &errs); code != 2 {
			t.Errorf("%q: %d", args, code)
		}
	}
	if out.Len() > 0 {
		t.Error(out.String())
	}
}
