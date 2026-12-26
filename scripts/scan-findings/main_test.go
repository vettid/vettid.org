package main

import (
	"bytes"
	"errors"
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

const scanIssue = `{"number":7,"title":"security: vulnerability scan findings","html_url":"https://example.test/alpha/issues/7"}`

// world is a small organization: alpha has the scan's issue open and a
// failed scheduled workflow, beta is clean, gamma is archived.
func world() map[string]string {
	return map[string]string{
		// Two pages, as gh api --paginate writes them.
		reposPath:              `[{"name":"alpha","owner":{"login":"example-org"}},{"name":"gamma","archived":true,"owner":{"login":"example-org"}}]` + "\n" + `[{"name":"beta","owner":{"login":"example-org"}}]`,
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
	var o, e bytes.Buffer
	code = run(f.run, []string{"-owner", org, "-state", state}, &o, &e)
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
		`checked 2 repositories: 2 new, 0 cleared, 2 still open`,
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
	if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 2 still open\n" {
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
	if len(got) != 3 || !strings.HasPrefix(got[0], "CLEARED example-org/alpha#7 ") || !strings.HasPrefix(got[1], "CLEARED example-org/alpha: the scheduled workflow \"roots\"") || got[2] != "checked 2 repositories: 0 new, 2 cleared, 0 still open" {
		t.Fatalf("cleared run:\n%s", out)
	}
	code, out, _ = runOnce(t, f, state)
	if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 0 still open\n" {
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
		if code != 0 || out != "checked 2 repositories: 0 new, 0 cleared, 2 still open\n" {
			t.Fatalf("%s: exit %d, %q %s", r, code, out, errOut)
		}
	}
}

// Every failed or unreadable answer is an error: exit 1, nothing on
// standard output, and the state file as it was.
func TestFailedQueryIsAnError(t *testing.T) {
	cases := map[string]func(map[string]string){
		"repositories fail":        func(w map[string]string) { delete(w, reposPath) },
		"repositories cut short":   func(w map[string]string) { w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"}},` },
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
		"an odd repository name":   func(w map[string]string) { w[reposPath] = `[{"name":"../x","owner":{"login":"example-org"}}]` },
		"a second page cut short": func(w map[string]string) {
			w[reposPath] = `[{"name":"alpha","owner":{"login":"example-org"}}]` + "\n" + `[{"name":"be`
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
			if code != 1 || out != "" || !strings.Contains(errOut, "not checked, nothing reported") {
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
	w["users/example-org/repos?per_page=100&type=owner"] = `[{"name":"beta","owner":{"login":"example-org"}}]`
	w["user/repos?per_page=100&affiliation=owner,collaborator,organization_member"] = `[{"name":"alpha","owner":{"login":"example-org"}},{"name":"beta","owner":{"login":"example-org"}},{"name":"mine","owner":{"login":"the-login"}},{"name":"gamma","archived":true,"owner":{"login":"example-org"}}]`
	f := &fakeGH{t: t, answers: w}
	code, out, errOut := runOnce(t, f, filepath.Join(t.TempDir(), "state.json"))
	if code != 0 || !strings.HasSuffix(out, "checked 2 repositories: 2 new, 0 cleared, 2 still open\n") {
		t.Fatalf("exit %d, %q %s", code, out, errOut)
	}
	for _, c := range f.calls {
		if strings.Contains(c, "/mine/") || strings.Contains(c, "/gamma/") {
			t.Errorf("asked about a repository not to check: %s", c)
		}
	}
}
