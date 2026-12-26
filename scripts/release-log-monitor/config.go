package main

import "time"

// channel is one release channel: where its log and its record are. The
// paths and hosts are those of lib/vault/release-list.ts (a test compares
// them).
type channel struct {
	Name string
	// Host is the one Rekor v1 host the channel's apps accept (VAULT-RELEASES
	// §7.1 "Which logs").
	Host string
	// Scan: every entry of the log is read (staging). Without it the log is
	// only searched (production; owner decision, choice 5 (a)).
	Scan bool
	// Paths in the repository, on master.
	List, Served, Roots, AckCommits, Acknowledged, Start string
}

const monitorDir = "scripts/release-log-monitor"

func newChannel(name, host, served, roots string, scan bool) channel {
	return channel{Name: name, Host: host, Scan: scan,
		List: "vault/releases/" + name + ".json", Served: served, Roots: "vault/release-log/" + roots + "/",
		AckCommits:   "vault/releases/" + name + ".acknowledged.json",
		Acknowledged: monitorDir + "/acknowledged/" + name + ".json",
		Start:        monitorDir + "/scan-start/" + name + ".json"}
}

var channels = []channel{
	newChannel("prod", "rekor.sigstore.dev", "website/.well-known/vettid/pcr-manifest.json", "production", false),
	newChannel("staging", "rekor.sigstage.dev", "vault/staging/pcr-manifest.json", "staging", true),
}

const configPath = "lib/config.ts"

// The monitor's numbers (RUNBOOK "Release log monitor"; the staging log was
// measured on 2026-12-26: about 14,200 entries a day, 10 entries and 0.7
// seconds a request).
const (
	// searchRequests and scanRequests cap one run's requests of one log, the
	// searches apart from the scan, so that neither starves the other.
	searchRequests = 300
	scanRequests   = 700
	// searchTime and scanTime bound the same two parts.
	searchTime = 2 * time.Minute
	scanTime   = 8 * time.Minute
	// attemptTime bounds one attempt of a request.
	attemptTime = 20 * time.Second
	// scanLag is about a day's growth of the staging log: a scan that stays
	// further behind than this for lagRuns runs is an alarm.
	scanLag = 15_000
	lagRuns = 3
	// failedRuns in a row without an answer (the log, master, the rulesets)
	// are an alarm.
	failedRuns = 3
	// indexGrace is how long Rekor's index may take to list an entry.
	indexGrace = 10 * time.Minute
	// stalePending and unpublishedAfter are the owner's windows.
	stalePending     = 3 * 24 * time.Hour
	unpublishedAfter = 7 * 24 * time.Hour
	// remind is how often an open alarm is sent again.
	remind = 24 * time.Hour
	// maxSingles is the most messages of one kind a run sends one by one;
	// more go out as one.
	maxSingles = 10
	// maxOthers bounds the remembered entries that are not ours.
	maxOthers = 50_000
	// startMargin is how long before a key's creation its scan starts.
	startMargin = 24 * time.Hour
)
