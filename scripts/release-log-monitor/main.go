// Command release-log-monitor watches the public log for uses of VettID's
// manifest keys that the owner did not approve (docs/VAULT-RELEASES.md §7.1
// "The monitor"; docs/RUNBOOK.md "Release log monitor"). It compares Rekor
// with the record of signed manifests on `master`, by the method of the votes
// monitor (github.com/vettid/votes, docs/VOTES-SITE.md §7 "The Rekor
// check"), whose `rekor` package it uses.
//
// It only reads. What depends on where it runs (the state, the two ways to the
// owner, the heartbeats) is behind the interfaces in state.go: files in a
// folder (-dir), or a task's own AWS services (-host aws, aws.go).
//
//	go run . -repo <clone> -dir <folder> [-fetch]              one run
//	go run . -repo <clone> -host aws [-clone] [-fetch]         one run, in an ECS task
//	go run . find-start -repo <clone> -channel staging -key <key_id> -created <RFC 3339> -source <text>
//	go run . keys [-config <lib/config.ts>]                    the keys as it reads them
//
// Exit codes: 0 nothing is open and every name was checked, at least in part,
// 1 a run failed, 2 usage, 3 alarms are open, messages are unsent, a name was
// not checked at all, no search of a log had an answer, or no key is pinned.
package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"slices"
	"syscall"
	"time"

	"github.com/vettid/votes/rekor"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	os.Exit(command(ctx, os.Args[1:], os.Stdout, os.Stderr))
}

func command(ctx context.Context, args []string, out, errs io.Writer) int {
	name := "run"
	if len(args) > 0 && len(args[0]) > 0 && args[0][0] != '-' {
		name, args = args[0], args[1:]
	}
	fs := flag.NewFlagSet(name, flag.ContinueOnError)
	fs.SetOutput(errs)
	repo := fs.String("repo", filepath.Join("..", ".."), "a clone of vettid.org with its full history; only its origin/master is read")
	fetch := fs.Bool("fetch", false, "fetch origin/master first (twice in a run)")
	only := fs.String("channel", "", "one channel (prod, staging), or repository for the rules; default: all")
	usage := func(format string, a ...any) int { fmt.Fprintf(errs, format+"\n", a...); return 2 }
	fail := func(err error) int { fmt.Fprintf(errs, "release-log-monitor %s: %v\n", name, err); return 1 }
	src := gitSource{Dir: *repo, Remote: vettidRemote}

	var ch *channel
	parse := func() bool {
		if fs.Parse(args) != nil || fs.NArg() > 0 {
			return false
		}
		src.Dir, src.Fetch = *repo, *fetch
		if i := slices.IndexFunc(channels, func(c channel) bool { return c.Name == *only }); i >= 0 {
			ch = &channels[i]
		}
		return ch != nil || *only == "" || *only == repositoryName && name == "run"
	}

	switch name {
	case "keys":
		config := fs.String("config", filepath.Join("..", "..", configPath), "the file to read them from")
		if !parse() {
			return usage("usage: keys [-config <lib/config.ts>]")
		}
		b, err := os.ReadFile(*config)
		if err != nil {
			return fail(err)
		}
		keys := map[string][]string{}
		for _, c := range channels {
			ks, err := manifestKeys(b, c.Name)
			if err != nil {
				return fail(err)
			}
			keys[c.Name] = []string{}
			for _, k := range ks {
				keys[c.Name] = append(keys[c.Name], base64.StdEncoding.EncodeToString(k.SPKI))
			}
		}
		return print(out, errs, keys)

	case "find-start":
		key := fs.String("key", "", "the key's key_id")
		created := fs.String("created", "", "the key's creation (RFC 3339): KMS CreationDate, or for key B the date the owner recorded")
		source := fs.String("source", "", "who or what says so")
		var dropped []string
		fs.Func("accept-log-key", "a log key (its ID) that left the roots, if the log still lists an ended tree under it; may be repeated", func(id string) error { dropped = append(dropped, id); return nil })
		if !parse() || ch == nil || *key == "" || *source == "" {
			return usage("usage: find-start -channel <channel> -key <key_id> -created <RFC 3339> -source <text> [-accept-log-key <log ID>]")
		}
		at, err := time.Parse(time.RFC3339, *created)
		if err != nil {
			return usage("-created: %v", err)
		}
		rec, err := src.Load(ctx, "")
		if err != nil {
			return fail(err)
		}
		c := rec.Channels[ch.Name]
		if c.Err != nil {
			return fail(c.Err)
		}
		if !slices.ContainsFunc(c.Keys, func(k manifestKey) bool { return k.ID == *key }) {
			return fail(fmt.Errorf("%s is no key of %s in lib/config.ts", *key, ch.Name))
		}
		m := &monitor{HTTP: httpClient(), Now: time.Now}
		k, err := findStart(ctx, &rekor.Client{Base: "https://" + ch.Host, HTTP: m.HTTP, Attempt: defaults.AttemptTime}, *ch, c.Logs, dropped, *key, at, *source, time.Now)
		if err != nil {
			return fail(err)
		}
		f := c.Start
		if f == nil {
			f = &startFile{Comment: "Where the monitor's scan starts, per key and shard, with the evidence. Made by `go run . find-start`; changed only by a pull request the owner approves (docs/VAULT-RELEASES.md §7.1). The start is exact only as far as the entries' times are in index order: one from just after t can stand just before it. That none from after the key's creation can, which is 24 hours after t, is an assumption: the disorder has to stay below 24 hours. What was measured of it, in the entries read, is in every run's output (docs/RUNBOOK.md, Release log monitor)."}
		}
		f.Keys = append(slices.DeleteFunc(f.Keys, func(x keyStart) bool { return x.KeyID == *key }), *k)
		if err := f.check(*ch, c.Logs); err != nil {
			return fail(err)
		}
		return print(out, errs, f)

	case "run":
		dir := fs.String("dir", "", "with -host files: the folder for the state, the messages and the heartbeats")
		host := fs.String("host", "files", "where the state, the messages and the heartbeats go: files, or aws (in an ECS task, set up by its environment)")
		fs.BoolVar(&src.Clone, "clone", false, "make the clone first, from GitHub, if there is none")
		m := &monitor{HTTP: httpClient(), Now: time.Now}
		fs.IntVar(&m.ScanRequests, "scan-requests", defaults.ScanRequests, "the most requests of the scan")
		fs.DurationVar(&m.ScanTime, "scan-time", defaults.ScanTime, "the most time of the scan")
		fs.BoolVar(&m.Admin.Bootstrap, "bootstrap", false, "owner-run: begin a state where there is none")
		fs.StringVar(&m.Admin.BootstrapReplaces, "bootstrap-replaces", "", "with -bootstrap: the SHA-256 of the unreadable state to replace")
		fs.StringVar(&m.Admin.Pin.AcceptShard, "accept-shard", "", "owner-run: accept the log's new tree ID")
		fs.StringVar(&m.Admin.Pin.ResetPin, "reset-pin", "", "owner-run: replace the recorded checkpoint <size>:<root hash>")
		fs.StringVar(&m.Admin.DropKept, "drop-kept", "", "owner-run: drop the message (its ID) that no channel takes; read it first")
		fs.StringVar(&m.Admin.AcceptRules, "accept-rules", "", "owner-run: accept the repository's rules as they are now, by their hash")
		fs.StringVar(&m.Admin.AcceptMaster, "accept-master", "", "owner-run: accept a master whose history was replaced, by its commit")
		fs.StringVar(&m.Admin.AcceptKeyRemoval, "accept-key-removal", "", "owner-run: stop watching the key (key_id) that left lib/config.ts")
		fs.StringVar(&m.Admin.AcceptLogKey, "accept-log-key", "", "owner-run: accept that the log key (its ID) left the roots; with -bootstrap, that it had left them before")
		fs.Uint64Var(&m.Admin.Unread, "unread", 0, "with -accept-log-key: the number of entries under it that were never read, and now never will be")
		fs.StringVar(&m.Admin.ForgetShard, "forget-shard", "", "owner-run: accept that the log no longer lists the tree")
		if !parse() || !(*host == "files" && *dir != "" || *host == "aws" && *dir == "") {
			return usage("usage: -repo <clone> -dir <folder> | -host aws [-clone] [-fetch] [-channel <channel>]")
		}
		a := m.Admin
		if (a.Pin != (rekor.Admin{}) || a.AcceptMaster+a.AcceptKeyRemoval+a.AcceptLogKey+a.ForgetShard != "") && ch == nil || a.DropKept != "" && *only == "" || m.Admin.AcceptRules != "" && *only != repositoryName || m.Admin.BootstrapReplaces != "" && (!m.Admin.Bootstrap || *only == "") || a.Unread != 0 && a.AcceptLogKey == "" {
			return usage("an owner-run step needs -channel, and is for that one alone")
		}
		m.Source = src
		if *host == "aws" {
			if err := m.useAWS(os.Getenv); err != nil {
				return usage("%v", err)
			}
		} else {
			if err := os.MkdirAll(*dir, 0o700); err != nil {
				return fail(err)
			}
			m.Store = fileStore{*dir}
			m.Notifiers = []notifier{fileNotifier{"mail", *dir}, fileNotifier{"phone", *dir}}
			m.Hearts = []heartbeat{fileHeartbeat{*dir, m.Now}}
		}
		m.Rules = &rulesClient{Base: "https://api.github.com", Repo: "vettid/vettid.org", HTTP: m.HTTP}
		reports := m.all(ctx, *only)
		if code := print(out, errs, reports); code != 0 {
			return code
		}
		return exitCode(reports)
	}
	return usage("unknown command %q", name)
}

// all runs each name in turn. One that fails does not keep the next from its run.
func (m *monitor) all(ctx context.Context, only string) []*report {
	if m.RunTime > 0 {
		var stop context.CancelFunc
		ctx, stop = context.WithTimeout(ctx, m.RunTime)
		defer stop()
		time.AfterFunc(m.KillTime, m.Kill) // not stopped: the output may hang too
	}
	var out []*report
	for _, ch := range channels {
		if only == "" || only == ch.Name {
			out = append(out, m.run(ctx, ch.Name, m.checkChannel(ch)))
		}
	}
	if only == "" || only == repositoryName {
		out = append(out, m.run(ctx, repositoryName, m.checkRules))
	}
	return out
}

func exitCode(reports []*report) int {
	code := 0
	for _, r := range reports {
		if r.Error != "" {
			return 1
		}
		if len(r.Open) > 0 || r.Unsent > 0 || len(r.Checked) == 0 || r.blind {
			code = 3
		}
	}
	return code
}

func print(out, errs io.Writer, v any) int {
	e := json.NewEncoder(out)
	e.SetEscapeHTML(false)
	e.SetIndent("", " ")
	if err := e.Encode(v); err != nil {
		fmt.Fprintln(errs, err)
		return 1
	}
	return 0
}
