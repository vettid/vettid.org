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

// limits are what a run may spend and keep (RUNBOOK "Release log monitor";
// the staging log was measured on 2026-12-26: about 14,200 entries a day, 10
// entries a request, 0.5 to 0.7 seconds a request with its pause).
type limits struct {
	// SearchRequests and ScanRequests cap one run's requests of one log, the
	// searches apart from the scan, so that neither starves the other.
	// SearchTime and ScanTime bound the same two parts.
	SearchRequests, ScanRequests int
	SearchTime, ScanTime         time.Duration
	// SendTime bounds one try of one channel. FailTime is how long its failures
	// may take together before a run tries it no more.
	SendTime, FailTime time.Duration
	// AttemptTime bounds one attempt of a request; LoadTime one reading of
	// master, its fetch included; RulesTime the reading of the rules.
	AttemptTime, LoadTime, RulesTime time.Duration
	// RowSearches is how many of the rows that need no search in every run are
	// searched in one, in turn; HoleAsks how many of the entries that the log
	// did not serve are asked for again.
	RowSearches, HoleAsks int
	// MaxOthers bounds the remembered entries that need no more looking at,
	// MaxHoles those that the log does not serve and the owner did not
	// acknowledge, each with an alarm of its own. MaxPassed bounds the hashes
	// of the ones beyond that, which are only counted. FloodNames is how many
	// names may be left for later runs before the index counts as flooded.
	MaxOthers, MaxHoles, MaxPassed, FloodNames int
	// MaxItems bounds the entries of ours that are kept beside the rows' own,
	// and the open alarms about entries.
	MaxItems int
	// MaxKept is the largest answer (its body) kept whole, MaxKeptAll all of
	// them together; MaxMessage the most bytes of one message, MaxOutbox of
	// those that wait, beyond which what is new is joined.
	MaxKept, MaxKeptAll, MaxMessage, MaxOutbox int
	// MaxKeptTexts is the most bytes of the messages that no channel took whole
	// and that are kept for it; further ones wait like any that is not sent.
	MaxKeptTexts int
}

var defaults = limits{SearchRequests: 300, ScanRequests: 700, SearchTime: 4 * time.Minute, ScanTime: 8 * time.Minute, AttemptTime: 20 * time.Second,
	SendTime: 20 * time.Second, FailTime: 30 * time.Second, LoadTime: 2 * time.Minute, RulesTime: 2 * time.Minute, RowSearches: 40, HoleAsks: 20, MaxOthers: 200_000, MaxHoles: 5_000, MaxPassed: 20_000,
	FloodNames: 3_000, MaxItems: 5_000, MaxKept: 64 << 10, MaxKeptAll: 4 << 20, MaxMessage: 200_000, MaxOutbox: 4 << 20, MaxKeptTexts: 1 << 20}

const (
	// scanLag is about a day's growth of the staging log: a scan that stays
	// further behind than this for lagRuns runs is an alarm.
	scanLag = 15_000
	lagRuns = 3
	// floodRuns in a row that could not fetch every name are a flood.
	floodRuns = 3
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
	// shortAfter is how long a message waits for a channel before a short one
	// is tried in its place.
	shortAfter = 3 * time.Hour
	// maxSingles is the most messages of one kind a run sends one by one;
	// more go out together.
	maxSingles = 10
	// startMargin is how long before a key's creation its scan starts. It
	// holds as long as entries are out of the order of their times by less: an
	// assumption, for which the measured disorder is evidence and no proof.
	startMargin = 24 * time.Hour
)
