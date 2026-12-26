package main

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/vettid/votes/rekor"
)

// Severities.
const (
	sevAlarm  = "alarm"  // both channels, at once, and again while it is open
	sevLow    = "low"    // an alarm of lower severity: sent the same way
	sevNotice = "notice" // the first channel, once
	sevReport = "report" // the first channel, once, all of a run in one message
)

// Classes of findings (VAULT-RELEASES §7.1 "The monitor"; from `search
// unavailable` on, the votes monitor's, VOTES-SITE §7, and the monitor's own).
const (
	classUnknown      = "unknown manifest"
	classSecond       = "second signature"
	classElsewhere    = "key used elsewhere"
	classStalePending = "stale pending"
	classMissing      = "missing entry"
	classUnpublished  = "unpublished"
	classScanLag      = "scan lag"

	classUnavailable  = "search unavailable"
	classIndexGap     = "index gap"
	classIncomplete   = "incomplete"
	classUnverified   = "unverified"
	classInconsistent = rekor.FindingInconsistent
	classShard        = rekor.FindingShardChanged
	classStale        = rekor.FindingStale
	classNoState      = rekor.FindingNoState

	classNoStart    = "no scan start"
	classRecord     = "record unreadable"
	classAck        = "acknowledged list"
	classKeysGone   = "no keys"
	classRules      = "rules changed"
	classRulesBlind = "rules unreadable"

	classEntry     = "new entry"
	classReplayed  = "replayed"
	classForgeable = "forgeable"
	classMention   = "key mentioned"
	classKeySet    = "key set changed"
)

// finding is one thing found. Key names it from run to run.
type finding struct {
	Class    string `json:"class"`
	Severity string `json:"severity"`
	Key      string `json:"key"`
	Detail   string `json:"detail"`
	// Scope is the part of a run that must be complete before the finding's
	// absence means that it is gone. Sticky: its absence never does; only an
	// acknowledgment, or an owner-run step, ends it.
	Scope  string `json:"scope,omitempty"`
	Sticky bool   `json:"sticky,omitempty"`
	// Leaf is the entry it is about, if any.
	Leaf string `json:"leaf,omitempty"`
}

// Scopes.
const (
	scopePin     = "pin"
	scopeSearch  = "search"
	scopeRows    = "rows"
	scopeScan    = "scan"
	scopeRecord  = "record"
	scopeEntries = "entries"
	scopeRules   = "rules"
)

// item is a log entry that has a manifest key in it, verified.
type item struct {
	ID         string    `json:"id"`
	LogIndex   int64     `json:"log_index"`
	Integrated time.Time `json:"integrated"`
	facts
	// Scanned: the scan found it, not the search.
	Scanned bool `json:"scanned,omitempty"`
	// Entry is the log's whole answer, verified again in every run. Not kept
	// for a hashedrekord: anyone can make any number of those.
	Entry *rekor.Entry `json:"entry,omitempty"`
	// Told: its notice is in the outbox, or sent.
	Told bool `json:"told,omitempty"`
}

func (it *item) leaf() string { return leafOf(it.ID) }

func (it *item) describe(ch channel) string {
	s := fmt.Sprintf("%s %s, https://%s entry %s (index %d, %s)", it.Kind, it.API, ch.Host, it.ID, it.LogIndex, it.Integrated.UTC().Format(time.RFC3339))
	if it.Payload != "" {
		s += ", payload hash " + it.Payload
	}
	return s
}

// classify judges every entry of the store against the record. Pure: the same
// entries and record give the same findings.
func classify(ch channel, rec *channelRecord, k known, items []*item, now time.Time) []finding {
	items = append([]*item(nil), items...)
	sort.Slice(items, func(i, j int) bool { return items[i].LogIndex < items[j].LogIndex })
	var out []finding
	// first is the signature a pending row's entries are held to until the
	// row itself names one: its first dsse entry's, under the row's key.
	first := map[int64]sigForm{}
	envelopes := map[string]int64{} // of approved entries: their serial, by hash
	seen := map[int64]bool{}
	// The first signature of each approved row is a known one too.
	for _, it := range items {
		for _, u := range it.Uses {
			if w := rec.row(it.Payload); it.Kind == "dsse" && w != nil && w.State == "pending" && u.Key == w.KeyID && u.Sig != "" && first[w.Serial] == "" {
				first[w.Serial] = u.Sig
				if _, ok := k.sigs[u.Sig]; !ok {
					k.sigs[u.Sig] = fmt.Sprintf("%s serial %d (its first log entry's)", ch.Name, w.Serial)
				}
			}
			if w := rec.row(it.Payload); it.Kind == "dsse" && w != nil && u.Sig != "" && it.Envelope != "" && (u.Sig == w.form || u.Sig == first[w.Serial]) {
				envelopes[it.Envelope] = w.Serial
			}
		}
	}
	for _, it := range items {
		about := it.describe(ch)
		add := func(class, severity, what string, sticky bool) {
			out = append(out, finding{Class: class, Severity: severity, Key: class + " " + it.leaf(), Detail: what + ": " + about, Scope: scopeEntries, Sticky: sticky, Leaf: it.leaf()})
		}
		// One notice an entry, whatever number of our signatures it has.
		notice, batched := "", ""
		for _, u := range it.Uses {
			where, replay := k.of(u.Sig)
			w := rec.row(it.Payload)
			switch {
			case it.Kind == "dsse" && w == nil && strings.Contains(rec.Burned, it.leaf()):
				notice = "names no row, but the reason of an acknowledged commit names it"
			case it.Kind == "dsse" && w == nil:
				add(classUnknown, sevAlarm, "key "+u.Key+" signed something that no row of the record approves", true)
				notice = "no row"
			case it.Kind == "dsse" && w.State == "abandoned":
				if w.form != "" && u.Sig == w.form {
					notice = fmt.Sprintf("the late entry of serial %d, which was abandoned after an upload without an answer", w.Serial)
					break
				}
				add(classUnknown, sevAlarm, fmt.Sprintf("key %s signed the manifest of serial %d, which is abandoned, so not approved", u.Key, w.Serial), true)
				notice = fmt.Sprintf("serial %d, abandoned", w.Serial)
			case it.Kind == "dsse":
				want := w.form
				if want == "" {
					want = first[w.Serial]
				}
				if u.Sig == "" || u.Sig != want {
					named := ""
					if w.SecondEntryID != "" && leafOf(w.SecondEntryID) == it.leaf() {
						named = " (the row names it as second_entry_id)"
					}
					add(classSecond, sevAlarm, fmt.Sprintf("another signature under key %s over the manifest of serial %d than the approved signing's%s", u.Key, w.Serial, named), true)
					notice = fmt.Sprintf("serial %d, another signature", w.Serial)
					break
				}
				notice = fmt.Sprintf("serial %d (%s)", w.Serial, w.State)
				if seen[w.Serial] {
					notice = fmt.Sprintf("another entry of the envelope of serial %d", w.Serial)
				}
				seen[w.Serial] = true
				if w.State == "pending" && now.Sub(it.Integrated) > stalePending {
					out = append(out, finding{Class: classStalePending, Severity: sevLow, Key: fmt.Sprintf("%s %d", classStalePending, w.Serial), Scope: scopeEntries,
						Detail: fmt.Sprintf("serial %d has been in the log for over %d days, and its row is still pending: %s", w.Serial, int(stalePending.Hours())/24, about)})
				}
			case replay:
				batched = classReplayed + ": the signature is " + where
			case it.Kind == "hashedrekord":
				batched = classForgeable + ": anyone can make such an entry without the key"
			case it.Kind == "intoto" && u.Sig == "" && envelopes[it.Envelope] != 0:
				batched = fmt.Sprintf("%s: it is the envelope of serial %d", classReplayed, envelopes[it.Envelope])
			case it.Kind == "intoto" && u.Sig == "" && w != nil && w.State != "abandoned":
				// Anyone can submit our envelope so, in another layout; nobody
				// can see here whether the signature in it is ours or a new one.
				notice = fmt.Sprintf("an envelope of the approved manifest of serial %d; this kind of entry does not show its signature, so a second one can't be told from a copy of ours", w.Serial)
			default:
				add(classElsewhere, sevAlarm, "key "+u.Key+" signed something other than a manifest", true)
				notice = "not a manifest"
			}
		}
		if len(it.Uses) == 0 {
			batched = classMention + ": key " + strings.Join(it.Mentions, ", ") + " is in it, but not as the verifier of a signature"
		}
		switch {
		case notice != "":
			out = append(out, finding{Class: classEntry, Severity: sevNotice, Key: classEntry + " " + it.leaf(), Leaf: it.leaf(), Detail: notice + ": " + about})
		case batched != "":
			class, _, _ := strings.Cut(batched, ":")
			out = append(out, finding{Class: class, Severity: sevReport, Key: classEntry + " " + it.leaf(), Leaf: it.leaf(), Detail: batched + ": " + about})
		}
	}
	for _, w := range rec.Rows {
		if w.State == "logged" && len(w.Sig) == 0 && !w.Unserved && now.Sub(w.IntegratedTime) > unpublishedAfter {
			out = append(out, finding{Class: classUnpublished, Severity: sevAlarm, Key: fmt.Sprintf("%s %d", classUnpublished, w.Serial), Scope: scopeRecord,
				Detail: fmt.Sprintf("serial %d was logged at %s, and is neither published nor marked unserved", w.Serial, w.IntegratedTime.UTC().Format(time.RFC3339))})
		}
	}
	return out
}
