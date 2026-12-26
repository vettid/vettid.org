package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"
)

// rulesClient reads a repository's rulesets and its master's protection from
// GitHub's public API, with no token: what anyone may read. `bypass_actors`
// is not shown to such a reader; a change of it moves the ruleset's
// `updated_at`, which is.
type rulesClient struct {
	Base string // https://api.github.com
	Repo string // owner/name
	HTTP *http.Client
}

// rules is one snapshot of them.
type rules struct {
	Repo     string                     `json:"repo"`
	Rulesets map[string]json.RawMessage `json:"rulesets"` // by ID
	Branch   json.RawMessage            `json:"branch"`   // master's protected and protection
}

func (r *rules) hash() string {
	b, _ := json.Marshal(r)
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func (r *rules) describe() string {
	var names []string
	for id, raw := range r.Rulesets {
		var s struct{ Name, Enforcement string }
		_ = json.Unmarshal(raw, &s)
		names = append(names, fmt.Sprintf("%q (%s, %s)", s.Name, id, s.Enforcement))
	}
	sort.Strings(names)
	if len(names) == 0 {
		names = []string{"none"}
	}
	return fmt.Sprintf("rulesets: %s; master: %s", strings.Join(names, ", "), r.Branch)
}

func (c *rulesClient) get(ctx context.Context, path string, v any) error {
	ctx, cancel := context.WithTimeout(ctx, defaults.AttemptTime)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.Base+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	req.Header.Set("User-Agent", "release-log-monitor")
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%s answered %d", path, resp.StatusCode)
	}
	return json.Unmarshal(b, v)
}

func (c *rulesClient) read(ctx context.Context) (*rules, error) {
	r := &rules{Repo: c.Repo, Rulesets: map[string]json.RawMessage{}}
	var list []struct {
		ID int64 `json:"id"`
	}
	if err := c.get(ctx, "/repos/"+c.Repo+"/rulesets?per_page=100", &list); err != nil {
		return nil, err
	}
	if list == nil || len(list) == 100 {
		return nil, errors.New("the list of rulesets is not one whole list")
	}
	for _, x := range list {
		var one map[string]any
		if err := c.get(ctx, fmt.Sprintf("/repos/%s/rulesets/%d", c.Repo, x.ID), &one); err != nil {
			return nil, err
		}
		if one["name"] == nil || one["rules"] == nil {
			return nil, fmt.Errorf("ruleset %d came without its name or rules", x.ID)
		}
		delete(one, "_links")
		delete(one, "node_id")
		r.Rulesets[fmt.Sprint(x.ID)], _ = json.Marshal(one)
	}
	var branch map[string]any
	if err := c.get(ctx, "/repos/"+c.Repo+"/branches/master", &branch); err != nil {
		return nil, err
	}
	if _, ok := branch["protected"].(bool); !ok {
		return nil, errors.New("master came without its protected flag")
	}
	// protection.enabled is classic protection's; protected is true for
	// rulesets as well.
	r.Branch, _ = json.Marshal(map[string]any{"protected": branch["protected"], "protection": branch["protection"]})
	return r, nil
}

const repositoryName = "repository"

// checkRules compares the repository's rules with the accepted ones. A change
// stays an alarm, whatever they change to, until the owner accepts what is
// there now by its hash.
func (m *monitor) checkRules(ctx context.Context, s *state, r *report) runResult {
	res := runResult{complete: map[string]bool{}, acked: func(finding) bool { return false }}
	rctx, cancel := context.WithTimeout(ctx, m.limits().RulesTime)
	defer cancel()
	now, err := m.Rules.read(rctx)
	if err != nil {
		r.Unchecked = append(r.Unchecked, "the repository's rules: "+err.Error())
		if m.Admin.Bootstrap || m.Admin.AcceptRules != "" {
			res.refused = fmt.Errorf("the owner-run step needs the rules: %w", err)
			return res
		}
		if !errors.Is(err, context.Canceled) {
			s.RecordFailures++
		}
		if s.RecordFailures >= failedRuns {
			res.findings = append(res.findings, finding{Class: classRulesBlind, Severity: sevAlarm, Key: classRulesBlind, Scope: scopeRules, Detail: fmt.Sprintf("GitHub gave no whole answer in %d runs in a row: %v", s.RecordFailures, err)})
		}
		return res
	}
	s.RecordFailures = 0
	res.complete[scopeRules] = true
	about := fmt.Sprintf("%s: %s", now.Repo, now.describe())
	key := classRules + " " + now.Repo
	switch {
	case m.Admin.AcceptRules != "":
		if s.Rules == nil || !strings.EqualFold(m.Admin.AcceptRules, now.hash()) {
			res.refused = fmt.Errorf("-accept-rules names %s; the rules there now are %s", m.Admin.AcceptRules, now.hash())
			return res
		}
		s.Rules = now
		res.acked = func(f finding) bool { return f.Key == key }
	case s.Rules == nil && m.Admin.Bootstrap:
		s.Rules = now
		res.findings = append(res.findings, finding{Class: classRules, Severity: sevNotice, Key: key, Detail: "watched from now on, as they are: " + about})
	case s.Rules == nil:
		res.findings = append(res.findings, finding{Class: classNoState, Severity: sevAlarm, Key: classNoState, Scope: scopeRules, Detail: "no accepted rules to compare with: the owner's -bootstrap is needed"})
	case s.Rules.hash() != now.hash():
		res.findings = append(res.findings, finding{Class: classRules, Severity: sevAlarm, Key: key, Scope: scopeRules, Sticky: true,
			Detail: fmt.Sprintf("the rules changed. Now, %s. Before: %s. To accept what is there now: -accept-rules %s", about, s.Rules.describe(), now.hash())})
	}
	r.Checked = append(r.Checked, "the rules of "+about+", hash "+now.hash())
	if len(now.Rulesets) == 0 {
		r.Warnings = append(r.Warnings, "the repository has no ruleset: nothing public shows that a change of the record needs the owner's approval")
	}
	return res
}

func httpClient() *http.Client { return &http.Client{Timeout: 2 * time.Minute} }
