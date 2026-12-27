package main

import (
	"fmt"
	"slices"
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
	sevTest   = "test"   // both channels, once: the monthly test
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
	classFlood        = "index flooded"
	classUnserved     = "unserved entry"
	classUnverified   = "unverified"
	classInconsistent = rekor.FindingInconsistent
	classShard        = rekor.FindingShardChanged
	classStale        = rekor.FindingStale
	classNoState      = rekor.FindingNoState

	classNoStart    = "no scan start"
	classRecord     = "record unreadable"
	classAck        = "acknowledged list"
	classKeyLeft    = "key removed"
	classRewritten  = "history rewritten"
	classLogKey     = "log key dropped"
	classRules      = "rules changed"
	classRulesBlind = "rules unreadable"
	classHeartbeat  = "sign of life failed"

	classEntry     = "new entry"
	classReplayed  = "replayed"
	classForgeable = "forgeable"
	classMention   = "key mentioned"
	classKeySet    = "key set changed"
	classMoved     = "trees moved"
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
	// ID is the entry it is about, if any (or "index <n>").
	ID string `json:"id,omitempty"`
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
	scopeHoles   = "holes"
	scopeFlood   = "flood"
	scopeBeat    = "beat"
)

// item is a log entry that has a manifest key in it, verified.
type item struct {
	ID         string    `json:"id"`
	LogIndex   int64     `json:"log_index"`
	Integrated time.Time `json:"integrated"`
	facts
	// Scanned: the scan found it, not the search.
	Scanned bool `json:"scanned,omitempty"`
	// Entry is the log's whole answer, verified again in every run. It is kept
	// for alarms and rows alone; anyone can log any number of the others, and
	// the ID holds the hash of what was read.
	Entry *rekor.Entry `json:"entry,omitempty"`
	// Again: a key was pinned since, and the entry has to be read for it.
	Again bool `json:"again,omitempty"`
	// Told: its notice is in the outbox, or sent.
	Told bool `json:"told,omitempty"`
}

func (it *item) describe(ch channel) string {
	s := fmt.Sprintf("%s %s, https://%s entry %s (index %d, %s)", it.Kind, it.API, ch.Host, it.ID, it.LogIndex, it.Integrated.UTC().Format(time.RFC3339))
	if it.Payload != "" {
		s += ", payload hash " + it.Payload
	}
	return s
}

// verdict is what classify makes of the entries.
type verdict struct {
	findings []finding
	// settled: once told, the entry can become nothing else.
	settled map[string]bool
	// keep: the log's whole answer is worth keeping.
	keep map[string]bool
	// main are the rows' own entries.
	main map[string]bool
}

// approved: the row's manifest may have an entry of ours in the log.
func (w *row) approved() bool { return w.State != "abandoned" || w.form != "" }

// classify judges every entry of the store against the record. Pure: the same
// entries and record give the same findings. foreign are the records of the
// channels, by key_id, whose keys have no business in this log. explained are
// the entries that the owner acknowledged as a use of the key, or that the
// reason of an acknowledged commit names. The uses of a retired key, whose
// removal the owner accepted, are judged like any other and told as notices.
func classify(ch channel, rec *channelRecord, foreign map[string]*channelRecord, watched, retired []manifestKey, k known, items []*item, explained map[string]bool, now time.Time) verdict {
	items = append([]*item(nil), items...)
	sort.Slice(items, func(i, j int) bool { return items[i].LogIndex < items[j].LogIndex })
	v := verdict{settled: map[string]bool{}, keep: map[string]bool{}, main: map[string]bool{}}
	in := func(keys []manifestKey, id string) bool {
		return slices.ContainsFunc(keys, func(k manifestKey) bool { return k.ID == id })
	}
	// first is the signature a pending row's entries are held to until the
	// row itself names one: its first dsse entry's, under the row's key.
	first := map[int64]*item{}
	firstSig := map[int64]sigForm{}
	envelopes := map[string]int64{} // of approved entries: their serial, by hash
	mainEntry := map[int64]string{} // a row's own entry, or its first here
	// A copy of an explained entry: the same signature over the same payload,
	// or, where a kind does not show it, the same key and payload. The latter
	// only if the explained entry holds an envelope too: a signature over the
	// payload itself is of something else.
	copies := map[string]bool{}
	for _, it := range items {
		w := rec.row(it.Payload)
		for _, u := range it.Uses {
			if explained[it.ID] && u.Sig != "" {
				copies[string(u.Sig)+" "+it.Payload] = true
				if it.Kind == "dsse" || it.Kind == "intoto" {
					copies[u.Key+" "+it.Payload] = true
				}
			}
			if it.Kind != "dsse" || w == nil || u.Key != w.KeyID || u.Sig == "" {
				continue
			}
			if w.State == "pending" && first[w.Serial] == nil && !explained[it.ID] {
				first[w.Serial], firstSig[w.Serial] = it, u.Sig
				if _, ok := k.sigs[u.Sig]; !ok {
					k.sigs[u.Sig] = fmt.Sprintf("%s serial %d (its first log entry's)", ch.Name, w.Serial)
				}
			}
			if u.Sig == w.form || u.Sig == firstSig[w.Serial] {
				if it.Envelope != "" {
					envelopes[it.Envelope] = w.Serial
				}
				if mainEntry[w.Serial] == "" || it.ID == w.EntryID {
					mainEntry[w.Serial] = it.ID
				}
			}
		}
	}
	for _, id := range mainEntry {
		v.main[id] = true
	}
	for _, it := range items {
		about := it.describe(ch)
		quiet := false // the use at hand is a retired key's
		add := func(class, severity, what string, sticky bool) {
			if quiet {
				return // its notice says it
			}
			v.keep[it.ID] = true
			v.findings = append(v.findings, finding{Class: class, Severity: severity, Key: class + " " + it.ID, Detail: what + ": " + about, Scope: scopeEntries, Sticky: sticky, ID: it.ID})
		}
		// One notice an entry, whatever number of our signatures it has.
		notice, batched, open := "", "", false // open: it may still become something else
		gone := ""
		for _, u := range it.Uses {
			if quiet = foreign[u.Key] == nil && in(retired, u.Key); quiet {
				gone = u.Key
			}
			where, replay := k.of(u.Sig)
			w := rec.row(it.Payload)
			isCopy := !explained[it.ID] && copies[string(u.Sig)+" "+it.Payload]
			unread := ""
			if u.Sig == "" && it.Kind != "intoto" && it.Kind != "cose" {
				unread = " (the entry's signature can't be read, so it can't be compared)"
			}
			if foreign[u.Key] == nil && !quiet && !in(watched, u.Key) {
				// Another channel's key, whose record can't be read now:
				// nothing new is said about it.
				open, v.keep[it.ID] = true, true
				continue
			}
			if fr := foreign[u.Key]; fr != nil {
				fw := fr.row(it.Payload)
				switch {
				case replay:
					batched = classReplayed + ": the signature is " + where
				case it.Kind == "hashedrekord":
					batched = classForgeable + ": anyone can make such an entry without the key"
				case fw != nil && fw.approved() && u.Key == fw.KeyID && (fw.State == "pending" || u.Sig == ""):
					notice, open = fmt.Sprintf("the approved manifest of serial %d of another channel, whose key %s has no business in this log; its signature can't be told from a copy of that channel's entry", fw.Serial, u.Key), true
				default:
					add(classElsewhere, sevAlarm, "key "+u.Key+", which is another channel's, signed an entry of this log"+unread, true)
					notice, open = "another channel's key", true
				}
				continue
			}
			switch {
			case it.Kind == "dsse" && isCopy:
				notice = "another entry of a signature that the owner acknowledged"
			case it.Kind == "dsse" && w == nil && rec.burned(it):
				notice, open = "names no row, but the reason of an acknowledged commit names it", true
			case it.Kind == "dsse" && w == nil:
				add(classUnknown, sevAlarm, "key "+u.Key+" signed something that no row of the record approves"+unread, true)
				notice, open = "no row", true
			case it.Kind == "dsse" && w.State == "abandoned":
				if w.form != "" && u.Sig == w.form {
					notice = fmt.Sprintf("the late entry of serial %d, which was abandoned after an upload without an answer", w.Serial)
					if mainEntry[w.Serial] == it.ID {
						open, v.keep[it.ID] = true, true
					}
					break
				}
				open = true
				add(classUnknown, sevAlarm, fmt.Sprintf("key %s signed the manifest of serial %d, which is abandoned, so not approved%s", u.Key, w.Serial, unread), true)
				notice = fmt.Sprintf("serial %d, abandoned", w.Serial)
			case it.Kind == "dsse":
				open = open || w.State != "logged" || mainEntry[w.Serial] == it.ID || u.Sig != w.form || u.Key != w.KeyID
				want := w.form
				if want == "" {
					want = firstSig[w.Serial]
				}
				named := ""
				if w.SecondEntryID == it.ID {
					named = " (the row names it as second_entry_id)"
				}
				switch {
				case u.Key != w.KeyID:
					add(classSecond, sevAlarm, fmt.Sprintf("a signature under key %s over the manifest of serial %d, whose row names key %s%s%s", u.Key, w.Serial, w.KeyID, unread, named), true)
				case u.Sig == "":
					add(classSecond, sevAlarm, fmt.Sprintf("an entry under key %s over the manifest of serial %d%s%s", u.Key, w.Serial, unread, named), true)
				case u.Sig != want && w.State == "pending":
					// Which of the two is the approved signing's, the row will
					// say; until then the finding is the row's, not the entry's.
					add(classSecond, sevAlarm, fmt.Sprintf("serial %d, still pending, has two signatures under key %s in the log; one is entry %s (index %d), and until the row has its dsse_sig nothing says which is ours. The other%s", w.Serial, u.Key, first[w.Serial].ID, first[w.Serial].LogIndex, named), false)
				case u.Sig != want:
					add(classSecond, sevAlarm, fmt.Sprintf("another signature under key %s over the manifest of serial %d than the approved signing's%s", u.Key, w.Serial, named), true)
				default:
					if mainEntry[w.Serial] == it.ID {
						v.keep[it.ID] = true
						notice = fmt.Sprintf("serial %d (%s)", w.Serial, w.State)
					} else {
						notice = fmt.Sprintf("another entry of the envelope of serial %d", w.Serial)
					}
					if w.State == "pending" && now.Sub(it.Integrated) > stalePending {
						key := fmt.Sprintf("%s %d", classStalePending, w.Serial)
						if !slices.ContainsFunc(v.findings, func(f finding) bool { return f.Key == key }) {
							v.findings = append(v.findings, finding{Class: classStalePending, Severity: sevLow, Key: key, Scope: scopeEntries,
								Detail: fmt.Sprintf("serial %d has been in the log for over %d days, and its row is still pending: %s", w.Serial, int(stalePending.Hours())/24, about)})
						}
					}
					continue
				}
				notice = fmt.Sprintf("serial %d, another signature", w.Serial)
			case explained[it.ID]:
				add(classElsewhere, sevAlarm, "key "+u.Key+" signed something other than a manifest"+unread, true)
				notice, open = "not a manifest", true
			case replay:
				batched = classReplayed + ": the signature is " + where
			case isCopy:
				batched = classReplayed + ": the signature is that of an entry the owner acknowledged"
			case it.Kind == "hashedrekord":
				batched = classForgeable + ": anyone can make such an entry without the key"
			case it.Kind == "intoto" && u.Sig == "" && envelopes[it.Envelope] != 0:
				batched = fmt.Sprintf("%s: it is the envelope of serial %d", classReplayed, envelopes[it.Envelope])
			case it.Kind == "intoto" && u.Sig == "" && (w != nil && w.approved() && u.Key == w.KeyID || copies[u.Key+" "+it.Payload]):
				// Anyone can submit our envelope so, in another layout; nobody
				// can see here whether the signature in it is ours or a new one.
				what := "an acknowledged entry"
				if w != nil {
					what, open = fmt.Sprintf("the approved manifest of serial %d", w.Serial), open || w.State == "pending"
				}
				notice = "an envelope of " + what + "; this kind of entry does not show its signature, so a second one can't be told from a copy of ours"
			default:
				add(classElsewhere, sevAlarm, "key "+u.Key+" signed something other than a manifest"+unread, true)
				notice, open = "not a manifest", true
			}
		}
		if len(it.Uses) == 0 {
			what := "nothing shows that it signed it"
			if it.OpenPGP {
				what = "it is an OpenPGP entry; the monitor doesn't judge who signed it"
			}
			if it.Torn {
				what += ". Not all of the OpenPGP data could be decoded; what could was searched for our keys"
			}
			batched = classMention + ": key " + strings.Join(it.Mentions, ", ") + " is in it, and " + what
		}
		if gone != "" {
			// It is what it is, unless the key is pinned again: then every
			// entry is read anew.
			open = slices.ContainsFunc(it.Uses, func(u use) bool { return !in(retired, u.Key) }) && open || v.main[it.ID]
			if v.keep[it.ID] = v.keep[it.ID] && open; notice != "" {
				notice = "key " + gone + ", whose removal you accepted, was used: " + notice
			}
		}
		switch {
		case notice != "":
			v.findings = append(v.findings, finding{Class: classEntry, Severity: sevNotice, Key: classEntry + " " + it.ID, ID: it.ID, Detail: notice + ": " + about})
		case batched != "":
			class, _, _ := strings.Cut(batched, ":")
			v.findings = append(v.findings, finding{Class: class, Severity: sevReport, Key: classEntry + " " + it.ID, ID: it.ID, Detail: batched + ": " + about})
		}
		v.settled[it.ID] = !open && !explained[it.ID] && !it.Again
	}
	for _, w := range rec.Rows {
		if w.unpublished() && w.State == "logged" && now.Sub(w.IntegratedTime) > unpublishedAfter {
			v.findings = append(v.findings, finding{Class: classUnpublished, Severity: sevAlarm, Key: fmt.Sprintf("%s %d", classUnpublished, w.Serial), Scope: scopeRecord,
				Detail: fmt.Sprintf("serial %d was logged at %s, and is neither published nor marked unserved", w.Serial, w.IntegratedTime.UTC().Format(time.RFC3339))})
		}
	}
	return v
}

// burned: the reason of an acknowledged commit names this entry.
func (c *channelRecord) burned(it *item) bool {
	i, ok := c.Burned[it.ID]
	return ok && i == it.LogIndex
}

// unpublished: the row's end is still to come, so it is searched for in every run.
func (w *row) unpublished() bool {
	return w.State == "pending" || w.State == "logged" && len(w.Sig) == 0 && !w.Unserved
}
