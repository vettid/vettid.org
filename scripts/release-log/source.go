package main

import (
	"fmt"
	"sort"
	"strings"
)

// reasons is the check's own reason for each failure (the vectors'
// `reason`), in the order of the check's steps (VAULT-MESSAGING §11.10.1
// "The check"), with the member-facing message it maps to. The spec names
// the steps and the two messages but no reason strings: these are the
// vectors' names for them, which each app's test asserts.
var reasons = []struct{ code, step, msg, used string }{
	{"serial_below_cutover", "1. a serial below C", msgFailed, "live (part 2)"},
	{"tlog_missing", "2. no `tlog`", msgFailed, "live (part 2)"},
	{"tlog_too_large", "2. decoded `tlog` over 16,384 bytes", msgFailed, "live (part 2)"},
	{"bundle_malformed", "2. not base64, not a strict v0.3 bundle, not exactly one entry, or a certificate", msgFailed, "live (part 2)"},
	{"payload_not_empty", "2. the envelope's payload is neither empty nor absent", msgFailed, "live (part 2)"},
	{"envelope_payload_type", "3. another `payloadType`", msgFailed, "mutation-only"},
	{"envelope_signature_count", "3. not exactly one envelope signature", msgFailed, "live (part 2)"},
	{"envelope_signature_encoding", "3. the envelope signature is not strict DER, or has a high s", msgFailed, "live (part 2)"},
	{"envelope_signature_invalid", "3. the envelope signature does not verify over PAE under the key `key_id` selects", msgFailed, "live (part 2)"},
	{"entry_kind", "4. an entry of a kind other than `dsse` (`hashedrekord`, say)", msgFailed, "live (part 2)"},
	{"entry_api_version", "4. a `dsse` entry of an `apiVersion` other than 0.0.1", msgUpdateApp, "mutation-only"},
	{"body_payload_hash", "4. the body's `payloadHash` is not SHA-256 of the manifest bytes", msgFailed, "live (part 2)"},
	{"body_signature", "4. not exactly one body signature, or it is not canonical standard base64, or its decoded bytes are not the envelope signature's", msgFailed, "mutation-only; live (part 2)"},
	{"body_verifier", "4. the verifier is not a `PUBLIC KEY` block whose SPKI is the selected manifest key (another key, a certificate)", msgFailed, "live (part 2)"},
	{"log_unknown", "5. a `logId` the root does not list", msgUpdateApp, "live (part 2)"},
	{"log_not_accepted", "5. a `logId` the root lists for a `baseUrl` other than the channel's, or whose `keyDetails` is not ECDSA P-256 (no vector: the synthetic root lists none)", msgUpdateApp, "mutation-only"},
	{"inclusion_proof", "5. the proof does not verify from the leaf, at its index, to its own root hash at its own tree size", msgFailed, "live (part 2)"},
	{"proof_checkpoint_mismatch", "5. the proof's tree size or root hash is not the checkpoint's", msgFailed, "mutation-only"},
	{"checkpoint_malformed", "5. the checkpoint is not a signed note of origin, decimal size and 32-byte root hash, with signature lines after a blank line", msgFailed, "mutation-only (`proof_checkpoint_mismatch` also accepted)"},
	{"checkpoint_no_signature", "5. no signature line has the log's bare host as its name and the log key's key ID, or that line's signature does not verify; a note key ID the root does not list, under a `logId` it lists, is this (owner, 2026-12-07, GC #23671 a; VAULT-MESSAGING 0.100.1)", msgFailed, "mutation-only; live (part 2)"},
	{"checkpoint_duplicate_signature", "5. two signature lines match the log's name and key ID", msgFailed, "mutation-only"},
	{"checkpoint_origin", "5. the origin is not exactly `<host> - <decimal tree ID>` for the log's host", msgFailed, "mutation-only"},
	{"set_invalid", "5. the SET does not verify over the canonical JSON of the bundle's body, integratedTime, logID and logIndex", msgFailed, "mutation-only; live (part 2)"},
	{"log_key_not_valid", "5. the log key is not valid, per the root, at `integratedTime`", msgFailed, "mutation-only"},
}

// live lists the live vectors still to come (VAULT-MESSAGING 0.99.0
// changelog entry; ANDROID-PLAN "Tests").
var live = []string{
	"the positive staging served document, with its v1 `tlog`, verified under `vault/release-log/staging/trusted_root.json` (and the same bundle with its RFC 3161 timestamp broken: still passes);",
	"`tlog` missing, too large or malformed;",
	"an envelope whose payload is not empty as served;",
	"two envelope signatures; an envelope signature that does not verify over PAE;",
	"a high-s envelope signature or `sig`; the envelope signature as (r, n − s);",
	"a body whose `payloadHash` is of other bytes, or whose signature is not the envelope's;",
	"a body naming another key; the right key inside a certificate (a deliberate staging entry the monitor reports as `replayed` or `forgeable`);",
	"a `hashedrekord` entry (a deliberate staging entry, likewise);",
	"a broken inclusion proof;",
	"a wrong note key ID (`checkpoint_no_signature`, \"could not be checked\", by the same rule as `checkpoint-unpinned-key`: owner, 2026-12-07, GC #23671 a);",
	"a bad signed entry timestamp;",
	"a log the root does not list;",
	"a serial below the cutover (a staging document from before it).",
}

func sourceMD(k keySet, files map[string][]byte) string {
	var b strings.Builder
	w := func(format string, a ...any) { fmt.Fprintf(&b, format, a...) }
	w("# testdata/release-log: the release log check's vectors\n\n")
	w("Generated by `scripts/release-log` (`npm run release-log:vectors`). **Do not edit**: change the generator and run it again. CI (`npm run check:release-log`) fails if a file here is not what the generator makes, byte for byte.\n\n")
	w("The one source of the test vectors for the apps' release log check (VAULT-MESSAGING §11.10.1 \"The release log check\" and its 0.99.0 changelog entry; VAULT-RELEASES §7.1; ANDROID-PLAN and IOS-PLAN \"Tests\"). Each app copies this directory with its own `SOURCE.md` naming the source commit and each file's `sha256sum`, and its test reproduces every result. A vector that stops matching is a stop-and-report item: none is edited or skipped.\n\n")
	w("Every vector here is **mutation-only**: validly signed under the synthetic test log key and test manifest key, verified under the synthetic TrustedRoot of `synthetic/`. The **live** vectors are not here yet (below).\n\n")

	w("## TEST-ONLY keys\n\n")
	w("**The private keys in `synthetic/keys/` are TEST-ONLY.** They are committed so the vectors can be regenerated; they protect nothing, and were made for this directory alone (`go run . -init-keys`, Go's `crypto/ecdsa` with the system's random source). They are never a Sigstore or VettID key. The synthetic keys and root exist in test sources only:\n\n")
	w("- `check:manifest` refuses any file under `vault/release-log/` and any `manifestKeys` key in `lib/config.ts` that is, or contains, the synthetic TrustedRoot (its bytes, or the same JSON reformatted or escaped) or any public key here (VAULT-RELEASES §7.1). A key is found as its SubjectPublicKeyInfo DER, its raw 65-byte EC point or its x coordinate, each as bytes or in padded or unpadded base64, base64url or hex, in the file's text and in every JSON string literal after unescaping (repeated members' values included), inside any base64, hex or PEM those hold, in each string's alphabet-filtered variants (three base64: base64, base64url, both; three hex: as is, every `0x` removed, token-start `0x` removed; as text, and decoded at every starting offset), as padded base64 chunks split at `=` (every piece at every offset; a string with more than 64 runs of `=` is refused), and as a JWK `x`; every `manifestKeys` value is scanned the same way. VAULT-RELEASES §7.1 (erratum 0.1.38) states the scan in full, with its limits (the positive pins are the control). Every entry under `vault/release-log/` must be a regular file or a folder (no symlinks), and every file there but `vault/release-log/SOURCE.md` must be JSON with no backslash and no member name repeated in one object;\n")
	w("- each app's CI fails a shipped build (release or staging) that contains any of them, scanning for each public key as raw bytes, SPKI DER, base64 and hex, and for the root's bytes. That scan is a backstop: the real control is the positive pins (the bundled root is a file of `vault/release-log/<channel>/`, the manifest keys are `manifestKeys`).\n\n")
	w("| Key (ECDSA P-256) | Role | ID |\n|---|---|---|\n")
	w("| `synthetic/keys/test-log.key.pem` | the test log key: the log at `https://%s` | logId %s |\n", testHost, b64(logIDOf(k.log)))
	w("| `synthetic/keys/test-manifest.key.pem` | the test manifest key: signs `sig` and the envelope | key_id `%s` |\n", manifestKeyID(k.manifest))
	w("| `synthetic/keys/other-host-log.key.pem` | the key of a second log the synthetic root lists, at `https://%s` (not the channel's host) | logId %s |\n", otherHost, b64(logIDOf(k.otherLog)))
	w("| `synthetic/keys/unpinned-log.key.pem` | a key no root lists: signs one checkpoint | note key ID `%x` |\n", logIDOf(k.unpinned)[:4])
	w("| `synthetic/keys/expired-log.key.pem` | the key of a third log the synthetic root lists at `https://%s`, valid only until %s (before every entry's integratedTime) | logId %s |\n\n", testHost, expiredLogEnd, b64(logIDOf(k.expiredLog)))
	w("Each `*.pub.pem` is the matching public key (SPKI), generated from the private key.\n\n")

	w("## The synthetic setting\n\n")
	w("An app's test loads `synthetic/config.json` in place of its pinned values, through a path in its test sources only:\n\n")
	w("- `trusted_root`: `synthetic/trusted_root.json`, a TrustedRoot listing the test log at `https://%s`, a second log at `https://%s` and an expired log at `https://%s` (valid until %s), all ECDSA P-256, valid from %s;\n", testHost, otherHost, testHost, expiredLogEnd, keysValidFrom)
	w("- `log_base_url`: `https://%s`, used in place of the channel's host (`https://rekor.sigstage.dev`, `https://rekor.sigstore.dev`) by the \"which logs\" rule;\n", testHost)
	w("- `from_serial`: %d, the cutover serial `C` (every vector's manifest has serial %d);\n", fromSerial, manifestSerial)
	w("- `manifest_keys`: the test manifest key (SPKI, base64) with its `key_id`.\n\n")
	w("Every entry is a Rekor v1 `dsse` 0.0.1 entry at global index %d, index %d of a tree of size %d (tree ID %d), integrated at %d (2025-12-01T00:00:00Z). The bundles carry no RFC 3161 timestamp (the apps neither require nor read it). The served documents are `{manifest, sig, key_id, tlog}`, with the envelope's payload empty in the bundle. Every ECDSA signature is deterministic (RFC 6979, Go's `crypto/ecdsa`) and low s, except the checkpoint and SET signatures of `log-signatures-high-s`, which are high s on purpose.\n\n", globalOffset+leafIndex, leafIndex, treeSize, treeID, integratedTime)

	w("## Expected results\n\n")
	w("`mutation/expected.json` gives, per vector, `result` (`pass` or `fail`), and for a failure the check's own `reason`, the member-facing `message` (`%s`, \"%s\"; or `%s`, \"%s\") and the attestation screen line it fails (2, \"Logged publicly\"). A test asserts the reason, not only the message, so no vector passes by failing an earlier check.\n\n", msgUpdateApp, messageText[msgUpdateApp], msgFailed, messageText[msgFailed])
	w("`message_text` is VAULT-MESSAGING §11.10.1's wording for the message. The string an app displays is its plan's approved text for the key (ANDROID-PLAN's string table at `release_log_update_app` and `release_log_failed`; IOS-PLAN likewise), which adds a sentence; a test asserts the key.\n\n")
	w("`acceptable_reasons` lists the reasons an app may give for a vector: `reason` first, then any other the spec does not rule out, where it does not order the rules. `entry-other-host` also accepts `log_unknown`; `checkpoint-size-not-decimal` also accepts `proof_checkpoint_mismatch` (an app that compares the size line before parsing it); `checkpoint-origin-tree-id-not-decimal` and `checkpoint-origin-no-tree-id` also accept `checkpoint_malformed` (an app that parses the origin's tree ID with the note). `log_unknown` and `log_not_accepted` differ only for diagnostics: both show \"Update the app\".\n\n")
	w("**Single fault.** Each failing vector breaks exactly one rule. CI checks this with a reference check that collects every rule a document breaks (`scripts/release-log/vectors_test.go`, `refCheckAll`): the set must be exactly `{reason}`, and empty for a passing vector.\n\n")
	w("The spec names the check's steps and the two messages, not reason strings. The reasons are these vectors' names for the steps, in the check's order; an app maps its own failure to one of them. Those marked \"live (part 2)\" or \"not yet\" have no vector yet.\n\n")
	w("| Reason | Step: the failure | Message | Vectors |\n|---|---|---|---|\n")
	for _, r := range reasons {
		w("| `%s` | %s | `%s` | %s |\n", r.code, r.step, r.msg, r.used)
	}
	w("\n")

	w("## Files\n\n")
	w("| File | Kind | What it tests | Expected | sha256 |\n|---|---|---|---|---|\n")
	desc := map[string][2]string{
		"synthetic/trusted_root.json": {"the synthetic TrustedRoot (TEST-ONLY)", "-"},
		"synthetic/config.json":       {"the synthetic pinned values an app's test loads (TEST-ONLY)", "-"},
		"mutation/expected.json":      {"every vector's expected result", "-"},
	}
	for _, n := range keyNames {
		desc["synthetic/keys/"+n+".key.pem"] = [2]string{"TEST-ONLY private key, PKCS#8", "-"}
		desc["synthetic/keys/"+n+".pub.pem"] = [2]string{"its public key, SPKI", "-"}
	}
	for _, v := range vectors {
		exp := "pass"
		if v.Reason != "" {
			exp = fmt.Sprintf("fail: `%s`, `%s`", v.Reason, v.Message)
		}
		desc["mutation/"+v.Name+".json"] = [2]string{v.Tests, exp}
	}
	paths := make([]string, 0, len(files))
	for p := range files {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	for _, p := range paths {
		d, ok := desc[p]
		if !ok {
			panic("no description for " + p)
		}
		w("| `%s` | mutation-only | %s | %s | `%s` |\n", p, strings.ReplaceAll(d[0], "|", "\\|"), d[1], shaHex(files[p]))
	}
	w("\n")

	w("## Open\n\n")
	w("- Whether a size line with a leading zero (`08`) must be refused is a spec question. The reference check refuses it as `checkpoint_malformed`; no vector has one.\n\n")
	w("## Live vectors: not yet\n\n")
	w("These come in part 2. They are made by the sign step against Sigstore's staging instance (`rekor.sigstage.dev`) and verified under its real TrustedRoot (`vault/release-log/staging/trusted_root.json`), so they need the sign step (W12) and the owner's go before anything is submitted to the staging log:\n\n")
	for _, l := range live {
		w("- %s\n", l)
	}
	w("\nThe edited live vectors change a live bundle where the edit is the first thing the check refuses. There are no Rekor v2 vectors: the apps accept Rekor v1 only (owner, 2026-12-04, GC #23178).\n\n")

	w("## Regenerating\n\n")
	w("```sh\ncd scripts/release-log\ngo run .            # rewrites every generated file here\ngo run . -check     # CI: parses every file and compares the generator's output byte for byte\ngo test -p 1 ./...  # a reference check (each vector's reason) and sigstore-go on the passing vectors\n```\n\n")
	w("`go run . -init-keys` makes any missing private key (never run it for a key that exists: every vector would change).\n")
	return b.String()
}
