package main

import (
	"bytes"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// fakeGH answers gh api calls from a table keyed by the path asked for;
// a path missing from the table fails the call.
type fakeGH struct {
	t       *testing.T
	answers map[string]string
	calls   []string
}

func (f *fakeGH) run(args ...string) ([]byte, error) {
	f.t.Helper()
	if len(args) == 0 || args[0] != "api" {
		f.t.Fatalf("not a gh api call: %q", args)
	}
	path := args[len(args)-1]
	f.calls = append(f.calls, path)
	a, ok := f.answers[path]
	if !ok {
		return nil, errors.New("HTTP 502: Bad Gateway")
	}
	return []byte(a), nil
}

const (
	org       = "example-org"
	reposPath = "orgs/example-org/repos?per_page=100&type=all"
	acctPath  = "users/example-org"
)

func issuesPath(r string) string { return "repos/example-org/" + r + "/issues?state=open&per_page=100" }
func wfsPath(r string) string    { return "repos/example-org/" + r + "/actions/workflows?per_page=100" }
func runsPath(r, id string) string {
	return "repos/example-org/" + r + "/actions/workflows/" + id + "/runs?event=schedule&per_page=1"
}

const scanIssue = `{"number":7,"title":"security: vulnerability scan findings","html_url":"https://example.test/alpha/issues/7","user":{"login":"github-actions[bot]"}}`

// world is a small organization: alpha has the scan's issue open and a
// failed scheduled workflow, beta is clean, gamma is archived.
func world() map[string]string {
	return map[string]string{
		// Two pages, as gh api --paginate writes them.
		reposPath:              `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},{"name":"gamma","archived":true,"owner":{"login":"example-org"},"has_issues":true}]` + "\n" + `[{"name":"beta","owner":{"login":"example-org"},"has_issues":true}]`,
		acctPath:               `{"login":"example-org","type":"Organization"}`,
		issuesPath("alpha"):    `[` + scanIssue + `,{"number":8,"title":"something else","html_url":"x"},{"number":9,"title":"security: vulnerability scan findings","html_url":"y","pull_request":{"url":"z"}}]`,
		issuesPath("beta"):     `[]`,
		wfsPath("alpha"):       `{"workflows":[{"id":1,"name":"roots","path":".github/workflows/roots.yml","state":"active"},{"id":2,"name":"old","path":".github/workflows/old.yml","state":"disabled_manually"},{"id":3,"name":"ci","path":".github/workflows/ci.yml","state":"active"}]}`,
		wfsPath("beta"):        `{"workflows":[{"id":4,"name":"scan","path":".github/workflows/scan.yml","state":"active"}]}`,
		runsPath("alpha", "1"): `{"workflow_runs":[{"status":"completed","conclusion":"failure","html_url":"https://example.test/alpha/runs/11","created_at":"2026-12-20T06:17:00Z"}]}`,
		runsPath("alpha", "3"): `{"workflow_runs":[]}`,
		runsPath("beta", "4"):  `{"workflow_runs":[{"status":"completed","conclusion":"success","html_url":"u","created_at":"t"}]}`,
	}
}

func runOnce(t *testing.T, f *fakeGH, state string) (code int, out, errOut string) {
	t.Helper()
	return runTo(t, f, state, nil)
}

// failWriter fails every write.
type failWriter struct{}

func (failWriter) Write([]byte) (int, error) { return 0, errors.New("broken pipe") }

func runTo(t *testing.T, f *fakeGH, state string, w *failWriter) (code int, out, errOut string) {
	t.Helper()
	var o, e bytes.Buffer
	var stdout io.Writer = &o
	if w != nil {
		stdout = w
	}
	code = run(f.run, []string{"-owner", org, "-state", state}, stdout, &e)
	return code, o.String(), e.String()
}

func lines(s string) []string { return strings.Split(strings.TrimRight(s, "\n"), "\n") }

func TestEachFindingOnce(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	f := &fakeGH{t: t, answers: world()}

	code, out, errOut := runOnce(t, f, state)
	if code != 0 {
		t.Fatalf("exit %d: %s", code, errOut)
	}
	got := lines(out)
	want := []string{
		`NEW example-org/alpha#7 is open, "security: vulnerability scan findings": https://example.test/alpha/issues/7`,
		`NEW example-org/alpha: the scheduled workflow "roots" (.github/workflows/roots.yml) failed (failure, 2026-12-20T06:17:00Z): https://example.test/alpha/runs/11`,
		`checked 2 repositories: 2 new, 0 cleared, 0 unchecked, 2 still open`,
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Fatalf("first run:\n%s\nwant:\n%s", out, strings.Join(want, "\n"))
	}
	for _, c := range f.calls {
		if strings.Contains(c, "gamma") || strings.Contains(c, "workflows/2/") {
			t.Errorf("asked about an archived repository or a disabled workflow: %s", c)
		}
	}

	// The same findings the next day, with a new failed run: nothing new.
	w := world()
	w[runsPath("alpha", "1")] = `{"workflow_runs":[{"status":"completed","conclusion":"failure","html_url":"https://example.test/alpha/runs/12","created_at":"2026-12-21T06:17:00Z"}]}`
	f.answers = w
	code, out, errOut = runOnce(t, f, state)
	if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 0 unchecked, 2 still open\n" {
		t.Fatalf("second run: exit %d, %q %s", code, out, errOut)
	}
}

func TestClearedOnceThenNewAgain(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	f := &fakeGH{t: t, answers: world()}
	if code, _, errOut := runOnce(t, f, state); code != 0 {
		t.Fatal(errOut)
	}

	// The issue is closed and the workflow passes.
	w := world()
	w[issuesPath("alpha")] = `[]`
	w[runsPath("alpha", "1")] = `{"workflow_runs":[{"status":"completed","conclusion":"success","html_url":"u","created_at":"t"}]}`
	f.answers = w
	code, out, errOut := runOnce(t, f, state)
	if code != 0 {
		t.Fatal(errOut)
	}
	got := lines(out)
	if len(got) != 3 || !strings.HasPrefix(got[0], "CLEARED example-org/alpha#7 was open, ") || !strings.HasPrefix(got[1], "CLEARED example-org/alpha: the scheduled workflow \"roots\"") || got[2] != "checked 2 repositories: 0 new, 2 cleared, 0 unchecked, 0 still open" {
		t.Fatalf("cleared run:\n%s", out)
	}
	code, out, _ = runOnce(t, f, state)
	if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 0 unchecked, 0 still open\n" {
		t.Fatalf("after clearing: %q", out)
	}

	// It fails again: new again.
	f.answers = world()
	_, out, _ = runOnce(t, f, state)
	if !strings.Contains(out, "2 new, 0 cleared") {
		t.Fatalf("failing again: %q", out)
	}
}

func TestUnfinishedRunKeepsItsState(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	f := &fakeGH{t: t, answers: world()}
	if code, _, errOut := runOnce(t, f, state); code != 0 {
		t.Fatal(errOut)
	}
	for _, r := range []string{
		`{"status":"in_progress","conclusion":null,"html_url":"u","created_at":"t"}`,
		`{"status":"completed","conclusion":"cancelled","html_url":"u","created_at":"t"}`,
	} {
		w := world()
		w[runsPath("alpha", "1")] = `{"workflow_runs":[` + r + `]}`
		f.answers = w
		code, out, errOut := runOnce(t, f, state)
		if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 0 unchecked, 2 still open\n" {
			t.Fatalf("%s: exit %d, %q %s", r, code, out, errOut)
		}
	}
}

// Every failed or unreadable answer is an error: exit 1, nothing on
// standard output, and the state file as it was.
func TestFailedQueryIsAnError(t *testing.T) {
	cases := map[string]func(map[string]string){
		"repositories fail": func(w map[string]string) { delete(w, reposPath) },
		"repositories cut short": func(w map[string]string) {
			w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},`
		},
		"no repositories":          func(w map[string]string) { w[reposPath] = `[]` },
		"empty answer":             func(w map[string]string) { w[issuesPath("beta")] = `` },
		"issues fail":              func(w map[string]string) { delete(w, issuesPath("beta")) },
		"issues not a list":        func(w map[string]string) { w[issuesPath("beta")] = `{"message":"Not Found"}` },
		"workflows fail":           func(w map[string]string) { delete(w, wfsPath("beta")) },
		"workflows without field":  func(w map[string]string) { w[wfsPath("beta")] = `{"message":"Not Found"}` },
		"runs fail":                func(w map[string]string) { delete(w, runsPath("beta", "4")) },
		"runs without field":       func(w map[string]string) { w[runsPath("beta", "4")] = `{"total_count":0}` },
		"runs unreadable":          func(w map[string]string) { w[runsPath("beta", "4")] = `{"workflow_runs":[` },
		"account fails":            func(w map[string]string) { delete(w, acctPath) },
		"account of another name":  func(w map[string]string) { w[acctPath] = `{"login":"someone-else","type":"Organization"}` },
		"account of no known type": func(w map[string]string) { w[acctPath] = `{"login":"example-org","type":"Bot"}` },
		"no has_issues field":      func(w map[string]string) { w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"}}]` },
		"an odd name among good": func(w map[string]string) {
			w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},{"name":"..","owner":{"login":"example-org"},"has_issues":true}]`
		},
		"an odd repository name": func(w map[string]string) {
			w[reposPath] = `[{"name":"../x","owner":{"login":"example-org"},"has_issues":true}]`
		},
		"a second page cut short": func(w map[string]string) {
			w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true}]` + "\n" + `[{"name":"be`
		},
	}
	for name, change := range cases {
		t.Run(name, func(t *testing.T) {
			state := filepath.Join(t.TempDir(), "state.json")
			f := &fakeGH{t: t, answers: world()}
			if code, _, errOut := runOnce(t, f, state); code != 0 {
				t.Fatal(errOut)
			}
			before, err := os.ReadFile(state)
			if err != nil {
				t.Fatal(err)
			}
			w := world()
			w[issuesPath("alpha")] = `[]` // a change the failed run must not record
			change(w)
			f.answers = w
			code, out, errOut := runOnce(t, f, state)
			if code != 1 || out != "" || !strings.Contains(errOut, "not checked, nothing reported") ||
				(strings.HasPrefix(name, "an odd") && !strings.Contains(errOut, "unexpected repository name")) {
				t.Fatalf("exit %d, stdout %q, stderr %q", code, out, errOut)
			}
			after, err := os.ReadFile(state)
			if err != nil || !bytes.Equal(before, after) {
				t.Fatalf("the state changed: %v\n%s\n%s", err, before, after)
			}
		})
	}
}

func TestStateFileChecks(t *testing.T) {
	dir := t.TempDir()
	f := &fakeGH{t: t, answers: world()}
	for name, body := range map[string]string{
		"not json":      `{`,
		"other version": `{"version":2,"org":"example-org","findings":{}}`,
		"other org":     `{"version":1,"org":"another-org","findings":{}}`,
	} {
		p := filepath.Join(dir, name+".json")
		if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
		code, out, errOut := runOnce(t, f, p)
		if code != 1 || out != "" || !strings.Contains(errOut, "reading the state") {
			t.Errorf("%s: exit %d, %q %q", name, code, out, errOut)
		}
		if b, _ := os.ReadFile(p); string(b) != body {
			t.Errorf("%s: the state file was rewritten", name)
		}
	}
	if len(f.calls) != 0 {
		t.Errorf("asked GitHub with a bad state file: %q", f.calls)
	}
}

func TestUsage(t *testing.T) {
	f := &fakeGH{t: t, answers: world()}
	for _, args := range [][]string{
		{},
		{"-owner", org},
		{"-state", "x"},
		{"-owner", "bad/org", "-state", "x"},
		{"-owner", org, "-state", "x", "extra"},
	} {
		var o, e bytes.Buffer
		if code := run(f.run, args, &o, &e); code != 2 || o.Len() != 0 {
			t.Errorf("%q: exit %d, %q", args, code, o.String())
		}
	}
	if len(f.calls) != 0 {
		t.Errorf("asked GitHub without valid arguments: %q", f.calls)
	}
}

// A user account: its public repositories and those of its the login can
// read, each once, and none of the login's other repositories.
func TestUserAccount(t *testing.T) {
	w := world()
	w[acctPath] = `{"login":"example-org","type":"User"}`
	delete(w, reposPath)
	w["users/example-org/repos?per_page=100&type=owner"] = `[{"name":"beta","owner":{"login":"example-org"},"has_issues":true}]`
	w["user/repos?per_page=100&affiliation=owner,collaborator,organization_member"] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},{"name":"beta","owner":{"login":"example-org"},"has_issues":true},{"name":"mine","owner":{"login":"the-login"},"has_issues":true},{"name":"gamma","archived":true,"owner":{"login":"example-org"},"has_issues":true}]`
	f := &fakeGH{t: t, answers: w}
	code, out, errOut := runOnce(t, f, filepath.Join(t.TempDir(), "state.json"))
	if code != 0 || !strings.HasSuffix(out, "checked 2 repositories: 2 new, 0 cleared, 0 unchecked, 2 still open\n") {
		t.Fatalf("exit %d, %q %s", code, out, errOut)
	}
	for _, c := range f.calls {
		if strings.Contains(c, "/mine/") || strings.Contains(c, "/gamma/") {
			t.Errorf("asked about a repository not to check: %s", c)
		}
	}
}

// What goes out of sight is not called cleared: a repository no longer
// listed is UNCHECKED once; a disabled workflow, an unfinished run or a
// repository with issues turned off keeps its state.
func TestOutOfSightIsNotCleared(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	f := &fakeGH{t: t, answers: world()}
	if code, _, errOut := runOnce(t, f, state); code != 0 {
		t.Fatal(errOut)
	}

	// Issues turned off in alpha, its workflow disabled.
	w := world()
	w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":false},{"name":"beta","owner":{"login":"example-org"},"has_issues":true}]`
	delete(w, issuesPath("alpha"))
	w[wfsPath("alpha")] = `{"workflows":[{"id":1,"name":"roots","path":".github/workflows/roots.yml","state":"disabled_inactivity"}]}`
	f.answers = w
	f.calls = nil
	code, out, errOut := runOnce(t, f, state)
	if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 0 unchecked, 2 still open\n" {
		t.Fatalf("out of sight: exit %d, %q %s", code, out, errOut)
	}
	for _, c := range f.calls {
		if c == issuesPath("alpha") {
			t.Errorf("asked for the issues of a repository without issues")
		}
	}

	// alpha archived (or disabled, or out of sight): UNCHECKED once.
	for i, repos := range []string{
		`[{"name":"alpha","archived":true,"owner":{"login":"example-org"},"has_issues":true},{"name":"beta","owner":{"login":"example-org"},"has_issues":true}]`,
		`[{"name":"beta","owner":{"login":"example-org"},"has_issues":true}]`,
	} {
		w = world()
		w[reposPath] = repos
		f.answers = w
		code, out, errOut = runOnce(t, f, state)
		got := lines(out)
		if i == 0 {
			if code != 0 || len(got) != 3 || !strings.HasPrefix(got[0], "UNCHECKED example-org/alpha#7 ") ||
				!strings.HasPrefix(got[1], "UNCHECKED example-org/alpha: the scheduled workflow") ||
				!strings.HasSuffix(got[1], "(no longer checked)") ||
				got[2] != "checked 1 repositories: 0 new, 0 cleared, 2 unchecked, 0 still open" {
				t.Fatalf("archived: exit %d, %q %s", code, out, errOut)
			}
		} else if code != 0 || out != "checked 1 repositories: 0 new, 0 cleared, 0 unchecked, 0 still open\n" {
			t.Fatalf("gone: exit %d, %q %s", code, out, errOut)
		}
	}
}

func TestDisabledRepositoryAndRedConclusions(t *testing.T) {
	for _, c := range []string{"timed_out", "startup_failure"} {
		w := world()
		w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},{"name":"beta","owner":{"login":"example-org"},"has_issues":true},{"name":"delta","disabled":true,"owner":{"login":"example-org"},"has_issues":true}]`
		w[runsPath("beta", "4")] = `{"workflow_runs":[{"status":"completed","conclusion":"` + c + `","html_url":"u","created_at":"t"}]}`
		f := &fakeGH{t: t, answers: w}
		code, out, errOut := runOnce(t, f, filepath.Join(t.TempDir(), "state.json"))
		if code != 0 || !strings.Contains(out, `NEW example-org/beta: the scheduled workflow "scan" (.github/workflows/scan.yml) failed (`+c+`, t): u`) ||
			!strings.HasSuffix(out, "checked 2 repositories: 3 new, 0 cleared, 0 unchecked, 3 still open\n") {
			t.Fatalf("%s: exit %d, %q %s", c, code, out, errOut)
		}
		for _, call := range f.calls {
			if strings.Contains(call, "/delta/") {
				t.Errorf("asked about a disabled repository: %s", call)
			}
		}
	}
}

// Anyone can open an issue with the scan's title: it is reported, with
// who opened it.
func TestIssueNotOpenedByTheScan(t *testing.T) {
	w := world()
	w[issuesPath("beta")] = `[{"number":3,"title":"security: vulnerability scan findings","html_url":"https://example.test/beta/issues/3","user":{"login":"someone"}}]`
	f := &fakeGH{t: t, answers: w}
	code, out, errOut := runOnce(t, f, filepath.Join(t.TempDir(), "state.json"))
	want := `NEW example-org/beta#3 is open, "security: vulnerability scan findings" (opened by "someone", not by the scan): https://example.test/beta/issues/3`
	if code != 0 || !strings.Contains(out, want+"\n") || strings.Contains(out, "alpha#7 is open, \"security: vulnerability scan findings\" (opened") {
		t.Fatalf("exit %d, %q %s", code, out, errOut)
	}
}

// Output that cannot be written is not recorded as shown.
func TestOutputFailureLeavesTheState(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	f := &fakeGH{t: t, answers: world()}

	// With a state: it stays byte for byte.
	if code, _, errOut := runOnce(t, f, state); code != 0 {
		t.Fatal(errOut)
	}
	before, _ := os.ReadFile(state)
	w := world()
	w[issuesPath("alpha")] = `[]`
	f.answers = w
	if code, _, errOut := runTo(t, f, state, &failWriter{}); code != 1 || !strings.Contains(errOut, "writing the output, the state is unchanged") {
		t.Fatalf("exit %d, %q", code, errOut)
	}
	if after, _ := os.ReadFile(state); !bytes.Equal(before, after) {
		t.Fatalf("the state changed:\n%s\n%s", before, after)
	}

	// Without one: none is written.
	state = filepath.Join(t.TempDir(), "state.json")
	f.answers = world()
	code, _, errOut := runTo(t, f, state, &failWriter{})
	if code != 1 || !strings.Contains(errOut, "writing the output, the state is unchanged") {
		t.Fatalf("exit %d, %q", code, errOut)
	}
	if _, err := os.Stat(state); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("the state was written: %v", err)
	}
	if code, out, _ := runOnce(t, f, state); code != 0 || !strings.Contains(out, "2 new") {
		t.Fatalf("the next run: %d %q", code, out)
	}
}

// A state that cannot be written: exit 1 after the output, and the same
// findings again next time.
func TestStateWriteFailure(t *testing.T) {
	state := filepath.Join(t.TempDir(), "missing-folder", "state.json")
	f := &fakeGH{t: t, answers: world()}
	for i := 0; i < 2; i++ {
		code, out, errOut := runOnce(t, f, state)
		if code != 1 || !strings.Contains(out, "2 new") || !strings.Contains(errOut, "so these show again next time") {
			t.Fatalf("run %d: exit %d, %q %q", i, code, out, errOut)
		}
	}
}

// A repository with issues off keeps its issue findings, and only its
// own: a closed issue in a repository whose name starts the same clears.
func TestIssuesOffKeepsOnlyItsOwn(t *testing.T) {
	state := filepath.Join(t.TempDir(), "state.json")
	w := world()
	w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":true},{"name":"alpha-2","owner":{"login":"example-org"},"has_issues":true}]`
	w[issuesPath("alpha-2")] = `[{"number":5,"title":"security: vulnerability scan findings","html_url":"v","user":{"login":"github-actions[bot]"}}]`
	w[wfsPath("alpha-2")] = `{"workflows":[]}`
	f := &fakeGH{t: t, answers: w}
	if code, out, errOut := runOnce(t, f, state); code != 0 || !strings.Contains(out, "3 new") {
		t.Fatalf("exit %d, %q %s", code, out, errOut)
	}
	w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"},"has_issues":false},{"name":"alpha-2","owner":{"login":"example-org"},"has_issues":true}]`
	w[issuesPath("alpha-2")] = `[]`
	code, out, errOut := runOnce(t, f, state)
	got := lines(out)
	if code != 0 || len(got) != 2 || !strings.HasPrefix(got[0], "CLEARED example-org/alpha-2#5 ") ||
		got[1] != "checked 2 repositories: 0 new, 1 cleared, 0 unchecked, 2 still open" {
		t.Fatalf("exit %d, %q %s", code, out, errOut)
	}
}

// A red workflow that is deleted, or has no scheduled run left, is not
// called cleared.
func TestWorkflowGoneIsUnchecked(t *testing.T) {
	for name, change := range map[string]func(map[string]string){
		"deleted":      func(w map[string]string) { w[wfsPath("alpha")] = `{"workflows":[]}` },
		"no runs left": func(w map[string]string) { w[runsPath("alpha", "1")] = `{"workflow_runs":[]}` },
	} {
		t.Run(name, func(t *testing.T) {
			state := filepath.Join(t.TempDir(), "state.json")
			f := &fakeGH{t: t, answers: world()}
			if code, _, errOut := runOnce(t, f, state); code != 0 {
				t.Fatal(errOut)
			}
			w := world()
			change(w)
			f.answers = w
			code, out, errOut := runOnce(t, f, state)
			got := lines(out)
			if code != 0 || len(got) != 2 || !strings.HasPrefix(got[0], "UNCHECKED example-org/alpha: the scheduled workflow \"roots\"") ||
				got[1] != "checked 2 repositories: 0 new, 0 cleared, 1 unchecked, 1 still open" {
				t.Fatalf("exit %d, %q %s", code, out, errOut)
			}
		})
	}
}

// Only an issue's text is put in the past when it clears; a red
// workflow's is left as it is, even when its name holds the words.
func TestClearedText(t *testing.T) {
	for _, c := range []struct {
		f    finding
		want string
	}{
		{finding{Key: issueKeyPrefix("example-org/alpha") + "7", Text: `example-org/alpha#7 is open, "door is open, shut": u`},
			`example-org/alpha#7 was open, "door is open, shut": u`},
		{finding{Key: "red example-org/alpha .github/workflows/door.yml", Text: `example-org/alpha: the scheduled workflow "door is open, shut" (.github/workflows/door.yml) failed (failure, t): u`},
			`example-org/alpha: the scheduled workflow "door is open, shut" (.github/workflows/door.yml) failed (failure, t): u`},
	} {
		if got := clearedText(c.f); got != c.want {
			t.Errorf("clearedText(%q):\n got %q\nwant %q", c.f.Key, got, c.want)
		}
	}
}
