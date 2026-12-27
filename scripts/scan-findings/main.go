// Command scan-findings lists what the scheduled checks of a GitHub
// account's repositories (an organization's or a user's) report, for a
// person or an agent to pass on:
//
//   - open issues titled "security: vulnerability scan findings" (the
//     issue a repository's weekly vulnerability scan opens), and
//   - active workflows whose latest scheduled run failed.
//
// It only reads GitHub, through the gh CLI and the login of whoever runs
// it, and it asks GitHub which repositories the account has: for an
// organization, those the login can see; for a user, the public ones and
// the others the login can read. Archived ones are skipped. A repository
// the login cannot read is not checked; the last line says how many were.
//
// Each finding is printed once. The state file, kept outside the
// repository at the path given, remembers what was printed. A finding
// that has gone (its issue closed, its workflow's latest scheduled run no
// longer failed) is printed once as CLEARED and forgotten. A finding that
// can no longer be seen is not called cleared:
//   - one whose repository is no longer checked (archived, disabled, or out
//     of the login's sight), or whose workflow is gone or has no scheduled
//     run left, is printed once as UNCHECKED and forgotten;
//   - one whose workflow is not active, whose latest scheduled run is
//     still running, was cancelled or skipped, or whose repository has
//     issues turned off, keeps its earlier state.
//
// An issue with the scan's title that the scan did not open (anyone can
// open one on a public repository) is reported, saying who opened it.
//
// A query that fails, or an answer that cannot be read, is an error: the
// command exits 1, names what failed, prints no findings and leaves the
// state file as it was, so a broken run never looks like "nothing found".
// The state is written only after the output was written in full; if
// writing either fails, it exits 1, and the findings show again next time.
//
// Output: one line per finding, "NEW ...", "CLEARED ..." or
// "UNCHECKED ...", then a last line "checked N repositories: ..." that
// every successful run prints.
//
//	go run . -owner <account> -state <file outside the repository>
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// ScanIssueTitle is the title of the issue a repository's scheduled
// vulnerability scan opens.
const ScanIssueTitle = "security: vulnerability scan findings"

// ScanIssueAuthor is the login the scan's workflow opens its issue with.
const ScanIssueAuthor = "github-actions[bot]"

// stateVersion is the state file's format.
const stateVersion = 1

// runner runs gh with args and returns its standard output.
type runner func(args ...string) ([]byte, error)

// ghRunner runs the gh CLI.
func ghRunner(args ...string) ([]byte, error) {
	cmd := exec.Command("gh", args...)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	out, err := cmd.Output()
	if err != nil {
		return nil, fmt.Errorf("gh %s: %v: %s", strings.Join(args, " "), err, strings.TrimSpace(stderr.String()))
	}
	return out, nil
}

var (
	orgName  = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$`)
	repoName = regexp.MustCompile(`^[A-Za-z0-9._-]{1,100}$`)
)

// finding is one thing to report, under a key that stays the same while
// it lasts.
type finding struct {
	Key  string
	Text string
}

// state is what earlier runs printed, by key.
type state struct {
	Version  int               `json:"version"`
	Org      string            `json:"org"`
	Findings map[string]string `json:"findings"`
}

// decodeAll reads every JSON value in b (gh api --paginate writes one per
// page) and calls each with it.
func decodeAll[T any](b []byte, each func(T) error) error {
	d := json.NewDecoder(bytes.NewReader(b))
	n := 0
	for {
		var v T
		err := d.Decode(&v)
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return err
		}
		n++
		if err := each(v); err != nil {
			return err
		}
	}
	if n == 0 {
		return errors.New("an empty answer")
	}
	return nil
}

type repo struct {
	Name  string `json:"name"`
	Owner struct {
		Login string `json:"login"`
	} `json:"owner"`
	Archived  bool  `json:"archived"`
	Disabled  bool  `json:"disabled"`
	HasIssues *bool `json:"has_issues"`
}

// checked is a repository to check: its name, and whether it has issues.
type checked struct {
	Name   string
	Issues bool
}

type issue struct {
	Number      int             `json:"number"`
	Title       string          `json:"title"`
	HTMLURL     string          `json:"html_url"`
	PullRequest json.RawMessage `json:"pull_request"`
	User        struct {
		Login string `json:"login"`
	} `json:"user"`
}

type workflow struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Path  string `json:"path"`
	State string `json:"state"`
}

type wfRun struct {
	Status     string `json:"status"`
	Conclusion string `json:"conclusion"`
	HTMLURL    string `json:"html_url"`
	CreatedAt  string `json:"created_at"`
}

// redConclusions are the conclusions of a failed run.
var redConclusions = map[string]bool{"failure": true, "timed_out": true, "startup_failure": true}

// listRepos returns the account's repositories that are neither archived
// nor disabled: for an organization, those the login can see; for a user,
// the public ones and the others the login can read.
func listRepos(gh runner, owner string) ([]checked, error) {
	out, err := gh("api", "users/"+owner)
	if err != nil {
		return nil, fmt.Errorf("looking up the account: %w", err)
	}
	var acct struct {
		Login string `json:"login"`
		Type  string `json:"type"`
	}
	if err := json.Unmarshal(out, &acct); err != nil {
		return nil, fmt.Errorf("reading the account: %w", err)
	}
	if !strings.EqualFold(acct.Login, owner) {
		return nil, fmt.Errorf("the account answered as %q", acct.Login)
	}
	var paths []string
	switch acct.Type {
	case "Organization":
		paths = []string{"orgs/" + owner + "/repos?per_page=100&type=all"}
	case "User":
		paths = []string{
			"users/" + owner + "/repos?per_page=100&type=owner",
			"user/repos?per_page=100&affiliation=owner,collaborator,organization_member",
		}
	default:
		return nil, fmt.Errorf("an account of type %q", acct.Type)
	}
	seen := map[string]bool{}
	var names []checked
	for _, p := range paths {
		out, err := gh("api", "--paginate", p)
		if err != nil {
			return nil, fmt.Errorf("listing the repositories: %w", err)
		}
		err = decodeAll(out, func(page []repo) error {
			for _, r := range page {
				if !strings.EqualFold(r.Owner.Login, owner) {
					continue // the login's other repositories
				}
				if !repoName.MatchString(r.Name) || r.Name == "." || r.Name == ".." {
					return fmt.Errorf("an unexpected repository name %q", r.Name)
				}
				if r.HasIssues == nil {
					return fmt.Errorf("no has_issues field for %q", r.Name)
				}
				if !r.Archived && !r.Disabled && !seen[r.Name] {
					seen[r.Name] = true
					names = append(names, checked{Name: r.Name, Issues: *r.HasIssues})
				}
			}
			return nil
		})
		if err != nil {
			return nil, fmt.Errorf("reading the repositories: %w", err)
		}
	}
	if len(names) == 0 {
		return nil, errors.New("no repositories that are not archived")
	}
	sort.Slice(names, func(i, j int) bool { return names[i].Name < names[j].Name })
	return names, nil
}

// scope is what one run saw: the repositories it checked, and the keys,
// and the key prefixes, whose state it could not learn and which keep
// their earlier state, and the workflows whose latest scheduled run
// passed.
type scope struct {
	repos    map[string]bool
	keep     map[string]bool
	passed   map[string]bool
	keepPfx  []string
	repoSeen int
}

func (sc scope) kept(key string) bool {
	if sc.keep[key] {
		return true
	}
	for _, p := range sc.keepPfx {
		if strings.HasPrefix(key, p) {
			return true
		}
	}
	return false
}

// keyRepo is the repository ("owner/name") a finding's key belongs to.
func keyRepo(key string) string {
	f := strings.Fields(key)
	if len(f) < 2 {
		return ""
	}
	r, _, _ := strings.Cut(f[1], "#")
	return r
}

func issueKeyPrefix(full string) string { return "issue " + full + "#" }

// scan asks GitHub for the account's findings, and says what it saw.
func scan(gh runner, org string) (found []finding, sc scope, err error) {
	sc = scope{repos: map[string]bool{}, keep: map[string]bool{}, passed: map[string]bool{}}
	names, err := listRepos(gh, org)
	if err != nil {
		return nil, sc, err
	}
	for _, r := range names {
		full := org + "/" + r.Name
		sc.repos[full] = true
		if !r.Issues {
			sc.keepPfx = append(sc.keepPfx, issueKeyPrefix(full))
		}
		f, k, p, err := scanRepo(gh, full, r.Issues)
		if err != nil {
			return nil, sc, fmt.Errorf("%s: %w", full, err)
		}
		found = append(found, f...)
		for _, key := range k {
			sc.keep[key] = true
		}
		for _, key := range p {
			sc.passed[key] = true
		}
	}
	sc.repoSeen = len(names)
	return found, sc, nil
}

func scanRepo(gh runner, full string, issues bool) (found []finding, keep, passed []string, err error) {
	if issues {
		found, err = scanIssues(gh, full)
		if err != nil {
			return nil, nil, nil, err
		}
	}
	return scanWorkflows(gh, full, found)
}

func scanIssues(gh runner, full string) (found []finding, err error) {
	out, err := gh("api", "--paginate", "repos/"+full+"/issues?state=open&per_page=100")
	if err != nil {
		return nil, fmt.Errorf("listing open issues: %w", err)
	}
	err = decodeAll(out, func(page []issue) error {
		for _, i := range page {
			if len(i.PullRequest) > 0 && string(i.PullRequest) != "null" {
				continue // the issues list includes pull requests
			}
			if i.Title == ScanIssueTitle {
				by := ""
				if i.User.Login != ScanIssueAuthor {
					by = fmt.Sprintf(" (opened by %q, not by the scan)", i.User.Login)
				}
				found = append(found, finding{
					Key:  fmt.Sprintf("%s%d", issueKeyPrefix(full), i.Number),
					Text: fmt.Sprintf("%s#%d is open, %q%s: %s", full, i.Number, i.Title, by, i.HTMLURL),
				})
			}
		}
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("reading open issues: %w", err)
	}
	return found, nil
}

func scanWorkflows(gh runner, full string, found []finding) (_ []finding, keep, passed []string, err error) {
	out, err := gh("api", "--paginate", "repos/"+full+"/actions/workflows?per_page=100")
	if err != nil {
		return nil, nil, nil, fmt.Errorf("listing workflows: %w", err)
	}
	var wfs []workflow
	err = decodeAll(out, func(page struct {
		Workflows *[]workflow `json:"workflows"`
	}) error {
		if page.Workflows == nil {
			return errors.New("no workflows field")
		}
		wfs = append(wfs, *page.Workflows...)
		return nil
	})
	if err != nil {
		return nil, nil, nil, fmt.Errorf("reading workflows: %w", err)
	}
	for _, wf := range wfs {
		key := fmt.Sprintf("red %s %s", full, wf.Path)
		if wf.State != "active" {
			keep = append(keep, key) // disabled: its last state stands
			continue
		}
		out, err := gh("api", fmt.Sprintf("repos/%s/actions/workflows/%d/runs?event=schedule&per_page=1", full, wf.ID))
		if err != nil {
			return nil, nil, nil, fmt.Errorf("the latest scheduled run of %s: %w", wf.Path, err)
		}
		var runs struct {
			Runs *[]wfRun `json:"workflow_runs"`
		}
		if err := json.Unmarshal(out, &runs); err != nil || runs.Runs == nil {
			return nil, nil, nil, fmt.Errorf("reading the latest scheduled run of %s: %v", wf.Path, errors.Join(err, errors.New("no workflow_runs field")))
		}
		if len(*runs.Runs) == 0 {
			continue // never run on a schedule
		}
		r := (*runs.Runs)[0]
		switch {
		case r.Status != "completed":
			keep = append(keep, key)
		case redConclusions[r.Conclusion]:
			found = append(found, finding{
				Key:  key,
				Text: fmt.Sprintf("%s: the scheduled workflow %q (%s) failed (%s, %s): %s", full, wf.Name, wf.Path, r.Conclusion, r.CreatedAt, r.HTMLURL),
			})
		case r.Conclusion == "success":
			passed = append(passed, key)
		default:
			keep = append(keep, key) // cancelled, skipped, neutral, ...
		}
	}
	return found, keep, passed, nil
}

// readState reads the state file; a missing file is an empty state.
func readState(path, org string) (state, error) {
	st := state{Version: stateVersion, Org: org, Findings: map[string]string{}}
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return st, nil
	}
	if err != nil {
		return st, err
	}
	var got state
	if err := json.Unmarshal(b, &got); err != nil {
		return st, fmt.Errorf("%s: %w", path, err)
	}
	if got.Version != stateVersion {
		return st, fmt.Errorf("%s: state version %d, want %d", path, got.Version, stateVersion)
	}
	if got.Org != org {
		return st, fmt.Errorf("%s: the state of %q, not %q", path, got.Org, org)
	}
	if got.Findings == nil {
		got.Findings = map[string]string{}
	}
	return got, nil
}

// writeState writes the state file through a temporary file in the same
// folder and a rename, so a failed write leaves the old state.
func writeState(path string, st state) error {
	b, err := json.MarshalIndent(st, "", "  ")
	if err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".scan-findings-*")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_, werr := f.Write(append(b, '\n'))
	cerr := f.Close()
	if err := errors.Join(werr, cerr); err != nil {
		os.Remove(tmp)
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		os.Remove(tmp)
		return err
	}
	return nil
}

// update compares this run's findings with the state: what is new, what
// has cleared, what is no longer checked, and the state to keep.
func update(old state, found []finding, sc scope) (added, cleared, unchecked []finding, next state) {
	next = state{Version: stateVersion, Org: old.Org, Findings: map[string]string{}}
	now := map[string]bool{}
	for _, f := range found {
		if now[f.Key] {
			continue
		}
		now[f.Key] = true
		if text, ok := old.Findings[f.Key]; ok {
			next.Findings[f.Key] = text
		} else {
			next.Findings[f.Key] = f.Text
			added = append(added, f)
		}
	}
	for k, text := range old.Findings {
		switch {
		case now[k]:
		case !sc.repos[keyRepo(k)]:
			unchecked = append(unchecked, finding{Key: k, Text: text})
		case sc.kept(k):
			next.Findings[k] = text
		case strings.HasPrefix(k, "red ") && !sc.passed[k]:
			// The workflow is gone, or has no scheduled run left.
			unchecked = append(unchecked, finding{Key: k, Text: text})
		default:
			cleared = append(cleared, finding{Key: k, Text: text})
		}
	}
	byKey := func(s []finding) { sort.Slice(s, func(i, j int) bool { return s[i].Key < s[j].Key }) }
	byKey(added)
	byKey(cleared)
	byKey(unchecked)
	return added, cleared, unchecked, next
}

func run(gh runner, args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("scan-findings", flag.ContinueOnError)
	fs.SetOutput(stderr)
	org := fs.String("owner", "", "the GitHub account, an organization or a user (required)")
	statePath := fs.String("state", "", "the state file, outside the repository (required)")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if !orgName.MatchString(*org) || *statePath == "" || fs.NArg() != 0 {
		fmt.Fprintln(stderr, "usage: scan-findings -owner <account> -state <file>")
		return 2
	}
	old, err := readState(*statePath, *org)
	if err != nil {
		fmt.Fprintln(stderr, "scan-findings: reading the state:", err)
		return 1
	}
	found, sc, err := scan(gh, *org)
	if err != nil {
		fmt.Fprintln(stderr, "scan-findings: not checked, nothing reported:", err)
		return 1
	}
	added, cleared, unchecked, next := update(old, found, sc)
	var out bytes.Buffer
	for _, f := range added {
		fmt.Fprintln(&out, "NEW", f.Text)
	}
	for _, f := range cleared {
		fmt.Fprintln(&out, "CLEARED", clearedText(f))
	}
	for _, f := range unchecked {
		fmt.Fprintln(&out, "UNCHECKED", f.Text, "(no longer checked)")
	}
	fmt.Fprintf(&out, "checked %d repositories: %d new, %d cleared, %d unchecked, %d still open\n",
		sc.repoSeen, len(added), len(cleared), len(unchecked), len(next.Findings))
	// The output first: a finding is recorded as shown only once it was.
	if _, err := stdout.Write(out.Bytes()); err != nil {
		fmt.Fprintln(stderr, "scan-findings: writing the output, the state is unchanged:", err)
		return 1
	}
	if err := writeState(*statePath, next); err != nil {
		fmt.Fprintln(stderr, "scan-findings: writing the state, so these show again next time:", err)
		return 1
	}
	return 0
}

func main() {
	os.Exit(run(ghRunner, os.Args[1:], os.Stdout, os.Stderr))
}

// clearedText is a cleared finding's text in the past: an issue's text,
// recorded when it was open, reads "was open" (the first " is open, "
// only, which follows the issue's number; a title that holds it is left
// as it is). Other findings' texts are left as they are: a workflow's
// name may hold the words too.
func clearedText(f finding) string {
	if !strings.HasPrefix(f.Key, "issue ") {
		return f.Text
	}
	return strings.Replace(f.Text, " is open, ", " was open, ", 1)
}
