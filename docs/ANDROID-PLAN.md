---
title: ANDROID-PLAN
status: draft
version: 0.1.157
date: 2026-12-24
changelog:
  - 0.1.157: erratum, 2026-12-24 (owner-approved card GC #33572; texts GC #33605; VAULT-MESSAGING 0.100.30 §10.4; IOS-PLAN 0.1.99). On a connection that is `stale` or has `relay_held`, the member's messages with no `delivered` receipt show **Not confirmed** (NEW text), never as sent, and the chat shows one line: the NEW one for `stale`, the approved one of 2026-11-12 for `relay_held`, which was shown per message until now. A message already told as not delivered no longer "keeps that state": no app could follow that. §4 "Relay-key rotation texts" and the new "Messages on a connection out of reach".
  - 0.1.156: erratum, 2026-12-21 (owner-approved plan GC #31948, task GC #31951; docs/FDROID-REPO.md 0.1.0). VettID's own F-Droid repository (`https://fdroid.vettid.org/repo`) now runs **beside** F-Droid proper, carrying the same VettID-signed APK, and is no longer only its fallback (§7 "Signing and the two distributions"). An F-Droid client cannot tell the app which repository installed it (the installer is `org.fdroid.fdroid` or `org.fdroid.basic` either way), so §4's **Get the update** address for a production build installed by an F-Droid client changes from `https://f-droid.org/packages/com.vettid.app/` to `https://vettid.org/fdroid/`, a page on vettid.org that lists both sources and works before F-Droid proper lists the app. The availability rule says what "serves" means for that page: VettID's own repository lists the build, and the page carries the add link with its fingerprint, the step that makes VettID's repository the app's preferred one and the direct APK at `https://vettid.org/download/` (an F-Droid client updates an app only from its preferred repository, by default F-Droid proper once it lists the app; FDROID-REPO §6); F-Droid proper's queue is no condition. Nothing is stranded: production is not yet pinned or released. The app's address, its test and the vettid-android README change with it (an app card). No new text.
  - 0.1.155: erratum, 2026-12-18 (owner decisions a, Ground Control #30042 and #30147; the owner decisions of 2026-11-02 as vettid/vettid-android#258 built; C3, vettid/vettid-android#519). D6: Answer and Decline on the incoming-call notification act without the app lock; every other way into the app goes through it, and no screen of the app shows over the keyguard (built in #519). §4 Notification modes 8: the cover rule as #258 built it and the app's CLAUDE.md records it (no names, re-posted when the cover comes up, item notifications not restored when it goes; the ongoing call notice keeps the caller's name); the ringing notification follows it (to be built in #519; CALLS-PLAN 0.1.20). Sounds: when Android cannot ring the call, the app plays the ringtone itself only while it is in front (to be built in #519). IOS-PLAN is unchanged: CallKit rings and shows the call itself.
  - 0.1.154: erratum, 2026-12-11 (owner-approved card GC #25793; owner decision b, GC #19650, 2026-11-27). §7 "Signing and the two distributions" records that VettID is never distributed through Google Play: F-Droid proper first, VettID's own F-Droid repository only as its fallback, and direct installs from `https://vettid.org/download/` (0.1.153). Production's F-Droid and direct APKs are `fossRelease`; the staging app is `fullStaging`. Whether a direct `full` production APK (Google push) is also published stays open under card GC #19654. What the section says about Play is kept as the record of the decision and applies to no published build; the "Installed from" row's Play explanation is named as now false, owed a rewording and an app change, and not shown in new builds until reworded (the row and its signing certificate digest show without it); the transfer confirmation's Play halves are unreachable while `google_play` is never pinned. No new text here.
  - 0.1.153: erratum, 2026-12-10, **for the owner's approval of the text** (owner-approved card GC #25724; the blind pair on vettid/vettid-android#500). Two gaps in §4. (1) **The update link.** `release_log_update_app` asked for "a link to where this build was installed from" with no label and no addresses. It now has a button, **Get the update** (`release_log_update_app_link`), opening an update source for the build, an address built in: every staging build opens VettID's staging download page; a production build installed by an F-Droid client opens VettID's F-Droid page; any other production build opens VettID's download page on vettid.org. Its addresses are checked when a channel is pinned, and before a change leaves installed builds unable to check the release list, every address they open already serves a newer build that can. When an address cannot be opened, a notice says so (`release_log_update_app_open_failed`). There is no Play branch (owner, 2026-11-27, GC #19650 b). (2) **A refusal while a line reads "Not checked".** A refusal after line 10 was described only with every line "Passed", and neither approved body is true when a line was not checked (line 2 in a build whose channel is not pinned): it now has a body of its own, "The checks that ran passed, but this phone refused the release: <reason>" (`settings_attestation_refused_unchecked_body`), with the same four reasons; the test clauses cover pinned and unpinned builds and each address. IOS-PLAN 0.1.97 takes both. Three new texts.
  - 0.1.152: erratum, 2026-12-10 (the lead's rulings, Ground Control #25605 and its revision after the blind pair on vettid/vettid.org#740, card GC #8503). §4's release log check, "No production build ships without the check": "the release build task" is the Gradle task `:app:checkReleaseLogPinned`, and it fails secure: every production release build depends on it, so a build of an unpinned production fails on any machine and in F-Droid's rebuild, through each variant's `pre<Variant>Build`, and only a non-publishing CI job may skip it, explicitly on its own command line (`-PvettidAllowUnpinnedProduction=true`, never inherited from a properties file or the environment), to test unsigned APKs until the production values land. A new bullet, "CI and the gate": while production is unpinned, CI requires the task's own failure; the pull request that lands the values makes CI require success and removes the exception. IOS-PLAN is unchanged.
  - 0.1.151: 2026-12-03, **for the owner's approval** (owner decisions a, GC #8494, #8536, #8537, #8538, #8559 and #8560, and the owner's decisions of 2026-12-04, GC #23178; VAULT-MESSAGING 0.99.0 §11.10.1 "The release log check", VAULT-RELEASES 0.1.37 §7.1; IOS-PLAN 0.1.93). The app trusts a release manifest only with a valid entry in the release transparency log: a DSSE envelope over the manifest and its Rekor v1 `dsse` entry, checked offline against a trusted root built into the app, from the channel's cutover serial (production 1, from the first build). The RFC 3161 timestamp is not checked. The attestation screen gains check line 2, "Logged publicly" (the lines after it move down by one; a refusal now comes after line 10). New §4 "The release log check" covers the pinned values and their CI checks, the messages and the tests. No production build ships without it. The attestation screen and "What the phone keeps" show and hold the log, its index and the integrated time. The blind pair's round 1 fixes (vettid/vettid.org#706): the test vectors are marked live or mutation-only, the latter under the synthetic test log key, test manifest key and TrustedRoot of `testdata/release-log/`; tests assert the check's own reason; the v2 `validFor.end` vector only with a v2 profile; the deliberate staging entries the monitor reports are named as expected. The blind pair's round 2 fixes: the synthetic test path is in the test source set only, and CI fails a release or staging APK that contains the synthetic root or keys. The blind pair's round 3 fixes: the CI scan's encodings (raw, SPKI DER, base64, hex), with the positive pins as the real control. Owner decisions #23178 folded in (owner, 2026-12-04): Rekor v1 only (revising #8538 a), so no v2 profile, no Ed25519 checkpoint and no v2 vectors; adding a v2 profile later is an app update plus a spec change. (Note: the v2 vectors, the `validFor.end` one included, were dropped with v2 by owner decision #23178. Final pair: a `hashedrekord` entry maps to "could not be checked", and only a `dsse` entry of another `apiVersion` to "Update the app".)
  - 0.1.150: erratum, 2026-12-01, for the owner's approval (owner-approved card GC #21564; owner decisions b, Ground Control #21519, and 1a 2a, #21550; the lead's ruling #21553; IOS-PLAN 0.1.92). §4 "The approvals indicator", 9, *The 1 s guard*: a request screen also takes no decision for 1 s when a notification tap had to wait for a screen to go away (the app lock, the daily owner check, the vault's unlock screen, a cold start, the release gate), and when it is already open as the app lock, the daily check or the vault's unlock lifts; everything else stays live. §4 "Access requests" and decision 6: the iPhone's length rule (the preselected length never exceeds the requested one, except a request under a minute, offered as 1 minute; any row may still be chosen; Allow sends the rounded-down length) is noted as a difference until Android matches it (card #21566). No new text.
  - 0.1.149: erratum, 2026-12-01, for the owner's approval (owner-approved card GC #21443; VAULT-MESSAGING 0.98.1; IOS-PLAN 0.1.91). §4 "Video in calls (C4)": **Voice only** takes effect at once and stays pending until an update carries it, and the call is not ended (the lead's ruling #21315); "Couldn't change the call. It's still going." is shown only for a change the member asked for, once per failed change (#21380 item 8); the app feeds black frames into the enabled track when the camera is off (#21242); the camera stops when the app goes to the background, not when a system dialog covers it (#21334); while video is on the call screen holds `SecureWindow()` (owner decision a, #21358); the SDP rules of VAULT-MESSAGING 0.98.1 "Sections" (codec preferences, so no `flexfec`; the reused video section; `port 0`; no direction attribute). No new text. #21355's camera text does not apply to Android (the lead's ruling #21467): Android has no app-wide camera usage text, since the system dialog carries none, and the per-use rationale "To show your face in a call…" stays.
  - 0.1.148: 2026-11-30, for the owner's approval (owner-approved card GC #21125; the owner's decisions of Ground Control #21162: video frames under video keys of their own, no one-way video in C4, no camera-off signal, CallKit's "video" accepted; VAULT-MESSAGING 0.98.0 §10.10 "Changing a call"; CALLS-PLAN 0.1.14; IOS-PLAN 0.1.90). Video frames are encrypted under the video direction keys of VAULT-MESSAGING "Video frames", not audio's; the app derives them against the vectors of §16. §4 "Video in calls (C4)": the app side of C4 and V7, written out. A video call starts with video, and the callee answers with or without video. Video is turned on or off in a call by `call.update`, and the other member is asked before video is turned on. The camera is switched between front and back. The camera permission is asked only when video is first used, never at install, and a refusal leaves a voice call. On a Wi-Fi to mobile data change, or back, the app sends an ICE-restart `call.update` with no action by the member. The in-call screen: the remote video, a small self-view and the buttons. NEW texts, for the owner's approval, are listed in the section; each choice the spec did not force is marked "(chosen; not in the spec)". Not built; the vault, the apps and the exit test are carded.
  - 0.1.147: erratum, 2026-11-30 (the lead's ruling, Ground Control #20823 item 2, with #20833 item 1; IOS-PLAN 0.1.89). §4 "Pair an agent (AA2)": **New code** and **Try again** keep the form shown. On the code screen New code makes a new code, and on the link screen a new link; Try again retries the form that failed. A vault that answers with a `link` still lands on the link screen at once. The form goes back to a code only when the member leaves Pair an agent or Pair a desktop and opens it again. The form becomes the link only once the link pairing has been asked for. §4 "The approvals indicator", 9, *Navigation*: the 1 s decision guard, as built in vettid/vettid-android #466 and #469 (owner decision a, Ground Control #20668 and #20672; narrowed by owner decision a, #20745), only for a request a held tap swaps in. No new text.
  - 0.1.146: 2026-11-26 (owner decision a, Ground Control #19250; IOS-PLAN 0.1.88; VAULT-MESSAGING §10.8). §4 "Requests held for approval", the desktop block row: the desktop's note sits under the label "Note from <name>:" (NEW text, owner-approved), as §10.8 asks for received text that could be taken for the app's; no label without a note. Both desktop rows: when another connection has the same First Last, "(connected <date>)" follows the name (NEW text, owner-approved), the connection's `created_at`. Aliases stay unshown (0.1.13), so the alias half of #19250 a does not apply. Names are compared as shown (First, one space, Last), after cleaning, NFC and case folding, across people and services; two namesakes connected the same day, or an unreadable `created_at`, give the deny-only row. Every connection has a name; one without it (a broken record, or before its first `profile.update`) gives the deny-only rows. Tests added. Not built; cards GC #19096 and #19097, before release 35.
  - 0.1.145: 2026-11-26 (VAULT-MESSAGING 0.96.0 §6.8; owner decisions a on Ground Control #18926 and #19089; card GC #19094; IOS-PLAN 0.1.87). §4 "Requests held for approval": two new rows, for a desktop's held `block.add{connection_id}` (a step-up type since VAULT-MESSAGING 0.96.0) and `connection.remove{connection_id}`, naming a connection in `connection.list`. The connection is shown as its First Last, `<name>` is the desktop's name from the request, and a block shows the desktop's `note` when there is one. Approve sends `approval.decide{approve: true}` and Deny `approve: false`; the answers are those of "Answers to `approval.decide`". A `connection_id` the app cannot resolve, or a malformed request, keeps the deny-only row; the rows fail closed (a paragraph after the table), the note is shown as cleaned plain text apart from the body, a service connection shows its service name, and "Answers to `approval.decide`" says a held request's own `not_found`, `exists`, `limit` or `bad_request` is not the error `not_found`. Decision 9 now names the two exceptions. Tests added. The texts were approved by the owner (#19089): "<name> wants to block <First Last>", "Blocking ends your connection with <First Last>. They can't connect with you again until you unblock them.", "<name> wants to remove <First Last>" and "Removing ends your connection with <First Last>." Release: the vault's hold on a desktop's block (card GC #19095) ships in the same staging release as these rows (cards GC #19096, #19097). Not built.
  - 0.1.144: erratum, 2026-11-25 (the blind pair on vettid/vettid-android#446, card GC #17839). §4 "A different code while the transfer waits": 0.1.142 said Android's scan replaces and drops the waiting transfer between minute 10 and 11; it does not. `transferPinned` (settlement active, or `deadlineDue`, which covers every waiting transfer whose comparison code is known) already refuses a new code there, since #187. The rule is unchanged. The 0.1.142 changelog line's "this closes Android's gap" is withdrawn. VAULT-MESSAGING 0.94.1 §6.7.2 "Making a code pairing" step 6: an app that gets a cached `form: "code"` answer without `code` asks again once, only if it holds no coded answer for that request; it ignores a later code-less duplicate, rejects each code-less pairing before falling back to the link, sends a `limit` from the re-ask to the link screen, and retransmits a code create only after 15 s (AA2, a new bullet). IOS-PLAN 0.1.86 follows. No new text.
  - 0.1.143: 2026-11-24 (VAULT-MESSAGING 0.94.0 §6.7.2; owner-approved card GC #17710; IOS-PLAN 0.1.85). §4 "Devices & agents", "Pair an agent (AA2)", step 1: the screen shows an 8-character pairing code (`XXXX-XXXX`, from `device.pair.create{role, form: "code"}`) instead of the QR and the long code, with Copy and Share as before (decision 1). **Show a link instead** cancels the code and makes a link pairing, showing today's QR and long code. A vault that answers with a `link` (a vault before 0.94.0, or `claim_unavailable`) gets the link screen at once. When the answer's `r` is not the app's built-in relay, the relay (host, and port when `r` has one) is shown under the code, exactly as the device takes it. The same for Pair a desktop. The phone derives nothing (the vault makes the code). Steps 2–4, the SAS comparison included, are unchanged. NEW texts: the code screen's body (agent and desktop), "Show a link instead", and the relay line. Not built; card to follow. The NEW texts were approved by the owner (Ground Control #17983).
  - 0.1.142: 2026-11-24 (owner decision a, Ground Control #17899; IOS-PLAN 0.1.84). §4 "Transfer (new phone)", a new paragraph "A different code while the transfer waits" after "Back while the transfer waits". The same code is recognized first. Before minute 10, a different valid code first opens the existing "Cancel the move?": Keep waiting keeps the transfer; Cancel the move abandons it, and the new code starts only after the abandon is saved. An abandon refused at minute 10 returns to waiting, with the new code not used. From minute 10 to the window's end a different code is refused with nothing dropped; this closes Android's gap where a scan between minute 10 and 11 replaced the waiting transfer, against "no abandon from minute 10". No new text. Built by cards GC #17839 and GC #17840.
  - 0.1.141: 2026-11-24 (owner decision b, Ground Control #17837; card GC #17838; IOS-PLAN 0.1.82). §4 "Transfer (new phone)", a new paragraph "Back while the transfer waits": while a transfer to this phone is live (code shown, or found waiting after a restart, until it ends in any way), Back never leaves the move screen for "Your account already has a vault" or welcome. Before minute 10 it opens the existing cancel confirmation; from minute 10 to the window's end it does nothing; after the end it follows the phase read again. Today Android's waiting step already keeps Back (the confirmation, or nothing during the window). The gap is `leaveMove`, which sends any setup stage to "Your account already has a vault" whenever Back reaches it: from the transfer screen's first step after a restart, before or without the transfer read back, from the first step after a cancel the vault refused at minute 10, and possibly from an ended screen until the phase is read again. No new text. Built by card GC #17839. Follows 0.1.140 (vettid/vettid.org#661).
  - 0.1.140: erratum, 2026-11-24 (owner decision a, Ground Control #17804; card GC #17705). §4 "The approvals indicator", 1: "the member's own outgoing requests" are not counted only while they wait for the handshake or for the other side; one whose safety code waits for the member's Approve or Decline is counted, as an incoming request is (the drawer badge already counted it). 3 (an erratum of the app's, not part of decision a): the one-second tick also runs for the icon while it is shown, an entry is time-critical and touch exploration is on, so that the icon's description (11, unchanged) can name the time left; without it the icon would need either a tick or a description with no time. 12: the tests gain both outgoing cases and the icon's tick with touch exploration on and off. IOS-PLAN 0.1.81 corrects §4.12's summary to match. No text changes.
  - 0.1.139: 2026-11-24 (owner decision a, GC #17671; card GC #17673). §4 "Devices & agents", AA8 "Fail closed": an agent's request that does not name its device and itself (a non-blank `device_id`, and a `name` the screen can show: not only spaces or invisible characters once cleaned) or has no `exp` that reads as a time is Deny only, for `item.use`, `item.get` and `catalog` as well as `item.run` and `item.proxy`. Only refuses more; no new text (AA5's deny-only line). Built on iOS (vettid/vettid-ios, card GC #17503) and Android (card GC #17673).
  - 0.1.138: 2026-11-22 (VAULT-MESSAGING 0.93.2, IOS-PLAN 0.1.80; owner-approved card GC #16477). Every change only clarifies or refuses more. §4 "Devices & agents", AA7: a `leash.item.set` `bad_request` shows the vault's `error.message` (VAULT-MESSAGING 0.93.2 §10.11 "Why a setting is refused": `<member>: <rule>`, never a value) and, when it is absent, empty, longer than 200 bytes or not printable ASCII (0x20–0x7E), with no check of its form, the NEW fallback "These settings could not be saved: your vault refused one of them. Check the programs, the variables, the folders, the hosts, the header name and the prefix." (from the review of vettid/vettid-android#430, where the vault answered with an empty message); the app never parses the message. AA9: the vault's rules the app checks before saving a folder add an element made only of dots and spaces, and the defined key of VAULT-MESSAGING 0.93.2 for a duplicate or nested folder (composed and decomposed forms are one, and the dotless `ı` is `I`), with a NEW text for the first; the approval's input and output names (`body.inputs`, `output.names`) are judged by §10.11's reserved-name list, and an approval that breaks it (which the vault refuses before holding) is Deny only. AA8's fingerprints show the first 16 digits, and all 64 on a tap, which VAULT-MESSAGING 0.93.2 now allows ("at least the first 16"). **Fix round after the blind reviews** (vettid/vettid.org#653): the strictly-under check of inputs is dropped from the approval (its `folders` carries only `cwd` and `output`, so the app cannot judge it; the vault refuses such a run before holding it and judges it again at approval); the fallback has one trigger (absent, empty, over 200 bytes, or not printable ASCII) and names the header name and the prefix (changed NEW); a `.` or `..` element gets the `..` text; reserved names are matched upper-cased by `strings.ToUpper`'s mapping, locale-independent. Not built; the app's part rides on cards #16366 and #15812, the vault's on the card to follow.
  - 0.1.137: 2026-11-22 (AGENT-PLAN AA7 and AA8; VAULT-MESSAGING §6.8 and §10.11 "Ways to use a secret", 0.42.0 to 0.93.0; IOS-PLAN 0.1.79; owner-approved card, Ground Control #16365). Not built; cards #16366 (Android), #16367 (iOS). §4 "Devices & agents": two new subsections before AA9. "How an agent may use an item (AA7)": per agent and included item, shown only with a vault that lists `item_ways`, the ways (use always; run, proxy and "May be shown to agents", off by default), the programs (a full path or a name, checked by §10.11 "Program strings"), Ask me before each run (`each`), per program the variables it may receive (none by default) and its recorded fingerprint with Forget fingerprint, the folders by reference to AA9, and the proxy's hosts, header name and prefix; `leash.item.set`, `leash.item.list`, `sync.event{leash.item.changed}`; a widening asks for the password every time (decision 4's rule, with its own prompt text), a narrowing does not, and a save the app cannot judge counts as widening; the reveal switch shows the history warning before it turns on; settings with anything unknown are read only. "Approvals for runs, proxies and reveals (AA8)": `item.run` (program, fingerprint, every argument in full and escaped, where it runs, how the secret is passed, the other variables, a warning per flag, `program_unrecorded` and `program_changed` with the old fingerprint and path beside the new, a batch file's fingerprint covering the file only, AA9's lines), `item.proxy` (host, header and prefix only from `approval.pending`'s `proxy`, Deny only without it; the length from `seconds`, which may end sooner with the access session), `item.get` (AA5's row with the history warning, unchanged); approving and the pin; a request referred again (`replaces`, `result: "referred"`); the refusal texts and an expired approval; the fail-closed cases. Each has an acceptance list. Changed to match, from the app version with AA8 (card #16366): decision 15 (deny-only for `item.run` and `item.proxy` holds only before it), AA5's table (the deny-only row before AA8, the new row from it) and its tests; AA4's "until AA7 is built" point; AA9's opening ("have no section of their own yet"); the section's opening and its PRs paragraph; the unlock window prompt's uses. Every text marked NEW is for the owner's approval; AGENT-PLAN §11's drafts are marked as such. **Open (owner):** (1) the `shell` warning, reworded for launchers and evaluators ("This program can run other programs or code given to it, so the command can do anything with your secret.", replacing AGENT-PLAN §11's "This runs a shell…", owed by VAULT-MESSAGING §10.11 with vettid/vettid.org#636); (2) the batch-file line ("This is a Windows batch file. Its fingerprint covers this file only…", AGENT-PLAN §4.9's owed launcher wording); (3) the proxy's "Sent as: <header>: <prefix>••••••••" line (AGENT-PLAN §11's owed proxy wording); (4) the binding-screen advice for programs that can run other commands (vettid/vettid.org#636: its list of names and its text); (5) "Runs in" as the run's directory label, where AGENT-PLAN §11's draft says "Folder" (AA9 uses "Folder:" for the folder entry); (6) "Authorization" and "Bearer " as the app's suggested header and prefix; (7) the reveal warning's added sentence "It may also reach the AI service that the agent's app uses." (both reviewers recommend it; the full text is in AA7). **Fix round after the blind reviews** (vettid/vettid.org#652; the lead's calls): AA8: Approve for a run or a proxy only on the detail screen, never on the list entry or in a notification; the flags' warnings and a run's summary ("<N> arguments, <M> variables, <size> in all", NEW) at the top; Approve disabled until the content is scrolled to its end ("Scroll to the end to approve.", NEW); touches refused while another app draws over the screen (`filterTouchesWhenObscured` and the obscured flags, with a NEW text); a re-referral closes the open detail and the new one must be opened. Strings: each box left to right and isolated (LRI … PDI); VAULT-MESSAGING §10.8 step 4's class (Default_Ignorable_Code_Point and U+2800) escaped too, and a combining mark at the start or after a separator; characters outside printable ASCII highlighted with a NEW line; spaces marked; §10.8's removal does not apply to these boxes; tests for RTL text, a Cyrillic look-alike, a variation selector and a Hangul filler. Fingerprints: all 64 digits on a tap everywhere; `program_changed` shows Before and Now in full; the app never judges a change itself; a `sha256` or `previous_sha256` that is not 64 lowercase hex is Deny only. `program_changed` texts say that approving replaces the recorded fingerprint and that later runs may go unasked (NEW). Deny only also for a malformed run body, `previous_*` without `program_changed`, `folders` without a `member_*` flag, `inputs`/`output` without `member_files`, `cwd` without `member_folder` on a vault with `run.folders`, `proxy` on a run, contradicting flags, any flag on a proxy, `replaces` on another op, duplicate JSON members and an unknown top-level member; `pending.list` entries under the same rules. New result texts for `forbidden` on these ops and a `not_found` that says the program was not run (or the key not sent); "fingerprint is now recorded" only once the following `leash.item.changed` shows the pin; "(the secret file's path)" only with `how: file`; the 3,600-second length as "1 hour"; the proxy host repeated in a box. AA7: removing the last program is a widening with a NEW confirmation; turning Ask me before each run off asks with a NEW confirmation, and its help no longer says that programs which start others still ask; the #636 advice (with cargo, go, gradle, mvn, pip, docker, podman, kubectl, terraform, gh, scp, sftp, less, ed and zip added, compared by VAULT-MESSAGING's `shell` comparison) also on a run approval; read only also for unknown top-level members of `item_ways` and of a `folders` entry, a `proxy`/`ways` mismatch and duplicate members, with turning a whole way off still offered; the batch-file line on the program row; "The agent is not given the key"; Stop runs names the folders; Forget fingerprint is saved with Save; the fields turn off suggestions and auto-capitalization; the unlock prompt reads "Letting <agent> do more with <item>…"; the folders list is per item, so AA9's heading becomes "Folders runs with this item may use" (NEW). AA5's held-request header lists the new members. Changed NEW texts: the `shell` warning (ends "Read every argument."), the batch-file line ("…(for an npm tool, node and its packages)"), the reveal warning ("asked each time before it sees"), the Ask me before each run help, "Stop runs" and the unlock prompt. **Open (lead):** VAULT-MESSAGING §10.11's "the first 16 hex digits of `sha256`" is to read "at least the first 16" in a follow-up erratum (the apps show 16 and all 64 on a tap); `leash.item.list` has no member saying an item has no use left, so the app cannot mark one (a VAULT-MESSAGING follow-up, or leave it); AGENT-PLAN's AA9 row still quotes "Folders this program may use". **Last round** (the reviewers' nits at be59b38, the lead's calls): the scroll gate made precise (the last element's bottom edge fully visible above the buttons and system bars with insets; any scrolling counts; it stays reached; fit judged after layout; re-armed by a content change and on reopening, kept on rotation; the disabled Approve's accessibility description; at the largest font the hint above the buttons and at least 120 dp of scroll area), a differing `pending.list` entry Deny only, `item.get` approved only from its detail; a left-to-right override (LRO … PDF) inside each isolate, with the visual order tested; combining marks after an escape or a space mark escaped; overlays also hidden by `setHideOverlayWindows` on API 31+, with only Approve ignoring obscured taps; changed NEW texts: the overlay line, "Some characters here may look like others." (replacing "Contains characters other than…"), the `forbidden` text ("Approved, but your vault refused it…", no damaged record), "Folders for runs with this item" (also in AA9), the "Stop runs" text without folders; a new NEW text for a `credential_locked` on a read-only page's turn-off; Deny only until the vault's `run.folders` is known, and for `proxy` on any other op; `pip3` and versioned `pip` added to the #636 list, whose approval line is also a top line; a strict JSON parser for the build. **Open (lead), added:** since an unknown top-level member of `approval.pending` makes the apps Deny only, a future vault addition to it must ship after the apps that know it (for the VAULT-MESSAGING erratum).
  - 0.1.136: erratum, 2026-11-22 (lead decisions of 2026-11-22, Ground Control #16263; built by vettid/vettid-android#429). Notification modes 7, "While the vault's release is checked", **Released**: an event or arrival that only waits for the feed's read (it came while the feed was not loaded with nothing the check held ahead of it, or it is queued behind only such) is not held in this sense, and a push wake while the feed is not loaded does not wait behind it, except an event of the push's own item as new as its copy or newer; and with a push wake waiting in any of the queues (held by the check, behind what it held, behind a newer change of its own item, or a copy the opening already covered, kept for the list), a read that fails and leaves the feed not loaded makes one catch-up after a short wait, once per failure run, instead of none. **Tests** gain both. IOS-PLAN is unchanged: the iPhone app has no push wake before phase P, and this paragraph governs both apps' order when it does.
  - 0.1.135: 2026-11-21 (VAULT-MESSAGING 0.93.0, AGENT-PLAN 0.1.17, IOS-PLAN 0.1.78; AGENT-SEPARATE-ACCOUNT Q1 a and Q9 a; Ground Control #15810). Not built; card #15812. §4 "Devices & agents": a new subsection "Member folders and files on a run (AA9)": the run settings' folders list with read only offered first (adding a folder or turning on write is a widening, so it asks for the password), and a run approval's folder, input files and output folder with their warnings, shown from the approval's `folders` member; deny-only when it is missing. Every text in it is NEW, for the owner's approval. Nothing existing changes: AA7 and AA8 still have no section of their own, and decision 15 (an `item.run` approval is deny-only before AA8) still holds **Fix round after the blind reviews:** `share` applies to a working folder only (files in and out need no share); no nested or case-duplicate entries, with a NEW text; the hint says to type the path exactly as the computer shows it and not to list a whole home folder, and that the connector uses it as typed; sizes are 1,024-based; "Can change files" is the one wording; an inputs-only approval has `folders: {}`; "the section below". The owner's decision a (GC #15855) is in: "Read only" is enforced for the folder a run starts in, the switch line loses its "until then" wording, and the help says a run can reach every folder shared with the pairing; a run with files only is also referred to the phone (owner decision a, GC #15856)
  - 0.1.134: erratum, 2026-11-18 (owner rule 3 as amended, Ground Control #r60; owner decisions a, 2026-11-18, #13774; lead decisions #13781, #13821; IOS-PLAN 0.1.77). Notification modes 7: a new paragraph "While the vault's release is checked": the release gate's three states (checking, a failed check included; behind; over); what is held (events, arrivals and the waiting-asks replay), dropped while the owner check is due or held, released after the feed's reads (arrivals, then events), and what notifies on release (an arrival or a replay as the feed lists it now; a covered held event only if its message came at or after the vault's opening, judged on the vault's clock from the first answer of this opening; a push-started process's events whatever their time). Built today by vettid-android #407 except: the opening's moment from an answer of this opening, the push wake limited to a push-started process, the replay against the first `pending.list` after the check and kept as a fresh arrival, no repeat within the opening, and a failed incremental read: Ground Control #13822. The 0.1.133 notes cite #r58; #r60 amends it (upgrades from the previous release must work), which changes none of them.
  - 0.1.133: erratum, 2026-11-17 (owner rule 3, Ground Control #r58; VAULT-MESSAGING 0.90.17). §4 "Transfer (new phone)": a transfer's `device.paired` without `transfer: true` and a valid `user_guid` is refused and dropped (the app no longer completes and warns); a dated note on the row, text kept. §4 "Release capabilities": a dated note that without `recovery_r` the app will refuse before anything is sent and `Path.EARLIER` goes (text to be set, owner approval). iOS has no such rule in IOS-PLAN, so no change there.
  - 0.1.132: erratum, 2026-11-15 (owner decisions of 2026-11-15: choice a, and choice a on its scope). Notifications 7 and 11, Notification modes 3 and 11, Approvals indicator 12: when a passed check ends the held or due state, except the check an unlock makes, each ask still waiting of exactly three kinds (`connection.authenticate.requested`, `device.session.pending`, `approval.pending`) is notified once; nothing else missed while held or due is replayed, pairings are left out, and an unlock (one that also passes the check included) replays nothing. Why: an ask that came while the vault was held or due went by unseen even after the check passed.
  - 0.1.131: erratum, 2026-11-15 (owner decision a, 2026-11-15; keeps the 2026-10-24 decision). §4 "A vault being deleted", point 5: before `until`, "Your vault was deleted" says from what time **Remove from this phone** will be offered (`until` rounded up to the whole minute, in the phone's own time format; with no known `until` it names no time), instead of naming a removal the screen does not offer yet; from `until`, **Remove from this phone** is offered at once, without waiting for the read at the bound. Point 4: "still finishing" (with Remove) comes on its own timer at `until`, without waiting for a read, for the vault's own word too. Android only: vettid-ios does not build the member API's `410` state yet (IOS-PLAN §4.2 point 5), so the iPhone has no such screen.
  - 0.1.130: erratum, 2026-11-15 (CALLS-PLAN 0.1.11; owner decisions 2026-11-14). The status line on calls: production release APKs carried no call code until 2026-11-14, when calls went into every build (CALLS-PLAN §12.5, with the run-time gate, incoming calls included).
  - 0.1.129: erratum, 2026-11-13 (owner decision a, 2026-11-13; as built in vettid-android #307; the decision holds for vettid-ios too). §4 "Transfer (new phone)": the settlement window's end moves out for a cut collect or a process freeze, within a cap, as built; a cut noticed just before the window starts is not counted, and the owner chose to leave that as it is.
  - 0.1.127: 2026-11-12 (VAULT-MESSAGING 0.90.0; owner decisions 2026-11-12). New §4 "Relay-key rotation texts". The texts, owner-approved 2026-11-12, are: the held state, per message, of messages to a connection whose vault moved (`relay_held`); `connection.stale` with `reason: "relay_moved"`; S9's text for `connection.fork_suspected` (`ref` = `relay_revoked`); `message.not_delivered` at the hold's 60-day limit; and `message.delivery_unconfirmed` reused at the telling's limit (VAULT-MESSAGING §3.4.2 RK9, RK14). None of them shows before a vault release that rotates relay keys.
  - 0.1.126: erratum, 2026-11-12 (owner decision a, GC #9050). §4 "Locking the vault", "While pending": besides the lock and a pending `call.end`, the phone's `hs.resp` to a rekey the vault started goes while a lock is pending (while the vault's rekey awaits it, the vault starts no other rekey with this phone for up to 16 days); everything else the phone would send waits until the lock ends; the session's own handshake and token messages are still processed, the rekey's `hs.fin` included. Android already sends the `hs.resp` while a lock is pending; holding what else it sends is GC #9027.
  - 0.1.125: erratum, 2026-11-11 (owner decision a, GC #8641; as built in vettid-android #353). §4 "Attestation in detail": the reason after "Every check passed, but this phone refused the release:" is one of four texts of its own (not active for an enrollment, older, another instance, a time scale this build does not accept), never the unlock's error text, which contradicted "every check passed"; another instance and the time scale are refusals after line 9 as built; a removed release is the host's 410, not a refusal of the phone's; line 9's cell no longer reads as if a release not active for an enrollment failed it; while the route waits for a move, a pass still naming the release moved from is not recorded, so the screen keeps the last record, and a failure or refusal meanwhile is recorded. Four new texts.
  - 0.1.124: 2026-11-11 (owner decisions a, GC #8451, #8476 and #8511). Settings → Security keeps the rows used often (Recovery included) and moves the rest behind **Advanced security**; the attestation screen shows each link of the chain, one line per check the app performs (passed, failed or not checked), the release's source and this phone, with "Copy all"; the owner check shows "Checking with your vault…" while the vault verifies (Lock vault still enabled), then "Check passed". §4 "Advanced security, attestation in detail and the check's progress"; the Settings and Owner check rows; §4 "Locking the vault" and "Recovery and unlock from release R" point to Advanced security; §5 "What the phone keeps": the verification record.
  - 0.1.123: erratum, 2026-11-11 (VAULT-MESSAGING 0.88.14; owner decision a, GC #8303). "Video in calls (C4)": after a glare, the phone that answers the winning call without asking (`superseded_by`) answers with its own call's media, so an audio call never turns on the camera by itself.
  - 0.1.122: erratum, 2026-11-07 (RELEASE-UPDATES 0.3.4; owner decision a, Ground Control thread 01M6SQ6VMNMB0C2CRPNZYNWKBB). §4 "Vault update" and "What's new": on the unlock screen the PIN keypad and Unlock come first; the release offer below them is a compact notice ("Update available: release N", the security line, the fingerprint and "Approve the update with this unlock"), with "What's new in release N" as a link that opens a sheet holding the full What's new, "Also in earlier releases" and Full release notes. Approving does not require opening the sheet. The security line comes from the release log like the rest of What's new: while it loads, the notice shows the progress line, and if it can't be had, "Release notes unavailable"; approval stays enabled either way. `security_text` stays in the sheet. The update screen is unchanged. Existing texts only (Android's `unlock_offer_title` and `unlock_offer_approve` already hold "Update available: release N" and "Approve the update with this unlock").
  - 0.1.121: erratum, 2026-11-05 (VAULT-MESSAGING 0.85.2; owner decisions a and a/a). §4 "Transfer (new phone)": past the 11-minute deadline the new phone collects for a settlement window (about 90 s) instead of once, in the background; rules and tests.
  - 0.1.120: erratum, 2026-11-05 (owner decisions of 2026-11-03 and
    2026-11-05, the lead's readings, and what was built; IOS-PLAN
    0.1.63, VAULT-MESSAGING 0.84.1). §6 owner check item 3: what holds
    the daily check back (the lead's reading of VAULT-MESSAGING §3.6.5,
    as built in vettid-android #268): a call keeps only its own screen
    over a covered shell; an open approval or a started credential
    operation holds it, typed or not; anything else only while it holds
    input; at most 5 minutes after the deadline, which "never over an
    action in progress" now says; read-only screens covered at once,
    typed secrets wiped, and the check stays once shown. §4 AA3: the
    Other permissions heading shows only when there are such grants,
    and has no add action until the owner confirms the connector's A4
    (decision 3; #267). §4 Connection detail: the apps don't offer
    blocking (owner, 2026-11-03; #271; on iOS from the app version
    with vettid-ios #209, in review), and `data_failure_blocked` for
    an earlier block is approved. §4 Presence: the "last seen" wording,
    its date in the phone's locale (owner decision a, 2026-11-05),
    the card's "…roughly when your vault was last in use", choice 3a (keep asking while Invisible),
    and the texts approved (owner, 2026-11-03; #274). §4 Location:
    `location.share.stop` is allowed while due or held
    (VAULT-MESSAGING 0.37.0; the plan said refused; vault follow-up 10
    marked settled), and distances in miles or kilometers by the
    phone's region with Settings → Units (owner, 2026-11-05; from the
    app version with vettid-android #292). §4 Votes:
    a `gave_up` check run again downloads `rows.json` again only when
    `results.json` changed or was not had, when `rows.json` could not
    be fetched on the last attempt, or after a failure on the vault's
    side; otherwise it submits the kept row and proof again or sends
    nothing (VAULT-MESSAGING 0.84.1 §10.19.6). §4 History export:
    `bad_request` shows the vault's code, as on iOS from the app
    version with vettid-ios #209 (in review); Android to follow. §4
    Devices & agents: decision 9 reversed for pairing, "Pair a desktop"
    (owner decision a, 2026-11-05; vettid-android #291, in review).
  - 0.1.119: 2026-11-04 (VAULT-MESSAGING 0.83.8; plan task "Spec:
    credential-key fingerprint"). §4 "Owner check and status": Settings
    → Vault status shows the member's own credential-key fingerprint,
    the string a member service shows its admins before a re-pin
    (BALLOT-PROTOCOL §3.4). Its texts await the owner's approval.
  - 0.1.118: erratum, 2026-11-03 (owner decision b, thread
    01M6HBS3NM6MSNRSEW648YXZX2, which replaces decision a of thread
    01M6HAAZYYVB2F360X8ZTAFVTH; texts approved in thread
    01M6HB646D1T5ET1PEZD95SNVJ). §4 "Service connections (0.1.90)": the
    connection request keeps the service's `ik` fingerprint, shown before
    approving, because the match code does not prove who runs the
    service. The vault's request carries no `ik` today, so the vault
    adds it (a VAULT-MESSAGING change); until then the line is absent.
    The section's 10 texts are approved as written, and
    `service_detail_can_ask_body_votes` of §4 "Votes" was approved on
    2026-10-30.
  - 0.1.117: erratum, 2026-11-03 (owner decisions a, threads
    01M6FT8PCK46FTKM42VFY348S5, 01M6FHES389JBHYZTN648MH3MG,
    01M6FHNQ9XK4PDA3DK7R4C4ZDZ; the lead's decision of 2026-11-03 for
    the app lock; VAULT-MESSAGING 0.83.3). Votes: the choices of
    vettid-ios #202 are the rule for both apps (new paragraph "The
    results check: the app's rules"): the size, depth and leaf checks
    on `rows.json`, what is only reported, the plain "don't add up"
    note and when numbers show, the verdict kept in memory, the recheck
    on opening a finished vote (new string `vote_results_not_rechecked`,
    approved by the owner 2026-11-03), and "Abstain" matching. Two
    results cases are shown as a problem: a second ballot under the
    member's code (`other_rows`, `row_duplicate`) and a row the app
    cannot get (`rows_unavailable`). App lock (D6): time in the
    background is measured on a clock that cannot be set back, a date
    set back locks, a prompt that spans the background does not skip the timeout, and turning the
    lock off or changing its method asks for the owner first. AA5: only
    `not_found` from `approval.decide` clears an entry. Fees: the 10%
    question is asked again when the payee shrinks. The daily check
    keeps what the member entered and restores it. Messages and History
    show "on hold" notices when the vault is held (three new strings).
  - 0.1.116: erratum, 2026-11-02 (owner decision a, thread
    01M6F1RDHN5VCQHFG4KVW89851; VAULT-MESSAGING 0.83.2, §10.19.6 step
    1). When the app's observer check of the published results fails
    outside the four inputs (including the member's own row's ballot,
    the proposal or extensions, the tally, the published trees), but
    the results parse, `results_sig` verifies, the bundle holds and the
    member's own row's proof verifies to the signed `rows_root` with
    `tree_size` = `counts.eligible`, the app still sends
    `vote.results.submit`; the vault judges the row as usual. If the
    vault answers `verified` (or `unconfirmed`), the app shows
    `vote_state_in_results` (or `vote_state_unconfirmed`) with the new
    line `vote_results_dont_add_up` under it, once, and the Results
    section is left out: no number is shown (the choice counts, the turnout, the quorum line and the unhandled line) (owner decision a, 2026-11-02, thread 01M6F2GFXDMDY1GC0QWEC1ZJNJ).
    `failed` shows only `vote_failed_title` and `vote_failed_body`;
    `pending` with reason `input` keeps the existing problem text. New
    text: "The rest of the published results don't add up. The service
    may have published them wrongly." New string `vote_choice_abstain`
    ("Abstain"): the reserved `abstain` choice is always shown as
    "Abstain", in the app's own words, wherever a choice label appears
    (the choice list, the confirm sheet, the member's own choice, the
    Results rows; owner decision a, 2026-11-02, thread 01M6EXXXE5RBG51H5MD1G0AV30). The label
    "Abstain" is reserved: a real choice (not `abstain`) whose label,
    with control and bidirectional-override characters removed and
    surrounding white space trimmed, equals "Abstain", ignoring case, is
    shown by its choice id
    (owner decision a, 2026-11-02, thread 01M6F1MB4ZCA0G02SRPD3JBS16).
  - 0.1.115: editorial, status as of 2026-11-02 (no rule changes): the
    features below are marked built, with their vettid-android PRs.
    Sign-in match code and withdrawn requests (#229); votes, member side
    (#230, with #236); devices and agents AA1 (#196) and AA2 (#199), AA3
    to AA5 still not built; calls C1 (#128); wallet W1 (#223, #234,
    #235, #238, #239, #247, #248; the W0 spikes #217 and #219 were not
    merged) and W2-1 and W2-2 (#252, #254), W2-3 (the transactions)
    still not built. Left out by the PRs and noted in the text: the
    Votes line of "What this service can ask"; "Unlock your vault to
    call"; the "(connection lost)" on a conversation's call line; #196's
    and #199's deferrals; the reset of unreadable wallet settings
    (#248), which the plan did not have. §4 "Sign-in match code",
    "Withdrawn requests", "Votes", "Devices & agents" and "Wallet,
    presence, location and video", and the status text of §6, were
    changed.
  - 0.1.114: erratum (wallet W2-2, vettid-android #254; owner decisions
    of 2026-11-02). (1) "Sending" step 6 said that of two sends "only
    one can ever confirm". That holds only while the phone still has the
    signed transaction: after a lock or a restart a new send can pick
    other coins and both can go through. Replaced by a check before a
    new payment (new paragraph "Recent payments"): the `wallet.history`
    entries of the last 24 hours on the vault's clock (or without a
    time; at most 10), each asked of the chain server with
    `GET /tx/{txid}`. The worst answer wins: not found ("may have gone
    through"), then unreadable, then unconfirmed ("waiting"); each is a
    hold that needs **Send anyway**. `prepareSend` refuses until the
    check has run for the wallet in this session (or ran out of time and
    was shown as unreadable) and any hold was acknowledged with **Send
    anyway** (memory only, cleared at lock). Confirmed payments with a
    time give a soft note naming the newest, not a hold. (2) Step 1: a
    `bitcoin:` link with a `req-*` parameter, a bad amount or two
    amounts is refused whole (BIP21): nothing is filled in, and the
    address and amount fields are cleared; a valid link without an
    amount clears the amount field, and any link turns **Send all** off.
    (3) Step 2: a fee above 10% of the amount sent asks, naming the fee;
    the review asks again when the vault's fee is over 10% and more than
    1.5 times the fee agreed to. Typing an amount, a link that sets or
    clears the amount, a refused link, or changing the fee, **Send all**
    or "Include unconfirmed coins" forgets that agreement.
  - 0.1.113: owner decision of 2026-11-01. "Spending limits": staging
    keeps the production wording ("Most in any 24 hours", "Used in the
    last 24 hours"), though staging's period is 1 hour (`time_scale`
    24); the screen no longer says "last hour" on staging.
  - 0.1.112: erratum (wallet W1c-2a, vettid-android #238 and its
    reviews). (1) A wrong word in the phrase check **ends the check**:
    only **Show the words again** stays, and the next check draws new
    positions (before, the same four candidates could be tried until one
    passed). (2) The passphrase, when the wallet has one, is shown under
    the words with "You need this passphrase as well as the words to
    recover this wallet.", and "Backed up" covers both. (3) The name
    limit is 1–128 bytes of UTF-8 (the vault's item name rule), not
    characters; a long name: "That name is too long.", a blank one:
    "Enter a name.". (4) Texts: the password is the member's existing
    **VettID password** ("Enter your VettID password. It protects this
    wallet: you will need it for every payment."); under the phrase:
    "This screen is hidden from screenshots and the app switcher." The
    owner approves the final wording with #238's texts table.
  - 0.1.111: erratum (wallet W1c). Question 16's option (c) is done: the
    vault takes `network: "testnet4"` (VAULT-MESSAGING 0.37.0, in staging
    since release 23). The app creates and imports testnet4 wallets with
    that name and stores no label for them. The app-side label and "Which
    test network is this wallet on?" remain only for a legacy `testnet`
    wallet created before 0.37.0 (VAULT-MESSAGING §10.18 "Networks").
    The spending-limit step at creation comes with W1d; W1c creates
    without `caps`.
  - 0.1.110: erratum (wallet W1b, from vettid-android's chain-source
    work). (1) The §5 storage table listed the chain server under
    settings (DataStore / SharedPreferences, "None needed"), against §4
    "The chain source" and the wallet's local state, which put it in the
    app's encrypted settings. The encrypted rule stands: a member's own
    server can point at their home node. The chain server per network,
    the testnet4 label and the backed-up flag per `wallet_id` now have
    their own row (encrypted state file in no-backup storage, cleared
    by a wipe). (2) "`https` only" is for every URL the member types,
    on every build and network; the regtest default of a devStack build
    comes from the build config and may be `http` to a loopback host
    (the local Esplora through `adb reverse`), in devStack only. (3)
    testnet3 has no server setting and no default: its genesis hash is
    built in only so that the check refuses a testnet3 server.
  - 0.1.109: owner decision of 2026-10-31: decision A ("Votes",
    screen privacy) is **yes**. The vote screen, the confirm sheet and a
    vote's evidence screen are kept out of screenshots, screen recordings
    and the recent-apps preview (`FLAG_SECURE`). No longer an open point.
    android #230 already does this (`SecureWindow()` on the vote screen;
    its sheets and dialogs inherit the flag). IOS-PLAN 0.1.53 follows.
  - 0.1.108: erratum (VAULT-MESSAGING 0.81.3, §15 item 48). (1) **New
    member-facing text, approved by the owner on 2026-10-30:**
    `vote_conflict_after_verified` (votes table, §4 "Votes"): "**Your vote
    is in the published results.** %s also once showed a different vote
    under your code. Save the proof and show it to the organisation."
    Shown under the `vote_state_in_results` line when the vault's check is
    `verified` and the vote has `conflict_evidence: true` (a `recorded`
    ballot stays `recorded`; the app shows this text, not
    `vote_conflict_body`, for it), with the **Save
    the proof** action and no error colour (not `vote_failed_title`, which
    is for `failed`). (2) A results check the vault leaves `pending` with
    reason `input` (a submission that does not verify) is shown as before
    for a problem with the published results, and the app submits again at
    its next retry; it is never shown as `vote_failed_title`. (3) The app
    sends `ack_dropped: [connection_id]` in `vote.list` after it has shown
    the `vote_dropped` text for those connections (the notice returns until
    then). (4) The evidence the app saves (`vote.evidence`) now holds the
    member's `choice_id` and the foreign ballots: the file is written only
    on the member's **Save the proof** and is shown to nobody else; the
    app never writes it to a log, a share sheet's preview or a cache. (5)
    `vote.event` reaches the app only (nothing changes in the app). (6)
    After a restore the app asks "Is this your vote?" only when `vote.get`
    returns a `service_ballot` (`confirm_pending: true` in the list); the
    dialog shows the label of `service_ballot.choice_id`; any other unsigned ballot is a problem (`vote_conflict_body`),
    and **Cast** stays allowed. Tests below.
  - 0.1.107: erratum (VAULT-MESSAGING 0.81.2, §15 item 48). The app's
    work with the votes site (§4 "Votes"): (1) every vote request about
    one proposal (`vote.get`, `.cast`, `.check`, `.confirm`, `.release`,
    `.evidence`, `.results.submit`) carries the `connection_id` of the
    vote's connection with the `proposal_id`, as `vote.list` returns them
    (the vault keys records by both; the screens and routes of a vote are
    identified by the pair, not by `proposal_id` alone); (2)
    `vote.site.sync` is sent within the new per-call limit (the encoded
    body at most 8,257,532 bytes; over 245,760 bytes as one §5.5
    claim-check blob to the app's own vault, as attachments are; 8 lists,
    1 when a list is over 1,048,576 bytes; a failure `payload_too_large`
    leaves the held list) and a catch-up is split across calls, in
    version order, one large list a call; the
    app sends a list only when it differs from the held one
    (`services_confirm` otherwise) and sends whatever the site serves, up
    to the blob limit; (3) every entry is `{proposal_id, index?, document}` with `document`
    `found`, `absent` (HTTP 404) or `unreachable` (no answer, 5xx, timeout,
    TLS failure, truncated or invalid body), no time from the app (the
    vault stamps `absent`); a body the app cannot judge is sent as
    `found`; for each held proposal the index does not list, the app
    fetches `p/<id>/proposal.json` directly; an `absent` is fetched again
    at the next sync or when the vote screen opens, since the vault now needs a second `404`
    at least 10 minutes after the first (and after the close) before a
    vote is `unpublished`; the first `404` after the close still shows
    `vote_not_listed_late`, `vote_unpublished` comes only with `site`
    `unpublished`. Vote notifications and feed items carry `connection_id`
    with `ref`, and History rows are matched to a vote by that pair. **No new or changed member-facing text.** Tests below.
  - 0.1.106: owner decision of 2026-10-30: no exception to "memory only".
    The three event-only kinds (`connection.authenticate.pending`,
    `device.session.pending`, `approval.pending`) are no longer kept
    encrypted in `pending-asks.bin` until their `exp`; the exception is
    dropped because `pending.list` (VAULT-MESSAGING §10.4.2) is in
    staging release 24, so the app reads open asks from the vault after
    an unlock and after a passed check. A vault that answers
    `unsupported_type` loses those asks at a lock or a process death, as
    for any ask the app no longer holds. The "Some requests from before
    the app restarted could not be kept" banner is gone with the file; a
    leftover `pending-asks.bin` is deleted at the next start (§5 "What
    the phone keeps").
  - 0.1.105: erratum (VAULT-MESSAGING 0.81.1, §15 item 48). New text
    `vote_checking_clock` for the vault's new checking reason `clock` (a
    timestamp the vault cannot yet verify only because of its own clock):
    the vote screen says VettID has a time check to retry on its own
    side, not that this phone or VettID is out of date. **Text approved by the owner, 2026-10-30.** The
    other vote texts are unchanged. The app also hands the vault the
    missing versions of the service list in order in `vote.site.sync`
    once the site serves them (VAULT-MESSAGING §10.19.4 "Catch-up"). Tests: a `checking` vote with reason
    `clock` shows `vote_checking_clock`, offers no cast, and shows the
    existing states once the vault reports another reason or `open`.
  - 0.1.103: owner decision of 2026-10-30: the "Their note" heading over
    `context` stays on every sign-in and approval screen, as both apps
    show it today, not only with a match code (§4 "Sign-in match code").
  - 0.1.102: owner decision of 2026-10-30 (VAULT-MESSAGING 0.81.0, §15
    item 48; BALLOT-PROTOCOL 0.11.1). New §4 "Votes (0.1.102)": a Votes
    drawer entry (shown only when the vault answers `vote.list` and holds
    a vote or a `reconnect` connection; not in Messages, not in Approvals
    or its indicator), the vote screen (the service's words as plain
    text, the choices in order, the fixed disclosure "<service> will see
    how you vote and keep that record. The published results show only an
    anonymous code for you.", "Your vote can't be changed", the existing
    unlock prompt), states in words (sending, waiting, recorded, in the
    results, unconfirmed, refused, conflict), results only after the
    vault's check, "Save the proof", the restore confirmation, "Connect
    again to vote" for service connections made before `peer_kind`,
    notifications and History titles, accessibility and tests. The app
    never says secret, counted before the check, or verified. The hourly
    fetch of votes.vettid.org (no session) runs only while the app is
    open and unlocked. Texts approved by the owner, 2026-10-30 (with decisions
    A to E). Vault: staging release 25
  - 0.1.101: owner decision of 2026-10-30 (VAULT-MESSAGING 0.80.0, §15
    item 47; vettid.org #465). New §4 "Withdrawn requests (0.1.101)":
    when the challenger withdraws a sign-in or approval challenge, the
    vault sends `sync.event{connection.authenticate.decided,
    approved: false, withdrawn: true}`. The app removes the ask from the
    Approvals list and its notification; if its screen is showing it
    replaces the buttons with a plain notice that the request was
    withdrawn (never an error, never "declined"); History labels
    `connection.authenticate.withdrawn` "Request withdrawn". An app that sees
    `approved: false` without the flag closes the ask as for a decision
    elsewhere. Texts approved by the owner (2026-10-30). Vault: a staging
    release after 24.
  - 0.1.100: owner decision of 2026-10-28 (VAULT-MESSAGING 0.79.0, §15
    item 46). New §4 "Sign-in match code (0.1.100)": a sign-in challenge
    with a valid `match_code` shows it in large digits near the top of
    the approval screen, headed "Match code", with "Check that the
    sign-in screen shows the same number: 42" and an accessibility label
    (the digits are spoken one by one);
    `context` stays under "Their note". No code, today's screen. The app
    never takes a code from `context`. Draft texts for the owner. Vault:
    a staging release after 24.
  - 0.1.99: erratum (VAULT-MESSAGING 0.78.1, from the reviews of
    vettid-android #223 and #224): §4 Wallet "Library": the declared
    differences with the vault are now the spec's rules for global
    xpubs (the app refuses what the spec refuses, the vault accepts four
    cases); the app accepts bytes after the last PSBT map, as the vault
    does, until the vault refuses them (0.78.1), then it refuses them
    too (the same for a repeated sighash key, a repeated unknown key
    with different values and a `witness_utxo` whose script length
    does not match its script); an absent `cap` or `<wallet>.caps`
    shows nothing about limits, not "No limit"; §4 Wallet "Library" and
    the send review screen follow
  - 0.1.98: owner decision 2026-10-29: question 19 decided, **ACINQ
    bitcoin-kmp** (with secp256k1-kmp) behind `:core:chain`, BDK only as
    the fallback if bitcoin-kmp fails conformance. §4 Wallet "Library"
    and "Local state" follow. W1 (vettid-android #223, merged 8a5c607f):
    the app-side `wallet.psbt.inspect` and PSBT builder agree with the
    vault on 135 vectors generated from its own code (5 declared
    differences where the app is stricter or does not copy a parser
    quirk); pinned artifacts and native libraries; the wallet stays out
    of production builds until it is promoted
  - 0.1.97: owner decision 2026-10-28 (VAULT-MESSAGING 0.73.2): §6
    owner check item 6: "At least <N> tries left…" (was "Up to"; the
    estimate after an unanswered check is the fewest that may remain)
  - 0.1.96: erratum (VAULT-MESSAGING 0.73.1, owner 2026-10-28): §6
    owner check item 6: the kept PIN survives a held-screen retry whose
    answer again leaves the password-only retry useful, as built
    (android #212, #213), instead of going at "the next check"
  - 0.1.95: owner decision of 2026-10-28 (VAULT-MESSAGING 0.73.0
    §3.6.5): §6 owner check item 6: an estimated 0 tries left (the
    status read after the failure did not come) shows "probably locked,
    checking", re-reads the vault's state without a check, and then the
    lock text, the check with the real count, or "isn't answering" with
    "Check again" and "Lock vault" (texts approved 2026-10-28); a check
    with no answer counts in the estimate and says so ("Up to <N> tries
    left…", approved); the idle-lock example is now
    e.g. "8 days" in production (the default 24 h interval plus the
    default 7 days after the deadline)
  - 0.1.94: owner decisions of 2026-10-28 (VAULT-MESSAGING 0.71.1): §6
    owner check item 6: a failed check after the unlock opens to the
    held screen with the failure line, the password only, "Check in"
    and "Lock vault"; the kept PIN follows the app-wide foreground; the
    approved backoff line and singular "1 try left"; the ten-failure
    lock body now says "with your PIN and your credential password"
  - 0.1.93: owner decision of 2026-10-28 (VAULT-MESSAGING 0.71.0
    §3.6.5 "Ask only for what is used"): §6 owner check item 6, "Unlock
    and check in": the password only when the vault is past its
    deadline, never ahead of it; the approved texts (also the idle-lock
    body); a failed check after a successful unlock is shown on the same
    screen with the tries left, never as a later check screen
  - 0.1.92: History's `identity.rotated` row follows VAULT-MESSAGING
    0.69.2: the move's line shows only for a `ref` other than
    `"recovery"` (a recovery's rotation carries `"recovery"`, a plain
    key replacement no `ref`)
  - 0.1.91: owner decisions of 2026-10-27, after an audit of what the app
    keeps on the phone. New §5 "What the phone keeps (0.1.91)", where vault
    content is in memory only (no database, no content, photo or HTTP
    cache), and the table lists exactly what is kept, where, how it is
    protected, when it is cleared and its backup status. Pending approval
    events and recent connection-request names are memory only like the
    rest (the app persisted them encrypted across a lock; being fixed); a
    copied secret item value is local to the phone, cleared after 60
    seconds and at the vault lock, only if still the app's clip (mirrors
    IOS-PLAN §6.5; being fixed); a notification never outlives the vault
    being open, including after the process was killed (the app cancels
    them at start when the vault is not open; being fixed); every state
    file is encrypted (the lock record being fixed) under a hardware-backed
    key. Stale text removed (D6) no longer says the app lock gates a
    Keystore key that unlocks local data (it is a UI gate only and protects
    no data at rest; the unused app-lock data key is being removed); §5 no
    longer says local caches use Room encrypted with a Keystore key (there
    is no Room), and the `:core:keystore` row loses the app-data key.
  - 0.1.90: owner decision of 2026-10-27 (VAULT-MESSAGING 0.69.0, §15
    item 43). New §4 "Service connections (0.1.90)": the connection
    request says "This is a service, not a person." (a claim, not
    checked); services are listed apart in a "Services" section of
    Connections and never in Messages; a service's detail has no Call,
    message or share rows and says what it can ask; its sign-in and
    approval requests carry a "Service" label. Draft texts for the owner.
    Vault: a staging release after 24; the service vault must send
    the marker. The Messages and Connections rows of the screens table
    point to it.
  - 0.1.89: owner decision of 2026-10-27 (decision D9). New §4 "The
    approvals indicator": a separate indicator in the top bar, left of
    the bell and on detail screens too, shown only while a request
    waits for the member's decision (pending, not decided, not expired),
    with its count; time-critical (a pill with the time left, `M:SS`,
    clock glyph; urgency colours, except that sign-ins are shown
    neutral) from arrival for sign-in and approval challenges, session
    requests and `approval.pending`, and in the last 2 minutes for other
    asks with a deadline; a tap always opens the Approvals list; a
    snackbar with View for a new time-critical request; the drawer
    badge uses the same count. The request's notification opens that
    request (a non-exported entry, a unique data URI, a request screen
    showing another one replaced, the back stack and the locked cases
    stated), counts down and is removed at the deadline as well as when
    decided. Also owner decisions of 2026-10-27: sign-ins get the
    neutral countdown (clock and digits, no error colour), approval
    challenges, session requests and `approval.pending` the urgent
    colours, and the Requests channel is unchanged; snackbar texts by
    purpose; a location "Not now" is kept as `{request_id, exp}` in the
    encrypted local store (other devices still count it); the deadline
    is each event's `exp` (`pending.exp` for a challenge). DRAFT texts.
    Android work follows later.
  - 0.1.88: owner decisions of 2026-10-27 (VAULT-MESSAGING 0.68.0, §15
    item 42). **A transfer rotates the vault's keys by itself**, as a
    recovery does (the vault, in the state write of the new phone's first
    unlock; no app step). **After a PIN change or a password change the
    app asks once, on that change's success screen, whether to replace
    the vault's keys;** "Not now" ends it. What changes in the app:
    remove the shell's rotate banner (`RotateOffer.kt`, `rotate_offer`,
    `rotate_offer_action`, `VaultRepository.rotateOffered` and its
    dismiss, the banner's slot in `AppShell`); a transfer no longer
    offers anything; add the one-time prompt (§4 "Replacing the vault's
    keys, once"); keep Settings → Security → Credential → "Rotate the
    credential key". Texts are approved by the owner 2026-10-27. Vault: a staging
    release after 23. (Review, same day: `credential.rotate` now
    replaces the whole set; the prompt also follows a lost answer
    settled "went through" on the change screen; one prompt text for
    both changes; the Credential row and screen are titled "Replace your
    vault's keys"; `identity.rotation_failed` text reworded; all new texts approved by the owner 2026-10-27.)
  - 0.1.87: owner decision of 2026-10-27 (VAULT-MESSAGING 0.67.0, §15 item
    41). §4 step 5 "Pairing": when the unlock's `ok` carries `invitation_recovery_id`, the
    phone sends one `hs.init` with that `recovery_id` as `ctx`, the
    binding being that registration's key as before, and after a failure
    retries once (a new lost-ok unlock, one `hs.init`) before the walk; without the member (an older
    vault) the walk is unchanged. Vault: the next staging release after
    23, not 23. The member is `invitation_recovery_id`, the `ctx` of the invitation the unlock leaves and renews, present under the condition of `vault_bundle`; the retry rule is one more lost-ok unlock and one `hs.init` before the walk.
    The "Use a new recovery code" button on the lost-ok finish pane shows beside the PIN whenever the rule allows a new code, only on that pane (lostOk and newCodeAllowed), not on a confirmed-ok finish pane.
  - 0.1.86: correction, found in review 2026-10-26. §4 step 5 "Two
    identities at most": "Device attestation keys (Android)", the key
    rules IOS-PLAN §4.9 states for App Attest, as Android keeps them.
    Each identity has its own keys; every attestation (each register
    POST, a re-post and a repeat included) is a new key, since a
    Keystore key's attestation challenge is fixed when it is generated;
    a POST's key is deleted only when that POST is settled not
    registered; opens and unlocks fall back to the identity's other keys
    on `attestation`, newest first, and outside a recovery an unlock's
    `ok` keeps its key and deletes the identity's keys that served no
    registration; pairing tries each `recovery_id` the identity
    registered for, newest first, and keeps the keys of the registration
    whose `recovery_id` completed the handshake (as 0.1.85 "Pairing"),
    never the key of an `ok` open or an untagged one; status with K
    settles old keys of a recovery shown active and not registered; at
    most 64 keys per identity (a full list sends nothing; its text,
    `recover_too_many_attempts`, approved by the owner on 2026-10-26); the single key of earlier builds is
    listed by every identity the phone holds, tagged with its
    `recovery_id` while recovering, and deleted only when no identity
    lists it. Before this, Android kept one key and replaced it at every
    register POST
  - 0.1.85: correction (VAULT-MESSAGING 0.63.2, owner decision of
    2026-10-26). §4 step 5 "Pairing": after an `ok` to a lost-ok unlock,
    N sends `hs.init` with each `recovery_id` it registered for, newest
    first, then falls back to E; the binding after the handshake is the
    attested key of the registration whose `recovery_id` was the `ctx` of
    the handshake that completed. Accepted gap: an open after an unlock
    answered `ok` is answered `no_recovery`, nothing used (0.63.0 said a
    fresh attempt): that unlock completed step 3 and removed the
    recovery record in the same header write. The app's rule (pair, do
    not open again) is unchanged. Needs the vault release that carries
    vettid-vault #151 (staging release 23)
  - 0.1.84: **owner decision of 2026-10-26** (VAULT-MESSAGING 0.63.1
    §11.14.6, MEMBER-API 2.13.2). §4 "A recovery that ended without the
    phone" and "Two identities at most": a readable `attestation` answer
    to an open proves no step 1 for that open, like `busy`; the sticky
    rule is unchanged. Not built
  - 0.1.83: **owner decision of 2026-10-26** (VAULT-MESSAGING 0.63.0
    §11.14.6 "Pairing"). §4 step 5 "Two identities at most", "Pairing":
    a repeat by the same identity after step 2 was stored sets the
    invitation again from the current registration, so N pairs with the
    `recovery_id` it last registered for; E's invitation is kept; either
    way the repeat renews it; the accepted gap after a failed header
    write. Needs staging release 23 (vettid-vault #150);
    N is reused for a later recovery only against such a vault. Not built
  - 0.1.82: editorial (VAULT-MESSAGING 0.62.1). §4 step 5 "Two identities
    at most": the contact text's action reads "Email support@vettid.org"
    (`onboarding_open_contact_support`, owner decision of 2026-10-26);
    `recover_other_vault` and `recover_undecided_new_code` are quoted as
    built and approved by the owner on 2026-10-26; "A failed register"
    judges each POST on its own: only a first POST with no `202` is not
    registered, a failure after a `202` is maybe registered, a readable
    refusal is not registered, each POST is recorded before it is
    posted, and a re-post of the same code after a request whose slot
    showed `expired` is a repeat; the contact-text bullet is indented as a sub-item of
    "Two identities at most", like its siblings
  - 0.1.81: **owner decisions of 2026-10-25**; the contact text was approved
    by the owner on 2026-10-26 (VAULT-MESSAGING 0.62.0 §11.14.6 "Two
    identities at most", MEMBER-API 2.13.0 unchanged). §4 step 5 "A phone
    that could not tell": at most two device identities, never a third;
    if the new identity's recovery also ends, both are kept for good and
    the lost-ok unlock is tried (newest, then earlier), with a contact
    text after a day of refusals; a code for another vault is refused; the
    status reads are checked on two clocks; a day of refusals counts from
    the first refusal; a `401` at the register drops the new
    identity; the no-step-1 codes settle only their own open; each open's
    history is saved before it is posted. Not built
  - 0.1.80: editorial (status as of 2026-10-26); no rule changes. §4
    "Locking the vault": part 2 and the retry that survives the process
    are built (vettid-android #190, #191, #193; they ship in staging
    release 23), and its `stale_lock` bullet follows VAULT-MESSAGING
    0.56.4 (`stale_lock` ends a lock without confirming it); the idle
    lock texts were approved by the owner on 2026-10-24. §4 "A vault
    being deleted": the rules of 0.1.77 are built (#192, #194) and their
    texts approved (2026-10-24, 2026-10-25). §4 "Wallet": the spending
    limits text was approved (2026-10-24, vettid.org #406). §6: status
    of 2026-10-26 (release L, the transfer keep-check, the A6 audit
    findings N1 to N3, "a phone that could not tell" in #195)
  - 0.1.79: **owner decision of 2026-10-24**, wording proposed; the owner
    approved the texts `recover_could_not_tell` and
    `onboarding_open_took_phone` of 0.1.78 on 2026-10-24 (in #418), so
    they are no longer drafts
    (VAULT-MESSAGING 0.60.0 §11.14.6, MEMBER-API 2.13.0). §4 "Recovery
    and unlock from release R": new "A recovery that ended without the
    phone". On `410 recovery_ended` a phone forgets its pending key only
    if it was never admitted as the app and has no unanswered open; one
    that was admitted treats it as a `401`, and one with an unanswered
    open keeps K and follows "A phone that could not tell". Not built
  - 0.1.78: owner decisions of 2026-10-24 (option A; a key in use is
    `app_key` or a live `app_key_pending`); the user-facing texts are
    DRAFTS for the owner's approval (VAULT-MESSAGING 0.59.0 §11.14.6 "A
    phone that could not tell", MEMBER-API 2.12.0). §4 "Recovery and
    unlock from release R", step 5: a registered phone whose open was
    sent and never answered readably, whose recovery has ended, reads
    status with K: on `200` (not proof of adoption) the lost-ok unlock,
    and on `transfer_incomplete` it opens again or uses a new recovery;
    on `401` (or `410 recovery_ended`) it may be used for a new
    recovery with the same K and a new device identity, keeping
    everything, including each identity's `recovery_id` as its
    handshake context, until `ok` and the pairing; `409 key_in_use` at
    the claim means the lost-ok unlock
  - 0.1.77: **owner decisions of 2026-10-24** (VAULT-MESSAGING 0.57.0
    §12.5 "What a phone does", MEMBER-API 2.11.0, IOS-PLAN 0.1.32). §4 "A vault being deleted":
    a phone erases its local vault data because of a deletion only on a
    definite answer, never on a `401`. Point 3: the vault counts as
    gone only on `410 vault_deleted` or `410 account_deleted` to the
    app key, and with the vault's own word (the event, or the `{}` to
    this phone's own `vault.delete`, which now enters the state too)
    the app erases at once; `401` and `{vault: null}` are no longer
    gone signals but "could not tell", like `403`, `429`, `5xx` and
    timeouts. Point 4: from the bound, a confirmed **Remove from this
    phone**. New point 5: a `410` without the vault's word shows "Your
    vault was deleted", keeps reading the status and its own relay
    mailbox (where the vault's event can still arrive), and (owner
    decision 2026-10-24) offers the confirmed Remove only after the same
    10-minute bound; erased only on the member's confirmation, or at
    once if the event arrives.
    "Could not tell" is shown as **unconfirmed** (`{vault: null}`, any
    `401`, `403`) or **unreachable** (network, `5xx`, `429`, timeouts);
    the reads at 5, 15, 45 and 105 s, then every 60 s until the bound
    (not staging-scaled), then at a start, the foreground and Check
    again; Check again described anew. This follows the stop-gap in
    Android #192 (in review), which already holds "being deleted" and
    offers the confirmed Remove; the texts are Android #192's (draft,
    pending owner approval) and are not copied here. Tests follow.
    Not built
  - 0.1.76: approved by the owner 2026-10-23 (VAULT-MESSAGING 0.56.2,
    §11.14.10 rule 5). §4 "Transfer (new phone)": at its 11-minute
    deadline the new phone collects its mailbox once before it drops its
    handshake, attested key and epoch-1 secret, and applies a waiting
    `device.paired{transfer}`; the deadline is one, measured from the
    `hs.init`; tests.
  - 0.1.75: editorial; the release L plan and the **owner's answers of
    2026-10-23** (VAULT-LOCK 0.1.3). §4 "Locking the vault": part 1 is
    as merged (vettid-android #127, 7a250bcd, with #140, #150, #164 and
    #181), no longer a draft pending a merge. The retry that survives
    the app's process is part of release L's app work (Q4: fail secure,
    durable retry until the vault confirms, a plain notice meanwhile).
    Part 2: an app without the value of a vault that announced one
    locks as part 1 plus the unconditional API lock (Q3); release L is
    staging release 23. No rule changes
  - 0.1.74: draft; the owner answered the choices on 2026-10-23, the
    text awaits approval (VAULT-MESSAGING 0.56.0, §10.18 "Spend caps";
    the owner decided on 2026-10-23 to build caps before W1 and W2). §4 "Wallet": a **Spending limits** screen
    (wallet detail, ⋯), a prompt at creation, the review screen's
    "left" line, the `cap_exceeded` refusal text, raising a limit
    with the PIN and the password, History and notification texts for
    `wallet.cap_refused`, `wallet.caps_lowered`, `wallet.caps_raised`,
    texts and tests. Numbered 0.1.74 on the assumption that vettid.org
    #405 merged as 0.1.73; renumber if another change takes 0.1.74.
    Also: "Show recovery phrase" on a capped wallet asks for the PIN too;
    at creation the app creates without caps, reveals and checks the
    phrase, then sets the caps; a fee bump counts again toward the limit
  - 0.1.73: editorial (status as of 2026-10-23); no rule changes. §4
    "Staging time scale" and "Photo attachments" marked built, "Recovery
    and unlock from release R" and "Wallet, presence, location and
    video" marked approved (release R's app side built); §6 gets a status
    column (A0 to A5, N1 to N4) and a status paragraph, and the order
    line quotes D8 (wallet, presence, location); §7 and risk 4: the
    staging gateway is deployed, no platform enabled. "Locking the
    vault" is not touched
  - 0.1.72: approved by the owner (2026-10-23) (VAULT-MESSAGING 0.55.10,
    §11.14.10). §4 Transfer: the old phone's day-7 check with the vault
    (`device.list`) before it erases; no answer means "not known: check
    again later" and never an erase, with a plain notice and a new
    check at every start and foreground; the check's result is recorded
    only if the re-read transfer record's write succeeded; the new
    phone waits 11 minutes for the approval, not 10
  - 0.1.71: approved by the owner (2026-10-23): VettID's notification
    sounds. §4 Notification modes, 6: four sounds (`vettid_general`,
    `vettid_message`, `vettid_urgent`, `vettid_ringtone`) and a sound
    per channel; every channel whose sound changes gets a new id
    (`messages_v2`, `requests_v2`, `calls_v2`, `security_v2`,
    `owner_check_v2`, `vault_updates_v2`) and missed calls get their own
    channel, `missed_calls_v2` (owner decision of 2026-10-23: High,
    `vettid_message`; `call.missed` is posted there, `calls_v2` carries
    ringing and later the ongoing and outgoing call) and the old ids are deleted at
    start, once, before production release 1 (no production member
    exists, so nobody loses settings); `activity` and `connection` stay
    silent. The ids are no longer "stable": a later change of a
    channel's sound or importance bumps its suffix. The sound is chosen
    on the phone, never in a push (PUSH-GATEWAY 0.5.2). The calls
    channel carries the ringtone (CALLS-PLAN: CallStyle ringing); the
    0.1.19 "Vault updates" channel is now `vault_updates_v2`. Files and
    licence: AGPL-3.0, `tools/sounds/` and `res/raw/`
  - 0.1.70: editorial; approved by the owner (2026-10-22)
    (VAULT-MESSAGING 0.55.5 §10.7). §4 "Items: phone values and the tag
    preview", canonical forms: a month field refuses any invalid value,
    a full date typed or pasted included, with the new text
    `items_rule_month` ("Enter a month and year, such as 2033-05"); day
    fields keep `items_rule_date`
  - 0.1.69: editorial; approved by the owner (2026-10-22)
    (VAULT-MESSAGING 0.55.4 §10.7). §4 "Items: phone values and the tag
    preview": `PhoneInput.raw` no longer cuts to 15 digits (`MAX_DIGITS`
    goes; the input filter's 32 characters bound it); "Check this
    number" shows whenever `isValidNumber` is false, also for a number
    stored as E.164; the libphonenumber metadata is not pinned
  - 0.1.68: editorial; found in review (VAULT-MESSAGING 0.55.3 §10.7).
    §4 "Items: phone values and the tag preview", canonical forms:
    `date` keeps the stored value's form and takes the template's
    `"format": "month"` (else `YYYY-MM-DD`) only for a field with no
    stored value at hand; a month-only value typed into a day field is
    accepted as `YYYY-MM`; `url` keeps a bracketed IPv6 host, keeps a
    scheme without `//` (`urn:isbn:1`, `bitcoin:bc1qxyz`, `geo:1,2`)
    and adds `https://` to `localhost:8080/x` and `Example.com:443/A`;
    the `number` input filter turns `.5` into `0.5` and a decimal comma
    into a point while typing, the canonical function does not
  - 0.1.67: editorial; approved by the owner (2026-10-22)
    (VAULT-MESSAGING 0.55.2 §10.7). §4 "Items: phone values and the tag
    preview", canonical forms: `number` is stored as typed, with
    leading and trailing white space trimmed and a single leading `+`
    dropped; leading zeros, `-0` and trailing fractional zeros
    are kept (so a code such as `007` is not changed);
    the number test cases follow
  - 0.1.66: editorial; approved by the owner (2026-10-22)
    (VAULT-MESSAGING 0.55.1 §10.7, §10.8). §4 "Items: phone values and
    the tag preview": an extension marker counts only when at least
    one digit comes before it ("Fax: +44 20 7946 0958" and "Text 555
    0100" are numbers, not extensions; both are test cases, with the
    `+` defined as one before the first digit); the edit
    text keeps the exact marker text typed (`,123`, `#123`, `ext. 123`)
    until the save; `items_share_preview_more` ends with a full stop,
    "%1$d more may be shared.", as it is joined with the other
    sentences of the change text
  - 0.1.65: approved by the owner (2026-10-22)
    (VAULT-MESSAGING 0.55.0 §10.7, §10.8). §4 "Items: phone values and
    the tag preview": `PhoneInput.stored` drops an extension, then
    stores E.164 for a possible number and the dialable characters only
    (`PhoneInput.raw`, with all its digits) for any other, instead of the
    spaced international format; `display` and the as-you-type mask are
    unchanged, a value already stored in the spaced form is shown as
    before and stored again only when the member next edits and saves
    that field;
    an extension is dropped (the note `items_phone_extension_note`,
    "Extensions aren't saved; add it to the item's notes."); the other
    kinds get one stored form on save (VAULT-MESSAGING §10.7
    "Canonical forms", applied only to fields the member edited or
    created); the tag rename and merge preview no longer counts the
    shares beyond the listed ones as asked and says "N more may be shared"
    (`items_share_preview_more`)
  - 0.1.64: approved by the owner (2026-10-21)
    (VAULT-MESSAGING 0.54.0 §3.5.9, §10.9; the new audit kind
    `credential.holder_cleared`, written by staging release 21 when
    the vault clears, at load, a credential holder that names no live
    app). §4 "Event titles", History: `credential.holder_cleared`
    gets the title "Credential holder cleared" and the detail "Your
    vault found its credential holder missing and cleared it. If you
    didn't remove a phone, contact VettID."; the row names the device
    from `device_id` as usual ("Removed device"). Category Security
    (its `credential` prefix already maps there); not urgent: History
    only, no feed item, no notification
  - 0.1.63: approved by the owner (2026-10-21)
    (owner decision of 2026-10-21; the app kept the names of a name
    request already sent while the vault was not open). §4 "The
    member's own profile", Drafts: the names of a request already sent
    are cleared too, at lock and on entering the hold or the due state;
    while the vault is not open nothing about the request is shown; it
    comes back with `account.get`'s `name_request` after the unlock,
    and an `account.name.set` answered after the lock is not kept. No
    new text. Tests listed
  - 0.1.62: approved by the owner (2026-10-21)
    (owner decisions of 2026-10-21). §4 "The member's own profile": while the vault is not
    open, the top bar, the avatar sheet and the Settings account card
    show only the initial tile, with no name, no email address and not
    even the masked email hint (the unlock screen keeps the hint); the
    drafts on Change name and in the shared-profile editor are cleared
    at lock and on entering the hold or the due state. No new text.
    Tests listed
  - 0.1.61: approved by the owner (2026-10-21)
    (owner decision of 2026-10-21; the app kept the account snapshot
    in its account record until a wipe). New §4 **"The member's own
    profile"**: the member's own profile (the account snapshot's names,
    full email, membership and name request, and the shared profile's
    names and photo) is memory only, wiped at lock, like the photo
    attachments: forgotten at lock, on entering the hold or the due
    state, at sign-out, at a wipe and when the process ends. While the
    vault is not open, the top bar, the avatar sheet and the Settings
    account card show the initial tile; the name and photo return after
    the unlock. The Settings and Avatar sheet rows point to it. No new
    text. Tests listed
  - 0.1.60: approved by the owner (2026-10-21)
    (VAULT-MESSAGING 0.52.0 §3.5.4; the audit kind
    `credential.utk_resync`, written by staging release 20, showed as
    "Vault event: credential.utk_resync"). §4 "Event titles", History:
    `credential.utk_resync` gets the title "One-time keys renewed" and
    the detail "This phone's one-time keys were replaced with a fresh
    set."; the row names the device from `device_id` as usual. Category
    Security (its `credential` prefix already maps there); not urgent:
    History only, no feed item, no notification
  - 0.1.59: approved by the owner (2026-10-20)
    (VAULT-MESSAGING 0.53.0; owner decision of 2026-10-20; found when an
    attestation timestamp about a second behind the enclave's clock made
    the app refuse a valid descriptor, so every unlock into that
    instance failed closed until its key rotated). New §4 **"The
    descriptor's clock allowance"**: `EnclaveVerifier` accepts a
    descriptor whose `not_after` is at most **24 h + 5 min** after the
    attestation document's timestamp (was 24 h + 1 s,
    `MAX_DESCRIPTOR_LIFE`); every other check is unchanged. Ships
    without waiting for a vault release. No new text. Tests listed
  - 0.1.58: approved by the owner (2026-10-20)
    (VAULT-MESSAGING 0.52.0; owner decisions of 2026-10-20; found when a
    phone whose daily checks were refused before the key was spent ran
    out of keys for good). New §4 **"One-time keys and a vault without a
    holder"**: (1) a UTK is spent when it is sent, whatever the answer,
    as the app already does, and never goes back to the pool;
    `signer_unconfirmed` now leaves the UTK spent (§7's "goes back to
    the pool" removed); (2) when `credential.utk.get` returns no UTKs
    while the app's pool is empty, the app sends `{"resync": true}`
    once, and if that also fails shows `error_vault_code` with the code
    (`utk_empty` for an empty list); (3) `credential_required{reason:
    "no_holder"}` shows "This phone can't use your vault" (§4 "Vault
    error codes the app does not map", (1)), whose text (3) for
    `forbidden` is accurate once `forbidden` means only that another
    live app holds the credential. No new text but the code `utk_empty`.
    Tests listed
  - 0.1.57: approved by the owner (2026-10-20), with the behaviour and
    texts as written (owner decision of 2026-10-20) (VAULT-MESSAGING 0.51.2;
    found when a phone whose vault was recovered to another phone that
    never finished failed its daily check with the generic text every
    time). New §4 **"Vault error codes the app does not map"**: the list
    of codes the vault can answer to the app's owner-facing requests,
    and how each is handled. `credential_required` gets its own full
    screen ("This phone can't use your vault": nothing disclosed, PIN and
    password not checked, finish the recovery on the other phone, or
    recover on the account site, or "Move to a new phone"), with **Try
    again** and **Lock vault**, and erases nothing. `forbidden` on a
    holder-only request outside an unresolved change means "not the
    holder" (§3.5.9) and shows "Your vault moved to a new phone" with a
    new body; inside one it keeps 0.1.55. Every other unmapped code shows
    "Something went wrong (code: {code})…" with the code alone, checked
    against `[a-z0-9_]{1,40}`. Tests listed
  - 0.1.56: approved by the owner (2026-10-20) (owner decisions of
    2026-10-20; found while building the Notifications screen on iOS).
    §4 Notifications: the detail sheet always shows, under the label,
    the item's full second line (the same text as the row's second
    line) for every kind that has one; a row of priority `urgent` shows
    up to 3 lines of its second line in the list, every other row 1
    line; §4 "Event titles" says so above its Notifications table. No
    new text. §4 "A vault being deleted", 3: the re-reads come after
    waits of 5, 10 and 30 s, each counted from the previous read (reads
    at 5, 15 and 45 s after the event), then every 60 s; what both apps
    already do, now unambiguous
  - 0.1.55: approved by the owner (2026-10-20) (VAULT-MESSAGING 0.51.1;
    owner decision of 2026-10-20; found while implementing the reset's
    lost answer on iOS). §4 **"Another phone became the holder"**, for
    both "A lost answer to a PIN or password change" and "A lost answer
    to New credential": a `forbidden` answer from the vault to any
    request of the resolver ends the unresolved change (the marker and
    the candidate cleared, the gate open) and shows the existing "Your
    vault moved to a new phone" (`data_feed_device_replaced`) as the
    one-time notice. Only the vault's own sealed answer counts; network,
    relay, member API and host failures and timeouts stay "unreachable".
    Nothing is erased. No new text. Tests follow
  - 0.1.54: approved by the owner (2026-10-20), with the behaviour and
    texts as written (vettid.org #356, #354). New §4 **"A vault being
    deleted"**: on `device.unlinked{vault_deleted}` the app closes the
    open vault at once and shows "Your vault is being deleted", keeps a
    non-secret marker so that a restart reopens in that state, re-reads
    the status until the deletion's bound and moves to "no vault" once
    the member API no longer lists the vault (`{vault: null}`, or `401`
    to the app key), with a neutral "Still finishing" and Check again
    after the bound; nothing destructive on the screen, the account
    site link; the server side of a deletion that stops between §12.5
    steps 1 and 5 is left to a later VAULT-MESSAGING change. New §4
    **"The way back to release N after leaving or a restart"**: the
    non-secret marker "a move is unconfirmed; the previous release was
    N (PCR0)", stored at `update: moved`; "Return to release N" on the
    unlock screen while the new release keeps failing; cleared by an
    unlock on N+1, `vault.release`, `wrong_release`, `update:
    abandoned`, the way back answered `downgrade`, N ended, or a wipe.
    Point 6 (the owner's choice): an unlock still routed to N after
    `moved` is retried for about a minute and then fails neutrally,
    never sending the PIN to N. Vault update row points to it. Not
    built
  - 0.1.53: approved by the owner (2026-10-20), with the recommendations
    as written (AGENT-PLAN 0.1.7 §7.2 AA1–AA5, §7.4; VAULT-MESSAGING
    0.50.0). New §4 "Devices & agents": the drawer entry (after Vault);
    the list of devices and a device's page (`device.list`, end access,
    remove with a confirmation); pairing an agent (the code with Copy
    and Share, the SAS comparison, a first access length, no initial
    grants); an agent's permissions (`leash.grant.*`, resume after a
    pause; owner-type permissions hidden until the connector supports
    them); the agent share-rule editor; approvals for access requests
    and agent requests ("see" or "use", which item, which agent),
    deny-only for what the app cannot show; the credential password
    before every permission; feed targets and channels (the §4
    Notification modes mapping changed with decision 16); tests;
    eighteen decisions, with the specification's gaps. Texts say "use",
    not "read": a rule lets an agent use an item (`item.use`); seeing a
    value is a reveal, asked each time, on a vault with VAULT-MESSAGING
    0.42.0 (decision 17 for a vault without it), and the limit of
    `item.use` on short values is said plainly. Drawer, feed table and
    §6 point to it. Not built
  - 0.1.52: approved by the owner (2026-10-19, 2026-10-20) (VAULT-MESSAGING
    0.50.0). §4 **"Event titles"**: a plain title for every event the
    vault sends, in Notifications, system notifications and History,
    with History's detail lines; hidden in History: `recovery.open`
    (its outcome becomes the matching attempt's detail, matched by
    time), `device.unlinked_sent` and `drop.call_glare`; one notification per
    recovery (`recovery.completed`; `credential.recovered` and
    `recovery.device_paired` History only, as is `vault.pin_changed`);
    a failed recovery attempt notifies "Someone tried to recover your
    vault (attempt n of 10)"; "Daily check" in every text, so the
    category "Unlocks and owner checks" becomes "Unlocks and daily
    checks"; "Vault identity key rotated" becomes "Your vault's keys
    were renewed" and "Credential rotated" "Your credential was
    renewed"; "An agent used <item>" for `leash.item.run` and
    `leash.item.proxy`, with detail lines limited to what
    VAULT-MESSAGING §10.11 states; `leash.item.changed` reads "You
    changed how an agent may use <item>", since the member makes that
    change (approved by the owner 2026-10-19). Channels (approved by the
    owner 2026-10-19): a failed `recovery.attempt`,
    `recovery.counter_unavailable` and `recovery.change_required` notify
    on Security alarms (§4 Notification modes, 7). §4 Notifications, 4
    and "Owner check and status" point to it.
    Approved by the owner on 2026-10-20: the texts first written as
    drafts (the `leash.item.run` and `leash.item.proxy` detail lines,
    the `push.unregistered` details, the "Recovery attempts reset"
    fallback, the titles without a name or a number, and "Later
    successful."). Owner decisions of 2026-10-20: (1) the vault splits
    `stale`: `stale` (a next generation only already closed) is hidden;
    the new reason `rollback` (a next generation with used attempts, a
    host serving an older copy of the recovery record) is shown as an
    alarm; (2) the attempting phone's name stays, shown as self-reported
    ("from a phone that calls itself “<name>”") and never affecting
    urgency or any decision (VAULT-MESSAGING 0.50.0 §11.14.11).
    Owner answers of 2026-10-20: `rollback` also notifies (an `urgent`
    feed item, `recovery.generation_closed` with `ref`
    `<generation>/rollback`, on Security alarms), and its title, detail
    and notification title and the phone-name line are approved; no
    drafts remain. §4 "Recovery and unlock from release R": "Cancelling
    the recovery…" (`unlock_recovery_cancelling`) while a cancel from the
    app runs, approved by the owner 2026-10-20
  - 0.1.51: owner decisions 2026-10-19 (VAULT-MESSAGING 0.48.0;
    vettid.org #358 part 1). §4 "A lost answer to New credential": the
    holder's `credential.reset` is sent and decided as a change is
    (nothing else in flight, the pre-check with its `key` recorded, an
    `exp`, the same request resent, decided by `credential.version`);
    every other credential operation waits for the decision; draft
    texts. "New credential" is hidden in Settings → Security →
    Credential until this is implemented and tested. Tests follow
  - 0.1.50: owner decisions 2026-10-19 (VAULT-MESSAGING 0.47.1;
    vettid.org #358 part 2). §4 "A lost answer to a PIN or password
    change", "Sent with the vault's current blob": no answer to the
    pre-check shows the plain `data_failure_network` text, not the
    "unreachable" text (nothing was sent); an error answer, an answer
    without a version or `exists: false` counts as "differs". §4
    "Transfer": during a credential alarm, `credential.version` before
    a rotation and on `rotation_required` / `credential_frozen`, then
    fetch, keep, acknowledge and retry the rotation once. Tests follow
  - 0.1.49: owner decision 2026-10-19 (STAGING-TIME-SCALE 0.1.1). §4
    "Staging time scale": the recovery counter's "unavailable for a
    day" urgency (S8, 24 h) is one of the app's scaled waits, and its
    text computes both durations
  - 0.1.48: approved by the owner 2026-10-19 (VAULT-MESSAGING 0.47.0;
    vettid.org #347). §4 "A lost answer to a PIN or password change":
    `credential.version` before a change or a renew, with the blob
    refreshed when it differs; a renew's own refusal decides it. No new
    text. Tests follow
  - 0.1.47: approved by the owner 2026-10-18 (VAULT-MESSAGING 0.46.0).
    §4 "A lost answer to a PIN or password change": an unanswered
    `vault.secret.renew` is recorded and decided by `credential.version`
    before a PIN change is sent, with "Lock and unlock now" when the
    version cannot decide (approved text); a pending credential request
    is settled only by its answer or a vault answer's `ts`, with one
    `credential.version` allowed to obtain a vault time; "Finish the
    move" is refused while a change is unresolved or a PIN uncertain.
    Tests follow
  - 0.1.46: approved by the owner 2026-10-18 (VAULT-MESSAGING 0.45.0
    §11.14.9 "A lost answer"). §4 "A lost answer to a PIN or password
    change", corrected and completed:
    - a change is sent only with no credential operation in the outbox
      or awaiting its answer, and the marker refuses a second change;
    - the gate refuses at once with the right text;
    - release updates (and every lock-and-unlock flow outside the
      two-step unlock) are refused while a change is unresolved;
    - `stale_credential` to a change means not applied;
    - `ok` with the previous PIN no longer decides;
    - after `device_secret`, the other candidates are tried with the
      previous PIN before the new PIN is asked for;
    - "ended without a decision" offers no retry that sends secrets, and
      after a PIN change keeps the PIN uncertain until a two-step unlock;
    - the decision is shown once, app-wide.
    New draft texts. Tests follow
  - 0.1.45: approved by the owner 2026-10-18 (vettid.org #338; VAULT-MESSAGING
    0.44.0 §11.14.9 "A lost answer"). §4 "Recovery and unlock from release R": **a
    lost answer to a PIN or password change** is decided, not repeated:
    an unresolved-change marker in `account.bin` before the send, an
    `exp` of 10 minutes by the vault's clock, the same request resent
    while `exp` has not passed, `credential.version` to decide applied
    (version + 1) or not applied (same version after `exp`), no other
    change, owner check or credential operation while unresolved, no
    `stale_credential` retry with typed secrets for these two types, and
    an unlock that asks for the previous PIN, then for the new one only
    after `device_secret`. Draft texts, shared with the iPhone app. Tests
    follow. Today's app (master b54685f) shows a generic failure, and
    the member's retry spends an owner-check or password attempt
  - 0.1.44: **approved by the owner 2026-10-18** (STAGING-TIME-SCALE 0.1.0,
    VAULT-MESSAGING 0.43.0). New §4 "Staging time scale": the app reads
    `time_scale` from the descriptor and the transfer bundle, stores it
    per vault, divides its own waits by it (the owner check's early
    warning, replaced records' 7 days, the old phone's 7 days, the
    7-day unreachable screen, the update banner's 24 h), shows the
    scaled times and "Staging: 1 day = 1 hour" in staging builds, and
    in production builds refuses any value other than 1
  - 0.1.43: approved by the owner 2026-10-17, texts as drafted (owner decisions of
    2026-10-17; VAULT-MESSAGING 0.36.0). §4 "Recovery and unlock from
    release R": the phone key's secret gets 32 fresh random bytes per
    epoch (form 2, the same Keystore key), kept in `account.bin` with
    the epoch in one atomic write, and nothing sent unless that write is
    durable; at epoch 1 the key, then the record, then the request;
    current, candidate (at most four; a fifth change refused until the
    member unlocks again) and replaced records; the unlock order;
    replaced records deleted 7 days after confirmation; "Try the earlier
    secret" on the "no longer holds the keys" screen, only from its
    button, moved by `ok` and never by `bad_pin`, followed by a History
    entry and a prompt for a new phone secret; only a definite loss of
    the key or of `account.bin` counts as lost keys; a build refuses a
    record format it does not know without writing or wiping anything;
    staging phones keep form 1 until their next renew or PIN
    change, with no prompt. "New phone secret" corrected: a new secret
    alone does not end what code that ran as the app could reach, and
    on Android before form 2 it did not end that code's hold on the
    secret either; the text lands in the app before the formula. Tests
    follow
  - 0.1.42: approved by the owner 2026-10-17, questions 16–27 as
    recommended (§9). (Owner decisions of 2026-10-17, D8; VAULT-MESSAGING 0.34.0 §10.16–§10.18; CALLS-PLAN
    0.1.3). New §4 "Wallet, presence, location and video": the app's
    plans for the four features whose vault side is built but never
    used from a phone. **Wallet** (W0 library spike, W1 create,
    import, recovery phrase and its check, receive and balance, W2
    send and transactions): signet and testnet4 on staging, mainnet
    for production later; the **chain source is the member's**, an
    Esplora server per network with mempool.space as the default for
    both test networks, the member's own URL checked against the
    network's genesis block, Electrum later, and a privacy note; how
    the app combines it with `wallet.address.list`,
    `wallet.address.used`, `wallet.psbt.inspect` and `wallet.sign`;
    phrase screens with `FLAG_SECURE`, nothing of a wallet on disk but
    three settings. **Presence** (P1): the policy in Settings →
    Privacy, the avatar sheet and a per-connection switch, asked only
    when a connection's page opens. **Location** (L1–L3): sharing
    through a `location` foreground service started by the member,
    without background location; positions never stored; no map in
    L1. **Video** (C4): what it adds to voice calls, after C2 and C3.
    How the app learns that a vault has each feature; screens, local
    state, permissions, notifications, History, texts, tests and PRs;
    thirteen questions and vault follow-ups from the vault code; §9
    questions 16–27 for the owner. §2 D8, §5 modules, §6 order and the
    feed row follow. The texts are drafts
  - 0.1.41: **approved by the owner 2026-10-16** (owner decisions of
    2026-10-16; VAULT-MESSAGING 0.34.0). §4 "Recovery and unlock from
    release R": **recovery is on by default**; the app learns whether
    the vault implements release R from the **release capabilities**
    (`recovery_r`) in the attested ETK descriptor, or in a transfer's
    bundle, before it chooses the enroll, unlock, transfer or recovery
    path; once it has seen `recovery_r` for a vault it never takes a
    path from before release R for it. The recovery answers' texts
    follow the result's **`attempt_used`**, not the code
  - 0.1.40: **wording for the owner's approval** (owner decisions of
    2026-10-13 to 2026-10-15; VAULT-MESSAGING 0.33.0 §11.14, which
    needs the vault's "release R"). New §4 "Recovery and unlock from
    release R": the **phone key** (a non-exportable Keystore HMAC key,
    StrongBox or TEE, not bound to user authentication) and the unlock
    secret with its epoch in every enrollment, unlock, recovery open
    and transfer; "this phone no longer holds the keys"; recovery on the
    new phone as **one screen for the PIN and the password**, a
    check-before-sending step, the answers with their texts and the
    wait countdown; the presence notice, the Recovery status line and
    History's attempt entries; **Change PIN** as one flow with the
    password; **passwords** of 12 characters checked against a shared
    list and an on-device guessability estimate, with the texts and the
    test with real people; **transfer**: the new phone's Finish the move
    and the old phone keeping its keys until the vault confirms the new
    phone's first unlock or for at most 7 days, decided by the owner on
    2026-10-15 (no Delete now), with "The move didn't finish";
    `stored_mismatch`; New phone secret; the backup warning; the
    minimum app version. The table rows Recovery (new phone) and
    Transfer (new phone) point there; `:core:keystore` gains the
    phone key. The texts are drafts
  - 0.1.39: **approved by the owner 2026-10-15** (vettid.org #288;
    owner decisions of 2026-10-15; VAULT-MESSAGING 0.32.0
    §10.5.1, which needs the vault's "release A"). New §4
    "Photo attachments": photos from the app's own camera screen or the
    Android Photo Picker, with no media or storage permission (the
    profile photo stays camera-only); prepared in memory: EXIF and
    location removed, re-encoded as JPEG, long edge 2,560 pixels, a
    thumbnail of at most 32 KiB; sent through the vault; fetched on
    demand and checked before decoding (sniffed type, bounded
    dimensions, sanitized names); a memory-only cache wiped at lock;
    a warning before saving or sharing, and sharing without a file;
    History labels; a data-directory scan test. §4 Conversation row
    and §5 modules (`:core:media`) follow. Revised the same day:
    the camera captures to memory only;
    `message.send` is answered after its checks and the transfer
    follows by `sync.event`; Retry re-sends the same request and never
    uploads again; Cancel discards the upload at the vault
    (`message.attachment.discard`); thumbnails decoded under bounds too,
    and only the first frame of an animated image; the viewer is
    excluded from screenshots and the recent-apps snapshot
    (`FLAG_SECURE`). The texts are drafts.
  - 0.1.38: approved by the owner 2026-10-12 (vettid.org #247;
    VAULT-LOCK L9, L14, L16: the texts approved as drafts). New §4
    "Locking the vault": (1) the member's lock as built by
    vettid-android #127, which is **open, not merged at the time of
    writing**: the
    pending state, what confirms a lock, the rules while pending, the
    texts as drafts; (2) what changes when the vault's release
    supports bound locks and the idle lock (VAULT-MESSAGING 0.29.0,
    VAULT-LOCK 0.1.0, "release L"; decided, not built). Nothing
    else changes
  - 0.1.37: errata from the app's implementations of 2026-10-11
    (vettid-android #113 typed recovery code, #115 brand kit, #116
    staging application id and signer binding; staging release S10;
    VAULT-MESSAGING 0.27.1; approved by the owner 2026-10-11).
    Implemented behaviour written down. **Signer binding** (§7 Signing
    and the two distributions, "As built"): when the app sends its
    key's certificate chain; the `signer_refused` screen; the transfer
    confirmation's texts for every class and the answer to
    `signer_unconfirmed`; the History and feed texts; the "Installed
    from" row is in Settings → Vault status and opens an inline card.
    The texts the specification did not give are the app's own and
    open to the owner's rewording. **Typed recovery code** (§4
    Screens, "Recovery: type the code"): a password-class keyboard; a
    refused character names its group; fewer than 48 characters; the
    "No camera" notice; the wait after a `429`; when the typed
    characters are cleared. **Build types** (§5): the App Link hosts
    each build claims (the staging build no longer claims
    `account.vettid.org`); moving a vault to the staging application
    id on the same phone by a pasted transfer code. **Brand** (§3):
    the brand kit's logo artwork (owner, 2026-10-11). 0.1.32–0.1.35
    marked approved
  - 0.1.36: owner decision 2026-10-11, reversing 0.1.34's signing
    decision the day it was made (approved by the owner 2026-10-11).
    **The key that signs Play installs is Google's, option (a)**, not
    VettID's (option (b), chosen in 0.1.34). The owner's question: "it
    feels like giving my key to google will let them have access into
    my app if they chose to try and insert a backdoor"; the decision:
    "yeah, we need to go back to option a." With Play App Signing,
    Google can sign and deliver a modified build to Play installs
    under either option; under (b) the same key signs F-Droid and
    direct installs, so that build could replace them too; under (a)
    Android refuses it there. VettID's release key (digest
    `31a19613…8e65`, already pinned in production) signs the F-Droid
    and direct builds and is never given to Google; Google generates
    and holds the Play app-signing key; a dedicated upload key, pinned
    nowhere, authenticates uploads to Play. Moving between Google Play
    and F-Droid or direct is a transfer or the 24-hour recovery, never
    an update; the sentences the app, the account site and the store
    listings carry; the app's "Installed from" line and the transfer
    warning (VAULT-MESSAGING 0.27.0 §11.7.1, per-vault signer
    binding). Production release 1 pins only VettID's release key and
    no longer waits for the Play account; the Play certificate comes
    with a later release, before which the Play listing does not go
    live. What can and cannot be compared for a Play install; code
    transparency for app bundles as a follow-up to evaluate (§7
    Signing and the two distributions; §9 question 15)
  - 0.1.35: owner decision D5 of 2026-10-11 (STAGING-DEVELOPMENT-PLAN
    0.1.0 §6; VAULT-MESSAGING 0.26.0 §11.10.8, "Android package";
    approved by the owner 2026-10-11, merged as vettid.org #220): the
    `staging` build type's
    application id becomes `com.vettid.app.staging`
    (`applicationIdSuffix ".staging"`), from the build that goes with
    staging release S10, so the production and staging apps install
    side by side (§5, "Build types and application ids"). 0.1.34 is the
    two distributions (vettid.org #219)
  - 0.1.34: owner request 2026-10-11 (the app is to be on F-Droid;
    signing route decided by the owner the same day: F-Droid's
    reproducible builds, which publish the VettID-signed APK;
    vettid-android #111; approved by the owner 2026-10-11, merged as
    vettid.org #219). **Two
    distributions replace "one build"** (§9 question 12): `full`
    (Google Play and VettID's own releases) links Firebase Messaging as
    before; `foss` (F-Droid) contains no Google code. Same application
    id and version. In `foss`, Google push is shown disabled with "Not
    available in this build of VettID, which contains no Google
    software." (§4 Notification modes, 1); the `distribution` flavour
    dimension, the reproducible FOSS release and `checkFossReleaseApk`
    (4); `:core:push-fcm` is `full` only (§5); versions and tags (§7).
    The rule for Google push chosen but the push service later
    unavailable on the phone is **approved (owner, 2026-10-11) and
    implemented** (vettid-android #112), with the `foss` distribution
    among its causes (4). **Owner decision (2026-10-11): VettID's own
    key signs Play installs** (§7 Signing and the two distributions;
    §9 question 15): which key signs Play installs is
    chosen once at Play App Signing enrolment; it decides whether
    members can move between Google Play and F-Droid without
    uninstalling, and what production release 1 pins in
    `android_signers`
  - 0.1.33: owner decision 2026-10-11 ("we should allow a typed
    recovery code"; VAULT-MESSAGING 0.25.0 §11.11.10, MEMBER-API 2.4.0;
    approved by the owner 2026-10-11, merged as vettid.org #212): the
    recover screens gain **Type
    the code instead**, as onboarding has for the setup code (§4
    Screens, Recovery). The member types the 48 characters the account
    site shows (12 groups of four: locator, code, check characters);
    the app normalizes them (case, spaces, hyphens, I and L as 1, O as
    0; U and anything else refused in the field), verifies the check
    characters with its own member API origin before sending anything,
    claims by locator and then registers, unlocks and recovers exactly
    as after a scan, with the same messages and the same count of wrong
    codes. No account session, no email typed, nothing persisted
  - 0.1.32: errata from the Android and gateway N4 implementations
    (vettid-android #109; vettid-push; PUSH-GATEWAY 0.4.2; approved by
    the owner 2026-10-11, merged as vettid.org #211). Implemented
    behaviour written down (§4
    Notification modes, 1 and 4). Changing the mode no longer "stops the
    old path first" in every case; it follows PUSH-GATEWAY §11.1: to
    Google push, the on-phone service runs until the vault holds the
    registration; back to the service, `push.unregister` is started and
    the service starts without waiting for it. A wipe sends no
    `push.unregister` (0.1.29 said it did): the vault has already erased
    the registration (VAULT-MESSAGING §14.1); the app deletes its token.
    `unavailable` keeps Google push selected with "Not available yet"
    under it. A wake's collect takes at most 15 s before expedited
    `WorkManager` work, and how "collect finished" is decided; a
    `vault.locking` met during a wake posts "Your vault is locked";
    `feed.event`s collected before a wake-started process knows the
    vault is open are held in memory (64 at most). The Firebase options
    are four Gradle properties per build type, all or none; the build
    guard `check<Variant>PushManifest`. **Owner decisions pending**
    (marked in 4): the fallback to the on-phone service beyond `limit`
    (implemented for `unavailable`, refusals and `gateway_error`
    retries; recommended: keep), and Google push chosen but the push
    service later unavailable on the phone (today nothing runs;
    recommended: fall back to the on-phone service; not implemented)
  - 0.1.31: owner request 2026-10-10 ("when we let users know about new
    vault updates we need to provide them with some way to see the
    change log so they know what is changing"; RELEASE-UPDATES 0.3.0,
    VAULT-RELEASES 0.1.10): **What's new in release N** (§4 Screens,
    "What's new"): before any update, on the update screen (which the
    banner's Update now, the notification and Settings open) and at the
    unlock screen's release offer, the app shows the release's summary,
    changes and security line from the channel's release log
    `index.json`, labelled "From vettid.org", with "Full release notes"
    opening the manifest's `notes` URL. It is fetched only from the host
    of the trusted manifest's `notes` URL when that is the channel's log
    entry; it is information only (trust stays the signed manifest and
    the PCR0 fingerprint); a failed fetch or a missing entry shows
    "Release notes unavailable" with the link and never blocks the
    update. The "Vault updates" notification shows the summary when the
    log has it
  - 0.1.30: errata from the vault's N3 implementation (VAULT-MESSAGING
    0.24.1, PUSH-GATEWAY 0.4.1; vettid-vault #59; approved, owner
    decision 2026-10-10): the vault asks for a fresh token with
    `push.token-needed`, not 0.1.29's `push.token_needed`, which broke
    VAULT-MESSAGING §5.3's type grammar; the app listens for the hyphen.
    Owner decision 2026-10-10: when `push.register` answers `limit`, the
    app stops retrying for 24 hours, Settings → Notifications shows
    "Push unavailable, using the on-phone service", and the on-phone
    service keeps running as the fallback (§4 Notification modes, 4)
  - 0.1.29: the N2 spec step (owner request of 2026-10-10, a draft for
    review): Google push (§4 Notification modes, 4) follows
    VAULT-MESSAGING 0.24.0 §14 and PUSH-GATEWAY 0.4.0: `push.register`
    `{platform: "fcm", token, app_id}`, the gateway's sealed wake blob
    instead of a `wake_ref`, `push.token-needed` re-registers, the
    status line reads the `push` state from `device.list`; the protocol
    gaps of item 9 are answered there. Owner review of 2026-10-10: links
    in a conversation (§4 Screens, Conversation): only `https://` URLs are
    tappable, opened through Android after "Open link to <host>?";
    other schemes stay text
  - 0.1.28: staging S8 canary of 2026-10-10 (VAULT-MESSAGING 0.23.3,
    pending owner approval): after a release update ("Your vault is
    updated", Continue) and after an unlock of an open vault, the app
    showed the unlock screen although the vault was open: the
    `vault.locking` of the lock before the unlock arrived over the
    relay after the result. The app keeps the inner `ts` of each
    successful unlock result and drops a `vault.locking` that is not
    later (vettid-android #107); a later lock still locks the app
  - 0.1.27: History names the device of an entry (VAULT-MESSAGING
    0.23.2 §15 item 31.14 follow-up: `vault.unlocked` and a device's
    `vault.locked` carry `device_id`). The names come from `device.list`
    (§10.3), as in the export: read when History opens and again when
    it is shown again, kept for the session; a failed read names no
    device (not "Removed device"). A row's second line adds the
    device's name after the item and connection names ("Vault unlocked"
    over "Pixel 10 Pro"; "Removed device" once unlisted); an entry
    without `device_id` is unchanged. The entry page's **Device** line
    shows the name, with "(this phone)" when `device_id` is this app's
    own (from its pairing), and the id below it as **Device ID**; the
    search is unchanged (the vault already matches device names, §10.9)
  - 0.1.26: owner feedback of 2026-10-10 ("viewing the notifications
    doesn't clear them unless you look at the details. this is bad
    UX"): **viewing the Notifications screen marks its items read**.
    While the screen is in view (resumed), every unread item that is
    not `urgent` is marked read (`feed.update{status: "read"}`, at most
    4 in flight, shared with Mark all as read): those unread when it
    opens and those that arrive while it is open; the bell's count
    falls with them. Urgent items (Needs attention:
    `credential.alarm`, `owner_check.locked`) stay unread, and keep the
    badge red, until tapped or marked read. What was read by viewing
    keeps its gold dot, and stays under the Unread chip, until the
    member leaves the screen. Each item is marked read by viewing at
    most once while the screen lives: one the member marks unread, or
    that another device marks unread while it is in view, stays unread.
    The Archived view marks nothing (§4 Notifications, 3 and 4)
  - 0.1.25: owner decision of 2026-10-09: **tag colours are distinct
    and stored in the vault** (supersedes 0.1.21's hash-only colours).
    A tag's colour is the registry's `color` (VAULT-MESSAGING §10.8,
    `#rrggbb`), the same on every device; a tag without one gets the
    palette colour least used among the member's tags (ties: the tag's
    hash slot, then palette order), assigned in sorted-name order when
    a tag is created or first used and when the registry is loaded, and
    saved with `tag.set` (the registry `version`; on a conflict the app
    lists again and keeps what is stored; description and icon passed
    unchanged, as `tag.set` clears members left out); only while the
    vault is open and not held; the hash colour until one is stored. A
    stored colour outside the palette is shown as is, with text in black
    or white for contrast. A new palette of ten clearly different hues
    (red, orange, green, teal, blue, indigo, violet, pink, brown, slate;
    no gold, AA in both themes), stored as the light theme's fill. The
    member picks a tag's colour on Manage tags (the row's colour button:
    ten swatches, the current one checked); `@profile` stays gold and
    is never stored ("Your shared profile always uses your colour") (§4)
  - 0.1.24: owner decision of 2026-10-09: **no UnifiedPush** ("we're not
    doing unified push. the vettid service is our solution. and apps
    connected to vettid get to use our notification channel"). §9
    question 10 answered otherwise; the on-phone service (D7) is the
    path for phones without Google services, Google push (FCM through
    the push gateway, which stays) the platform path; `unifiedpush` and
    `webpush` keys dropped from the `push.register` gaps (§4 item 9);
    §7 Push rewritten; PUSH-GATEWAY 0.3.0
  - 0.1.23: the Notifications screen, the vault's feed (VAULT-MESSAGING
    0.23.1 §10.9) in the app: a bell in the top bar of the drawer
    screens with the unread count, a list grouped by day with urgent
    items first, unread and read, swipe to archive (Undo) and to mark
    read or unread, an Archived view; every feed kind of §10.9 mapped to
    a label and a tap target, batches of a connection's asks (`count`)
    as one row; `feed.list` at open and after a check,
    `feed.event` and `sync.event{feed.updated, feed.deleted}` live,
    `feed.list{after_seq}` to catch up; nothing while held or due but
    the `vault.held` counts; the feed only in memory while the vault is
    open; the release banner stays separate (releases are not feed
    items). Owner answers of 2026-10-09 (§9: questions 1, 2 and 4–9 as
    recommended; 3 replaced): **notification modes** (D7, §4
    Notification modes): an on-phone service (a foreground service
    holding the app's own relay connection, PUSH-GATEWAY §11; the
    default), Google push (FCM through the push gateway; plumbing now,
    "not available yet" until the gateway and FCM credentials exist) or
    off (not recommended); eight notification channels, private on the
    lock screen, previews of names only by default; which feed kinds
    and events notify; FCM optional at build time; the VAULT-MESSAGING
    gaps for `push.register` (§14 is reserved); an implementation order
    (N1–N4, §6); UnifiedPush (answered otherwise in 0.1.24) and
    four more open questions (§9);
    VAULT-MESSAGING 0.23.1 under related
  - 0.1.22: VAULT-MESSAGING 0.23.0 and owner requests of 2026-10-09:
    one tag per share rule ("Select the tag to share", the chosen chip
    in its colour with a gold outline and a check mark, a tag that
    already has a rule for the connection opens that rule, Save once a
    tag is chosen; a rule naming several tags, made before, is shown
    read-only and can be deleted); "Save rule" in the editor's top bar
    with a discard prompt; per-hour (1–3,600) and per-day (1–86,400)
    limits on connection rules, shown on rules and received grants, and
    "Try again in …" on a `rate_limited` fetch; `ask` wins when rules
    overlap, rules named by their tags ("your “medical” rule"), the dry
    run's `outcome` and `ask_rule_id` explained per item, share
    questions with `ask_rule_id` and `shared`, one question per item and
    connection, and a decline warning for an item already shared; a
    connection's asks (§10.4.1) muted, paused and in cooldown on its
    page with Mute/Unmute, Resume and "Allow declined requests again",
    paused connections in Approvals (resume or remove), a connection's
    asks within 10 minutes as one Approvals entry, and the member's own
    refused asks shown as "Not accepted"; the month picker follows a
    template field's `"format": "month"` (VAULT-ITEMS 0.1.2); History's
    icons coloured by category (unlocks green, security amber, blocked
    and dropped red, connections teal, messages blue, vault gold,
    devices purple, agents orange, location indigo, account grey; AA in
    both themes), with titles for `drop.ask_*`, `connection.asks_*` and
    `drop.grant_rate_limited` (§4)
  - 0.1.21: owner requests of 2026-10-09: one clear action for filters,
    a "✕ Clear" chip at the end of the filter chips while a filter is on
    (Vault and History; the no-match empty state only points to it);
    the item editor saves from "Save item" in the top bar, with no Save
    bar above the keyboard (Next moves to the next input, Done on the
    last closes the keyboard, neither saves; back with unsaved changes
    asks "Discard changes to this item?"); every tag has its own colour,
    from a fixed palette of ten (AA in both themes) picked by FNV-1a of
    the normalised tag, the same on every device, the shared profile's
    `@profile` always gold, not chosen by the member; phone numbers are
    formatted while typed (libphonenumber, the phone's region until a +
    and country code), stored in international format, kept as typed
    with a "Check this number" hint when unknown (never a block), and
    shown in national format in their own country, international
    elsewhere (§4)
  - 0.1.20: owner feedback of 2026-10-09 (staging): a connection has as
    many share rules as the member needs, each with its own settings
    (VAULT-MESSAGING §10.12, up to 64 per connection). "You share with
    <First>" lists every rule as a row (its tags, any or all, "Shared
    automatically" or "Asks you each time", its fetch limit and end, the
    items it shares now, and "Also covered by" when another rule names
    the same tag or holds the same item), each opening its editor or
    deleted after a confirmation, and "Add a rule" (disabled at 64, with
    the named limit). The editor: tags (any or all), "Ask me each time"
    (default) or "Share automatically", fetches of each item (1–10,000,
    optional), Ends (Never, 1 day, 1 week, 1 month, 3 months, 1 year or
    "Custom…": a date and a time in local time, future only, sent as UTC
    `expires_at`), include existing items, the other rules covering the
    same tags or items and how they combine (as of VAULT-MESSAGING
    0.22.0, no precedence: each rule shares on its own, so an item is
    shared while any rule shares it),
    and the dry-run preview. Per-hour and per-day limits are for agent
    rules only in §10.12 and are not offered for connections (§4).
    Follow-up: VAULT-MESSAGING 0.23.0 allows `per_hour` and `per_day` on
    connection rules and makes "ask" win where rules overlap; the app
    side of that is a separate, later change
  - 0.1.19: owner decision of 2026-10-09: proactive vault release
    updates. When the manifest the app trusts (the published one or a
    loaded canary) lists an `active` release newer than the vault's, the
    shell shows a banner ("A new vault release is available (release
    N)", Update now, dismissed for 24 h at most), or for a `retired`
    release or a `deprecated` one with an `ends_at` the warning "Your
    vault's release ends on <date>. Update now to keep your vault"; one
    local notification per release (channel "Vault updates", the
    permission asked once in context on API 33+, no push); Settings →
    Vault → "Update available". "Update now" opens one screen (release,
    fingerprint, notes, the vault PIN, "Approve and update"); the app
    then locks the vault itself, sends the unlock with the approved
    `release_update`, and after `update: moved` unlocks again with the
    same PIN (progress "Updating your vault…", waits for `503
    release_starting`); refusals, a wrong PIN and "Return to release N"
    (VAULT-MESSAGING §11.10.4, only while the move is unconfirmed) are
    explained. The owner check, when due, comes first. No protocol
    change: moves stay as §11.10 describes, and the approval at unlock
    stays. The manifest has no security flag, so a security release is
    not told apart. Also (owner request of 2026-10-09): Settings →
    Security "Biometric app lock" becomes **App lock** with a method,
    **Biometrics** (fingerprint or face, the phone's screen lock as the
    fallback, as before) or **Phone screen lock** (the phone's PIN,
    pattern or password only: BiometricPrompt with DEVICE_CREDENTIAL, a
    Keystore key for the device credential only); no VettID passcode.
    Still a convenience lock only (D6). The "new fingerprint added"
    notice is the Biometrics method's only; without a screen lock on
    the phone, Phone screen lock is unavailable, with the reason and the
    system security settings; a lock turned on before is Biometrics.
  - 0.1.18: owner requests of 2026-10-08: the connection detail shows
    sharing as two cards, "You share with <First>" (gold, its rules and
    the items shared, "Share items…") and "<First> shares with you"
    (neutral, read-only, "Ask for something"), each with a count and an
    empty state; nothing is pre-typed in the item editor (a template's
    name is the placeholder and is used when the name is left empty);
    formats are enforced while typing (dates masked to YYYY-MM-DD with a
    calendar, a card's expiry as month and year YYYY-MM, numbers, phones,
    emails, web addresses and one-time code keys filtered and normalised
    on paste); an existing item's protection changes in the editor (the
    content saved first, then item.sensitivity; leaving critical warns
    first); and Vault, Messages and Connections hide their search behind a
    search icon in the top bar (open while a query is set; History keeps
    its search field; Approvals has none) (§4)
  - 0.1.17: owner decisions of 2026-10-08 (VAULT-MESSAGING 0.22.0 §15
    item 30): History export, a deliberate exception to "no export" for
    activity metadata only. History's ⋯ menu "Export…" opens a confirm
    sheet with the count and date range of what the filters show (at
    most 10,000 entries, newest first; more is said and narrower dates
    suggested), the format (CSV or JSON) and the unencrypted-file
    notice; the vault PIN (`audit.export`), then the platform's "Save
    to…" (Storage Access Framework) only; the category table gains
    identifiers and `audit` under Security; after the owner's review of
    vettid.org #174, a wrong PIN counts only in the PIN backoff and the
    export is refused while a credential alarm is open (§4, §6)
  - 0.1.16: owner decision of 2026-10-08 (VAULT-ITEMS 0.1.1): contact
    information is one item per contact point (templates Email address,
    Phone number, Postal address and Website replace Contact details), no
    template adds @profile, "Shared profile" is a built-in tag choice for
    standard items only, and a blank item starts with no field (§4)
  - 0.1.15: owner feedback of 2026-10-08: value-first item fields (one input
    captioned by the field's label, its type as a hint; a ⋯ menu to rename,
    change an unsaved field's type, move or remove; the label asked for when
    adding), a short explanation of tags under Tags, and member-defined
    categories ("New category…" derives the §10.7 identifier from a typed
    name, custom ones shown humanized and offered in the picker and the
    Vault filter) (§4)
  - 0.1.14: owner, 2026-10-08: the profile photo's review step shows
    the shot in a circular frame to crop/zoom (pinch, drag, zoom buttons
    or slider, Reset); "Use photo" keeps the square under the circle
  - 0.1.13: owner decisions of 2026-10-08: the connection detail is
    simpler. No safety code (SAS) there: it protects the moment of
    connecting only and stays on the invite and request screens; the
    vault key fingerprint is the lasting identity check. No alias or
    note: the app neither shows nor sets them (no `connection.update`
    alias or note), and a connection is always titled "First Last",
    never by an alias; aliases and notes a vault already holds stay
    there, unshown. The detail's action bar loses edit and block;
    remove stays, and an incoming request can still be blocked (§4)
  - 0.1.12: owner feedback of 2026-10-08, from testing the S5 staging
    app: **Lock vault** is the first entry of the avatar sheet, right
    under the name and email (it was at the bottom, cut off on a phone),
    and the sheet scrolls so every entry is reachable; the profile photo
    is **camera only**: taken with the app's own camera screen (CameraX,
    the front camera first with a switch to the rear one, "Retake" and
    "Use photo"), never selected from the gallery (no Photo Picker) and
    never taken by another camera app (no system camera intent), kept
    in memory only, never saved to the gallery or shared storage, then
    cropped, scaled and re-encoded as before (≤ 65,536 bytes, no EXIF);
    the shared profile's glyph is Material Icons Outlined `Badge` (an ID
    card), on its screen and on the rows that open it (§3, §4)
  - 0.1.11: owner decisions of 2026-10-07, from testing the staging
    app (VAULT-MESSAGING 0.20.0 §15 item 28, MEMBER-API 2.3.0): the
    avatar sheet and a Settings account card show the member's first
    and last name and full email address (the snapshot's `email`, shown
    only to the member); the drawer drops "Credential" (Settings →
    Security → Credential) and "Invite a connection" (the floating
    action button invites on Connections and starts a new message on
    Messages; the drawer's planned "create" group is dropped, as the
    button creates everywhere); the Items section is called **"Vault"** in the interface
    ("items" stays the technical term); a new drawer entry **"History"**:
    the audit log, searched by the vault (`q`), filtered by category,
    connection and date, with infinite scroll and an entry detail,
    read-only (§3, §4, §5, §6)
  - 0.1.10: connections are titled with the account's first and last
    name from the profile's core, the display name secondary, a
    placeholder only until the first profile arrives, and the
    identity-key fingerprint in the details, never called verified; the
    member changes their own names only here, in the avatar sheet, with
    the PIN and the credential password (`account.name.set`, at most
    once every 30 days) (VAULT-MESSAGING 0.18.0 §10.8, MEMBER-API
    2.2.0) (§4)
  - 0.1.9: a phone set up by a direct transfer stores the member's
    `user_guid` from the vault's `device.paired` and unlocks with it,
    and warns when an older vault release sent none; the owner check's
    backoff countdown comes from `retry_after` (VAULT-MESSAGING 0.17.0)
    (§4, §6)
  - 0.1.8: the pending-deletion banner cancels with the `deletion_id`
    from `GET /api/vault/status` (MEMBER-API 2.1.1, VAULT-MESSAGING
    0.16.1) (§4)
  - 0.1.7: no recovery with the credential backup off (VAULT-MESSAGING
    0.16.0, owner decisions of 2026-10-06): the backup-off warning, the
    recovery screens without the backup-off path, `no_backup`, and
    "delete and start over" with a new setup code (§4)
  - 0.1.6: the owner check's message type is `vault.owner-check`
    (VAULT-MESSAGING 0.15.2: §5.3's type grammar has no underscore); the
    settings keys, `owner_check_required` and the `owner_check` sync,
    lock-reason and feed kinds keep their spelling
  - 0.1.5: the app never signs in (VAULT-MESSAGING 0.15.0 §11.12–§11.13,
    MEMBER-API 2.0.0; ENROLLMENT-CODES.md): onboarding by setup code, the
    avatar sheet's account view from the vault (§4), `:core:altchan`
    (§5), membership (§7)
  - 0.1.4: the daily owner check (VAULT-MESSAGING 0.13.0 §3.6, owner
    decisions of 2026-10-05 and 2026-10-06): follow-ups for A3 and A6
    (§6), the Settings and owner-check rows (§4), the hold switch
  - 0.1.3 (editorial): D2 gold #FFC125 as in §3; GrapheneOS risk closed
    (staging accepted GrapheneOS attestation on 2026-10-05); current
    VAULT-MESSAGING and RELAY-PROTOCOL versions
  - 0.1.2: Secrets → Items per VAULT-ITEMS (drawer, screens, modules, A5);
    favourite connections; the drawer "create" group (§4); brand gold
    #FFC125 and the website fonts (§3), owner decisions of 2026-10-04
  - 0.1.1: owner decisions of 2026-10-03: push on both paths (FCM and
    UnifiedPush, plus a foreground-service path without push, §7;
    UnifiedPush dropped in 0.1.24); no
    backup or export of vault data (§4); location viewer notes for the
    location phase (§6)
owner: Al Liebl (Mesmer)
related:
  - VAULT-MESSAGING.md (0.84.1) — the app's contract with the vault
  - VAULT-ITEMS.md — items, tags and share rules (the Vault screens)
  - VAULT-PLAN.md (V6 clients)
  - RELAY-PROTOCOL.md (0.6.0), MEMBER-API.md
  - CALLS-PLAN.md (0.1.3) — calls; video in C4 (§4, 0.1.42)
  - AGENT-PLAN.md (0.1.7) — the agent connector; §7.2 AA1–AA5 (§4
    "Devices & agents", 0.1.53)
  - IOS-PLAN.md (0.1.52) — the iPhone app; §4.12 carries the approvals
    indicator (0.1.89)
classification: public (no secrets; safe for github.com/vettid)
---

# Android app plan (v1)

The first mobile client for the new vault. A fresh rewrite in the
existing `vettid/vettid-android` repository, with a deliberately smaller
surface than the vettid.dev app and a layout modelled on Proton Mail.

## 1. Starting point

- **Existing app** (`vettid-android`): about 158k lines of Kotlin in one
  Gradle module (Compose + Material3, Hilt, EncryptedSharedPreferences,
  Retrofit, jnats). NATS is used directly by about 90 files; a 4.4k-line
  client object owns transport, crypto and ~30 event handlers; navigation is
  one 2.9k-line file; several flows exist twice (enrollment, secrets, calls,
  credential stores); ~19k lines are dead B2C service code; all strings are
  hard-coded. Refactoring it in place would carry that complexity forward.
- **Worth carrying over** (with their tests): hardware key attestation
  (`HardwareAttestationManager`), Nitro attestation verification and PCR
  handling (`NitroAttestationVerifier`, `PcrConfigManager`), crypto and
  security helpers (`CryptoManager` minus the old UTK code, `SecureMemory`,
  `RuntimeProtection`, `UnlockRateLimiter`), the WebRTC layer and frame
  encryption (`WebRTCClient`, `CallFrameCryptor`) for when calls arrive,
  and a few components (QR scanner).
- **The vault side is defined**: VAULT-MESSAGING lists every message type
  the app sends and receives, with body schemas, roles and error codes, and
  vettid-vault ships test vectors and a Go reference client (`client/`,
  `vaultctl`).

## 2. Decisions (owner, 2026-10-03)

| # | Decision |
|---|---|
| D1 | **Fresh rewrite in `vettid-android`**, same package name `com.vettid.app` (keeps the Play listing and signing key). The old code is preserved on a branch/tag and removed from `main`. |
| D2 | **Proton Mail layout, VettID brand**: dark navy surfaces and Proton's structure; VettID gold (`#FFC125`, owner 2026-10-04, §3) as the single accent; the rook logo stays gold with a black keyhole; a light theme as on the website. |
| D3 | **v1 scope**: enrollment, unlock, Protean Credential, settings (always), plus **connections + messaging** and **items** (data, secret and critical items per VAULT-ITEMS; originally "secrets + critical secrets"). Calls, desktop/agent pairing and LEASH, wallet, location and presence come later. |
| D4 | **Minimum Android 12 (API 31)**; target the current API level. |
| D5 | **Message search later** (not in v1). |
| D6 | **Biometric app lock in v1**: opening the app (and returning to it after a timeout) can require a biometric or device credential via BiometricPrompt (class 3). 0.1.91: it is a UI gate only and protects no data at rest (the app keeps no vault content on the phone, §5 "What the phone keeps"). The app lock may use a user-authentication-bound Keystore key for BiometricPrompt, but no data is encrypted under it. 0.1.19: called **App lock**, with the method Biometrics (as described) or Phone screen lock (the device credential only). It is a convenience layer only: it never replaces the vault PIN (unlocking the vault) or the credential password (critical actions). 0.1.117 (lead's decision, 2026-11-03): **time in the background is measured on a clock that cannot be set back** (`SystemClock.elapsedRealtime`). A backward step of the wall clock of more than 5 seconds since going to the background also locks: the wall time elapsed is shorter than the monotonic time elapsed by more than 5 seconds. This is sticky until the return, so a date set back and then restored still locks. Detecting a step while the app is suspended or cached is best effort; the monotonic timeout always holds. A new process starts locked. The background mark is always recorded, even while a prompt is up; a prompt that succeeds while the app is still away does not count as the return; a lock made right after a successful prompt does not start the automatic prompt again (no loop); a prompt left open does not hold back the notification cover. **Turning the lock off, or changing its method, asks for the owner first** (the device credential or a strong biometric); a cancelled method change keeps the lock on with the old method. The return is judged when the app comes back, and the wall-clock step is checked at the return and whenever the system reports a clock change. Android counts from the success when the prompt itself took the app away (the device-credential screen), with a 3 s grace. The prompts use the existing "Unlock VettID" texts; no new string. 0.1.155 (owner decision a, Ground Control #30042; C3, as vettid/vettid-android#519 builds): **Answer and Decline on the incoming-call notification act without the app lock** (as iOS CallKit); a tap on the notification, its full-screen intent, an Answer that must first ask for the microphone permission, and every other way into the app open behind the lock, and no screen of the app shows over the keyguard (Android shows the call notification there as the member's lock-screen settings allow, CALLS-PLAN §12.5; the cover still hides the ringing caller's name in either version). |
| D7 | **Notification modes** (owner, 2026-10-09; 0.1.23): the member picks how notifications reach the phone: **On-phone service** (recommended, most private; the default), **Google push** (FCM through the VettID push gateway; offered once the gateway and FCM credentials exist) or **Off** (not recommended). Feed items raise notifications through the chosen mode (§4 Notification modes). Supersedes PUSH-GATEWAY 0.2.0 §11's default order (FCM first) for this app (PUSH-GATEWAY 0.3.0 follows it). No UnifiedPush (owner, 2026-10-09; 0.1.24; §9, question 10): the on-phone service is the path for phones without Google services. |
| D8 | **Wallet, presence, location and video** (owner, 2026-10-17; 0.1.42; §4 "Wallet, presence, location and video"). All four are wanted, in the order **wallet, presence, location**, with **video after the calling service** (CALLS-PLAN C2 and C3). Wallet networks on staging: **signet and testnet4**; mainnet for production later. The wallet's **chain source is the member's choice**: the app reads balances and coins and broadcasts through a server the member can set. |
| D9 | **A separate approvals indicator** (owner, 2026-10-27; 0.1.89; §4 "The approvals indicator"). What waits for the member's decision (sign-in and admin approvals, connection requests, share and ask approvals, transfer confirmations, device and agent approvals) has its own indicator in the top bar, apart from the bell (the record of what happened), shown only while something is open, with its count; time-critical entries (sign-in and approval challenges, session requests and `approval.pending` from arrival, sign-ins shown neutral; other asks with a deadline in their last 2 minutes) show the time left, highlighted, in the indicator and the row; the tap opens the Approvals list; a snackbar with View announces a new time-critical request while the app is open; a request's notification opens that request, counts down and goes when it is decided or expires; icon and badge on crowded or large screens; sign-ins show the time left in the neutral treatment (no error colour), the Requests channel stays unchanged, `approval.pending` is time-critical from arrival, and a location "Not now" is kept in the encrypted local store. Why: a sign-in lives minutes and was missed while a conversation was open |

## 3. Design language (from Proton Mail)

Reference screenshots are kept privately (they show a real mailbox); the
patterns:

- **Top bar**: menu button, screen title, search, avatar (initial tile);
  0.1.23: a bell before the avatar (Notifications, §4).
- **Navigation drawer** as the main navigation (no bottom tabs): primary
  destinations, then Settings / Help, version at the bottom. No "create"
  group (0.1.11, owner decision of 2026-10-07; Proton's Create folder /
  label is not adopted): the floating action button creates.
- **List rows**: rounded-square initial tile, two lines (name, preview),
  date and a trailing action icon; generous spacing.
- **Empty states**: one illustration, a title and one line.
- **Floating controls**: a filter chip bottom-left (e.g. Unread), a primary
  action button bottom-right (compose / add). The floating action button
  is the place to create (0.1.11): on Messages it starts a new message,
  on Connections it invites a connection, on Vault it adds an item.
- **Detail screens**: back arrow, centred title, content in a card, a
  floating pill of actions at the bottom.
- **Settings**: grouped rounded cards, rows with icon + label + chevron,
  section headers.
- **Avatar sheet**: a bottom sheet with the account and its options,
  opened fully expanded and scrolling (0.1.12), **Lock vault** first.
- **VettID brand** (owner, 2026-10-04): gold `#FFC125` (the website's
  `--gold`) as the single accent, `--gold-ink-light` `#7F640A` for gold
  text and icons on light surfaces; navy surfaces from the website tokens;
  Plus Jakarta Sans for headings and Inter for body, as on the website;
  Material Icons Outlined. Connection tiles are one indigo, favourite
  connections teal, the member's own avatar gold.
- **Brand kit** (0.1.37; owner, 2026-10-11; vettid-android #115,
  vettid.org #225 and #226). The app and the sites use the kit's logo
  artwork: the launcher icon is the gold rook on a VettID Blue
  (`#2E2D88`) tile with the keyhole cut out, and the drawer's header
  is the horizontal lockup, in the light theme its on-light version
  (VettID Blue wordmark, gold rook). Non-production launcher icons
  (`debug`, `devStack`, `staging`) carry a white band along the bottom
  so they can be told apart beside the production app; the band is
  VettID's addition, not part of the kit. The kit changes nothing
  else here: the fonts stay Inter and Plus Jakarta Sans, the sites'
  backgrounds are unchanged, the tagline is "Secure. Private.
  Trusted." (the sites'; no app screen shows a tagline), and the name
  "VettID Cloud" is not used. The kit itself is not reproduced in
  this repository's documents.

## 4. Screens (v1)

**Drawer** (0.1.11, owner decisions of 2026-10-07): Messages ·
Connections · Approvals (badge) · Votes (0.1.102, only when there is
one, §4 "Votes") · Vault · History · Settings · Help —
later: Calls, Devices & agents, Shared actions & introductions, Wallet,
Location. (0.1.53) Devices & agents is specified in §4 "Devices &
agents", after Vault (decision 13 there). "Credential" is not in the drawer: it is reached from Settings →
Security → Credential. "Invite a connection" is not in the drawer either:
the floating action button invites on Connections and starts a new
message on Messages (§3). The drawer has **no "create" group** (owner
decision of 2026-10-07; 0.1.2 planned one with Invite a connection and
New item): the floating action button creates on every screen that
creates something (§3), so the drawer holds only destinations.
Notifications (0.1.23) is not a drawer entry either: it opens from the
bell in the top bar (below; owner answer of 2026-10-09, §9 question 1).

**"Vault", not "Items", in the interface** (0.1.11, owner decision of
2026-10-07). The member's stored data (VAULT-ITEMS) is called **Vault**
in everything the member sees: the drawer label, screen titles ("Vault",
"Vault: Passport" or the item's name), empty states ("Your vault is
empty"), the add button ("Add to vault") and messages. The
specifications, the code (`:feature:items`, `item.*` types, `item_id`)
and this plan's technical text keep **item** as the technical term; the
rows below say "Vault" for the screens and "item" for the data.

| Screen | Proton analogue | Notes |
|---|---|---|
| Messages | Inbox | Conversations by connection (people only; services never, 0.1.90, §4 "Service connections"); Unread chip; the floating action button starts a new message (pick a connection, then the conversation) |
| Conversation | Message detail | Bubbles in a card list; pill actions (reply, more). Links in a message (0.1.29, VAULT-MESSAGING 0.24.0 §10.5): only `https://` URLs are tappable; a tap asks "Open link to <host>?" and then hands the URL to Android, so a verified App Link opens its app and any other link the browser; every other scheme, custom app schemes included, stays plain text. (0.1.39) Photos: a photo button in the composer, thumbnails in bubbles, a viewer (§4 "Photo attachments") |
| Connections | Contacts | (0.1.90) Services are a separate "Services" section below the people, §4 "Service connections". Initial tiles, status (pending / active / stale / blocked); a star marks favourites (the owner's `favorite` flag, `connection.update`), whose tiles are teal; the floating action button invites a connection (0.1.11: QR or link, or scan the other's QR), the only invite entry point besides empty states. Each is titled "First Last" from the profile's core (VAULT-MESSAGING 0.18.0 §10.8), the display name, if any, as secondary text. Incoming requests show the requester's names the same way. Only between activation and the first `profile.update`, when the request's names are not at hand: "Name not shared yet"; never "Unnamed connection" |
| Connection detail | — | Titled "First Last" (never an alias), the display name secondary. Profile shared with you (the names labelled as the name on their VettID account, never "verified"; display name, photo and items labelled as shared by them), sharing both ways ("You share with <First>": every share rule a row with its own settings, opening its editor or deleted after a confirmation, "Add a rule" up to 64, 0.1.20), a connection's requests (0.1.22, VAULT-MESSAGING 0.23.0 §10.4.1: muted, paused after several declines, declined ones in cooldown, with Mute/Unmute, Resume and "Allow declined requests again"), authenticate, the vault key fingerprint (`ik`, 8 groups of 4 hex digits, §10.8: the lasting identity check). The action bar: message, favourite, History, remove (confirmed). No safety code (it belongs to connecting: the invite and request screens), no alias or notes, no edit or block (0.1.13). (0.1.120; owner decision 2026-11-03, thread 01M6H4NSKXMKW8XQVVM1H6W9BK; vettid-android #271, and on iOS from the app version with vettid-ios #209, in review) **The apps don't offer blocking**, on a connection or on a request: a request is declined and a connection is removed. The vault's `block*` operations stay for blocks made earlier, and so do the "Blocked" label and the History titles "Connection blocked" / "Connection unblocked". A connect refused with the vault's `blocked` code from such a block shows `data_failure_blocked`: "You blocked this vault earlier, so this invitation can't be used to connect." (approved by the owner, 2026-11-03) |
| Approvals | — (VettID-specific) | Pending connection requests, grant requests, critical-item uses, share-rule decisions; approve/deny; critical items need the credential password. 0.1.22: a connection's asks within 10 minutes are one entry ("Sam asks for 3 things"), a connection whose asks are paused is a notice (resume, or remove the connection), a share question names the rule that asks first and warns when declining stops an item already shared, one question per item and connection |
| Votes | — (VettID-specific) | (0.1.102, owner decision of 2026-10-30; VAULT-MESSAGING 0.81.0 §10.19.) A service's proposals: open, upcoming, being checked and closed, with the member's own ballot and the checked results; one vote screen with the choices, the fixed disclosure and the cast; shown in the drawer only when the vault has a vote or a service to reconnect (§4 "Votes"). Not in Messages or Approvals |
| Vault | Folder list | Titled "Vault" (0.1.11; was "Items"). Items per VAULT-ITEMS: name, category, typed fields, tags, sensitivity (data / secret / critical); filter by tag (0.1.21: "✕ Clear" ends the filter chips while a filter is on); each tag in its own colour (0.1.21), stored in the vault's tag registry and the same on every device, the least-used of a palette of ten for a new tag, picked by the member on Manage tags (0.1.25; `@profile` always gold); add/edit from templates ("Save item" in the top bar, 0.1.21); share rules by tag, as many per connection as needed (up to 64), each with its own tags, mode (default: ask each time), fetch limit and end (presets or a custom date and time), overlaps shown (0.1.20); one tag per rule, per-hour and per-day limits, `ask` wins, rules named by their tags, "Save rule" in the top bar (0.1.22). Critical items live in the Protean Credential and are never shared by a rule |
| History | — (VettID-specific) | The member's audit log (0.1.11, `audit.list`, VAULT-MESSAGING 0.20.0 §10.9), read-only: a search field (the vault searches, `q`), filter chips (category, connection, date range), a list of entries newest first with infinite scroll, and an entry detail, each entry's icon in its category's colour (0.1.22); a ⋯ menu with **Export…** (0.1.17: CSV or JSON of what the filters show, with the vault PIN, saved through "Save to…"). Details below |
| Notifications | — (Proton has none; a bell as in most apps) | 0.1.23 (owner answers of 2026-10-09): the vault's feed (VAULT-MESSAGING §10.9), opened from the bell in the top bar with the unread count; grouped by day, urgent items first, unread and read, swipe to archive or to mark read, an Archived view; each item opens the screen it is about; system notifications through the member's notification mode (D7). Details below |
| Credential | — | Reached from Settings → Security → Credential (0.1.11; not in the drawer). Critical items inside the Protean Credential; unlock window; password change; the vault-held credential copy (the backup) on/off. Turning it off shows VAULT-MESSAGING §3.5.6's warning and needs a confirmation: "If this phone is lost, broken, reset or replaced without a transfer, your vault **cannot be recovered**. It can only be deleted and replaced by a new one, and **everything in it is lost**." While off, the screen and Settings keep a short "no recovery" notice. Turning it on asks for the password at once (an owner check) so that the copy exists, and says recovery is possible from then on. (0.1.51) **New credential** (`credential.reset`) is hidden until §4 "A lost answer to New credential" is implemented. (0.1.88) **Replace your vault's keys** (approved title, was "Rotate the credential key"; `credential.rotate`, now the whole set) stays here; the one-time prompt after a PIN or password change (§4 "Replacing the vault's keys, once") opens it |
| Settings | Settings | At the top, an **account card** (0.1.11): the member's first and last name and full email address (`account.get`, VAULT-MESSAGING 0.20.0 §11.13) and the membership state, memory only, wiped at lock (0.1.61, §4 "The member's own profile"); tapping it opens the avatar sheet. Vault (status, with the "Installed from" line of §7 "Signing and the two distributions" (0.1.36), release, lock, PIN; "Update available" while a newer release can be approved, 0.1.19); Security (credential, recovery, the app lock (0.1.19: Biometrics or Phone screen lock) on/off and method, Check now, Move to a new phone, and **Advanced security** (0.1.124): the owner-check interval 1–24 h, the hold switch, the idle lock, the app lock timeout, the attestation in detail, the new phone secret when it applies and Allow screenshots; §4 "Advanced security, attestation in detail and the check's progress"); Privacy (the **Shared profile**, glyph `Badge`, 0.1.12: display name, `@profile` items and the profile photo, **camera only** — "Take a photo" / "Retake photo" opens the app's own camera screen, front camera first with a switch to the rear one, then "Retake" or "Use photo"; no selection of an existing picture and no other camera app; the shot stays in memory, is never saved to the gallery, and is cropped, scaled and re-encoded to a JPEG ≤ 65,536 bytes without EXIF before `profile.set{photo}`; "Remove photo" confirmed; a refused camera permission is explained, with the system settings once Android no longer asks; a phone without a camera is told); App (theme; **Notifications** (0.1.23): the mode, its status, previews and the channels, §4 Notification modes; the local "Vault updates" channel, 0.1.19) |
| Owner check | — (VettID-specific) | One screen: PIN and credential password together (VAULT-MESSAGING §3.6.5); also the "vault held" screen with the waiting counts and the lock action. While the vault verifies, "Checking with your vault…", then "Check passed" (0.1.124, §4 "Advanced security, attestation in detail and the check's progress") |
| Avatar sheet | Account sheet | The member's first and last name and **full email address** (0.1.11, from `account.get`'s snapshot `first_name`, `last_name` and `email`, VAULT-MESSAGING 0.20.0 §11.13; never the masked hint; memory only, wiped at lock, 0.1.61, §4 "The member's own profile"), the email labelled "Only you see this address" and the names "Your connections see this name"; **Lock vault first** (0.1.12), right under the name and email, before Change name, Shared profile and the email; the sheet scrolls; vault status; **Change name** (0.1.10): the two names (the registration rule: letters, spaces, `'’.-`, ≤ 40), then the owner-check screen's PIN and password, sent as `account.name.set`; then "Name change requested" until `account.get`'s `name_request` is `applied` or `refused`; `too_soon` (from the vault or the member API): "You can change your name once every 30 days. You can change it again on <date>" (VAULT-MESSAGING §10.8), membership and subscription (read-only, from the vault, VAULT-MESSAGING §11.13), open account portal (browser) |
| Recovery (new phone) | — (VettID-specific) | (0.1.40, release R: after the register, one screen for the PIN and the password, a check-before-sending step and `vault.recovery.open`; §4 "Recovery and unlock from release R".) Only with the backup on: scan the portal's recovery QR, or type its code (0.1.33, below) → claim (`email_hint`) → register → PIN → credential password → the app replaces the old one. No other path: 0.1.6's backup-off choice (new credential or delete) is removed. `no_backup` at register or unlock (a vault whose backup is off): "This vault cannot be recovered: its credential backup was off. Delete it on the account site and start over with a new setup code", with a link to the portal's start-over page (MEMBER-API 2.1.0) and then to onboarding |
| Recovery: type the code (new phone) | — (VettID-specific) | 0.1.33 (owner decision of 2026-10-11; VAULT-MESSAGING 0.25.0 §11.11.10). **Where:** **Type the code instead**, a text button on the recover intro (under **Scan the code**) and on the scan screen, and the primary action when the camera permission is refused or the phone has no working camera; **Scan instead** leads back. **The screen:** title "Type your recovery code"; body "On the account site, under the QR code, there are 12 groups of four characters. Type them all, in order."; one text field, monospace, drawn in groups of four in three rows as it fills, with "*n* of 12 groups" under it; **Continue**, enabled at 48 characters. **Input:** paste accepted; spaces, hyphens and line breaks dropped; lower case accepted and shown upper case; `I` and `L` become `1` and `O` becomes `0` as typed (the code never contains them); `U` is refused with "The code has no letter U. Check whether it is a V." and any other character with "The code uses only digits and letters."; a forty-ninth character is ignored. The keyboard is text, capital letters, with no autocorrect, no suggestions and no personalized learning. **Before anything is sent:** the app recomputes the 4 check characters with its own built-in member API origin. On a mismatch: "That code doesn't match. Compare it with the account site group by group, and check that the site is <account host>." Nothing is sent and nothing is counted; the entry stays for correction. A paste of exactly 32 valid characters (the bare code an account page showed before MEMBER-API 2.4.0) says "That is the short code of an older page. Reload the recovery page on the account site: it shows 12 groups." **Then:** `POST /api/vault/recovery/claim {locator, app_key}` signed with an empty `vault` → `vault_id`, `recovery_id`, `user_guid`, `email_hint` → the same `RecoveryCode` a scan produces → register → PIN → credential password, the row above. **Answers:** every answer shows the text the scan shows for it, and returns to the typed entry: the claim's `404` ("This recovery is no longer active…"; with the check passed, a mistyped locator is not a likely cause), `409 recovery_not_available`, `429` and the register's `bad_code` ("That code is not right. After 5 wrong codes the recovery is cancelled. Wrong codes from this phone: *n* of 5."), voided, `expired`, `too_early`, `used`, `attestation`, `retry` and `no_backup`. The characters are kept for correction, and cleared when the recovery has ended (the fifth wrong code, `expired`, `used`, `no_backup`). **Never:** an account session, the member's email typed or shown beyond `email_hint`, the code or the locator written to disk, logs, the clipboard or saved state that outlives the process; the screen is excluded from screenshots and the recent-apps preview (`FLAG_SECURE`; the first screen of the app to set it, an open point for the owner). **Accessibility:** TalkBack reads the field group by group, character by character; the count and every refusal are announced (a live region), a refused character naming its group ("group 4"); the layout holds at the largest font scale (the groups wrap to more rows); the entry survives rotation; nothing times out but the code's own 24 hours. **Tests:** `RecoveryCodes.normalize` extended to 48 characters and its `U` refusal; the check against VAULT-MESSAGING §16's vector for production and staging, and a staging string refused by a production build; a failed check makes no request; typed and scanned entry of the same recovery produce equal register requests; `bad_code` text and count equal either way; screen-catalog entries for empty, partial, refused character, failed check, `404` and `bad_code`; an end-to-end typed recovery on staging. **As built (0.1.37; vettid-android #113):** the keyboard is the **password-class** text keyboard with capital letters (Android has no flag that turns off suggestions and personalized learning on a plain text keyboard; the password class does, and the characters stay visible). A refused character's message **names its group on screen**, not only to TalkBack: "The code has no letter U. Check whether it is a V. Look at group 4." (likewise for any other character). **Continue** stays disabled below 48 characters; the keyboard's Done key with fewer says "The code has 12 groups of four characters. Type them all." The "short code of an older page" text appears when a paste leaves exactly 32 characters, and on Done with a bare code. On a phone with no camera at all (no camera feature) the scan screen shows **"No camera"**, "This phone has no camera that VettID can use. Type the code instead.", and typing is the primary action. A `429` that carries `Retry-After` (in seconds) shows "Too many attempts. Try again in *wait*." and counts down, on the intro, scan and type screens alike; it does not disable the retry, and without the header the general "Too many attempts" text is shown. The typed characters live in the screen's view model only: kept when switching to the scan and back and through refusals that can be corrected, and cleared **when the register succeeds** (before the PIN step), on `no_backup` and when the recovery has ended (voided, `expired`, `used`). A scanned claim reads the answer's `vault_id` and `recovery_id` as optional (a member API before 2.4.0 did not send them; the QR has both); the claim by locator requires them |
| Pending deletion | — | When `GET /api/vault/status` shows `deletion` (a start-over requested on the portal, VAULT-MESSAGING §11.11.9): an urgent banner with the time left and **Cancel deletion** (`POST /api/vault/deletion/cancel {deletion_id}`, signed by the app key, with the `deletion_id` from the status's `deletion: {deletion_id, state, deletes_at}`, MEMBER-API 2.1.1) |
| Vault update | — (VettID-specific) | 0.1.19 (owner decision of 2026-10-09). **Banner** at the top of the shell while the trusted manifest lists an `active` release newer than the vault's: "A new vault release is available (release N)" with Update now and a close button (back after 24 h; a newer release or a change to the end-date warning shows at once), or, for a `retired` release or a `deprecated` one with an `ends_at`, the urgent "Your vault's release ends on <date>. Update now to keep your vault" (also back after 24 h). The offer is read from the manifest at app start, on return to the foreground and after every unlock (no other polling). **Notification**: one local notification per release on the "Vault updates" channel, its tap opens the update screen; the POST_NOTIFICATIONS permission is asked once, when the first banner shows. **Update screen** (banner, notification, Settings → Vault → "Update available"): the release number, the PCR0 fingerprint, "Anyone can rebuild it and compare the fingerprint", the release notes, the vault PIN and **Approve and update** (no credential password: the owner check, when due, comes first through the shell's gate). Then, over every screen: lock → the unlock with the approved `release_update` (built as at the unlock screen) → `update: moved` → the unlock that reaches N+1 with the same PIN ("Updating your vault…", three steps; "Release N is starting. This can take a few minutes." while the API answers `503 release_starting`). Outcomes: done; refused (`target`, `downgrade`, `approval`, `seal_key`, `pending`, `write`, each explained; the vault stays on its release and is open); a wrong PIN or the backoff (the vault is locked, nothing moved; "Approve and update" again or "Unlock without updating"); N+1 does not open (try again, or **Return to release N**, confirmed, only while the move is unconfirmed). The PIN is held only while a step runs. The unlock screen's "Approve the update with this unlock" stays. 0.1.54: the way back is kept across leaving the screen and a restart, and offered on the unlock screen (§4 "The way back to release N after leaving or a restart"). 0.1.31: the update screen and the unlock offer open with **What's new in release N** (next row), above the fingerprint and the PIN (0.1.122: on the unlock screen the PIN comes first and What's new is one tap away, next row); the bare "Release notes" link becomes that section's "Full release notes" |
| What's new | — (VettID-specific) | 0.1.31 (owner request 2026-10-10; RELEASE-UPDATES 0.3.0 §2, §5). **Where:** at the top of the update screen (reached from the banner's Update now, the notification and Settings → Vault → "Update available": every path to the update screen passes through it before **Approve and update**) and, from 0.1.122, one tap away from the unlock screen's release offer: a compact notice under the PIN keypad and Unlock ("Update available: release N", the security line, the PCR0 fingerprint and "Approve the update with this unlock") whose "What's new in release N" link opens a sheet with this section; approving there does not require opening it (owner decision a, 2026-11-07). The notice's security line follows the fallback below (progress line while loading, "Release notes unavailable" when it can't be had; approval stays enabled), and `security_text` stays in the sheet. The update screen always shows it in full. **What:** the heading "What's new in release N"; the log entry's `summary`; its `changes` as a bulleted list; the security line ("No security fix", "Security fix: update recommended" or "Security fix: update urgently", the latter two followed by `security_text`); the label "From <host>" (vettid.org; staging builds staging.vettid.org) with "Release notes are information. What keeps your vault safe is the signed release list and the fingerprint below."; and **Full release notes**, which opens the manifest's `notes` URL in the browser. When the vault is more than one release behind, the summaries of the releases in between follow under "Also in earlier releases" (one line each, from the same `index.json`). **Source:** the channel's log `index.json` (VAULT-RELEASES §7), public and unsigned. The app fetches it only when the trusted manifest's (published or loaded canary) `notes` for release N is exactly `https://<host>/security/releases/<N>/` and `<host>` is the host of the build's pinned manifest URL (vettid.org; staging.vettid.org; the dev stack's manifest host); it then fetches `https://<host>/security/releases/index.json` and no other URL. Any other `notes` (staging S1–S8 still carry GitHub URLs until the backfill is published) means no fetch. GET without cookies or credentials, redirects refused, 10 s timeout, at most 1 MiB, JSON only. The entry used is the one whose `release` is N **and** whose `pcr0` equals the manifest's PCR0 for N; otherwise none. Shown as plain text only (no markup, no tappable links), each field cut with "…" past the RELEASE-UPDATES §5 limits (summary 160 characters, 20 changes of 280, `security_text` 1,000). Kept in memory per host, release and PCR0 until the process ends; nothing is stored on disk or in the vault. **Information only:** nothing in it is used for a decision: which release is offered, its status, `ends_at`, the fingerprint and the approval come from the signed manifest alone. **Fallback:** while loading, a progress line, and **Approve and update** stays enabled; if the fetch fails, the entry is missing or does not match, or `notes` is not a log URL: "Release notes unavailable" with **Full release notes** (when `notes` is an `https` URL, as the manifest parser already requires), and updating stays possible. Opening the screen again retries. **Notification** ("Vault updates"): before posting it the app tries the same fetch (same rules, 10 s); with an entry its text is the summary ("Release N: <summary>"), otherwise the current text; it is not updated afterwards |
| Transfer (new phone) | — (VettID-specific) | (0.1.40, release R: the phone key and its secret in `hs.init`, then **Finish the move**; the old phone keeps its keys until then, and after 7 days until its vault answers (0.1.72); the new phone waits 11 minutes for the approval, then collects its mailbox for a settlement window before it drops its keys (0.1.76, 0.1.121); §4 "Recovery and unlock from release R".) Scan the old phone's transfer QR → compare the SAS → wait for the approval → `device.paired{transfer}`: the app stores its `vault_id` and the member's `user_guid` (VAULT-MESSAGING 0.17.0 §6.7.1) like an enrolled phone, so that it unlocks later with the PIN. Without `user_guid` (a vault release before 0.17.0) the transfer still completes and the app warns: "This phone cannot unlock your vault after it locks until your vault is updated". **Superseded 2026-11-17 (owner rule 3, Ground Control #r58; VAULT-MESSAGING 0.90.17 §6.7.1 note):** every current release sends `transfer: true` and a valid `user_guid`; a transfer's `device.paired` without them is a malformed answer, which the app refuses and drops before storing or sending anything, ending as "The move stopped on this phone" (the app's existing title for a transfer session that ended; the body for this case is set in the app plans). The vault has by then moved and the old phone is out, so the member recovers where the release offers recovery and the credential backup is on, and otherwise starts over. The warning above is not shown |
| Onboarding | Sign-in flow | Scan the setup QR from the account portal, or type its short code with the account's email (no sign-in in the app, VAULT-MESSAGING 0.15.0 §11.12) → confirm the account (`email_hint`) → enroll vault (PIN, credential password) → first connection guide |

**History** (0.1.11, owner decision of 2026-10-07). The member's audit
log, as the vault keeps it (VAULT-MESSAGING §10.9), read-only: nothing on
the screen changes or deletes an entry.

- **List.** Rows newest first: an icon and label per kind (from the
  app's string resources; an unknown kind shows the kind itself), the
  connection's "First Last", the device's or the item's name where the
  entry refers to one (resolved from the app's caches; a removed one
  shows "Removed connection" / "Removed device" / "Deleted item"), and
  the time. The device (0.1.27) is any entry's `device_id`, since
  VAULT-MESSAGING 0.23.2 also on `vault.unlocked` and a device's
  `vault.locked`: its name from `device.list` (read when History opens
  and when it is shown again; without an answer no device is named),
  after the item and connection names on the row's second line, which
  is the category's name only when the entry names none of the three. Infinite scroll: `audit.list` with `limit` 50 and
  `before_seq` = the previous page's `next_before_seq`; no
  `next_before_seq` is the end of the log ("Start of your history"). A
  page with `partial: true` (a search that ran out of its scan budget)
  may hold few or no entries: the app keeps loading with the cursor
  while the list is short of the screen, and shows "Searching older
  entries…" until it has a full page or the end.
- **Search.** A search field in the top bar sends `q` (trimmed, NFC,
  at most 128 bytes; the field stops there) after a 300 ms pause, and
  restarts the list. The vault matches the kind and the current names
  of the connection, device and item (§10.9); the hint text says so:
  "Search by name or event". It does not search the app's own labels,
  which may be translated: searching "unlocked" finds
  `vault.unlocked`, searching a translated label may not.
- **Filters** (chips under the search field, combined with each other
  and with the search):
  - **Category**, one at a time ("All" by default), sent as `kinds`
    prefixes:

    | Category | Identifier (0.1.17) | `kinds` prefixes |
    |---|---|---|
    | Unlocks and daily checks (0.1.52; was "Unlocks and owner checks") | `unlocks` | `vault`, `owner_check` |
    | Security | `security` | `credential`, `identity`, `recovery`, `audit` (0.1.17: `audit.exported`, a History export) |
    | Devices | `devices` | `device`, `approval` |
    | Connections | `connections` | `connection`, `intro`, `profile` |
    | Messages and calls | `messages` | `message`, `call` |
    | Vault (items, sharing, wallet) | `vault` | `item`, `tag`, `share`, `grant`, `critical-secret`, `wallet` |
    | Agents | `agents` | `leash`, `action` |
    | Location | `location` | `location` |
    | Account and settings | `account` | `account`, `settings` |
    | Blocked and dropped | `dropped` | `drop` |

    The identifier is the category's stable name in an export file
    (below); it is never translated. An entry whose kind falls in no
    category has the identifier `other`.

    Every audit kind of §10.9 falls in exactly one category (blocks are
    `connection.blocked` / `.unblocked`, so under Connections). A kind
    a newer vault adds outside these prefixes appears under "All" only.
  - **Connection**: pick one from the connection list; sent as
    `connection_id` (`audit.list`; the connection's detail screen opens
    the same History screen with it preset, using
    `connection.audit.list`).
  - **Date range**: presets (today, last 7 days, last 30 days) and a
    custom range from the date picker, sent as `since` (the start of
    the first day, local time, as RFC 3339 with offset) and `until`
    (the start of the day after the last).
- **Entry detail** (tap a row): the label and kind, the exact time,
  the connection (opens it, if it still exists), the device (0.1.27:
  its name, "Removed device" once unlisted, "(this phone)" when it is
  this app's own `device_id`, then the id as **Device ID**), the item
  (opens it, if it still exists and is not critical; a critical item
  opens only with the credential password as elsewhere), `direction`,
  `ref` (copyable), `seq` and the entry's `hash`. Nothing in the detail
  is editable.
- **Integrity.** Unfiltered pages chain (`prev` = the next older
  entry's `hash`); the app checks the chain where pages are contiguous
  and keeps its anchor as VAULT-MESSAGING §10.9 says (an
  `after_seq` read from the anchor in the background, never from a
  filtered list). A log that does not extend the anchor shows a red
  banner "Your vault's history does not match what this phone saw
  before" at the top of History and in Settings → Security; filtered and
  searched lists are not chain-checked.
- **States.** Empty log: "No history yet". No results: "Nothing
  matches" with "Clear filters". While held or due (§3.6), History is
  gated like every vault screen.
- **Export** (0.1.17, owner decisions of 2026-10-08; VAULT-MESSAGING
  0.22.0 §10.9 History export). History's top bar has a ⋯ menu with
  **Export…**, also on a connection's History. It exports what the list
  shows: the current category, connection, date range and search, never
  more. Only the app offers it (VettID desktops do not, in this version).
  1. **Confirm sheet.** On opening, the app sends the preview
     (`audit.export{dry_run: true}` with the list's filters) and shows
     "40 entries, 1 Oct 2026 – 8 Oct 2026" (the count, and the dates of
     `oldest_at` and `newest_at` in local time), the filters in words,
     the format choice **CSV** ("for a spreadsheet") or **JSON** ("for
     checking against your vault"; neither is preselected), and the
     notice: "The file is not encrypted. Anyone who
     gets it can see who you connected with, your devices and item
     names, and when. It holds no item values, passwords or messages."
     With `count` 0: "Nothing to export" and no Continue. While a
     credential alarm is open the preview is refused
     (`credential_frozen` / `rotation_required`) and the sheet says so
     (below), with no Continue. With `more`:
     "Only the newest 10,000 of the matching entries can be exported.
     Narrow the dates to export older ones", with Continue still
     offered for the newest 10,000.
  2. **PIN.** Continue asks for the **vault PIN** (not the credential
     password, not the biometric app lock), on its own step, and sends
     `audit.export` with the same filters, the format, the preview's
     `upto_seq` and the PIN sealed to a UTK (topping the pool up first
     if it is empty). `bad_pin`: "Wrong PIN" (it counts only in the
     vault's PIN backoff, not as a failed owner check);
     `credential_frozen` / `rotation_required`: "Export is not
     available while a credential alarm is open", with a link to the
     alarm; `backoff`: the countdown; `not_found`: "Nothing to export"
     (the entries are gone); `owner_check_required`: the owner-check
     screen. (0.1.120; as on iOS from the app version with vettid-ios
     #209, in review; Android to follow)
     `bad_request` is the request's own fault and shows the vault's
     code; only `unsupported_type` says the vault release is too old
     (Android today shows "old vault" for `bad_request` too).
  3. **Reading.** A progress sheet ("Preparing 40 entries…") pages
     `audit.list` with `limit` 100 from `before_seq` = `upto_seq` + 1
     with the same filters, keeps the first `count` entries, and
     resolves the names as the list does. The entries are held in
     memory only. Cancel drops them; the `audit.exported` entry stays
     (the vault recorded the authorised export).
  4. **Saving.** The system's "Save to…" dialog (Storage Access
     Framework, `ACTION_CREATE_DOCUMENT`, MIME `text/csv` or
     `application/json`), suggested name
     `vettid-history-<YYYYMMDD>-<HHMMSS>.<csv|json>` (UTC). The app
     writes straight to the chosen document through its stream: no
     copy in shared storage, the gallery, the cache or the clipboard,
     no upload, no share sheet. A dismissed dialog discards the data.
     After saving: "History exported" with the count; fewer entries
     than authorised (the log's retention dropped old ones meanwhile):
     "38 of 40 entries exported; 2 older entries were removed by your
     vault's history limit meanwhile".
  - **Writers**: CSV and JSON exactly as VAULT-MESSAGING §10.9 defines
    them (columns, quoting, the byte order mark for CSV, the apostrophe
    before `=`, `+`, `-`, `@`, tab and CR, `hash` in hex in CSV;
    the JSON header and entries with `prev` and `hash`); unit tests
    recompute the hash chain of a JSON export.
  - The new entry `audit.exported` shows in History under Security as
    "History exported" with its format and count from `ref`.

**Notifications** (0.1.23; the owner's answers of 2026-10-09 in §9).
The vault's **feed** (VAULT-MESSAGING §10.9): the owner's
activity list, with read and archive state shared by the owner's
devices. "Notifications" in everything the member sees; "feed" in the
specifications, the code and this plan's technical text (as Vault and
item, above).

*Today.* The app already has the transport: `VaultApi.feedList`,
`feedGet`, `feedUpdate`, `feedDelete`, the `feedEvents` flow and the
`FeedItem` and `FeedPage` models (`:core:vault`). Only
`OwnerCheckManager` uses them, for the `owner_check.*` notices of the
shell's gate (§6 Owner check); 0.1.22's notices (paused asks, rate
limits) show only on the connection page and in Approvals. There is no
feed repository and no screen.

1. **Where it lives.**
   - A **bell** (`Notifications` outlined) in the top bar of every drawer
     screen (Messages, Connections, Approvals, Vault, History, Settings,
     Help), between search and the avatar, with the existing
     `CountBadge`: the number of `active` (unread) items, "99+" above 99;
     no badge at 0. Detail screens have no bell.
   - An urgent unread item (`credential.alarm`, `owner_check.locked`)
     turns the badge red (the error colour); otherwise it is gold.
   - No drawer entry (§9 question 1). (0.1.89) What waits for a decision
     has a separate indicator beside the bell (§4 "The approvals
     indicator"). Approvals keeps its own badge:
     Approvals is the to-do list (what waits for a decision), Notifications
     the record of what happened, so an ask is in both.
2. **Repository** (`:core:data`, `FeedManager`, the pattern of
   `ItemsManager`): a `StateFlow` of the items by `item_id`, the cursor
   (the highest `seq` applied) and a load state; one per open vault.
   - **Open** (unlock, app start with the vault open, a passed owner
     check): `feed.list{after_seq: 0, limit: 500}`, repeated with
     `after_seq` = the last item's `seq` until a page is shorter than the
     limit; items with `status: "deleted"` are dropped; the cursor is the
     response `seq`. This reads the whole feed (at most 1,000 live items,
     §10.9) and its state in one pass; `feed.list` without `after_seq`
     has no cursor for older pages (§9 question 7).
   - **Live**: `feed.event` (a new item) is upserted. `sync.event`
     `feed.updated` / `feed.deleted` (another device read, archived or
     deleted an item; a batch's `count` changed, §10.4.1) and any
     `feed.event` whose `seq` is not cursor + 1 trigger a **catch-up**:
     `feed.list{after_seq: cursor}`, paged as above, coalesced (one in
     flight, one queued); each returned item replaces the cached one,
     `deleted` removes it. The app's own `feed.update` / `feed.delete`
     apply the response at once (the vault sends no `sync.event` to the
     sender, §10.1).
   - **Return to the foreground** and a relay **reconnect**: a catch-up.
   - **Retention**: items older than `feed.retention_days` (§10.8,
     default 30) are dropped locally as well (§9 question 7).
   - **Clear**: on lock, on entering `held` or `due`, on a wipe, and with
     the process; the next open reads again (below, 7).
3. **The list.** Newest first by `at` (not by `seq`, which changes at
   every read; a batch keeps its first ask's `at`).
   - **Needs attention** at the top: unread items of priority `urgent`,
     newest first, each on the error container colour with a red leading
     bar; reading one moves it to its day.
   - **Day groups** below, by `at` in local time: Today, Yesterday, then
     the date ("Mon 5 Oct"; with the year when not the current one).
   - **Row**: the kind's icon in its History category colour (0.1.22),
     the connection's tile instead where the item names a connection
     ("First Last", or "Removed connection"); a title from the kind (2,
     below) and a second line (the device's or item's name, or the
     batch's "3 things"); the time; a gold dot while unread. Unread
     rows bold, read rows regular. Priority: `urgent` as above; `high`
     an amber icon tile and "Important" for screen readers; `normal`
     plain; `low` the secondary text colour.
     **Second line length** (0.1.56): a row of priority `urgent` shows
     up to 3 lines of its second line, in Needs attention and in its
     day; every other row shows 1 line. A longer second line is cut
     with an ellipsis, never reworded; the detail sheet (4) shows it in
     full.
   - **Filter chip** bottom-left (the design language's floating chip,
     §3): **Unread** (`status: "active"`). The ⋯ menu: **Mark all as
     read**, **Archived**.
   - **Swipe** (each also a screen-reader custom action and in the row's
     long-press menu): end-to-start **Archive** (`feed.update{status:
     "archived"}`) with an **Undo** snackbar that restores the previous
     status (`active` or `read`); start-to-end **Mark as read** /
     **Mark as unread** (`read` ↔ `active`).
   - **Archived** view (from ⋯): the archived items, the same rows;
     swipe **Move to Notifications** (`status: "read"`) and **Delete**
     (`feed.delete`, confirmed: "Delete this notification on all your
     devices?"; for a batch's item: "Later requests from <First> will
     start a new notification", §10.4.1, 0.23.1). Nothing is deleted
     from the main list (§9 question 5).
   - **Mark all as read**: `feed.update{status: "read"}` for each
     `active` item, at most 4 in flight, the count falling as they
     land; there is no bulk type (§9 question 4).
   - **Viewing marks read** (0.1.26, owner feedback of 2026-10-10):
     while the screen is in view (resumed), every unread item that is
     not `urgent` is marked read, without waiting for the answers and
     past the screen's end, the 4 in flight shared with Mark all as
     read: those unread when the screen comes into view and those that
     arrive while it is in view (an item not seen before; not one
     another device marked unread meanwhile). The bell's count falls
     with them. **Urgent** items (Needs attention) stay unread, and the
     badge red, until tapped or marked read: a security alarm never
     goes by a glance. The items read by viewing keep the gold dot and
     the bold text, and stay under the Unread chip, until the member
     leaves the screen (stopped: back, a target opened, the app in the
     background); on return they show as read. Each item is marked read
     by viewing at most once while the screen lives: one the member
     marks unread (swipe), or that another device marks unread while
     the screen is in view, stays unread. On a row still dotted after
     viewing, the swipe reads Mark as read and only takes the dot away.
     The Archived view marks nothing. `feed.updated` on other devices
     as for any read; their system notifications are cancelled (9).
   - **Empty states**: "No notifications" / "Nothing unread" (with
     "✕ Clear" for the chip, 0.1.21) / "Nothing archived".
4. **Tapping an item** marks it read (`feed.update{status: "read"}`, not
   waiting for the answer) and opens its target. When the target is gone
   (a removed connection, a deleted item, an ask already decided or
   expired), a **detail sheet** opens instead: the label, the exact
   time, the connection, device or item as History resolves them, and
   "This is no longer waiting" for an ask. The sheet always shows,
   under the label, the item's full second line (the same text as the
   row's second line, never cut) for every kind that has one (0.1.56).
   Unknown kinds (a newer vault) show the kind itself with a generic
   icon and open the sheet; they are never hidden. Deciding an ask in Approvals also marks its feed item
   read (matched by kind and `ref`; §9 question 2).

   | Kind (§10.9) | Label (en) | Opens |
   |---|---|---|
   | `connection.request` | "<First Last> wants to connect" | Approvals: the request (`ref` = `pending_id`) |
   | `connection.request.peer_declined` | "<First Last> did not accept your request" | The connection (`connection_id`), else Connections |
   | `connection.added` | "You are now connected with <First Last>" | The connection |
   | `connection.removed` | "<First Last> was removed" | Detail sheet |
   | `connection.stale` | "<First Last> has not been reachable" | The connection |
   | `connection.asks_paused` | "<First>'s requests are paused" (§10.4.1) | The connection, its requests (Resume, remove) |
   | `connection.authenticate.requested` | "<First Last> asks you to confirm it is you" | Approvals: the challenge |
   | `message.received` | "New message from <First Last>" | The conversation |
   | `call.missed` | "Missed call from <First Last>" | The conversation (calls come later, §6) |
   | `grant.request` | "<First> asks for <item>"; with `count`: "<First> asks for N things" | Approvals: the request, or the batch's entry (0.1.22) |
   | `grant.shared` | "<First> shared <item> with you" | The connection's "Shared with you" |
   | `grant.revoked` | "<First> stopped sharing <item>" | The connection's "Shared with you" |
   | `share.pending` | "Your <tag> rule for <First> needs a decision" | Approvals: the share decision (`ref` = `rule_id`) |
   | `share.rate_limited` | "<First> reached the limit of your <tag> rule" (§10.12) | The rule's editor (`ref` = `rule_id`) |
   | `critical-secret.use.request` | "<First> asks to use <item>" | Approvals: the use (credential password there) |
   | `item.revealed` | "<item> was revealed" | The item (a critical item asks for the credential password, as elsewhere) |
   | `device.pair.pending`, `device.paired`, `device.unlinked`, `device.transferred`, `device.replaced` | "A device asks to pair" / "<device> was paired" / "<device> was removed" / "Your vault moved to this phone" / "Your vault moved to a new phone" | Settings → Vault (devices); 0.1.53: the pairing, the device and the list in §4 "Devices & agents" |
   | `device.session.pending`, `approval.pending` | "<device> asks for access" / "<device> asks to approve a request" | Approvals |
   | `credential.alarm` (urgent) | "Your credential was used somewhere else" | The alarm screen (as the shell's banner) |
   | `credential.password_failed` | "Wrong credential password entered" | History, Security |
   | `credential.rotated`, `credential.reset` | "Your credential was renewed" / "Your credential was reset" | Settings → Security → Credential |
   | `owner_check.failed` (high) | "A daily check failed: wrong PIN" / "…wrong password" (`ref`) | Settings → Security (the check) |
   | `owner_check.locked` (urgent) | "Your vault locked after 10 failed checks" | Settings → Security |
   | `owner_check.hold_changed` (high) | "Hold turned off until <date>" / "Hold turned on" / "Hold back on" (`ref`) | Settings → Security (the hold) |
   | `device.secret_renewed`, `recovery.completed`, `recovery.attempt`, `recovery.change_required`, `recovery.counter_unavailable`, `identity.rotation_failed`, `identity.rotate_conflict`, `leash.item.run`, `leash.item.proxy` | as §4 "Event titles" (0.1.52) | Detail sheet |
   | `vault.pin_changed`, `credential.recovered`, `recovery.device_paired` | not listed and no notification (§4 "Event titles", de-duplication; 0.1.52) | — |
   | `guide` | the item's `title`; `body` in the sheet | Detail sheet |
   | `leash.*`, `action.request`, `intro.request`, `location.shared`, `location.request`, `wallet.signed` | from the app's strings, as History | Detail sheet: "Not available in this version of the app" (agents, shared actions, introductions, location and wallet come later, §6; their asks expire as their sections say). 0.1.42: `wallet.signed` opens the transaction from W1, `location.shared` the connection and `location.request` Approvals from L1 (§4 "Wallet, presence, location and video") |

   Names come from the app's caches as in History (§4 History);
   `<item>` is the item's name, never a value; `<tag>` names the rule by
   its tag (0.1.22). The labels live in string resources.
5. **Batches** (§10.4.1). An item with `count` is one row and one
   Approvals entry; a later ask of the batch updates the row's count in
   place (catch-up), without moving it, and leaves its read state as the
   member set it (0.23.1).
6. **Owner-check notices.** The shell's gate keeps its `owner_check.*`
   banner (§6 Owner check, 8); the items are also in the list. Closing
   the banner marks them read, as today, and reading them in the list
   closes the banner (one source: `FeedManager`; `OwnerCheckManager`
   reads the notices from it instead of its own `feed.event` handler).
7. **While held or due** (VAULT-MESSAGING §3.6.3, §3.6.5). The vault
   sends no `feed.event` and no `sync.event` (except the clone alarm),
   and the app MUST NOT show cached feed content: the feed is cleared
   on entering the hold, the bell is not shown, and the held screen
   shows only the `vault.held` counts (`other` covers what would have
   been feed items). The credential alarm's `feed.event`, which does
   arrive while held, opens the alarm path (allowed while held) but is
   not listed. After the check: a full read (2, Open), never replayed
   events; the bell then counts what arrived. (0.1.132; owner decisions
   of 2026-11-15) **The one exception, waiting asks.** When a passed
   check ends the held or due state, except the check an unlock makes
   (an unlock replays nothing, also one that passes the check in the
   same step; a later, separate check after an unlock whose own check
   did not pass does replay), each ask still waiting of exactly these
   kinds and no other is notified once:
   `connection.authenticate.requested` (of any purpose: sign-in,
   approval, none; an unknown `purpose` counts as none),
   `device.session.pending` and `approval.pending`. "Still waiting"
   means active in the feed (not read, archived or deleted: an item
   read in Notifications but not decided is left out) and listed in
   the `pending.list` answer read after the check with its `exp` not
   passed. The first successful `pending.list` read (all pages) after
   the check counts; if none succeeds before the next lock, or the
   vault answers `unsupported_type`, nothing is replayed. A restart
   between the check and that read drops the replay (memory only); one
   during the hold does not matter, since nothing from before the hold
   is needed. "Once" means once per passed check, one notification per
   item under its `item_id`: any notification still posted for that
   item is first removed, and then it is posted as a new arrival, with
   its channel's sound, in the public version on the phone's lock
   screen as for every notification (Notification modes, Content). An
   ask that arrived as a live event during those reads is not notified
   a second time. The replay itself adds no snackbar; Approvals
   indicator 7 applies as before.
   **Pairings are left out** (`device.pair.pending`): they cannot be
   approved while held or due and time out; the vault does not list
   them yet (kind `pairing` of `pending.list` is specified in
   VAULT-MESSAGING §10.4.2 but not built in the vault), and deciding one does
   not mark its feed item, so the phone cannot tell one still waiting
   from one already done; a pairing this phone started is ended by the
   hold. A later change to this plan adds them once the vault lists
   them.
8. **The release banner** (0.1.19) **stays separate.** Releases are not
   feed items (§10.9's kinds; the app learns of a release from the
   manifest and `sync.event{vault.release}`, §11.10.6), so the
   Notifications screen does not list them, and the "Vault updates"
   channel (`vault_updates_v2`) keeps its one notification per release
   (§9 question 6).
   The credential-alarm and pending-deletion banners stay as they are.
9. **System notifications** (0.1.23, owner answer to question 3):
   feed items raise Android notifications through the member's
   notification mode (§4 Notification modes, Mapping): one per item,
   one per batch, never one per ask of a batch in progress (§10.4.1, a
   MUST), cancelled when the item is read, archived or deleted on any
   device. Opening a notification marks its item read and opens the
   item's target (4).
10. **Privacy.** Nothing from the feed is kept outside an open vault,
    the same as item metadata: the items, the cursor and the counts are
    in memory only (no Room table, no file, no DataStore, no
    `SavedStateHandle` beyond an `item_id`), cleared as in 2; nothing
    from the feed goes to logs or crash reports (kinds and `seq` in
    debug logs only, never names, titles or bodies); system
    notifications follow §4 Notification modes, Content.
11. **Tests.**
    - Unit (`FeedManager`, fake `VaultApi`): the paged open read and its
      cursor; `deleted` dropped; `feed.event` upsert; a `seq` gap and
      `feed.updated` / `feed.deleted` each cause one coalesced catch-up;
      a batch's `count` update keeps the status; the own `feed.update`
      applied from the response; retention; clear on lock, held, due and
      wipe; the unread count; Mark all as read with an error midway;
      viewed items marked read except urgent ones (0.1.26); (0.1.132)
      the waiting-asks replay: each of the three kinds still waiting
      notified once after a passed check, and not an expired, decided,
      read, archived or unlisted one, a pairing, another kind, one that
      already arrived during the reads, nor anything at an unlock (also
      one that passes the check), after a lock during the reads,
      without a successful `pending.list` read, nor after a restart
      between the check and its read; an unlock whose check fails
      followed by a separate passed check replays. After a hold only
      challenges can be waiting (session requests and held approvals
      are dropped when the hold begins); those two kinds replay only
      after the due state.
    - Unit (ViewModel, 0.1.26): viewing marks the unread non-urgent
      items read, urgent ones kept; arrivals in view marked, not while
      paused; the dots and the Unread chip kept until leaving; an item
      marked unread (here or on another device) not marked again; the
      Archived view marks nothing.
    - Unit (labels and targets): every kind of §10.9 has a label, an
      icon, a category colour and a target; an unknown kind falls back;
      a missing connection, device or item resolves to "Removed …" or
      "Deleted item" and the sheet.
    - Compose UI: the bell and badge (0, 1, 99+, red for urgent);
      Needs attention, day groups, unread and read styles, the four
      priorities; swipe archive and Undo, mark read and unread; the
      Archived view and confirmed delete; the Unread chip and "✕ Clear";
      the empty states; TalkBack custom actions; both themes, AA.
    - Screen catalog (debug tools): each state above, plus a batch and an
      unknown kind.
    - Instrumented, dev stack: a `vaultctl` peer's connection request and
      grant request show live with the bell; a desktop (`vaultctl`)
      reads and archives and the phone follows; a batch of three asks is
      one row with count 3; the vault driven past its deadline (the
      injectable clock) clears the list and shows only counts, and after
      the check the list holds what arrived; lock and unlock re-read it.
    - Privacy: after a lock, the app's files and databases hold no
      `item_id`, kind, name or `seq` of a feed item (a test that scans
      the app's data directory, as for item metadata).
    - Manual: the test phones (Pixel 10 Pro, Pixel 7) against staging.

**Notification modes** (0.1.23; owner answer of 2026-10-09 to
Notifications question 3, D7). "I'd like to get the current app working
with notifications via a service on the phone … the ability to enable
service based notifications (more private) or Google push based
notifications or disable notifications (not recommended)." Settings →
App → **Notifications** replaces today's line "Messages arrive while
VettID is open. Push comes later." (the app today collects only while
its process runs; nothing keeps it running in the background).

1. **The setting.** One choice, "How notifications reach this phone":
   - **On-phone service** — "Recommended. Most private: your phone keeps
     its own connection, and no Google or VettID push service is
     involved. Uses a little more battery." **The default for new
     installs**, and for the update to this version.
   - **Google push** — "Uses Google's push service to wake VettID. Google
     learns only that VettID was woken, never who or what." Shown
     disabled with **"Not available yet"** until the build has FCM
     configuration and the vault answers `push.register` (below; 0.1.32:
     disabled only in a build without the configuration. When it is the
     vault that answers `unavailable`, the choice can be made and stays
     selected, with "Not available yet" under it, 4); with
     **"Needs Google Play services, which this phone does not have"**
     when they are missing (GrapheneOS without sandboxed Play, for
     example); "Google Play services need an update" when outdated.
     (0.1.34) In the `foss` distribution (4) it is shown disabled, not
     hidden, with **"Not available in this build of VettID, which
     contains no Google software."**
   - **Off** — "Not recommended. You see messages, requests, calls and
     security alarms only when you open VettID." Choosing it asks to
     confirm with the same text.

   Under the choice: a **status line** (Connected; Waiting for network;
   Your vault is locked: notifications resume after you unlock it; Daily
   check due; Notifications are blocked in Android settings, with a
   button to them; Battery optimisation may delay notifications, with
   "Allow in background"), **Show in notifications** (Content, below)
   and **Notification categories** (the system's channel settings).
   The mode is a device preference (DataStore), not a vault setting:
   it describes this phone. Changing it stops the old path first (the
   service, or `push.unregister`) and then starts the new one, with one
   exception (0.1.32, so that this plan and PUSH-GATEWAY §11.1 say the
   same): **to Google push**, the app registers first and the on-phone
   service keeps running until the vault answers that it holds the
   registration (`push` `active`), then stops, so no notification falls
   into a gap. **From Google push to the service**, `push.unregister` is
   started first and the service then starts without waiting for its
   answer. **To Off**, both stop. When the vault cannot be told now
   (locked, no network), the app deletes its token all the same and
   sends `push.unregister` when the vault next opens on this phone; a
   wake that still arrives for a registration the phone no longer wants
   collects nothing and drops it.
2. **Permission.** POST_NOTIFICATIONS (Android 13+) is asked when a mode
   other than Off is chosen, and on first start in the default mode
   after the onboarding's last step ("Allow VettID to notify you about
   messages, requests and security alarms"); 0.1.19's first-banner ask
   then finds it decided. Refused: the mode stays, the status line says
   "blocked", and the system settings are one tap away once Android no
   longer asks. With the permission refused the service still runs (Android 13+ then shows its notification only in the
   task manager), so the app is current when opened.
3. **(a) On-phone service.** A foreground service (`VaultConnectionService`
   in `:core:notify`) keeps the app's own relay connection as
   PUSH-GATEWAY §11 "Devices without push" describes: the
   `MailboxCollector` the app already uses (RELAY-PROTOCOL §6: WebSocket,
   long-poll fallback) runs in the service instead of only while the
   app is open; messages are decrypted on the phone with the device's
   session keys, acked after persist as today (§8.3), and turned into
   local notifications (Mapping, below). No wake_ref, no gateway, no
   Google: the relay sees only this device's usual collects.
   - **Foreground-service type.** `specialUse` with the
     `PROPERTY_SPECIAL_USE_FGS_SUBTYPE` "Keeps the user's own end-to-end
     encrypted message connection open to show notifications on
     devices without a push service", and the Play Console declaration
     (description and video). Not `dataSync`: Android 15 limits it to 6
     hours a day and forbids starting it from `BOOT_COMPLETED`. Not
     `remoteMessaging`: it is for continuing a messaging task on another
     device, which this is not, and Play reviews it against that use.
     `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_SPECIAL_USE` in the
     manifest. To be confirmed against the Play policy at the time of
     submission (§9 question 11).
   - **Its notification** (required by Android): on the "Connection"
     channel, importance MIN (no icon in the status bar, collapsed at
     the bottom of the shade), not dismissible on Android < 14 (14+ lets
     the member swipe it away; the service keeps running): "VettID is
     connected" / "Waiting for network" / "Vault locked". The tap opens
     Settings → App → Notifications. It never names a connection.
   - **Start.** When the mode is chosen; at process start
     (`Application.onCreate`) when the app has a vault and the mode is
     the service; on `BOOT_COMPLETED` (`RECEIVE_BOOT_COMPLETED`; sent after
     the member first unlocks the phone, when the credential-encrypted
     storage holding the device state is readable; no direct-boot
     receiver); on
     `MY_PACKAGE_REPLACED` (after an app update). These broadcasts are
     exemptions from Android 12's background-start limit. Not started
     on a phone without an enrolled vault, or after a wipe.
   - **Connection and backoff.** One connection for the process (the
     app's screens use the service's collector while it runs). On a
     drop: reconnect with exponential backoff and full jitter, 1 s
     doubling to 5 minutes; reset after 5 minutes connected; an
     immediate retry when `ConnectivityManager` reports a validated
     network, and none while there is none. Relay `429` follows its
     `retry_after`. Token or address changes (`relay.token.issued`,
     `relay.address.update`) are handled as when open.
   - **Battery and Doze.** The WebSocket idles between frames; the
     service holds no wake lock beyond handling a batch (at most 10 s
     per batch). In Doze, Android suspends network access for apps not
     exempt from battery optimisation, so delivery can wait for a
     maintenance window: the status line offers "Allow in background"
     (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`, no special
     permission; Play restricts `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`)
     and explains the delay without it. On return to the foreground the
     app collects at once as today, so nothing is lost, only late.
   - **Vault locked** (VAULT-MESSAGING §12.1). A locked vault collects,
     deposits and wakes nothing: nothing new reaches the device's
     mailbox, so the service has nothing to show. On `vault.locking` (unless the
     member locked it on this phone) it posts "Your vault is locked. You won't be notified until you unlock
     it" (Security channel, one at a time) and its own notification says
     "Vault locked". Locks that send no `vault.locking` (an unsignalled
     enclave restart, a lost lease, §12.3) are found by
     `GET /api/vault/status` (MEMBER-API, signed by the app key) at
     every reconnect and at most every 60 minutes while the relay
     brings nothing. While locked the service keeps no relay
     connection open (a status read each 60 minutes only); after an
     unlock in the app it reconnects. What a locked vault's phone can
     still decrypt: only messages the vault deposited before it locked
     and the device has not yet collected; they are collected and
     notified as usual.
   - **Vault held or due** (§3.6.3). The vault keeps running but sends
     this device only `vault.held` (the counts), `vault.locking`,
     `credential.alarm` (with its `feed.event` and `sync.event`),
     `device.transfer.pending`, `device.unlinked`, and the token,
     address, rotation and handshake messages; no `feed.event`,
     `message.new` or other `sync.event`. The service shows one "Daily
     check due" notification on the Daily check channel with the counts
     only ("3 messages and 1 request are waiting"; never names), updated
     in place as `vault.held` arrives (at most every 10 minutes after
     the first change, §3.6.3), and the credential alarm on the Security
     channel. When the counts are unknown (§3.6.5, 0.19.0): "Something
     may be waiting", never "nothing new". On entering the hold it
     cancels the notifications that carry names (Content). The 1-hour
     early warning (§6 Owner check, 5) is a local notification on the
     same channel, scheduled by `AlarmManager` from the known deadline
     (inexact; no exact-alarm permission). After the check the app
     catches up (§6 Owner check, 4) and normal notifications resume;
     nothing missed is replayed as notifications, the bell counts it,
     except each ask still waiting of the three kinds of
     Notifications 7 (0.1.132), notified once when a passed check, not
     an unlock's own, ends the held or due state.
4. **(b) Google push (FCM)** (PUSH-GATEWAY 0.4.2; VAULT-MESSAGING
   0.24.1 §14, 0.1.29, 0.1.30, 0.1.32). Contentless wakes:
   the app's FCM token goes to its vault over the end-to-end session
   (`push.register{platform: "fcm", token, app_id}`, `app_id` the
   application id of the build), the vault registers it with the
   gateway, keeps only the gateway's sealed wake blob (never the
   token), and later triggers `notify` wakes (VAULT-MESSAGING §14.2); the
   gateway sends a high-priority FCM data message with no content; the
   app's `FirebaseMessagingService` then collects from the relay and
   decrypts as in (a), and posts the same notifications, with no
   persistent service. A wake gives up to about 20 s of execution; a longer
   collect runs as expedited `WorkManager` work (0.1.32: the app
   collects for at most 15 s of them, "A wake" below). Token rotation
   (`onNewToken`) and `push.token-needed` (the gateway reported the
   token gone; 0.1.29 spelled it `push.token_needed`) send `push.register` again; switching away from the
   mode sends `push.unregister`. A wipe or erase sends none (0.1.32;
   0.1.29 said it did): the vault has already erased the registration
   when it removed the app (a transfer or a recovery) or was deleted
   with it (VAULT-MESSAGING §14.1, §12.5), and the phone has no session
   left. The app deletes its FCM token, on the phone and at Google, and
   forgets what it remembered of the registration. The status line (1) reads the `push` state
   on the app's `device.list` entry: "Connected" while `active`
   (`last_result` `gateway_error`: "Push service not reachable, retrying"),
   and "Registering again" after `push.token-needed`; `unavailable`
   from `push.register` keeps "Not available yet" (0.1.32: under the
   choice, which stays selected; the vault is asked again when it next
   opens on this phone), `gateway_error`
   retries with backoff (1 minute doubling to 1 hour; 0.1.32: the
   vault's `retry_after` is used when it gives one, and a token the push
   service could not supply, or a request without an answer, is retried
   on the same schedule). `limit`
   (`push_registrations`: 20 answered registrations in 24 hours, refusals
   included) stops the retries for 24 hours; Settings → Notifications
   shows "Push unavailable, using the on-phone service", and the on-phone
   service (a) runs as the fallback meanwhile (owner decision
   2026-10-10, 0.1.30). Correctness
   never depends on a wake: the app collects at every foreground as
   now.
   - **The fallback beyond `limit`** (0.1.32; implemented in
     vettid-android #109; **approved by the owner 2026-10-11** with
     vettid.org #211: "good with your recommendations"). The decision of
     2026-10-10 names the on-phone service as the fallback for `limit`
     only. As implemented, it also runs while the phone has **no
     working registration for any other reason**: `unavailable`, another
     refusal (`bad_request`, `forbidden`, or a `push` state that is not
     `active`), and while `gateway_error` (or a missing token or
     answer) is being retried. Without it the member would get no
     notifications at all in those states, without having chosen Off.
     The status line says so: "Push unavailable, using the on-phone
     service" (`limit`, `unavailable`, a refusal) or "Push service not
     reachable, retrying" (retries). The service stops again as soon as
     the vault holds the registration. **The mode preference is never
     changed automatically**: the choice stays Google push.
     Privacy, plainly: the member chose Google push, and the fallback
     keeps the phone's own connection to the relay instead. That is the
     more private of the two paths (Google is not involved), so it
     reveals nothing new to anyone. Its cost is what the member did not
     choose: a little more battery and the service's "VettID is
     connected" notification, for as long as the fallback lasts.
     **Recommended: approve as implemented.** If refused, the app falls
     back for `limit` only and shows "Not available yet" or "Push
     service not reachable, retrying" with no notifications meanwhile.
   - **Google push chosen, the push service later unavailable on the
     phone** (0.1.32; **approved by the owner, 2026-10-11, and
     implemented**, vettid-android #112, 0.1.34). The choice can only
     be made while Google push is available, but it can stop being so
     afterwards: Google Play services disabled, removed or outdated, an
     update to a build without the Firebase options, or an update to
     the `foss` distribution (below; possible only where both
     distributions carry the same signing certificate, §7). Then the
     on-phone service runs as the fallback, as for `unavailable`, and
     **the mode preference is never changed**: the choice stays Google
     push. A registration the vault may still hold is dropped with
     `push.unregister`, at once if the vault is open, otherwise at its
     next open, so that the vault stops waking a phone that cannot be
     woken (a phone that never registered sends nothing); the local
     token is deleted. Registration resumes by itself when the provider
     is available again. The status line says "Google push is not
     available on this phone, using the on-phone service"; the note
     under the choice gives the reason ("Needs Google Play services…",
     "…need an update", "Not available yet", "Not available in this
     build of VettID…"). The app notices at a cold start and, while
     running, at the next phase change, registration status change or
     return to the foreground: there is no package-change broadcast to
     hear of it sooner.
   - **A wake** (0.1.32, as implemented). The push message's content is
     never read. The process's one mailbox collector does the work, as
     when the app is open (decrypt, persist, ack). The collect runs for
     at most **15 s** (0.1.29: "about 20 s", which is all Android
     gives); if it has not finished, it continues as expedited
     `WorkManager` work (needs a network, at most 3 minutes, one at a
     time, never retried, since the app collects at every start and
     foreground anyway). **"Finished" is a heuristic**: the relay
     answers a collect at once when messages wait, so the collect is
     taken as done when its long poll has been outstanding for 2.5 s
     and no read that the collected events started is still in flight
     (the feed's read, the held events below); checked every 250 ms. A
     process that cannot learn whether its vault is open (no network)
     hands over to the work at once.
   - **A lock met during a wake** (0.1.32). The vault wakes the phone
     for `vault.locking` (VAULT-MESSAGING §14.2). A process started by
     that wake never saw the vault open, so it has no open-to-locked
     change to react to: when `vault.locking` arrives during a wake, and
     the lock was not made on this phone, the app posts "Your vault is
     locked. You won't be notified until you unlock it" (Security
     channel), as the on-phone service does (3).
   - **Events collected before the vault is known to be open**
     (0.1.32). A process started by a wake collects its mailbox while it
     is still reading the vault's status. `feed.event`s that arrive
     meanwhile cannot notify yet (nothing is shown of a vault not known
     to be open), so they are **held in memory, at most 64** (the oldest
     dropped first) and notified once the vault is known to be open; if
     it turns out locked, or there is no vault any more, they are
     dropped. Nothing is written to disk.
   - **Plumbing now**: the setting, a `PushProvider` interface
     (`available()`, `token()`, `onWake`), the FCM provider behind it,
     and the registration path through the vault, written against
     VAULT-MESSAGING's `push.register` once it is specified (Protocol
     gaps, below); until then the provider reports "not available yet".
   - **FCM optional at build time** (recommended): no
     `google-services.json` and no Google Services Gradle plugin. The
     `firebase-messaging` library is a dependency of `:core:push-fcm`
     only; `FirebaseInitProvider` is removed from the merged manifest
     and auto-init is off; the provider initialises `FirebaseApp` at
     runtime from `FirebaseOptions` (application id, project id, API key,
     sender id) read from Gradle properties into `BuildConfig`, absent
     by default. No properties: the provider is "not available yet" and
     the app builds and runs as today (CI included). (0.1.32) The
     properties are **four per build type**:
     `vettidFcm<Type>ApplicationId`, `vettidFcm<Type>ProjectId`,
     `vettidFcm<Type>ApiKey` and `vettidFcm<Type>SenderId`, `<Type>`
     being `Debug`, `DevStack`, `Staging` or `Release`. **All four or
     none**: a partial set fails the build. In CI they are secrets
     exported as `ORG_GRADLE_PROJECT_<property>`. `checkReleaseApk` and
     `checkStagingApk` also fail if an APK carries the other
     environment's Firebase application id. Google Play
     services presence: `GoogleApiAvailability`. (0.1.34; §9 question 12;
     vettid-android #111) The app has **two distributions**, a
     `distribution` flavour dimension: `full` (Google Play and VettID's
     own releases) and `foss` (F-Droid), with the same application id,
     version and source. Of `foss` only `fossRelease` exists; debug,
     devStack and staging are `full` only, so nothing is built or
     tested twice. `:core:push-fcm` and WorkManager are `full` only
     (an F-Droid build deletes the module's directory before building);
     `foss` binds a provider that reports "not in this build" (1). The
     FOSS release build **must be reproducible**: the unsigned
     `fossRelease` APK is byte-identical across clean builds of the
     same commit with the same JDK (21), because F-Droid publishes the
     VettID-signed APK only if its own build is the same apart from the
     signature (§7). For that the release APK carries no VCS info, and
     no build carries the dependency metadata block. Checked by hand
     with two clean builds, not by CI.
   - **The build guard** (0.1.32). `check<Variant>PushManifest`, run by
     `checkReleaseApk` and `checkStagingApk`, reads the merged manifest
     and fails on anything of Firebase or Google beyond Messaging's: a
     Google component or Firebase registrar Messaging does not need
     (Analytics, Crashlytics, `FirebaseInitProvider`, …), a
     `com.google.*` permission other than
     `com.google.android.c2dm.permission.RECEIVE`, an advertising-id
     permission, or WorkManager's start-up initialiser. Google push adds
     two permissions to the app, `WAKE_LOCK` and that
     `c2dm.permission.RECEIVE`, and no other. `FirebaseInitProvider` and
     the WorkManager initializer are removed from the manifest
     (WorkManager starts on first use, which a build without the options
     never reaches). Automatic token creation
     (`firebase_messaging_auto_init_enabled`), Analytics collection
     (`firebase_analytics_collection_enabled`) and BigQuery export of
     delivery metrics (`delivery_metrics_exported_to_big_query_enabled`)
     must be `false`, so Google is first contacted when the member
     chooses Google push. The messaging service and Firebase's receiver
     are in every `full` build's manifest but **enabled only in a build
     that carries the options**; the guard fails on a mismatch either
     way. (0.1.34) **`checkFossReleaseApk`** fails if the `foss` release
     carries anything of Google. Four checks: the variant's resolved
     dependency graph, the APK's dex, the APK's file list and the
     merged manifest. None may show Firebase, Google Play services,
     datatransport, Play, ML Kit, install referrer, billing or
     `androidx.work`, and the manifest no `com.google.*` permission or
     component (nor a registrar, package query or intent action of
     Google's). One Google name is allowed in the dex: the string
     `com.google.android.gms.org.conscrypt`, which OkHttp carries to
     look for a TLS provider by reflection; it is no Google code.
   - Unavailable when Google Play services are missing (said in the UI,
     1), and until the gateway is deployed with FCM credentials (the
     owner has no FCM service account yet, §7).
5. **(c) Off.** No service, no registration. The app collects while
   open, as today. The Notifications screen and the bell work as
   always; the release notification (0.1.19) is still posted when the
   app learns of a release, since it is local. Settings shows the
   warning of 1 under the choice.
6. **Channels** (created at first start; names translated; the member
   can change each in Android settings). Android fixes a channel's sound
   and importance when it is created, so a change of either gives the
   channel a new id (the suffix goes up: `_v3`, and so on) and the old
   id is deleted with `deleteNotificationChannel`; every start deletes
   the ids of earlier versions first (0.1.71). Android keeps a record of
   deleted ids (Settings shows "N categories deleted", and recreating a
   deleted id brings back its old settings), so an earlier suffix is
   never reused; only staging installs will show the count:

   | Channel (id) | Importance | Sound | Carries |
   |---|---|---|---|
   | Messages (`messages_v2`) | High | `vettid_message` | New messages |
   | Requests (`requests_v2`) | High | `vettid_urgent` | Asks waiting for a decision (Approvals); removed when decided and at expiry (0.1.89, §4 "The approvals indicator", 9) |
   | Calls (`calls_v2`) | High | `vettid_ringtone` (looping, below) | Ringing (full-screen intent with the calls phase) and, later, the ongoing and outgoing call |
   | Missed calls (`missed_calls_v2`) | High | `vettid_message` | `call.missed` |
   | Security alarms (`security_v2`) | High, alarms marked urgent | `vettid_urgent` | The clone alarm, the ten-failure lock, failed checks, the vault locked, the vault moved |
   | Daily check (`owner_check_v2`) | High | `vettid_urgent` | The early warning and "check due" with the held counts |
   | Vault activity (`activity`) | Low (silent, in the shade) | none | Other feed items |
   | Vault updates (`vault_updates_v2`, 0.1.19) | Default | `vettid_general` | One per release; its text is the release's log summary when the log has it (0.1.31) |
   | Connection (`connection`) | Min | none | The service's own notification |

   **Sounds** (0.1.71, owner decision of 2026-10-23; the one home of
   this text, IOS-PLAN §6.7 and PUSH-GATEWAY refer to it). Four sounds,
   one motif (a rising fourth) in one glassy tone:
   `vettid_general` (1.36 s, D, soft, peak -3 dBFS), `vettid_message`
   (1.66 s, G, -2 dBFS), `vettid_urgent` (2.16 s, C, the motif twice,
   -1 dBFS) and `vettid_ringtone` (8.0 s, D, a seamless loop, -3 dBFS).
   The masters are 44.1 kHz 16-bit mono WAV, generated deterministically
   by `synth_family.py` (regenerating gives byte-identical files with
   numpy 2.5.4 and scipy 1.18.1, checked 2026-10-23); the masters and
   the script are the source of truth. The exports are committed as
   files: Android OGG Vorbis at about 96 kbps in
   `app/src/main/res/raw/*.ogg`, iOS CAF IMA4 bundled in the app. They
   live in vettid-android `tools/sounds/` (masters, script, a README
   with the export commands) and `res/raw/`; vettid-ios bundles the
   `.caf` files. **Licence: AGPL-3.0, the repositories' own licence**
   (this matters for the F-Droid build: no other terms). Channels
   other than `calls_v2` set their sound with `AudioAttributes`
   `USAGE_NOTIFICATION` and `CONTENT_TYPE_SONIFICATION`. The ringing
   notification of a call (CALLS-PLAN, a `CallStyle` notification on
   the `calls_v2` channel, self-managed through core-telecom) uses
   `vettid_ringtone` as that channel's sound with `AudioAttributes`
   `USAGE_NOTIFICATION_RINGTONE`, and loops it with `FLAG_INSISTENT`
   while it rings. Opening the notification shade also stops the sound
   (Android's rule for `FLAG_INSISTENT`); on answer the ringing
   notification is cancelled and the ongoing call is a new, silent
   notification. Every other notification on `calls_v2` (the ongoing and
   outgoing call) is posted with `setSilent(true)`, so only ringing
   plays the ringtone. The ringtone stops on answer, decline or timeout, and the
   system honours the ring volume and the ringer mode (silent: no
   sound; vibrate: vibration only; the channel enables vibration). The
   ringing notification sets `CATEGORY_CALL`. Under Do Not Disturb it
   rings only if the member allows calls from anyone, or allows VettID
   or the Calls channel as an exception; VettID callers are not phone
   contacts, so "starred contacts" and "contacts" do not let them
   through (to be checked in C3 on both test phones). Without the
   full-screen permission it rings, and loops, as a heads-up. (0.1.155,
   owner decision a, Ground Control #30147; to be built in
   vettid/vettid-android#519.) When Android cannot ring the call
   itself, the app plays `vettid_ringtone` only while it is in front;
   in the background it does not ring. Two cases: the member silenced
   the Calls channel (the notification still shows, silently, and the
   call can be answered from it); or notifications are off in Android's
   settings for VettID (no call notification appears; a member using
   VettID can still answer on its call screen, and a call that rings
   unanswered in the background is missed, shown when the app is next
   opened, the outcome CALLS-PLAN §2.1 gives for VettID's own mode Off).
   No new text. A missed
   call is posted on `missed_calls_v2` (owner decision of 2026-10-23),
   which plays `vettid_message` once. The sound is chosen on the phone
   from the notification's kind, never by the push (PUSH-GATEWAY §6,
   §11.1: the push carries no kind). Tests: each channel plays its sound
   on a physical phone; the ringtone loops and stops on answer and
   decline; with the ringer on vibrate a call only vibrates, and on
   silent it neither rings nor vibrates; `vettid_general` is audibly
   softer than `vettid_urgent`; after an upgrade from a build with the
   old ids, only the `_v2` channels, `activity` and `connection` are
   listed (Settings may show "6 categories deleted").

7. **Mapping** (feed kinds of VAULT-MESSAGING §10.9 and events; this
   replaces the earlier answer to question 3). Feed items are the one
   source of notifications, so read state stays shared: the
   notification's id is the item's `item_id`, a later `seq` updates it
   in place without sound (`setOnlyAlertOnce`), and `feed.updated` to
   `read` or `archived`, or `feed.deleted`, cancels it. Opening a
   conversation marks its `message.received` items read; deciding an
   ask marks its item read (question 2). Items of priority `low` and
   `guide` items never notify.

   | Notifies on | Feed kinds (and events) |
   |---|---|
   | Messages | `message.received` (text from `message.new` only with previews on) |
   | Requests | `connection.request`, `connection.authenticate.requested`, `grant.request` (a batch: one, "Sam asks for 3 things", updated), `share.pending`, `critical-secret.use.request`, `device.pair.pending`, `device.session.pending`, `approval.pending`; `action.request`, `intro.request`, `location.request` with "Open VettID on a newer version" until their phases |
   | Missed calls | `call.missed` |
   | Security alarms | `credential.alarm` (urgent; also while held), `owner_check.locked`, `owner_check.failed`, `owner_check.hold_changed`, `credential.password_failed`, `credential.reset`, `device.replaced`, `device.transferred`; (0.1.52, approved by the owner 2026-10-19) a failed `recovery.attempt` (`urgent`, `not_success` or a `ref` that does not read), `recovery.counter_unavailable`, `recovery.change_required`; (owner decision of 2026-10-20) a `rollback` closure's `urgent` item; (0.1.53, decision 16 of §4 "Devices & agents") `leash.agent.suspended`, `leash.referrals_limited`; the event `vault.locking` (Vault locked, 3) |
   | Daily check | the events `vault.held` and the early warning (3) |
   | Vault activity | `connection.added`, `connection.request.peer_declined`, `connection.asks_paused`, `connection.stale`, `connection.removed`, `grant.shared`, `grant.revoked`, `share.rate_limited`, `item.revealed`, `device.paired`, `device.unlinked`, `credential.rotated`, `leash.*` (0.1.53: except `leash.agent.suspended` and `leash.referrals_limited`), `location.shared`, `wallet.signed`; (0.1.52) `device.secret_renewed`, `recovery.completed`, any other `recovery.attempt`, `identity.rotation_failed`, `identity.rotate_conflict`; unknown kinds of priority `normal` or above |
   | none | priority `low`, `guide`; anything while the app is in the foreground on the Notifications screen or the item's own target (the bell and the screen show it) |

   A muted connection's asks create no item (§10.4.1), so they never
   notify.

   **(0.1.134) While the vault's release is checked** (owner rule 3,
   Ground Control #r60; vettid-android #392 and #407; owner decisions a,
   2026-11-18, Ground Control #13774; lead decisions #13781, #13821).
   **The release gate**: after every opening of the vault (an unlock, the
   end of setup, a start that finds it open), the app checks that the
   vault runs the current release. It is in one of three states:
   *checking* (the manifest is read and checked; a failed check stays
   *checking*: it is retried, and meanwhile the vault's features are
   paused); *behind* (the check is over and the vault is not current:
   "update required", only the update and the ways to leave it work); or
   *over* (the check is over and the vault is current). The app does not know until it is over whether
   anything depends on a release it shouldn't, so nothing notifies before:
   - **Held.** A `feed.event`, an arrival (a live event or a catch-up)
     and a waiting-asks replay (Notifications 7, 0.1.132) that come
     while *checking*, a failed check included, are held in memory,
     neither shown nor notified nor acted on: at most 64 events and 64
     arrivals, one held arrival per item (a newer one replaces it), the
     oldest dropped first when full. While *behind*, what is held stays
     held for the lift (the update done, or the vault found current); new
     events and arrivals are dropped, except a waiting-asks replay, which
     keeps its window until the lift. A lock, the owner check due or held, a wipe
     or a vault switch drops everything held.
   - **Not while the owner check gates.** Whenever the daily check is due
     or held, also during the release check, nothing new is held: it is
     dropped, as at any time while due or held (Notification modes 3,
     Notifications 7), so nothing missed while due or held notifies later.
   - **Released.** When the state becomes *over*, what was held comes
     once: every held arrival first, then every held event, each queue in
     order (so an arrival can come before an older event of another
     item). It waits for the feed's reads under way and for a loaded feed
     (one not loaded is read first); at the end of a failed check, or at the lift from *behind*, it waits
     for a full read. A live event never overtakes what is held. A read
     that fails and leaves the feed not loaded releases nothing and
     starts no read of its own, except as below; the next event starts
     one, so the feed never stalls and never loops. (0.1.136) An event
     or arrival that only waits for the feed's read (one that came while
     the feed was not loaded with nothing the check held ahead of it, as
     an event of a start no push caused, or one queued behind only such)
     is not held in this sense: a push wake that comes while the feed is
     not loaded does not wait behind it, and notifies its own copy as
     with nothing held, except behind an event of the push's own item as
     new as its copy or newer, which it waits for and is judged with.
     And with a push wake waiting in any of the queues (held by the
     check, behind what it held, behind a newer change of its own item,
     or a copy the opening already covered, kept for the list), a read
     that fails and leaves the feed not loaded makes one catch-up after
     a short wait, once per failure run (a second failure waits for the
     next event, so it still never loops): no next event may come for a
     push to wait for.
   - **What notifies on release.**
     - A held arrival notifies as the feed lists it now, and not at all if
       the feed no longer lists it (deleted, past retention) or it is no
       longer active. A held waiting-asks replay is posted as a new
       arrival, as 0.1.132 says, against the first successful
       `pending.list` after the check (owner decision a, #13774, 3); an
       ask decided meanwhile is left out by its item's status.
     - A held event that no read has covered yet is applied as a live one.
       A held event that a read has already covered (its `seq` is at or
       below the feed's) notifies the item as the feed lists it now, only
       if it is active, and **only if the event's message time (`ts`, the
       vault's clock) is at or after the vault's opening**. Earlier ones
       are backlog, things missed while the vault was locked, and stay
       silent (IOS-PLAN §6.7: "never a full read, so nothing missed while
       the vault was locked is replayed"). Messages the vault deposited
       before a lock that the on-phone service collects *while the vault is
       locked* are notified as usual (Notification modes 3, "Vault
       locked"); those first collected *after the next opening* are
       backlog by this rule, in the list and on the bell, not notified.
     - **The opening's moment on the vault's clock**: the phone records the
       opening on its own monotonic clock, and converts it with the offset
       that **the first answer of this opening** gives (the unlock's
       answer, or the first answer to a request after the opening). It is
       judged at release, when a read has answered. If no answer of this
       opening has come by then, the phone's clock is used. A vault time
       learnt before this opening (an older message's `ts`) is never used.
     - An item notified at a change is not notified again, during the
       same opening, for the same or an older change (`seq`).
   - **A push wake.** The `feed.event`s that a process started by a push
     collects before it knows the vault's state (Notification modes 4,
     "Events collected before the vault is known to be open", 0.1.32) are
     still held during the check, and on release notify as listed and
     active **whatever their `ts`**: they are what the push was for. The
     events of a start that no push caused follow the rule above.
   - **Tests** (Notification modes 11): each bullet above, including a
     backlog event before the opening (silent) and one after it
     (notifies), with the phone's clock ahead of and behind the vault's;
     a failed read then a live event (shown and notified); (0.1.136) an
     event waiting for the read, then a push wake, then a failed read (the
     push notified at once), a late older push behind a newer event of its
     item (silent), and a push held behind what the check held, then a
     failed read (one catch-up releases both in order; a second failure
     starts no other read), and a covered copy kept, then a failed read
     (one catch-up judges it against the list); the lift after
     an item was read elsewhere (no alert); the replay held over a pause.

8. **Content** (privacy). Every notification is
   `VISIBILITY_PRIVATE`, with a public version "New activity in VettID"
   (the Security and Daily check channels: "VettID needs your
   attention"), so nothing of it shows on the lock screen until the
   phone is unlocked. **Show in notifications**:
   - **Names** (default): the connection's "First Last" or the device's
     name and the kind ("Message from Sam Lee", "Sam Lee asks for
     3 things"); never message text, item names or values, tags or
     amounts.
   - **Names and message text**: adds the message text (from
     `message.new`, decrypted on the phone) and item names; never
     item values or secrets, which the vault never sends a device
     unasked.
   - **Nothing**: "New activity in VettID" for everything; the channel
     still says what kind it is.

   The member's email never appears (VAULT-MESSAGING §11.13). Nothing
   from a notification is stored by the app: the text is built in
   memory from the event and the in-memory caches (the service reads
   `connection.list` once per vault open when the process starts in
   the background), and is not written to disk by the app. Android's
   notification shade and history keep what was posted; therefore
   notifications that carry names are cancelled when the vault locks
   or is held, at a wipe and at an unlink, and posted notifications
   never outlive the vault being open (the rule "nothing kept outside
   an open vault"). Android's "Notification history" setting, when the
   member turns it on, keeps them outside the app's control; the
   Notifications setting says so.

   (0.1.155, owner decisions of 2026-11-02, as vettid/vettid-android#258
   built.) **Under the app lock's cover**, that is whenever opening
   VettID would show the app lock (D6), notifications are posted
   without names, whatever Show in notifications says (item
   notifications in their public form; the location notice without its
   names), and what is showing is re-posted without names when the
   cover comes up. Item notifications are not restored when the cover
   goes; the location notice is. The one exception is the ongoing call
   notice, which keeps the caller's name under the cover when Show in
   notifications allows names (its public version shows none), by
   design (owner decision of 2026-11-02). **The ringing notification of a call
   (C3) follows the rule** (no caller's name in its `Person` or title,
   re-posted when the cover comes up): the general rule of 2026-11-02
   applied to a notification that did not exist then; to be built in
   vettid/vettid-android#519. CALLS-PLAN §12.5 says the same (0.1.20).
9. **Protocol gaps for (b)**: **answered by VAULT-MESSAGING 0.24.0 §14**
   (0.1.29, a draft for the owner's review): 1 by §14.1 (the holder
   only; `{push}` or `unavailable`; `fcm` and `apns`; sizes); 2 by a new
   `push.register` replacing the old registration; 3 by
   `push.token-needed` and `push` in `device.list`; 4 by §14.2 (feed
   items of priority `normal` and above except guides, `vault.held`,
   `vault.locking`, the alarm; FCM's constant `collapse_key` is set by the
   gateway); 5 yes, for those only; 6 by §11.10.8 and §12.2; 7 a fresh
   wake key at each registration and the audit kinds of §10.9. As
   first written (VAULT-MESSAGING 0.23.1; this PR does not
   change it). §10's registry lists `push.register` and
   `push.unregister` as **reserved**, and §14 is a sketch
   (`push.register{platform, push_token, environment}`, the wake_ref in
   the device record, `device.unlink` deletes it, a wake after "a
   user-visible message", none while locked). Missing before the app
   can register:
   1. The bodies, responses and errors of `push.register` and
      `push.unregister` (the holder only, or desktops too; the answer,
      e.g. `{registered: true}` or `unavailable` when the vault has no
      gateway configured); `platform` value `fcm` (PUSH-GATEWAY 0.3.0;
      no `unifiedpush`, 0.1.24) and the size limits.
   2. Token rotation: whether a second `push.register` replaces the
      first (the vault then `PUT`s or re-registers, PUSH-GATEWAY §4.2).
   3. A dead token (PUSH-GATEWAY §5: "the owner requests a fresh push
      token from the device"): a V→D message for it (e.g.
      `push.token-needed`) and how the app learns its registration's
      state (e.g. `push` in `device.list` or `vault.status`).
   4. Which events trigger a wake and of which class: §14 says a
      user-visible message; the app needs a wake for every item the
      Mapping notifies (feed items of priority `normal` and above,
      batches once), `vault.held`, `vault.locking` and the
      credential alarm, with the constant `collapse_key`.
   5. Wakes while held: §3.6.3 stops owner fan-out; whether the vault
      wakes the app for the messages it still sends (`vault.held`, the
      alarm). Recommended: yes, for those only.
   6. Enclave egress to the gateway: §12.2 allows only the relay and
      AWS KMS through the parent; the gateway's host needs adding (and
      VAULT-PLAN's allowlist), with the gateway URL in the release
      constants.
   7. When the wake key is created (at the first `push.register`) and
      the audit kinds (`push.registered`, `push.unregistered`).
10. **Implementation order** (§6, N1–N4; each its own PR, the owner
    approves this plan first):
    - **N1 app, now:** the Notifications setting (three modes, status
      line, previews, categories), the channels, the Mapping and
      Content rules, the on-phone service fully working (start on
      boot and after updates, backoff, Doze advice, locked and held
      behaviour), Off; the Notifications screen (above); the
      `PushProvider` interface with the FCM provider stubbed ("not
      available yet"), FCM optional at build time.
    - **N2 spec:** VAULT-MESSAGING `push.register` / `push.unregister`
      (the gaps in 9), PUSH-GATEWAY's default order updated by D7.
    - **N3 vault:** the push ops, the wake key, wakes after deposits,
      the egress allowlist (vettid-vault), against a gateway stand-in in
      the dev stack.
    - **N4 gateway, later:** deployment with an FCM service account
      (and APNs for iOS), then the app's FCM provider enabled with the
      Firebase configuration; end-to-end tests on the Pixel 7 (Play
      services) and "not available" on the Pixel 10 Pro (GrapheneOS).
11. **Tests** (in addition to the Notifications screen's).
    - Unit: the mode state machine (switching stops the old path
      first, except to Google push, where the service runs until the
      registration is active, 0.1.32; Off stops everything); the Mapping table for every §10.9
      kind and unknown kinds; batch updates in place and cancel on
      read, archive, delete and from other devices; Content per
      preview choice (no text with Names, nothing with Nothing; never
      an email or value); cancel on lock, hold, wipe and unlink; (0.1.132)
      a replayed ask posted as a new arrival after any notification
      still posted for it is removed, in the public version on the
      phone's lock screen (Content); the
      backoff schedule with a fake clock and network; the FCM provider
      "not available yet" without configuration and without Play
      services.
    - Instrumented (dev stack): with the app in the background and the
      screen off, a `vaultctl` peer's message and grant request post
      notifications on their channels; reading on a `vaultctl` desktop
      cancels them; the vault locked (`vault.locking`) and an
      unsignalled lock (the dev enclave restarted) show "Vault locked";
      the vault past its deadline shows "Daily check due" with counts
      and no names; reboot and `adb install -r` restart the service;
      Doze forced (`adb shell dumpsys deviceidle force-idle`) with and
      without the battery exemption; POST_NOTIFICATIONS refused.
    - Build: CI builds and tests without any Firebase configuration,
      and (0.1.34) builds the FOSS release and runs
      `checkFossReleaseApk` on it.
    - Manual on the test phones: a day of normal use for battery
      (Settings → Battery usage), the service notification, lock-screen
      privacy.

Every list has an empty state; every destructive action has a confirmation;
every critical action asks for the credential password.

There is no backup or export of vault data out of the service (owner
decision, 2026-10-03); no screen offers one. The one exception is
History's export of activity metadata (0.1.17, owner decisions of
2026-10-08, above): it never holds item values, secrets, message text,
credential material or the email, and is no backup (nothing imports
it).

### The approvals indicator (0.1.89)

*Owner decisions of 2026-10-27. The texts marked DRAFT wait for the
owner's approval.* A request that needs the member's decision (a
sign-in or admin approval, a connection request, a share or ask
approval, a transfer confirmation, a device or agent approval) used to
sit among ordinary information: in Approvals, which is in the drawer,
and in the bell. A sign-in request lives only minutes, and one landed
unseen while a conversation was open. So what waits for a decision
gets its own indicator, apart from the bell.

1. **What counts.** An **open approval** is an Approvals entry that is
   pending, not decided (on this phone or another device) and not
   expired. The count is the number of **entries** (a connection's
   asks within 10 minutes are one entry, 0.1.22; a batch is one).
   Never counted: a notice (a paused connection's, a rate limit), a vote
   (0.1.102, §4 "Votes": it lives days and has its own count), the
   member's own outgoing requests while they wait for the handshake,
   a row that waits for the other side (an outgoing or incoming
   connection the member approved, awaiting its peer), and a location
   request the member answered **Not now**. An outgoing request whose
   safety code waits for the member's **Approve** or **Decline** (the
   member accepted an invitation and the handshake has run) **is
   counted**: it waits for the member's decision, as an incoming one
   does, and the drawer badge already counted it (owner decision a,
   2026-11-24, Ground Control #17804). For a location request, the
   vault has no decline (§4 "Wallet, presence, location and video",
   Location), so the app keeps
   a small `{request_id, exp}` set in its encrypted local store
   (owner decision of 2026-10-27): an answered request is dropped from
   the count and the list on this phone, the record is dropped at its
   `exp`, and it is cleared on a wipe. **Other devices still count it**
   until a vault-side dismissal exists (a later VAULT-MESSAGING item,
   listed in the PR). An entry stops counting at its deadline (3).
   An entry with no deadline counts until it is decided.
2. **Where.** In the top bar, **left of the bell**, on every screen
   inside the unlocked shell that has a top bar: the drawer screens
   **and the detail screens** (a conversation, a connection, an item),
   which have no bell, since that is where the missed sign-in was. Not
   on Approvals and **not on any request's screen** (the list and the
   request are the destination), and not on the full-screen flows
   (camera, photo viewer, a call, the unlock and the gate). It is
   **shown only while the count is above 0** and leaves no gap when
   hidden.
3. **Deadlines.** The deadline of an entry is the `exp` the vault
   sends with it: `connection.authenticate.pending.exp` for a
   challenge; `device.session.pending.exp` for a session request;
   `approval.pending.exp` for a request an agent or desktop holds for
   an app (up to 5 minutes); the `exp` of `connection.request.list` for
   a connection request; otherwise the entry's `expires_at` (a
   location request: 24 hours). For a challenge the receiving vault
   already sets `pending.exp` to the earlier of 10 minutes after it
   arrived and the challenge's own `exp` (the envelope's `exp`, §4;
   vettid-vault `features/connauth/connauth.go`), so **the app uses
   `pending.exp` alone**. A service vault may ask for a shorter
   deadline (the request screen shows it, "Expires … 2:50 PM"), so
   asks live from about 2 minutes (a service sign-in) to 24 hours.
   VAULT-MESSAGING §10.4 does not yet write the receiver's rule down; a
   follow-up lists it (PR body). **The count uses the `ExpiryClock` of
   vettid-android #202** (one sleep to the next deadline, a re-read
   on resume, expired entries dropped), not a second clock; a
   one-second tick runs only for the pill while it is visible, and for
   the icon while it is shown, an entry is time-critical and touch
   exploration is on (`AccessibilityManager.isTouchExplorationEnabled`),
   so that the icon's description (11) can name the time left; a service
   that reads the screen without touch exploration gets the description
   with no time. Times are
   the vault's, as everywhere (§4 "Staging time scale": these waits
   are under an hour and not scaled). The phone's clock is corrected
   by the offset against the vault's `now`, if the app holds one (the
   one it uses for the other expiries, #202), and used as is without
   one; a skew only moves a notification's removal, never what the
   screen decides.
4. **Look.** The glyph of the drawer's Approvals entry with the
   existing `CountBadge` (gold; "99+" above 99). The bell's red stays
   the bell's: it means an urgent alarm, and this badge is never red.
   **Time-critical** (5): the indicator becomes a pill with a clock
   glyph and the time left of the soonest time-critical entry as `M:SS`
   ("1:20"; the clock alone while no deadline is known), bold. The
   pill takes the design tokens' urgency colours (the error container
   and its on-colour, contrast 4.5:1 in both themes) while any entry
   is **urgent**, and the **neutral** treatment (the normal surface
   colours, clock and digits only, no error colour) while the only
   time-critical entries are sign-ins. The cues that do not rely on
   colour are the clock glyph, the digits and the shape. No flashing or
   movement. **Narrow or large:** on detail screens that carry their
   own actions the indicator is the icon with its badge; at large font
   scales or narrow widths the urgent state is the icon with a **clock
   badge**, never the full pill. The indicator never pushes the
   screen's own primary actions into the overflow menu (they win the
   space).
5. **Time-critical, and urgent: when.** An entry is **time-critical**
   (a) **from arrival**, when it is a `connection.authenticate`
   challenge of any `purpose` (`signin`, `approval`, or none), a
   `device.session.pending` request or an `approval.pending` request
   (an agent or desktop waiting, up to 5 minutes), and (b) for every
   other entry that has a deadline, **in its last 2 minutes**
   (`APPROVAL_URGENT_SECONDS = 120`, a fixed time: a share of a
   request's life would flag a 24-hour location request for eight
   hours). Among them, a **sign-in** challenge (`purpose: "signin"`)
   gets the **neutral** countdown (clock glyph and digits, no error
   colour); every other time-critical entry is **urgent** and gets the
   urgency colours (owner decision of 2026-10-27). Reason: VAULT-MESSAGING
   0.65.0 says a sign-in's notification "is not presented as urgent",
   read as "no alarm treatment and no pressure wording", not "no
   deadline": the time left is information. The **Requests channel is
   unchanged** (High importance, `vettid_urgent`, never Security
   alarms, never red, no full-screen intent). VAULT-MESSAGING is not
   changed here; a follow-up states this reading (PR body). In
   Approvals the entries are ordered **time-critical first, soonest
   deadline first**, then as today; a time-critical row with a deadline
   shows a clock glyph and "Expires in 1:20" in bold, in the urgency
   colour for an urgent row and in the normal text colour for a
   sign-in; other rows show no countdown.
6. **Tapping the indicator always opens the Approvals list**, never
   the single waiting request, even when the count is 1. (A
   notification tap, below, opens the request.)
7. **A new time-critical request while the app is open.** When a new
   entry of 5 (a) arrives while the app is open and the member is on
   another screen (not Approvals, not a request, not a full-screen
   flow, not while held or due), a **snackbar** shows once for that
   entry with **View**, which opens that request (as a notification
   tap, 9). It is announced politely (a live region), stays 10 seconds
   (longer with the system's accessibility timeout), never covers the
   screen's primary action, and is not shown again for the same entry.
8. **Held, due, locked.** The indicator and the snackbar come from the
   in-memory list, so they follow the existing rules: **not shown**
   while the vault is held or the daily check is due (the gate comes
   first, and cached feed content MUST NOT be shown, §4 Notifications,
   7), at the app lock and the unlock screen, and after a lock or a
   wipe. After the check the open read decides what shows (expired
   entries are gone). On the phone's lock screen only the notification
   exists, by the rules of "Content" (§4 Notification modes). **The
   drawer badge uses the same count** (one source), with no countdown.
9. **The request's notification opens that request.** Fix of a flaw
   (the review finding L4 of vettid-android #202): tapping a new
   request's notification while another request's screen was open
   showed the old request, because the navigation reused the open entry
   (`launchSingleTop` keeps an entry of the same route and its old
   arguments).
   - *Intent.* Each notification's `PendingIntent` is unique per entry:
     its data is `vettid://approval/<item_id>` (no hashed request
     code), with `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`, and targets a
     **non-exported** activity (`exported="false"`, no intent filter,
     so no link or other app can send it). The `ref` is looked up in
     the in-memory open list; an intent that is not the app's own, or a
     `ref` that is not there, is ignored and opens the list. A request
     screen never acts by itself: it shows the request and waits for
     the member's Approve, Deny or Not me.
   - *Navigation.* The route of a request's screen carries its `ref`;
     on arrival the app **replaces** a request screen that shows
     another `ref` (pop it, then navigate; no `launchSingleTop` for it)
     and keeps one that shows the same `ref`. If the member has
     answered request A and A's answer is still in flight when B's
     notification is tapped, B opens after A settles (A's result is
     kept and shown in the list). The back stack is, from the top, the
     request, the **Approvals list**, then the screen the member was on
     (app warm) or the start destination (cold start), through #202's
     `leaveApprovalDetail`, so that back never leaves a blank NavHost.
   - *The 1 s guard* (0.1.147; owner decision a, Ground Control #20668
     and #20672, narrowed by owner decision a, #20745; as built in
     vettid/vettid-android #466 and #469; (0.1.150) widened by owner
     decisions b, #21519, and 1a 2a, #21550, being built in
     vettid/vettid-android #472). A request screen takes no decision for
     1 s in front, its decisions (through a button, the keyboard or
     TalkBack) shown disabled and doing nothing, in three cases:
     1. a held tap swaps it in place of another request's screen (the
        answer it waited for settled, or that screen left the front);
     2. (0.1.150) a notification tap opens it after waiting for a screen
        to go away: the app lock, the daily owner check, the vault's
        unlock screen, a cold start, or the release gate;
     3. (0.1.150) it is already open when the app lock, the daily check
        or the vault's unlock lifts, with no tap involved.

     The second counts only while the screen is in front (resumed, not
     under the daily check's cover, no call screen over the shell), and
     starts again whenever it comes back; a rotation may restart the
     second of a screen still settling (the lead's #21593). A request
     opened any other way (the list, the feed, a direct open, a
     notification tap with nothing to wait for) is live at once. The
     mark is a navigation argument, saved with the back stack, so a
     swapped-in screen restored or reached by Back settles again; cases
     2 and 3 survive a restore the same way, through the cover epoch
     the screen saved when it opened (#21603).
   - *Locked.* A tap while the app lock, the unlock, the gate or the
     daily check stands goes through them first (app lock, unlock,
     gate, daily check), then to that request if it is still open,
     otherwise to the list with the existing "This is no longer
     waiting" (§4 Notifications, 4). The request is never shown from a
     cache before that. A batch opens its one entry.
10. **The notification goes when the request does, and shows the
    time.** Already specified: it is cancelled when its feed item is
    read, archived or deleted on any device (§4 Notification modes, 7),
    and deciding an ask marks it read (question 2). Added: it is also
    removed **at the entry's deadline**, which marks nothing, and for
    an entry with a deadline it counts down: the notification is posted
    with `setWhen(deadline)`, `setUsesChronometer(true)`,
    `setChronometerCountDown(true)` and `setTimeoutAfter(time left)`, so
    it shows the time left and goes in every mode, with the app closed
    too; the app also cancels it at the same moment by its timer and
    on resume. (A batch's notification is the exception: it goes only
    when no ask of the batch is open, not at the earliest ask's
    deadline.)
    - *Where the time comes from.* The service or the app looks the
      entry up by `ref` in the kind's pending event or list: the
      challenge's `connection.authenticate.pending.exp`, the request's
      `exp` (`connection.request.list`), `device.session.pending.exp`,
      `approval.pending.exp`, the item's `expires_at`.
    - *Not yet known.* The notification is posted without a timeout or
      chronometer; once the deadline is known the same notification id
      is posted again with them and `setOnlyAlertOnce(true)` (no second
      sound).
    - *A batch.* A later ask of a batch re-posts its notification and
      recomputes the deadline (the earliest `exp` among the batch's asks
      still open); an ask that expires or is withdrawn leaves the batch,
      and the notification is removed only when no ask of it is open.
11. **Texts (DRAFT; string resources, plurals through Android
    `plurals` and `MeasureFormat`, never built from pieces).**

    | Id | Text |
    |---|---|
    | `approvals_indicator_description` | "Approvals, %d waiting" |
    | `approvals_indicator_description_urgent` | "Approvals, %d waiting. %s expires in %s" (%s: the soonest entry's label, then "1 minute 20 seconds", "45 seconds") |
    | `approvals_indicator_time` | "%d:%02d" (the pill, M:SS) |
    | `approval_expires_in` | "Expires in %s" (the row, M:SS; read as "Expires in 1 minute 20 seconds") |
    | `approval_expires_announce` | "%s expires in %s" (announced politely, for the **soonest** entry only, at most once per entry at 2 minutes and once at 1 minute left; an entry that arrives under a threshold is announced once, at arrival) |
    | `approval_arrived_signin` | "Sign in to %s?" (snackbar, `purpose: "signin"`, with **View**) |
    | `approval_arrived_approval` | "%s asks you to approve" (snackbar, `purpose: "approval"` and an `approval.pending` request, with **View**) |
    | `approval_arrived_confirm` | "%s asks you to confirm it is you" (snackbar, a challenge with no purpose, with **View**) |
    | `approval_arrived_session` | "%s asks for access" (snackbar, with **View**) |

    The glyph is hidden from TalkBack; the indicator is one control
    with the description above, a 48 dp target; the second-by-second
    tick announces nothing.
12. **Tests.** Unit: the count over pending, decided, expired, batched,
    outgoing (waiting for the handshake or the other side, and waiting
    for the member's Approve), awaiting-peer and "Not now" entries (the
    stored set dropped at `exp` and on a wipe); with touch exploration
    on, the icon's description names the time left and nothing is
    announced each second; with it off, the icon does not tick;
    `pending.exp` used alone for a
    challenge; `ExpiryClock` drops an entry without a read; the
    window at 120 s and 121 s; time-critical from arrival for signin, approval
    and no-purpose challenges, session requests and `approval.pending`, the
    neutral treatment for signin only; the order; the
    indicator hidden when held, due, locked, on Approvals and on every
    request screen; one snackbar per entry, unchanged by the
    waiting-asks replay (0.1.132); the announcement for the
    soonest entry only and once per threshold. UI: the pill and row in
    both themes; at the largest font scale and narrow widths the clock
    badge and no pill; a detail screen with actions keeps them out of
    the overflow; the 48 dp target. Navigation: B's notification with
    A's screen open shows B; the same `ref` keeps the screen; the back
    stack of a warm and a cold tap; a tap while locked, held and due
    ends at the request or "This is no longer waiting"; an intent from
    another app or with an unknown `ref` opens the list and acts on
    nothing; A in flight, B tapped. Notification: unique data URI;
    chronometer and timeout set; re-post when the deadline becomes
    known without a second sound; removed at expiry with the app
    closed.

### Locking the vault (0.1.38)

*Two parts. Part 1 describes vettid-android #127 ("The member's lock
fails secure"), merged as 7a250bcd and hardened since (#140, #150,
#164, #181; 0.1.75). Part 2 is the app's side of
VAULT-MESSAGING 0.29.0 (approved by the owner 2026-10-12), for the
vault's release L (staging release 23, not yet cut). (0.1.80) Part 2 is built in
vettid-android #190, #191 and #193 (merged 2026-10-24); its texts were
approved by the owner on 2026-10-24, except the **Lock it now** label (a draft, #190). The texts of part 1 were approved
as drafts (VAULT-LOCK L16) and are final with #127 merged.*

**1. As built by #127.**

- **The phone locks at once, in every outcome.** Lock vault (avatar
  sheet, Settings, the held screen, the release update's lock step,
  the background lock) sets the app to locked first, and makes the
  lock **pending**, durably, before anything is sent. A new process
  that finds a pending lock starts locked and tries again.
- **Pending until confirmed.** What confirms: the vault's own answer
  to `vault.lock` over the relay; a `vault.locking` from after this
  phone's last unlock; `GET /api/vault/status` not saying `unlocked`.
  **The member API's answer to the lock request never confirms**:
  before release L it is `done` whether or not the vault locked
  (VAULT-LOCK F8).
- **While pending:** locked on this phone whatever the status says;
  nothing is sent to the vault but the lock, a pending `call.end` and
  (0.1.126) the phone's `hs.resp` to a rekey the vault started. The
  `hs.resp` carries no member data; while the vault's rekey awaits it,
  the vault starts no other rekey with this phone, at each unlock or
  every 7 days, for up to the handshake's lifetime of 16 days
  (VAULT-MESSAGING §6.5, §6.3.1 "Lifetimes"), so it goes at once and the
  vault's rekey completes; the vault's next rekey then waits only until
  the lock ends. Everything else the phone would send (the answer to a
  `relay.token.refresh`, its token renewals and its own
  `relay.token.refresh`, `hs.confirm`, `device.features`, a pairing's
  `hs.fin`) waits until the lock ends. Nothing the vault sends is taken
  into the app; the session's own messages (handshakes, tokens,
  `identity.rotate`, `device.paired`) are still processed, among them
  the `hs.fin` of the rekey the phone answered, which makes the new
  epoch current, and what processing them would send waits as above,
  the rekey's `hs.resp` aside. An unlock is allowed
  and, when it succeeds, ends the pending lock.
- **Retries:** after 1, 2, 5, 10 s, four times 30 s, then every 60 s,
  through the member API, within the route's limit, while the app's
  process lives. (0.1.75, owner Q4, 2026-10-23) A retry that survives
  the process (a durable job, fail secure, until the vault confirms,
  with the plain notice meanwhile) is part of release L's app work
  (A1). (0.1.80) Built in #190: a persisted job (`PendingLockJob`) that
  brings the process back and resumes the pending lock.
- **No late lock, as far as the app can see to it:** `vault.lock` goes
  over the relay once, with `exp` 30 s, never through the outbox; and
  every unlock first waits out an unanswered relay lock (up to 40 s).
  A phone clock ahead of the vault's by more than 10 s, and a lock
  still in the member API's queue, leave a window the app cannot close
  (VAULT-LOCK F6, F7).

**Texts (final, VAULT-LOCK L16; catalog ids as in #127).**

| Where | Id | Text |
|---|---|---|
| Unlock screen, the first try running | `unlock.lock_locking` | "Locking your vault…" |
| Unlock screen, from the first failed try | `unlock.lock_unconfirmed` | "Your vault may still be open" / "Your vault could not be reached, so it may still be open. This phone is locked, and VettID keeps trying to lock the vault." Action: **Try again** |
| Unlock screen, confirmed after having been in doubt | `unlock.lock_confirmed` | "Your vault is locked." |
| Release update, "The update did not go through", the lock unconfirmed | `release_update_failed_body_lock_pending` | "Nothing changed: your vault stays on release N. It could not be reached to lock it, so it may still be open. This phone is locked, and VettID keeps trying to lock the vault." |

A lock the first try confirms shows no warning and no "confirmed".
All three unlock-screen texts are live regions for screen readers (the
warning assertive, the others polite).

**2. With a vault that supports bound locks (release L; built in #190,
#191 and #193, 0.1.80).** The app knows from `unlock_id` in the unlock result; for a
vault without it, part 1 applies unchanged.

- The app keeps `unlock_id` with the pending-lock record and sends
  `vault.lock {unlock_id}` and `POST /api/vault/lock {…, unlock_id}`.
  If it does not hold the value (an install from before this version,
  a lost record) it sends the member API lock without it, and (0.1.75,
  owner Q3) over the relay it locks exactly as part 1 does: one relay
  lock with a short `exp`, and the wait before its next unlock.
- **Dropped:** the wait before an unlock; "send the relay lock once"
  (it may be retried, never through the outbox, `exp` at most 60 s).
- **Confirms as well:** the slot's `locked` and `not_running`. The
  vault's `stale_lock` and the slot's `stale` end the pending lock
  without confirming it (VAULT-MESSAGING 0.56.4 §10.2 "Locks"): this
  phone's unlock is over and the vault is open under a newer one, so the app reads the
  status and says the vault is locked only if that status was read
  and is not `unlocked`. The app does not repeat that lock on its own; the member's
  own new lock is allowed (0.1.80: the **Lock it now** button on "Your
  vault was opened again", owner decision 2026-10-24; its label is a draft).
- A `vault.locking` is taken only if its `unlock_id` is the current
  one (VAULT-MESSAGING §10.2 "Locks").
- **The idle lock** (VAULT-MESSAGING §3.6.8). Settings → Security →
  Advanced security (0.1.124),
  beside the check's interval: "Lock my vault by itself after" with
  1 hour, 1 day, 7 days (default), 14 days, 30 days; a longer choice
  says "This takes effect after your next check." The held screen says
  when (from `idle_lock_at`). Texts (approved by the owner 2026-10-24;
  built in #191):

  | Where | Text |
  |---|---|
  | Held screen | "Your vault locks itself on <date> if you don't check in." |
  | Notification (Security channel) and the unlock screen, after `vault.locking{reason: "idle"}` | "Your vault locked itself" / (0.1.93, approved 2026-10-28; §6 owner check item 6) "You hadn't checked in for <N>, so your vault locked. Unlock it with your PIN and your credential password to carry on. New messages wait for up to 14 days." (<N> e.g. "8 days" in production, "7 hours" on staging; without "for <N>" when the time is unknown) |
  | History | "Vault locked itself (not checked in)" for `vault.locked` with `ref` `idle` |
  | Settings, under the choice | "If you don't pass the daily check for this long, your vault locks itself and stops receiving until you unlock it." |

### Staging time scale (0.1.44)

*Approved by the owner 2026-10-18 (0.1.44; STAGING-TIME-SCALE §5.2; VAULT-MESSAGING
0.43.0 §11.10.8, §11.10.9). Built (status as of 2026-10-23):
vettid-android #145, #146, #153 and #154.*

- **Learning it.** The app reads `time_scale` from the descriptor of its
  vault's routed instance, with the capabilities, and from a transfer
  bundle; absent means 1. It stores it per vault in `account.bin`.
  **A production build refuses any value other than 1**: it sends
  nothing to that instance and shows "This vault's software is not for
  this app. Contact VettID." A staging build accepts 1 and 24.
- **The app's own waits** are divided by it when each starts, and the
  absolute time is kept: the owner check's early warning (1 h before
  the deadline), replaced records' deletion (7 days), the old phone's
  keys after a transfer (the check with the vault from 7 days after the approval), the recovery
  counter's "unavailable for a day" urgency (24 h, S8), the screen for a
  vault unreachable for 7 days (vettid-android #142), and the update
  banner's dismissal (24 h). A timer started before the app knew the
  scale keeps its time. Rate limits and retries (the push registration
  stop of 24 h) are not scaled.
- **Texts** compute every such duration from seconds ("in 3 hours",
  "for at most 7 hours", "You hadn't checked in for 7 hours"); none
  hard-codes "24 hours" or "7 days" for a scaled wait. Settings keep
  their real units and show both ("24 hours (staging: 1 hour)").
  Staging builds add a small "Staging: 1 day = 1 hour" where a scaled
  wait is shown: the owner check, the idle lock, recovery, the old
  phone's screen and Settings → Security → Advanced security (0.1.124:
  the interval, the hold and the idle lock rows).

### Photo attachments (0.1.39)

*Approved by the owner 2026-10-15 (vettid.org #288); the app's side
of VAULT-MESSAGING 0.32.0 §10.5.1, which needs the vault's "release
A". Built (status as of 2026-10-23): vettid-android #131, #132 and #133.
The texts are drafts, open to the owner's rewording.*

**Availability.** After each unlock the app sends
`message.attachment.get{}` once: `unsupported_type` means the vault has
no attachments, and the conversation shows no attach button;
`bad_request` means it has. The relay must advertise `max_blob_bytes`
and `blob_ttl_seconds` (VAULT-MESSAGING §1.2). The app never sends
`message.send` with an attachment to a vault without release A.

**Choosing a photo.** The conversation's composer gets a photo button
with two choices:

- **Take a photo**: the app's own camera screen (CameraX, as for the
  profile photo, but the rear camera first, with a switch), "Retake"
  and "Use photo". No system camera intent. The shot is taken into
  memory (`ImageCapture.takePicture` with an `OnImageCapturedCallback`),
  never with `OutputFileOptions`: no file is written, not even
  briefly.
- **Choose photos**: the Android **Photo Picker**
  (`ActivityResultContracts.PickMultipleVisualMedia`, images only, at
  most 10), which hands the app only the photos the member picks. The
  app asks for **no** media or storage permission
  (`READ_MEDIA_IMAGES`, `READ_MEDIA_VISUAL_USER_SELECTED`,
  `READ_EXTERNAL_STORAGE` stay out of the manifest; a build check
  fails if one appears). Where the system has no Photo Picker (Android
  12 without the Google Play system update), the contract falls back
  to the system document picker, which needs no permission either.
- **The profile photo stays camera-only** (0.1.12, 0.1.14): this
  extends the rule for message photos only. The profile photo is the
  member's face shown to every connection, taken fresh; a message photo
  is a chosen picture, and the Photo Picker shares only what is
  chosen.

**Preparing it, in memory.** For each photo, before anything is sent:

1. Read it from the picker's URI or the camera into memory; no copy in
   the cache directory or anywhere else on disk.
2. Read its bounds first (`ImageDecoder` header or
   `inJustDecodeBounds`) and refuse a picture larger than 16,384 pixels
   on a side or 100 megapixels ("This photo is too large to send").
3. Decode with a sample size, apply the EXIF orientation to the pixels,
   downscale so the long edge is at most **2,560 pixels**, and
   re-encode as **JPEG** (quality 85, lowered in steps until the result
   is at most 8,257,532 bytes, VAULT-MESSAGING's `attachment_max_bytes`).
   The encoder writes pixels only: **no EXIF, XMP, ICC profile beyond
   sRGB, GPS or camera data** survives (owner decision 4). Nothing of
   the original file is sent.
4. Make the thumbnail from the same pixels: long edge 320 pixels,
   JPEG, quality lowered until it is at most 32,768 bytes.
5. The preview shows the prepared photo (not the original) with
   "Location and camera details are removed before sending", the
   caption field, **Send** and **Cancel**.

**Sending.** Seal the photo as a VAULT-MESSAGING §5.5 blob under a
fresh key (`:core:crypto`: the versioned, padded layout, with the §16
vector), upload it to the vault's mailbox with `PUT /v1/blob`, then
send `message.send` with the attachment (`name` absent). The vault
answers once its checks pass (`{message_id, sent_at, att_id}`); the
bubble then follows the attachment's state from
`sync.event{message.attachment}`: "Preparing", "Sending", "Delivered".

- **Cancel** before `message.send` sends
  `message.attachment.discard{blob_id}`, so that the vault deletes the
  upload at once instead of leaving 8 MiB in its mailbox's shared blob
  storage for 7 days.
- **Retry** after a lost or late answer (a timeout, `busy`, a relay
  error) re-sends **the same request, with the same inner id**: the
  vault answers it from its cache or handles it once. It **never
  uploads again**: every abandoned upload fills the mailbox's shared
  storage, and a few would lock the member out of sending for a week.
  The prepared bytes stay in memory until the answer arrives or the
  member cancels, and are dropped at a lock.
- The upload itself refused with `quota_exceeded` (the vault's mailbox
  is full) is not retried by the app: "Your vault can't take more
  photos right now. Try again later." The app tries the upload again
  only when the member taps Send again.
- A photo whose upload the vault rejected (`failed`, `bad` or `type`)
  shows the whole message as not sent, "This photo couldn't be sent";
  its caption was not delivered either (VAULT-MESSAGING §10.5.1). The
  member sends it again as a new message from the picker.

Several photos are sent one after another, each as its own message,
the caption with the first, the next upload starting after the
previous message's answer. A `limit` `attachment_storage` or
`attachments` answer says "Your vault is full. Delete messages with
photos to make room." with the store's use from `vault.status`.

**The bubble.** A photo shows its thumbnail (from `message.new`, or
fetched with `message.attachment.get{part: "thumb"}` as it scrolls into
view), with the caption under it. Outgoing: "Sending", "Delivered",
"Not delivered" with the reason ("Sam's VettID can't receive photos
yet", "Couldn't be delivered" for any refusal by Sam's vault (it does not say
why when Sam's vault is full, VAULT-MESSAGING §10.5.1), "Not confirmed
after 7 days"). Incoming: "Receiving…", the photo, or "Not received"
with the reason ("Your vault is full", "Too many photos from Sam
today", "This file type isn't supported", "It never arrived", "Sam's vault can no longer send it" for `withdrawn`). A
missing thumbnail shows a neutral placeholder sized from `width` and
`height`, clamped. A thumbnail is decoded only after the same checks as
a photo (below), with tighter bounds: its type sniffed, its header read
first, and anything over **1,024 pixels on a side** refused (the
sender makes 320). TalkBack reads "Photo from Sam", the caption and the
state.

**Viewing.** Tapping a photo sends `message.attachment.get{part:
"content"}`, fetches the blob from the app's own mailbox, checks
`sha256` (constant time) and the length, decrypts, deletes the blob at
the relay, and then, before decoding:

- **sniffs the type** from the first bytes against JPEG, PNG and WebP
  and ignores the `mime` the peer sent; anything else shows "This file
  type isn't supported" and is not decoded;
- **bounds the decode**: reads the header first and refuses more than
  8,192 pixels on a side or 40 megapixels (VAULT-MESSAGING
  `photo_max_side`), then decodes with a target size no larger than the
  screen; of an animated WebP or PNG (APNG) only the **first frame** is
  decoded, for photos and thumbnails alike;
- **sanitizes the name** when one was sent: control and bidirectional
  formatting characters, path separators and leading dots removed, at
  most 64 characters shown, and never used as a file name.

The viewer offers zoom, **Save to phone** and **Share**. It sets
`FLAG_SECURE`: Android writes the recent-apps snapshot of a screen to
disk, and a photo must not end up there; screenshots of the viewer are
blocked with it.

**Memory only, wiped at lock.** Attachments follow the rule "nothing
kept outside an open vault" (§4 Notifications, 10): thumbnails, photos (encoded
and decoded) and prepared uploads live in an in-memory cache only (at
most 64 MiB of photos and 8 MiB of thumbnails, least recently used out
first), never in Room, a file, DataStore or `SavedStateHandle` (beyond
`message_id`), and never in an image library's disk cache (if one is
used, its disk cache is off). The cache is cleared at lock, on entering
the hold or the due state, at a wipe, at an unlink and when the process
ends. Nothing from a photo goes to logs or crash reports (ids at debug
level only). Notifications say "Photo from Sam Lee" (with previews on,
also the caption) and never carry the image or the thumbnail.

**Saving and sharing leave VettID.** **Save to phone** and **Share**
each first show: "This puts the photo outside VettID. Other apps on
this phone, and anyone you share it with, can keep it." with
**Continue** and **Cancel**. Save writes through
`MediaStore` to Pictures/VettID, named `VettID_<yyyyMMdd_HHmmss>` with
the extension of the sniffed type, without asking for a permission.
Share hands the bytes to the chosen app through the app's own content
provider, streamed from memory through a pipe (no file is written);
the provider refuses every read once the vault is locked. What another
app does with it is outside VettID; History does not record a save or a
share (they are phone-side).

**History and the feed.** New labels for the audit kinds of
VAULT-MESSAGING §10.9: "Photo sent to <First Last>", "Photo received
from <First Last>", "Photo not delivered" or "Photo not received"
(with the reason), "Photo refused (vault full)" and, for the drops,
"Photos from <First Last> refused (too many today)". The feed items
`message.attachment_failed` and `message.attachment_refused` open the
conversation at the message. While held or due, nothing of the above
is shown (§6 Owner check, 4).

**Module.** `:core:media` (new): reading picker and camera input into
memory, bounds, orientation, downscale, JPEG encoding without metadata,
thumbnails, sniffing and bounded decoding; no Android permission, no
disk. `:core:crypto` gains the §5.5 blob seal and open, `:core:relay`
already has the blob calls.

**Tests.**

- Unit: the §16 blob vector both ways, and a flipped byte refused
  before decryption; a JPEG with GPS, camera EXIF and an orientation
  tag comes out with **no APP1 or APP13 segment, no XMP and no GPS**,
  correctly rotated, long edge 2,560 at most, under the size bound;
  the thumbnail under 32 KiB; sniffing (JPEG, PNG, WebP accepted; GIF,
  HEIC, SVG, text and a JPEG named `.png` with `mime` `image/png`
  treated by its bytes); a decompression bomb (a small PNG declaring
  60,000 × 60,000 pixels) refused from its header before any
  allocation; names with `../`, right-to-left overrides and control
  characters sanitized; the cache's bound and its clearing at lock,
  hold, wipe and unlink; a thumbnail declaring 4,000 pixels refused
  from its header; an animated WebP and an APNG decoded to their first
  frame only; Retry re-sends the same inner id and makes no upload;
  Cancel sends `message.attachment.discard`; the camera path writes no
  file (a test that watches the app's directories during a capture);
  the viewer's window has `FLAG_SECURE`.
- Manifest check: no media or storage permission in any build type or
  distribution.
- **Privacy, data directory scan:** after sending, receiving, viewing,
  saving (cancelled) and sharing (cancelled) photos, lock the vault
  and scan the app's files, cache, databases, `no_backup`, code cache
  and its external app directories: no JPEG, PNG or WebP signature,
  no byte run of the test photo or its thumbnail, no blob id, `att_id`
  or blob key is found (as for item metadata and the feed).
- Instrumented, dev stack: a photo both ways with a `vaultctl` peer;
  the recipient's vault locked past the blob's 7 days (the injectable
  clock) and the photo still arriving after its unlock; a full store;
  a peer without release A (`unsupported_type`); held: the photo
  arrives and shows only after the check.
- Manual: both test phones against staging; the Photo Picker on
  GrapheneOS and on stock Android.

### Recovery and unlock from release R (0.1.40)

*Approved by the owner (2026-10-16 and 2026-10-17, 0.1.40 to 0.1.43),
with VAULT-MESSAGING 0.33.0 §11.14. The app's side of release R is
built (status as of 2026-10-23: vettid-android #134 to #143); nothing
changes for a vault of an earlier release. The texts are drafts for the owner's wording.
The old phone's keys after a transfer were decided by the owner on
2026-10-15.*

**Which path, and recovery on by default** (0.1.41; owner decision of
2026-10-16; VAULT-MESSAGING 0.34.0 §11.10.9).

- Recovery is **on by default** in every build; there is no switch that
  turns release R's paths off.
- Before every enrollment, unlock, recovery register and recovery open,
  the app reads `capabilities` from the descriptor it has just verified
  (`:core:altchan`, `EnclaveVerifier`); before a transfer's `hs.init`
  the new phone reads it from the bundle. With `recovery_r`: release R's
  requests (the phone key and `unlock_secret`, `vault.recovery.open`).
  Without it: the requests of the earlier release, unchanged, **with that
  release's earlier recovery** (owner decision of 2026-10-16). With
  `recovery_r` but without `recovery_offered`: recovery is hidden for
  that vault (no recovery entry point, Settings → Vault status shows
  "This vault's release does not offer recovery."). Never one path and
  then the other after a refusal.
- **Remembered per vault**: once a verified descriptor of the vault's
  instance or a transfer bundle listed `recovery_r`, or a request of
  release R's shape succeeded, the app stores the mark with `vault_id`
  (erased only with the vault's local state). From then on, an instance
  without `recovery_r` is refused before anything is sent: "This
  vault's software is older than the software this phone last used with
  it. Contact VettID."
- **Note (2026-11-17, owner rule 3, Ground Control #r58; text kept
  above).** Without `recovery_r` the app will refuse before anything is
  sent, for a first enrollment and a new phone as well, and
  `Path.EARLIER` goes. The refusal text is to be set here, with the
  owner's approval; see the VAULT-MESSAGING §11.10.9 note (0.90.17).
- A descriptor whose `capabilities` member is malformed is refused like
  any malformed descriptor; unknown names are ignored; a missing member
  is an empty list.
- Tests: a descriptor without the member, with `recovery_r`, malformed,
  and with an unknown name; the mark set by each of its three sources
  and kept across restarts; a marked vault offered an instance without
  `recovery_r` sends nothing; a transfer bundle with and without it.

**The phone key** (`:core:keystore`; VAULT-MESSAGING §11.14.1).

- At enrollment, at a transfer (the new phone) and at a recovery the app
  creates a new HMAC-SHA-256 key in the Android Keystore, alias
  `vault-unlock-<vault_id>`: non-exportable, StrongBox first and the
  trusted execution environment otherwise (`generateStrongBoxFirst`, as
  for the device attestation key and the app key), **not bound to user
  authentication or to an unlocked screen**, so that it is lost
  together with the other two keys or not at all.
- It reads the key's security level back. `Software`: the app refuses to
  enroll, to receive a transfer or to recover, with "This phone cannot
  keep your vault's keys in its secure hardware."
- (0.1.43; VAULT-MESSAGING 0.36.0) `unlock_secret = HMAC-SHA-256(phone
  key, "vettid/vms/2/unlock-secret-2" || 0x00 || key_vault || 0x00 ||
  epoch (8 bytes, big-endian) || r (32))`, computed by the hardware each
  time it is needed, held in memory only while a request is built and
  zeroized after. `key_vault` is the vault id the key was made for, `""`
  for a transfer's new phone. `r` is 32 fresh bytes from `SecureRandom`
  for each epoch, so that code that once ran as the app cannot have
  computed a later epoch's secret. `epoch` is 1 after enrollment, a
  transfer or a recovery, one higher at each `pin.change` and
  `vault.secret.renew`.
- **The records** (`LocalAccount` in `account.bin`, the Keystore-encrypted
  file store in `noBackupFilesDir`): the current record
  `(key_vault, epoch, r)`, up to four candidates, and the replaced records
  with the time they were replaced. A candidate is written in the same
  atomic write as its epoch, and the request that carries its secret is
  built only after that write is known to be durable: `RecordStore.update`
  returns `false` and writes nothing for a stale, closed or unreadable
  record, and the phone-secret callers of `updateLocal` must check it
  (today they ignore it). A failed or dropped write stops the operation:
  nothing is sent, and the member sees "This phone could not save what it
  needs for this change. Nothing was sent. Try again." A retry of the
  same request reuses the candidate; a new change the member starts
  makes a new one. `pin.change` and `vault.secret.renew` use a new
  candidate instead of the next counter value under the old rule.
- **Epoch 1** (enrollment, a transfer to this phone, a recovery's
  register): create the Keystore key, then write the record
  (`key_vault`, epoch 1, `r`), then send. A phone key that no record
  names, found at start-up or at the next attempt, was never sent: the
  app deletes it and makes a new key and a new record.
- **Unlock order.** The current record; after `device_secret`, the
  candidates newest first, each once, `UnlockEpoch.confirmsNext`
  deciding (`ok`, `bad_pin`, `transfer_incomplete` make that candidate
  current; an answer decided before the secret check stops the tries
  with nothing changed). An `ok` with the current record makes the
  candidates replaced records. When the current record and every
  candidate are answered `device_secret`, the app shows "no longer holds
  the keys" (below).
- **Never dropped.** No answer but a confirmation moves the current
  record; `retry`, `busy`, `bad_pin`, `bad_password`, `backoff`,
  `counter_unavailable`, a refusal or no answer leave it in place.
- **Deletion.** Replaced records are deleted 7 days after the
  confirmation that replaced them (the clock rule of the old phone's keep
  period: a clock set back never extends it), or at a wipe. The wipe
  removes the phone key and every record.
- **Keystore errors.** Only a definite loss leads to "no longer holds
  the keys": the phone key missing, or `KeyPermanentlyInvalidatedException`;
  for `account.bin`, the file missing, or a decryption that fails while
  its Keystore AES key works. Any other Keystore or StrongBox refusal,
  the record's AES key included, is shown as "Your phone's secure
  hardware did not answer. Nothing was sent. Try again." and changes no
  record. (Today every Keystore error of the phone key is treated as a
  lost key; this changes with the formula.)
- **An older build.** The account record gains a format number; a build
  that meets a format it does not know refuses to start ("This version
  of VettID is older than the one that set up this phone. Install the
  current version.") rather than compute a secret by an older rule. The
  refusal writes nothing, wipes nothing and makes no key. Builds before
  this change ignore unknown fields: they cannot apply the rule, and
  their next write of the record would drop `r`. Android refuses to
  install a release build over a newer `versionCode`, so this concerns
  debug and test builds only. A test installs an older debug build over
  a form 2 record and checks that nothing is wiped and no new key is
  made.
- **Staging phones** hold form 1 records (no `r`, the label
  `vettid/vms/2/unlock-secret`). They keep them, with no prompt, and the
  app computes each record with its own rule; the next renew, PIN change
  or new phone key makes a form 2 record.
- It is sent in `vault.enroll`, `vault.unlock` and
  `vault.recovery.open` (sealed to the ETK), in a transfer's `hs.init`
  (sealed to the vault), and as `new_unlock_secret` in the UTK-sealed
  payload of `pin.change` and `vault.secret.renew`. Never logged, never
  in a crash report, never to the member API.
- The app's data stays excluded from backups (`allowBackup="false"`):
  the phone key cannot be restored, like the other two.
- **No iOS unlock** for a vault of release R until the secret is designed
  for iOS (VAULT-MESSAGING §15 item 39).
- Tested on both test phones: the key in StrongBox or the fallback, its
  level read back, the same secret twice for the same record and a
  different one for a different `r` (the 85-byte message of form 2), and
  that no screen-lock change removes it.
- Modules: `:core:keystore` unchanged (the same HMAC key);
  `:core:crypto` `UnlockSecret` takes `r` under the new label and keeps
  the form 1 function for old records; `:core:data` `PhoneSecretState`
  becomes the list of records, with `PhoneSecrets` making a candidate
  (stored first) and confirming one; `keepPhoneKey` and the recovery's
  register store `r` with the new key.

**"This phone no longer holds the keys"** (an unlock answered
`device_secret` with the current record and every candidate, or a
definite loss of the phone key while the app holds a `vault_id`): "This phone no longer holds the keys of your vault. That
happens when the app's data was cleared or the phone was set up again
from a backup. Nothing was disclosed. Whether you can get back into the
vault depends on one of its settings. If its credential backup was on
(the usual case), you can recover it: start a recovery on the account
site. It takes one to three days, and you need your PIN and your
password. If you had turned credential backup off, this vault cannot be
brought back; you can delete it on the account site and start a new
one. If you still have a phone on which VettID works, use 'Move to a
new phone' there instead. The account site tells you which of these
applies." The app cannot ask the vault; the account site reads the
backup bit.

(0.1.43) **Try the earlier secret.** While a replaced record exists
(at most 7 days after a PIN change or a new phone secret), the screen
also shows: "Use this only if your vault was put back to how it was
before your last PIN change or new phone secret. This phone can then
try the secret it used before that change. Enter the PIN you had before
that change." with **Try the earlier secret**. Only this button tries a
replaced record, never the app on its own: newest first, each once.
Only `ok` (or `transfer_incomplete`, for a transfer that did not
finish) makes it current again. **`bad_pin` changes nothing**: it shows
only that a header the host served matched the secret, and nothing
opened. The app then says "That PIN did not open your vault with the
earlier secret. Nothing was changed. Enter the PIN you had before your
last change and try again." On `ok` the app adds a History entry, shown on the phone for now (a
vault History event may follow in a later release)
("Opened with this phone's earlier secret on {date} at {time}. Your
vault had been put back to how it was before your last change.") and
asks for a new phone secret at once: "Your vault is open as it was
before your last change. It is back on an older secret, which something
that once ran as VettID on this phone may have known. Get a new phone
secret now." with **New phone secret** (the PIN and the password, as in
Settings) and **Later**; the app asks again at each start until it is
done. If no earlier secret opens it: "The earlier secret did not open
your vault either." and the screen above.

**Recovery on the new phone** (replaces the PIN step and the password
step of the "Recovery (new phone)" row).

1. Scan or type the code → claim → register, as before (the phone key is
   made before the register).
2. **One screen** with both fields, the owner-check screen's layout, each
   field with a show-and-hide control, and under them: "Enter both. You
   have 10 attempts in total for this vault, not 10 a day."
3. **Check before sending**, a step that cannot be skipped: "This is
   what will be sent. PIN: {pin}. Password: {password}. Look at both. A
   wrong entry uses one of your attempts." with **Send** and **Change**.
   The screen is excluded from screenshots and the recent-apps preview
   (`FLAG_SECURE`), and neither entry is written to disk.
4. Before the second attempt: "This is your second attempt. If it is
   wrong too, you can try again in 24 hours, and the wait gets longer
   after every further wrong attempt." At three or fewer left: "You have
   {n} attempts left. If they are all wrong, this vault cannot be
   recovered and you would have to start over with an empty one. Check
   both entries before you go on."
5. `vault.recovery.open` through `POST /api/vault/recovery/open`, then
   the answer. (0.1.41) Whether this attempt was used comes **only**
   from the result's `attempt_used`: "with one more used" in the table
   means `attempt_used: true`, "nothing was used" means `false`, and
   `{n}` is `attempts.used` subtracted from 10. A `retry` with
   `attempt_used: true`: "Something went wrong on the way. One attempt
   was used, and your PIN and password were not judged wrong. {n} of 10
   left. Try again." An answer the app
   cannot read: "We could not read the vault's answer. This attempt may
   have been used." and the count from the next answer:

| Answer | Text |
|---|---|
| `ok` | The vault is recovered. Then: "You used {n} of your 10 attempts. They do not come back. Change your PIN or your password now to get 10 new ones." |
| `wrong` | "PIN or password is wrong. The vault does not tell us which. {n} of 10 attempts left." With a wait: "Your next attempt is possible on {retry_at}. The wait after the next wrong attempt would be {next_wait}." |
| `wrong_again` | "That is the same PIN and password as your last attempt, and they are still wrong. This was not counted. Change one of them before you try again." |
| `attempt_lost` | "Something went wrong on the way and one attempt was used without being tested. {n} of 10 left. Your PIN and password were not judged wrong. A slow or interrupted service can cause this." |
| `quiet` (nothing used) | "This vault's app was used with its PIN and password on {date}. A vault can be recovered three days after that at the earliest: from {retry_at}. Nothing was used." |
| `quiet` with one more used | "The vault's app was used with its PIN and password while this attempt was on its way, or the service recorded that it was. One attempt was used without being tested. {n} left." |
| `wait` | "You can try again on {retry_at}. Nothing was used." (with one more used: as `attempt_lost`) |
| `busy` | "The service is busy right now. Nothing was used. Try again in a minute." |
| `retry` | "The service was too slow just now. Nothing was used. Try again." |
| `stored_mismatch` | Before an attempt: "The vault's stored data could not be opened. Nothing was used. Contact VettID." After a right attempt: "Your entry was right, but the vault's stored data could not be opened. Contact VettID." |
| `exhausted` | "All 10 attempts for this vault have been used. It cannot be recovered. You can delete it on the account site and start over." |
| `closed` | "The PIN or the password of this vault was changed, or its recovery was turned off, after this recovery began. This recovery cannot continue." |
| `not_armed` | "Recovery was not set up for this vault." |
| `counter_unavailable` | "We cannot check the attempt record now. Nothing was used. Try again later." |

   **A lost `ok`** (0.1.41; owner decision of 2026-10-16): when the open's
   answer never arrives or cannot be read (an open sent again gets no
   readable answer either, since the recovery record is gone), the app
   asks for the PIN and sends `vault.unlock` with
   the phone's secret. A result with `vault_bundle` gives it the vault and
   a token, and means the app **must send `hs.init` again**: the unlock
   dropped any handshake in progress, so a pending `hs.fin` is refused.
   The unlock can be repeated until the handshake completes.

   **A recovery that ended without the phone** (0.1.79; VAULT-MESSAGING
   §11.14.6, MEMBER-API 2.13.0). On `410 recovery_ended` to a signed
   request a phone may forget its pending (recovering) key and offer to
   start over **only if it was never admitted as the app (it holds no
   `ok`, token or vault bundle for this vault) and has no unanswered
   open**. Only a code read from the vault's own readable (sealed) answer counts as a refusal, and then only `busy`, `wrong_again`, `attempt_lost`, `exhausted`, `not_armed`, `closed` (which comes only from a fresh open), `attestation` (decided at step 1, before anything is written), the counter-down answer and the wait verdicts prove on their own that no step 1 was stored; `wrong` and `expired` count as refusals only for a phone with no earlier unanswered open (the sticky rule below). An unsealed slot status `expired` (written by the parent when the lease is held elsewhere or the answer is unreadable, or by the member API after 5.5 minutes queued), a 404, 410 or 5xx on the poll, no answer, `retry`, `transfer_incomplete` and any error count as unanswered. The rule looks at every open the phone ever sent, not the last one: once an open is unanswered, a later refusal never clears it (a `wrong` on a repeated open proves nothing about adoption). The phone keeps the per-open history; a "last answer" is not enough. A phone that was ever admitted treats the `410` as a `401`. A
   phone with an unanswered open keeps K and follows "A phone that could
   not tell": it never forgets K on a `410`, because the host's exact
   orphan clear can remove `app_key_next` while the vault's header still
   names K. On `401` it never forgets. Tests: a `410` after `ok` or a
   token is handled as `401`; a `410` with an unanswered open keeps K
   and starts "could not tell"; only a never-admitted phone with no
   open forgets K, and offers a new recovery.

   **A phone that could not tell** (0.1.78; owner decisions of
   2026-10-24; VAULT-MESSAGING §11.14.6 "A phone that could not tell").
   **When:** only after an open was accepted by the member API (`onSent`)
   and its answer was never readable, and its recovery has ended. The
   phone reads `GET /api/vault/status` signed with K, twice at least 5
   minutes apart with the clock checked:
   - `200`: **not proof of adoption** (K may be only the pending
     `app_key_next` of an open that stopped). The phone sends the lost-ok
     unlock ("A lost `ok`"). `ok`: it pairs as there. `transfer_incomplete`:
     it opens again while its recovery shows `registered`; otherwise the
     rule below applies. Any other refusal: it keeps everything and reads
     the status again later.
   - `401`, or `410 recovery_ended` (MEMBER-API 2.13.0): the rule below applies.
   Never while the recovery shows `registered` (then the phone opens
   again).

   **The new-code button.** The "Use a new recovery code" button on the recovery's lost-ok finish pane shows beside the PIN whenever the rule allows a new code, and only on that pane (lostOk and newCodeAllowed); a confirmed-ok finish pane never shows it (owner decision of 2026-10-27).

   **What it may do:** show (**approved by the owner 2026-10-24, `recover_could_not_tell`**)
   "We could not tell whether your last attempt recovered the vault. You
   can start a new recovery on the account site and use this phone for it;
   nothing on this phone is deleted." Then: claim the new code with K;
   poll the earlier open's `request_id` once, since a readable answer
   decides it; register with a **new device identity** (new `device_ik`,
   `kem` and relay key) and the same K; and open with the **earlier
   open's `unlock_secret`**.
   - On `409 key_in_use` at the claim (K is a key in use, normally the vault's `app_key`), or a
     `401` at the register followed by `409 key_in_use` on a new claim:
     the lost-ok unlock, first with the new identity if it registered,
     then with the earlier one. If neither unlock succeeds, keep
     everything, read the status again later, and after a day of refusals
     show (**approved by the owner 2026-10-24, `onboarding_open_took_phone`**) "Your vault took this phone, but it cannot be
     unlocked right now. Contact VettID."
   - After the new open's `ok`: `hs.init` with the new identity and `ctx`
     = the new `recovery_id`; if no `hs.resp` arrives within the pairing
     timeout (the vault answers a handshake it does not accept with
     nothing; it never sends `invite_invalid`), the
     lost-ok unlock with the earlier identity and `hs.init` with `ctx` =
     the earlier `recovery_id`.
   - Each identity pairs only with `ctx` = the `recovery_id` it registered
     for: the vault stores the invitation under that id and looks
     `hs.init` up by `ctx`.

   **What it keeps:** K and the earlier identity, its phone-secret record,
   the earlier `recovery_id` (its handshake context), open `request_id`s
   and `min_header_seq` / `min_state_seq`, until the vault answers `ok` and
   the handshake completes; then the earlier identity and its records may
   be deleted.

   **Never:** start over or forget K while undecided (also on `410
   recovery_ended`); never take a `200` alone as adoption; never forget
   either identity or its `recovery_id` before the handshake completes.

   Tests: the rule starts only after `onSent` with no readable answer
   and an ended recovery; `200` leads to the lost-ok unlock, never to
   "adopted" by itself, and `transfer_incomplete` to a new open; `401`
   or `410` on two reads 5 minutes apart allow the new recovery;
   nothing is deleted; the register carries the new identity and K,
   the open the earlier `unlock_secret`; `409 key_in_use` leads to the
   lost-ok unlock, and refusals for a day to the contact text; after
   `ok`, `hs.init` with the new `recovery_id`, and with no `hs.resp`
   within the pairing timeout (no `invite_invalid` is ever received)
   the earlier identity with the earlier `recovery_id`; the earlier
   records go only after the pairing.

   **Two identities at most, and what makes the phone decide** (0.62.0; owner decisions of 2026-10-25).
   - **At most two device identities**: the earlier one (E) and one new one (N). A phone never registers a third. **Further recoveries reuse N** (owner decision of 2026-10-25; only against a vault of staging release 23 or later; see "Pairing"): for each new recovery the phone claims its code with K, registers N again (the same K, the same N keys, the new recovery's code) and opens with the earlier open's `unlock_secret`. This is needed because once E's open stored step 1, every later open is a resumed recovery that requires E's secret (§11.14.2), so only this phone can finish it. If N's recovery ends (its open is unanswered, or every answer was a readable refusal), the phone keeps both identities indefinitely, forgets neither, and keeps trying the lost-ok unlock ("A lost `ok`"), N first, then E, whenever it reads the status again, and uses the next recovery the member starts as above (on the screens of a recovery that could not be told, the action that takes a new recovery's code reads **Use a new recovery code**: `recover_undecided_new_code`, approved by the owner on 2026-10-26). It shows the contact text (below) only when even that is impossible: the vault's answers rule it out (`exhausted`, `closed` or `not_armed` answered to a fresh open; none of them can follow a stored step 1, and they rule out recovery of this vault from any phone until its owner's app arms a new generation, which needs the owner's PIN or password change, or backup turned off, and then an owner unlock), or the member gives up. The contact state is **not terminal**: the phone keeps both identities and still uses a later recovery the member starts, even after showing the text. This agrees with the `transfer_incomplete` rule above (open again while the recovery shows `registered`, otherwise a new recovery). The text "Your vault took this phone, but it cannot be unlocked right now. Contact VettID." stays only for the `409 key_in_use` outcome, where K is the vault's `app_key`; there, after a day of refusals, it is shown as before.
   - **Contact text** (`recover_could_not_recover`, approved by the owner on 2026-10-26): "This phone could not recover your vault. Nothing on this phone is deleted. Contact VettID at support@vettid.org." with an action **Email support@vettid.org** (Android: `onboarding_open_contact_support`, "Email %1$s" with the address) that opens a mail to `support@vettid.org`.
   - **A recovery code for another vault.** A scanned code names its `vault_id`, so the phone refuses it before the claim when that vault is not the one of the earlier open. A typed locator names none, so the phone refuses it as soon as the claim answer's `vault_id` differs. Nothing is registered; E, N and K stay. The phone says (`recover_other_vault`, approved by the owner on 2026-10-26) "This recovery code is for a different vault than the one this phone is recovering. Nothing was registered, and nothing on this phone is deleted." (No API change; status with K is always for K's own vault, so there is nothing to ignore.)
   - **App Attest (iOS).** One App Attest key per identity, attested and bound at that identity's own register; iOS registers N with a new App Attest key each time (a rule of the app, not a limit of App Attest; N's identity, KEM and relay keys stay), so each registration's binding stays tied to its own key, and E's key and N's earlier ones are kept until the handshake completes (IOS-PLAN §4.9). From staging release 23 the binding N pairs with is its current registration's ("Pairing").
   - **Device attestation keys (Android)** (0.1.86; correction, found in review 2026-10-26). As App Attest on iOS, with one difference: **every attestation is a new key**. An Android Keystore key's attestation challenge is fixed when the key is generated, and each request's challenge names that request (§11.7), so Android cannot attest a key again: each register POST (a re-post of the same code after an `expired` slot, a repeat in a later flow, each re-register of N) and each enrollment or transfer attests a new key. The rules:
     - **Per identity.** Each identity (E, N) has its own keys (aliases `vettid.device_attestation.v1.slot<s>.<i>`, at most 64 per identity); N's registers never create, replace or delete E's keys, and E's never N's.
     - **Kept until settled.** A key is listed with the `recovery_id` it was registered for, and when it was made, before it is generated, and a listed key is never replaced. A POST's key is deleted only when **that POST** is settled not registered: the member API answered it with an answer that never forwards a POST (`429`, `503 release_starting` or `vault_unavailable`, `401 unauthorized`, `409 recovery_not_available`), or its own sealed answer was a readable refusal (`used` to a repeat included: the vault keeps the earlier key). A POST answered `202`, with no answer at all, or with anything else (`instance_moved`, `401 clock_skew`, another `503`, `recovery_unavailable`) keeps its key. **Settled by status with K:** when a register flow ends "maybe registered" and status signed with K shows the recovery active and not registered (`pending` or `available`), and no open was ever sent for it, the identity's keys made for that `recovery_id` more than 30 minutes earlier (past any queue) were not recorded and are deleted; a key an `ok` open was signed with is not. With 64 keys listed the identity makes no key and the register fails, nothing sent and nothing deleted; the phone says (`recover_too_many_attempts`, approved by the owner on 2026-10-26) "This phone has too many unfinished attempts. Contact VettID at support@vettid.org."
     - **Signing.** Opens and unlocks sign with the identity's newest key. On a readable `attestation` (decided before the PIN, not counted) to an open, a lost-ok unlock or an ordinary unlock, or when a key cannot sign (nothing is posted with it), the phone sends it again with the identity's other keys, newest first, each at most once. Outside a recovery, once an unlock with a key is answered `ok`, the phone keeps that key and deletes the identity's other keys that served no registration (an enrollment's or a transfer's re-post) or served that key's own registration; a key of another registration is not deleted this way.
     - **Pairing** (VAULT-MESSAGING 0.63.2 §11.14.6 "Pairing", ANDROID-PLAN 0.1.85). **Pairing with the named invitation** (0.67.0; owner decision of 2026-10-27, VAULT-MESSAGING 0.67.0 §11.14.6 "Pairing"). When the `ok` body carries `invitation_recovery_id`, and one of the phone's identities registered that `recovery_id`, that identity sends a single `hs.init` with it as `ctx` (with its own `ik`, relay key and `kem`), and the binding is that registration's attested key, verified as before. An id that none of the phone's identities registered is ignored (the walk). If that `hs.init` gets no `hs.resp` within the pairing timeout, or fails, the phone sends the lost-ok unlock again (it renews the invitation, uses no attempt and returns the id again) and then one `hs.init` with that id; that is the bound, two in all; the `hs.init` of the second try uses the `invitation_recovery_id` that the re-sent unlock's result returns, and when that result has no such member (for example the invitation was replaced, so there is no `vault_bundle` either) the phone goes straight to the walk. The re-sent unlock needs the PIN: the phone keeps the just-accepted PIN in memory only while the pairing screen is in front and forgets it when the app leaves the foreground, as secrets already are; if it was forgotten it asks for the PIN again, and a wrong one is an ordinary `bad_pin`. It never sends the same `hs.init` again on its own. Only after that does it walk the remaining `recovery_id`s newest first, then E. Without the member (a vault older than the next staging release after 23) the walk is unchanged: the identity sends `hs.init` with each `recovery_id` it registered for, newest first, each waiting the pairing timeout, before N falls back to E; it does not choose the `ctx` from the key that answered the `ok`. The vault's binding after the handshake is the attested key of the registration whose `recovery_id` was the `ctx` of the handshake that **completed**: the phone then keeps that registration's keys and deletes the keys of the identity's other registrations, and not before. It never deletes there the key an `ok` open was signed with, or a key whose registration it does not know (the key of an earlier build, untagged). A `ctx` that names no listed registration deletes nothing. Example: R1's open stored step 2; N registered R2 with A2; R2's open stored the state but its header write failed; A1's lost-ok unlock answers `ok`; `hs.init` with `ctx` R2 completes; the binding is A2, which is kept.
     - **Dropped with the identity.** A slot's keys go with the slot: the other identity's after the handshake, N's at the `401` drop of an N never registered, every identity's at a full forget, and all of them at the local wipe. A key listed by both identities (below) is deleted from the Keystore only when no identity lists it any more.
     - **Earlier builds.** The single key of the builds before identity slots (`vettid.device_attestation.v1`) is taken over once, before the identity in use first changes, by **every** identity the phone holds (during a reuse it may be either identity's key), each tagging it with the `recovery_id` its device state names while recovering (else with none). It is never generated, moved or deleted by the take-over, and an enrolled phone keeps unlocking with it.
     - As on iOS, the registration's attested key changes at a re-register, so the "Accepted gap" under "Pairing" applies to Android too.
   - **The two status reads.** Both the wall clock and the monotonic clock show at least 5 minutes between the two reads, and the two measures agree within 2 minutes; a clock that was set, or a reboot, between them restarts the pair. The same pair is required before the phone acts on a `200`.
   - **A day of refusals** counts from the first refusal and is staging-scaled (STAGING-TIME-SCALE). `bad_pin`, a backoff, and network or service failures (timeouts, `5xx`, `429`) are not refusals and do not count.
   - **A failed register.** Each register POST is judged **on its own**, not once per register flow, and is recorded durably before it is posted. A POST **got no `202`** when it was answered `503 release_starting` or `vault_unavailable`, `429` or `409 recovery_not_available`, or got no answer at all (a network failure or timeout before any answer); any other answer without a `202`, except a `401` (below), keeps N as unknown (it may have registered). Only the **first** POST for a recovery's code that got no `202` counts as not registered. A POST answered `202` was queued and may have reached the vault: a failure after it (the poll fails, times out, answers `retry`, or shows the unsealed slot status `expired`) means **maybe registered**, and the phone confirms it with the status signed with K. A readable refusal (`bad_code`, `too_early`, `attestation`, `no_recovery`, `no_backup`, sealed `expired`) settles that POST as not registered. Every later POST for the same code is a **repeat**, whatever the earlier one's outcome and whether or not it is in the same register flow; a re-post of the same code after a request whose slot showed `expired` is one. To a repeat, `409 recovery_not_available` (the member API's answer to any repeat once the first is recorded) and `used` mean **maybe registered**: the phone keeps the new registration and confirms it with the status signed with K (`registered` = registered for this recovery). Further retries with the same N, the same K and the recovery's code are always allowed; only a new identity is forbidden. A `401` at the register drops N's registration (N's identity and relay key; E and K stay) **only for an N that never had a registration answered `ok`, left maybe registered, or unknown**; a re-registered N may be the identity the vault adopted, so there a `401` drops nothing. An N dropped so no longer counts as one of the two.
   - **The codes that prove no step 1 on their own** (`busy`, `wrong_again`, `attempt_lost`, `exhausted`, `not_armed`, `closed`, `attestation`, the counter-down answer, the wait verdicts) settle **only the open they answer**, never an earlier unanswered open; the sticky rule above is unchanged. (`attestation`: owner decision of 2026-10-26.) For example, when a register's answer is lost after its `202` and the repeat with a new App Attest key is answered `used` (the vault keeps the first attestation), the open with the new key is refused `attestation` and the phone opens with the other key; that refused open counts as answered, so a recovery that ends later does not enter "could not tell" because of it.
   - **The history is saved before the open is posted.** Each open's entry in the per-open history is written durably first; if that save fails, the open is not posted. A post failure of any kind keeps the open's entry (a re-sent POST can be queued), and nothing after the post is accepted may remove an entry.
   - **Pairing** (0.63.0; owner decision of 2026-10-26). Each identity pairs only with its own `recovery_id` as `ctx`; for a re-registered N that is the `recovery_id` it **last** registered for. (0.63.2) **Pairing with the named invitation** (0.67.0; owner decision of 2026-10-27, VAULT-MESSAGING 0.67.0 §11.14.6 "Pairing"). When the `ok` body carries `invitation_recovery_id`, and one of the phone's identities registered that `recovery_id`, that identity sends a single `hs.init` with it as `ctx` (with its own `ik`, relay key and `kem`), and the binding is that registration's attested key, verified as before. An id that none of the phone's identities registered is ignored (the walk). If that `hs.init` gets no `hs.resp` within the pairing timeout, or fails, the phone sends the lost-ok unlock again (it renews the invitation, uses no attempt and returns the id again) and then one `hs.init` with that id; that is the bound, two in all; the `hs.init` of the second try uses the `invitation_recovery_id` that the re-sent unlock's result returns, and when that result has no such member (for example the invitation was replaced, so there is no `vault_bundle` either) the phone goes straight to the walk. The re-sent unlock needs the PIN: the phone keeps the just-accepted PIN in memory only while the pairing screen is in front and forgets it when the app leaves the foreground, as secrets already are; if it was forgotten it asks for the PIN again, and a wrong one is an ordinary `bad_pin`. It never sends the same `hs.init` again on its own. Only after that does it walk the remaining `recovery_id`s newest first, then E. Without the member (a vault older than the next staging release after 23) the walk is unchanged: after an `ok` to an unlock (a lost ok), N sends `hs.init` with each `recovery_id` it registered for, newest first (the invitation may be the earlier one's: an unlock that finishes an earlier N open's step 3 ends a later registration of N whose open stored nothing, §11.14.2), then falls back to E. The binding after the handshake is the attested key of the registration whose `recovery_id` was the `ctx` of the handshake that completed (the invitation's registration). **The invitation at a repeat.** A repeated open whose step 2 was not stored sets the invitation from the current registration. A repeated open whose step 2 was stored (by an earlier open of this recovery or of an earlier one) looks at the stored invitation: if it is for the **same identity** (the same `ik`: N registered again, on iOS with a new App Attest key), the vault sets it again from the current registration (the current `recovery_id` as `ctx`, its attestation binding, KEM and relay key), and the earlier recovery's invitation goes; if it is **another identity's** (E's, stored by E's open), it is kept, E pairs with E's `recovery_id`, and N falls back to E (and E's `recovery_id`) when no `hs.resp` arrives. So for N the binding after pairing is that of the registration whose open answered `ok`; when E's invitation was kept, it is E's. **Either way the repeat renews the invitation** (usable again, for 24 hours from the open) and drops a first handshake begun with it and not completed, also E's when N opens, as the unlock of "A lost `ok`" does. **The header's binding.** For a recovered phone's unlock key the header keeps an earlier binding (and the iOS counter advanced there) only when it is for the same attested key as the invitation's (the platform, the public key and the App Attest key id); otherwise the invitation's binding is used, and a binding that cannot be read never matches. (A guard: in the flows above, a new recovery's request has already removed the earlier registration's unlock key from the header.) **Accepted gap.** Until step 3 is stored the header's `next` part names the phone with the binding of the run that stored step 1. If a repeat stores the state and its header write then fails, and the registration's attested key changed (iOS), the new key's lost-ok unlock is refused (`attestation`, decided before the PIN and not counted) until the phone opens again while the recovery is still registered and before any unlock of this phone has succeeded; that open repeats through the `next` wrap and uses no attempt. After an unlock answered `ok` (for example with the earlier key, below) the phone pairs and does not open again: (0.63.2) that unlock completed step 3 and, in the same header write, removed the recovery record (whichever is current, §11.14.2), so an open then is answered `no_recovery` (refused at step 1, which may answer with random bytes), nothing used. An unlock with the earlier key in that state succeeds, and its header write binds the new key. **Deployment:** the vault release that carries vettid-vault #150 (staging release 23). Before it, a repeat after step 2 kept the stored invitation whatever its identity, without renewing it. N is reused for a later recovery only against a vault of staging release 23 or later (vettid-vault #150): before it, a repeat after an earlier N open stored step 2 leaves N's invitation under that earlier `recovery_id` with that registration's key, so N's `hs.init` with its latest `recovery_id` gets no `hs.resp`; the apps ship it only once staging release 23 is the vaults' release.

      Tests: a third identity is never registered; with both identities and refusals the unlock is tried N then E and nothing is deleted; the contact text appears only after a day from the first refusal (not for `bad_pin`, backoff or network failures) and its action opens a mail to `support@vettid.org`; a scanned code for another vault is refused before the claim, a typed one at the claim answer with E and K untouched; two reads count only with both clocks 5 minutes apart and agreeing within 2, and a set clock or reboot restarts the pair; a failed register is retried with the same N and a repeat refused `used` is harmless; a poll that fails after the register's `202`, and a `409 recovery_not_available` to a re-post of the same code after a request whose slot showed `expired`, are maybe registered and confirmed with the status signed with K; a `401` drops N, which then no longer counts; N is re-registered for a later recovery and opens with E's `unlock_secret`; a `wrong_again` for the second open does not settle the first; a failed history save means the open is not posted.

   While a wait runs the screen shows the date and time of the next
   possible attempt with a countdown, and the app keeps the registered
   recovery, so that the member comes back to this screen. After `ok`:
   `hs.init` with `ctx` = `recovery_id`, then `credential.get` as the
   holder; no `credential.recover`.

**Owner check and status.**

- The owner-check screen shows the presence notice when the answer says
  `present_recorded: false`: "Your vault could not record that you were
  here. If this stays for three days, your vault is no longer protected
  against a recovery started by someone else. Try again later. If it
  does not go away, contact VettID."
- Settings → Vault status gains **Recovery**, from `vault.status`:
  "Recovery: on. Attempts used: 0 of 10."; with attempts used: "Recovery
  attempts used: {n} of 10. If that was not you, change your password
  now, and your PIN as well. That gives you 10 new attempts and ends the
  old ones."; with ten used: "All 10 recovery attempts were used.
  Recovery is off until you change your PIN or your password.";
  `needs_check`: "Recovery: set up at your next check."; `off`:
  "Recovery: off (credential backup is off)."; unknown: "Recovery:
  cannot be checked right now." — never "0 of 10". Unknown for 24 hours,
  with the urgency of a used attempt: "For a day your vault has not been
  able to check its recovery attempts or record that you were here. If
  this goes on for three days, your vault is no longer protected against
  a recovery started by someone else, and until it ends you cannot
  change your PIN or password. This is a fault of the VettID service or
  an attack on it. Contact VettID."
- (0.1.119, VAULT-MESSAGING 0.83.8 §10.8) Settings → Vault status gains
  **Credential key**, the fingerprint of the member's current credential
  key in 4 groups of 4 hex digits ("Credential key: e939 754d 09aa
  a93a"), copyable, with the line "If you are an admin of a service,
  the other admins may ask you to read this out when you become an
  admin, or after you reset your credential. It is not a secret." (texts
  for the owner's approval). The key
  comes from `credential.version`, asked each time Vault status opens and
  after a transfer or a recovery completes, and from the answers of
  `credential.create`, `credential.rotate` and `credential.reset`; the
  row shows the new fingerprint after a rotation, a reset or a transfer.
  No blank row and no old value without saying so: while asking, the row
  shows a progress line; on an error, a timeout or a locked vault,
  "Credential key: cannot be checked right now." with **Retry** (as the
  Recovery row's unknown state); with `exists: false`, "Credential key:
  none yet" (texts for the owner's approval).
  `core/crypto` computes it beside the `ik` fingerprint and passes the
  §16 vector.
- History shows `recovery.attempt` entries: "Recovery attempt 3 of 10",
  at the counter's time, with "Successful." or "Not successful. If this
  was not you, change your PIN or your password now." and the outcome
  of the matching `recovery.open` entry ("Wrong PIN or password."), or
  "Details not available." when the vault has none, and the phone's
  name in its self-reported form, "From a phone that calls itself
  “Pixel 7”." (0.1.52: the titles, details, the matching and the name's
  rules are §4 "Event titles"; the vault records the name from
  VAULT-MESSAGING 0.50.0). Notifications: `recovery.attempt`
  (urgent), `recovery.change_required`, `recovery.counter_unavailable`.

**Change PIN** (Settings → Vault → PIN; `pin.change`, now a credential
operation). One flow: the current PIN, the new PIN twice (the app's
weak-PIN rules as at enrollment), then the credential password, sent
together with a new epoch's secret (0.1.43: a new candidate, stored
first). Texts: success "Your PIN was
changed. Your vault's recovery now has 10 new attempts for the new PIN
and your password."; `busy`: "The service is busy right now. Nothing
was changed. Try again in a minute."; `counter_unavailable`: "Your PIN
cannot be changed right now, because your vault cannot reach its
recovery record. Nothing was changed. Try again later."; `bad_pin` and
`bad_password` as at the owner check (they count as failed checks). The
app moves to the next epoch only with the answer. Refused while the
vault is held, as before. (0.1.43) Refused before anything is sent
while four earlier changes are unanswered, for a PIN change and a new
phone secret alike: "Lock your vault and unlock it again first. Earlier
changes from this phone got no answer, and this phone needs to learn
which one your vault holds before it makes another. Nothing was
changed." When the member came from a "not you" notice
about attempts, the app says first: "Changing only the PIN gives
whoever is guessing ten new tries at the same password. Change your
password too."

**Replacing the vault's keys, once** (0.1.88; owner decisions
2026-10-27; VAULT-MESSAGING 0.68.0 §3.5.5, §11.14.9, §15 item 42). A PIN
change or a password change leaves the vault's keys as they were, so an
older copy of the vault (an old phone with the old PIN, an old header
and state a replaying host presents) still runs. The member decides
whether to end that, because the rotation sends every connection a
notice. `credential.rotate` now replaces the whole set: the relay key
and tokens, the identity and KEM keys, the wake key and the credential
key (vault: a staging release after 23).

- *When.* On the success screen of a PIN change or a password change:
  after the answer that decided it applied, and after a lost answer
  settled "went through" **while the member is still on the change
  screen**. Not when a lost answer resolves in the background or at a
  later start, and never after "didn't go through". A prompt, not a
  banner: shown once for that change, over that screen only. One prompt
  for both kinds of change.
- *Texts (all approved by the owner, 2026-10-27).* Title: "Also replace your vault's
  keys?" Body: "So an older copy of your vault, opened with your old PIN or password, can't be used to reach your connections. Your connections are told about your new keys." Buttons: **Replace keys** and **Not now**.
- **Replace keys** opens the rotation of Settings → Security →
  Credential, whose row and screen title become (approved, owner 2026-10-27) "Replace your
  vault's keys" (they were "Rotate the credential key" and "Rotate your
  credential key"), with the password asked there as before. **Not now**,
  a back press or any other way out means no: nothing is stored, no
  banner follows, and the app does not ask again for that change. The
  member can still replace the keys from the credential screen at any
  time; nobody is reminded.
- *Removed.* The persistent banner over every screen (release R,
  `rotate_offer`, "You can now rotate your vault's keys: every older
  copy of your credential stops working.", "Rotate now") and the offer
  after a transfer.
- Tests: the prompt after an applied PIN change and an applied password
  change; after a lost answer settled "went through" on the change
  screen; none after "didn't go through", after a settlement in the
  background or at a later start, or after a transfer; "Not now" and back
  store nothing and show nothing at the next start; "Replace keys" opens
  the rotation; no banner anywhere.

**A lost answer to a PIN or password change** (0.1.45, for the owner's
approval; VAULT-MESSAGING 0.44.0 §11.14.9 "A lost answer"). Today
(master b54685f) `VaultDevice.requestWithId` sends the same id three
times and then throws "no response", which the screen shows as a
generic failure; the member's retry is a new request with the old blob,
`Credential.credOp` turns the vault's `stale_credential` into a fetch
and a resend with the same typed PIN or password, and after an applied
change that resend is answered `bad_pin` or `bad_password` and counted.
From this version:

- **Before the send**, in the same atomic write of `account.bin` as the
  PIN change's candidate (or alone, for a password change), an
  `UnresolvedChange(type, innerId, sentVersion, exp)`; a write that is
  refused stops the operation with the existing "could not save" text.
  The request carries `exp` 10 minutes after the vault's clock as last
  seen (the `ts` of the newest sealed answer plus the elapsed
  `SystemClock.elapsedRealtime()`). The sent request (id and body) stays
  in the view model's memory only.
- **No answer** after the three sends: no failure is shown, the new
  entries stay, and a `ChangeResolver` runs at once, at every
  reconnection and at start-up: it resends the same request (same id
  and body) while `exp` has not passed and asks `credential.version`;
  version + 1 → `credential.get`, UTKs topped up, the candidate made
  current, the success text; the same version in an answer stamped more
  than 1 minute after `exp` → "not changed"; earlier → resend or ask
  again (30 s doubling to 5 min); anything else → the candidate left to
  the next unlock and that answer's own path. While a change is
  unresolved, `changePin`, `changePassword`, `renewPhoneSecret`, the
  owner check and every other `credOp` are refused at once (0.1.46: no
  waiting for the resolver), with the "still checking" text while the
  vault can be reached and the "unreachable" text while it cannot.
- **`stale_credential`** to `pin.change` or `credential.password.change`
  is not retried by `credOp` with the typed secrets. (0.1.46) It decides
  **not applied**: the marker is cleared, the blob fetched, and the
  "not changed" text shown. The resolver is not asked, because the
  version moved for the earlier operation that made the blob stale.
- **An answer** decides by itself: success even when the confirmation
  write fails (the marker then stays and the resolver or the next unlock
  confirms); `bad_pin` / `bad_password` clear the entry that was wrong
  and keep the new ones; the other refusals keep their texts.
- **Unlock while a PIN change is unresolved** (or its PIN uncertain,
  below): the PIN screen asks for the previous PIN and sends it with the
  current record. (0.1.46) `ok` does not decide the change: the marker
  stays and the resolver decides once the vault runs, since a queued
  copy may still apply until `exp`. On `device_secret`, the other
  unconfirmed candidates (an unanswered renew's) are tried first with
  the previous PIN already typed, newest first. Only when they all
  answer `device_secret` does the screen ask for the new PIN and try the
  change's candidate (the typed PIN is never reused for it). A password
  change does not change the unlock; the resolver runs after it.
- **Texts (draft, shared with the iPhone app)**:
  - checking: "Your vault hasn't answered yet, so VettID is checking
    whether your PIN was changed. Keep your new PIN at hand." (password:
    "… whether your password was changed. Keep your new password at
    hand.")
  - applied: the usual success text.
  - not applied: "Your PIN was not changed. You can try again." (password:
    "Your password was not changed. You can try again.")
  - unreachable: "VettID can't reach your vault right now, so it doesn't
    know yet whether your PIN was changed. It will check as soon as it
    can. Keep both your old and your new PIN at hand." (password: the
    same with "password")
  - another action while unresolved and unreachable: "VettID is still
    checking whether your last change went through. Try again when your
    vault can be reached."
  - unlock, first step: "Enter your previous PIN" with "Your last PIN
    change got no answer. If it went through, VettID will ask for your
    new PIN next."
  - unlock, after `device_secret`: "Your PIN change went through. Enter
    your new PIN."

(0.1.46, approved by the owner 2026-10-18; VAULT-MESSAGING 0.45.0) In addition:

- **Nothing else in flight.** Before `UnresolvedChange` is stored, the
  outbox holds no entry of a credential type and no credential request
  is waiting for its answer. Otherwise the app flushes and waits for
  those answers for up to 30 s, then refuses with "VettID is still
  finishing an earlier request to your vault. Nothing was changed. Try
  again in a minute." The `account.bin` update that stores the marker
  refuses when a marker with another `innerId` exists, so a double
  submit or the PIN and password screens together cannot overwrite it.
  (0.1.47) A pending request is settled only by its answer, or by the
  `ts` of a vault answer more than 1 minute after its `exp`; events and
  other vault messages settle nothing. When every pending request should
  have expired by the phone's estimate, the app may send one
  `credential.version` to obtain a vault time.
- (0.1.47) **A renew is settled before a PIN change.**
  `renewPhoneSecret` stores an `UnresolvedChange` for
  `vault.secret.renew` before sending, as for a change. (0.1.48) An
  answer to the renew's own request decides it, any refusal
  (`stale_credential` included) as not applied; only a renew with no
  answer goes to the resolver, which decides by `credential.version` with
  the same table.
  `changePin` is sent only once no renew is unresolved: while one could
  still apply, it is refused with the "earlier request" text above; when
  the version cannot decide, it is refused with "VettID couldn't confirm
  your last new phone secret. Before you change your PIN, lock your
  vault and unlock it again: your PIN hasn't changed, so this doesn't
  use an attempt." and a "Lock and unlock now" button. That unlock
  confirms the renew's candidate or the current record. Trying other
  candidates with the previous PIN at an unlock stays only as the
  fallback for a renew candidate left from before this rule.
- (0.1.48) **Sent with the vault's current blob.** Under
  `credentialLock`, after the pending requests are settled and before the
  marker is stored, `changePin`, `changePassword` and `renewPhoneSecret`
  ask `credential.version`. When it differs from the held blob's version
  they run `credential.get`, keep the blob, and continue with it when its
  version equals the vault's. Otherwise they stop with nothing sent and
  the "earlier request" text. (0.1.50) With no answer they stop with
  the plain network failure text, "VettID could not reach the service.
  Check your connection and try again." (`data_failure_network`), not
  the "unreachable" text above, which is for a change that may be
  pending: here nothing was sent. An error answer, an answer without a
  `version`, or `exists: false` counts as "differs": they run
  `credential.get` and continue only with the vault's current blob (the
  version the answer gave, or, when it gave none, the blob
  `credential.get` returned); otherwise the "earlier request" text.
  Tests: an owner check, a name change and a `credential.unlock` whose
  answers are lost, then a PIN change sent with the refreshed blob, and
  a lost `stale_credential` that is never read as applied.
- **No lock-and-unlock flow while unresolved.** `ReleaseUpdate` refuses
  to start, retry or abandon an update while a marker exists or a PIN is
  uncertain, with the "still checking" text. Every other flow that would
  unlock with a PIN typed on its own screen does the same, (0.1.47) "Finish
  the move" on a transfer's new phone included. Only the unlock screen's
  two-step prompts send a PIN with a candidate. A PIN typed
  outside the two-step unlock screen is never sent with a candidate.
  Locking stays possible.
- **Ended without a decision** (another version, no credential, an
  alarm): no "Try again" button. After a PIN change the PIN is marked
  **uncertain** in `account.bin`: the owner check and the other
  PIN-carrying operations are refused, and the app offers "Lock and
  unlock now", which uses the two-step unlock. That unlock's `ok` (the
  previous PIN) or a candidate's confirmation (the new PIN) settles it.
- **Telling the member.** The resolver's decision is published
  app-wide: a notice on the main screen until dismissed, and a
  notification while the app is in the background. A change screen
  opened later ignores a decision it did not start.
- (0.1.55) A `forbidden` answer from the vault to the resolver ends the
  change: "Another phone became the holder" below.
- **Any failure after the marker is stored** other than a vault answer
  (cancellation, an error while opening the answer) is handled as no
  answer: the request is kept when available, the resolver runs, and the
  "checking" text is shown. The send runs in the manager's scope, not
  the screen's.
- **Texts (draft, shared with the iPhone app)**:
  - gate, vault reachable: "VettID is still checking whether your last
    PIN change went through. This can take up to about 10 minutes. Try
    again then." (password: "… your last password change …")
  - gate, vault unreachable: the existing "still checking … when your
    vault can be reached" text.
  - something else in flight: as above.
  - ended without a decision, PIN: "VettID couldn't confirm whether your
    PIN was changed, because something else changed in your vault at the
    same time. To find out without using an attempt, lock your vault and
    unlock it again: VettID will ask for each PIN in turn." Button "Lock
    and unlock now".
  - ended without a decision, password: "VettID couldn't confirm whether
    your password was changed, because something else changed in your
    vault at the same time. Either your previous or your new password
    may be the current one."
  - one-time notice, applied: "Your PIN change went through. Use your
    new PIN from now on." (password: "Your password change went through.
    Use your new password from now on.")
  - one-time notice, not applied: "Your PIN change didn't go through.
    Your previous PIN is still your PIN." (password: "Your password
    change didn't go through. Your previous password is still your
    password.")

**A lost answer to New credential** (0.1.51; owner decisions of
2026-10-19; VAULT-MESSAGING 0.48.0 §11.14.9 "A lost answer to
`credential.reset`"; vettid.org #358). A reset that applied without its
answer reaching the phone leaves the vault at version 1 under a new key
while the phone holds the old blob, and the next credential operation
would raise a clone alarm.

- **Hidden until done** (owner decision 2026-10-19). Settings →
  Security → Credential does not show the **New credential** row
  (`new_credential_row`), and `CredentialNewRoute` cannot be reached,
  until the rest of this section is implemented and tested. The
  repository method stays.
- **Sent as a change is.** `newCredential` runs under `credentialLock`:
  the pending requests are settled, then `credential.version` as in
  "Sent with the vault's current blob" above. The `key` of that answer
  is stored with the marker: `UnresolvedChange` of type
  `credential.reset` gets a `heldKey` field. An answer without `key`
  stops with nothing sent and the "earlier request" text. The request
  carries `exp` (10 minutes, the vault's clock as for a change) and is
  kept in memory, the same `innerId` and body, until decided.
- **The gate.** While the marker exists, every other credential
  operation (owner check, renew, PIN and password changes, rotation,
  critical items, wallet signing, transfer approval, vault deletion) is
  refused at once with the gate's texts, reset wording. Unlocking is
  not affected: a reset changes neither the PIN nor the phone secret.
- **The resolver** resends the same request while `exp` has not passed
  and asks `credential.version`:
  - another `key` than `heldKey`, or a lower `version`: applied. It runs
    `credential.get`, keeps the blob (opened with the new password),
    sends `credential.ack`, tops up with `credential.utk.get`, drops
    the local copies of critical items, clears the marker;
  - the same `key` and `version` in an answer stamped more than 1
    minute after `exp`: not applied; clears the marker;
  - the same in an earlier answer: resend or ask again (30 s, doubling
    to 5 minutes);
  - anything else (no credential, the same key with another version,
    an alarm): ended without a decision, no "Try again" button; an
    alarm opens the alarm screen.
- **An answer that arrives** decides by itself: the new blob is
  success; every refusal, `stale_credential` included, is not applied,
  and `stale_credential` fetches the blob without retrying the typed
  secrets.
- **Tests**: a reset whose answer is dropped and that applied (decided
  by the new `key`, no alarm, the next owner check sent with the
  fetched blob); a dropped reset that never reached the vault (decided
  after `exp` + 1 minute); a reset from a held blob of version 1
  (decided by the `key` alone); a resend answered from the vault's
  cache; an owner check refused by the gate while the marker exists;
  the hidden row.
- **Texts (draft, shared with the iPhone app)**:
  - checking: "Your vault hasn't answered yet, so VettID is checking
    whether your new credential was made. Keep your new password at
    hand."
  - unreachable: "VettID can't reach your vault right now, so it
    doesn't know yet whether your new credential was made. It will
    check as soon as it can. Keep both your old and your new password
    at hand."
  - gate, vault reachable: "VettID is still checking whether your new
    credential was made. This can take up to about 10 minutes. Try
    again then."
  - ended without a decision: "VettID couldn't confirm whether your new
    credential was made, because something else changed in your vault
    at the same time. Either your previous or your new password may be
    the current one."
  - one-time notice, applied: "Your new credential was made. Use your
    new password from now on. Your critical items were deleted with the
    old credential."
  - one-time notice, not applied: "Your new credential wasn't made.
    Your credential, its password and your critical items are
    unchanged."

**Another phone became the holder** (0.1.55, approved by the owner
(2026-10-20); VAULT-MESSAGING 0.51.1 §11.14.9 "Another phone became the
holder"; found while implementing the reset's lost answer on iOS). For
both sections above (`pin.change`, `credential.password.change`,
`vault.secret.renew` and `credential.reset`):

- **A `forbidden` answer from the vault** to any request the
  `ChangeResolver` sends (the resend of the same request,
  `credential.version`, `credential.get`, `credential.ack`,
  `credential.utk.get`, or any other) ends the unresolved change: the
  `UnresolvedChange` and the change's candidate are cleared from
  `account.bin`, the PIN is not left uncertain, and the gate opens. This
  also holds when `credential.version` had already shown "applied" and a
  later fetch, acknowledgement or top-up is answered `forbidden`.
- **The notice** is the one-time notice of "Telling the member", with
  the existing text "Your vault moved to a new phone"
  (`data_feed_device_replaced`, the title the app shows for
  `device.replaced`), not an "applied" or "not applied" text. No "Try
  again" button.
- **Only the vault's own answer counts**: an error response with code
  `forbidden` opened under the device's session with the vault and
  answering that request's id. Network errors, timeouts, HTTP statuses
  and errors of the relay, the member API or the host, an answer that
  does not open, and every other `VaultFailure` are no answer: the
  marker stays and the "unreachable" text is shown.
- **Nothing is erased.** This `forbidden` is not a proof for
  `HolderPolicy`: the keys and local state stay until what it already
  takes as proof, such as `device.unlinked{transferred}` or
  `device.unlinked{replaced}`.
- **Tests**: a change and a reset whose resolver gets `forbidden` from
  the vault (to the resend, to `credential.version`, and to
  `credential.get` after "applied"): marker and candidate cleared, the
  gate open, the notice shown once, no wipe; an HTTP 403, a `forbidden`
  from the relay, the member API or the host, and a timeout: the marker
  stays, "unreachable" shown.

**Passwords** (enrollment, password change, reset; VAULT-MESSAGING
§11.14.7). The meter that scored length and character classes, and the
25-entry list, are replaced:

- the rules as the member types: at least 12 characters (counted as
  characters, not bytes), not one character repeated, not on the shared
  common-password list, not the PIN, and an estimated guessability of
  at least the vault's minimum, from an on-device estimator with its
  word lists in the app (no network). The app's threshold is a little
  above the vault's, so that a password the app accepts is rarely
  refused;
- under the field, the reason, in words: "Use at least 12 characters.",
  "That is one character repeated.", "That is a very common password.",
  "Don't use your PIN as your password.", "This is easy to guess. Add
  more words or make it less predictable." and a short hint from the
  estimator ("Avoid names, dates and keyboard runs."); a positive line
  when it passes: "Strong enough.";
- the vault's `weak_password{reason}` shown with the same texts;
- the password is normalized to NFC before it is used or sent, as the
  vault does;
- a shared test file of passwords with expected verdicts is run against
  the app's estimator in CI. Before production, the minimum is tried
  with real people typing on phones; if many honest choices are refused,
  the owner decides the figure again;
- the estimator's and the lists' licences are read before they are used.

**Transfer** (VAULT-MESSAGING §11.14.10).

- *New phone.* It makes its phone key and sends `unlock_secret` in its
  `hs.init`. After `device.paired` and the credential, one screen:
  **Finish the move**, "Enter your PIN on this phone to finish moving
  your vault." It sends `vault.lock` and then `vault.unlock` with the
  new secret; on success: "Your vault is on this phone now." If the
  unlock is answered `transfer_incomplete`: "The move to this phone did
  not finish. Approve it again on your old phone." The step can be
  postponed ("Later"); the app asks again at its next start until it is
  done. (0.1.72, VAULT-MESSAGING 0.55.10 §11.14.10 rule 5.) The new
  phone waits **11 minutes** after it started its `hs.init` for
  `device.paired` or `device.pair.rejected`, not 10: the vault counts
  its 10 minutes from the `hs.init` it receives, so an approval near the
  end could otherwise reach a phone that had dropped its handshake,
  attested key and epoch-1 secret. Only after the 11 minutes does it
  drop them and offer a new code. (0.1.76, owner decision 2026-10-23.)
  **Back while the transfer waits** (0.1.141, owner decision b,
  2026-11-24, Ground Control #17837). The rule follows the live
  transfer, not the setup stage. It holds from the moment the comparison
  code is shown, and after a restart from the moment the app finds a
  transfer waiting (`SetupStage.TRANSFER_WAITING`), even before the
  transfer screen has read it back or when that read fails (a
  `TRANSFER_WAITING` shown only to tell a move that stopped is an ended
  transfer as soon as the screen has said so). It ends when
  the transfer ends in any of the ways in this section: paired,
  rejected, abandoned, its session ended (`mailbox_unknown`, sign-out or
  wipe), stopped for a malformed `device.paired` ("The move stopped on
  this phone"), or dropped at the end of the settlement window. While it
  holds, Back (the system Back, and the top bar's where the step has
  one) never leaves the move screen for "Your account already has a
  vault" or for the welcome screen, whether or not this phone redeemed
  a setup code. Before minute 10 Back opens the existing "Cancel the
  move?" confirmation, as today: "Keep waiting" stays on the move
  screen, and a confirmed cancel abandons the transfer (one refused at
  minute 10 returns to the waiting or checking screen). From minute 10
  to the end of the settlement window Back does nothing, since no
  abandon is offered there. The member can leave the app, as the
  checking text says. The window ends by itself: the move completes if
  the old phone approved in time, and otherwise a new code is offered. After the transfer ends, Back and the ended screens' own
  Back button go where the phase, read again, says: welcome on a phone
  with no redeemed setup code, "Your account already has a vault" with
  one. A `TRANSFER_WAITING` read before the end never decides it.
  Why: `leaveMove` sends any setup stage, `TRANSFER_WAITING` included,
  to "Your account already has a vault". On a phone that never redeemed
  a code that is wrong, and with one it hides a live move and offers
  recovery and a new vault beside it. No new text. Tests:
  - Back before minute 10 opens the confirmation, and Keep waiting
    stays.
  - From minute 10 and during the settlement window, Back does nothing
    and nothing is abandoned.
  - After a restart while waiting, Back before and after the screen
    reads the transfer back, and when that read fails, keeps the move
    screen.
  - A confirmed cancel refused at minute 10 returns to the waiting or
    checking screen, not the first step.
  - After an app lock and unlock while waiting, Back keeps the move
    screen.
  - After each ending (rejected, dropped, session ended, the move
    stopped, abandoned), Back and the Back button reach welcome, or
    "Your account already has a vault" with a redeemed code, even while
    the phase still reads `TRANSFER_WAITING`.
  - With a redeemed setup code, neither recovery nor "Set up a new
    vault anyway" can be reached while the transfer waits.
  - Back from the other setup stages is unchanged.

  **A different code while the transfer waits** (0.1.142, owner
  decision a, 2026-11-24, Ground Control #17899). The same code is
  recognized first, as before (same `r` and `c`, whatever its `exp`,
  VAULT-MESSAGING 0.88.3 §11.14.10 rule 5): back to that move's screen,
  nothing dropped and nothing asked. A waiting transfer whose code this
  phone no longer knows treats every code as different. Before minute
  10, a different code that passes the local checks (an invalid or
  expired one says so as today and changes nothing), scanned or pasted
  while the transfer is live (also at the first step after a restart),
  first opens the same "Cancel the move?" confirmation. "Keep
  waiting" returns to the move screen as it stands, and the new code is
  not used. "Cancel the move" abandons the waiting transfer, and the
  new code starts only after that abandon is done and saved. An abandon
  refused because minute 10 was reached meanwhile, or a confirmation
  still open at minute 10, returns to the waiting or checking screen:
  the new code is not used and nothing is dropped. From minute 10 to
  the end of the settlement window a different code is refused, as any
  new code is then, with no confirmation and nothing dropped (no abandon
  from minute 10, as above). Android shows its general busy text, the
  iPhone §14 "A move still under way". (0.1.144) Android already
  refuses a new code from minute 10, as before this paragraph: the
  repository's `transferPinned` holds for every waiting transfer whose
  code is known, through minute 11 and the settlement (since the A6
  audit, #187). Why: a different code dropped the
  waiting transfer at once, losing it if the old phone had already
  approved. No new text. Tests (0.1.142):
  - The same code goes back to its move screen and asks nothing.
  - Before minute 10, a different valid code opens the confirmation;
    Keep waiting keeps the transfer and drops nothing; Cancel the move
    abandons it, then starts the new one.
  - Cancel the move confirmed but refused at minute 10, and a
    confirmation open as minute 10 passes: back to the waiting or
    checking screen, the new code not used, nothing dropped.
  - A different code at minute 10:30 and in the settlement window is
    refused and drops nothing.
  - A different code at the first step after a restart, before the
    transfer is read back, scanned and pasted: before minute 10 it opens
    the confirmation, from minute 10 it is refused; nothing is dropped
    either way.
  - An abandon whose save fails starts no new code.
  - A waiting transfer whose code is not known (the iPhone's adopted
    pin): a re-scan of the same code is treated as different.
  - An invalid or expired different code says so and changes nothing.

  The 11 minutes are one deadline, measured from the moment the app
  started its `hs.init`; no user action extends it. At the deadline the
  app **collects its mailbox for a settlement window** before it drops
  anything (0.1.121; VAULT-MESSAGING 0.85.2 §11.14.10 rule 5; owner
  decisions a and a/a of 2026-11-05): the relay's advertised
  `visibility_timeout_seconds` (clamped to at most 300) + the long-poll
  cap (25 s) + 5 s, about 90 s (60 if the registration gives none; clamped to 0 to 300); it does not extend the vault's 10 minutes. A `device.paired{transfer}` for this
  transfer, opened under the transfer's session, is applied and the
  move completes (credential take-over). A `device.pair.rejected`
  (from any of the app's collects, the loop's included) ends it at once
  as REJECTED, never as dropped; no abandon is offered during the
  window, nor from the end of the vault's 10 minutes (minute 10 to 11);
  an abandon chosen before then ends the transfer as abandoned. When the window ends with neither, the app drops the keys
  as above and offers a new code. The window runs in the background
  (the start screen does not wait; the transfer stays pinned: no
  enrollment starts; a new code can be scanned only after the window
  ends; one window at a time), in the manager's scope, not a screen's.
  An app stopped during the window runs a full window again at its next
  start. The app lock does not pause the window; Finish the move is
  asked after the unlock. The app never cancels its own collect while it
  is out at the relay: each collect's `wait` is min(25, time left − 5 s),
  its request timeout longer than `wait` + 10 s, `wait=0` while the collect loop already
  long-polls, and the window ends with one `wait=0` collect (if it fails, the app
  drops). A failed
  collect is retried with backoff until the window ends. The screen
  hides the comparison code during the window and says it is checking
  whether the old phone approved in time (NEW text, for the owner). A
  session that ends during the window (`mailbox_unknown`, sign-out or
  wipe) is reported as ended, not as dropped. (0.1.129, as built in
  vettid-android #307.) **A cut or a freeze moves the
  window's end out.** A collect that may have been handed the
  `device.paired` when it was cut (a request of the app's abandoned or
  failed with anything but a relay status, or the collector's request
  cut or lost) or across a freeze of the process (a gap of more than
  10 s in a 1 s heartbeat that runs with the window) may hold it under a
  lease of one visibility timeout V. The end then moves to the later of
  the end and that lease's end + 15 s, never past the window's first
  end + V + 35 s. A lease starts at its request's send + the request's
  long-poll wait, and for a cut not before the cut was noticed. Only cuts
  noticed since the window began count: a cut noticed just before it
  starts can leave a lease that ends up to about 10 s past the window's
  first end, and only when the app is back within about 40 s of that
  poll. The owner chose to leave that as it is (decision a, 2026-11-13):
  the collector's round the window waits for and the window's last
  collect cover it in practice. A paired transfer completes at any later start, whatever its
  age. Tests: a `device.paired` at 10 minutes 30 seconds is accepted;
  nothing is dropped before 11 minutes; at the deadline a waiting
  `device.paired` is applied; a `device.paired` leased to a killed
  app's collect is applied within the window; a rejection in the window
  ends as REJECTED; a failed collect is retried; killed during the window: a full window at the next start; the code is hidden and the checking text shows; the window ends with one `wait=0`; an ended session is reported as ended; one window at a time; nothing waits: dropped
  at the window's end and a new code offered; no collect is canceled
  while out; no user action extends the deadline; a paired transfer
  completes at a later start; killed before the deadline, started after
  it: the window at the start, then applied or dropped.
- *Old phone, approving.* As before, the PIN and the password together.
  `busy`: "The service is busy right now. Nothing was moved. Try again
  in a minute." (the transfer stays open). (0.1.72) Before it sends
  the approval the app renews the standing token it issued to the vault
  for its own mailbox (`relay.token.issued{kind: "standing"}`, deposited and answered `201` by the relay before the approval is deposited), so that the vault's
  deposit token has its full 30 days from the approval and the vault can
  deliver `device.unlinked{transferred}` for that long (VAULT-MESSAGING
  0.55.10 §11.14.10; vault change of release L, staging release 23).
- *Old phone, after the approval* (decided by the owner on
  2026-10-15). The approval answer `{"unlink": "after_new_unlock"}`
  means: keep the keys, and record the approval's time. The app shows,
  and keeps showing at every start: "Finish the move on your new phone.
  This phone keeps your vault's keys until your new phone has finished
  the move, and until your vault has confirmed it. Once your new phone
  works, you can remove VettID from this phone. Before you give this
  phone away, remove VettID from it or reset it." It sends nothing to
  the vault until the day-7 check below. On `device.unlinked{reason: "transferred"}` it deletes the
  phone key, the device key and the app key and erases its local state,
  then shows "Your vault has moved to your new phone. VettID has removed
  its keys from this phone." Until then it offers **The move didn't
  finish**: "Use this if your new phone cannot open your vault. If your
  new phone opens the vault, ignore this." It asks
  for the PIN and unlocks with this phone's own keys; on success: "This
  phone is your vault's phone again. Start the move again when you are
  ready."; otherwise: "Your vault could not be opened from this phone.
  Contact VettID within a day of the failed move: it may be repairable."
  There is no "Delete now" button.
- *Old phone, the day-7 check* (0.1.72; VAULT-MESSAGING 0.55.10
  §11.14.10, owner decision of 2026-10-23). At its first start 7 days
  or more after the approval, and at every start and foreground after
  that, the app asks the vault (`device.list`) before it erases
  anything. A definite answer that this phone is no longer the vault's
  app: it erases as for the notice and shows "Your vault has moved to
  your new phone. VettID has removed its keys from this phone." A
  definite answer that this phone is still the vault's app: it erases
  nothing and ends the keep. **No answer** (the vault locked,
  `lock_pending`, a timeout, offline, a `token_revoked`, which is read
  as no answer and still gets one `device.list` at each start and
  foreground): the result is not known; the app erases nothing, keeps
  its keys and shows "Your vault has not confirmed the move to this phone. Once your new phone opens your vault, remove VettID from this phone.", and checks again at each start and
  foreground, until it gets a definite answer. A check that is
  cancelled or interrupted (the app is stopped, the phone locks) never
  erases. **A definite answer** is only the response to this check's own
  request: a `device.list` response opened under this phone's session
  with its vault whose `re` is the check's request `id` and whose
  `status` is ok; any other message (an earlier `device.list` response
  among them) and any error status is no answer. The phone is still the
  vault's app only if the list holds its own device `id` with kind
  `app`; it is no longer the vault's app only if the list does not hold
  that `id`. **Recording:** the app keeps, with its transfer record, a
  generation that every change of the record raises. Before it asks it
  reads the record and notes the generation; after the await it
  re-reads the record. If the record is gone or its generation changed
  meanwhile (the notice erased it, "The move didn't finish" ended the
  keep, a lock or another check changed it) it acts on nothing and
  records nothing; the next start or foreground checks again while a
  keep remains. Otherwise it writes the result conditionally on the
  noted generation, and records "kept, not done", or acts on a
  definite answer, only if that write succeeds; a failed write records
  nothing and the check runs again. A removed phone gets no answer at
  every check (the relay refuses its deposits), so it erases on the
  notice or when the member removes VettID; the notice is kept for the
  deposit token's 30 days. A vault that never answers keeps the old keys
  on the phone indefinitely; with an honest host they are useless at
  the vault, and past the 30 days the member removes VettID from the old
  phone. Tests: the vault locked on day 7 (no erase, notice shown,
  checked again at the next start); a timeout; a cancelled check; a
  the renewal is deposited before the approval, and the vault's pending
  unlink holds the renewed token; a failed conditional write or a changed generation (nothing recorded, the
  check runs again); a `device.list` response with another `re` (no
  answer); a `token_revoked` (one `device.list` per start); a definite
  "no longer the vault's app" (erase); `device.unlinked{transferred}`
  (erase).
- (0.1.88, VAULT-MESSAGING 0.68.0 §11.14.10) **A transfer rotates the
  vault's keys by itself**, as a completed recovery does: the credential
  key at the approval, and the relay key, identity and KEM keys and wake
  key after the new phone's first unlock ("Finish the move") and after
  the relay accepted `device.unlinked{transferred}` (anyway from day 7).
  The apps have no step for it and no longer offer a rotation after a
  transfer (the shell banner of release R is removed). The new phone's
  screens do not change (History only); History shows `identity.rotated`
  with the approved detail below, or `identity.rotation_failed`, which the
  vault tries again at the next unlock. The old phone sees nothing new.
  A PIN change and a password change are asked once: §4 "Replacing the
  vault's keys, once". Vault: a staging release after 23.
- (0.1.50; VAULT-MESSAGING 0.47.1 §3.5.9) **A rotation during a
  credential alarm.** Before "Rotate now" while an alarm is open, and
  when a rotation is answered `rotation_required` or
  `credential_frozen`, the app asks `credential.version`. When the
  `version` or the `key` differs from those of the blob it holds, it
  runs `credential.get`, keeps the blob, sends `credential.ack` and
  retries the rotation once. While the answer shows the alarm `frozen`,
  it asks for the member's confirmation first. (The vault answers a
  superseded blob in `rotation_required` with `rotation_required`, not
  `stale_credential`, and spends the UTK.) Tests: a clone used first,
  then the holder's rotation succeeding after one fetch; a second
  `rotation_required` after the retry is shown, not retried again.

**Other screens.**

- **A connection suspended for two successors** (`identity.rotate_conflict`):
  the connection's tile shows "Suspended: verify again" and its detail
  explains "This connection's vault announced two different new keys.
  That can mean someone holds an old copy of their vault. Nothing is sent
  or received until you check." It shows both candidates' fingerprints
  (8 groups of 4 hex digits each) and asks the member to compare them
  with the fingerprint the other person reads from their own app, in
  person or on a call; **This one matches** (for either) sends
  `connection.rotation.resolve`, after a confirmation; **Neither matches**
  offers to remove the connection and invite again with a safety code.

- Settings → Security → Advanced security (0.1.124) → **New phone secret** (`vault.secret.renew`): the
  PIN and the password; "Your phone now uses a new secret for this
  vault." It replaces the vault's DEK, so a secret that leaked by
  another route opens no later stored state. (0.1.43) The screen says,
  before the PIN: "If something ran as VettID on this phone, a new
  secret alone is not enough: move your vault to another phone, or
  recover it." Until the form 2 secret ships, code that ran as the app
  could have computed the next secret in advance, so on Android only a
  new phone key (a transfer or a recovery) ended that exposure; from
  form 2 a new secret made after such code is gone ends it for the
  secret, but not for the device's other keys. This text lands in the
  app before the formula change. The four-unanswered refusal of "Change
  PIN" applies here too.
- The credential backup's off-warning gains: "With this off, clearing
  the app's data or losing this phone ends the vault."
- **A right entry that could not be completed** (an open after a run
  that ended without `ok` answered `wait` or `attempt_lost`): "The last
  attempt was right but could not be completed. {n} of 10 left. You can
  try again on {retry_at}."
- **After a cancel from the app** (an unlock with `cancel_recovery`), the
  app sends an owner check at once (the PIN and the password on one
  screen), which records that the member is present. While the cancel
  runs, the unlock screen shows "Cancelling the recovery…"
  (`unlock_recovery_cancelling`; approved by the owner 2026-10-20).
- The minimum app version: an app older than the release's
  `android_min_version_code` is refused at enrollment, a transfer and a
  recovery's register with `attestation`; the app shows "Update VettID
  to continue."

**Tests.** Unit: the secret's formula against VAULT-MESSAGING §16's
vectors (`phone` for form 1, `phone_2` for form 2); the epoch after a
lost answer; (0.1.43) the records against a fake vault that follows the
vault's order of writes: store before send (a stop after the store and
before the send leaves a candidate that a retry reuses and a new change
keeps; a store that drops or refuses the write stops the operation with
nothing sent), epoch 1 (a key with no record at start-up is replaced
by a new key and record), the earlier secret moved by `ok` but not by
`bad_pin`, with its History entry and the new-secret prompt, a temporary
refusal of `account.bin`'s Keystore key that changes nothing, a renew answer lost then an unlock, two lost renews then an
unlock (newest first), a lost renew then a PIN change, an unlock with
the current record that drops the vault's `next` part, (0.1.45) a lost
PIN change and a lost password change decided by a resend of the same
request (cached answer, no attempt counted), by `credential.version`
(applied; not applied after `exp`; undecided before it), a lost answer
then a restart, `stale_credential` not retried with the typed secrets,
no owner check or credential operation sent while unresolved, the
two-step unlock prompt (previous PIN; new PIN only after
`device_secret`), (0.1.46) a credential operation in the outbox that
delays or refuses a change, a double submit refused by the marker, an
update refused while a change is unresolved, `stale_credential` decided
as not applied, `ok` with the previous PIN leaving the marker, a renew
candidate tried with the previous PIN before the new PIN is asked for,
the uncertain PIN after an ended check, the app-wide notice, all on the
real `VaultManager` paths and not only on the fake, every non-`ok`
answer leaving the current record, the fifth change refused, replaced
records deleted after 7 days and not later with the clock set back, the
earlier secret tried only from its button, a temporary Keystore error
that changes nothing, a form 1 record moving to form 2, the wipe leaving
no record and no key, and no `r` or secret in any log or crash report; the password rules and the
shared verdict file; NFC. Instrumented, dev stack: enrollment, unlock,
recovery to `ok`, every answer of the table, the check-before-sending
step (no entry on disk; `FLAG_SECURE`), a transfer with Finish the move
and the old phone's deletion on the notice, a PIN change, the presence
notice, the "no longer holds the keys" screen after clearing data.
Manual: both test phones against staging release R.

### Event titles (0.1.52)

Approved by the owner (2026-10-19, 2026-10-20). Every event the vault sends has a
plain title in the Notifications screen, in system notifications and in
History. "Activity: <kind>" and "Vault event: <kind>" stay only for a
kind a newer vault adds (§4 Notifications, 4; History). The kinds, `ref`
formats and priorities are VAULT-MESSAGING §10.9 and §11.14.11 (0.50.0),
checked against the vault as built (staging release 19). In the titles,
`n` is read from `ref`, and 10 is the number of recovery attempts per
generation (§11.14). The titles below take precedence over earlier
texts for the same kinds; the texts approved before and not listed
here stay as they are.

**Words.** "Daily check", never "daily owner check" or "owner check",
in every text the member reads (owner decision 5). The History category
"Unlocks and owner checks" becomes **"Unlocks and daily checks"** (its
identifier `unlocks` is unchanged), and the History titles of
`owner_check.*` say "daily check".

**Notifications** (feed items: the row of the Notifications screen and
the system notification; the second line is the row's second line and
the notification's text when names and text are shown). The
Notifications screen shows the second line in full in the detail
sheet, and up to 3 lines of it on a row of priority `urgent` (§4
Notifications, 3 and 4; 0.1.56):

| Kind | Title | Second line |
|---|---|---|
| `vault.pin_changed` | not listed and no notification: History only (decision 3) | — |
| `device.secret_renewed` | "Your phone now uses a new secret for your vault" | — |
| `credential.recovered`, `recovery.device_paired` | not listed and no notification: History only (de-duplication, below) | — |
| `recovery.completed` | "Recovery finished: your vault is on your new phone" | — |
| `recovery.attempt`, `urgent`, `not_success` | "Someone tried to recover your vault (attempt n of 10)" (decision 2) | — |
| `recovery.attempt`, `urgent`, `success` | "Your vault was recovered (attempt n of 10)" | — |
| `recovery.attempt`, not `urgent` (the member completed a recovery in that generation since) | "Recovery attempt n of 10" | — |
| `recovery.change_required`, `ref` = `password` | "Choose a stronger password to keep recovery on" | "Your password is too weak for recovery. Recovery stays off until you change it." |
| `recovery.change_required`, `ref` = a generation | "Change your PIN or password to turn recovery back on" | "Recovery attempts were used. A change gives you 10 new attempts." |
| `recovery.counter_unavailable` (`urgent`) | "Your vault cannot check its recovery attempts" | none; Settings → Vault status shows the approved "For a day your vault has not been able to check its recovery attempts …" text (§4 "Owner check and status"), scaled on a vault with a time scale |
| `recovery.generation_closed`, `ref` `<generation>/rollback` (`urgent`; owner decision of 2026-10-20; needs a vault release) | "Your vault was given an older recovery record" | "A host may have served an older copy of your vault's recovery record, one on which recovery attempts had already been used. Your vault moved past it. If you did not try to recover your vault, change your PIN and your password now, and contact VettID." |
| `identity.rotation_failed` (`high`) | "Your vault could not update its keys" | "Your connections still know your old keys. Your vault will try again the next time you unlock it." (**approved**, owner 2026-10-27) |
| `identity.rotate_conflict` (`high`) | "<First Last>: verify again" | "This connection's vault announced two different new keys. That can mean someone holds an old copy of their vault. Nothing is sent or received until you check." (§4 "Other screens") |
| `leash.item.run`, `leash.item.proxy` | "An agent used <item>" (decision 8); without item names: "An agent used an item" | — |

**Channels** (owner decision of 2026-10-19, approved by the owner):
the urgent recovery notifications notify on **Security alarms**: a
failed `recovery.attempt` ("Someone tried to recover your vault …",
`urgent` and `not_success`, or `urgent` with a `ref` that does not
read), `recovery.counter_unavailable` and `recovery.change_required`
(both forms); and the `urgent` feed item of a `rollback` closure (owner
decision of 2026-10-20). Every other kind of this table stays on Vault activity,
including an `urgent` successful attempt and a not `urgent` one.

**De-duplication** (decision 3). One recovery raises one notification:
`recovery.completed`, "Recovery finished: your vault is on your new
phone". The vault also makes feed items for `credential.recovered` and
`recovery.device_paired`; the app does not list them, does not count
them in the bell and raises no notification for them. A PIN change
(`vault.pin_changed`) is History only in the same way. Their audit
entries show in History as usual. The app leaves these feed items as
the vault keeps them (it sends no `feed.update` for them), so the rule
is the app's and needs no vault change.

**History** (audit entries: the row's title, and the detail screen's
**Details**, one line each):

| Kind | Title | Details |
|---|---|---|
| `vault.pin_changed` | "PIN changed" | — |
| `device.secret_renewed` | "New phone secret set" | — (the vault records it without a device) |
| `owner_check.passed`, `.held`, `.failed`, `.locked`, `.hold_changed` | "Daily check passed", "Vault held for the daily check", "Daily check failed", "Vault locked after failed daily checks", "Daily check hold changed" (decision 5) | — |
| `identity.rotated` | "Your vault's keys were renewed" (was "Vault identity key rotated"; decision 7) | With a `ref` other than `"recovery"`, i.e. a `transfer_id` (VAULT-MESSAGING 0.69.2 §11.14.10; **approved**, owner 2026-10-27): "Replaced when you moved your vault to a new phone." Otherwise — |
| `credential.rotated` | "Your credential was renewed" (was "Credential rotated"; decision 7) | — |
| `credential.utk_resync` (VAULT-MESSAGING 0.52.0 §3.5.4; approved by the owner 2026-10-21) | "One-time keys renewed" | "This phone's one-time keys were replaced with a fresh set." The row's second line names the device from the entry's `device_id`, as for every entry with one (§4 History). Category Security (`credential`); not urgent: History only, the vault makes no feed item for it |
| `credential.holder_cleared` (VAULT-MESSAGING 0.54.0 §3.5.9; staging release 21; approved by the owner 2026-10-21) | "Credential holder cleared" | "Your vault found its credential holder missing and cleared it. If you didn't remove a phone, contact VettID." The row's second line names the device from the entry's `device_id`, the cleared holder, as for every entry with one (§4 History); that device is no longer listed, so it shows as "Removed device". Category Security (`credential`); not urgent: History only, the vault makes no feed item for it |
| `recovery.attempt` | "Recovery attempt n of 10" | `success`: "Successful." `not_success`: "Not successful. If this was not you, change your PIN or your password now.", then the outcome of the matching `recovery.open` (below), or "Details not available." when none matches |
| `recovery.attempts_used` (`ref` `<generation>/<used>`) | "Recovery attempts used: n of 10" | "If that was not you, change your password now, and your PIN as well." |
| `recovery.armed` | "Recovery is set up" | "It works with your current PIN and password, with 10 attempts." |
| `recovery.generation_closed`, reason `pin` | "Recovery attempts reset after a PIN change" | "Earlier attempts no longer count." |
| … reason `password` | "Recovery attempts reset after a password change" | "Earlier attempts no longer count." |
| … reason `reset` | "Recovery attempts reset after a credential reset" | "Earlier attempts no longer count." |
| … reason `backup_off` | "Recovery turned off" | "You turned off the credential backup." |
| … reason `exhausted` | "Recovery turned off: all 10 attempts used" | "Change your PIN or your password to turn it back on." |
| … reason `delete` | "Recovery ended" | "Your vault is being deleted." With the suffix `/unconfirmed`, also "The service could not confirm this step." |
| … reason `rollback` (owner decision of 2026-10-20; needs a vault release, VAULT-MESSAGING 0.50.0) | "Your vault was given an older recovery record" | "A host may have served an older copy of your vault's recovery record, one on which recovery attempts had already been used. Your vault moved past it. If you did not try to recover your vault, change your PIN and your password now, and contact VettID." |
| … reason `stale` | hidden (below) | — |
| … a reason this app does not know | "Recovery attempts reset" | — |
| `recovery.presence_unrecorded` | "Your vault could not record that you were here" | "If this lasts three days, your vault is no longer protected against a recovery started by someone else." (scaled on a vault with a time scale) |
| `identity.rotation_failed` | "Key update failed" | "Your connections still know your old keys. Your vault will try again the next time you unlock it." (**approved**, owner 2026-10-27) |
| `identity.rotate_conflict` | "Connection with <First Last> paused" | "This connection's vault announced two different new keys. That can mean someone holds an old copy of their vault. Nothing is sent or received until you check." |
| `identity.rotate_resolved` | "Connection with <First Last> checked and resumed" | — |
| `connection.request.approved`, `connection.request.declined` | "You accepted a connection request" / "You declined a connection request" | — |
| `push.registered` | "Notifications turned on for <device>" | `fcm`: "Through Google."; `apns`: "Through Apple." |
| `push.unregistered` | "Notifications turned off for <device>" | `app`: "Turned off on that phone."; `transferred`: "Your vault moved to a new phone."; `replaced`: "That phone was replaced after a recovery." |
| `push.token_gone` | "Notifications stopped reaching <device>" | "Open VettID on that phone to turn them back on." |
| `call.permission_off`, `call.permission_on` | "Calls from <First Last> turned off" / "Calls from <First Last> turned on" | — |
| `leash.item.run` | "An agent used <item>" | "The secret went to your VettID connector for one command on your computer. The agent was not given it." |
| `leash.item.proxy` | "An agent used <item>" | "The secret went to your VettID connector, which added it to the agent's requests to a site you allowed. The agent was not given it." |
| `leash.item.changed` | "You changed how an agent may use <item>" (approved by the owner 2026-10-19 in place of the draft's "An agent changed <item>": the member makes this change, below) | — |
| `drop.call_off` | "Call refused: calls are off" | — |
| `drop.call_rate` | "Call refused: too many calls" | — |
| `drop.call_share` | "Call refused: it could not be verified" | — |
| `drop.one_app` | "Refused: a second phone tried to connect" | — |
| `drop.owner_check` | "Refused: your daily check is due" | — |
| `drop.profile_ik_mismatch` | "Profile refused: it did not match the connection" | — |
| `drop.<x>_malformed` without a title of its own | "Message refused: it was malformed" | — |
| `drop.grant_duplicate` | "Request refused: already asked" | — |
| `drop.grant_limit` | "Request refused: too many waiting" | — |
| `drop.critical_signature` | "Request refused: it could not be verified" | — |
| `drop.rate_limited` | "Message refused: too many messages" | — |

`<First Last>`, `<device>` and `<item>` are the names History already
resolves for the row (§4 History; "Removed connection", "Removed
device", "Deleted item" once gone). Once the connection, device or
item is gone, or its name is not known, the title drops the name
("Connection paused", "Connection checked and resumed", "Calls
turned off", "Calls turned on", "Notifications turned on",
"Notifications turned off", "Notifications stopped", "An agent used an
item", "You changed how an agent may use an item"); it never reads
"Connection with Removed connection paused". The kinds whose
`ref` is an `item_id` for this purpose also include `leash.item.run`,
`leash.item.proxy` and `leash.item.changed` (VAULT-MESSAGING §10.9).
The two `leash.item.run` and `leash.item.proxy` detail lines say only
what VAULT-MESSAGING §10.11 "Ways to use a secret" states: the value
goes to the connector, for the one process it starts or for the item's
bound host, and the agent's answer holds no value. They do not claim
more: the connector's redaction is not complete, and a command the
agent chose can still send the secret elsewhere (AGENT-PLAN §4.9).
`leash.item.changed` records the member's own `leash.item.set` for that
agent and item (§10.11), so its title says "You changed …".

**Hidden in History** (decision 4). The list does not show these
entries; they stay in the log, in the chain check and in an export,
whose count the vault authorises:

- `recovery.open`: its outcome becomes the matching attempt's detail
  (below);
- `device.unlinked_sent`: an internal step of a move; "Vault moved to a
  new phone" already covers it;
- `drop.call_glare`: both people called each other at once;
- `recovery.generation_closed` with the reason `stale` (owner decision
  of 2026-10-20): a next generation the counter shows only as already
  closed, as after a retry of a failed write, and the current generation
  closed with it. A next generation with used attempts has its own
  reason, `rollback`, which is shown (above).

**`rollback`** (owner decision of 2026-10-20). Decision 4 hid `stale`
as an internal tidy-up, but the vault also wrote `stale` when the next
generation already showed used attempts: a host may have served an
older copy of the vault's recovery record, and the attempts of that
generation never become `recovery.attempt` entries, so this entry is
their only trace. The vault now writes the reason `rollback` for that
case (VAULT-MESSAGING 0.50.0 §11.14.11; needs a vault release), and
History shows it with the alarming title and detail above. Until the
vault writes `rollback`, a `stale` entry is hidden like the harmless
one. `rollback` also notifies (owner decision of 2026-10-20): the vault
makes an `urgent` feed item for it (`recovery.generation_closed`, `ref`
`<generation>/rollback`), which notifies on Security alarms with the
title "Your vault was given an older recovery record" (Notifications
table above).

**An attempt's outcome.** As built, the vault writes the details a host
can drop as their own `recovery.open` entries, `ref` =
`<recovery_id>/<outcome>`, or `<recovery_id>/<outcome>/<name>` once the
vault records the phone's name, at the open's time (VAULT-MESSAGING
§11.14.11, 0.50.0); `recovery.attempt` entries carry no `recovery_id`.
The app matches them by time: for each `not_success` attempt, taken in
order of `at`, the nearest `recovery.open` entry within 10 minutes whose
outcome counted an attempt (`wrong`, `attempt_lost`, `quiet`, `wait`,
`exhausted`, `closed`), each open entry used once. The detail screen
reads them with `audit.list{kinds: ["recovery.open",
"recovery.attempt"], since, until}` over the hour on each side of the
attempt, and checks kind and time itself. The outcome lines:

| Outcome | Line |
|---|---|
| `wrong` | "Wrong PIN or password." |
| `attempt_lost` | "Counted as an attempt, but it did not finish." |
| `quiet` | "Refused: you used your vault in the last 3 days." (scaled on a vault with a time scale) |
| `wait` | "Refused: too soon after the last try." |
| `exhausted` | "Refused: all 10 attempts used." |
| `closed` | "Refused: recovery was reset." |

**The attempting phone's name** (owner decision of 2026-10-20). When
the matched `recovery.open` carries a name (base64url in the `ref`'s
third part), the detail adds "From a phone that calls itself
“<name>”." after the outcome line; without one it adds nothing.
Two rules: (a) the name is self-reported by the attempting phone, and
anyone can choose it, so it is shown only in that form, never as the
phone's identity, and never in bold or as a title; (b) it never affects
urgency, the alarming notification, the channel or any decision.
**Cleaning for display.** Before showing the decoded name, the app
removes Unicode format characters (category Cf: the direction controls,
ALM U+061C, zero-width characters, U+FEFF), U+2028 and U+2029, U+FFFD
and the quotation marks “ ” " (so that a name cannot close the quote
and fake a sentence after it), then trims it. It shows at most 64
characters (code points, never splitting a surrogate pair); a name
that is empty after cleaning shows nothing.

`busy` and `wrong_again` count no attempt, so no attempt shows them;
they are hidden with the other `recovery.open` entries. When the read
fails, the outcome line is left out; "Details not available." is shown
only when the read found no matching entry.

**An attempt written again.** The vault writes an attempt again when
the counter later shows it succeeded (§11.14.11), so History has two
rows for the same `<generation>/<n>`. The older `not_success` row shows
"Later successful." instead of the not-success detail, and is
not used in the outcome matching.

**Tests** (vettid-android): every title and detail above from its kind
and `ref`, including an unreadable `ref`; the hidden kinds absent from
the list but kept for the chain check and the export; the three
History-only feed kinds neither listed nor notified; the parsing of
`recovery.attempt`'s `<generation>/<n>/<outcome>/counter`,
`recovery.attempts_used`'s `<generation>/<used>`,
`recovery.generation_closed`'s `<generation>/<reason>[/unconfirmed]`
and `recovery.open`'s `<recovery_id>/<outcome>`; the matching of
outcomes to attempts (nearest, within the window, each used once, the
uncounted outcomes never matched, an attempt later written as
`success` never matched); `stale` hidden and `rollback` shown and
routed to Security alarms; the phone's name decoded, shown in its
self-reported form, absent when the `ref` has none, and never changing
the title, the priority or the channel; titles without a name.

### Wallet, presence, location and video (0.1.42)

*Approved by the owner (2026-10-17, 0.1.42; the wording stays open to
the owner's rewording). The app's side of VAULT-MESSAGING 0.34.0 §10.18
Wallet (with §10.7 critical items), §10.17 Presence and §10.16 Location,
and of CALLS-PLAN 0.1.3 §4, §6.4 and §7 C4 for video. The vault side of
the first three is built (vettid-vault `main`, features `wallet`,
`presence` and `location`, on in staging and off in production,
VAULT-MESSAGING §11.10.8) but has never been used from a phone. Of this
section, only the wallet is built in the app so far (W1 to W2-2; the W0
spikes were not merged, see its PRs below); presence, location and video
are not. The owner decided on 2026-10-17 the wallet's networks on
staging, that the chain source is the member's choice, and the order
(D8); the other choices are open (§9, questions 16–27), each with a
recommendation. The texts are drafts for the owner's wording. Vault code
read at vettid-vault `2c3fe13`.*

**Order** (D8). Wallet (W0–W2), then presence (P1), then location
(L1–L3), each on staging under STAGING-DEVELOPMENT-PLAN §2 and promoted
through its §2.4. Video in calls (C4) comes after the calling service
and ringing (CALLS-PLAN C2 and C3).

**Does this vault have the feature?** As for calls (CALLS-PLAN §12.5)
and photos: after each unlock the app sends one `wallet.list`, one
`presence.get` and one `location.share.list`. An answer means the
feature is there; `unsupported_type` hides its screens, drawer entry
and buttons for that vault until the next unlock. Nothing is cached
across releases. Production release 1 lists none of the three
(VAULT-MESSAGING §11.10.8), so a production build shows none of them
until a production release lists them.

#### Wallet

**What the member gets.** Bitcoin wallets in the vault: the recovery
phrase is a critical item in the Protean Credential, so nothing can be
spent without the credential password; the vault derives addresses
without it. The app is the wallet's eyes on the chain: it reads
balances and coins from a server the member chooses, builds the
transaction, and broadcasts what the vault signed. **The vault never
talks to a chain** (VAULT-MESSAGING §10.18).

**Networks** (D8; owner decision of 2026-10-17). The staging build
offers **signet** and **testnet4**. The production build will offer
mainnet, with its own approval before production; test networks are
not offered there. The vault's `network` member knows `signet` and
`testnet`, and `testnet` covers testnet3 and testnet4, whose addresses
and keys look the same (vettid-vault `vms/btc/account.go`). The app
must therefore know which test chain a `testnet` wallet is on. The
options:

| Option | How | For | Against |
|---|---|---|---|
| (a) App-side label | The app stores `testnet4` with the `wallet_id` in its own encrypted settings | No vault change; invisible to the member | Lost with the app's data: after a transfer or a recovery the new phone does not know it, and has to ask |
| (b) A wallet tag | `tags: ["testnet4"]` in `wallet.create`; read back from the item (`item.get`, since `<wallet>` has no tags) | Kept in the vault, on every device; no vault change | Tags are the member's: they drive sharing, show on the Vault screens, and can be removed, renamed or merged (`tag.merge`) by the member, which silently loses the marker |
| (c) A vault field | The vault accepts `network: "testnet4"` as its own name (testnet encodings and coin type 1), and `testnet` keeps meaning testnet3 | Exact, durable, the same on every device and in desktops later | A vault change and a staging release |

**Recommendation (question 16): (c)**, a small vault fix for the next
staging release, and **(a) until then**. (0.1.111: (c) is done,
VAULT-MESSAGING 0.37.0, in staging since release 23. New testnet4
wallets are created and imported with `network: "testnet4"` and need no
label; what follows applies only to a legacy `testnet` wallet.) the app writes the label when
it creates or imports a testnet4 wallet, and a `testnet` wallet the
phone has no label for opens on "Which test network is this wallet
on?" (testnet4, or testnet3 with "VettID's staging app does not
connect to testnet3"). A wallet whose network the vault names exactly
never asks.

**The chain source** (D8; owner decision of 2026-10-17: member-chosen).

- **What it is.** An **Esplora** server (the HTTP API of Blockstream's
  esplora, which mempool.space also serves). The app uses: the tip
  height, an address's (or script hash's) transactions and unspent
  outputs, a transaction's raw hex, the fee estimates
  (`/fee-estimates`), and the broadcast (`POST /tx`).
- **Defaults per network:** signet `https://mempool.space/signet/api`,
  testnet4 `https://mempool.space/testnet4/api` (question 17). The
  mainnet default is chosen with the production approval.
- **The member's own server.** "Use my own server": an Esplora URL,
  `https` only (0.1.110: every URL the member types, on every build;
  only a devStack build's regtest default, from its build config, may be
  `http` to a loopback host), no credentials in the URL, redirects
  refused. Before it
  is saved the app tests it: the server must answer and its block 0
  must be the genesis block of that network (the app has the four
  genesis hashes built in), so that a testnet3 server is never used for
  a testnet4 wallet, or a mainnet server for a test one (0.1.110:
  testnet3 has no setting and no default; its hash is there only to
  refuse a testnet3 server). **Electrum**
  servers (the protocol of Electrum, Electrs and Fulcrum, which is what
  most members' own nodes run) come later, after W2, if members ask
  (question 18); a proxy or Tor setting is out of scope here.
- **Where it lives.** Wallet → ⋯ → **Chain server**, one setting per
  network (not per wallet), also reachable from each wallet's details
  ("Using mempool.space"). Stored in the app's encrypted settings (§5,
  an encrypted state file in no-backup storage) on
  this phone only (it is not a vault setting: a new phone starts from
  the defaults). "Reset to default" restores the network's default.
- **Privacy note** (shown under the setting, and once before a
  wallet's first look-up): "To show your balance and send, VettID asks
  this server about your wallet's addresses. The server sees those
  addresses, and can tell they belong together, and it sees this
  phone's internet address and when you look. VettID's own servers see
  none of it. Use your own server to keep this to yourself."
- **How the app uses it with the vault:**
  - *Which addresses.* The app derives the wallet's addresses itself
    from the account descriptors in `<wallet>` (`wallet.get`): both
    accounts (P2TR and P2WPKH), receive and change chains, up to the
    higher of the vault's `next_receive`/`next_change` and the last
    address with history, plus a gap of 20. Before using its own
    derivation it compares the first addresses of each chain with the
    vault's (`wallet.address.list`) and stops on any difference ("This
    wallet's addresses don't match your vault's. Nothing was sent.").
  - *Balance and coins.* From the server: confirmed and unconfirmed
    totals and the unspent outputs. `wallet.balance` is not used: it
    answers `unavailable` in every release.
  - *Receive.* The address comes from the vault (`wallet.address.new`,
    the receiving account), so that the vault knows every address it
    handed out (also to connections, §10.14). The app shows the newest
    issued receive address that has not been used, and asks for a new
    one only when that one has received funds or the member taps "New
    address", to keep the gap small.
  - *Used.* Addresses the server shows funded are reported with
    `wallet.address.used` (at most 256 per request) once per look-up,
    so that a connection's address is replaced (§10.14). The vault
    marks only addresses it issued (below, vault follow-up 4).
  - *Imported phrases.* After `wallet.create` with the phrase, the app
    scans both accounts on the server, sets the receiving account to
    the one with the newer history (P2TR if neither has any, or both
    equally) with `wallet.update{address_type}`, and then has the vault
    issue addresses up to the last used index of each chain (one
    `wallet.address.new` per index; vault follow-up 5), so that it
    never hands out an address that was used before.
  - *Send.* The app builds the PSBT from the server's coins
    (below), the vault checks it (`wallet.psbt.inspect`) and signs it
    (`wallet.sign`); the app broadcasts the returned `tx` to the server.
    `broadcast: true` is never sent (`unavailable` in every release).

**Library** (question 19; **decided by the owner 2026-10-29: ACINQ
bitcoin-kmp** with `secp256k1-kmp`, Kotlin, Apache-2.0; **BDK only as
the fallback if bitcoin-kmp fails conformance**). The app needs BIP39
words (import and the check before sending), BIP32 derivation from
account keys, bech32 and bech32m addresses, the BIP86 tweak, PSBT
version 0 with taproot fields, coin selection and an Esplora client.
The W0 spikes (vettid-android #217 BDK, #219 bitcoin-kmp; not merged)
built the same PSBTs with both: the **full previous transaction on
every input, taproot inputs too** (the vault refuses anything else:
`previous_tx`), taproot BIP32 derivations without leaf hashes and with
the wallet's fingerprint, a change output carrying its derivation, and
one PSBT spending from both accounts. bitcoin-kmp was chosen for **APK
size** (+5.9 MB against +42.9 MB on the `full` staging APK), a
**simpler F-Droid recipe** (one C library, `libsecp256k1-jni.so`,
which F-Droid already builds from source, against a Rust and NDK
recipe for every BDK release), and because **the vault fails closed**:
it re-derives and checks every PSBT (`wallet.psbt.inspect`), so a bug
in the wallet code the app writes itself (coin selection, fees, PSBT
building) makes the vault refuse a PSBT, never sign a wrong one. The
library sits behind `:core:chain`, and no bitcoin-kmp type leaves the
module, so BDK can replace it. **W1** (vettid-android #223) proves it:
the app-side inspector and builder agree with the vault's own
`wallet.psbt.inspect` and `BuildPSBT` on 135 vectors generated from the
vault's code (summaries and built PSBTs byte for byte, refusals with
the same reason), with 5 declared differences where the app is
stricter than the vault's parser or does not copy one of its quirks
(0.1.99: four are the spec's global xpub rules, VAULT-MESSAGING 0.78.1,
which the vault does not yet enforce; the fifth is a btcd bug the app
does not copy). Where the spec is stricter than the vault and the app
copies the vault on purpose until it follows, the app accepts bytes
after the last PSBT map, a repeated sighash key, the same unknown key
twice with different values, and a `witness_utxo` whose script length
does not match its script; each flips to a refusal when the vault's
does. The artifacts and the four native libraries are pinned by
SHA-256, and the wallet stays out of production builds until it is
promoted.

**Screens.**

| Screen | Proton analogue | Notes |
|---|---|---|
| Wallet (drawer) | Folder list | The wallets (`wallet.list`), each a row: name, network chip ("Signet", "Testnet4"; gold-ink, never on mainnet), balance in BTC with sats underneath, "Not backed up" in the error colour while the phrase is not confirmed. The floating action button: **New wallet** / **Import a wallet**. Empty state: "No wallets yet". A test network shows a banner: "Test network: these coins have no value." Up to 16 wallets (`limit`: "Your vault holds 16 wallets, the most it can.") |
| Wallet detail | Message detail | Balance (confirmed; "+ 0.001 incoming" while unconfirmed), the last look-up's time and the server's host, pull to refresh; **Receive** and **Send** in the pill (Send from W2); the transactions (W2, below); ⋯: Show recovery phrase (question 21), Receiving address type (P2TR "Taproot (recommended)" or P2WPKH "Native SegWit"), Spending limits (0.1.74), Chain server, Details (fingerprint, network, account paths, descriptors, each copyable), Delete wallet |
| New wallet | — | Name (1–128 bytes of UTF-8, not blank, no control characters; 0.1.112: "That name is too long." / "Enter a name."), network (signet or testnet4 on staging), then the credential password ("Your password protects this wallet. You will need it for every payment."); `wallet.create` without `item`; then the phrase (below) |
| Import a wallet | — | Name, network, the words (12, 15, 18, 21 or 24), and an optional passphrase behind "Advanced" ("Only if you set one when the wallet was made. Letters, digits and symbols from a standard keyboard only."; printable ASCII, at most 256 bytes, as the vault requires). Each word is checked against the BIP39 English list as typed, and the checksum before anything is sent ("These words aren't a valid recovery phrase. Check each word and the order."). Then the password and `wallet.create` with `item: {mnemonic, passphrase?}`, then the scan above ("Looking for this wallet's history…") |
| Recovery phrase | — | After creating (and from ⋯ → Show recovery phrase): `item.reveal` of the wallet's item with a reply key; the words in a numbered grid of two columns, the passphrase (if any) under it (0.1.112: with "You need this passphrase as well as the words to recover this wallet."); "Write these words on paper, in order, and keep them somewhere safe. Anyone with them can take your coins. VettID never shows them to anyone else." **No copy button**; Continue goes to the check |
| Check the phrase | — | Three positions chosen at random ("Word 4", "Word 11", "Word 19"), each picked from four candidate words or typed; a wrong one: "That's not word 11. Look at your paper again." with **Show the words again** (0.1.112: a wrong word ends the check; only Show the words again stays, and the next check draws new positions). When all three are right: "Backed up" |
| Receive | — | The address as a QR code (a BIP21 `bitcoin:` URI, upper case for a denser code) and as text in groups of four; Copy (the clipboard marked sensitive), Share; an optional amount; "New address"; the account ("Taproot address") and "Only send <network> bitcoin to this address." A wallet whose phrase is not confirmed shows the phrase check instead (question 20) |
| Send (W2) | Compose | Below |
| Transaction detail (W2) | Message detail | Below |

**Creating and backing up** (W1).

1. The password is typed once and used for `wallet.create` and, at
   once after its answer, `item.reveal` of the new item: two credential
   operations (two UTKs), the password held in memory only between
   them and zeroized after the second answer.
2. `item.reveal` answers `values_sealed`; the app opens it with the
   reply key's private half, which lives only in memory for that
   request; the two `password` fields are "Recovery phrase" and
   "Passphrase" (vettid-vault `features/wallet/wallet.go`, `create`).
3. The phrase screen and the check set `FLAG_SECURE` (no screenshots,
   no recent-apps snapshot), are excluded from autofill and from
   Android's content capture (TalkBack still reads them), and hold the
   words in a `CharArray`
   that is wiped when the screen leaves. Leaving before the check: the
   wallet stays, "Not backed up", and the check is offered from its row.
4. **Confirmed** is a flag the app keeps per `wallet_id` in its
   encrypted settings (not a secret; the vault has no such flag, vault
   follow-up 7). An imported wallet starts confirmed (the member typed
   the words).
5. Every reveal is a credential operation, audited as `item.revealed`
   and a feed item (History: "Recovery phrase shown: <wallet>").

**Never** (both phases): the words or the passphrase on disk, in
`SavedStateHandle`, in logs, crash reports, analytics or the clipboard;
the import field is a password-class field without suggestions or
personalized learning (`IME_FLAG_NO_PERSONALIZED_LEARNING`), as the
typed recovery code (§4, "Recovery: type the code"); no word list
lookup over the network.

**Spending limits** (0.1.74; VAULT-MESSAGING 0.56.0 §10.18; owner
decisions of 2026-10-23; the owner approved the text on 2026-10-24,
vettid.org #406). Built in W1, before sending, because W2 must show
and respect them.

- **At creation and import.** After the name and network, a step
  "Set a spending limit?" with two optional fields, **Most per payment**
  and **Most in any 24 hours**, in sats (a toggle shows BTC), and "No
  limit" as the default choice. Nothing is suggested for a test network;
  for mainnet (its own approval later) the step cannot be skipped
  without choosing "No limit". The wallet is **created without caps**;
  the app then shows and checks the recovery phrase as usual (the reveal
  of a wallet that has no cap needs the password only), and only then
  sends `wallet.caps.set` with the chosen values, so that the phrase
  step never needs the PIN. (`wallet.create` also accepts `caps`; the app
  does not use it.) Until the chosen caps are set, the app offers no
  Receive for the new wallet; after a restart it sends the pending
  `wallet.caps.set` before anything else for that wallet.
- **Recovery phrase of a capped wallet.** ⋯ → Show recovery phrase asks
  for the PIN as well as the password ("To protect your spending limit,
  enter your PIN too."); the vault answers `pin_required` otherwise.
- **The screen** (wallet ⋯, **Spending limits**): the two limits as
  they stand, "Used in the last 24 hours: {spent} of {limit}" (staging keeps
  this wording, though its period is 1 hour, `time_scale` 24), and the buttons **Lower a limit** and **Raise or remove
  a limit**. Lowering is a form with the new number (`wallet.caps.set`),
  confirmed with no password. Raising or removing asks for the PIN and
  the credential password (`wallet.caps.raise`, one credential
  operation, `payload_sha256` as the vault's §10.18 says) and says what
  changes: "From {old} to {new}" or "Remove the limit". A form that
  would lower sends `set`; one that raises sends `raise`; a form that
  does both is sent as `raise` with the lowered value in it.
- **On the review screen** of a send (W2), under the vault's summary: "Counts
  toward your limit for the last 24 hours: {outflow}. Left after this:
  {left}", when `per_period_sats` is set, from `<wallet>.caps.spent_sats`;
  and, from `wallet.psbt.inspect`'s `cap`, the refusal text below before
  the password is asked, if it says `ok: false`. (0.1.99) A vault that
  does not implement spend caps (release 24) has no `<wallet>.caps` and
  returns no `cap`: the screen then shows nothing about limits, neither
  a limit nor "No limit". A **fee bump** (a
  new PSBT that replaces a payment) says: "A fee bump counts again
  toward your limit for the last 24 hours." The vault decides.
- **Units.** Sats everywhere in this screen, whole numbers, with a
  thousands separator; no fiat value.

**Sending** (W2).

1. **Who and how much.** Paste, type or scan (QR) the address. From a
   BIP21 URI the app takes the address and amount and ignores other
   parameters, but refuses the whole link if it has a `req-*` parameter
   (0.1.114: the app understands none), a bad amount (negative, not a
   number, more than 8 decimals) or two amounts: nothing is filled in,
   and the address and amount fields are cleared ("This payment link has
   something VettID can't safely use, so nothing was filled in. Check it
   with whoever sent it."). A valid link without an amount clears the
   amount field, and any link turns **Send all** off. The app checks the
   address for the wallet's network first: a mainnet address in a test
   wallet (or the reverse) is refused, "This is a <network> address.
   This wallet is on <network>." The amount in BTC or sats, or **Send
   all**. One payee per send in W2.
2. **Fee.** From the server's `/fee-estimates`: **Slow** (about a day,
   144 blocks), **Normal** (about an hour, 6), **Fast** (about 20
   minutes, 2), and **Custom** in sat/vB. Never below 1 sat/vB, never
   above 1,000 sat/vB (the vault's cap, `fee_rate`), and above twice the
   Fast rate the app asks "This fee is much higher than needed right
   now. Pay it anyway?". A fee above 10% of what the payee receives
   (0.1.114) asks too, naming the fee: "The fee, {fee} sats, is more
   than 10% of what you're sending. Pay it anyway?" (when both apply,
   one question: this one). Before the build it is asked when the rate
   times 110 vB (the smallest transaction) is already over 10% of an
   amount entered (typed or from a link), "The fee, at least {fee} sats,
   …". At the review it is asked from the vault's fee (so also for
   **Send all**), unless the member agreed to a 10% question before, the
   vault's fee is at most 1.5 times the fee agreed to and, with **Send
   all**, what the payee receives has not shrunk since; typing an
   amount, a link that sets or clears the amount, a refused link, or
   changing the fee, **Send all** or "Include unconfirmed coins" forgets
   that agreement. **Cancel** at the review goes back to the form. The
   transaction signals replacement (BIP125, sequence `0xfffffffd`) so
   that a later version can raise a fee; W2 has no fee bump.
3. **Building.** Coin selection over both accounts' confirmed coins
   (unconfirmed coins only with "Include unconfirmed coins", off by
   default), branch and bound and then largest first; change to the
   next change address of the receiving account (the vault records
   whatever change index it signs for, `recordSpend`); outputs below
   330 sats are not made (the vault refuses them, `output_amount`): the
   remainder goes to the fee and the review says so. Each input gets
   its full previous transaction (fetched from the server) and its
   derivation with the wallet's fingerprint; the change output gets
   its derivation.
4. **The vault's summary.** `wallet.psbt.inspect`. The review screen
   shows **the vault's summary, not the app's own figures**: each payee
   with its amount, the change, the fee (in sats and sat/vB from
   `vsize`) and the total leaving the wallet. The app compares it with
   what it built: if a payee's address string differs from the one the
   member entered (the vault re-encodes an output script for the
   wallet's network, vettid-vault `vms/btc/psbt.go`, `Inspect`), or any
   amount differs, it stops: "Your vault saw a different payment from
   the one you entered. Nothing was signed." An `invalid_psbt` answer
   shows its text (below) and signs nothing.
5. **Approve.** "Send 0.0012 tBTC to tb1q…" with **Approve with
   password**. The password is typed once and used for
   `credential.unlock` (when the unlock window is closed; spending needs
   it, `credential_locked` otherwise) and then `wallet.sign` with
   `sealed{password, item_id: wallet_id, payload_sha256}`, where
   `payload_sha256` is the SHA-256 of the PSBT's **decoded bytes**, not
   of the base64 text. A lost or late answer is retried with **the same
   inner id**, which the vault answers from its cache, never by
   building again. The new credential and UTKs are stored and
   acknowledged like any credential response.
6. **Broadcast.** `POST /tx` with the returned `tx`. Success: "Sent.
   It will confirm in about <time>." Failure: the signed transaction
   stays in memory and **Try again** resends it (also after choosing
   another server); it is dropped at lock, and a later send can pick
   other coins, so both can go through (0.1.114: before, this said only
   one of two can ever confirm, which holds only while the phone still
   has the transaction; see "Recent payments"). The app never writes
   `tx` to disk.

**Recent payments** (0.1.114). When Send opens and nothing else holds it
(and again whenever such a hold clears), the app reads the vault's
`wallet.history` for the wallet and takes the entries from the last 24
hours on the vault's clock (an entry without a time counts as recent),
at most 10, and asks the chain server about each with `GET /tx/{txid}`.
Review is off while this runs ("Checking your recent payments…"), for at
most 20 seconds. The worst answer wins: not found ("may have gone
through": the broadcast got no answer, or never left the phone), then
unreadable (the history, the vault's clock or the chain server could not
be read, an answer did not parse, the 20 seconds ran out, or the check
could not start: the wallet's privacy note not yet shown, its network
unknown, or its chain server not ready), then unconfirmed ("waiting for
confirmation"). Each of these is a hold, and a new payment needs **Send
anyway** first. The "may have gone through" and "waiting" notices name
the newest such payment (one without a time counts as the newest, "at an
unknown time") and how many more are in the same state; "couldn't check"
names none. `prepareSend` refuses (`RecentUnchecked`) until the check
has run for the wallet in this session (or ran out of time and was shown
as unreadable) and any hold it found was acknowledged with **Send
anyway**, which cannot be skipped; every new check needs its own
acknowledgement. Both are kept in memory only and cleared at lock. When
nothing is held, the confirmed payments that have a time give one soft
note naming the newest ("A payment you approved went through at {time}:
{amount} to {address}."); it is not a hold, needs no acknowledgement,
and Dismiss hides it for the visit.

**`cap_exceeded` texts** (0.1.74; for the owner's approval; the vault
refuses before it opens the password, so nothing was signed and nothing
is lost): `per_tx` "This payment is more than the {limit} you allow per
payment. Nothing was signed." with the buttons **Change the amount**
and **Spending limits**; `per_period` "This payment would take you over
your limit of {limit} in any 24 hours. You can send up to {remaining}
now." (no `remaining_sats`, or 0: "You can't send anything more right
now.");
with `allowed_after`: "You can send this at {time}." (the earliest
time the vault gives); without it: "This is more than your 24-hour limit
allows at any time." A payment request from a connection that is refused
shows the same text on the request, which stays open. The app never
shows the refusal to the connection.

**`invalid_psbt` texts** (the reasons of vettid-vault
`vms/btc/psbt.go` and `features/wallet/wallet.go`; any other: "Your
vault would not sign this payment (<reason>)."): `fee_rate` "The fee is
above the most your vault will sign (1,000 sat/vB)."; `output_amount`
"One amount is below 330 sats, too small to send."; `previous_tx`,
`witness_utxo`, `foreign_input`, `derivation_path`, `derivation_key`,
`derivation_script`, `internal_key`, `input_script`, `duplicate_input`,
`malformed`, `shape`, `size`, `version`, `sighash`, `amount`, `fee`,
`no_account`, `output_script`: "VettID built a payment your vault
won't sign. Nothing was signed. Please report this." with the reason
under "Details"; `wrong_seed`: "Your vault's recovery phrase for this
wallet doesn't match its addresses. Nothing was signed. Contact
VettID." (an alarm-level text: it should never happen).

**Transactions** (W2). The list merges two sources by `txid`:
`wallet.history` (what this vault signed, with payees, change, fee and
the connection for a payment request) and the server's transactions
for the wallet's addresses (received payments, confirmations). A row:
"Sent to tb1q…" or "Received", the amount, "Confirmed" / "Waiting for
confirmation" / "Not broadcast" (signed by the vault, unknown to the
server after 24 hours); detail: amounts, fee, confirmations, block
time, `txid` (copyable) and "Open in a block explorer" (the chain
server's site when it has one; a confirmation that this leaves VettID).

**Local state.** The wallets, account keys, descriptors, addresses,
coins, balances and transactions are in memory only, cleared at lock,
on entering the hold or the due state, at a wipe and with the process
(the rule "nothing kept outside an open vault", §4 Notifications, 10);
an account key reveals every address and payment of the wallet. With
bitcoin-kmp, the wallet is held in memory only (the library has no
persistence of its own), so each open looks the wallet up again. On
disk, in the app's encrypted settings:
the chain server per network, the testnet4 label (option (a)) and the
backed-up flag per `wallet_id`. Nothing from a wallet goes to logs or
crash reports (ids at debug level only).

**The wallet's item elsewhere.** It is a critical item, so the
Credential screen lists it ("Bitcoin wallet: <name>"); tapping it opens
the wallet. Its edit and sensitivity actions are not offered (`in_use`).
Deleting it, from the wallet's ⋯ or the item, warns: "Delete
<name>? Your vault forgets this wallet and its recovery phrase. Coins
on it are lost unless you have the recovery phrase written down." and
needs the password (`item.delete` is a credential operation;
`sync.event{wallet.deleted}` follows).

**Notifications.** `wallet.signed` (Vault activity): "Bitcoin payment
signed" opens the transaction; (0.1.74) `wallet.cap_refused` and
`wallet.caps_raised` (priority `high`, Vault activity): "A payment was
refused by your spending limit" and "A spending limit was raised or
removed on <name>", each opening the wallet's Spending limits; `item.revealed` of a wallet as for any
critical item. No notification for coins received: the app looks at
the chain only while it is open.

**History** (category Vault). `wallet.created` "Wallet created:
<name>"; `wallet.deleted` "Wallet deleted"; `wallet.address_issued`
"Address given to <First Last>" (a connection's request, §10.14);
`wallet.signed` "Bitcoin payment signed" with the `txid` as `ref`;
`item.revealed` of a wallet's item "Recovery phrase shown: <name>";
(0.1.74) `wallet.cap_refused` "Payment refused by a spending limit: <name>"
(with the connection's name for a request), `wallet.caps_lowered`
"Spending limit lowered: <name>", `wallet.caps_raised` "Spending limit
raised or removed: <name>". No address or amount is in the audit log, so
none is in History.

**Out of scope here:** mainnet (its own approval), shared actions'
`wallet.request-address` and `wallet.request-payment` (with shared
actions), fee bumping, several payees per send, coin control, Electrum,
labels on addresses, a fiat value.

**Texts (drafts).**

| Where | Text |
|---|---|
| Wallet, empty | "No wallets yet" / "Keep bitcoin in your vault. Payments need your password." |
| Test network banner | "Test network: these coins have no value." |
| New wallet, password | (0.1.112) label "VettID password"; "Enter your VettID password. It protects this wallet: you will need it for every payment." |
| Recovery phrase | "Write these words on paper, in order, and keep them somewhere safe. Anyone with them can take your coins. VettID never shows them to anyone else." |
| Recovery phrase, below | (0.1.112) "This screen is hidden from screenshots and the app switcher." |
| Check | "Which is word {n}?"; wrong: "That's not word {n}. Look at your paper again." |
| Not backed up | "Not backed up. If your vault is lost, these coins are lost too." |
| Import, invalid | "These words aren't a valid recovery phrase. Check each word and the order." |
| Import, scanning | "Looking for this wallet's history on {host}…" |
| Unknown test network | "Which test network is this wallet on?" |
| Address mismatch (derivation check) | "This wallet's addresses don't match your vault's. Nothing was sent." |
| Wrong network address | "This is a {network} address. This wallet is on {other network}." |
| Summary mismatch | "Your vault saw a different payment from the one you entered. Nothing was signed." |
| Approve | "Send {amount} to {address}? Fee {fee}." Button: "Approve with password" |
| Broadcast failed | "Signed, but {host} didn't accept it: {reason}. Try again, or choose another server." |
| Chain server privacy | as above, "To show your balance and send, VettID asks this server…" |
| Server check failed | "That server isn't on {network}." / "That server didn't answer." |
| Limits, at creation (0.1.74) | "Set a spending limit?" / "Your vault will refuse any payment above it. You can lower it any time; raising it needs your PIN and password." / "No limit" |
| Limits, screen | "Most per payment" / "Most in any 24 hours" / "Used in the last 24 hours: {spent} of {limit}" |
| Limits, lower | "Lower the limit to {new}?" |
| Limits, raise | "Raise the limit from {old} to {new}?" or "Remove the limit?" / "Enter your PIN and password." |
| Limit, review | "Counts toward your limit for the last 24 hours: {outflow}. Left after this: {left}" |
| Limit, fee bump | "A fee bump counts again toward your limit for the last 24 hours." |
| Phrase of a capped wallet | "To protect your spending limit, enter your PIN too." |
| Limit, refused | as the `cap_exceeded` texts above |
| Delete | "Delete {name}? Your vault forgets this wallet and its recovery phrase. Coins on it are lost unless you have the recovery phrase written down." |

**Tests.**

- Unit: address derivation from the vault's descriptors against the
  BIP84 and BIP86 test vectors and against `wallet.address.list` from
  the dev stack; BIP39 word and checksum checks and the vault's
  normalisation (any case and spacing); the passphrase rule; the
  network check of a pasted address (mainnet, testnet, signet, a
  BIP21 URI); `payload_sha256` over the decoded bytes; the fee bounds;
  a PSBT whose change output lacks its derivation shows up as a payee
  in the vault's summary and is caught by the comparison; a summary
  with a re-encoded address is caught; the Esplora client against a
  recorded server (balance, unspent, raw transactions, fee estimates,
  broadcast errors) and the genesis check (a testnet3 server refused
  for testnet4); the retry of `wallet.sign` with the same inner id; the
  testnet4 label kept and asked for.
- (0.1.74) Spending limits: the lower and raise forms choose `set` or
  `raise` correctly (a form that raises one and lowers another sends
  `raise`); the `payload_sha256` of `wallet.caps.raise` against the
  vault's vectors; every `cap_exceeded` text for each combination of
  `reason`, `remaining_sats` and `allowed_after`; the creation step's
  "No limit" default; sats formatting; no amount, limit or PIN in logs,
  crash reports or files (the data directory scan); "Show recovery phrase"
  on a capped wallet asks for the PIN and handles `pin_required` and a
  wrong PIN (a failed check); a wallet created with a limit is created
  without caps, then set; `wallet.psbt.inspect`'s `cap` shown before the
  password; the fee-bump text.
- Instrumented, dev stack (`regtest`, a development build of the
  vault, with a local Esplora): create, back up and check; receive;
  import a phrase with history on both accounts (the receiving account
  and the issued indices follow); a send through inspect, sign and
  broadcast that confirms; every `invalid_psbt` text; the phrase and
  check screens have `FLAG_SECURE`; (0.1.74) a limit set at creation, a
  payment over it refused with the right text and nothing signed, a
  raise with a wrong PIN refused, a raise with the right ones applied.
- **Privacy, data directory scan:** after creating, revealing, checking
  and importing a wallet and sending from it, lock and scan the app's
  files, databases, caches and `no_backup`: none of the test phrase's
  words in sequence, no account key, address, `txid` or signed
  transaction.
- Phone test, both test phones on staging: a signet wallet and a
  testnet4 wallet each created, backed up and checked; coins from a
  public faucet; the balance; a send to the other wallet confirmed;
  the member's own server set and refused for the wrong network; an
  import of a known test phrase.

**PRs.** W0: the library spike, written up (no screens). W1: the chain
source and its setting, wallet list and detail, create, import,
recovery phrase and check, receive, balance, `wallet.address.used`,
History and feed labels, and (0.1.74) the Spending limits screen and the
creation step (the vault's caps come first). W2: send (building, inspect, approve, sign,
broadcast) and the transactions. Each against the dev stack first,
then staging.

**Built (status as of 2026-11-02; vettid-android).** W0: the spikes,
#217 and #219 (not merged, as above). W1: the library behind
`:core:chain` and its conformance with the vault (#223); the chain
source (#234); the wallet core, no screens (#235); the screens for the
list, new wallet, recovery phrase and check (#238) and for the wallet
detail (balance, receive, chain server, details, delete; #239); the
spending limits at creation and import, Import a wallet and the PIN for
a capped phrase (#247, W1d-1); and the Spending limits screen with a
reset of unreadable wallet settings on the phone (#248, W1d-2; the reset
is not in the text above). W2: the core of sending, no screens (#252,
W2-1) and the send screens (#254, W2-2), with the note on confirmed
payments of "Recent payments". **W2-3 (the transactions list and the
transaction detail) is not built.**

#### Presence

**What it is.** Whether a connection is around, on demand
(VAULT-MESSAGING §10.17): no heartbeats, no list of who is online. The
member's vault answers a connection's ping only if the member's policy
shares presence with that connection; otherwise it stays silent, which
looks the same as a locked or offline vault.

**Screens.**

| Screen | Notes |
|---|---|
| Settings → Privacy → **Presence** | The member's status: **Available**, **Busy**, **Away**, **Invisible** ("You appear offline to everyone"); **Who can see it**: "All my connections" (`share: all`) or "No one" (`share: none`), and **Exceptions**: the connections for whom it is the other way round ("Except…" under all, "Only…" under no one), picked from the connection list (at most 1,024). `presence.get`, `presence.set` with the policy's `version`; `conflict` reloads and re-applies the member's change once |
| Avatar sheet | One row under the name: "Status: Available" opening a short picker of the four states (the same `presence.set`) |
| Connection detail | A line under the name: "Available", "Busy", "Away", each with "· active {age}" from `last_active` ("active 10 min ago"; "active today" past an hour; nothing without it), or "Status unknown"; a refresh icon; and a switch **Share my status with <First>** (adds or removes the connection in `except`). (0.1.120; owner decisions 2026-11-03, as built in vettid-android #274) The age reads **"· last seen {n} min ago"**, **"· last seen just now"** under 5 minutes, **"· last seen today"** past an hour, and **"· last seen {d MMM}"** for an earlier day, the date formatted in the phone's locale ("· last seen 2 Nov" in the UK, "· last seen Nov 2" in the US, as #274's tests show), with the year only when it is not this year; "active …" is withdrawn (VAULT-MESSAGING §10.17: `last_active` also counts background traffic) |
| Conversation | The same line under the title, smaller |

**When the app asks.** `presence.query{connection_id}` when a
connection's detail or conversation opens and on refresh, never from a
list, and at most once a minute per connection (the vault's own rate:
a second query within the minute returns the first `ping_id` and
repeats its result). The line shows "Checking…" until a
`presence.result` with that `ping_id` arrives, or "Status unknown" at
`exp` (30 s). Nothing is shown on the Connections list (question 22).
While the vault is due or held, presence is not asked (the hold allows
no `presence.*` from the app). (0.1.120; owner choice 3a, 2026-11-03)
The app asks as above also while the member is Invisible or does not
share with that connection: the other vault can tell that the
member's vault is up and asking, but its member is not shown it.

**The first time** (question 23). The vault's default is Available,
shared with all connections, so once the feature is on every
connection can see "Available" and a last-active time without the
member having chosen it. The app shows a one-time card on Connections:
"Let your connections see when you're around? They see Available, Busy
or Away and roughly when you last used VettID." **Share with
everyone** / **Not now** (`share: none`), and "Change this in Settings
→ Privacy → Presence". (0.1.120; owner decision 2026-11-03) The body
ends "…roughly when your vault was last in use." in place of "…roughly
when you last used VettID."

**Local state.** Results in memory only, per connection, until the
screen leaves or one minute passes; the policy in memory, re-read at
unlock and on `sync.event{presence.changed}`. Nothing on disk.

**Notifications and History.** None: pings and policy changes are not
audited or put in the feed.

**Texts** (0.1.120: all approved by the owner, 2026-11-03, with the
"last seen" wording; they were drafts).

| Where | Text |
|---|---|
| Unknown | "Status unknown" / detail: "{First}'s vault didn't answer. They may be offline or locked, or not sharing their status with you." |
| Invisible | "Invisible: you appear offline to everyone." |
| Share switch, off | "{First} sees 'Status unknown' for you, as if your vault were offline." |
| Last seen (0.1.120; was "Last active": "active {n} min ago") | "· last seen {n} min ago" (rounded down to 5 minutes by the vault); "· last seen just now" (under 5 minutes); "· last seen today" (past an hour); "· last seen {date, locale skeleton MMMd}" (an earlier day, in the phone's locale, owner decision a, 2026-11-05: "Nov 2" in the US, "2 Nov" in the UK; the year only when not this year) |
| First-time card | as above, ending "…roughly when your vault was last in use." |

**Tests.** Unit: the policy editor (all/none with exceptions, the
switch on the connection page, `conflict`), the one-minute reuse, the
unknown state at `exp`, `last_active` formatting and its absence.
Instrumented, dev stack: two vaults, each state, a connection
excepted (unknown), the other vault locked (unknown), held (unknown).
Phone test: Pixel 10 Pro and Pixel 7 on staging, each other's status
both ways.

**PR.** P1: one PR (settings, avatar sheet, connection and conversation
lines, the first-time card).

#### Location

**What it is.** A member shares their location with one connection at
a time, by an explicit, expiring share, once or continuously, at a
precision they choose; the vault reduces each position to that
precision and forwards it from memory (VAULT-MESSAGING §10.16). This
supersedes the location phase notes of §6, whose three layers (an
event, a glance, a detail) are kept.

**Screens.**

| Screen | Notes |
|---|---|
| Share my location (a sheet from the connection detail, the conversation's ⋯, a request, or Location's button) | **Once** ("Sends one position now; ends after 15 minutes") or **For a while**: 15 min, 1 hour (default), 8 hours, 1 day, 7 days; **Precision**: Approximate (default, owner decision of 2026-10-03: "within about 1 km"), Exact ("within a few metres"), City ("within about 10 km"); **Update every** (for a while): 30 s, 1 min (default), 5 min, 15 min; **Let <First> keep the trail** (off by default: "Without this, <First> sees only your latest position"). Under the precision: "Approximate and City show the centre of a fixed area. If you move across an area's edge, <First> may see that you were near it." **Start sharing** → `location.share.start` |
| Location (drawer) | **You're sharing with**: each outgoing share (connection, precision, until, "Last sent 2 min ago", **Stop**); **Shared with you**: each incoming share (connection, age of the latest position, until); **Requests**: pending requests from connections (below). From `location.share.list`, kept current by `location.event` and `sync.event{location.share.changed}` |
| Connection detail | While <First> shares with you: a card with the latest position (below), its age and precision, until when, **Stop receiving** (`location.share.stop` of the incoming share). While you share with <First>: "Sharing your location until 15:30" with **Stop**. **Ask for location** (`location.request`, optional note up to 256 bytes) |
| Connections list | The glance: a small location icon and the age ("5 min") on the row of a connection that shares with you |
| A position (the detail) | L1: the coordinates, the accuracy circle as text ("within 1 km"), the age, the distance and direction from this phone when the member has allowed location, and **Open in maps app** (a `geo:` intent, after "This hands the position to another app."). L2: an embedded map (question 25) with the trail when shared |
| Approvals | A request: "<First> asks where you are" with the note, **Share once**, **Share for a while…** (the sheet, with the request's `request_id`) and **Not now** (no message is sent: the vault has no decline). It expires after 24 hours (question 27) |

**Sending positions** (`:core:location`).

- **Provider.** The platform's `LocationManager` (the `fused` provider
  of Android 12 and later, GPS otherwise), in both distributions: no
  Google Play services location API, so the `foss` build and GrapheneOS
  without Google work the same. Indoors on a phone without a network
  location provider a first fix can take minutes; the share sheet says
  "Finding your location…" and a **once** share waits up to 60 s for
  an accuracy of 100 m or better, then sends the best it has.
- **A foreground service** of type `location`
  (`FOREGROUND_SERVICE_LOCATION`), started by the member's tap on
  **Start sharing**, runs while this phone is the source of at least
  one active outgoing share. Its ongoing notification on a new
  **Location sharing** channel (low importance, silent) says "Sharing
  your location with Sam until 15:30" (several: "with 2 people") with
  **Stop all** and opens Location. The member's tap starts it while the
  app is visible, so the while-in-use permission is enough and the
  service keeps receiving positions with the screen off (question 24).
- **Cadence.** The provider is asked for the shortest interval among
  this phone's continuous shares; each fix is sent as an ephemeral
  `location.update` (`exp` = now + max(2 × interval, 60 s)) with `lat`,
  `lon`, `accuracy_m`, and `altitude_m`, `speed_mps` and
  `heading_deg` only when some share is exact (the vault drops them
  otherwise). `at` is the fix's time; a fix older than 5 minutes is not
  sent.
- **Stopping.** At the share's `expires_at` **by the app's own timer**
  (the vault ends it without telling this phone, vault follow-up 9), on
  Stop, on `location.event{stopped, direction: out}` (the receiver
  stopped it), on `sync.event{location.share.changed, ended}`, and when
  the vault locks. Nothing is sent when no share has this phone as its
  source (and, before L3, never for the log).
- **Locked, due, held.** The member's lock stops the service (a
  locked vault forwards nothing); after the next unlock, a share still
  active with this phone as source (`location.share.list`, `device_id`)
  resumes with a notice "Sharing your location with Sam again, until
  15:30". The app lock does not stop it. While the daily check is due
  or held, the vault drops this phone's positions: the service pauses
  with "Paused until your daily check" and **Check now**. (0.1.120)
  `location.share.stop` is **allowed** while due or held
  (VAULT-MESSAGING 0.37.0 §3.6.3, which settled vault follow-up 10), so
  the member can always stop sharing; the plan said the vault refused
  it.
- **After the process ends** (a reboot, the system killing the app):
  the share stays active at the vault until its expiry but receives
  nothing. At the next start with the vault open, the app resumes as
  after an unlock. Without background location it cannot restart by
  itself.

**Receiving.** `location.event{started}` (and the feed item
`location.shared`) adds the incoming share; positions arrive as
ephemeral `location.update` while the app is connected, and
`location.get{connection_id, history}` reads the latest (`last`, with
`received_at`), the trail when shared, and a snapshot when one was
sent, when the screen opens. A share's `expires_at` ends it on the
app's side too.

**Local state.** **Positions are never stored** by the app: not the
member's own fixes (held only until sent), not a connection's (in
memory while the screen or the vault is open, cleared at lock, hold,
wipe and with the process); never in Room, files, DataStore,
`SavedStateHandle`, logs, crash reports or a map's tile cache (if L2
adds a map, its disk cache is off or holds tiles only, never
positions). The app keeps on disk, in its encrypted settings, only
what it needs to resume or stop sending: the outgoing `share_id`s with
their `connection_id` and `expires_at`, cleared when they end.

**Permissions** (question 24). `ACCESS_COARSE_LOCATION` and
`ACCESS_FINE_LOCATION`, asked at the first share ("To share your
location, VettID needs to know where this phone is. It asks only while
you share, and sends nothing to anyone else."); with only approximate
access granted, Exact is unavailable ("Exact needs precise location
in Android settings"), Approximate and City work. `POST_NOTIFICATIONS`
for the ongoing notification (already asked for notifications).
**No `ACCESS_BACKGROUND_LOCATION`** in L1 and L2:

- *Play:* background location needs a permission declaration, a
  prominent in-app disclosure, a video and Google's review, granted
  only when it is core to the app; a `location` foreground service
  needs the foreground-service declaration (as `specialUse` did, §4
  Notification modes) but not that review.
- *F-Droid:* no rule against it; the listing would show it.
- *What it costs:* a share is started only from the app (a request
  opens the app first), it does not restart after a reboot by itself,
  and the member's own location log (below) is not possible.

**The member's own location log** (L3, question 26). The vault can
keep the member's own history (`location.history.*`, settings
`location.history.enabled`, off by default). It needs the phone to send
positions all the time, so background location, the Play review and a
second always-on service. Recommendation: not before members ask, and
then only with the owner's decision on background location. When
built: Settings → Privacy → **My location history** (on/off with the
warning that turning it off deletes it, retention, interval), a list
and day view, delete a range, and **Send to <First>** for an active
share (`location.history.share`).

**Notifications.** `location.request` (Requests): "<First> asks where
you are" opens Approvals. `location.shared` (Vault activity): "<First>
is sharing their location with you" opens the connection. The ongoing
sharing notification (above). A connection stopping its share: no
notification; the row updates.

**History** (category Location). `location.share.started` "Started
sharing your location with <First Last>"; `location.share.stopped`
out "Stopped sharing your location with <First Last>", in "Stopped
receiving <First Last>'s location"; `location.share.received` "<First
Last> started sharing their location"; `location.share.ended` in
"<First Last>'s location share ended", out "<First Last> stopped
receiving your location"; `location.requested` out "Asked <First
Last> for their location", in "<First Last> asked for your location";
`location.history.deleted` "Location history deleted ({n}
positions)"; `location.history.shared` / `.received` "Location
history sent to / received from <First Last>"; `drop.location`,
`drop.location_rate`, `drop.location_malformed`,
`drop.location_limit` (category Blocked and dropped) "Location from
<First Last> dropped". History never shows a position.

**Units** (0.1.120; owner decision 2026-11-05; from the app version
with vettid-android #292). Distances are shown in
miles or kilometers. By default the app follows the phone's region:
a region that uses miles (the US, Liberia, Myanmar) shows miles and
feet, any other kilometers and meters. **Settings → Units** offers
**Automatic** (the default), **Miles** or **Kilometers**. Every
distance the member reads follows it: the distance from this phone,
the accuracy ("within …", the incoming card's too), the share sheet's
precision lines, and L2's map scale. The app's internal thresholds
stay in meters. Its texts are new and come to the owner with that
PR.

**Texts (drafts).**

| Where | Text |
|---|---|
| Share sheet, precision note | "Approximate and City show the centre of a fixed area. If you move across an area's edge, {First} may see that you were near it." |
| Share sheet, trail | "Let {First} keep the trail" / "Without this, {First} sees only your latest position." |
| Started | "Sharing your location with {First} until {time}." |
| Ongoing notification | "Sharing your location with {First} until {time}" / "with {n} people"; action "Stop all" |
| Paused (due or held) | "Paused until your daily check." |
| Resumed | "Sharing your location with {First} again, until {time}." |
| Request | "{First} asks where you are"; "Share once", "Share for a while…", "Not now" |
| Ask, limit | "You asked {First} a few minutes ago. You can ask again in {n} minutes." |
| Incoming card | "{First}'s location · {age} · within {accuracy}" / "Until {time}" |
| Open in maps | "This hands the position to another app." |
| Permission | "To share your location, VettID needs to know where this phone is. It asks only while you share, and sends nothing to anyone else." |
| Exact unavailable | "Exact needs precise location in Android settings." |

**Tests.**

- Unit: the share sheet's bounds (once has no duration or interval;
  5 minutes to 7 days; 10 s to 1 hour); the app's timer ends a share at
  `expires_at`; cadence takes the shortest interval; optional members
  sent only for exact shares; a fix older than 5 minutes not sent;
  pause and resume around due, held and lock; resume after a process
  restart from the stored `share_id`s; no position in any persisted
  type (a check over the stored settings' schema).
- **Privacy, data directory scan:** after sharing both ways for some
  minutes with the trail and a snapshot, lock and scan the app's files,
  databases, caches and `no_backup`: no coordinate of the test route
  in text or binary form.
- Instrumented, dev stack: two vaults; once, continuous, stop from
  either side, a new share replacing the old, a request answered by a
  share, `limit` on a second request, the incoming share ended at
  expiry.
- Phone test, staging: Pixel 10 Pro (GrapheneOS, no Google location)
  and Pixel 7 (stock); a continuous share for 30 minutes with the
  screen off on each; a once share indoors; the approximate position
  shown at its area's centre; Stop from the notification; permission
  refused and approximate-only.

**PRs.** L1: sharing (sheet, service, notification), receiving
without a map, requests in Approvals, Location screen, History and
feed labels. L2: the map, per question 25. L3: the member's own log,
only after question 26.

#### Video in calls (C4)

*(0.1.148, VAULT-MESSAGING 0.98.0 §10.10 "Changing a call" and
"Sections", CALLS-PLAN 0.1.14; for the owner's approval.) C4 depends on
the calling service (C2) and ringing with the app closed (C3). Its
exit test is CALLS-PLAN §7's: video both ways for 10 minutes, and a
walk from Wi-Fi to mobile data without the call dropping.*

On top of voice calls, C4 adds:

- (0.1.123, VAULT-MESSAGING 0.88.14 §10.10 "Glare"; owner decision
  2026-11-11) **A glare never turns the camera on.** The phone that
  answers the winning call *Y* without asking (on `call.end` with
  `superseded_by`) answers with never more than its own lost call *X*'s
  media (VAULT-MESSAGING §10.10's table): video only when both are video
  calls. After an audio call *X* it answers a video *Y* with the video
  section rejected (`port 0`, inactive), so no video is sent or received,
  and shows the call as audio. As the caller of a video *Y*, it accepts an
  answer without video and shows the call as audio. Turning video on
  later is a `call.update` (below).
- **Video at the start.** The connection page and the conversation have
  a **Video call** button beside Call (shown on the same terms, §6.4 of
  CALLS-PLAN). It sends `call.start{media: "video"}` with the front
  camera first, VP8 always and H.264 through the phone's hardware codec
  only, VP9 and AV1 off (CALLS-PLAN §4). The callee's incoming screen
  says it is a video call and offers **Answer with video** and
  **Voice only**, with Decline as before: the answer is `call.answer`
  with a video section, or with the video section rejected (`port 0`).
  A caller whose offer is answered without video shows the call as a
  voice call. One-way video is not in C4 (owner decision a, #21162). Answering from the call notification, which has no room
  for the choice, answers **voice only** (chosen; not in the spec): the
  camera never starts from a notification.
- **Turning video on and off in a call** is a `call.update` each time.
  In a voice call the **Video** button asks for the camera permission
  if it is needed, then sends an offer with `media: "video"` and shows
  "Asking {First} to turn on video…"; the camera starts when the answer
  has video. The other phone shows "{First} wants to turn on video."
  with **Turn on video** and **Not now**, never turning its camera on
  without that tap. The prompt counts down to the offer's `exp` minus
  5 s on **the vault's clock** (`exp` − `now` from the moment the offer
  arrives, never the phone's wall clock; the permission dialog counted
  in), and on time-out the app
  **answers `media: "audio"`**, not nothing (VAULT-MESSAGING "What a
  device does"). **Not now**, a refused camera permission and the
  time-out all answer with `media: "audio"`; the app sets its answer
  only after its vault has accepted it; the offerer then shows "{First} kept the call voice
  only." and turns its camera off. In a video call **Voice only**
  sends an offer with `media: "audio"`; the other side answers at once
  and shows "{First} switched to a voice call.", with no question (VAULT-MESSAGING:
  dropping needs no consent). The **Camera** button turns the phone's
  own camera off and on **without** an update: the track stays enabled
  and sends black frames, because a cryptor is never disabled (VAULT-MESSAGING
  rule 2); the app feeds the black frames into the enabled track itself,
  since a stopped camera sends nothing (0.1.149, the lead's ruling
  #21242); the other side sees a black picture (owner decision a, #21162: no
  signal tells it the camera is off; black frames are enough). An update that fails,
  is not answered in time or is answered in a way the app cannot use
  leaves the call as it was and shows "Couldn't change the call. It's
  still going." (0.1.149, the lead's ruling #21380 item 8) only for a
  change the member asked for, its own offers (**Video**, **Voice
  only**, and a drop's resends), once per failed change (#21397 item 1,
  #21404 item 4), never for a restart after a change of network. (0.1.149, the lead's ruling #21315) **Voice only is the
  exception: it takes effect at once.** The camera turns off and the
  video section stops whatever happens to the offer; the drop stays
  pending, every later restart or update carries `media: "audio"` until
  an offer with `media: "audio"` is answered and applied, a video offer from the other side meanwhile is
  answered `media: "audio"` without asking, and the call is not ended
  (VAULT-MESSAGING 0.98.1 "Media in an update"). A vault from before `call.update` answers
  `unsupported_type`, which is shown the same way.
- **The cameras.** **Switch camera** changes between the front and the
  rear camera without an update (the sender's source changes, not the
  call's media). The front camera is the first and is shown mirrored in
  the self-view (chosen; not in the spec); the rear one is not.
- **The camera permission** (`CAMERA`) is asked **only when video is
  first used**: at **Video call**, **Video**, **Answer with video** or
  **Turn on video**, never at install, at the first voice call or when
  answering a voice call (the owner's rule of asking only for what is
  used). The rationale text before the system's prompt is the draft of
  0.1.42: "To show your face in a call, VettID needs the camera. It's
  used only while you're in a video call." **A refusal leaves a voice
  call**: a call being placed goes out as a voice call, an answer goes
  out voice only, and a video offer is answered `media: "audio"`; the
  member sees "The camera isn't allowed. This is a voice call." The
  next use asks again, as the system allows, and the app never asks
  anywhere else. The call's foreground service declares the type
  `camera` (with the microphone) so that Android lets the app open the
  camera from the foreground; it does not keep the camera in the
  background (the last bullet below). The camera stops when the call ends
  or video is dropped.
- **Encryption.** Video frames are encrypted under `k_dir_video`, the
  video direction keys of VAULT-MESSAGING "Video frames", with the
  participant ids `send-video` and `receive-video`; audio's keys and ids
  are unchanged, and the app tests that an audio frame opens only under
  `k_dir` and a video frame only under `k_dir_video`.
- **A change of network.** When the phone's default network changes
  (Wi-Fi to mobile data, or back; `ConnectivityManager`'s default
  network callback), the app sends a `call.update` offer with an ICE
  restart after 2 s with no further change (chosen; not in the spec),
  **without the member doing anything**, in a voice call as in a video
  call. While the media is down the call shows "Reconnecting…" (CALLS-PLAN
  §6.4). If the vault refuses the offer or it goes unanswered the call
  goes on and ends by the rules it already has (ICE failing, the
  keep-alive); VAULT-MESSAGING's cap of 10 offers from each side in 10
  minutes is not worked around by the app. After a glare lost to the
  caller's offer (the app is the callee and its own offer is open: the
  caller's `seq` may equal or be below its own, VAULT-MESSAGING "Glare
  inside a call"), the app answers the caller's offer and sends its own
  restart again. Every timer of an update (the rollback at `exp` + 5 s,
  the wait for its vault's answer) is counted on the vault's clock the
  same way.
- **What the member sees.** The remote video fills the in-call screen
  (CALLS-PLAN §6.4 "In call"); the phone's own camera is a small
  self-view in a corner, shown only while the camera is on. The buttons
  of a voice call are the existing ones and **Video**. In a video call
  they are Mute, Speaker, **Camera**, **Switch camera**, **Voice only**
  and End. The encryption line and the relayed or direct indicator stay.
  The app limits its video sender to 2 Mbit/s (VAULT-MESSAGING
  "Bandwidth"; chosen; not in the spec), under the relay's 3 Mbit/s.
  When the app goes to the background (its activity stopped) the camera stops and sends
  nothing that the member could see (chosen; not in the spec; the service
  of type `camera` stays for the call's audio) and starts
  again on return if it was on. (0.1.149, the lead's ruling #21334) Only
  the background stops it: a system dialog over the app (the camera
  permission prompt among them) or the notification shade does not.
- (0.1.149, owner decision a, #21358) **Screenshots.** While video is on,
  the call screen holds `SecureWindow()`, as the app's other private
  screens do: the hold is taken when video starts and released when
  video is dropped, and it overrides "Allow screenshots" as theirs does.
  A test checks both. A voice call is unchanged.
- (0.1.149, VAULT-MESSAGING 0.98.1 "Sections") **The SDP.** The app sets
  codec preferences on the video transceiver (VP8, H.264, `rtx`, `red`,
  `ulpfec`) before every offer and answer, so `flexfec` is never offered;
  a re-added video section takes the old section's position with a new
  `mid` and SSRC; a `port 0` video section may list payload types
  without `a=rtpmap`; and `a=sendonly`, `a=recvonly` and `a=inactive`
  are refused at session level and in an open video section, matched as
  libwebrtc matches them.

**NEW text, for the owner's approval** (each button's accessibility
label is its text and its state, such as "Camera, on"):

| Where | Text |
|---|---|
| Connection page, conversation: the video call button | "Video call" |
| Incoming video call, the line | "{First Last} is video calling" |
| Incoming video call, buttons | "Answer with video", "Voice only" |
| In a voice call, the button | "Video" |
| In a video call, the buttons | "Camera", "Switch camera", "Voice only" |
| After asking for video | "Asking {First} to turn on video…" |
| The question to the other member | "{First} wants to turn on video." / "Turn on video", "Not now" |
| The answer was no | "{First} kept the call voice only." |
| The other side dropped video | "{First} switched to a voice call." |
| An update failed | "Couldn't change the call. It's still going." |
| The camera is refused | "The camera isn't allowed. This is a voice call." |
| Accessibility labels, button and state | "Camera, on", "Camera, off", "Video, off", "Switch camera", "Voice only" |

Not new: "To show your face in a call, VettID needs the camera. It's used
only while you're in a video call." (0.1.42) and "Reconnecting…" (CALLS-PLAN §6.4).

#### Questions and vault follow-ups (0.1.42)

Read in vettid-vault at `2c3fe13`. None blocks W0, W1 or P1; the app
works around each as written above until it is answered. None of them
changes vault code here.

1. **The test network** (question 16). `testnet` covers testnet3 and
   testnet4 (`vms/btc/account.go:20`), so a wallet does not say which
   chain it is on. Proposed: accept `testnet4` as a `network` name.
2. **Every `invalid_psbt` reason.** §10.18 lists eight and "…"; the
   code has 24 (`vms/btc/psbt.go`, `refuse(…)` calls;
   `features/wallet/wallet.go:1231` `payee_network`; `psbt.go:339`
   `wrong_seed`). Proposed: list them all in §10.18, so that apps can
   give each a text.
3. **Output addresses and the network.** §10.18 says every output is
   "a standard address … of the wallet's network", but an output is a
   script: the vault re-encodes it for the wallet's network
   (`vms/btc/psbt.go:240-244`), so a mainnet address pasted into a test
   wallet is shown as a test address. The app checks the network
   itself and compares; proposed: say so in §10.18.
4. **`wallet.address.used` marks only issued addresses**
   (`features/wallet/wallet.go:847-852`); an address the app derived
   and the vault never issued is ignored without an error. Proposed:
   say so, or return the addresses not found.
5. **No way to move an imported wallet's indices.** The vault issues
   addresses only in order (`wallet.go:675-697`), so after an import the
   app must call `wallet.address.new` once per used index to avoid
   handing out a used address again. Proposed: `wallet.update` with
   `next_receive`/`next_change` per account (only forward).
6. **`<wallet>` has no tags** (`wallet.go:586-602`): the app reads them
   from the item. Minor.
7. **No "backed up" mark.** The vault does not record that the member
   confirmed the phrase, so another phone (a transfer, a recovery)
   asks again. Proposed: leave it to the app, or a boolean on the
   wallet; owner's choice, not needed for W1.
8. **Presence's `last_active` counts background traffic.** It is the
   newest non-ephemeral message from any of the member's apps and
   desktops (`vault/inbound.go:428-430`, `vault/host.go:181-189`), so the
   on-phone service's catch-ups make a member look active who was not.
   Proposed: count only messages the member caused (or a foreground
   flag from the app), or say in §10.17 what it means.
9. **A share's expiry is not told to the source device**
   (`features/location/location.go:236-243`: the sweep runs only when a
   message is handled and sends a `sync.event` then). The app keeps its
   own timer; proposed: say so in §10.16.
10. (0.1.120: settled by VAULT-MESSAGING 0.37.0, which allows
    `location.share.stop` while due or held; §4 Location.)
    **Stopping a share while due or held.** The hold's allow list has no
    `location.*` type (`vault/ownercheck.go:503-518`), so the member
    cannot stop disclosing their location until they pass the check
    (positions do not flow meanwhile). Proposed: allow
    `location.share.stop` in the hold, as `vault.lock` is: stopping a
    disclosure should always be possible.
11. **Answered location requests stay pending on other devices.** A
    share that answers a request closes it silently
    (`location.go:317-319`); there is no event or list of pending
    requests (`location.go:530-561`). Proposed: a `sync.event` when a
    request closes, and its feed item marked read.
12. **Presence `last_active` in the future.** §10.17: the asking vault
    accepts a pong only with `last_active` not in the future; the code
    allows 5 minutes (`features/presence/presence.go:412`). Proposed: say
    the tolerance in §10.17.
13. **Removing a connection edits the presence policy without a new
    version** (`presence.go:427-435`): an app holding the old version
    can still `presence.set` with it. Harmless (an unknown id in
    `except` does nothing), but §10.1's versioning says otherwise.
    Proposed: bump the version and send `presence.changed`.

### Service connections (0.1.90)

*Owner decision of 2026-10-27 (VAULT-MESSAGING 0.69.0 §6.4 "Service
connections", §15 item 43). The texts were approved by the owner on
2026-11-03 (thread 01M6HB646D1T5ET1PEZD95SNVJ). Not built. Vault: a
staging release after 24; until a vault sends `peer_kind`, nothing here
shows.*

A service (VAULT-MESSAGING §1.1) is a connection that declared itself a
service in its invitation. The vault enforces what a service may do; the
app shows the difference and offers only what is allowed.

**Where the app reads it.** `peer_kind` (`"service"`, absent for a
person) in `connection.get` and `.list`, `connection.invite.accept`'s
answer, `connection.request.outgoing` and the outgoing entries of
`connection.request.list`. Absent or any other value: a person, as
today. The app keeps no kind of its own and never infers one from a name.

**The connection request** (the "Compare the code" screen, before the
member approves). When `peer_kind` is `"service"`, under the name and
above the code: the line **"This is a service, not a person."** with
the small print **"The invitation says so. VettID has not checked who runs it."**
The member compares the code and approves as before. Beside the
service's name the request says **"Name given by the service"**, never
"the name on their VettID account", and shows the fingerprint of the
service's `ik` (§10.8), labelled as on the service's detail, which a
member can compare before approving. The match code proves that no one
is in between, not who runs the service; a fingerprint that matches one
the service publishes where the member trusts it (its own website, say)
is that check. (0.1.118) The app reads `ik` in
`connection.request.outgoing` and the outgoing entries of
`connection.request.list`, as VAULT-MESSAGING will specify (owner
decision b, 2026-11-03, thread 01M6HBS3NM6MSNRSEW648YXZX2); until a
vault sends it the fingerprint line is absent, and the service's detail
shows it once connected. A request without the marker shows nothing new.

**Lists.**

| Where | Services |
|---|---|
| Messages | Never listed, no conversation; the new-message picker does not offer a service |
| Connections | A separate section **"Services"** below the people (shown only when there is one); each row the name, a small **"Service"** label and a service icon instead of the initial tile; a service may be starred (the vault allows `favorite`) and then shows in the Services section first |
| Approvals | A sign-in or approval a service asks for names the service and carries the label **"Service"** beside the name; the screens' other texts are unchanged ("Only approve if you are signing in right now") |
| Notifications and History | The name as always; the "Service" label where a row names the connection |

**Connection detail** (a service). The title is the service's name with
the label **"Service"**. Shown: the profile it shared (the names labelled **"Name given by the service"**, not
the name on a VettID account; the `ik` fingerprint; its logo if any), **"What this service can ask"**, its
requests (mute, resume), History, remove. Hidden: message, **Call**,
"<First> shares with you", "Ask for something", "You share with…" and "Add a rule", authenticate (the member does not
challenge a service), location and presence actions, introductions.
The Call button is simply absent. **"What this service can ask"**:
**"It can ask you to confirm a sign-in or approve an action. It can't
message or call you, and it can't ask for your data."** The line is the
vault's rule for this release; it is revised with any contract.
(0.1.102) Where the vault has the vote feature the line is
`service_detail_can_ask_body_votes` of §4 "Votes".

**If the vault says `forbidden`** to something sent to a service (an
old build that still offers it): "Services can't do that." and nothing
else; the app removes the action.

**Texts** (all English; translations follow the usual way):

| Key | Text |
|---|---|
| `service_label` | Service |
| `services_section_title` | Services |
| `service_request_line` | This is a service, not a person. |
| `service_request_caveat` | The invitation says so. VettID has not checked who runs it. |
| `service_name_label` | Name given by the service |
| `service_detail_can_ask_title` | What this service can ask |
| `service_detail_can_ask_body` | It can ask you to confirm a sign-in or approve an action. It can't message or call you, and it can't ask for your data. |
| `service_no_calls` | Services can't be called. |
| `service_forbidden` | Services can't do that. |
| `services_empty` | No services yet |

`service_no_calls` is for the places that must say why a Call is
missing (an accessibility description, a long-press on a service's row);
the owner may choose to leave it unused.

**Not built, on purpose.** No "verified service" badge: nothing proves
who runs a service yet (VAULT-MESSAGING §15 item 43, open). A connection
made before the vault release stays a person; the member reconnects a
service to have it marked.

**Tests.** A request with `peer_kind` shows the line and the caveat; one
without shows neither; the Services section appears only with a service;
a service is absent from Messages and the new-message picker; its detail
has no Call, message or share rows; an unknown `peer_kind` is a person; a
`forbidden` shows the text once and removes the action; (0.1.118) a
service request with the service's `ik` shows its fingerprint, and one
without shows no fingerprint line.

### Sign-in match code (0.1.100)

*Owner decision of 2026-10-28 (VAULT-MESSAGING 0.79.0 §10.4, §15 item
46). Draft texts for the owner. Built (vettid-android #229).*
A sign-in challenge (`purpose: "signin"`) may carry `match_code`, 2 or
3 digits that the service's sign-in screen shows too.

- **With a valid `match_code`** the sign-in approval screen (the
  notification's target and the Approvals row) shows, directly under
  the title "Sign in to <name>?": the label **"Match code"**, the code
  in large digits (display size, bold, tabular figures, spaced so that
  each digit reads alone; never truncated, scaling with the system font
  size), and under it **"Check that the sign-in screen shows the same
  number: 42"**. Then "Their note" with `context` (still the challenger's
  words; the heading "Their note" stays over every note, with or
  without a code, as today: owner decision 2026-10-30, 0.1.103), "Only approve if you are signing in right now.", **Approve**
  and **Not me**. The notification text does not carry the number (a
  notification can be read on a locked phone; the number is for the
  member who opened the prompt).
- **Without `match_code`**, or when the app finds it malformed (not 2 or
  3 ASCII digits) or the challenge is not a sign-in: today's screen,
  with no Match code block and no empty space.
- **Never from `context`.** The app does not look for digits in
  `context`, whatever it says ("match code 42" there is only text under
  "Their note"). Until the service vault stops repeating the number in
  `context` the member may see it twice; that is accepted.
- Accessibility: the block is one element read as "Match code 4 2":
  the digits are spoken one by one, not as "forty-two" (a
  `TtsSpan.DigitsBuilder` or `VerbatimBuilder` span, or the digits
  separated by spaces). The instruction line is its own text, read as
  written. It says nothing about `context`: the app does not claim
  the note was checked.
- **No "verified" look.** A match proves only that the prompt and the
  sign-in screen belong to the same sign-in; a site that relays the
  real page shows the same number. The block gets no check mark, shield,
  success colour or "verified" word, and nothing in the texts says the
  sign-in is safe (VAULT-MESSAGING §10.4, "Display only").

**Draft texts**

| Key | Text | Note |
|---|---|---|
| `match_code_label` | Match code | |
| `match_code_instruction` | Check that the sign-in screen shows the same number: %s | |
| `match_code_a11y` | Match code %s | the digits are spoken one by one |
| `signin_their_note` | Their note | over every note, with or without a code (0.1.103) |

**Tests.** A code shows large above the note; no code shows today's
screen; a 1-digit, 4-digit, non-digit, spaced or empty code shows
today's screen; a JSON number (42) or `null` shows today's screen; "07" is shown as 07; "Their note" heading shown with and without a code; a code on an approval is not shown; a note that says
"match code 42" without a field shows no block; font scale 200%;
the notification text carries no code; the block has no check mark or success styling.

### Withdrawn requests (0.1.101)

*Owner decision of 2026-10-30 (VAULT-MESSAGING 0.80.0 §10.4 "Withdrawing
a challenge", §15 item 47; vettid.org #465). Texts approved by the
owner, 2026-10-30. Built (vettid-android #229).* A service that no
longer accepts a sign-in or approval challenge (a sign-in superseded by
a newer one, an approval decided or cancelled) tells the member's vault,
which closes the ask. The member must see that it closed, not a request
that silently vanishes or fails.

- **On `sync.event{kind: "connection.authenticate.decided", request_id,
  approved: false, withdrawn: true}`** the app treats the ask as closed,
  as for a decision on another device, and in addition:
  - removes the row from Approvals and lowers the approvals indicator's
    count (§4 "The approvals indicator"). **A batch** (VAULT-MESSAGING
    §10.4.1) loses only that ask: the notification is cancelled, and the
    feed item marked read with `feed.update`, only when no ask of the
    batch is still open; otherwise the app keeps the entry and re-posts
    the notification with the remaining count and deadline;
  - **if the ask's screen is showing**, keeps the screen, replaces
    Approve / Not me (or Approve / Deny) with the notice below and a
    **Close** button, and stops the countdown; it does not close the
    screen under the member's finger. A `credential.unlock` or
    `connection.authenticate.approve` already in flight ends as the vault
    answers `not_found` (unknown, decided, expired or withdrawn, no
    difference on the wire): the app shows the withdrawn notice only if
    a withdrawn flag for that id has been seen (it waits about 2 seconds
    for the sync event, showing progress meanwhile), and otherwise the
    existing "This request is no longer waiting."; if the flag arrives
    after that while the screen is still open, the screen switches to
    the withdrawn notice;
  - shows nothing else: no snackbar, no error colour, and never
    "declined" or "denied" (the member declined nothing).
- **Without the flag** (`approved: false` only, from a vault or sync
  that does not send it) the app closes the ask as it does today.
- **History.** The vault audits `connection.authenticate.withdrawn`
  (`ref` = `request_id`, with the connection); History shows it as
  **"Request withdrawn"** under the connection's "First Last", with the detail
  below. The kind is in the connection category's prefixes.
- **After a lock, hold or restart** the ask is simply not in
  `pending.list` (VAULT-MESSAGING §10.4.2): nothing to show.
- **Never** presented as a failed sign-in or a warning: a service
  withdraws a sign-in routinely (a reload or a second tab).

**Texts** (approved by the owner, 2026-10-30)

| Key | Text | Note |
|---|---|---|
| `authn_withdrawn_notice` | %s withdrew this request. You don't need to answer it. | on the open ask's screen; %s = "First Last"; a newer request may be waiting |
| `authn_withdrawn_mute` | Mute requests from %s | a secondary text action on the notice and the History detail (not an equal choice beside Close): the existing mute (`connection.asks.mute`); owner decision 2026-10-30 |
| `authn_withdrawn_mute_confirm_service` | You won't be asked to sign in or approve anything for %s until you unmute. | confirmation on a **service** connection only (superseded sign-ins are routine); buttons below |
| `authn_withdrawn_mute_confirm_button` | Mute | |
| `authn_withdrawn_mute_cancel_button` | Cancel | |
| `authn_withdrawn_close` | Close | |
| `history_authn_withdrawn_title` | Request withdrawn | History row title; the row names the connection as for every entry |
| `history_authn_withdrawn_detail` | %s withdrew this request before it was answered. | History detail |

**Tests.** The flagged event removes the Approvals row, count and
notification; with the screen showing, the notice and Close replace the
buttons and the countdown stops; an approve in flight answered
`not_found` shows the notice only after the flag was seen, else "This
request is no longer waiting."; one withdrawn ask of a batch leaves the
others and their notification; the notice offers the mute; the unflagged `approved: false` closes
the ask as before; a flag for an unknown `request_id` does nothing;
History shows "Request withdrawn" and nothing about declined; the notice has no
error colour.

### Votes (0.1.102)

*Owner decision of 2026-10-30 (VAULT-MESSAGING 0.81.0 §6.4 "Votes",
§10.19, §15 item 48; BALLOT-PROTOCOL 0.11.1). Every member-facing text
below was **approved by the owner on 2026-10-30**. Built (vettid-android
#230, 0.1.102 to 0.1.108; #236 follows: one malformed item in the votes
site's data no longer stops the rest). Left out of #230: the addition to
"What this service can ask" (the Service connections screens are not
built); and the unlock window prompt is built for votes only (AA3's
other uses come later). Vault: staging release 25 (`features/vote`);
until the vault answers `vote.list`, nothing here shows.*

A service (VAULT-MESSAGING §1.1) can put a **proposal** to its members. The member chooses once; the vault signs and sends the vote; the service records it and later publishes the results; the vault checks them. The vault does every check and signature (§10.19.4 to §10.19.6); the app shows, asks and hands over public documents.

**What the app may say, and what it must not.** The protocol guarantees, and the app says, only this:

| Say | Why it is true |
|---|---|
| The service **sees how you vote and keeps that record**; the published results show only an **anonymous code** for you | BALLOT-PROTOCOL §1, §5: the vote is pseudonymous, not secret. The sentence is the app's own, fixed, shown before every cast, and no proposal can change or leave it out |
| Your vote **can't be changed** once cast | One ballot per code, final at the receipt (§10.19.5) |
| The service **recorded** your vote (a receipt is held) | The signed receipt (§10.19.5) |
| The published results **include** your vote | Only after the vault's results check passes (§10.19.6) |

The app **never** says: that the vote is "secret" or "anonymous" without "the published results" (the service knows), that a vote "is counted" before the results check, or that anything is "verified", "safe" or "trusted" about the service. A vote not yet checked is "recorded", not "counted". If the results do not match, it says so and shows the proof.

**Where a proposal appears.** A new **Votes** entry in the drawer, after Approvals. It is shown **only when the vault answers `vote.list` and holds at least one vote, or lists a `reconnect` connection** (§10.19.8): a member with no service that votes sees nothing (owner rule: ask only for what is used now; no empty screen). A vote is never in Messages (services are not), and **not in Approvals** and not in the approvals indicator: it lives days and has its own count, a small badge on the drawer entry equal to the votes that are `open` and not yet voted on (not `upcoming`, `checking` or `closed`). The Notifications screen lists the feed items `vote.open`, `vote.closing`, `vote.result` and `vote.problem`, and each opens its vote. The service's connection detail has a row **"Votes from <name>"** (the list for that connection) and the line "What this service can ask" gains votes.

**Screens.**

1. **Votes** (the list): a section **Open** (open, upcoming, being checked) and a section **Closed**, newest close first within each as the vault orders them. A row: the title (the service's words, one line, ellipsized), the service's name with the **"Service"** label, a time line ("Closes Fri 6 Nov, 5:00 PM", "Opens …", "Closed …") and a status chip: *Not voted yet*, *You voted*, *Waiting for the service*, *Being checked*, *Results are out*, *Needs your attention* (any ballot or check problem), *You didn't vote* (a closed vote without a ballot). The state is words, never colour alone. If `reconnect` is not empty, the top of the list is the **"Connect again to vote"** notice (below).
2. **A vote:**
   - title, the service's name with "Service" and "Name given by the service" (as in "Service connections"), and the proposal `text` as **plain text in the service's words** (control and bidirectional-override characters removed; no links, no markup; the whole text scrolls; never truncated), captioned "Written by <service>";
   - the quorum as the service states it, and whether it says the vote is binding (both as the service's claim); the closing time (and "The closing time was extended to …" after an extension);
   - **Choose one:** the choices in the order sent, each with its label as sent (the reserved `abstain` is shown as "Abstain", in the app's own words, wherever a choice label appears: the choice list, the confirm sheet, the member's own choice and the Results rows; owner decision a, 2026-11-02, thread 01M6EXXXE5RBG51H5MD1G0AV30. The label "Abstain" is reserved: a real choice, not `abstain`, whose label, after removing Default_Ignorable characters and U+2800 anywhere and then trimming Unicode White_Space at both ends, equals "Abstain", ignoring case, is shown by its choice id instead, for example "no"; owner decision a, 2026-11-02, thread 01M6F1MB4ZCA0G02SRPD3JBS16), as a radio group. **Cast your vote** is enabled once a choice is selected and `can_cast` is true; otherwise the reason is written where the button would be (`cannot_cast`, the table below), never only a disabled button.
3. **Confirm sheet** ("Vote “<label>”?"): the fixed disclosure sentence, "Your vote can't be changed after you cast it.", **Cast vote** and **Back**. Then, unless the credential's unlock window is open, the existing **unlock window prompt** (§4 "The unlock window prompt", also used before `vote.cast`): "Confirm with your credential password", "Your vote is signed with your credential. Enter your credential password."; then `vote.cast`.
4. **After the cast:** the vote screen shows the state in words: *Sending your vote to <service>…* (`sending`), *Waiting for <service> to confirm* with the line "Your vote is saved on your vault and is sent again until <service> answers" (`waiting` or a slow `sending`; never "failed"), *<service> recorded your vote. It can't be changed.* (`recorded`), and after the results check *The published results include your vote.* The member's own choice is shown (from `vote.get`, which alone carries it) beside the state. A `Check with the service` text button (`vote.check`) appears while the ballot is not recorded.
5. **Results** (after `closed` and a passed check): "Results", each choice with its count, "<ballots> of <eligible> eligible members voted", the quorum line computed from the published numbers, and, if `counts.unhandled` is above 0, the line about messages that could not be read. Every number is from the verified results; before then, none is shown. When the app's observer check failed, no number is shown (the choice counts, the turnout, the quorum line and the unhandled line); `vote_results_dont_add_up` is shown in their place, once, under the state line (the Results section is left out) (owner decision a, 2026-11-02, thread 01M6F2GFXDMDY1GC0QWEC1ZJNJ).
6. **A problem:** `failed`, `conflict`, `disputed`, `rejected`, `refused` (except a plain final `closed`/`late`) and a signed `not_eligible` show their text and **Save the proof**: after the warning `vote_save_proof_warning`, the app calls `vote.evidence` and offers the JSON through "Save to…" as History's export does. On a problem record, after the proof is saved, the screen offers **Release** (`vote.release`, with the vault PIN as History's export does; the vault refuses it until the proof has been exported, `evidence_not_exported`, and only for a closed or set-aside vote). Release frees the vault to keep new votes from that service (`vote_problems`) and keeps every signed item that is not on the public site. Nothing is sent anywhere by the app.
7. **After a restore** (`vote.confirm`): a dialog names the service, the recorded choice and the title, and asks whether it is the member's vote.
8. **Connect again to vote** (the `reconnect` list): a card on Votes, and on that person connection's detail: "<name> is registered with VettID as a service. This connection was made before it said it was a service, so it can't take part in votes. Remove it and connect again from a new invitation from <name>." with **Open the connection**. The app does not change the connection's kind or call it a service on its own (§6.4); the card says only what VettID's service list says.
9. **Removing a service connection** that has an open vote or an unrecorded ballot first asks: "You have a vote with <name> that isn't finished. If you remove this connection you can't vote in it."

**The results check: the app's rules** (0.1.117; owner decisions of 2026-11-02 and 2026-11-03, VAULT-MESSAGING 0.83.3 §10.19.6; the choices of vettid-ios #202, the same on both apps).

- **Which `rows.json` rows are sent.** The app submits the first row with the member's `record_tag` and its proof. Another row under the same tag is not skipped (see "A second ballot" below).
- **What stops a submission of a row.** The app does not submit a row if `rows.json` is larger than 512 bytes × `counts.eligible` + 4,096 (the download is capped the same way, and need not be JCS), is nested deeper than 4, or holds a row or ballot that cannot be made into a leaf: an own-row `choice_id` that is not a valid choice id (with `vote_rows`; without it nothing is submitted and the existing problem hint shows), a ballot that is not an object, a `record_tag` that is not 32 bytes of base64, or ballot members that are not base64 strings. It then sends `rows_unavailable` (below).
- **What is only reported, and does not stop a submission:** a `rows.json` that is not exactly `{v: 1, proposal_id, rows}` or names another proposal, and a `results.json` that names another `proposal_id`. The app also requires the site's `tally` and `counts` to equal the vault's (`vote.get`, when it holds them); a difference counts as "doesn't add up" and the row is still submitted.
- **The app's checks and the vault's.** "The signature verifies" in step 1 is the vault's check. The app checks only the form: a 64-byte signature, and the bundle an object.
- **The "don't add up" line** (`vote_results_dont_add_up`) is a plain note, with no error colour, shown under any `verified` check (and under `unconfirmed`). Numbers (the choice counts, the turnout, the quorum line and the unhandled line) are hidden whenever the flag is set, and shown only when the check is `verified` or `unconfirmed` and the app's own observer check passed. A refused or lost submission still sets the flag. An attempt that submits nothing clears the flag, but the last verdict still decides whether numbers show. Under `pending` with the vault's own reason (`clock`, `trust_root`, `service_list`), that reason's text stays.
- **Reuse of verdicts.** Only a verdict from a recheck, or from a submission the vault answered, is reused. Verdicts are kept in memory only, and a lock forgets them.
- **Recheck on open** (owner decision of 2026-11-02). When the screen of a `verified` or `unconfirmed` vote opens and there has been no verdict since the vault opened, the app fetches the published results and runs its observer check again. It never submits again and stores nothing on disk. If the site cannot be reached, the numbers stay hidden and `vote_results_not_rechecked` shows. Leaving the screen, a lock or the background cancels a recheck; it runs again on return.
- **"Abstain" matching.** Remove Default_Ignorable characters and U+2800 anywhere, then trim Unicode White_Space at both ends, then compare ignoring case. Look-alike letters (Cyrillic, fullwidth) are out of scope.
- **A second ballot under the member's code** (owner decision a, 2026-11-03, thread 01M6FT8PCK46FTKM42VFY348S5). When `rows.json` holds another row with the member's `record_tag` at a different index, the app adds that row and its inclusion proof to `rows_root` to `vote.results.submit` as `other_rows: [{row, proof}]` (at most 4). The vault verifies each proof. An extra row the app cannot make into a leaf is not sent: the member's row cannot be had (below). A second verifying row is a signed contradiction: the check is `failed` with reason `row_duplicate`, and the vote shows `vote_failed_title` and `vote_failed_body` with **Save the proof**.
- **The member's row cannot be had** (same decision): `rows.json` has a root that does not match the signed `rows_root`, cannot be parsed within the bounds, or has no leaf for the member. The app submits with `rows_unavailable: true` and the results, signature and bundle. The vault holds the check `pending` with reason `rows_unavailable`, and gives up with the same reason 7 days after the check was due; the record stays in the problem set. The app shows the text for a problem with the published results.
- **A `gave_up` check run again** (0.1.120; VAULT-MESSAGING 0.84.1 §10.19.6). The app runs it whenever it opens, at most once a day per record, as a pending one. It does not download `rows.json` again when `results.json` is the same as at the last attempt (compared by its hash); it fetches `rows.json` again only when `results.json` was absent, unreachable or changed, when `rows.json` could not be fetched on the last attempt, or when the last attempt failed on the vault's side (`trust_root`, `service_list`, `clock`). A re-check that skips the download submits again the row and proof kept from the last attempt, or sends nothing: the same submission gets the same answer from the vault.
- **Older vaults.** `other_rows` and `rows_unavailable` are sent only to a vault that lists the release capability `vote_rows` (VAULT-MESSAGING §11.10.9, 0.83.3); with an older vault the app sends neither and keeps 0.83.2's behaviour.
- **Not in this version:** a future `vote.get` field with the held `results_hash` would let the apps compare it with the published results.

**The app's work with the public site.** At unlock, whenever it opens, and then **every hour while it is open and unlocked** (the vault can be reached only then), the app fetches `services.json`, `services.json.sig` and the site's proposal index from votes.vettid.org with no session, no cookies and no identifier, and sends them in `vote.site.sync` (§10.19.8; 0.1.107: within the per-call limit (the encoded body at most 8,257,532 bytes, as one §5.5 claim-check blob to the app's own vault when over 245,760 bytes, inline otherwise; at most 8 lists and 1 when a list is over 1,048,576 bytes; `payload_too_large` leaves the held list); the app **splits a catch-up across calls**, in version order; it sends a list only when it differs from the vault's held one (`vote.list` gives `list_version` and `list_sha256`; otherwise a small `services_confirm: {version, sha256}`), and sends whatever the site serves up to the blob limit, the vault deciding. A request over 245,760 bytes is `{blob: {id, key, sha256, size}}` (the relay's `max_blob_bytes` less 41 bytes and the Padmé padding); the single blob slot is shared with attachment uploads, so the app serializes them or retries on the storage-full refusal); a pending results check is fetched the same way and sent in `vote.results.submit` after the app's own observer check (BALLOT-PROTOCOL §8.4). The app also fetches the vote's own documents (`p/<proposal_id>/…`) and the index when the member opens a vote screen, so that the vault can compare the proposal with the public copy before and after a cast (0.1.107: each entry is `{proposal_id, index?, document: found | absent | unreachable}`, with no time from the app; an HTTP `404` is `absent` and is fetched again at the next sync or screen open, because `unpublished` needs a second `404` at least 10 minutes after the first, after the close, judged by the vault's clock; the app never decides it, and fetches `p/<proposal_id>/proposal.json` for every held proposal the index does not list); **every request about one vote names its connection**: `vote.get`, `.cast`, `.check`, `.confirm`, `.release`, `.evidence` and `.results.submit` carry `connection_id` and `proposal_id` together, as `vote.list` gives them, and a vote is identified in the app by that pair (0.1.107); only a positive difference stops a cast, a site that cannot be reached or does not list the proposal yet only shows a warning (VAULT-MESSAGING §10.19.4). There is no background job: a locked vault cannot be handed anything, and the vault checks all of it again. The site sees the phone's address and the hour. If the site cannot be reached, the app says nothing unless a vote is waiting on it (`checking`, or a pending check), and then says so on that vote (below).

**Notifications** (the member's mode, D7; the text shows names only where names and text are shown). The vault makes the feed items (§10.19.7); a held vault makes them and wakes nobody. A held or locked phone shows them after the unlock or check, with the Notifications badge. The notification never contains the member's choice (the vault never has it in a feed item).

| Kind | Title | Second line |
|---|---|---|
| `vote.open` | A new vote | <service>: <proposal title> |
| `vote.closing` | A vote closes soon | <service>: <proposal title> |
| `vote.result` | Vote results are out | <service>: <proposal title> |
| `vote.problem` (`high`) | Check your vote | Something about your vote needs your attention. |

Tapping one opens that vote after the unlock, as the other notifications open theirs. The title is cut at 80 characters and cleaned like the vote's text. The channel is "Vault activity"; no new channel.

**History** (VAULT-MESSAGING §10.9; the app maps `ref` to the title from `vote.list` in memory, and says "a vote" without it):

| Kind | History title |
|---|---|
| `vote.cast` | You cast a vote: “<title>” |
| `vote.recorded` | <service> recorded your vote: “<title>” |
| `vote.refused` | <service> did not accept your vote: “<title>” (<reason>) |
| `vote.conflict` | <service> holds a different vote under your code: “<title>” |
| `vote.receipt_rejected` | A receipt for your vote could not be checked: “<title>” |
| `vote.extended` | The closing time of “<title>” was extended |
| `vote.extension_rejected` | A change of closing time was not accepted: “<title>” |
| `vote.proposal_rejected` | A vote from <service> could not be checked and was set aside |
| `vote.proposal_conflict`, `ref` ending `:mismatch` | The vote from <service> differs from the one published on the public site |
| `vote.proposal_conflict`, `ref` ending `:not_listed` | A vote from <service> is not on the public site yet |
| `vote.proposal_conflict`, `ref` ending `:unpublished` | A vote from <service> was never published on the public site |
| `vote.proposal_conflict`, no suffix | <service> sent two different versions of one vote |
| `vote.list_rejected` | The list of services was not accepted |
| `vote.check_ok` | The published results include your vote: “<title>” |
| `vote.check_unconfirmed` | Your vote could not be confirmed in the published results: “<title>” |
| `vote.check_failed` | The published results do not match your vote: “<title>” |
| `vote.check_gave_up` | The results of “<title>” could not be checked |
| `vote.released` | Vote record released: “<title>” |
| `drop.vote_malformed`, `drop.vote_limit`, `drop.vote_not_service` | A vote message was ignored |

The History category is "Connections" (with the service's name); no entry shows a choice.

**Texts (approved by the owner, 2026-10-30)** (all English; `%s` is the service's name unless noted):

| Key | Text | Note |
|---|---|---|
| `votes_title` | Votes | drawer, screen |
| `votes_section_open` / `votes_section_closed` | Open / Closed | |
| `vote_row_closes` / `vote_row_opens` / `vote_row_closed` | Closes %s / Opens %s / Closed %s | a date and time |
| `vote_chip_not_voted` | Not voted yet | |
| `vote_chip_recorded` | You voted | |
| `vote_chip_waiting` | Waiting for the service | |
| `vote_chip_checking` | Being checked | |
| `vote_chip_results` | Results are out | |
| `vote_chip_problem` | Needs your attention | |
| `vote_chip_missed` | You didn't vote | closed, no ballot |
| `vote_written_by` | Written by %s | under the proposal text |
| `vote_quorum_line` | Quorum, as the service states it: %s | |
| `vote_binding_yes` / `vote_binding_no` | The service says this vote is binding. / The service says this vote is not binding. | the service's claim |
| `vote_extended` | The closing time was extended to %s. | |
| `vote_choose` | Choose one | |
| `vote_cast_button` | Cast your vote | |
| `vote_disclosure` | %s will see how you vote and keep that record. The published results show only an anonymous code for you. | **fixed**; the app's words, never the proposal's (BALLOT-PROTOCOL §5) |
| `vote_final` | Your vote can't be changed after you cast it. | |
| `vote_confirm_title` | Vote “%s”? | the choice's label |
| `vote_confirm_yes` / `vote_confirm_back` | Cast vote / Back | |
| `vote_password_title` / `vote_password_body` | Confirm with your credential password / Your vote is signed with your credential. Enter your credential password. | the existing sheet |
| `vote_state_sending` | Sending your vote to %s… | |
| `vote_state_waiting` | Waiting for %s to confirm. Your vote is saved on your vault and is sent again until %s answers. | never "failed" |
| `vote_state_recorded` | %s recorded your vote. It can't be changed. | |
| `vote_state_in_results` | The published results include your vote. | only after the check |
| `vote_choice_abstain` | Abstain | **owner decision a, 2026-11-02, thread 01M6EXXXE5RBG51H5MD1G0AV30**; the app's own words for the reserved `abstain` choice, wherever a choice label appears |
| `vote_results_dont_add_up` | The rest of the published results don't add up. The service may have published them wrongly. | **owner decision a, 2026-11-02.** Under the `vote_state_in_results` line when the vault's check is `verified`, and under `vote_state_unconfirmed` (owner decision a, 2026-11-02, thread 01M6F2GFXDMDY1GC0QWEC1ZJNJ), but the app's observer check failed outside the four inputs (VAULT-MESSAGING §10.19.6 step 1); no number is shown (the choice counts, the turnout, the quorum line and the unhandled line), this line is shown once in their place; no error colour. `failed` shows only `vote_failed_title` and `vote_failed_body`; `pending` with reason `input` shows the existing problem text |
| `vote_results_not_rechecked` | VettID could not check the published results of this vote again just now, so their numbers are not shown. It will try again when you open this vote. | **approved by the owner 2026-11-03.** Under the state line of a `verified` or `unconfirmed` vote whose recheck on open could not reach the site; no number is shown |
| `vote_conflict_after_verified` | **Your vote is in the published results.** %s also once showed a different vote under your code. Save the proof and show it to the organisation. | **approved 2026-10-30.** `check` `verified` with `conflict_evidence: true`; under the `vote_state_in_results` line, with **Save the proof**, no error colour |
| `vote_state_unconfirmed` | Not confirmed. %s sent no receipt for your vote, and the published results don't settle whether it counted. | |
| `vote_state_didnt_vote` | You didn't vote in this one. | verified: no ballot under your code |
| `vote_check_with_service` | Check with the service | |
| `vote_check_pending` | VettID will check the published results against your vote. | |
| `vote_check_gave_up_site` | VettID could not reach the votes site for 7 days, so your vote has not been checked. | the app's last attempt failed to connect; with **Check again** |
| `vote_check_gave_up_unpublished` | The results of this vote were not published within 7 days, so your vote has not been checked. | the site answered but had no results; with **Check again** |
| `vote_check_again` | Check again | |
| `vote_failed_title` | The published results don't match your vote | |
| `vote_failed_body` | You can save the proof and show it to the organisation. | |
| `vote_conflict_body` | %s holds a different vote under your code than the one you cast. Save the proof and show it to the organisation. | |
| `vote_state_late_pending` | %s says the vote had closed. VettID is asking whether an earlier send arrived in time. | `closed`/`late` while not final; never "not counted" yet |
| `vote_refused_late` | The vote had closed when your vote arrived, so it was not counted. | only when final: a signed status answer holds no ballot |
| `vote_refused_not_active` | %s says you are no longer a member for this vote, so your vote was not counted. | |
| `vote_refused_not_eligible` | %s says you were not on the list for this vote. You can save the proof and show it to the organisation. | also a signed `not_eligible` from `vote.status` |
| `vote_refused_bad_ballot` | %s did not accept your vote. You can save the proof and show it to the organisation. | |
| `vote_refused_ended` | Your connection to %s ended before your vote was recorded. | |
| `vote_not_signed_in` | Before you can vote, sign in to %s once with VettID. This lets %s check that your vote is yours. | `not_signed_in`; also the reason on a `waiting` ballot |
| `vote_closing_soon` | This vote closes in less than 2 minutes. It is too late to cast your vote from this phone. | `closing` |
| `vote_not_open` | This vote opens %s. | `not_open` |
| `vote_closed_banner` | This vote has closed. | |
| `vote_checking_list` | VettID is checking this vote. It needs the list of services from votes.vettid.org. Check that this phone is online. | `checking`; no voting |
| `vote_checking_site` | VettID is checking this vote. It is waiting for the vote's documents from votes.vettid.org. | |
| `vote_no_connection` | You are no longer connected to %s, so you can't vote. | `connection_unavailable` |
| `vote_results_title` | Results | |
| `vote_results_turnout` | %1$d of %2$d eligible members voted. | |
| `vote_results_row` | %1$s: %2$d | label, count |
| `vote_results_unhandled` | %1$d messages sent to %2$s during the vote were not handled; any vote among them was not counted. | only if above 0 |
| `vote_quorum_met` / `vote_quorum_not_met` | Enough votes were cast: %1$d, and the service asked for at least %2$d. / Not enough votes were cast: %1$d, and the service asked for at least %2$d. | computed from the published numbers; abstentions count |
| `vote_save_proof` | Save the proof | |
| `vote_save_proof_warning` | The file shows how you voted. Keep it private, and share it only with the organisation. | a confirmation before saving |
| `vote_rejected_title` | VettID set this vote aside | `rejected`; the reason follows (signature, anchor, record) and **Save the proof** |
| `vote_checking_trust` | VettID can't finish checking this vote yet: its list of trusted logs may be out of date. Update VettID if this lasts. | `checking`, `trust_root` |
| `vote_checking_clock` | VettID can't finish checking this vote yet because of a time check on VettID's side. It will try again. | `checking`, `clock`; **approved by the owner 2026-10-30 (0.1.105)**; no voting |
| `vote_checking_restore` | VettID is asking %s what it recorded for you before you can vote. | `checking`, `restore` |
| `vote_not_published` | This vote is not on the public site yet. You can still vote: VettID will compare it with the public copy when it appears. | warning only, `site` `not_listed` |
| `vote_site_unreachable` | VettID could not reach the votes site to compare this vote with the public copy. You can still vote: VettID will compare it later. | warning only, `site` `unreachable`; shown above **Cast your vote** |
| `vote_dropped` | %1$s has more votes under way than your vault can keep, so %2$d were not kept. | `dropped` in `vote.list`; also a feed item |
| `vote_problems` | %1$s has %2$d unresolved vote problems. Save the proof of each and release them to receive new votes from %1$s. | `problems` in `vote.list`; **Release** on each evidence screen after **Save the proof** (`vote.release`) |
| `vote_site_mismatch` | The vote you received differs from the one published on the public site, so you can't vote in it. You can save the proof. | `site_mismatch`, **before a cast** only; also a feed item |
| `vote_site_mismatch_after` | The vote you voted on differs from the one published on the public site, so your vote may not count. Save the proof and show it to the organisation. | a `mismatch` found after a cast |
| `vote_unpublished` | This vote was never published on the public site. Your vote may not count. Save the proof. | `site` `unpublished` (0.1.107: only after a second `404`, 10 minutes or more after the first and after the close); also a feed item |
| `vote_not_listed_late` | This vote is still not on the public site, which is unusual. You can vote, but keep the proof. | `not_listed` after 10 minutes, also after the close until a second `404` (0.1.107); also a feed item |
| `vote_restore_title` | Is this your vote? | |
| `vote_restore_body` | %1$s says it recorded this vote for you: “%2$s” on “%3$s”. | |
| `vote_restore_yes` / `vote_restore_no` | Yes, it's mine / No, it isn't mine | |
| `vote_reconnect_title` | Connect again to vote | |
| `vote_reconnect_body` | %s is registered with VettID as a service. This connection was made before it said it was a service, so it can't take part in votes. Remove it and connect again from a new invitation from %s. | |
| `vote_reconnect_open` | Open the connection | |
| `vote_connection_row` | Votes from %s | connection detail |
| `vote_remove_warning` | You have a vote with %s that isn't finished. If you remove this connection you can't vote in it. | |
| `service_detail_can_ask_body_votes` | It can ask you to confirm a sign-in, approve an action or vote. It can't message or call you, and it can't ask for your data. | replaces `service_detail_can_ask_body` where the vault has the feature |
| `notif_vote_open` / `notif_vote_closing` / `notif_vote_result` / `notif_vote_problem` | A new vote / A vote closes soon / Vote results are out / Check your vote | titles |
| `notif_vote_problem_text` | Something about your vote needs your attention. | |

**Accessibility.**

- The choices are one radio group, each option's accessible name its label and, for the selected one, "selected"; the group is named "Choose one". Focus order: the text, the quorum, the choices, **Cast your vote**. The proposal text is a single scrolling region; a TalkBack user can read it by paragraph, and reading it is not required to vote.
- The fixed disclosure is its own text element in the confirm sheet and is **read first** when the sheet opens (the sheet takes accessibility focus on it); it is not placed in a collapsed or secondary area. The sheet's default focus is never on **Cast vote**.
- Times are written ("Closes Friday 6 November at 5:00 PM"), not only shown as countdowns; a time left is announced on request, not every second. A state is never shown by colour or icon alone: every chip has its words, and a chip is read with the row ("Adopt the budget, from the service Example, you voted").
- All text scales to 200% without clipping or horizontal scrolling; targets are at least 48 dp; the confirm sheet and the list work with a hardware keyboard and with switch access.
- A failure or refusal is announced as a live region when it arrives while the screen is open.

**Screen privacy** (decision A, owner 2026-10-31: yes): the vote screen, the confirm sheet and a vote's evidence screen are kept out of screenshots, screen recordings and the recent-apps preview (`FLAG_SECURE`, as §4 "Recovery: type the code" already does), because a vote's choice is shown on them. A sheet or dialog opened from these screens inherits the flag.

**Not built, on purpose.** No "secret ballot" language; no change of vote; no share or copy of a choice; no verification badge for a service; no reminder of the app's own (the vault's `vote.closing` is the one); no widget; no desktop view (VAULT-MESSAGING §15 item 48, decision 4).

**Tests.** The list shows only with a vault that answers `vote.list` and a vote or a `reconnect` entry, and never an empty screen; the badge counts open, not yet voted votes only; the vote screen shows the text as plain text (a text with markup, a link, control characters and a bidirectional override renders as clean text); the choices in order, `abstain` always as "Abstain", whatever its label; **Cast** disabled with the reason written for each `cannot_cast` code; the confirm sheet shows the fixed sentence with the service's name, and a proposal whose text contains the sentence or a different one changes nothing; the unlock prompt appears only without an open window and the request is sent once; each ballot state, refusal and check outcome shows its text (a table test over `ballot.state`, `code` and `check.state`); a `waiting` ballot never shows "failed"; "counted"/"include" appears only for a verified check; the choice appears in no list, notification, feed item, History entry or log (a scan of the app's logs after a cast); `Save the proof` writes the vault's evidence unchanged; restore confirm; the reconnect card from a `reconnect` entry and no change to the connection; removing a service with an unfinished vote asks; the hourly sync only while unlocked and no request without a session; offline: nothing shown unless a vote is `checking` or a check is pending; TalkBack reading order and focus on the disclosure; font scale 200%; a held vault shows the owner check, not the Votes list; the texts of the table above in the screen catalog. **0.1.116:** `verified` with a failed observer check shows `vote_state_in_results` and `vote_results_dont_add_up` (`unconfirmed`: `vote_state_unconfirmed` and the same line), and no Results section, no error colour (owner decision a, 2026-11-02, thread 01M6F2GFXDMDY1GC0QWEC1ZJNJ); a failure outside the four inputs still sends `vote.results.submit`; a failing input sends nothing. A real choice labelled "abstain" or " ABSTAIN " (not the reserved `abstain`) is shown by its choice id, and `abstain` is shown as "Abstain" in the list, the confirm sheet, the member's own choice and the Results rows. **0.1.108:** a `verified` check with `conflict_evidence` shows `vote_state_in_results` and `vote_conflict_after_verified` with **Save the proof** and no error colour, and without the flag only the first; a `pending` check with reason `input` never shows `vote_failed_title`; `vote.list` is sent with `ack_dropped` after `vote_dropped` was shown and the entry does not come back; the saved proof holds `choice_id` and is written only on the member's action, and no log line has it. **0.1.107:** every vote request carries `connection_id` with `proposal_id` (two votes from two services with the same `proposal_id` open their own screens and a cast goes to the right connection); a sync of a 4,194,304-byte list is one blob call (over 245,760 bytes, deleted after the fetch; inline at or under), a request over 8,257,532 bytes is never sent, a catch-up of several lists is split in version order (a list over 1,048,576 bytes alone in its call, no call with more than 8 lists), a list is sent only when it differs from the held one (else `services_confirm`), an oversized one is sent as served and the vault ignores it, a blob request has the form `{blob: {id, key, sha256, size}}`; a `404` for a vote's document is sent as `absent` (a 5xx or timeout as `unreachable`, an odd body as `found`) with no time, and again at the next sync and when the screen opens, and the app shows `vote_unpublished` only for `site` `unpublished`.

### Devices & agents (0.1.53)

*Approved by the owner (2026-10-20), with the recommendations of
"Decisions" as written (AGENT-PLAN §7.2 AA1–AA5, §7.4).
Built: AA1 (vettid-android #196) and AA2 (#199); AA3, AA4 and AA5 are
not built. #196 leaves out the Pair an agent button (it came with AA2),
the "What it may use" and "Other permissions" cards, the Paused banner
with **Resume**, the Approvals for access requests and agent requests,
and the move of `leash.agent.suspended` and `leash.referrals_limited` to
the Security-alarms channel. In #199, **Choose what it may use** opens
the new agent's device page (the list when its id is unknown) until the
share-rule editor (AA4) exists, and the Approvals entry for a pending
pairing with its "can't be checked" text (AA5) is not built.
Read against VAULT-MESSAGING 0.50.0 §6.7, §6.8, §10.1, §10.3, §10.9,
§10.11 and §10.12, AGENT-PLAN 0.1.7 and vettid-android master
`bfefaab4`. The agent connector's staging phase (AGENT-PLAN A6) waits
for AA1–AA5 on staging. The ways to use a secret (AA7, AA8) and the
History and feed details (AA6) are separate sections, later ((0.1.137)
AA7 and AA8 are now specified, before AA9, below); where an
AA1–AA5 screen meets them, this section says what it does until then.
Every question the specification left open is in "Decisions" at the
end, each decided by the owner on 2026-10-20 as recommended; the text
marks where one applies, "(decision n)".*

**What it is.** A paired agent (an AI agent's LEASH connector, a
program on the member's computer) acts on the vault only while the
member allows access, and only within the permissions the member gives
it. This section adds the app's side: the list of the member's devices,
pairing an agent, its permissions, the items it may use, and approving
what it asks.

**Secure by default.** Every rule below follows from these:

- An agent can use no item unless the member has made a share rule for
  it (§10.11 "Agent share rules"), and never a critical item (§10.12).
  The app never offers to share a critical item with an agent.
- **Using is not seeing.** On a vault that implements VAULT-MESSAGING
  0.42.0's ways to use a secret, a rule lets the agent *use* an item
  (`item.use`: the vault works with the value and returns only a
  result); a *reveal* (`item.get`) is refused (`way_not_allowed`) until
  the member allows it for that item (AA7), and then every reveal is
  asked in Approvals (§10.11 "Ways to use a secret"). The texts below
  say "use", and mention seeing a value only where a reveal applies. A
  vault without 0.42.0 behaves otherwise (decision 17).
- Every permission the member gives an agent is signed with the
  credential key, so it needs the credential's unlock window (§10.11
  "The member present"; §3.5.3). The app asks for the credential
  password before each one (decision 4).
- Approving means the member saw what is approved: an ask whose details
  the app does not hold (decision 10) or cannot show in full (an
  `item.run` or `item.proxy` before AA8) is offered only **Deny**.
- New permissions ask by default: "Ask me each time" (`ask`) is
  preselected wherever the specification has a mode.

**Staging time scale.** None of this section's waits is scaled: the
10-minute pairing code and its 10-minute wait, the 5-minute approvals
and the 10-minute session requests are under an hour, and access
lengths, permission ends and rule ends are durations the member
chooses (STAGING-TIME-SCALE §2.2, N11 and the note under it). The app
shows the vault's own times (`exp`, `expires_at`).

#### The drawer and the list (AA1)

**Drawer.** "Devices & agents" leaves the drawer's "later" list and is
a destination after Vault: Messages · Connections · Approvals · Vault ·
Devices & agents · History · Settings · Help (decision
13). Glyph `Devices` (Material Icons Outlined). No badge: what a device
asks for waits in Approvals, which keeps its badge. Feed items about
devices open this screen instead of "Settings → Vault (devices)" (§4
Notifications, 4).

**The list** (`device.list`, read when the screen opens, on return to
it, and after a `sync.event` of kind `device.paired`, `device.unlinked`,
`device.session` or `leash.agent.suspended`, at most one read in flight
and one queued; `leash.grant.list` is read with it for the paused
agents). Held
in memory only and cleared at lock, like the feed (§4 Notifications,
10).

- **This phone** first: the app's own entry, "This phone", with no
  actions (the app leaves only by a transfer or a recovery, §6.7).
- Then **agents**, then **desktops**, each newest `created_at` first.
  A row: the initial tile (agents orange, desktops purple, the
  History category colours), the name, the role ("Agent" / "Desktop")
  and the second line: "Access until 15:40" (`session_expires_at`, in
  local time; with the date when not today) or "No access", then
  "Last active 10 min ago" (`last_active_at`) or "Not active yet".
  A suspended agent (in `leash.grant.list`'s `suspended`, read with the
  list) shows a "Paused" chip in the error colour.
- `kind` is read as the role. §10.3 does not list its values; the
  reference vault writes `app`, `desktop` and `agent`, and an unknown
  value is listed under desktops with the value as its role (decision
  14, item d).
- The floating action button: **Pair an agent** (below). No "Pair a
  desktop" (decision 9). (0.1.120; owner decision a, 2026-11-05,
  thread 01M6MMP5H717WVF4X9XYBJ6N9Z, which reverses decision 9's "no
  Pair a desktop") **from the app version with vettid-android #291**
  (in review), **Pair a desktop** is offered beside Pair an agent:
  the same pairing flow with `device.pair.create{role: "desktop"}`,
  approved with no grants; a desktop gets no grants or agent rules.
  Its texts are new and await the owner's approval in that PR.
- **Empty** (this phone only): "No agents yet" / "Pair an agent to let
  an AI assistant on your computer use items you choose. It acts only
  while you allow it."

**A device's page** (tap a row; agents and desktops).

- Title: the name. Under it "Name given by the agent" ("…by the
  desktop"): `name` is the device's self-asserted `profile.name`
  (§10.3); there is no rename (decision 11).
- Rows: Role; Paired on (`created_at`); Last active; **Key
  fingerprint** (`ik`, 8 groups of 4 hex digits, as on a connection's
  page).
- **Access** card:
  - with a session: "Access until 15:40" and **End access**;
  - without: "No access. When the agent needs access, it asks you in
    Approvals."
  - Agents only, below it: "Agents act only while you allow access,
    and only within the permissions you give them."
- Agents only: **What it may use** (the agent's share rules, AA4) and
  **Other permissions** (its other grants, AA3), each a list with its
  own add action (0.1.120: Other permissions shows only when there are
  such grants, and has no add action until the owner confirms the
  connector's A4, decision 3; AA3).
- The action bar: **History** (opens History with the search field set
  to the device's name, since `audit.list` has no device filter and the
  vault's search matches device names, §10.9; decision 14, item e) and
  **Remove** (confirmed, below).

**End access** (`device.session.end{device_id}`). A confirmation
(decision 12): "End access for <name>?" / "It stops at
once, and any of its requests still waiting for you are declined. It
can ask for access again; you decide then." Buttons **End access** and
**Cancel**. On `{}`: the card shows "No access"; the snackbar "Access
ended". The vault tells the device (`device.session.ended{reason:
"ended"}`), declines its held requests and drops its pending session
request (§6.8), so the app removes that device's entries from
Approvals at once.

**Remove** (`device.unlink{device_id}`). Confirmation, destructive
style:

- An agent: "Remove <name>?" / "It loses access to your vault at once
  and cannot connect again. Its permissions and its share rules are
  deleted. Services it showed a permission to may accept it for up to
  <the longest status lifetime of its permissions, plus 1 minute>. To
  use this agent again, pair it again." Buttons **Remove** and
  **Cancel**.
- A desktop: "Remove <name>?" / "It loses access to your vault at once
  and cannot connect again. To use it again, pair it again."
- On `{}`: back to the list, the snackbar "<name> was removed".
  `forbidden` (the app itself; not offered) and any other error:
  "<name> could not be removed. Try again."

The "plus 1 minute" bound is §10.11's revocation latency bound
(`status_ttl` + 60 s); with no permission left it is not mentioned.

#### Pair an agent (AA2)

**1. The code** (`device.pair.create{role: "agent"}` → `{pairing_id,
link, exp}`). A full screen, title "Pair an agent":

(0.1.143; VAULT-MESSAGING 0.94.0 §6.7.2; card GC #17710) **The short
code first.** The app sends `device.pair.create{role: "agent", form:
"code"}` → `{pairing_id, code, exp, r}`, and the screen shows:

- Body (**NEW**): "Type this code into the agent on your computer. It
  works once and expires in 10 minutes." For Pair a desktop (**NEW**):
  "Type this code into VettID on your computer. It works once and
  expires in 10 minutes."
- The code as `XXXX-XXXX` in a large monospace box, selectable;
  TalkBack reads it symbol by symbol. No QR: the computer has no
  camera as a rule, and the QR stays on the link screen.
- When `r` is not the app's built-in relay for its environment, under
  the code (**NEW**): "Relay: <r without https://>", that is the host,
  with `:port` when `r` has one (VAULT-MESSAGING §6.7.2 "The relay's
  base URL"): exactly what the member types into the device.
- Copy and Share as below (decision 1), with the code only; the
  countdown, **New code**, **Cancel**, `FLAG_SECURE` and the errors as
  below. A new code (**New code**, or opening the screen again)
  cancels the old one at the vault.
- **Show a link instead** (**NEW**, a text button): sends
  `device.pair.reject{pairing_id}` for the code, then
  `device.pair.create{role}` without `form`, and shows the link screen
  below. The link is the fallback, not a weaker path: its key is 256
  random bits.
- A vault that answers with `link` instead of `code` (before 0.94.0)
  or with `claim_unavailable` (its relay takes no codes, or its salts
  failed the vault's checks) gets the link screen at once, with no
  message. `busy` and `limit` are "A pairing
  code could not be made. Try again." as any other error.
- (0.1.147; the lead's ruling, Ground Control #20823 item 2) **The form
  shown is kept.** A member who chose **Show a link instead** usually
  did so because the device can't take a code. **New code** makes a new
  code on the code screen and a new link on the link screen (a
  `device.pair.create` with `form: "code"`, or without `form` as Show a
  link instead sends it, which the vault takes as `form: "link"`,
  VAULT-MESSAGING §6.7.2), and
  **Try again** retries the form that failed. The form becomes the link
  only once the link pairing has been asked for, not at the tap (#20833
  item 1). It goes back to a code only when the member leaves Pair an
  agent or Pair a desktop and opens it again. A vault that answers with
  a `link` still gets the link screen at once, as above. Test: a New
  code from the link screen asks for a link (no `form`, the vault's
  `form: "link"`), and one from the code screen sends `form: "code"`.
- (0.1.144) **Asking again** (VAULT-MESSAGING 0.94.1 §6.7.2 "Making a
  code pairing" step 6; no new text). A `form: "code"` create is
  retransmitted only after 15 s without an answer. An answer without
  `code` (the vault's cached copy) gets one new create with a new
  request id at once, unless the app already holds an answer with
  `code` for that request; a code-less duplicate after a coded answer
  is ignored. If the new answer has no `code` either, the app sends
  `device.pair.reject{pairing_id}` for each code-less pairing, as Show
  a link instead does, and shows the link screen. A `limit` from that
  re-ask also shows the link screen, not the error.
- The phone derives nothing: the vault makes the code and seals the
  bundle. Steps 2 to 4 below, the SAS comparison included, are
  unchanged. The SAS still matters: the code only proves that someone
  saw this screen (VAULT-MESSAGING §6.7.2 "The SAS stays").

**The link screen** (the fallback, and every vault before 0.94.0):

- Body: "Copy this code to the computer where the agent runs. It works
  once and expires in 10 minutes." (AGENT-PLAN §11.)
- The QR of the bare payload (pairing links stay bare, §6.4) and the
  code itself in a monospace box, wrapped, selectable.
- **Copy** and **Share** (decision 1). Copy puts the code
  on the clipboard marked sensitive (`ClipDescription.EXTRA_IS_SENSITIVE`,
  so Android's clipboard preview hides it). Since Android 10 an app can
  read the clipboard only while it is in the foreground, so the app
  clears the clipboard, if the clip is still its own, when the code
  expires or the pairing ends while it is in the foreground, and
  otherwise when it next comes to the foreground; it cannot clear it
  while in the background (decision 1). Share opens the share sheet with the code only, under
  the line "Send it only to yourself."
- "Expires in 9:41", counting down to `exp`; at zero: "This code
  expired." with **New code** (a new `device.pair.create`).
- **Cancel**: `device.pair.reject{pairing_id}` (before a scan the vault
  sends nothing, §6.7) and back.
- The screen is excluded from screenshots and the recent-apps preview
  (`FLAG_SECURE`): the code is a bearer secret for 10 minutes (decision
  1).
- Errors: `owner_check_required` → the owner-check screen; any other:
  "A pairing code could not be made. Try again."

**2. Compare** (on `device.pair.pending{pairing_id, pending_id, role,
name, sas}` for this `pairing_id`). The code screen is replaced by:

- Title "Compare the code".
- Body: "Does the agent show **123 456**? Approve only if the codes
  match." (The SAS as six digits in two groups of three, as the
  connector prints it, AGENT-PLAN §11; TalkBack reads it digit by
  digit.)
- "It calls itself <name>." Under it, smaller: "The code proves this
  phone talks to the agent you just gave the code to. The name is
  only what the agent says about itself."
- Buttons: **The codes match** (primary) and **They don't match**
  (`device.pair.reject{pairing_id}`). After a reject: "Pairing
  rejected" / "The agent is told it was rejected. If you did not
  expect a code, someone else may have the pairing code; it no longer
  works." with **Done**.
- `role` other than `agent` (a desktop that used an agent code): not
  possible by §6.4 (the bundle's kind must match `t`); if it happens
  the screen shows only **Reject**.
- A `device.pair.pending` that arrives while the member is elsewhere
  is an Approvals entry and a feed item ("<name> asks to pair") that
  opens this screen. If the app no longer holds the SAS (the process
  ended since), it can neither compare nor reject: `device.pair.reject`
  needs the `pairing_id`, and the feed item's `ref` is the `pending_id`
  (vettid-vault records it so; §10.9 names no `ref` for the kind). The
  entry then has no buttons: title "A device asks to pair" (the feed
  item carries no name), body "This pairing can't be checked on this
  phone any more. Let it expire: it ends by itself within 10 minutes
  and nothing is paired. If you want to pair, start again." (decision
  10; decision 14, item a). Once the feed item's `at` is more than 10
  minutes old the entry is hidden: the vault has dropped the pairing
  by then (§6.7).

**3. Allow access** (after **The codes match**). A sheet:

- Title "Allow access now?"; body "Agents act only while you allow
  access, and only within the permissions you give them."
- Choices (`session_seconds`): **No access yet**, 15 minutes,
  **1 hour** (preselected), 4 hours, 8 hours, 24 hours (decision 5).
- **Pair** sends `device.pair.approve{pairing_id, session_seconds?}`,
  with no `grants` (decision 2): an agent's reading
  permissions are share rules, which `device.pair.approve{grants}`
  refuses (§10.11), and owner-type permissions wait for decision 3.
  Since it carries no grants, it needs no unlock window.
- Answers: `{}` → step 4. `owner_check_required` → the owner-check
  screen, then the sheet again. Any error once the pairing may have
  ended (its 10 minutes after the agent's `hs.init`; the app does not
  know that time, and §10.3 names no code for it, decision 14, item c):
  "This pairing has ended. Start again from Devices & agents." With
  `credential_locked` (only possible with grants): the unlock window
  prompt (below), then the same request once more.

**4. Paired.** "<name> is paired" / "It can't use any of your items
yet. Choose the items it may use: you decide per tag, and it never
gets critical items." Buttons **Choose what it may use** (the
share-rule editor, AA4) and **Later**. The new agent's `device_id` is
not in the approval's answer (`{}`, §10.3). The app takes it from the
`device.paired` feed item that the pairing records (its `device_id` is
the new device's; vettid-vault records it so, §10.9 names the kind
only), arriving as `feed.event` after the approval. If that has not
arrived within 10 seconds, it reads `device.list` and takes the agent
entry that was not in its previous list, of kind `agent` and with the
`name` the comparison showed. If none or more than one fits, **Choose
what it may use** opens the list instead (decision 14, item b).

#### An agent's permissions (AA3)

**The list** (`leash.grant.list{agent_id}` → `{grants, suspended}`;
again after a `sync.event` `leash.grant.changed`, `leash.grant.revoked`
or `leash.agent.suspended` whose `agent_id` is this agent, and after
any `share.rule.changed` or `share.rule.deleted`, which carry only
`rule_id` (and `version`): the app re-reads when the `rule_id` is one
of this agent's rules or one it does not know, since a new rule's id
is not yet known). Grants of scope `items.read` are the agent's share
rules (`grant_id` = `rule_id`) and are listed under **What it may
use** (AA4); the others under **Other permissions**. (0.1.120, as
built in vettid-android #267) The **Other permissions** heading is
shown only when the agent has such grants (or their read failed), and
has no add action until the owner confirms the connector's A4
(decision 3, below). A row:

- the scope's label (below) and, under it, "Asks you each time" or
  "Allowed automatically, up to 60 an hour and 1,000 a day without
  asking"; ", until 3 Nov 2026" (`expires_at`); ", only with Sam Lee,
  Ana Ruiz" (`connections`, as names; "Removed connection" for an id
  no longer listed);
- tap: the editor; trailing ⋯: **Remove**.

**Paused agent.** When the agent is in `suspended`: a banner at the top
of its page, error colour: "Paused by your vault" / "<name> made too
many refused requests in an hour, so your vault paused all of its
permissions. Resume it only if you know why this happened." Action
**Resume** (`leash.agent.resume{agent_id}`, no unlock window: resuming
signs nothing). `{}`: "Resumed"; `not_found`: "It is no longer paused"
and the list is read again.

**Other permissions: no add action until the connector supports
them** (decision 3). The delegable owner types (§10.11: the
connections, messages, profile and shared-action scopes) are what the
connector offers only in its v1.1 (AGENT-PLAN A4, AG5). Until the owner
confirms that, the "Other permissions" add action is not shown, and
the heading only when there are such grants (0.1.120, above; it said
the heading was hidden too); grants another device issued are listed
and can be removed. Once the add action is shown, the editor is:

- **Scope**: one of the nine delegable types, with labels: "See your
  list of connections" (`connection.list`), "See a connection's
  details" (`connection.get`), "Send messages for you"
  (`message.send`; under it "Text only: it can never send photos or
  files"), "See your conversations" (`message.list`), "Read your
  messages" (`message.get`; "It never sees photos or files"), "Mark
  messages as read" (`message.read`), "See your shared profile"
  (`profile.get`), "See shared actions" (`action.list`), "Use shared
  actions" (`action.invoke`). A scope cannot change on a replacement:
  it is part of the signed delegation, so the editor shows it fixed.
- **Approval**: **Ask me each time** (preselected; `ask`) or **Allow
  automatically** (`auto`).
- **Without asking** (only with Allow automatically): "Up to [60] an
  hour and [1,000] a day. Past that, it asks you." (`per_hour` 1–3,600,
  `per_day` 1–86,400; not offered with Ask me each time, where the
  vault refuses them, §10.11.)
- **Connections** (only for `connection.get`, `message.send`, `.list`,
  `.get`, `.read`, `action.invoke`): "All connections" or "Only these
  connections" (pick 1–64; `connections`). Default: decision 3.
- **Ends**: Never, 1 day, 1 week, **1 month** (preselected,
  decision 7), 3 months, 1 year, or "Custom…" (a date and
  time, future, at most 365 days ahead; `expires_at`).
- **More options → Status lifetime** (`status_ttl`): 1 minute, 5
  minutes, **15 minutes** (default), 1 hour, under "If you remove this
  permission, services the agent showed it to may still accept it for
  up to this long, plus 1 minute. Shorter is safer; the agent then
  checks with your vault more often." (decision 8).
- **Save permission** in the top bar: the unlock window prompt, then
  `leash.grant.issue{agent_id, scope, approval, connections?, per_hour?,
  per_day?, expires_at?, status_ttl?}` (new) or with `grant_id` and
  `version` (replacement).

**Answers to `leash.grant.issue`**: `<grant>` → "Permission saved"
and back. `credential_locked` → the unlock window prompt, then the same
request once; a second `credential_locked`: "Your credential locked
again before the permission was saved. Try again." `conflict` →
"Another device changed this permission. Here is the current one."
and the editor reloads it. `limit` (`agent_grants`) → "An agent can
have at most 32 permissions, its share rules included. Remove one
first." `not_found` → "This agent is no longer paired." `bad_request` →
"This permission could not be saved: <the field> is not valid." (the
app validates first, so this means a mismatch with the vault).
`owner_check_required` → the owner-check screen. During a credential
alarm the grant itself is answered `credential_locked` (the window
cannot open, §3.5.9), and the prompt's `credential.unlock` is refused
with `credential_frozen` / `rotation_required`: "Permissions can't be
changed while a credential alarm is open", with a link to the alarm.

**Remove a permission** (`leash.grant.revoke{grant_id}`; no unlock
window). Confirmation: "Remove this permission?" / "<name> can no
longer <scope label, lower case> from now on. Services it showed this
permission to may accept it for up to <status_ttl + 1 min>." Buttons
**Remove** and **Cancel**. On `{}`: "Permission removed".
`not_found`: "It was already removed." Requests it had referred and that
still wait in Approvals fail on approval (§6.8); the app leaves them
listed and shows the vault's `result` if the member approves.

#### What an agent may use: share rules (AA4)

An agent uses items only through share rules whose subject is the
agent (`share.rule.set{subject: {agent_id}}`, §10.11, §10.12). The
editor is the connection rule editor (0.1.20, 0.1.22) with these
differences:

- **Opened from** the agent's page (**What it may use** → **Add a
  rule**, or a rule's row) and from "Choose what it may use" after
  pairing. Title "Share with <name>"; **Save rule** in the top bar.
- **Tags**: as for connections (one or more, "any" or "all"; none
  reserved). Under them: "Critical items are never shared with agents,
  whatever their tags."
- **Mode** (`mode`, which decides *inclusion*): **Ask me about each
  item** (preselected; `ask`) — "When an item gets one of these tags,
  you're asked before the agent can use it." — or **Include tagged
  items automatically** (`auto`) — "Items with these tags can be used
  without asking you first. Using an item gives the agent a result
  worked out from it, not the item itself." The connection editor's
  "Share automatically" is worded so for agents because an agent's rule
  is a permission to use on demand. The `auto` choice is offered only
  as decision 17 says.
- **Uses without asking** (`per_hour`, `per_day`; always present for an
  agent rule): "Up to [60] uses an hour and [1,000] a day. Past that,
  each use asks you." (1–3,600, 1–86,400; defaults 60 and 1,000.)
- **Uses of each item** (`uses`, optional, 1–10,000): "Stop after
  [n] uses of each item."
- **What "use" can reveal** (under the mode, always): "A use returns a
  code computed from the value and data the agent chooses. For a short
  or guessable value, such as a PIN or a common password, the agent
  could find the value from one such code. Share only items whose
  values are long and random, such as API keys." (decision 14, item g.)
- **Ends** (`expires_at`): as for permissions, with **1 month**
  preselected (decision 7); "Custom…" up to 3,650 days ahead.
- **Include items that already have these tags** (`include_existing`,
  on by default), with the dry-run preview (`share.rule.set{dry_run:
  true}`, sent without the unlock prompt: it signs nothing, and
  vettid-vault answers it before any signing, though §10.12 does not
  say whether it needs the window, decision 14, item i) as for
  connections: "<n> items: <k> will be asked about,
  <m> included now", the `ask_rule_id` explanation ("Asks you first
  because your *medical* rule for <name> covers it").
- **More options → Status lifetime** (`status_ttl`), as for
  permissions.
- **Saving** signs a delegation, so: the unlock window prompt, then
  `share.rule.set` (§10.12 table: "an agent subject: app within the
  unlock window"). Answers: `<share_rule>` → "Rule saved";
  `credential_locked`, `conflict`, `owner_check_required` and a
  credential alarm as for permissions; `limit` with
  `agent_grants` → the 32-permission text above; `share_rules_subject`
  → "An agent can have at most 64 rules." (never reached before 32);
  `share_rules` → "Your vault holds at most 512 share rules."; `not_found`
  → "This agent is no longer paired."
- **Deleting a rule** (`share.rule.delete{rule_id}`; no unlock window):
  "Stop sharing your *medical* rule's items with <name>?" / "It can no
  longer use them from now on. Services it showed this rule to may
  accept it for up to <status_ttl + 1 min>." Buttons **Stop sharing**
  and **Cancel**.
- **The rule's row** on the agent's page: its name by its tags
  (§10.12 "Naming a rule"), "Asks you about each item" or "Includes
  tagged items automatically", "Up to 60 uses an hour", the end, and
  "<n> items" (`included`), "<k> waiting for you" (`pending`).
- **Pending items** (`share.pending` with an agent subject, and
  `share.pending.list{agent_id}`) are Approvals entries as for
  connections, worded "Let <name> use <item>?" with **Allow** and
  **Don't allow** (`share.decide`, which needs no unlock window); the
  decline warning for an item already shared: "<name> can use it now
  through your *id* rule. Not allowing it stops that too."
- **How the agent may use each item** (the ways of AG13,
  `leash.item.set`) is AA7 ((0.1.137) "How an agent may use an item",
  below; from the app version with card #16366, and only with a vault
  that lists `item_ways`, each included item has its own page there,
  and the warning at the end of this point goes). Until then, a rule's items have
  `["use"]` only (VAULT-MESSAGING 0.42.0's migration), so, on a vault
  that implements 0.42.0 (AGENT-PLAN AV9), an agent may use an included
  item without seeing it and every reveal is refused
  (`way_not_allowed`). On a vault without it (today's staging vault:
  AV9 is not started), an `item.get` of an included item within the
  rule's limits is answered without asking, and the value reaches the
  agent's app (§10.11 before 0.42.0). The app cannot tell the two
  apart: §11.10.9 has no capability for the ways (decision 17,
  decision 14 item h). Until it can, every agent rule's editor and row
  show: "On this vault, the agent may receive the values of the items
  it uses, and its app may keep them in its history."

#### Approvals for devices and agents (AA5)

Replaces "This version of the app does not pair desktops or agents,
so it can only decline." Each entry names the device and its role.

**Access requests** (`device.session.pending{request_id, device_id,
role, name, seconds, exp}`):

- Entry: "<name> asks for access" / "Agent · for 1 hour" (`seconds`)
  and "Waiting for 8 more minutes" (to `exp`).
- Detail: "Allow <name> to act for you for:" with the choices 15
  minutes, 1 hour, 4 hours, 8 hours, 24 hours and the requested length
  preselected (added to the list if it is not one of them; decision 6).
  (0.1.150) The iPhone differs (IOS-PLAN 0.1.92, the lead's ruling
  #21553): there the preselected length never exceeds the requested one,
  except a request under a minute, offered as 1 minute, the shortest
  length the app sends; a requested length is its own row only if its
  label, in whole minutes rounded down and at least 1 minute, differs
  from every standard row; and Allow sends the rounded-down length. Android still adds any requested length; card #21566
  makes it match. For an agent: "It can use only the permissions you gave
  it." Buttons **Allow** (`device.session.approve{request_id,
  seconds}`) and **Deny** (`device.session.deny{request_id}`).
- A newer request from the same device replaces the older (§6.8): the
  app replaces the entry by `device_id`.
- Answers: `{device_id, session_id, expires_at}` → "Access allowed
  until 15:40". `not_found` (the request was replaced, decided on
  another device or dropped after 10 minutes; also when the device is no
  longer active; VAULT-MESSAGING 0.83.0) → "This request is no longer
  waiting." and the entry goes. Any other error keeps the entry and shows
  the vault's error text. `owner_check_required` → the owner-check screen.
- `sync.event{device.session}` and `{approval.decided}` from another
  device remove the entry (as today).
- **Known only from its feed item** (the process ended since the
  event): the item's `ref` is the `request_id` and its `device_id`
  names the device (vettid-vault records both; §10.9 names the `ref`).
  The entry shows "<name> asked for access" (the name from
  `device.list`) and "The length it asked for isn't known on this phone
  any more", with the choices above and **1 hour** preselected, and
  **Allow** and **Deny**. A `device_id` not in `device.list` gives
  **Deny** only. The request may have been dropped meanwhile (after 10
  minutes): then "This request is no longer waiting." (decision 14,
  item a). Once the feed item's `at` is more than 10 minutes old the
  entry is hidden: the vault drops an undecided request by then (§6.8).

**Requests held for approval** (`approval.pending{approval_id,
device_id, role, name, type, body, exp, flags?, previous_sha256?,
previous_path?, replaces?, proxy?, folders?}`; (0.1.137) the members
after `flags` are AA8's and AA9's), each with "Waiting
for 4 more minutes" (to `exp`, at most 5 minutes, §6.8), **Approve**
(`approval.decide{approval_id, approve: true}`) and **Deny**
(`approve: false`). `<item>` is the item's name from the app's item
cache, never a value; an item the app cannot resolve is "an item you
no longer have" and offers only **Deny**.

| `type` and `body` | Title | Body | Buttons |
|---|---|---|---|
| `agent.request`, `op: "item.use"` | "<name> wants to use <item> without seeing it" | "Field: <label>. Your vault uses the value for the agent and gives it only the result. For a short or guessable value, such as a PIN or a common password, the agent could work the value out from that result." Then the data the result is computed over (`data`, decoded; shown as text when it is printable UTF-8, else as hex), under "Data from the agent" (decision 18) | Approve, Deny |
| `agent.request`, `op: "item.get"` | "<name> wants to see <item>" | "Fields: <labels>" (or "All fields and notes"). Then, always (with or without the `history` flag): "The agent's app may keep the value in its history." | Approve, Deny; from the app version with AA8 (0.1.137), Deny on the entry and Approve only on the detail screen (AA8) |
| `agent.request`, `op: "catalog"` | "<name> wants to list the items it may use" | "It sees their names and field labels, never their values." | Approve, Deny |
| `agent.request`, `op: "item.run"` or `"item.proxy"`, before the app version with AA8 (0.1.137; card #16366) | "<name> wants to use <item> in a way this version of VettID can't show" | "Update VettID to see the details. Until then you can only deny it." | Deny |
| `agent.request`, `op: "item.run"` or `"item.proxy"`, from the app version with AA8 (0.1.137) | as "Approvals for runs, proxies and reveals (AA8)" says | as AA8 says | Deny on the entry; Approve and Deny only on the detail screen, after it is scrolled to its end (Deny only where AA8 says) |
| A delegable owner type (after decision 3) | "<name> wants to <scope label, lower case>" | the body's connection as "First Last" where it names one; for `message.send`: "Message to <First Last>:" and the text in full | Approve, Deny |
| (0.1.145) A desktop's `block.add{connection_id, note?}` naming a connection in `connection.list` | "<name> wants to block <First Last>" | "Blocking ends your connection with <First Last>. They can't connect with you again until you unblock them." Then, if the desktop gave a `note`, (0.1.146) the label "Note from <name>:" and under it the note as plain text in its own box apart from the body, cleaned as VAULT-MESSAGING §10.8 "Showing received text" says for a note (lines kept); neither label nor box when it is empty once cleaned | Approve, Deny |
| (0.1.145) A desktop's `connection.remove{connection_id}` naming a connection in `connection.list` | "<name> wants to remove <First Last>" | "Removing ends your connection with <First Last>." | Approve, Deny |
| A desktop's other step-up request, or one of the two above whose connection the app cannot resolve or whose request is malformed (below) | "<name> asks to approve a request" | "Desktop requests can't be shown in this version of VettID, so you can only deny them." | Deny (decision 9) |
| Any other `type` or `op` | "<name> asks to approve a request" | "This version of VettID can't show this request, so you can only deny it." | Deny |

(0.1.145) **The desktop block and removal rows fail closed.** They show
only when `role` is `desktop`; `device_id`, `name` and `exp` pass AA8
"Fail closed"'s 0.1.139 rule; `body` holds only `connection_id`, a
string naming a connection in `connection.list` (`active` or `stale`),
and for `block.add` an optional `note`, a
string of at most 256 bytes (VAULT-MESSAGING §10.4); and no JSON member
is duplicated. Anything else gives the deny-only row. (0.1.146) Every
connection has a name: a person's first and last name, always shared
as the profile's core (VAULT-MESSAGING §10.8), or a service's name. A
connection without its name (a broken record, or one in the moment
after activation before its first `profile.update`, shown elsewhere as
"Name not shared yet", §10.8), or with a name that is empty once
cleaned (§10.8 step 4), gives the deny-only rows. For a service
connection, `<First Last>` is the service's name with the "Service"
label, as "Service connections" says.
(0.1.146; owner decision a, Ground Control #19250) **Two connections
with the same name.** When another connection in `connection.list`
(`active` or `stale`) has the same shown name, `<First Last>` in both
rows' title and body is followed by "(connected <date>)", so a
desktop's block or removal of one can't be taken for the other. Names
are compared as shown, whatever the kind (a person's First Last, a
service's name): the shown name (for a person, `first_name`, one space,
`last_name`, §10.8), cleaned as VAULT-MESSAGING §10.8 steps 1–3 say for
one-line text, each run of White_Space made one space, then compared
after Unicode NFC and case folding.
`<date>` is the named connection's `created_at` in the phone's time
zone and medium date format, with its year (Android `DateFormat.MEDIUM`,
iOS `.medium`). For a service the suffix comes after the name and before
the "Service" label. The rows are deny-only when that is not enough: a
`created_at` that does not read as a time, or another connection with
the same name and the same shown date. Aliases are never shown (0.1.13).

AGENT-PLAN AA5's "read" is `item.get` (a reveal, see) and "use" is
`item.use` (§10.11). The titles follow AGENT-PLAN §11's drafts; for `item.get`,
its reveal draft, since 0.42.0 every `item.get` is a reveal.

**Answers to `approval.decide`** (`{result}`): `"ok"` → "Approved" or
"Denied". `"forbidden"` → "Approved, but <name> no longer has a
permission that covers it, or is paused, so nothing was done." (§6.8:
the vault checks the grants again when it executes). `"session_required"`
or `"denied"` → "Approved, but <name>'s access ended first, so nothing
was done." `"way_not_allowed"` → "Approved, but this item no longer
allows that, so nothing was done." Any other `result` → "Approved, but
your vault answered: <result>." (0.1.145) For a desktop's block or
removal, a `result` of `not_found`, `exists`, `limit` or `bad_request`
is the held request's own answer when it ran, or for `not_found` that
the desktop is no longer active (VAULT-MESSAGING §6.8, §10.3):
nothing was blocked or removed, and it shows the "Any other `result`"
text. It is not the
error `not_found` below. An error answer to `approval.decide`
itself: `not_found` (the approval expired or was decided elsewhere;
VAULT-MESSAGING 0.83.0) → "This request is no longer waiting." and the
entry goes. Any other error keeps the entry and shows the vault's error text.

**Asks the app cannot show.** `approval.pending` and
`device.pair.pending` arrive once, as events; their feed items carry
only `ref` (and `device_id`) (§10.9). After the app's process ends, an
`approval.pending` known only from its feed item (`ref` = the
`approval_id`) has no `body`, so it shows "<name> asked for something
this phone can no longer show. Deny it, or let it expire." with
**Deny** only (decision 10). A pairing known only so offers nothing
(AA2, step 2); an access request offers what is said above.

#### The unlock window prompt

Used before `leash.grant.issue`, an agent's `share.rule.set`, (0.1.102)
`vote.cast` and (0.1.137) a `leash.item.set` that widens (AA7, with its
own body text there), and after any `credential_locked`:

- A sheet titled "Confirm with your credential password"; body "Giving
  <name> a permission is signed with your credential, so only you can
  do it. Enter your credential password." One password field;
  **Confirm** and **Cancel**.
- It sends `credential.unlock` (as the Credential screen's "Open the
  unlock window" does, with its UTK and blob handling), then the
  waiting request once. Each prompt is a full credential operation
  (§3.5.3): it spends a UTK, rotates the CEK (a new blob), and a wrong
  password counts in the password backoff.
- When the prompt opened the window (it was closed before), the app
  sends `credential.lock` after the save's answer, so the window does
  not stay open for its full length (decision 4); a window
  that was already open is left as it was.
- Answers to `credential.unlock`: `bad_password` → "That credential
  password is not correct." (the existing text); `backoff` → the
  countdown from `retry_after`; `credential_frozen` /
  `rotation_required` → the credential-alarm text above;
  `stale_credential`, `utk_invalid` → handled as everywhere else (the
  blob refreshed, the pool topped up) and retried once without asking
  again.
- Asked before every permission and rule save, even while the window
  is open (decision 4).
- The password is held only while the request runs, as elsewhere.
- Removing a permission or a rule, ending access, removing a device and
  resuming an agent sign nothing and never ask for it.

#### Notifications and the feed

Feed labels and targets (§4 Notifications, 4; the existing strings,
corrected where they named the wrong thing):

| Kind | Label | Opens |
|---|---|---|
| `device.pair.pending` | "A device asks to pair" (the item carries no name; "<name> asks to pair" while the app holds the event) | The compare screen (no action if the SAS is gone, AA2 step 2) |
| `device.paired` | "<name> was paired" | The device's page |
| `device.unlinked` | "<name> was removed" | Devices & agents |
| `device.session.pending` | "<name> asks for access" | Approvals: the request |
| `approval.pending` | "<name> asks you to approve a request" | Approvals: the request |
| `leash.rate_limited` | "<name> reached a limit" | The agent's page, the rule or permission `ref` names |
| `leash.referrals_limited` | "<name> asked too often" | The agent's page |
| `leash.agent.suspended` | "<name> was paused" | The agent's page (the Resume banner) |
| `leash.item.read` | as today | The detail sheet until AA6 |
| `leash.item.run`, `leash.item.proxy` | "An agent used <item>" (§4 "Event titles") | The detail sheet, with §4 "Event titles"' detail lines, until AA6 |

Channels (§4 Notification modes, 7, whose table this version changes
accordingly): `device.pair.pending`, `device.session.pending` and
`approval.pending` stay on **Requests**; `leash.agent.suspended` and
`leash.referrals_limited` move to **Security alarms** (decision 16); the other `leash.*` kinds stay on **Vault activity**. History's "Desktop session granted"
and "Desktop session ended" become "Access allowed" and "Access ended"
(`device.session.granted`, `.ended` are for agents too).

#### Spec cross-check

Every type, member and code named above is in VAULT-MESSAGING 0.50.0
((0.1.145) the desktop block and removal rows follow VAULT-MESSAGING
0.96.0 §6.8):
`device.list`, `device.unlink`, `device.pair.create`, `.pending`,
`.approve`, `.reject`, `device.session.pending`, `.approve`, `.deny`,
`.end`, `approval.pending`, `approval.decide` (§10.3);
`leash.grant.list`, `.issue`, `.revoke`, `leash.agent.resume`,
`agent.request`'s ops (§10.11); `share.rule.set`, `.list`, `.delete`,
`share.pending`, `share.pending.list`, `share.decide` (§10.12);
`credential.unlock` (§3.5.3, §10.6); the `sync.event` kinds of §10.1;
the feed kinds of §10.9; and the codes of §10.1. Where the
specification is silent, decision 14 lists it.

#### Tests

- Unit (`DevicesManager`, fake `VaultApi`): the list's order and the
  role from `kind`; the reads coalesced on `sync.event`; cleared at lock;
  a suspended agent; `session_expires_at` shown and dropped.
- Unit (pairing view model): create → code → `device.pair.pending` for
  this `pairing_id` only (another pairing's is ignored) → approve with
  each length and "No access yet" (no `session_seconds`) → the new
  agent found in the next list; the code's expiry and New code; Cancel
  sends `device.pair.reject`; a lost SAS gives Reject only; the
  clipboard cleared at expiry.
- Unit (permissions and rules): the editor never sends `per_hour` or
  `per_day` with `ask` on a permission, always sends them on an agent
  rule; `items.read` grants listed as rules; every answer code above
  gives its text; `credential_locked` → the prompt → exactly one
  resend; `conflict` reloads; the unlock prompt asked before each save
  (decision 4) and never for remove, end access, unlink or resume;
  `credential.lock` sent after the save only when the prompt opened the
  window; `auto` offered only with `item_ways` and the warning shown on
  every rule without it (decision 17); the `item.use` limit text on
  every agent rule.
- (0.1.145) Unit (Approvals): a desktop's `block.add` with and without
  `note`, and a desktop's `connection.remove`, each on an `active`, a
  `stale` and a service connection; (0.1.146) the note's label shown
  with the desktop's name, and neither label nor box for an empty note;
  two connections with the same First Last, each row showing its own
  "(connected <date>)" in both title and body, and a unique name
  showing none; a namesake that is `stale`, a service, or the same only
  after cleaning, in another case, composed or decomposed, or split
  differently between first and last name; a person and a service with
  the same shown name; two namesakes connected the same
  day, and an unreadable `created_at` (deny-only); a pending request
  with the same name not counted; the label's `<name>` isolated; a
  connection record without a name (deny-only); each with an id not in
  `connection.list`, a malformed body (an extra member, a `note` that
  is not a string or is over 256 bytes, a duplicated member), a blank
  `name` and a `role` other than `desktop` (deny-only); the note shown
  cleaned; each `result` after Approve (`ok`, `not_found`, `exists`,
  `limit`, `bad_request`) and the error `not_found`; a note empty
  once cleaned shows no box; a multi-line note keeps its lines.
- Unit (Approvals): every row of the table, including the deny-only
  rows (`item.run`, `item.proxy` before AA8, a desktop's other requests, unknown types, an
  unresolvable item, an entry without its body); `item.use`'s data
  shown as text and as hex, and its short-value line; an access request
  known only from its feed item; a pairing known only from its feed
  item with no action; the history warning on
  every `item.get`, with and without `flags`; each `result` text; an
  entry replaced by a newer session request of the same device; entries
  removed on `device.session.end` and `device.unlink`.
- Compose UI and screen catalog: the list (empty, agents and desktops,
  paused), a device's page with and without access, the code screen
  (counting, expired; (0.1.143) the short code, with and without the
  relay line, and its link fallback), compare, rejected, allow access, paired, the
  permission editor, the rule editor and its preview, each confirmation,
  the unlock prompt with each error, each Approvals row; TalkBack reads
  the SAS digit by digit and the countdowns as live regions; both
  themes, AA; the largest font scale.
- Privacy: the pairing code never in logs, saved state or crash
  reports; `FLAG_SECURE` on the code screen; after a lock the app's
  files hold no device name, `device_id` or grant (the scan used for
  feed items).
- Instrumented, dev stack: pair a `vaultctl` agent by its code, compare,
  approve with 15 minutes; an agent rule with Ask me about each item,
  the item asked in Approvals and used by the agent (`item.use`);
  Include automatically (with a vault that lists `item_ways`, decision
  17), used within the limits and referred past them; a reveal refused
  with `way_not_allowed`; an
  `item.use` referred and approved, another denied; end access; a
  forced suspension and Resume; remove the agent, after which it cannot
  request.
- Manual: the AGENT-PLAN A6 checklist with the connector, on staging
  with a staging test account, on the test phones.

**PRs** (vettid-android, each with its tests): AA1 (list, page, end
access, remove; drawer); AA2 (pairing); AA5 (Approvals; it only needs
AA1); AA4 (agent rules); AA3 (permissions list, resume; the owner-type
editor behind decision 3). AA6–AA8 follow in their own sections. (0.1.135) AA9, the folders and files of a run, is the section below; it needs AA7 and AA8. (0.1.137) AA7 and AA8 are the two sections below (card #16366), and AA9 follows them.

#### How an agent may use an item (AA7, 0.1.137)

*Owner-approved card (Ground Control #16365); AGENT-PLAN AA7 and AG13;
VAULT-MESSAGING §10.11 "Ways to use a secret" (0.42.0, with 0.85.3,
0.91.0, 0.91.1, 0.92.0 and 0.93.0). Not built: vettid-android's card is
#16366 (iOS: #16367, IOS-PLAN §4.20). Every text marked NEW is for the
owner's approval; where it is AGENT-PLAN §11's draft, it says so. The
folders of a run are AA9's (the section after AA8), not repeated here.*

**Shown only with a vault that lists `item_ways`** (§11.10.9; decision
17). Without it, nothing of this section is shown, an included item has
no settings page, and AA4's warning stays on every agent rule. With it,
that warning goes, because a reveal is then refused unless the member
turns it on here.

**Where.** On the agent's page, under **What it may use**, after the
rules: the heading "Items it may use" (NEW) and one row per item that
the agent's rules include (`leash.item.list{agent_id}`, read with the
page, again after `sync.event{leash.item.changed}` whose `agent_id` is
this agent, and after the `share.rule.*` events that make AA3 read
again). A row: the item's name from the item cache ("An item you no
longer have", NEW, when it does not resolve) and, under it, the ways
it allows, joined by " · ": "Use without seeing it", "Run programs",
"Send to an API", "May be shown" (NEW; `use` is always listed). Tap:
the item's page. The list is held in memory only and cleared at lock,
like the device list. An item with no use left (§10.11 "An item with
no use left") is listed too, but is not marked as such:
`leash.item.list` carries no member that says so, and the app does not
guess (Open (lead) in the changelog).

**The item's page** (title "How <agent> may use <item>", NEW). It
shows one `item_ways` as `leash.item.list{agent_id, item_id}` returned
it, and changes it with **Save** in the top bar (one `leash.item.set`
for everything changed; nothing is sent while the member edits, a
forgotten fingerprint included). The switches, each off by default
except the first:

- **Use without seeing it** (`use`; AGENT-PLAN §11's draft), always on
  and not changeable, with "Your vault uses the value for the agent and
  gives it only the result." (NEW).
- **Run programs with it** (`run`; AGENT-PLAN §11's draft). On, it
  shows the run settings (below). Turning it off asks first: "Stop
  runs with <item>?" / "The programs you listed, their variables,
  their recorded fingerprints and the folders runs may use are
  removed." (NEW), **Turn off** and **Cancel**; without a vault answer
  that carries `run.folders` (AA9), the text leaves out "and the
  folders runs may use" ("The programs you listed, their variables and
  their recorded fingerprints are removed.", NEW).
- **Send it to an API for the agent** (`proxy`; AGENT-PLAN §11's
  draft). On, it shows the API settings (below). Turning it off asks
  first: "Stop sending <item> to an API?" / "The hosts and the header
  you set are removed." (NEW), **Turn off** and **Cancel**.
- **May be shown to agents** (`reveal`; AGENT-PLAN §11's draft), with
  "Off: the agent can use it without seeing it. On: the agent's app
  may keep the value in its history." (AGENT-PLAN §11's draft).
  **Turning it on shows the history warning first**, before the switch
  moves: "Let <agent> see <item>?" / "You are asked each time before
  it sees the value. Once you approve, the value goes to the agent's
  app, which may keep it in its history or logs, and VettID can't
  remove it from there." (NEW), **Turn on** and **Cancel**. Cancel
  leaves it off. Turning it off asks nothing. (Open (owner), item 7,
  which both reviewers recommend: add, after "…in its history or
  logs,", the sentence "It may also reach the AI service that the
  agent's app uses." (NEW), so the text reads "…which may keep it in
  its history or logs. It may also reach the AI service that the
  agent's app uses. VettID can't remove it from any of these places.")

**Run settings** (`run`; present exactly when `run` is on):

- **Programs** (`run.programs`, 0–16), heading "Programs it may run"
  (NEW). With none: "No programs listed. The agent may ask to run any
  program, and every run asks you." (NEW). Each program is a row: the
  program as typed (shown by the string rule of AA8, "How a string is
  shown"), its variables ("No variables" or the names, NEW), its
  fingerprint state (below), and for a batch file AA8's batch-file line;
  tap: the program's page.
- **Add a program** (NEW): the field "Program" with the hint "A full
  path, such as /usr/bin/git or C:\Program Files\Git\cmd\git.exe, or
  a program name the connector finds on its own search path, such as
  git (on Windows, git.exe)." (NEW). The app checks VAULT-MESSAGING
  §10.11 "Program strings" before saving, with these texts (NEW):
  "Give a full path or a program name." (a relative path with a
  separator, or a name made only of dots and spaces) / "This can't
  hold a control or invisible character." / "At most 4,096 bytes." /
  "A path can't hold an empty part, . or .., or a colon after the
  drive." / "A network path (\\server\…) can't be used." / "Remove the
  ~ from the program's name; on Windows, give its full long name." /
  "This program is already in the list." (the no-two-match rule:
  compared without case, without a final .exe, a drive path's / as \,
  trailing dots and spaces dropped, and a name equal to a full path's
  last part) / "You can add at most 16 programs." The vault's
  `bad_request` is shown as "Saving" says below (its message, or the
  fallback).
- **The program's page**: the program; **Variables it may receive**
  (`env`, 0–32 names, **none by default**): "None. The agent can't
  give this program any other variables." (NEW) or the names, each
  with **Remove**; **Add a variable** (NEW): the field "Variable name",
  with "The agent can then give this program any value it chooses in
  this variable." (NEW). The app checks the form
  `^[A-Z_][A-Z0-9_]{0,63}$` ("Capital letters, digits and _ only, not
  starting with a digit, at most 64.", NEW) and at most 32 ("At most
  32 variables.", NEW); the names the vault refuses (§10.11 `item.run`:
  the code-loading and traffic names, `VETTID_IN`, `VETTID_OUT`) come
  back as `bad_request` and show the vault's message (for example
  `run.programs[0].env[1]: VETTID_IN is reserved`) or the fallback, as
  "Saving" says. The app does not keep
  its own copy of that list. **Remove program** (NEW). Removing a
  program while another stays narrows and asks nothing. **Removing the
  last program is a widening** (the item becomes unbound, §10.11
  "Widening needs the member"), so it asks first: "Remove the last
  program?" / "With no programs listed, <agent> may ask to run any
  program, and every run asks you." (NEW), **Remove** and **Cancel**,
  and the save asks for the password. Editing the program's text is
  removing it and adding another: "Changing the program forgets its
  fingerprint." (NEW).
- **Its fingerprint** (`sha256` and `path`, recorded by the vault, never
  by the app): "Fingerprint recorded: 1a2b 3c4d 5e6f 7a8b, at <path>"
  (NEW; the first 16 hex digits of `sha256` in groups of four, as in
  AA8; a tap shows all 64, in groups of four) with **Forget
  fingerprint** (NEW), or "No fingerprint yet. The first run asks you,
  and approving it records that file." (NEW). Forget asks: "Forget
  this fingerprint?" / "The next run of <program> asks you again, and
  approving it records the file then." (NEW), **Forget** and
  **Cancel**; the entry then shows "Fingerprint forgotten when you
  save" (NEW), and **Save** sends it without `sha256` and `path`, which
  narrows. The app never sends any other `sha256` or `path` than the
  ones it read (§10.11: anything else is `bad_request`).
- **Ask me before each run** (`each`, on by default; NEW). It can be
  turned off only with at least one program listed; with none it is
  on and disabled, with "List a program to turn this off." (NEW).
  Turning it off asks first: "Stop asking before each run?" / "Runs
  of the listed programs then go ahead without asking you. <agent>
  chooses the arguments each time, and you won't see them." (NEW),
  **Turn off** and **Cancel**. Off, under it: "A run of a listed
  program goes ahead without asking when its file matches the recorded
  fingerprint. A first or changed program, and runs in your folders or
  with files, still ask you every time. Shells, interpreters and
  launchers your vault recognizes by name still ask every time. Other
  programs that can run commands, such as git or npm, do not." (NEW).
  Emptying the program list turns it back on.
- **Programs that can run other commands** (vettid/vettid.org#636;
  draft, Open (owner)): extra advice on top of the vault's `shell`
  flag. A listed program whose last path element, compared as
  VAULT-MESSAGING §10.11 says for the `shell` flag ("The approval",
  `shell`: 0.91.1's comparison), is one of `git`, `rsync`, `tar`,
  `sed`, `npm`, `yarn`, `pnpm`, `uv`, `dotnet`, `make`, `find`, `vim`,
  `nvim`, `vi`, `ex`, `cargo`, `go`, `gradle`, `mvn`, `pip`, `pip3`,
  `docker`, `podman`, `kubectl`, `terraform`, `gh`, `scp`, `sftp`,
  `less`, `ed` or `zip`, or `pip` with digits and dots appended
  (`pip3.12`, by the same comparison), shows, on its row and page while **Ask me before each run**
  is off: "<program> can run other commands given in its arguments, so
  the agent could use it to run any command with your secret. Asking
  before each run is safer for it." (NEW). AA8 shows a line for the
  same names on a run's approval. It is advice only: it blocks nothing
  and the vault still decides.

**Folders for runs with this item** (`run.folders`): one list for
the item, under the programs, not per program; AA9 specifies it.

**API settings** (`proxy`; present exactly when `proxy` is on):

- **API hosts** (`proxy.hosts`, 1–8), heading "Hosts it may be sent to"
  (NEW), each a row with **Remove** (the last one cannot be removed;
  turn the switch off instead). **Add a host**: the field "Host" with
  the hint "A host name, such as api.example.com, with :port if it is
  not 443." (NEW). The app lowercases it and checks §10.11: "Give a
  host name, such as api.example.com." / "An IP address can't be used;
  give the host's name." / "localhost and names without a dot can't be
  used." / "Wildcards can't be used." / "This host is already in the
  list." / "You can add at most 8 hosts." (all NEW). Turning the switch
  on opens Add a host at once: `proxy` needs one.
- **Header** (`proxy.header`): the field "Header name", "Authorization"
  filled in when the switch is turned on (NEW; the app's suggestion,
  not a vault default). Refused, with "This header can't carry the
  key." (NEW): not a token of 1–64 characters, a hop-by-hop field,
  `Host`, `Content-Length`, `Transfer-Encoding` or `Cookie`.
- **Before the key** (`proxy.prefix`, 0–32 printable ASCII): the field
  "Before the key", "Bearer " filled in when the switch is turned on
  (NEW; a space at its end is shown as a visible mark). Refused, with
  "At most 32 plain characters: letters, digits, spaces and
  punctuation." (NEW).
- Under them the preview "Sent as: <header>: <prefix>••••••••" (NEW;
  never the value) and "The key is sent only to these hosts, over a
  verified connection. The agent is not given the key." (NEW).

**The text fields** (program, variable name, host, header name, Before
the key) turn off suggestions, autocorrection and auto-capitalization
(Compose `KeyboardOptions(autoCorrectEnabled = false, capitalization =
KeyboardCapitalization.None)` and no autofill), so what is saved is
what was typed.

**Saving** (`leash.item.set{agent_id, item_id, version?, ways, run?,
proxy?}`; `version` as read, absent when the item had none):

- **Widening asks for the password; narrowing does not.** The app
  compares the save with the settings it read, by §10.11 "Widening
  needs the member": adding a way, a program or a host; emptying
  `programs` (removing the last program); adding a variable name;
  turning **Ask me before each run** off; changing the header's name
  (not only its case); and AA9's folder widenings. Binding an unbound
  item narrows unless a program lists a variable or Ask me before each
  run is off; a full path that replaces a name narrows only when its
  last part is exactly that name and it adds no variable. When the save
  widens, the unlock window prompt ("The unlock window prompt", above,
  with its own body text) comes first, every time, as decision 4 says
  for permissions, and `credential.lock` follows when the prompt opened
  the window. When the app cannot tell that a save only narrows, it
  treats it as a widening. A narrowing save is sent without the prompt.
- The prompt's body for these settings, in place of "Giving <name> a
  permission is signed with your credential…": "Letting <agent> do more
  with <item> needs your credential password, so only you can do it.
  Enter your credential password." (NEW).
- Answers: `<item_ways>` → "Saved" (NEW) and the page shows the answer
  (never the app's own copy). `credential_locked` → the unlock window
  prompt, then the same request once; a second `credential_locked`:
  "Your credential locked again before the settings were saved. Try
  again." (NEW). `conflict` → "Another device changed these settings.
  Here are the current ones." (NEW) and the page reloads them.
  `not_found` → "<agent> can no longer use this item: none of its rules
  includes it." (NEW) and back. `bad_request` → "These settings could
  not be saved. Your vault answered: <error text>." (NEW), where
  `<error text>` is `error.message` (0.1.138; VAULT-MESSAGING 0.93.2
  §10.11 "Why a setting is refused": printable ASCII, at most 200
  bytes, `<member>: <rule>`), shown as it is, in a monospace box and
  never parsed. When the message is absent, empty, longer than 200
  bytes, or holds a byte outside printable ASCII (0x20–0x7E), with no
  check of its form: "These settings could not be saved: your vault
  refused one of them. Check the programs, the variables, the folders,
  the hosts, the header name and the prefix." (NEW; a vault before
  0.93.2 answers with no message).
  `owner_check_required` → the owner-check screen. During a credential
  alarm, as AA3 says, with "Settings can't be widened while a
  credential alarm is open" (NEW); narrowing still works.
- **While the page is open**, a `sync.event{leash.item.changed}` for
  this agent and item reads it again; with unsaved changes the page
  keeps them and shows "Another device changed these settings." with
  **Show the current ones** (NEW), and a save then gets `conflict`
  anyway. An event without `version` means the settings were deleted
  (the item left every rule): the page shows "<agent> can no longer use
  this item: none of its rules includes it." and saves nothing.

**Fail closed.** `item_ways` is shown for editing only when the app
understands all of it. These make the page read only: an unknown
top-level member of `item_ways`; a way other than `use`, `run`, `proxy`
and `reveal`; an unknown member of `run`, `proxy`, a program entry or a
`folders` entry; `run` present without `run` in `ways` or the reverse,
and the same for `proxy`; a duplicate JSON member; or a malformed value.
The page then shows "This item has settings this version of VettID
can't show. Update VettID to change them." (NEW) and offers only to
turn a whole way off (**Turn off** on that way's switch, with its
confirmation above): that save removes the way and its member and
sends everything else exactly as read, unknown members included, so it
only narrows. Such a save is never followed by the password prompt: a
`credential_locked` answer to it shows "Your vault asked for your
credential password for this change, so it was not saved. Update VettID to change
these settings." (NEW), and nothing is resent. A version of the app with AA7 but without AA9 treats a
non-empty `run.folders` so too, and sends back an empty one as read.

**Acceptance (AA7):**

- Each setting round-trips: every switch, each program (a full path and
  a name), its variables, Ask me before each run, the hosts, the header
  and the prefix (with a trailing space) are saved and read back equal;
  a fingerprint recorded by an approval shows after the
  `leash.item.changed` event, its 64 digits on a tap, and Forget
  fingerprint followed by Save removes it.
- Widening without the unlock window asks for the password (each
  widening of the list above, removing the last program and turning
  Ask me before each run off included, each with its confirmation);
  narrowing does not (removing a way, removing a program while another
  stays, removing a host or a variable, forgetting a fingerprint, Ask
  me before each run on, binding an unbound item); a
  `credential_locked` after a save the app judged narrowing gives the
  prompt and one resend.
- The reveal switch shows the history warning before it turns on, and
  Cancel leaves it off.
- Every refusal text of the program, variable, host, header and prefix
  checks; `conflict` reloads; each read-only case of "Fail closed", and
  turning a way off from a read-only page sends the rest as read; no
  page without `item_ways`; the #636 advice for each listed name.
- Screenshots: the list, a page with all ways on, each confirmation,
  each refusal, a read-only page; both themes, TalkBack, the largest
  font scale.

#### Approvals for runs, proxies and reveals (AA8, 0.1.137)

*Owner-approved card (Ground Control #16365); AGENT-PLAN AA8 and AG13;
VAULT-MESSAGING §6.8 and §10.11 "The approval". Not built:
vettid-android's card is #16366 (iOS: #16367, IOS-PLAN §4.21). From the
app version that builds it, these replace AA5's deny-only row for
`item.run` and `item.proxy` (decision 15, as updated). Every text
marked NEW is for the owner's approval. The folder and file lines of a
run are AA9's, after this section.*

Each is an Approvals entry as AA5 says (the agent's name, "Waiting for
4 more minutes", `<item>` from the item cache). Everything shown comes
from `approval.pending` (its `body`, `flags`, `previous_sha256`,
`previous_path`, `replaces`, `proxy` and `folders`), or from the same
members of its `pending.list` entry, which is shown under the same
rules; never from the app's copy of the item's settings. A
`pending.list` entry whose parsed members differ from what is shown
for the same `approval_id` makes it Deny only; when that read fails,
the approval stays as shown and the read is retried. The app reads these with a strict
JSON parser that refuses duplicate members (the build card's
requirement), so "Fail closed" can catch them.

**Approve only after seeing it all** (`item.run` and `item.proxy`; the
first point also for `item.get`):

- **Approve is only on the detail screen.** The list entry offers
  **Deny** and opens the detail; no notification has an Approve action
  for these ops. An `item.get` too is approved only from its detail
  screen, without the scroll gate.
- **At the top**, after the title: one line per flag, each with that
  flag's full warning text (below), the #636 line when it applies (A
  run, below), and for a run the summary "<N>
  arguments, <M> variables, <size> in all" (NEW; `argv` after the
  first, `env`'s entries, and the bytes of all of `argv` and of `env`'s
  names and values, in bytes, KB or MB, 1,024-based).
- **Approve stays disabled until the content has been scrolled to its
  end**, with "Scroll to the end to approve." (NEW) beside it.
  **Approve** and **Deny** stay at the bottom, outside the scrolled
  content. Precisely:
  - **The end** is reached when the bottom edge of the last element has
    been fully visible above the buttons and the system bars, with the
    window insets applied (the screen is edge to edge). In a lazy list,
    the last item must also be fully laid out.
  - **Any way of scrolling counts**: touch, fling, TalkBack's or Switch
    Access's scroll actions, a keyboard or a D-pad.
  - **Once reached, it stays reached** while the member scrolls back up.
  - **Content that fits** on one screen counts as reached, judged after
    the full layout, never from a first measure.
  - **The gate re-arms** when the content changes other than by the
    member's own tap (for example a fingerprint expanded by an update,
    or a new `approval.pending` for the same entry), and when the
    detail is opened again. Rotation, a font-scale change or a window
    resize keeps it.
  - **The disabled Approve** has "Scroll to the end to approve." as its
    accessibility description.
  - **At the largest font scale**, the hint moves above the buttons, and
    the scroll area keeps at least 120 dp of height (chosen; the
    buttons and the hint do not grow past what leaves it). In a window
    too small for that, the buttons sit side by side and their labels
    may wrap or shrink, but **Deny** is never clipped and stays
    tappable.
- **Overlays.** On the approval screens, **Approve** ignores taps while
  another app draws over the screen: `filterTouchesWhenObscured` on
  Approve, and a touch whose `MotionEvent` carries
  `FLAG_WINDOW_IS_OBSCURED` or `FLAG_WINDOW_IS_PARTIALLY_OBSCURED` is
  dropped, with "Another app is drawing over VettID, so Approve ignores
  taps. Close that app, then try again." (NEW; changed: it said "this
  screen ignores taps"). On API 31 and later the window also calls
  `Window.setHideOverlayWindows(true)`, with the `HIDE_OVERLAY_WINDOWS`
  permission, so other apps' overlays are hidden while it shows.
  **Deny** and scrolling stay live while obscured. An accessibility
  service that clicks Approve itself is out of scope: such a service
  can act on any screen of the phone. The app's minimum is API 31
  (vettid-android `VettIdBuild.MIN_SDK`), so `setHideOverlayWindows`
  always applies, and an overlay cannot hide part of the content while
  the member scrolls to the end.

**How a string is shown** (every argument, `argv[0]`, the program, the
directory, each variable's value, a previous path, the proxy's host,
header and prefix, and AA9's paths and names):

- In full, in a monospace box per string, so its start and end are
  visible, wrapped and never cut or ellipsized. Each box is forced
  left to right and isolated: its text is laid out left to right
  (`TextDirection.Ltr` in Compose, `LayoutDirection.Ltr`) and wrapped
  in LRI (U+2066) … PDI (U+2069), which keeps it from reordering the
  text around it, and, inside the isolate, in a left-to-right override,
  LRO (U+202D) … PDF (U+202C), so right-to-left letters show in their
  logical order exactly, one after another as stored. (The isolate
  alone would not stop a right-to-left run inside the box from being
  reversed.)
- **Escaped, as code points** (such as `U+202E`, in a highlighted box
  that cannot be taken for typed text): every code point of category
  Cc, Cf, Zl, Zp, Co, Cs or Cn; every White_Space code point other than
  U+0020; and every code point of VAULT-MESSAGING §10.8 step 4's class,
  every Default_Ignorable_Code_Point (ZWJ, ZWNJ, variation selectors and
  fillers such as U+3164 included) and U+2800 BRAILLE PATTERN BLANK. A
  combining mark (Mn or Me) at the start of a string, right after a
  `/` or `\`, right after an escaped code point or right after a marked
  space is escaped too, so it cannot join the box's edge, a separator,
  an escape or a space mark.
- **Spaces inside a string are marked** with a faint visible mark, so
  two spaces, or a space at either end, can be counted.
- **Characters outside printable ASCII** (U+0020 to U+007E) that are
  not escaped are shown highlighted, and the box gets the line "Some
  characters here may look like others." (NEW; changed: it said
  "Contains characters other than plain English letters, digits and
  punctuation.") under it.
- An empty string shows "(empty)" (NEW) in an escape box. TalkBack
  reads an escaped character as "escaped character U+202E" (NEW).
- §10.8's cleaning step for texts in an approval (removing Cc and Cf,
  trimming, isolating with FSI) does not apply to these boxes: they
  escape instead, and remove nothing.

**A run** (`agent.request`, `op: "item.run"`):

- Title "<agent> wants to run a program with <item>" (AGENT-PLAN §11's
  draft), then the warnings and the summary (above), then "Field:
  <label>".
- "Program" (AGENT-PLAN §11's draft): `body.program`; under it
  "Fingerprint: 1a2b 3c4d 5e6f 7a8b" (NEW; the first 16 hex digits of
  `sha256` in groups of four; a tap shows all 64, in groups of four).
  When `argv[0]` differs from `program`: "Asked for as:" (NEW) and
  `argv[0]` in its own box.
- "Arguments" (AGENT-PLAN §11's draft), `argv[1]` onward, each in full,
  numbered; "No arguments" (NEW) when there are none. Only when `how`
  is `file`, an argument that is exactly `{secret_file}` is followed by
  "(the secret file's path)" (NEW).
- "Runs in" (NEW; AGENT-PLAN §11's draft says "Folder", which AA9 uses
  for the folder entry): `body.cwd`, or without `cwd` "A new, empty
  folder of its own" (NEW). Then AA9's folder and file lines and their
  warnings, when the flags are there.
- "Secret given as" (AGENT-PLAN §11's draft): "variable <NAME>",
  "standard input" or "a temporary file, its path in variable <NAME>"
  (AGENT-PLAN §11's drafts, the last with its variable, NEW).
- "Other variables" (AGENT-PLAN §11's draft): for each entry of `env`,
  its name as a label and its value in its own box, in full; "None"
  (NEW) when there are none.
- The warnings, one per flag, at the top (above) and again in the
  warning style above the buttons:
  - `shell`: "This program can run other programs or code given to it,
    so the command can do anything with your secret. Read every
    argument." (NEW; replaces AGENT-PLAN §11's "This runs a shell. The
    command can do anything with your secret.", since the flag also
    covers launchers and evaluators, VAULT-MESSAGING 0.91.1; Open
    (owner)).
  - `inline_code`: "This runs code given on the command line. It can do
    anything with your secret." (AGENT-PLAN §11's draft).
  - `unbound_program`: "Any program could be asked for. Approve only a
    command you recognize." (AGENT-PLAN §11's draft, in American
    spelling).
  - `program_unrecorded`: "First run of this program with this item.
    Fingerprint: <fp>. If you approve, later runs of this exact file
    may run without asking, as this item's settings allow."
    (AGENT-PLAN §11's draft).
  - `program_changed`, `previous_path` equal to `program`: "This
    program has changed since you approved it. Before: <old fp>. Now:
    <fp>. If you did not update it, deny. If you approve, this file's
    fingerprint replaces the recorded one, and later runs of it may run
    without asking, as this item's settings allow." (NEW; AGENT-PLAN
    §11's draft with the last sentence added, as §10.11 "What approving
    a fingerprint means" requires).
  - `program_changed`, another path: "This program moved to <path>. It
    was approved at <old path>. Before: <old fp>. Now: <fp>. If you did
    not move or update it, deny. If you approve, this file's fingerprint
    replaces the recorded one, and later runs of it may run without
    asking, as this item's settings allow." (NEW; likewise), with
    "moved to <path>" stressed (bold). In both, the old and the new are
    shown as two labeled rows, "Approved before" and "Now" (NEW), each
    with its path and its fingerprint in full (all 64 hex digits, in
    groups of four). The app never judges a change itself: the warning
    shows whenever the flag is there, even when the two fingerprints
    begin alike.
  - **A batch file's fingerprint** (AGENT-PLAN §4.9 "A batch file's pin
    covers the batch file only"; the launcher wording owed with AA8):
    when `program`'s last part ends in `.cmd` or `.bat` (any case,
    trailing dots and spaces dropped), under the fingerprint: "This is
    a Windows batch file. Its fingerprint covers this file only, not
    the programs it starts (for an npm tool, node and its packages)."
    (NEW; Open (owner)). AA7 shows it on the program's row too.
  - **A program that can run other commands** (AA7's #636 names,
    compared the same way; information, not a flag): "This program can
    run other commands given in its arguments. Read every argument."
    (NEW; Open (owner)).
  - `member_folder`, `member_files`: AA9.
- **Approving and the pin.** Approving a run flagged
  `program_unrecorded` or `program_changed` records its fingerprint and
  path for the item (the vault does it; no unlock window). On
  `{result: "ok"}` the app says "Approved." and reads the item's
  settings on the `leash.item.changed` that follows; only when that read
  shows the matched entry with the approved run's `sha256` and
  `program` does it say "This program's fingerprint is now recorded for
  <item>." (NEW).

**A proxy** (`agent.request`, `op: "item.proxy"`):

- Shown only from a well-formed `proxy` member (`host` a host as
  §10.11's `hosts` allows, `header` a token of 1–64 characters,
  `prefix` 0–32 printable ASCII characters, `""` included). Without it,
  or with it malformed, the entry is **Deny** only, with AA5's "This
  version of VettID can't show this request, so you can only deny it."
- Title and body "<agent> wants to use <item> with <host> for <length>.
  The agent will not see it; the key is sent only to <host>."
  (AGENT-PLAN §11's draft), with `<host>` from `proxy.host`, which is
  also repeated below in its own box; then "Field: <label>".
- Under it: "Sent as: <header>: <prefix>••••••••" (NEW; `proxy.header`
  and `proxy.prefix`, each by the string rule, a trailing space of the
  prefix shown as a visible mark, never the value). This settles the
  wording AGENT-PLAN §11 owes with AA8.
- `<length>` is `body.seconds` (60–3,600; 900 when absent), in hours,
  minutes and seconds ("15 minutes", "1 minute 30 seconds", "1 hour"). A
  value outside 60–3,600 makes the entry deny-only. Under the body: "It
  may end sooner, when <agent>'s access ends." (NEW; the vault cuts it
  to the access session's end).

**A reveal** (`agent.request`, `op: "item.get"`): AA5's row, unchanged:
"<agent> wants to see <item>", the fields, and always "The agent's app
may keep the value in its history." (with or without `history`).

**Fail closed.** An entry is **Deny** only, with AA5's "This version of
VettID can't show this request, so you can only deny it.", when:

- `approval.pending` (or its `pending.list` entry) has a top-level
  member this version does not know, or a duplicate JSON member
  anywhere;
- `flags` holds a flag this version does not know, or one that does not
  fit the op: `history` on a run, a run flag on a reveal, any flag on a
  proxy;
- the flags contradict: `unbound_program` with `program_unrecorded` or
  `program_changed`, or both of those;
- a run's `body` lacks `program`, `sha256` or `argv`; `argv` is empty
  or holds anything but strings; `env` is not a map of strings to
  strings; `cwd` is not a string; `how` is not `env`, `stdin` or
  `file`; `name` is missing for `env` or `file`; or the body holds a
  member this version does not know;
- `sha256` or `previous_sha256` is not 64 lowercase hex digits;
- `program_changed` comes without `previous_sha256` or `previous_path`,
  or either of them comes without `program_changed`;
- `member_folder` or `member_files` comes without a well-formed
  `folders` (AA9), or `folders` comes without either flag;
  `body.inputs` or `body.output` come without `member_files`; or, with
  a vault whose answers carry `run.folders` (AA9), `body.cwd` comes
  without `member_folder`. When the app does not yet know whether this
  vault returns `run.folders` (no `leash.item.list` answer in this
  session), it reads the item's settings (`leash.item.list{agent_id,
  item_id}`) first, and the approval is Deny only until that answer
  comes, and still Deny only if that answer has no `run` member. This
  applies only to an approval whose `body.cwd` comes without
  `member_folder`. `inputs: []` without `member_files` is Deny only by
  intent: VAULT-MESSAGING 0.93.1 flags `member_files` only for non-empty
  `inputs` or `output`, so a well-formed request never carries an empty
  list with the flag;
- `proxy` comes on any op other than `item.proxy`, or `replaces` on an
  op other than `item.run` and `item.proxy`;
- (0.1.139, owner decision a, GC #17671) on any agent op (`item.use`,
  `item.get`, `catalog`, `item.run`, `item.proxy`), `device_id` is not
  a non-blank string, `name` is not a name the screen can show (missing,
  or only spaces or invisible characters once cleaned as `device.list`'s
  names are), or `exp` is missing or does not read as a time: the
  request does not carry who asks or when it ends. The
  same rule on both apps. An agent that paired without a name (the vault
  sends `"name": ""`) therefore has every request Deny only; VettID's
  connector always sends one;
- the item or the field does not resolve (AA5's "an item you no longer
  have").

**Referred again** (`replaces`; §6.8 step 4). `approval.decide` may
answer `{result: "referred"}`: the app does not say Approved; it says
"Not done yet: something changed while you were deciding, so you are
asked again." (NEW), and **the open detail closes**. A new
`approval.pending` with `replaces` removes the entry it names
(whichever of the two arrives first, closing its detail if it is open)
and is listed as a new decision; the member must open it, so a tap
meant for the old screen cannot land on the new Approve. At its top,
for a run: "Asked again. This item's settings or its recorded program
changed while you were deciding. Check the details again." (NEW); for
a proxy: "Asked again. This item's API settings changed while you were
deciding. Check the details again." (NEW). A `replaces` that names no
entry the app holds is shown the same way.

**Refused or expired.** Answers to `approval.decide` as AA5 says, plus,
for these ops, `"program_not_allowed"` → "Approved, but this item no
longer allows that program, so nothing was done." (NEW);
`"env_not_allowed"` → "Approved, but this program may no longer receive
those variables, so nothing was done." (NEW); `"cwd_not_allowed"` →
"Approved, but that folder or file is no longer allowed for this item,
so nothing was done." (NEW); `{result: "not_found"}` (the field was
removed meanwhile; a pin is still recorded, §10.11 "Pins, as built") →
for a run "Approved, but the item or its field is gone, so the program
was not run." (NEW), for a proxy "Approved, but the item or its field
is gone, so the key was not sent." (NEW); `"forbidden"` → for these two
ops, "Approved, but your vault refused it, so nothing was done.
<agent> may no longer have a permission that covers it, may be paused,
or this request was asked again too many times." (NEW; changed: it
named a damaged record; a re-referral past the cap is `forbidden` too,
§10.11), while AA5's text stays for the other ops. A deny shows
"Denied". At `exp` the entry leaves Approvals; an open detail screen
shows "This request expired, so nothing was done." (NEW) and its
buttons go. A decision after that is answered `not_found` ("This
request is no longer waiting.", AA5).

**Acceptance (AA8):**

- Screenshots in the PR for each kind (run, proxy, reveal) and each
  flag (`shell`, `inline_code`, `unbound_program`,
  `program_unrecorded`, `program_changed` at the same path and at
  another, a batch file, a #636 name, `history`, and AA9's two), a
  re-referral, and each deny-only case of "Fail closed".
- Approve: absent from the list entry and from notifications; disabled
  until the end is scrolled to; the top lines and the summary for each
  flag; an overlay drawn by another app (a test app with
  `SYSTEM_ALERT_WINDOW`) makes taps on Approve do nothing and
  shows the overlay text, while Deny and scrolling still work; a
  re-referral closes the open detail; TalkBack's scroll actions alone
  reach the end and enable Approve, whose disabled state is read as
  "Scroll to the end to approve."; the largest font scale in landscape
  and in a small window (split screen) keeps the scroll area's minimum
  and the hint above the buttons; scrolling back up keeps Approve
  enabled, a content change re-arms it, rotation does not; an
  `item.get` has no Approve on its list entry; a `pending.list` entry
  that differs from the shown one is Deny only.
- A long or non-printable argument is shown in full, escaped, never
  cut: a 4,096-byte argument; 64 arguments of 32,768 bytes in all, every
  one reached by scrolling, with Approve enabled only at the end; an
  argument with U+202E, U+200B, a tab and a line break; RTL text
  (Hebrew and Arabic letters, and U+202E inside a path), whose visual
  order on screen is compared with the logical order, character by
  character; a Cyrillic
  look-alike in `program` (`/usr/bin/gіt`, U+0456) highlighted with
  the "Some characters here may look like others." line; a variation selector (U+FE0F) and a
  Hangul filler (U+3164) escaped; a combining mark at the start,
  after `/`, after an escaped code point and after a marked space; two spaces inside and spaces at both ends, marked; an
  empty one; each checked character by character against `argv`; the
  same for `env` values, `argv[0]` and the paths.
- Fingerprints: 64 digits on a tap; `program_changed` with both in full
  and the warning shown when the first 16 digits are equal; a `sha256`
  in capitals or of 63 digits is Deny only.
- A proxy shows `proxy`'s host, header and prefix even when the app's
  copy of the settings differs; without `proxy` it is Deny only; the
  length follows `seconds` (3,600 as "1 hour") and 900 without it.
- Every `result` text; a `referred` answer before and after the new
  `approval.pending`; an expired entry; approving `program_unrecorded`
  says "This program's fingerprint is now recorded…" only after the
  `leash.item.changed` read shows it; the same rules for an entry read
  from `pending.list`.
- Both themes, TalkBack (an escaped character read as "escaped
  character U+…"), the largest font scale.

#### Member folders and files on a run (AA9, 0.1.135)

*Decided by the owner (Q1 a and Q9 a, 2026-11-05, AGENT-SEPARATE-ACCOUNT
§9) and specified in VAULT-MESSAGING 0.93.0 §10.11 "Member folders for
runs" and "Files handed in and out" (Ground Control #15810). Not built:
vettid-android's card is #15812 (iOS: #15813, IOS-PLAN §4.19), and the
vault's #15811. (0.1.137) AA7 and AA8, the run settings and the run
approvals, are the two sections above ("How an agent may use an item"
and "Approvals for runs, proxies and reveals"); this one adds only the
folder and file parts, and where it says "the run settings" or "a run's
approval" it means those. Until the app version with AA8 (card #16366),
every `item.run` approval is deny-only (decision 15). Every text marked
NEW is for the owner's approval.*

**Shown only with a vault whose answers carry `run.folders`** (VAULT-MESSAGING
0.93.0: `leash.item.list` and `leash.item.set` answer with it, an empty list when none; no capability name is used, S10). Without it, the run settings show no folders section, and an
`item.run` approval that holds `member_folder` or `member_files` (a
connector newer than the vault cannot send them) is deny-only.

- **In the run settings** (`leash.item.set`, `run.folders`), under the
  programs: the heading "Folders for runs with this item" (NEW;
  (0.1.137) one list for the item, not per program; it was "Folders
  this program may use") and, under
  it, "The agent can run these programs only in the folders listed here,
  and can read and save files only in them. To run a program in a
  folder, you also have to share that folder on your computer with
  `vettid-agent share`; reading and saving files needs no sharing.
  A program run there can reach every folder shared with this
  computer's connector, not only the ones listed here: this list
  decides where it starts and where files are copied. Nothing is
  listed until you add a folder." (NEW).
  Each entry is a row: its path as typed, "Read only" or "Can change
  files" (NEW), a **Remove** button and, on tapping the row, its page.
- **Add a folder** (NEW): the field "Folder path on your computer", with
  the hint "A full path, exactly as your computer shows it, capitals
  included, such as /home/you/project or C:\Users\you\project. Pick the
  one folder the agent needs, not your whole home folder or a drive."
  The app cannot browse the agent's computer, so the member types it,
  and the connector uses the path as typed, cleaned, never resolved. The app checks the vault's
  rules before saving (at most 16 folders, at most 4,096 bytes, an
  absolute path with no `..`, no empty element and no `:` after the drive
  letter; (0.1.138, VAULT-MESSAGING 0.93.1 and 0.93.2) no element made
  only of dots and spaces, such as `...` or `. `) with these texts (NEW):
  "Give a full path." / "Pick a folder,
  not a whole drive." / "This folder is already in the list." / "You
  can add at most 16 folders." / "This folder is inside another folder
  in the list, or has one inside it. List only one of them." (NEW; the
  vault refuses nested entries, and compares without regard to capitals,
  so `Work` and `work` also count as the same) / (0.1.138) "A part of
  this path is only dots and spaces. Give the folder's real name."
  (NEW; a `.` or `..` element gets the `..` text, "Give a full path.",
  and this one is for the other such elements, such as `...`, `. ` or
  ` `). (0.1.138) "Already in the list" and "inside another folder"
  are judged on VAULT-MESSAGING 0.93.2's key, element by element:
  `NFD(fold(upper(NFD(e))))`, a drive path's `/` as `\`, trailing dots
  and spaces dropped. So a name typed composed and the same name
  decomposed (`café`) are one, as are `ı`, `I` and `i`, while `İ` and
  `i` are two. The app compares on exactly this key (the vault's
  definition, not the platform's own case rules), so its refusals match
  the vault's. The vault's `bad_request` is shown as AA7's "Saving"
  says (its message, or the fallback).
- **A new run binding has no folders yet:** in the step that first creates a run binding (`leash.item.set` with `run`), the folders list is not shown; the app learns `run.folders` from the vault's answer and then shows it (a vault before 0.93.0 never returns it).
- **Read only first:** a new folder is **Read only**. Its page has a
  switch "Let the agent change files in this folder" (NEW), off, with the
  line "A program run here could change or delete files in this folder
  and everything below it. Turn this on only if the agent needs to save
  files here." (NEW). "Read only" is enforced for the folder a run starts in (owner
  decision a, GC #15855): the connector refuses a run there while the
  computer's share lets that folder be changed, and says so with its
  own text. Everything below the folder is covered (the vault
  compares the folder and its subfolders), and the page says so: "Also
  covers every folder inside it." (NEW).
- **Saving:** adding a folder or turning the switch on is a widening, so
  it asks for the password in the unlock window as every widening does
  (see "The unlock window prompt"; `credential_locked` otherwise); removing a
  folder or turning the switch off does not.
- **In a run's approval** (`item.run`, flags `member_folder` and
  `member_files`; the values come from the approval's `folders` member,
  never from the app's copy of the settings): after the directory line,
  "Folder: <path> · Read only" or "Folder: <path> · Can change files"
  (NEW, `folders.cwd`), and the warning for `member_folder` (NEW): "This
  runs in a folder of yours. The agent can change what is in it, and the
  program runs what it finds there." For `member_files`: "Copied in,
  read only:" and one line per input, "<name> · <size>" with its source
  folder; "Copied back to <folder> when it ends:" and the output names
  (NEW; `folders.output`, which always has "Can change files"; with inputs only, the `folders` member is `{}` and no folder line is shown);
  and the warning (NEW): "Files saved to <folder> are new copies; nothing
  there is overwritten. A file that held the secret is changed before it
  is copied back." Sizes are shown in KB or MB (1,024-based), and a name that is not
  printable is shown escaped, as an argument is. An approval with
  `member_folder` or `member_files` and no well-formed `folders` is
  deny-only. (0.1.138) So is one whose input or output names break
  VAULT-MESSAGING §10.11's flat-name rule (its **reserved Windows
  names** included: `CON`, `PRN`, `AUX`, `NUL`, `COM0` to `COM9`,
  `COM¹` to `COM³`, `LPT0` to `LPT9`, `LPT¹` to `LPT³`, `CONIN$` and
  `CONOUT$`, in any case, judged up to the first dot with trailing
  spaces dropped and upper-cased by Go `strings.ToUpper`'s mapping
  (locale-independent: Kotlin `uppercase()`, never Java's default-locale
  `toUpperCase()`),
  so `CON .txt` and `con.log` are reserved), taken from `body.inputs`'
  last path elements and `body.output.names`. The vault refuses these
  before it holds a run, so the app's check only refuses more; the app
  takes the list from §10.11, not a copy of its own. (An input that is
  not strictly under its folder entry is the vault's check alone: the
  approval's `folders` carries only `cwd` and `output`, so the app
  cannot judge it; the vault refuses such a run before holding it, and
  judges it again at approval.)
- **After the run:** the feed and History say what the vault knows,
  which is only that the run was allowed (`leash.item.run`); the app
  does not claim what was copied.
- **Tests:** the list at 0, 1 and 16 entries; every refusal text; a new
  folder is read only; the widening asks for the password and a removal
  does not; the approval shows the folder, the files and the warnings for
  each flag, from `folders` and not from the settings; a `member_*` flag
  without `folders` is deny-only; a vault whose answers lack `run.folders` shows
  none of it; both themes, TalkBack, the largest font scale.

#### Decisions (approved by the owner 2026-10-20, as recommended)

| # | Question | Options | Decided (the recommendation) |
|---|---|---|---|
| 1 | How the pairing code leaves the phone | (a) Copy only; (b) Copy and Share (AGENT-PLAN AA2); either with the clipboard marked sensitive and cleared when the code ends (only while the app is in the foreground, Android 10 and later; otherwise at its next return), and `FLAG_SECURE` on the screen | **(b)**: a connector rarely has a camera, the code works once for 10 minutes, and the SAS catches anyone else who uses it. `FLAG_SECURE` on, as for the typed recovery code |
| 2 | Initial grants with the pairing approval (`device.pair.approve{grants}`) | (a) none; the member chooses what it may use right after; (b) offer owner-type grants in the pairing flow | **(a)**: reading is by share rules, which the approval cannot carry (§10.11), and an approval without grants needs no password |
| 3 | Owner-type permissions (messages, connections, profile, shared actions) | (a) hidden until the connector's A4 is confirmed (AG5's v1.1); (b) offered now; (c) offered now for the read-only scopes only. And when shown: "All connections" or a required pick | **(a)**: A6 needs only share rules, and an unused permission is only risk. When shown, **require a pick** of connections for `message.send` and `action.invoke` |
| 4 | The credential password for every permission and agent rule | (a) use an open unlock window; (b) ask before every save, even with the window open; with either, `credential.lock` after the save when the prompt opened the window | **(b)**, with `credential.lock`: a permission gives a program standing access; one password per change is a fair price. Each prompt is a full credential operation (a UTK spent, the CEK rotated, a wrong password counted in the backoff). Other credential uses keep using the window |
| 5 | First access at pairing | (a) 1 hour preselected, with "No access yet", 15 min, 4 h, 8 h, 24 h; (b) no access by default | **(a)**, matching the connector's first use right after pairing (AGENT-PLAN §11) |
| 6 | Length of an approved access request | (a) the requested length preselected, any of 15 min to 24 h allowed; (b) never longer than requested | **(a)**: the member may know the task is long; shortening stays one tap. (0.1.150) The iPhone: the **preselected** length never exceeds the requested one (the lead's ruling #21553); any row may still be chosen. Card #21566 makes Android match |
| 7 | Default end of an agent's permissions and rules | (a) Never (the specification's default when absent); (b) 1 month; (c) 3 months | **(b)**: access that lapses unless renewed; the member can choose Never |
| 8 | Status lifetime (`status_ttl`) | (a) 15 min default under More options; (b) shown in the main form; (c) not shown | **(a)**: rarely changed, but the revocation bound depends on it |
| 9 | Desktops | (a) listed (end access, remove) and their access requests approvable; no "Pair a desktop"; their held step-up requests deny-only; (b) also pair desktops now | **(a)**: no VettID desktop app is released, and each step-up type would need its own approval screen. (0.1.145) **Two step-up types get their own approval** (owner decision a, Ground Control #19089): a desktop's `block.add{connection_id}` and `connection.remove{connection_id}` of a connection the app can resolve, in a well-formed request, show Approve and Deny (§4 "Requests held for approval"); the other step-up types stay deny-only. (0.1.120) **Reversed for pairing** by the owner (decision a, 2026-11-05; vettid-android #291, in review): "Pair a desktop" is offered, for the VettID Desktop staging run (§4 "Devices & agents", the device list); desktops are listed and their access requests approved as before |
| 10 | Asks whose details the app no longer holds (after its process ends) | (a) deny-only, plus a spec follow-up (14a); (b) hide them | **(a)**: never approve unseen; never hide an ask |
| 11 | Renaming a device | (a) no rename, the self-asserted name labelled as such; (b) a local name on this phone; (c) a spec change for a name kept in the vault | **(a)** now; (c) later if wanted, so all devices agree |
| 12 | Confirm "End access"? | (a) confirm; (b) no confirmation | **(a)**: it declines the device's waiting requests, and the connector waits before asking again (AGENT-PLAN AG8) |
| 13 | Drawer position | (a) after Vault; (b) after History; (c) in Settings | **(a)**: agents act on the vault's items |
| 14 | Specification gaps (a VAULT-MESSAGING follow-up) | **a.** No list of pending pairings, access requests or held approvals; feed items carry only `ref`, so a restarted app loses the SAS and the request's `body`. **b.** `device.pair.approve` answers `{}`, so the approving app does not learn the new `device_id`. **c.** No code named for approving or denying an ended pairing, access request or approval. **d.** `device.list`'s `kind` and `state` values are not listed. **e.** `audit.list` has no device filter. **f.** `leash.item.changed` (§10.11) is missing from §10.1's `sync.event` table, and whether resumption sends `leash.agent.suspended{suspended: false}` is not said. **g.** `item.use` returns HMAC-SHA-256 keyed by the value over data the agent chooses, so a short or guessable value (a PIN, a dictionary password) can be found offline from one result; an `auto` rule allows it without asking, within the rate limits. §10.11 does not say so. **h.** §11.10.9 has no capability for the ways to use a secret, so an app cannot tell a vault that refuses reveals from one that answers `item.get` without asking (decision 17). **i.** Whether `share.rule.set{dry_run: true}` for an agent subject needs the unlock window (vettid-vault answers it without) | **One small spec PR** for a–d and f–i: `device.pending.list` (pairings with `sas`, access requests, approvals with `body` and `flags`), and until then the `device.pair.pending` feed item's `ref` = the `pairing_id` (so a lost pairing can be rejected) and its name; `device_id` in the approval's answer (vettid-vault already records it on the `device.paired` feed item, which the app uses meanwhile); `not_found` for an ended one; the `kind` and `state` values; the table fixed; g stated in §10.11 with the advice to share only long random values; the capability `item_ways`; dry runs need no window. e stays (search by name works). The app works as written above until then |
| 15 | `item.run` and `item.proxy` asks before AA8 | (a) deny-only with "Update VettID"; (b) hide | **(a)**, as 10. (0.1.137; card GC #16365) **Until the app version with AA8 only** (card #16366): from that version, AA8 ("Approvals for runs, proxies and reveals") shows them with Approve and Deny, and keeps Deny only for what it cannot show in full (its "Fail closed" list) |
| 16 | Channel for an agent paused or asking too often | (a) Security alarms; (b) Vault activity (today) | **(a)**: both mean an agent misbehaves. §4 Notification modes, 7 (the mapping) is changed with it |
| 17 | The vault without the ways to use a secret (AGENT-PLAN AV9 not started): today's staging vault answers an included item's `item.get` within the rule's limits without asking, so every agent rule hands values to the agent's app once an item is included: an `auto` rule at once, an `ask` rule after the member allows the item; the app cannot tell which vault it has (14h) | (a) the A6 checklist, or only its `auto` step, waits until AV9 is in a staging release; (b) the app hides `auto` until it knows the vault has the ways; (c) the history warning on every agent rule until then; (d) the capability `item_ways` in §11.10.9, listed by the release that ships AV9 | **(d) with (b) and (c), and (a) for the `auto` step**: the app offers **Include tagged items automatically** only when the vault lists `item_ways`; without it, every agent rule is ask-only and its editor and row carry "On this vault, the agent may receive the values of the items it uses, and its app may keep them in its history."; A6's `auto` step runs once AV9 is on staging |
| 18 | Show `item.use`'s data in the approval | (a) show it, decoded (text when printable, else hex); (b) show only the item and field | **(a)**: the data is what the agent has the vault compute over the secret; seeing it lets the member notice a guessing attempt or a stranger's challenge |

### A vault being deleted (0.1.54)

*Approved by the owner (2026-10-20), with the behaviour and texts as
written, including the 10-minute bound. The decision (show "being
deleted" at once) is the owner's, of 2026-10-20 (vettid.org #356).*

**Why.** In a deletion the vault sends `device.unlinked{reason:
"vault_deleted"}` in step 1 of VAULT-MESSAGING §12.5 "Order", erases
in step 4 and reports `deleted` in step 5. Only then does the member
API read the vault as gone: from MEMBER-API 2.11.0 a `deleted` row
answers the app key `410 vault_deleted`, and later the row itself is
removed, with a record that answers the same for 90 days (MEMBER-API
"Vault deletion", What a phone is told; `{vault: null}` is the
portal's answer, never the app's). Until
step 5 `GET /api/vault/status` still lists the vault, and reads
`unlocked` while a lease is unexpired (MEMBER-API "`state` and the
lease"). An app that re-reads the status once at the event can stay on
the open vault for a vault that can never run again. It shows most
when a `vault.delete` waited in a locked vault's mailbox and applied at
the next unlock.

**What the app does on `device.unlinked{vault_deleted}`.** The event
comes from the vault over its session, so it is trusted as it is: from
step 1 the vault is marked `deleting` and never opens again. The `{}`
answer to this phone's own `vault.delete` counts the same (VAULT-MESSAGING
0.57.0 §12.5 "What a phone does": the vault's own sealed word, signal
(a)); the app enters this state on whichever comes first.

1. **At once, over every screen**: the app closes the open vault (the
   shell, the drawer, every vault screen and dialog, a release update
   or an operation in progress) and shows **"Your vault is being
   deleted"**. It drops the PIN and anything else of the vault it holds
   in memory, sends nothing more to the vault, stops reading the vault's
   messages and removes its posted notifications for this vault. It
   keeps the app key and the device keys until the vault is gone (point 3): it needs
   the app key to read `GET /api/vault/status`.
2. **The marker.** In the same step it stores, with the app's
   settings, the non-secret marker `deleting {vault_id, since, until}`
   (`since`: when the event arrived; `until`: the bound below). A new
   process that finds the marker starts in "being deleted", before it
   reads anything, never on the unlock screen or the open vault.
3. **Waiting for the row.** It re-reads `GET /api/vault/status` at 5,
   15, 45 and 105 s after the event, then every 60 s after the previous
   read, and at every start and return to the foreground, until
   `until`; after `until` only at a start, a return to the foreground
   and **Check again** (0.1.77, as Android #192). **The bound** `until` is 10 minutes after
   `since`, or, when this phone sent the `vault.delete` and its `exp` is
   later, that `exp` plus 2 minutes (as the app bounds its re-check of
   an unanswered `vault.delete`); it is not divided by the staging time
   scale. **The rule** (owner decisions of
   2026-10-24, VAULT-MESSAGING 0.57.0 §12.5 "What a phone does"): the
   vault counts as gone only when the status answers **`410
   vault_deleted`** or **`410 account_deleted`** to the app key
   (signal (b), MEMBER-API 2.11.0). With the event (signal (a)) and that
   answer, the app erases at once: it forgets the vault's keys and
   local data, deletes the marker and moves to "no vault" (onboarding
   with a setup code), with the one-time notice below. Everything else
   is **"could not tell"**, erases nothing and keeps the state and the
   marker: **unconfirmed** for the vault still listed (whatever its
   `state`), `{vault: null}`, any `401` and a `403`; **unreachable** for
   a network fault, a `5xx`, a `429` and a timeout (0.1.77, as Android #192,
   which shows the two apart). A `401` and `{vault: null}` are **no
   longer** signs that the vault is gone (until 0.1.77 they were).
4. **After the bound.** If the vault is still listed at `until`, the
   screen changes to the neutral "still finishing" text below
   ((0.1.131) on its own timer at `until`, without waiting for a read:
   a read in flight then does not hold it back, and from `until` on
   every read (a start, a return to the foreground, Check again) shows
   it first; a read that then finds the vault gone moves on as in point
   3), with
   **Check again** (a re-read now, whose result is shown as
   unconfirmed, unreachable or gone; behaviour and texts as Android
   #192). The
   app also re-reads at every start and return to the foreground. It
   stays there, with the marker, until the vault is gone. Nothing in
   this state starts a new timer or a new bound. A deletion that stops
   between steps 1 and 5 of §12.5 leaves the vault listed until
   something else finishes it (the member API's resume, VAULT-MESSAGING
   0.51.0), and the app keeps this behaviour. (0.1.77) From the bound on,
   the screen also offers **Remove from this phone**, behind a
   confirmation the member gives (texts: Android #192); confirmed, the app erases as in point 3,
   with the same one-time notice. Without the confirmation nothing is
   erased, however long the state lasts.
5. **(0.1.77) The member API's answer alone.** A `410 vault_deleted` or
   `410 account_deleted` to any request the app signs, without the
   vault's own word (no event, no `{}` to this phone's `vault.delete`),
   is signal (b) alone. It rests on the vault row's `state`, which the
   host writes and which the app does not trust by itself (or, for
   `account_deleted`, on the account deletion), and the answer is
   protected by TLS only (the request is what the app key authenticates).
   The app closes the vault's screens and shows **"Your vault was
   deleted"** (texts: Android #192), with **Check again** and **Open the
   account site**; it stores the marker `deleted_api {vault_id, since,
   until, code}` (`since`: the first `410`; `until`: `since` + 10
   minutes, not divided by the staging time scale) so that a restart
   reopens there. Unlike point 1 it keeps the vault's keys and its
   device session, and **tries to reach its vault**: it keeps collecting
   its own relay mailbox, where the vault delivers
   `device.unlinked{vault_deleted}` to every owner device (VAULT-MESSAGING
   §12.5 step 1), so the vault's word can still arrive there. It reads the
   status and collects the mailbox on point 3's schedule (5, 15, 45 and
   105 s after `since`, then every 60 s until `until`; after it, at a
   start, a return to the foreground and Check again). **Owner decision
   (2026-10-24): the same bound as point 4.** Before `until` nothing
   erases and **Remove from this phone** is not offered, and (0.1.131;
   owner decision 2026-11-15) the text says from what time it will be:
   `until` rounded up to the whole minute, so never a minute before it,
   in the phone's own time format ("If your vault doesn't confirm it by
   {time}, you can remove VettID from this phone here."); with no known
   `until` it names no time. It never names a removal the screen does
   not offer yet. From `until` it is offered at once, as point 4 shows
   "still finishing" (without waiting for a read), behind the same
   confirmation, and confirmed erases as in
   point 3. If the event arrives (signal (a)) while a `410` stands, the
   app erases at once as in point 3. A later status that lists the vault
   again (a `200` with the vault) removes the marker and returns to the
   unlock screen; any other answer keeps the screen.

**What the member can do there.** Nothing that changes the vault or
this phone's keys: no unlock, no PIN, no update, no daily check, no
cancel (a deletion that has reached step 1 cannot be cancelled; the
portal's start-over cancel applies only before it, MEMBER-API "Vault
deletion: start over"). The screen offers **Open the account site**
(`https://account.vettid.org`, staging
`https://account.staging.vettid.org`), where the member gets a setup
code for a new vault once the deletion is done and finds how to contact
VettID; and, after the bound, **Check again** and (0.1.77) **Remove
from this phone**, confirmed. The app lock still applies, and also
guards the confirmation.

**What it is not.** The status's `deletion` (a start-over that is
`pending` or `executing`) keeps the "Pending deletion" banner (§4
table) until the event or the status says otherwise; it does not open
this state by itself.

**Texts.**

| Where | Id | Text |
|---|---|---|
| The state, while waiting | `vault_deleting_title`, `vault_deleting_body` | "Your vault is being deleted" / "VettID is erasing everything in your vault. This usually takes a few minutes. Nothing in it can be opened or restored. You will get an email when it is done." |
| The state, after the bound | `vault_deleting_slow_title`, `vault_deleting_slow_body` | "Still finishing" / "Your vault can no longer be opened, but VettID has not finished deleting it yet. Check back later." Action: **Check again** |
| Check again, still listed | `vault_deleting_still` | "Not finished yet. Try again later." |
| Check again, not reachable | `vault_deleting_unreachable` | "VettID couldn't be reached. Check your connection and try again." |
| Both | `vault_deleting_account_site` | **Open the account site** |
| "No vault", once, after this state | `vault_deleted_notice` | "Your vault was deleted. To start again, get a setup code on the account site." |
| 0.1.77: Remove from this phone and its confirmation, "Your vault was deleted" (point 5), the unconfirmed and unreachable results, and Check again | — | See Android #192 (merged 2026-10-24; texts approved by the owner 2026-10-24) and #194 (merged 2026-10-25; texts approved by the owner 2026-10-25); the ids and wording are those of the app's string catalog, and the Check again rows above are superseded by them where they differ |

The progress indicator while waiting has no percentage. The title is a
polite live region for screen readers.

**Tests.** The event while the vault is open, while a release update
or an operation runs, and with the app in the background: the open
vault closes at once, the PIN is dropped, nothing more is sent; the
status still listing the vault as `unlocked`, then `locked`, then
`410 vault_deleted`: "no vault" (the erase) only after the `410`, and
only with the event or the `{}` (0.1.77:
`410 account_deleted` the same); `401`, `{vault: null}`,
`403`, `429`, `5xx` and a timeout in this state erase nothing and keep
the state and the marker, shown as unconfirmed (`{vault: null}`,
`401`, `403`) or unreachable (network, `5xx`, `429`, timeout); the reads
at 5, 15, 45 and 105 s and then every 60 s until the bound, none after
it but at a start, a return to the foreground and Check again, and the
bound not scaled on staging; the `{}` to this phone's own `vault.delete`
enters the state as the event does; the bound from `since` and from a
later `vault.delete` `exp`; the "still finishing" text at the bound,
Check again, the vault gone later (at a start, a return to the
foreground and Check again); Remove from this phone offered only from
the bound, cancelled (nothing erased) and confirmed (erased, the
notice); a `410` with no event: "Your vault was deleted", the status
and the mailbox read on the schedule, Remove not offered before
`since` + 10 minutes and offered (confirmed) from then, nothing erased
until confirmed, the event arriving through the mailbox then erases, the vault
listed again returns to the unlock screen, a restart reopens there;
a `401` with no event changes nothing; a process killed in each phase
restarts in "being deleted" (never on the unlock screen) and continues;
the marker deleted with "no vault" and at a wipe; the one-time notice
shown once.

### The way back to release N after leaving or a restart (0.1.54)

*Approved by the owner (2026-10-20), with the behaviour and texts as
written. The decisions (keep "Return to release N" across leaving the
update screen and a restart, vettid.org #354; wait, retry, then fail
neutrally for point 6) are the owner's, of 2026-10-20.*

**Why.** RELEASE-UPDATES §2 says the app can take the member back "as
long as the move was not yet confirmed", and VAULT-MESSAGING §11.10.4
keeps the move abandonable until release N+1 first opens the vault.
Until now the offer lived only on the update screen, in memory: leaving
the "Release N+1 did not open your vault" screen, or a process killed
after `update: moved`, lost it, although the vault would still accept
the abandonment.

1. **The marker.** When the app takes `update: moved`, it stores, in
   the same write that records the new release (§11.10.6), the
   non-secret marker `move_unconfirmed {vault_id, from: {release,
   pcr0}, to: {release, pcr0}, failed}`, with `failed` false. Release
   numbers and PCR0s are public (the manifest), so the marker is not
   secret; it is kept with the app's other per-vault release records,
   and N's `header_seq` is kept with it (§11.10.6: N's release and
   `header_seq` stay until the move is confirmed or abandoned).
2. **When the new release keeps failing.** `failed` becomes true, and
   is stored, at the first unlock after the move that fails to reach or
   open the vault on N+1 for a reason that is not the member's: N+1 did
   not start (`release_starting` past its waits, `release_unavailable`),
   its instance did not verify, the unlock got no answer or an enclave
   error. A wrong PIN, the backoff and a phone without a connection do
   not set it.
3. **The offer on the unlock screen.** While the marker is stored with
   `failed` true, the unlock screen shows, above the keypad, the notice
   below and the button **Return to release N**, at every start, until
   the marker is cleared. It opens the existing confirmation ("Return
   to release N?"); after **Return**, the unlock screen's PIN is used,
   or the keypad asks for it first. The way back runs as on the update
   screen ("Returning to release N…"): `GET /api/vault/enclave?release=`
   N's PCR0, then the unlock with `release_update.to` = N's PCR0 and
   `to_release` = N, approved like any update, with N's `header_seq`
   (VAULT-MESSAGING §11.10.4, §11.10.5). The update screen keeps its own
   **Return to release N**, now read from the marker, so leaving and
   reopening it keeps the offer too. Before `failed` is set (for
   example after a process killed right after `moved`), the unlock
   screen unlocks as usual; that unlock reaches N+1 and confirms the
   move.
4. **Cleared** (the marker deleted, the offer gone) when:
   - an unlock on N+1 succeeds: N+1 has opened the vault, which
     confirms the move (§11.10.4);
   - the vault says the move is confirmed: the `sync.event` kind
     `vault.release` naming N+1, or N refusing the way back with
     `wrong_release` (the vault is sealed to N+1 for good);
   - the vault says the move is abandoned: `update: abandoned` (the app
     records N as the release it last unlocked into, §11.10.6), or the
     way back opening the vault on N with `update: refused` and code
     `downgrade` (no pending move was left: the move had already been
     abandoned; the app records N as above);
   - N can no longer be reached for it: `410 release_unavailable` for
     `?release=` N's PCR0 (the release ended), or N no longer in the
     trusted manifest;
   - the vault is gone or this phone is wiped.
   A wrong PIN, the backoff, `release_starting`, `vault_busy` and a
   missing connection keep it.
5. **Not cleared by time.** The vault keeps a move abandonable for as
   long as N+1 has not opened it, so the marker has no expiry of its
   own; N's end date (VAULT-RELEASES §3) ends it through point 4.
6. **The unlock routed to release N after `moved`: wait, retry, then
   fail neutrally.** For a short while after `moved` the member API can
   still route the vault to N, until the host records the move
   (§11.10.5). The app then sees a release older than the one it last
   unlocked into and does not send the PIN (§11.10.6). The PIN goes to
   N only when the member chooses **Return to release N**; the rollback
   check is unchanged. When the routed release is the marker's `from`
   (number and PCR0 both), the app does not show the rollback text: it
   keeps the step's progress text, fetches `GET /api/vault/enclave`
   again after 5, 10, 15, 15 and 15 s (about a minute), and sends the
   PIN only once the route names N+1. If it still names N, it reports
   the neutral failure below, sets `failed` (point 2) and offers **Try
   again** and **Return to release N**: going back stays the member's
   choice. Any other older release still gets the rollback text, as
   today.

**Texts.** The confirmation,
the progress and the outcome texts of the way back are the existing
`release_update_return*`, `release_update_returning_title`,
`release_update_step_return` and `release_update_abandoned_*`.

| Where | Id | Text |
|---|---|---|
| Unlock screen, while the marker has `failed` | `unlock_move_unconfirmed` | "Your vault moved to release N+1 and has not opened there yet. You can try again with your PIN, or return to release N." Action: **Return to release N** |
| Update screen and unlock screen, still routed to N after the retries (point 6) | `release_update_route_pending` | "Your vault moved to release N+1, but VettID is not ready to open it there yet. Try again in a minute." Actions: **Try again**, **Return to release N** |
| The way back, the move was already confirmed (`wrong_release`) | `release_update_return_confirmed` | "Release N+1 has already opened your vault, so it can't go back to release N. Unlock it with your PIN." |
| The way back, N no longer available (`410`) | `release_update_return_unavailable` | "Release N is no longer available, so your vault can't go back to it. Try again with your PIN, or contact VettID." |
| The way back, the move had already been abandoned (`refused` `downgrade` on N) | `release_update_abandoned_*` (existing) | "Back on release N" / "Your vault runs release N again and is open. You can update to release N+1 later." |

**Tests.** `moved`, then the process killed before the second unlock:
the next unlock reaches N+1 and clears the marker; `moved`, then N+1
failing (each failure of point 2), then leaving the update screen and
then a restart: the unlock screen offers the way back, which abandons
(the fake vault's `update: abandoned`), records N and clears the
marker; a wrong PIN and the backoff on N+1 neither set `failed` nor
clear it; `wrong_release`, `410` and the `vault.release` sync event
clear it with their texts; the way back answered `refused`
`downgrade` with the vault open on N; (point 6) a route naming N for two
fetches then N+1 sends the PIN only to N+1; a route naming N for
every fetch gives the neutral failure with both actions and never
sends the PIN to N; a route naming an older release that is not the
marker's `from` gives the rollback text.

### Vault error codes the app does not map (0.1.57)

*The decision (no generic "Something went wrong. Try again." for a
vault error code the app does not map) is the owner's, of 2026-10-20.
Approved by the owner (2026-10-20), with the behaviour and texts as
written.*

**Why.** `VaultManager.opFailure` turns the vault's error codes into a
`FailureKind`, and every code it does not list becomes `OTHER`, which
the screens show as "Something went wrong. Try again." A phone whose
vault was recovered to another phone that never finished failed its
daily check with that text every time: the vault most likely answered
`credential_required` (VAULT-MESSAGING §10.1, 0.51.2) before the PIN
was tested, and trying again could never help. Neither the member nor VettID could tell what
had happened.

**The codes.** What the vault can answer to the owner-facing requests
the app sends (the daily check `vault.owner-check`, `credential.unlock`,
`.rotate`, `.password.change`, `.reset`, `.get`, `.ack`, `.version`,
`.utk.get`, `pin.change`, `vault.secret.renew`, `account.name.set`,
`device.transfer.*`, `vault.delete`, `settings.set`), read from the
vault's code and checked against VAULT-MESSAGING §10.1:

| Code | Where it comes from | Handling |
|---|---|---|
| `bad_pin`, `bad_password`, `backoff`, `credential_frozen`, `rotation_required`, `not_found`, `unsupported_type`, `limit`, `stale_credential`, `utk_invalid`, `owner_check_required`, `busy`, `retry`, `counter_unavailable`, `weak_password` | §10.1 | Mapped already; unchanged |
| `credential_required` | Every request but §3.5.7's few types, when the vault has no credential or a credential but no holder; answered before any handler, so no PIN or password was tested | **New**: "This phone can't use your vault" (1) |
| `forbidden` | A holder-only type (§3.5.9: the daily check, `pin.change`, `vault.secret.renew`, `account.name.set`, `credential.get`, `.ack`, `.reset`, `device.transfer.create`, `.reject`, `vault.delete`) from an app that is not the holder; any type but the recovery path from a phone in a recovery | **New** outside an unresolved change: "Your vault moved to a new phone" (3) |
| `too_soon` (`account.name.set`), `exists` (`device.transfer.create`), `signer_unconfirmed` (`device.transfer.approve`) | §10.1, §6.7.1, §10.8 | Mapped by their screens already; elsewhere (2) |
| `bad_request`, `internal`, `relay_error`, `unavailable` | A malformed request (an app fault), a vault fault, a relay failure inside the vault, a missing part | (2) |
| `session_required`, `denied`, `approval_timeout` | Desktops and agents only | Never sent to the app; (2) if they are |
| Any code not in this list, including codes of later releases | | (2) |

**(1) `credential_required` on an owner-facing request.** A full screen,
not a message on the screen that sent the request: while the vault has
no holder it refuses every request of this phone but §3.5.7's few types,
so a message on the daily check screen would only move to the next
screen. The screen is reached from any screen whose request was answered
`credential_required`, except while an unresolved change is being
decided (that keeps its own rules). It is a vault answer and **not a
proof for `HolderPolicy`**: nothing is erased, the keys and local state
stay, and §11.14.10's proofs for an erase are unchanged. The app keeps
the vault's session; **Try again** resends the request that failed (the
daily check asks for the PIN and the password again; nothing was
counted). **Lock vault** sends `vault.lock` (allowed without a holder)
and returns to the unlock screen.

| Id | Text (approved by the owner (2026-10-20)) |
|---|---|
| `vault_credential_required_title` | "This phone can't use your vault" |
| `vault_credential_required_body` | "Your vault does not count this phone as the one that holds its credential, so it refused the request. Nothing was disclosed, and your PIN and password were not checked. This usually means a recovery of your vault was started and has not finished. If you recovered your vault on another phone, open VettID on that phone and unlock it to finish. Otherwise, start a recovery on the account site: it takes one to three days, and you need your PIN and your password. If another phone of yours now opens your vault, use 'Move to a new phone' there instead." |
| Actions | **Try again**, **Lock vault** |

**(2) Every other code the app does not map.** The text names the code:

| Id | Text (approved by the owner (2026-10-20)) |
|---|---|
| `error_vault_code` | "Something went wrong (code: {code}). Try again. If it keeps happening, contact VettID and give this code." |

- `{code}` is only the error response's `code`, shown when it matches
  `[a-z0-9_]{1,40}`; any other value shows as `unknown`. Never the
  response's `message` or body, an id, a name, a version or anything
  else. Error codes are not secret (VAULT-MESSAGING §10.1, 0.51.2).
- It replaces the generic text wherever a vault error response is the
  failure: `VaultFailure` keeps the code it already carries, and
  `FailureKind.OTHER` with a code shows this text. A screen with its
  own text for a code (the name change's `too_soon`, the transfer's
  `exists`, an item's `bad_request`) keeps it.
- Failures that are not a vault answer (network, relay, member API,
  host, an answer that does not open, no answer) keep their own texts;
  they have no vault code.

**(3) `forbidden` from the vault.** During an unresolved change or reset
it keeps its 0.1.55 meaning ("Another phone became the holder": the
change ends, the existing "Your vault moved to a new phone" notice). On
any other holder-only request it also means "this phone is not the
holder": the vault refuses those types to every app but the holder
(§3.5.9), and an app can send every owner type, so for the app there is
no other cause. The app then shows, on the screen that sent the
request:

| Id | Text (approved by the owner (2026-10-20)) |
|---|---|
| `vault_not_holder` | Title: the existing "Your vault moved to a new phone" (`data_feed_device_replaced`). Body: "Another phone now holds your vault's credential, so this phone can't do this. Nothing was disclosed. Use VettID on the phone that holds it now. If you no longer have that phone, start a recovery on the account site." |

As in 0.1.55, only the vault's own answer counts (an error response
opened under the device's session with the vault, answering that
request's id), and it is not a proof for `HolderPolicy`: nothing is
erased until `device.unlinked{transferred}` or `{replaced}`. A
`forbidden` to a request that is not holder-only (removing the app
itself in Devices & agents, for instance) keeps its screen's text, or
(2).

**Tests.**

- `opFailure`/the screen mapping, one case per code of the table: every
  mapped code keeps its kind; `credential_required` gives the new
  screen from the daily check, a PIN change, a name change and a
  credential unlock; `forbidden` on the daily check and on
  `pin.change` gives `vault_not_holder`, and during an unresolved change
  still ends the change with the 0.1.55 notice; `bad_request`,
  `internal`, `relay_error`, `unavailable`, `session_required` and an
  invented `some_new_code` give `error_vault_code` with that code.
- The code's check: `Internal`, a code with a space, a code of 41
  characters and an empty code show `unknown`; a `message` and a body
  in the response never appear in the text.
- No erase: after `credential_required` and after `forbidden` the keys,
  `account.bin` and the vault's local data are unchanged, and the
  unlock screen still opens the vault.
- **Try again** after `credential_required` resends; a fake vault that
  gains a holder in between answers `ok`. **Lock vault** sends
  `vault.lock`.
- A transport error, a timeout, an HTTP 403 and a `forbidden` from the
  relay or the host keep their texts, never `error_vault_code` or the
  new screens.
### One-time keys and a vault without a holder (0.1.58)

*The decisions are the owner's, of 2026-10-20 (VAULT-MESSAGING 0.52.0).
Approved by the owner (2026-10-20).*

**Why.** A phone whose daily checks were refused before the key was
spent ran out of keys for good. The app drops a one-time key (UTK) from
its pool when it sends the request that presents it; the vault kept the
UTK when it refused the request before its spend (the holder check, the
clone alarm, the checks before the handler). The vault's pool for the
phone filled with UTKs the phone no longer had, and once it held 20,
`credential.utk.get` returned none: every credential request failed
with no UTK. From VAULT-MESSAGING 0.52.0 the vault spends a presented
UTK before any check (§3.5.4 "Using a UTK").

1. **A UTK is spent when it is sent.** The app removes a UTK from its
   pool when it sends the request that presents it, as it does now, and
   never puts it back, whatever the answer: a refusal spends it too. A
   retransmission of the same request (the same inner id) carries the
   same UTK; any new attempt, **Try again** included, takes a fresh one.
   A UTK that never left the phone (the request was not sent) stays in
   the pool.
   - **`signer_unconfirmed`** (§7, the transfer confirmation): the UTK
     of that attempt is spent; the approval is sent again with a fresh
     one. The text stays as it is ("Nothing was counted…": the PIN and
     password were not tested). This replaces 0.1.37's "The one-time
     key of that attempt goes back to the pool"; no other answer puts a
     UTK back.
2. **Resync.** When `credential.utk.get` returns no UTKs while the app's
   own pool is empty, the app sends `credential.utk.get{"resync": true}`
   **once** and keeps the 20 UTKs it returns. If that also fails, the
   app does not resync again for that request and shows the failure with
   its code, `error_vault_code` (§4 "Vault error codes the app does not
   map", (2)): the vault's code for an error answer (`too_soon` within
   10 minutes of the last resync, scaled on staging), or `utk_empty`
   when the answer was again an empty list. A `credential.utk.get` that
   returns no UTKs while the app still holds some is not a reason to
   resync.
3. **`no_holder`.** `credential_required` with body `{"reason":
   "no_holder"}` (the vault has a credential but no holder) shows the
   full screen "This phone can't use your vault" (§4 "Vault error codes
   the app does not map", (1)), with its texts and actions, from any
   screen; a `credential_required` without a reason is handled as that
   section says. From 0.52.0 the vault answers `credential_required
   {no_holder}` to the holder-only types too, and `forbidden` to a
   holder-only type means only "another live app holds the credential",
   so that section's text (3), `vault_not_holder`, is accurate as
   written. Neither is a proof for `HolderPolicy`: nothing is erased.

**Tests.**

- A fake vault that refuses with `forbidden`, `credential_required`,
  `owner_check_required`, `credential_frozen`, `rotation_required` and
  `signer_unconfirmed`: the app's pool is one UTK smaller after each,
  and the next attempt presents another `utk_id`; a retransmission of
  the same request presents the same one.
- An empty `credential.utk.get` with an empty pool: exactly one
  `{"resync": true}`, and the pool holds the 20 returned UTKs. A resync
  answered `too_soon`, or answered with an empty list: no second
  resync, and `error_vault_code` with `too_soon` or `utk_empty`. An
  empty `credential.utk.get` while the pool still holds UTKs: no
  resync.
- `credential_required{reason: "no_holder"}` on the daily check, a PIN
  change and a credential unlock gives "This phone can't use your
  vault"; `forbidden` on the daily check gives `vault_not_holder`; the
  keys, `account.bin` and the vault's local data are unchanged after
  both.

### The descriptor's clock allowance (0.1.59)

*The decision is the owner's, of 2026-10-20 (VAULT-MESSAGING 0.53.0
§11.2 "Lifetime and clock allowance"). Approved by the owner
(2026-10-20); wording to be confirmed.*

**Why.** The enclave writes its ETK descriptor's `not_after` from its
own clock (+ 24 h); the attestation document's timestamp comes from the
Nitro Secure Module a moment later, by a clock that can differ by a
second or more. The app allowed `not_after` at most 24 h + 1 s after
that timestamp (`EnclaveVerifier`, `MAX_DESCRIPTOR_LIFE`). An
attestation timestamp about a second behind the enclave's clock put a
valid descriptor just past the limit, and the app refused every unlock
into that instance ("software could not be verified", failing safe)
until its key rotated.

1. **The allowance.** `EnclaveVerifier.verifyEnclave` refuses a
   descriptor whose `not_after` is more than **24 h + 5 min** after the
   attestation document's timestamp (`MAX_DESCRIPTOR_LIFE` =
   `Duration.ofHours(24).plusMinutes(5)`). This is the only comparison
   between the descriptor's times and the attestation's; nothing else
   uses the 1 s.
2. **Everything else is unchanged**: `not_after` must still be after the
   phone's current time; the chain to the Nitro root, PCR0–PCR2 against
   the signed manifest (an `active` entry to enroll), no debug PCRs,
   `release` = PCR0, `user_data` over the exact descriptor bytes, and
   the attestation's 26 h age with its 5 min skew
   (`MAX_ATTESTATION_AGE`, `ATTESTATION_SKEW`); `verifyEnrolled` is
   untouched. The refusal stays `AttestationException.Stale` with the
   same text.
3. **Why it is safe.** A few minutes on a key that lives 24 hours adds
   no meaningful exposure, and the checks that make a descriptor
   trustworthy (signature and chain, PCRs, `user_data`) are untouched;
   `not_after` is inside the attested bytes, so a host cannot stretch
   it.
4. **Order.** This ships in the app without waiting for a vault
   release. From staging release 21 the enclave sets `not_after` at
   most 24 h − 60 s after its own clock, so a correct vault never sits
   at the limit; the app accepts descriptors from releases before and
   after that change.

**Tests.**

- With an attestation timestamp that has milliseconds, a descriptor
  whose `not_after` (whole seconds) is 24 h + 1.178 s after it (the
  case that was refused), 24 h + 60 s after it, and exactly 24 h +
  5 min after it verifies; 24 h + 5 min + 1 ms after it is refused
  `Stale`; the 25 h descriptor of `ManifestTest` is still refused.
- A descriptor whose `not_after` is not after `now` is still refused,
  with no allowance.

### Items: phone values and the tag preview (0.1.65)

*Approved by the owner (2026-10-22).*

**Phone values.** The stored form is VAULT-MESSAGING §10.7 "Phone
values" (0.55.0), one form for both apps. Android changes
`PhoneInput.stored`: the extension is dropped; then a number that
parses as a possible number (`isPossibleNumberWithReason` returns
`IS_POSSIBLE`, not `IS_POSSIBLE_LOCAL_ONLY`) is stored in **E.164** (`+442079460958`); any
other value is stored as `PhoneInput.raw` (a `+` typed before the first
digit, then all its digits: no cut to 15, `MAX_DIGITS` goes; the library
decides what is possible, so an `IS_POSSIBLE` number is E.164 however
long, and only `TOO_LONG` or another non-possible result lands here;
the edit text, extension marker included, is at most 32 characters (a
MUST for every writer); no digit left: `""`). "Check this
number" (`doubtful`) shows whenever `isValidNumber` is false, whether
the value is stored as E.164 or as raw, and never blocks. The metadata
of libphonenumber is not pinned: the app follows the current release,
since validity can change with it. The region is the one `PhoneInput.region`
finds (network, then SIM, then locale). `display`, `doubtful` and the
as-you-type mask are unchanged and are display only. A value stored in
the spaced international form by 0.1.20 to 0.1.64 is read and shown as
before, and stored in the new form only when the member next edits and
saves that field (no bulk migration). Tests: E.164 for a possible number
(with and without a `+`, in the phone's region), the raw form for a
number that does not parse, a local-only number (`IS_POSSIBLE_LOCAL_ONLY`)
gets the fallback form, in region DE
"+49 12345678901234" stores "+4912345678901234" (E.164, with the hint:
not valid), "012345678901234" stores "+4912345678901234" with the hint,
"+491234567890123456" (`TOO_LONG`) stores "+491234567890123456" (the
fallback, all its digits) with the hint, US "555 555 5555" and IL
"054-123-4567" show the hint (and are stored as E.164 when
`IS_POSSIBLE`),
`""` for text without a digit, no stored value contains a space or
punctuation, and a spaced stored value is shown and is not rewritten
until the field is edited and saved.

**Extensions.** The markers `x`, `ext` (with an optional `.`), `;ext=`,
`#` and `,` are found case-insensitively, and only where at least one
digit comes before them, in the text as typed or pasted, before
`FieldInput.phone` filters characters (which today drops `x`, `#`, `,`
and `;` per keystroke: the filter keeps the marker and what follows in
the edit text, exactly as typed, until save, and `stored` drops them, so
the note can show). Extension digits are never glued onto the number.
`PhoneInput.raw` keeps a `+` that comes before the first digit, not
only one that starts the text. While a marker is present the field
shows `items_phone_extension_note`: "Extensions aren't saved; add it to
the item's notes." Tests (each the full input, then what is stored):
- "+44 20 7946 0958 x123", "+44 20 7946 0958 X123", "+44 20 7946 0958
  ext. 123", "+44 20 7946 0958;ext=123", "+44 20 7946 0958,123" and
  "+44 20 7946 0958 #123" store `+442079460958`;
- "Fax: +44 20 7946 0958" holds no extension (no digit comes before the
  `x`) and stores `+442079460958`;
- in region US, "Text 555 0100" holds no extension and stores
  `5550100` (a local-only number, so the fallback form);
- in region US, a bare "#123" holds no extension and stores `123`;
- in region US, an unparsed "123 ext 4" stores `123`;
- the note shows only while a marker is present, and the marker stays
  in the edit text, exactly as typed, until save.

**Canonical forms of the other kinds (VAULT-MESSAGING §10.7).** Applied
on save, by `FieldInput` / `ItemChecks`, only to a field the member
edited or created: an untouched field is sent exactly as stored, a
secret value never revealed included, and an older value is stored in
the new form only when its field is next edited and saved. Case
mapping is ASCII only; white space is the Unicode `White_Space`
property. `number`: as typed, trimmed, a single leading `+` dropped (tests:
"007" stays "007", " 1.0 " becomes "1.0", "+5" becomes "5", "-0" stays
"-0", "0.50" stays "0.50", "+-5" becomes "-5"; "5." and "++5" stay
refused by the grammar with the existing message). The number input
filter, not the canonical function, turns a leading ".5" into "0.5" and
a decimal comma into a point while the member types ("1,5" shows
"1.5", ".5" shows "0.5", "1,000" shows "1.000", which is visible to the
member while typing and accepted; tests). `date`: the stored value's form; a
field with no stored value at hand (a new or empty field) takes `YYYY-MM`
when its template carries `"format": "month"`, else `YYYY-MM-DD`; a
month-only value typed into a day field is accepted as `YYYY-MM`; the
app never invents or drops a day (tests: a stored `2031-04` field with
no hint stays `YYYY-MM`; a new month field is `YYYY-MM`; a new plain
date is `YYYY-MM-DD`; in a month field, a full date typed or pasted is
refused with `items_rule_month`, never stored and never truncated, and
a day field keeps `items_rule_date`). New text, beside the other
`items_rule_*` strings of `feature/items`: `items_rule_month`, "Enter a
month and year, such as 2033-05", shown for any invalid value in a
month field (a stored `YYYY-MM`, or a new or empty field whose template
has `"format": "month"`). `email`: trimmed, domain lower-cased. `url`:
trimmed; a text matching `^[A-Za-z][A-Za-z0-9+.-]*://` keeps its
scheme and host lower-cased (the host after `userinfo@`, before
`:port`; a bracketed IPv6 literal is the host as a whole, lower-cased,
the port after the `]`), the rest as typed (`HTTP://Example.com/A` to
`http://example.com/A`, `HTTP://[2001:DB8::1]:8080/A` to
`http://[2001:db8::1]:8080/A`); `MAILTO:a@b.c`, `tel:` and `sms:` keep
their form with the scheme lower-cased (`Mailto:a@b.c` to
`mailto:a@b.c`); a text with no `/` before its first `:`, whose scheme
part has no `.` and which is not followed by one or more digits and
nothing else (a port) keeps its scheme with the scheme lower-cased
(`urn:isbn:1`, `bitcoin:bc1qxyz`, `geo:1,2`, `foo:` and `tel:5550100`
are kept; `C:\path` becomes `c:\path`); the rules apply in this order,
first match wins; anything else gets `https://` and a lower-cased host
(`user@Host:22` to `https://user@host:22`, `localhost:8080/x` to `https://localhost:8080/x`,
`Example.com:443/A` to `https://example.com:443/A`, `Example.com/A` to
`https://example.com/A`). `otp`: a bare secret becomes
`otpauth://totp/<label>?secret=…&algorithm=SHA1&digits=6&period=30`,
the label the field's label in UTF-8 with every byte but
`A-Za-z0-9-._~` as upper-case `%XX` (a label is 1–64 bytes, so never
empty), the secret upper-case, without spaces or padding; a URI keeps
its parameters and has its secret canonical. `address`: `street`,
`street2`, `city`, `region` and `postal_code` trimmed and collapsed,
`postal_code` upper-case, empty members left out. `text`: trimmed;
`password` and `multiline` never trimmed; an item's `name` and a
field's `label` trimmed at both ends, `notes` as typed. Every canonical
result is checked against the §10.7 table and the item's size limits
and the save is refused with the existing message if it fails (the
phone fallback always passes). Tests: each example above, that every
canonical result passes the §10.7 check, that canonicalising twice
changes nothing, that an untouched field is sent byte for byte as
stored, and that an older stored value is shown unchanged and not
rewritten until edited and saved.

**The tag preview (§10.8).** In the rename and merge preview, the
shares beyond the entries listed are not counted as asked. The
preview counts as asked the `ask` entries listed and the `auto` entries
that carry `ask_rule_id`, and adds "N more may be shared"
(`items_share_preview_more`, a plural string, when `shares_total`
exceeds the entries listed): one "%1$d more may be shared.", other
"%1$d more may be shared." (with the full stop; 0.1.66).

### The member's own profile (0.1.61, 0.1.62, 0.1.63)

*Approved by the owner (2026-10-21).*

**Memory only, wiped at lock.** The member's own profile follows the
rule "nothing kept outside an open vault" (§4 Notifications, 10), as
the photo attachments do (§4 "Photo attachments"). The account
snapshot of `account.get` (the first and last name, the full email
address, the membership, the name request) and the shared profile of
`profile.get` (the names, the display name, the profile photo) live in
memory only: never in the account record, Room, a file, DataStore or
`SavedStateHandle`. They are forgotten at lock, on entering the hold
or the due state, at sign-out, at a wipe and when the process ends; an
answer still on its way then is not kept. While the vault is not open,
the top bar, the avatar sheet and the Settings account card show
only the initial tile: no name, no email address (not even the masked
email hint) and no photo. Only the unlock screen shows the masked
hint.
The name and photo return after the unlock (after the passed check, in
the hold or the due state), when `account.get` and `profile.get` are
read again. The bytes of the photo decoded for display are zeroed once
the image is made. The masked email hint, which the unlock screen
shows, stays in the account record; an account record written by an
earlier build that still holds the snapshot or the name request is
written again without them at the next start.

**Drafts.** (0.1.62) What the member has typed or taken on Change
name (the two names, the PIN, the password) and in the shared-profile
editor (an edited display name, a taken photo not yet saved, whose
bytes are zeroed) is cleared at lock and on entering the hold or the
due state. The member types it again after the unlock. (0.1.63) The
names of a request already sent are cleared too: while the vault is not
open, nothing about the request is shown, neither its names nor its
state. After the unlock, the request comes back from the vault with
`account.get`'s `name_request` (its `seq`, the requested names, its
`state` and `reason`, VAULT-MESSAGING §10.8), and an
`account.name.set` answered after the lock, or while held or due, is
not kept.

**Tests.** The snapshot, the name request and the profile are gone
after a lock and after entering the hold or the due state, and come
back with the next read after the unlock; an `account.get` or
`profile.get` answered after the lock, or while held or due, is not
kept; the account record has no field for the snapshot or the name
request, and a record of an earlier build is written again without
them; (0.1.62) while the vault is not open the top bar, the avatar
sheet and the Settings card show neither the names nor the masked
hint; the drafts of Change name and of the shared-profile editor are
cleared at lock and in the hold or the due state, and the pending
photo's bytes are zeroed; (0.1.63) the requested names of a request
already sent are cleared at lock and in the hold or the due state, an
`account.name.set` answered after the lock does not store them again,
and the request comes back from `account.get` after the unlock.

### Advanced security, attestation in detail and the check's progress (0.1.124)

Owner decisions a, GC #8451, #8476 and #8511 (2026-11-11). Both apps, the
same texts; the string names are Android's (the iPhone's keys follow
IOS-PLAN §4.17).

#### Advanced security

Settings → **Security** keeps what a member uses often or needs in a
hurry, in this order:

1. Credential (unchanged);
2. Recovery (unchanged: its screen and its "cancel it now" notice;
   GC #8511);
3. the app lock: on/off and its method (unchanged);
4. **Check now** (unchanged);
5. **Move to a new phone** (unchanged; rare, but looked for here);
6. **Advanced security** (`settings_security_advanced`), glyph
   `Shield`, with `settings_security_advanced_body` under it. It opens
   a screen of that title.

**Advanced security** holds, in this order, each row as it is today
(texts, behavior, confirmations unchanged): the owner-check interval,
the hold switch, the idle lock, the app lock timeout (shown while the
app lock is on), **Attestation**, **New phone secret** (when it
applies) and **Allow screenshots** (moved from App; turning it on
still asks first). A notification or link whose target is one of
these rows ("Settings → Security (the check)" opens the interval row,
"(the hold)" the hold row; the idle lock; New phone secret) opens
Advanced security at that row.

#### Attestation in detail

**Which verification.** The screen shows this phone's last
verification (VAULT-MESSAGING §11.2) of the enclave instance its vault
runs on, the one the app seals to; never an abandoned move's candidate
(release N+1) or anything else it only looked at. The record (each
check's result, the values below and when it was made) is kept as §5
"What the phone keeps" says, and replaced by the next verification of
that instance; a verification that could not be made (the descriptor
or the document not fetched) makes no record.

**At the top**, today's introduction (`settings_attestation_body`)
stays. When there is no record yet: "This phone hasn't verified your
vault's enclave yet. It does at the next unlock."
(`settings_attestation_none`), only **This phone** follows, and "Copy
all" is hidden. When the last verification failed: a notice
"Verification failed" (`settings_attestation_failed_title`), "This
phone couldn't verify your vault's enclave, so it sent it nothing. The
check that failed is marked below." (`settings_attestation_failed_body`).
A verification refused after the last line (10), with every line "Passed", has
the same title with "Every check passed, but this phone refused the
release: <reason>" (`settings_attestation_refused_body`). A
verification refused after the last line with no line "Failed" and one
or more "Not checked" (line 2, in a build whose channel is not pinned;
0.1.153) has the same title with "The checks that ran passed, but this
phone refused the release: <reason>"
(`settings_attestation_refused_unchecked_body`). In both, the reason is
one of its own texts (0.1.125, GC #8641), never the unlock's
error text: not active for an enrollment
(`settings_attestation_refused_not_active`), older than a release this
phone has used (`settings_attestation_refused_older`), a descriptor
naming another instance than the one the request goes to
(`settings_attestation_refused_other_instance`), or a time scale this build
does not accept (`settings_attestation_refused_time_scale`). A removed
release is not a refusal of the phone's: the host answers 410 and
nothing is verified, so nothing is recorded. While the route waits for
a move (ROUTE_PENDING), each route fetched is verified, but a pass that
still names the release moved from is not recorded (nothing is sealed
to it), so the screen keeps the last record with its "as of" time; a
check that fails, or a refusal, meanwhile is recorded at once (an
exception to "Which verification": a failure or refusal is never
hidden, even of a route only looked at).

**Enclave** (`settings_attestation_enclave`, today's "Vault enclave"):

| Row | Value |
|---|---|
| "Environment" | as today |
| "Release" | "Release N · <status>" (`settings_attestation_release_value`), the manifest status (VAULT-MESSAGING §11.10.1) capitalized: "Active", "Deprecated", "Retired" or "Removed", with ", ends <date>" (`settings_attestation_ends`) when the entry has `ends_at` |
| "PCR0", "PCR1", "PCR2" | the full hex, monospaced, wrapped, each with "Copy" (`settings_attestation_copy`; then "Copied", `settings_attestation_copied`), through the clipboard rule of "Copy all" below |
| "Attested at" | the attestation document's timestamp |
| "Valid until" | the descriptor's `not_after` |

On screen, dates and times are in the phone's locale and time zone.

A value is shown plainly only when every check it rests on passed:
the PCRs and "Attested at" on the chain and the hardware signature,
"Valid until" also on "Covers the key this phone encrypts to". If one
of those did not pass, the value is followed by "Not verified"
(`settings_attestation_not_verified`). "Release" (and **Release**
below) is shown only when "Measurements match a signed release"
passed.

**Checks** (`settings_attestation_section_checks`, "Checks", followed
by "as of <time>", `settings_attestation_as_of`): one line per check,
in the order the apps make them, each "Passed"
(`settings_attestation_check_passed`), "Failed"
(`settings_attestation_check_failed`) or "Not checked"
(`settings_attestation_check_not_run`):

| # | Line | What the app verified |
|---|---|---|
| 1 | "Release list signed by VettID" | the release manifest's format, its signature under a key the app pins and its serial not going back (§11.10.1); under it, once this line passed, the key id and the manifest's serial |
| 2 | "Logged publicly" (0.1.151) | the manifest's entry in the release transparency log (§4 "The release log check"); under it "Log index" (shown as the log's host and the index) and, for a Rekor v1 entry, "Logged at" (the entry's integrated time), both of the manifest this verification used |
| 3 | "Certificate chain to the AWS Nitro root" | the document's format (a COSE_Sign1, ES384 and nothing else) and its certificate chain to the root the app pins; under it "Root fingerprint (SHA-256)" (`settings_attestation_root_fingerprint`): the SHA-256 of the root certificate's DER, as AWS publishes it |
| 4 | "Signed by AWS Nitro hardware" | the document's COSE_Sign1 ES384 signature by the chain's leaf |
| 5 | "Covers the key this phone encrypts to" | the descriptor's format, and `user_data` = SHA-256("vettid/vms/2/etk" ‖ descriptor) |
| 6 | "Recent" | the document is less than 26 hours old, and at most 5 minutes ahead of the phone's clock |
| 7 | "Not a debug enclave" | no debug PCRs |
| 8 | "Names its own release" | the descriptor's `release` equals PCR0 |
| 9 | "Within its validity" | `not_after` in the future and at most 24 h + 5 min after the document |
| 10 | "Measurements match a signed release" | PCR0–2 equal to an entry of the manifest (an entry that is not `active` for an enrollment is a refusal after line 10) |

**"Passed" only with a recorded pass; anything not run is "Not
checked".** A check that failed is "Failed" and every later one "Not
checked". A manifest whose signature fails is refused before any
enclave is checked: line 1 "Failed", the rest "Not checked", and the
Enclave section shows only "Environment". (0.1.151) A manifest whose
signature passes but whose log entry fails is refused the same way:
line 1 "Passed", line 2 "Failed", the rest "Not checked", only
"Environment". A record made by a build from before the release log
check shows line 2 "Not checked", never "Passed"; so does one made by a build that never pins the check (`debug`, `devStack`). Each line is read by the
screen reader as "<line>: <state>", and the state is shown in text and
glyph, never by color alone. The root fingerprint, the manifest
keys and the log's trusted root come from the values built into the
app, never from the network.

**Release** (`settings_attestation_section_release`, "Release"):
"Source" (`settings_attestation_source`), the signed tag VAULT-RELEASES names for it
(`release/prod/N`, on staging `release/staging/N`), as a link to that
tag's page in the vettid-vault repository; "Reproducible build"
(`settings_attestation_reproducible`): "Anyone can rebuild this release
from its tag and compare the measurements."
(`settings_attestation_rebuild_body`) with the link "How to rebuild it"
(`settings_attestation_rebuild`) to vettid-vault `docs/RELEASING.md`
at that tag (VAULT-RELEASES §5.2). Both URL patterns are built into
the app.

**This phone** (`settings_attestation_device`, today's "This phone";
the iPhone's "This iPhone", IOS-PLAN §4.17): the rows of today's screen
for the phone's own key (Android: the key attestation level, StrongBox,
verified boot), then "App version" (`settings_attestation_app_version`;
version and build).

**Copy all** (`settings_attestation_copy_all`, "Copy all"; then
"Copied"), at the end: the Enclave, Checks and Release sections as
plain text, as shown, in English, values in full, times in ISO 8601
UTC. **This phone** and the check's time are left out: they identify
the phone. So the copy holds nothing secret and nothing that
identifies the account or the phone. Android: the system clipboard,
marked sensitive (`EXTRA_IS_SENSITIVE`) and cleared after 60 seconds
if the clip is still the app's (§5); iPhone: IOS-PLAN §4.17.

The canary manifest section stays as it is (VettID's test phones only).

#### The owner check's progress

While the vault verifies a submitted owner check (VAULT-MESSAGING
§3.6.5):

- the PIN and the password give way to a centered progress indicator
  and "Checking with your vault…" (`ownercheck_checking`);
- the screen's buttons are hidden, except **Lock vault** where §3.6.5
  offers it (a gated check), which stays enabled throughout: tapping it
  sends `vault.lock` as today, and a check answer that arrives after it
  is dropped;
- the system back gesture (and swipe) is ignored while a check that is
  not gated is in flight (Check now, the hold-off, the interval
  change): the request cannot be taken back. A `vault.lock` that fails
  shows today's notice and retry.

**On a pass:** a green tick and "Check passed" (`ownercheck_passed`),
a light success haptic, held for 1 second (3 seconds while a screen
reader is on; both apps, with no wait on the announcement), then
back to where the check came from:

- **Check now** (Settings): Settings;
- the gated check over the app, and the password-only retry after an
  unlock: the app as it was;
- the hold-off: Advanced security, at the hold row;
- the interval change: Advanced security, at the interval row.

The unlock with the check due (a vault locked and overdue) is the
unlock screen's own and shows no tick; its password-only retry after a
failed check is the owner check, and does.

A pass that still needs presence recorded keeps today's screen. Flows
that are not an owner check (Change name, the credential operations
that ask for the password) show no tick.

**On any other answer:** a wrong PIN or password, a backoff or a
failure goes back to the form with today's messages, the entries
handled as today; "probably locked" goes to today's screen for that
answer.

The screen reader says "Checking with your vault" when the state
starts and "Check passed" on a pass; the tick's meaning is in its
text, not its color.

#### Texts (for the owner's approval)

| Name | Text |
|---|---|
| `settings_security_advanced` | Advanced security |
| `settings_security_advanced_body` | Check interval, idle lock, attestation and more |
| `settings_attestation_none` | This phone hasn't verified your vault's enclave yet. It does at the next unlock. |
| `settings_attestation_failed_title` | Verification failed |
| `settings_attestation_failed_body` | This phone couldn't verify your vault's enclave, so it sent it nothing. The check that failed is marked below. |
| `settings_attestation_enclave` (today's) | Vault enclave |
| `settings_attestation_section_checks` / `_release` | Checks / Release |
| `settings_attestation_device` (today's; iPhone `ios_settings_attestation_device`) | This phone (This iPhone) |
| `settings_attestation_refused_body` | Every check passed, but this phone refused the release: %s |
| `settings_attestation_refused_unchecked_body` (0.1.153) | The checks that ran passed, but this phone refused the release: %s |
| `settings_attestation_refused_not_active` | it isn't offered to new phones. |
| `settings_attestation_refused_older` | it's older than a release this phone has already used. |
| `settings_attestation_refused_other_instance` | your vault's address named a different enclave. |
| `settings_attestation_refused_time_scale` | its time setting is for test builds, not this app. |
| `settings_attestation_release_value` (today's) | Release %1$d · %2$s |
| `settings_attestation_ends` | , ends %s |
| `settings_attestation_root_fingerprint` | Root fingerprint (SHA-256) |
| `settings_attestation_source` | Source |
| `settings_attestation_reproducible` | Reproducible build |
| `settings_attestation_rebuild_body` | Anyone can rebuild this release from its tag and compare the measurements. |
| `settings_attestation_app_version` | App version |
| `settings_attestation_as_of` | as of %s |
| `settings_attestation_check_passed` / `_failed` / `_not_run` | Passed / Failed / Not checked |
| `settings_attestation_not_verified` | Not verified |
| `settings_attestation_copy` / `_copied` / `_copy_all` | Copy / Copied / Copy all |
| `settings_attestation_rebuild` | How to rebuild it |
| the check lines (ten from 0.1.151), the other row labels | as in the tables above |
| `settings_attestation_log_index` / `_logged_at` (0.1.151) | Log index / Logged at |
| `release_log_update_app` (0.1.151) | Update the app to continue. This version can't check VettID's latest release list. |
| `release_log_update_app_link` (0.1.153) | Get the update |
| `release_log_update_app_open_failed` (0.1.153) | Couldn't open %s. Go there from another device or browser. |
| `release_log_failed` (0.1.151) | VettID's release list could not be checked against the public log. Try again. |

The new keys replace today's `settings_attestation_release` ("Last
verified release", now the "Release" row) and `settings_attestation_version`
("Attestation version", now "App version"); the others stay.
| `ownercheck_checking` | Checking with your vault… |
| `ownercheck_passed` | Check passed |

#### Tests

- Security shows its six rows and Advanced security its rows, each
  opening as before; a notification for a moved row opens Advanced
  security at it.
- Attestation: a verification that passed shows every check "Passed",
  except line 2 "Not checked" in a build whose channel is not pinned
  (0.1.153; tested both pinned and unpinned);
  one failed at each check (including the format errors of lines 1, 3
  and 5, a non-ES384 document and a manifest serial going back) shows
  it "Failed" and the later ones "Not checked"; each of the four
  refusals after line 10 shows every line "Passed" with
  `settings_attestation_refused_body`, or, unpinned, line 2 "Not
  checked" with `settings_attestation_refused_unchecked_body` (0.1.153),
  and its own reason text, never the unlock's; a 410 (a removed release) and a
  ROUTE_PENDING whose fetches all passed leave the last record as it
  was, and a failure during the wait is recorded; a failed manifest signature
  shows only line 1 "Failed", without the key id and serial;
  no "Passed" without a recorded pass; the values resting on a failed
  check say "Not verified"; no record shows the empty state; the
  fingerprint and key ids equal the pinned values; "Copy all" holds
  exactly the three sections shown, with no phone row, no check time,
  no email, name or device name, and no App Attest or device key id
  (the manifest key id, shown on line 1, is copied).
- Owner check: the checking state while waiting; **Lock vault**
  enabled and working during it, with a late answer dropped; the back
  gesture ignored during "Check now"; the tick, the hold, the
  announcement and the return on each pass path; the presence-needed
  pass unchanged; each failure back to the form; "probably locked" to
  its screen; the back gesture ignored during each non-gated check.

### Relay-key rotation texts (0.1.127)

Approved by the owner (2026-11-12; VAULT-MESSAGING 0.90.0 §3.4.2). They
show only with a vault release that rotates relay keys. The strings live
in string resources; `<First Last>` is the connection's name as
elsewhere (§4 Notifications).

| Where | When | Text |
|---|---|---|
| The conversation | The connection carries `relay_held` (refetched at `connection.changed`, whose `version` does not change) and is not `stale`. (0.1.157) While it is set, a message of the member's to it with no `delivered` receipt shows "Not confirmed" (below), never as sent, and only while at least one outgoing message is displayed as "Not confirmed" the chat shows this line above the composer | "Waiting to reach <First Last> at their vault's new address." |
| Notifications, History | `connection.stale` (and `connection.event` `stale`) with `reason: "relay_moved"` (VAULT-MESSAGING §3.4.2 RK14) | "<First Last> and your vault both moved to new addresses and couldn't reach each other. Connect again with a new invitation." |
| Notifications, History | `connection.fork_suspected` with `ref` = `relay_revoked` (S9, judged at S1's end, §3.4.2 RK9) | "<connection name> may have connected to an old copy of your vault. Contact <connection name>." |
| Notifications | The hold's 60-day limit (§3.4.2 RK14): `message.not_delivered` | The approved text of VAULT-MESSAGING §8.3, unchanged |
| Notifications | The telling's limit (§3.4.2 RK14): no `relay.mailbox.closed` within 60 days of the vault's follow, `message.delivery_unconfirmed` | The approved text of VAULT-MESSAGING §8.3, unchanged |

When `relay_held` goes and the connection is not `stale`, the messages
show their usual state again.

### Messages on a connection out of reach (0.1.157)

Approved by the owner (2026-12-24, GC #33605). The rule is VAULT-MESSAGING
0.100.30 §10.4 "Messages on a `stale` connection"; this is where the texts
go. Both apps are the same.

- **On the message**, in place of "Sent", while the connection is `stale`
  or has `relay_held` and the message has no `delivered` receipt: "Not
  confirmed". A photo goes by its attachment's state: `preparing` and
  `sending` show it, also with a receipt; `delivered` and `failed` keep
  their own text.
- **In the chat on `stale`**, in place of the composer, only while at
  least one outgoing message is displayed as "Not confirmed": "<First Last> is out of reach. Messages marked "Not
  confirmed" may not have arrived." Without such a message, the usual text
  of a connection that is not active. It is shown instead of the
  `relay_held` line when both apply.
- The feed's "couldn't be delivered" items are never matched to messages
  in the chat: they carry a count and an inner id, not a `message_id`.

### The release log check (0.1.151)

The app trusts a release manifest only if it is in VettID's release
transparency log (VAULT-RELEASES §7.1). The check is normative in
VAULT-MESSAGING §11.10.1 "The release log check". On Android:

- **Pinned values**, per build flavor, beside the manifest keys in
  `core/attestation` (`manifest/ManifestKeys.kt`):
  - `RELEASE_LOG_TRUSTED_ROOT`, a Sigstore TrustedRoot JSON as a raw
    resource (production: Sigstore's public instance; staging: its
    staging instance);
  - `RELEASE_LOG_FROM_SERIAL`, the channel's cutover serial (**1 for
    production**, from the first production build; staging's once it is
    known).

  Never fetched, never overridable in a release build, and changed only
  by an app release.
- **No production build ships without the check.** (0.1.152) The
  Gradle task `:app:checkReleaseLogPinned` fails unless both production
  values are set (the approved TrustedRoot and cutover serial 1), with a
  message naming the missing value. It fails secure: every production
  release variant (`fullRelease` and `fossRelease`) depends on it
  through its `pre<Variant>Build` task, so assembling, bundling or
  installing one (`:app:assembleRelease`, `assembleFossRelease`,
  `bundleFullRelease`) fails while production is unpinned, on a
  developer's machine, in a release procedure and in F-Droid's rebuild
  of a tag alike.
- **The one exception**, until the production values land: a
  non-publishing CI job that tests unsigned APKs (the pull request and
  branch workflow) may skip the dependency, by passing
  `-PvettidAllowUnpinnedProduction=true` on its own command line. The
  build honors it only when the value `true` is among Gradle's
  command-line project properties of that invocation
  (`gradle.startParameter.projectProperties`), no
  `ORG_GRADLE_PROJECT_vettidAllowUnpinnedProduction` environment variable
  or `org.gradle.project.vettidAllowUnpinnedProduction` system property
  is set, and the job is that CI job (`GITHUB_ACTIONS` is `true` and
  `GITHUB_JOB` is `android`, as in vettid-android
  `.github/workflows/ci.yml`; a guard against accidents, not a control).
  If Gradle sees the property any other way, for example from a
  `gradle.properties` file, or it is requested outside that job, the
  build fails.
  CI fails if a committed `gradle.properties` sets it. APKs from that
  job are never signed, uploaded or published; every distribution path
  builds its artifact with the gate on. F-Droid's recipe
  (`gradle: [foss]`) builds `assembleFossRelease`, so its rebuild runs
  the gate: an unpinned tag builds nothing, and F-Droid publishes
  nothing for it (§7 "Signing and the two distributions").
- **CI and the gate.** While production is unpinned, CI runs
  `:app:checkReleaseLogPinned` on its own and requires that it ran and
  failed with that message; a success, a missing task or any other
  build failure fails CI. The pull request that lands the production
  values changes CI to require success, with that expectation written
  in the workflow, not derived from the values, so a value removed later
  fails CI; the same pull request removes the exception from CI.
  Staging keeps its own channel checks.
- **CI** checks that the bundled root is, byte for byte, a file in
  vettid.org `vault/release-log/<channel>/` on `master`. Like the
  `check*Apk` tasks for hosts today, it also checks that a release or
  staging build carries its own environment's root and manifest keys,
  never the other's.
- **Where the check runs:** in `ReleaseManifestManager`, after the
  signature, the format and the serial (line 1), before the serial is
  stored, before any attestation is checked against the manifest or
  anything is sealed to an enclave key, and before any request that
  carries `manifest_sha256`. It also covers `CanaryManifest`
  (installation and every selection).
- **What it verifies.** The app gains its first Sigstore bundle
  verifier (the votes bundles are checked by the vault, not the app):
  - the bundle, with the envelope's payload restored from the manifest;
  - the DSSE envelope's signature over PAE;
  - the Rekor v1 `dsse` 0.0.1 body;
  - Merkle inclusion;
  - the checkpoint's signed note (ECDSA P-256);
  - v1's signed entry timestamp.

  It uses the platform's P-256 and SHA-256 against the pinned root,
  with no network. Only Rekor v1 is accepted (owner, 2026-12-04, GC
  #23178); adding a v2 profile later is an app update plus a spec
  change. **The RFC 3161 timestamp is not checked**
  (owner decision a, GC #8537), so there is no CMS parser.
- **Messages** (VAULT-MESSAGING §11.10.1, which maps each failure to one
  of the two; both apps use the same message for the same case; texts in
  the table above):
  - `release_log_update_app`, with a button **Get the update**
    (`release_log_update_app_link`, 0.1.153) that opens an update
    source for this build, an address built into the build (never
    fetched), in the app the system picks for it:
    - **every staging build**, whatever installed it:
      `https://vettid.org/download/staging/`, which serves the
      current staging APK (`com.vettid.app.staging`, signed by VettID);
    - **a production build installed by an F-Droid client**
      (`getInstallSourceInfo(packageName).installingPackageName` is
      `org.fdroid.fdroid` or `org.fdroid.basic`):
      `https://vettid.org/fdroid/` (0.1.156), VettID's page listing
      its two F-Droid sources, F-Droid proper and VettID's own
      repository (docs/FDROID-REPO.md §6), since the installer is the
      same for both. It opens in the browser;
    - **any other production build** (another installer, none
      recorded, or the call failing): `https://vettid.org/download/`,
      which serves the current production APK (`com.vettid.app`, the
      `foss` APK of §7, signed by VettID; F-Droid's build is the same
      APK, so either source updates either install).

    There is no Play branch (owner, 2026-11-27, GC #19650 b).
    **What "serves" means for `https://vettid.org/fdroid/`**
    (0.1.156): VettID's own F-Droid repository's signed index lists
    the build under VettID's signer and its APK downloads, and the
    page carries the repository's add link with its fingerprint, the
    step that makes it the app's preferred repository, and the direct
    APK at `https://vettid.org/download/`. F-Droid proper listing the
    build is not a condition. **Availability:** the
    pull request that pins a channel checks its routing, and that each
    of its addresses serves, or is set up to serve, that channel's
    application id under VettID's signer; the release procedure checks
    the first pinned release's delivery at each address after it is
    published, and the release is not announced until each serves it. Before a change to the
    release list or the log's pins leaves installed builds unable to
    check it (the case this message is for), every address those
    builds open already serves a build with the same application id and
    signer and a higher `versionCode` that can check it. When the address cannot be opened
    (no app for it), the message
    and its button stay, and a notice says so:
    `release_log_update_app_open_failed`, "Couldn't open %s. Go there
    from another device or browser." with the address;
  - `release_log_failed`, with Retry.

  Tested (0.1.153): a staging build opens the staging address whatever
  installed it; a production build installed by `org.fdroid.fdroid` or
  `org.fdroid.basic` opens `https://vettid.org/fdroid/` (0.1.156); another installer, none
  recorded, or a lookup that throws opens `vettid.org/download/`; with
  no app able to open the address, the message and its button stay and
  `release_log_update_app_open_failed` shows the address.

  Both appear where a manifest error appears today (the unlock, enroll
  and recovery screens). Neither says the vault is unsafe, locked or
  gone, and no PIN is sent.
- **Stored:** the verified entry's log, index and integrated time. They go in the verification record (§5 "What the
  phone keeps"), with the manifest that verification used, so the
  screen shows that manifest's entry and not a later one's.
- **The attestation screen:** "Logged publicly" is check line 2
  (above), with "Logged at" from the entry's integrated time.

#### Tests

- The vectors (`core/attestation/src/test/…`) are copied from vettid.org
  `testdata/release-log/` with a `SOURCE.md` naming the source commit
  and each file's `sha256sum` (VAULT-MESSAGING §16): a staging served
  document with a v1 `tlog`. It passes. `SOURCE.md` marks each failing vector
  **live** (from the staging log, or a live bundle edited where the
  edit is the first thing the check refuses) or **mutation-only**
  (validly signed under the synthetic test log key, test manifest key
  and TrustedRoot in the same directory, loaded by the test in place of
  the pinned values through a path in the test source set only; no
  shipped build, release or staging, has it). The synthetic keys and
  root, whose private keys are committed as test-only, live only in
  test sources: a CI task fails if any release or staging APK contains
  the synthetic root's bytes or either synthetic public key, as raw
  bytes, SubjectPublicKeyInfo DER, base64 or hex. That scan is a
  backstop; the real control is the positive pins above (the bundled
  root is a file of `vault/release-log/<channel>/`, the manifest keys
  are `manifestKeys`). Each test
  asserts the check's own reason, not only the message, so a vector
  cannot pass by failing an earlier signature. Each of these fails:
  - live: `tlog` missing, too large or malformed, or an envelope whose
    payload isn't empty as served;
  - live: two signatures, or an envelope signature that doesn't verify
    over PAE; mutation-only: another `payloadType`;
  - live: a high-s envelope signature or `sig`, or the envelope
    signature as (r, n − s);
  - live: a body whose `payloadHash` is of other bytes, or whose
    signature isn't the envelope's;
  - live: another key, or the right key inside a certificate;
  - live: a `hashedrekord` entry;
  - live: a broken inclusion proof; mutation-only: a proof whose size
    or root isn't the checkpoint's;
  - live: a wrong note key ID; mutation-only: a checkpoint signed by an
    unpinned key, with another origin, or with two matching signature
    lines;
  - live: a bad signed entry timestamp; mutation-only: one whose
    index, time or another field differs from the bundle's;
  - live: a log the root doesn't list; mutation-only: a v1 entry from
    another host;
  - live: a serial below the cutover (a staging document from before
    it).

  The "right key inside a certificate" and `hashedrekord` vectors are
  entries made deliberately under the staging key. The monitor reports
  them as `replayed` or `forgeable` (VAULT-RELEASES §7.1), and
  `SOURCE.md` and the RUNBOOK name them as expected.

  A mutation-only checkpoint with extra note lines after the root hash
  passes. A log, or a key, that the pinned root lacks gives the "Update the
  app" message, and so does a `dsse` entry of another `apiVersion`; a
  `hashedrekord` or any other entry kind gives "could not be checked"
  (VAULT-MESSAGING §11.10.1). A bundle whose RFC 3161 timestamp is broken still
  passes.
- A canary manifest without a valid `tlog` is not installed, and an
  installed one that loses it is removed.
- The phone's clock set a year ahead or behind doesn't change any
  result.
- The attestation screen:
  - the line passes with the log index and "Logged at" shown;
  - a log failure shows line 1 "Passed", line 2 "Failed" and the rest
    "Not checked";
  - a record from a build before the check shows line 2 "Not checked";
  - the log index shown is that of the manifest the verification used.

## 5. Architecture

Multi-module Gradle, Kotlin, Jetpack Compose + Material3, Hilt, coroutines
and Flow, DataStore for non-secret preferences (0.1.91: no Room and no
cache of vault content; see "What the phone keeps" below), OkHttp for HTTP, strings in resources from day
one (translation-ready), accessibility labels required in review.

| Module | Contents |
|---|---|
| `:core:crypto` | Suite 2 (HPKE MLKEM768X25519 / HKDF-SHA256 / ChaCha20-Poly1305), XChaCha20 sessions, Ed25519, Argon2id; envelope v2; handshake and epochs; credential UTK/reply-key sealing; (0.1.39) the §5.5 blob seal and open. **Must pass the vettid-vault test vectors byte for byte.** |
| `:core:media` | (0.1.39) Photos in memory: picker and camera input, bounds, orientation, downscale, JPEG without metadata, thumbnails, type sniffing, bounded decoding (§4 "Photo attachments") |
| `:core:keystore` | Android Keystore keys (device identity, relay key wrapping, device attestation key with StrongBox/TEE, the key that encrypts the state files (0.1.91: the unused biometric-gated app-data key is removed); 0.1.40, release R: the phone key, an HMAC key that computes the unlock secret) |
| `:core:attestation` | Ported Nitro attestation + PCR manifest verification; Android key attestation for enrollment/unlock (§11.7) |
| `:core:relay` | Relay client (RELAY-PROTOCOL 0.6): register, signed requests, tokens, deposit, collect (long-poll / WebSocket), ack, claims, blobs |
| `:core:altchan` | Member-API alternate channel: code redeem and recovery claim, requests signed by the app key (no member session), descriptors, sealed enroll/unlock/lock, result polling, release-update approval |
| `:core:vault` | Typed vault client: one function per §10 type, sessions with the vault, dedupe, outbox, sync events → repositories |
| `:core:data` | Repositories per feature, in memory (0.1.91: no Room caches) |
| `:core:notify` | 0.1.23: the notification modes: the on-phone service (`VaultConnectionService`), channels, the Mapping and Content rules, the `PushProvider` interface; `:core:push-fcm` the FCM provider (the only module with Firebase; 0.1.34: in the `full` distribution only, `foss` binds a provider that reports "not in this build") |
| `:core:ui` | Theme (navy + gold, light/dark), components (top bar, drawer, list row, empty state, pill bar, settings cards, sheets) |
| `:core:chain` | (0.1.42) The wallet's chain source: the Esplora client, the per-network server setting and its genesis check, the Bitcoin library (bitcoin-kmp, question 19) and the app's own PSBT builder, inspector and coin selection; no Google code (§4 "Wallet, presence, location and video") |
| `:core:location` | (0.1.42) Positions from the platform's `LocationManager` (no Play services), the `location` foreground service and its ongoing notification, the share timers; no storage of positions |
| `:feature:*` | onboarding, messages, connections, approvals, items (the "Vault" screens), credential, settings, history (0.1.11), notifications (0.1.23, the feed); 0.1.42: wallet, location (presence lives in connections and settings) |
| `:app` | Navigation (type-safe routes), DI wiring, notifications |

Rules: features depend only on `:core:*`; no feature touches transport or
crypto directly; one ViewModel per screen with immutable UI state.

**Build types and application ids** (0.1.35; STAGING-DEVELOPMENT-PLAN
D5).

| Build type | Application id | Launcher label |
|---|---|---|
| `release` | `com.vettid.app` | VettID |
| `staging` | `com.vettid.app.staging` (0.1.35; it was `com.vettid.app`) | VettID Staging |
| `debug` | `com.vettid.app.dev` | VettID Dev |
| `devStack` | `com.vettid.app.devstack` | VettID Dev Stack |

The staging build gets `applicationIdSuffix ".staging"` with the build
that goes with staging release S10, whose images accept exactly that
package in key attestation (VAULT-MESSAGING 0.26.0 §11.10.8, which also
lists what follows the package and how an existing staging vault moves
to the new build: Android treats it as another app, so nothing is
carried over by an update). The label and the signing key do not
change. From then on the production and staging apps install side by
side on one phone. `checkStagingApk` asserts the id; the staging
manifest's App Link host (`account.staging.vettid.org`) is verified once
that site's `assetlinks.json` names the new package; the app's
`push.register` `app_id` is its application id and follows by itself.
The staging id is never published to a store.

(0.1.37, as built in vettid-android #116.) **App Link hosts per
build.** Each build claims one account host for the same-device setup
link (`https://<host>/vault/enroll/…`, verified): the `staging` build
`account.staging.vettid.org` **only** (until #116 it claimed
`account.vettid.org` as well, which a build with another package and
signer could never verify), every other build `account.vettid.org`
(`debug` and `devStack` claim it too and are in no `assetlinks.json`,
so there it stays an unverified link). `https://relay.vettid.org/connect`
(verified where the relay's `assetlinks.json` names the build) and
`vettid://connect` are claimed by every build, so on a phone with the
production and the staging app Android asks which one opens an
invitation (VAULT-MESSAGING §11.10.8, "What follows the package").
`checkReleaseApk` and `checkStagingApk` fail on the other
environment's account host as on its application id.

(0.1.37) **Moving a vault to the staging id on the same phone.** The
old and the new staging build are two apps on one phone, and a direct
transfer between them needs no second phone: the old app's transfer
screen shows, under the QR, "Or paste this code on the new phone" with
**Copy**; the new app's transfer-in screen has **Paste the code
instead**; then approve in the old app with the PIN and the
credential password. Done by the owner on 2026-10-11; it is the
simplest of the paths in VAULT-MESSAGING §11.10.8 ("Moving the
existing staging vaults"), and it binds the vault to the new app's
signer (§7).

### What the phone keeps (0.1.91)

**The rule: vault content is in memory only.** Items and their values,
messages, photos, connections, the feed, History and the profile are
read from the vault when the vault is open and are held in the app's
memory. They are cleared at the vault lock, at a hold, at a wipe and when
the process ends. There is no database, no content cache, no photo cache
and no HTTP cache, and nothing of the content goes to a file, DataStore,
`SavedStateHandle`, a log or a backup, except where the member asks:
**Save to phone** of a photo (MediaStore, Pictures/VettID, §4 "Photo
attachments") and the History export (Storage Access Framework); both
leave VettID by design. This includes pending approval
events and the names on recent connection requests: they are shown while
the vault is open and read again from the vault after the next unlock.
(0.1.106) There is no exception: the three event-only kinds
(`connection.authenticate.pending`, `device.session.pending`,
`approval.pending`) are memory only too, and come back from the vault
with `pending.list` (VAULT-MESSAGING §10.4.2) after an unlock and after
a passed daily check. A vault that answers `unsupported_type` loses them
at a lock or a process death, like any ask the app no longer holds. A
`pending-asks.bin` left by a build that kept them is deleted at the next
start and tried again at each lock; it is never read. The app lock (D6) is a UI gate only and protects no data at
rest, because there is none to protect.

What the phone does keep, and why:

| Item | Where | Protection | Cleared when | Backup |
|---|---|---|---|---|
| App key, device attestation keys, phone key | Android Keystore (StrongBox where present, else TEE) | Hardware-backed, non-exportable; the app key and phone key per vault, a new attestation key per attestation | Wipe; the end of a transfer's keep period | None |
| Device identity seeds (relay, identity, KEM) | SharedPreferences, wrapped (AES-GCM) under the Keystore key vettid.seed_wrap.v1 (TEE) | Ciphertext only; the key is not bound to user authentication (background collection) | Wipe; sign-out; a transfer away | None |
| Key that encrypts the state files | Android Keystore | Hardware-backed; not bound to user authentication, because collecting from the relay in the background needs it after the first unlock (VAULT-MESSAGING §3.2, §3.5 residual) (0.1.91: the app refuses a key the Keystore does not report in the TEE or StrongBox; being fixed) | Wipe | None |
| Transport state: session keys, relay token, the sealed credential blob, one-time keys, the outbox | Encrypted state file (AES-GCM) in no-backup storage | The Keystore key above | Wipe; each part when it is used up or replaced | None |
| Account ids and flags (user_guid, vault_id, the masked email hint, markers); with location (not built yet), its "Not now" entries {request_id, exp} | Encrypted state file in no-backup storage | The same | Wipe; an entry at its `exp` | None |
| Owner-check state, the lock record, the canary manifest | Encrypted state file in no-backup storage | The same (0.1.91: the lock record is encrypted as the others are; being fixed) | Wipe (the lock record is rewritten, never deleted otherwise) | None |
| (0.1.124) The last enclave verification's record: each check's result, the values the attestation screen shows (0.1.151: the manifest's log, its index and its integrated time), when it was made | Encrypted state file in no-backup storage | The same | Wipe; replaced at the next verification | None |
| Settings and non-secret state: theme, app lock (on/off, method, timeout), notification mode, previews, push-registration flags, release-notice state (DataStore); the identity slot in use, the attestation-key list, the last served (public) release manifest, the pending-lock notice (SharedPreferences) | DataStore / SharedPreferences | None needed: no secrets, no vault content | Wipe; uninstall | None |
| (0.1.110) With the wallet: the chain server per network, the testnet4 label, the backed-up flag per `wallet_id` | Encrypted state file in no-backup storage | The Keystore key above (a member's own server can point at their home node) | Wipe; uninstall | None |
| App lock key | Android Keystore, bound to user authentication (class 3 biometric or the device credential) | Hardware | Turned off; a new biometric (Biometrics method); wipe | None |
| A copied secret item value | The system clipboard | Marked sensitive (`EXTRA_IS_SENSITIVE`), so the clipboard preview hides it; see the clipboard rule | 60 seconds after the copy, at the vault lock, and only if the clip is still the app's | None |
| Notifications | The system | Texts follow the Content rules | When the vault stops being open | None |

**Backups are off.** `allowBackup=false` and `data_extraction_rules`
exclude everything from cloud backup and device-to-device transfer; the
state files are in no-backup storage. A restored phone starts with no
vault, and keys that did not come with it are not missed.

**The state files' key** is hardware-backed and is not bound to user
authentication. That is the residual risk stated in VAULT-MESSAGING §3.2
and §3.5: a person who has the unlocked, rooted phone could use the key,
but the files hold transport state only, never readable vault content
(the credential blob is sealed to the vault's CEK and the password), and
they cannot open the vault: an unlock also needs the PIN and the phone
key's unlock secret, and every use of the credential needs the member's
password and the vault's CEK, which changes at every use.

**The clipboard rule** (mirrors IOS-PLAN §6.5). Secrets are not copied
except where the plan says so (the pairing code, §4 "Devices & agents";
a bitcoin address; a secret item value). A copy of a secret item value:
the clip is marked sensitive (`ClipDescription.EXTRA_IS_SENSITIVE`) so
that the preview hides it, and the app clears it 60 seconds after the
copy and at the vault lock, but only if the clipboard still holds the
app's own clip (a clip the member copied since is never touched). Since
Android 10 an app can clear the clipboard only while it is in the
foreground: if the 60 seconds or the lock pass in the background, the
app clears it at its next return to the foreground. Tests: the clip is
cleared after 60 seconds; it is cleared at the lock; a foreign clip is
left alone.

**Notifications never outlive the vault being open.** Every notification
the app shows is cancelled when the vault locks, is held, is wiped or
closes. A process that was killed while a notification was showing cannot
cancel it, so at its start the app cancels all of its notifications when
the vault is not open (before the first screen, and from the service's
and the receivers' start-up as well). A notification posted while the
vault is open follows the Content rules; none carries more than they
allow.

## 6. Phases

| Phase | Contents | Exit | Status (2026-10-23; A6 row 2026-10-26) |
|---|---|---|---|
| A0 | Spec + this plan approved; old code tagged and moved off `main`; empty multi-module skeleton, CI (build, unit tests, lint, detekt), theme and component gallery screen | CI green; component gallery matches the design language on a phone | Done: vettid-android #46 |
| A1 | `:core:crypto` + vectors; `:core:keystore`; `:core:attestation` port | All vettid-vault vectors pass (incl. MLKEM768X25519 HPKE interop) | Done: #47 |
| A2 | `:core:relay` + `:core:altchan` + `:core:vault` against a local dev stack (vettid-vault integration stack: relay + parent + dev enclave + member-API stand-in) | Instrumented test enrolls, unlocks, exchanges a message with a `vaultctl` peer | Done: #48 |
| A3 | Onboarding, unlock, credential, settings screens (with the account card, 0.1.11), biometric app lock; History (0.1.11), once the vault release with VAULT-MESSAGING 0.20.0's search is in staging; History export (0.1.17), once a release with 0.22.0's `audit.export` is | Fresh install → enrolled vault with credential on a real phone (dev stack) | Done: #49, with the account card, History and the export (#77, #88, #92, #97, #98) |
| A4 | Connections, messages, approvals | Invite/QR connect, SAS, messages both ways, approvals | Done: #51 |
| A5 | Items (data, secret, critical), tags, share rules, grants and critical-item approvals | Flows against the dev stack and a second vault | Done: #78 (A5a items), #79 (A5b tags and sharing), #80 (A5c grants and approvals); later fixes #89 to #96 and #171 to #176 |
| A6 | Hardening and polish: accessibility pass, notifications (0.1.23: the Notifications screen and N1 below), offline behaviour, error states, Play pre-launch report | Internal testing track build | Partly: the audit (#117) and its fixes (#119 to #122, #127), the privacy settings (#120); the notifications screen (#99); (0.1.80, 2026-10-24) the A6 audit's findings N1 to N3 are merged (#185 to #187; the audit document #188), and #184 scrubs crash messages; the accessibility pass, offline behaviour and the Play pre-launch report are not recorded as done |
| N1–N4 | 0.1.23, notification modes (§4 Notification modes, 10): N1 app (setting, channels, on-phone service, FCM stubbed); N2 spec (`push.register`); N3 vault (push ops, wakes); N4 gateway with FCM credentials, then FCM on | N1: notifications in the background on both test phones without Google; N4: FCM wakes on the Pixel 7 | N1 done (#99, #100, #105). N2 is the specification (PUSH-GATEWAY, VAULT-MESSAGING §14). N3 done on the vault (vettid-vault #59, merged 2026-10-10; wakes in staging release S9). N4: the app's Google push mode is built (#109, #111, #112, #129) and the staging gateway has been deployed since 2026-10-11, but no platform is enabled yet (it waits for Firebase and APNs credentials) |

Status (2026-10-23, with additions of 2026-10-26 and 2026-11-02),
after v1: **calls** C1 is built (#124 to #126, #175, #178 and #128, the
call screens, merged 2026-10-27; #128 leaves out "Unlock your vault to
call" and shows the conversation line "Call, 4 min 12 s" without
"(connection lost)", which the vault's call history cannot tell;
production release APKs carried no call code until 2026-11-14, when
calls went into every build, CALLS-PLAN 0.1.11 §12.5); **release R**
(recovery and unlock) is built (#134 to #143); the **staging time
scale** (#145, #146, #153, #154), **photo attachments** (#131 to #133)
and the **notification sounds** (#180) are built; **devices and agents**
AA3 to AA5 (apart from the unlock window prompt for votes, #230),
**presence and location** are not built in the app (AA1 and AA2, and the
wallet, are built: see 2026-11-02 below).
(2026-10-26) Merged since
2026-10-23: **release L** in the app (#190 the lock bound to its
unlock and the pending lock that survives the process, #191 the idle
lock, #193 the lock-again rebind; they ship in staging release 23, with
vettid-vault V1 to V3, V5 and the durable app key writes, #148 and
#149); the **transfer keep-check** (#187, #189: the old phone never
erases on no answer, the 11-minute wait, the token renewal before the
approval); the **deletion rules** of 0.1.77 and 0.1.78 (#192, #194);
and **a phone that could not tell** (#195, merged 2026-10-26).
(2026-11-02) Merged since 2026-10-26: **devices and agents** AA1 (#196:
list, device page, End access, Remove) and AA2 (#199: pair an agent);
AA3 to AA5 are not built. **Sign-in match code** and **withdrawn
requests** (#229); **votes**, member side (#230, with #236); the
**wallet** W1 (#223, #234, #235, #238, #239, #247, #248; the W0 spikes
#217 and #219 were not merged) and W2-1 and W2-2 (#252, #254). The
wallet's W2-3, the transactions, is not built. §4 "Wallet, presence,
location and video" lists each PR.

Calls, devices/agents/LEASH, wallet, presence and location follow v1 in
that order (D8 puts presence before location), each as its own phase. (0.1.53) Devices & agents is AA1–AA5
of AGENT-PLAN §7.2, specified in §4 "Devices & agents" with its PRs; the
connector's staging phase (AGENT-PLAN A6) waits for it. 0.1.42 (D8, owner 2026-10-17): of the
last three, the order is **wallet (W0–W2), presence (P1), location
(L1–L3)** (D8: "in the order **wallet, presence, location**, with
**video after the calling service**"); video (C4) follows the calling service and ringing (C2, C3).
Their PRs are listed in §4 "Wallet, presence, location and video".

**Owner check** (VAULT-MESSAGING 0.13.0 §3.6, owner decisions of
2026-10-05). The vault holds when the member has not given the PIN and
the credential password together for 24 h (or the member's shorter
interval). Follow-ups, in A3 unless noted:

1. `:core:vault`: `vault.owner-check` (UTK-sealed `{pin, password}` with
   the blob; the new blob is stored and acked like any credential
   response), `vault.held`, `owner_check` in `vault.status`,
   `owner_check_required`, `vault.locking{reason: "owner_check"}`,
   `sync.event{owner_check}`, the `owner_check.*` feed kinds.
2. **One check screen**: PIN and password on one screen, sent together;
   both zeroized after the answer. Shows which entry was wrong, the
   checks left before the lock (10 − `failures`) and a running backoff,
   counted down from the `backoff` error's `retry_after` (VAULT-MESSAGING
   0.17.0 §10.1); the send button stays off until it ends.
3. **When to ask**: at the first app open or return to the foreground
   after the deadline, before any vault screen; never over an action in
   progress (0.1.120: and then only until 5 minutes after the deadline,
   below). A refused request keeps its input (drafts stay drafts) and
   the prompt follows when the member leaves the screen.
   (0.1.117, owner decision a, 2026-11-03, thread
   01M6FHES389JBHYZTN648MH3MG) When the check comes due, what the member
   entered (an item being edited, a message draft) is kept and restored
   after the check, on both apps. The text is `data_failure_owner_check_required`:
   "Your daily check is due. What you entered is kept: the check opens
   when you leave this screen."
   (0.1.120; the lead's reading of VAULT-MESSAGING §3.6.5, 2026-11-03,
   as built in vettid-android #268 and vettid-ios #205 and #206, both
   apps) **What holds the check back.** §3.6.5 names a message being
   written, a call, an approval and a credential operation:
   - **A call** keeps only the call's own screen up. The check covers
     the shell as usual and the call screen stays above it; a call does
     not hold the check back.
   - **An approval open for a decision** and **a credential operation
     once started** (a PIN or password prompt, a transfer to a new
     phone) hold it while their screen is open, typed or not.
   - **Anything else** holds it only while it holds input the member
     has not saved or sent (an editor with changes, a draft).
   - What holds the check back does so until the member leaves that
     screen, and at most until **5 minutes after the vault's deadline**
     (measured from the deadline, so a rotation, the app lock or a
     return from the background does not restart it); then the check
     covers it anyway.
   - **Read-only screens** are covered at once.
   - When the check covers a screen, **typed secrets** (PINs,
     passwords) are wiped, as §3.6.5's zeroize rule requires; drafts
     and other entered values are kept under the check.
   - **Once shown, the check stays** until it is passed: typing or
     anything else under it does not take it away.
4. **Held screen**: no cached vault content (messages, items,
   connections, feed) while held; only the check, the `vault.held`
   counts ("3 new messages waiting") and the lock action. After the
   check, catch up (`sync.since`, `feed.list`, `message.list`).
   (0.1.117, owner decision a, 2026-11-03, thread
   01M6FHNQ9XK4PDA3DK7R4C4ZDZ, both apps) On Messages and History, a
   held vault (the daily check is due) shows an info notice with no
   "Try again". New strings: `messages_held_title` "Messages are on
   hold"; `history_held_title` "History is on hold"; `held_list_body` "Your
   daily check is due. They'll show again once it's done."
5. **Early warning** (A6, with notifications): from 1 h before the
   deadline, a banner and a local notification with "check now".
6. **Locked and past the deadline**: one screen for PIN and password;
   unlock, read `vault.status`, then send the check without asking again.
   (0.1.93; owner decision 2026-10-28, VAULT-MESSAGING 0.71.0 §3.6.5
   "Ask only for what is used") **Unlock and check in:**
   - The app asks only for what it uses. Unlock with the check not due:
     the PIN only. Unlock with the vault past its deadline (held, due,
     idle-locked or locked by failed checks, by the saved owner-check
     state of the §5 table): the PIN and the password on one screen.
     Never the password ahead of the deadline ("check now" stays the way
     to check in early, item 5). With no saved state (new install,
     transfer, recovery): the PIN only, and the ordinary check screen if
     `vault.status` then shows the vault due.
   - Texts (approved): title **"Unlock and check in"**; body **"Your
     daily check is due, so your vault needs your PIN and your
     credential password."**
   - PIN right, password wrong (0.1.94, owner decision 2026-10-28): the
     app opens at once to the **held screen** (the vault is open and
     held; no cached content), and directly under the waiting counts
     shows **"Your vault is unlocked, but the credential password was
     wrong, so your daily check didn't pass. <N> tries left before your
     vault locks again."** (singular **"1 try left"**, approved). The PIN
     field goes; only the password field stays, with **"Check in"** and
     **"Lock vault"**. The accepted PIN is kept in memory only while the
     app is in front (app-wide foreground), and forgotten when it leaves
     the foreground, at a lock or a wipe, and at the answer to a later
     check unless that answer again leaves the password-only retry
     useful (0.1.96, VAULT-MESSAGING 0.73.1: a wrong password with tries
     left, a backoff, or a check the vault did not answer: no answer,
     the vault unavailable, rate limited or the service paused; tries
     left estimated at 0 forget it); then the held screen asks for
     both. The failure is never shown later on a screen
     the member did not see it happen on.
   - Backoff on the held screen (approved): **"Your vault is unlocked.
     Enter your credential password to check in."** with the existing
     countdown, "Check in" off until it ends.
   - When that failure locks the vault (the tenth, or any once
     `failures` ≥ 10; item 8), the owner-check lock text shows at once
     (on the held screen until `vault.locking` moves the app to the
     locked screen), with "Check in" off; not a retry. Its title
     **"Locked after ten wrong checks"** (existing) and body (approved
     2026-10-28): **"Your vault locked itself after ten wrong
     daily checks in a row. Unlock it with your PIN and your credential
     password."** (was "…Unlock it with your PIN; it then asks for the
     check again."), since that unlock asks for both.
   - (0.1.95, VAULT-MESSAGING 0.73.0) The tries left only estimated
     (the `vault.status` read after the failure, or the check's own
     answer, did not come) and the estimate at 0 (the last count read, less one for each failed check
     answered since and each check sent since with no answer; 0 with no
     count read since the unlock or since the app started): the lock flag still comes only from
     `vault.locking` or the member API's `GET /api/vault/status`
     `state: locked`; an answer to `vault.status` means the vault is
     open. The held screen shows neither the lock text nor the fields.
     It drops the kept PIN, turns "Check in" off, keeps **"Lock vault"**,
     and shows **"Your daily check didn't pass, and your vault has
     probably locked itself. Checking with your vault…"** (approved
     2026-10-28). It re-reads both states at once, after about 5 s,
     15 s, 1 min and 3 min, on a relay reconnect and on a return to the
     foreground, one read at a time; no try is used. Locked: the lock
     text above. A `vault.status` answer: the ordinary check (PIN and
     password) with the count from it. The member API's `unlocked` is
     not an answer (the checking text stays). No answer when the reads
     end: **"Your vault isn't answering. It has probably locked itself
     after ten wrong daily checks in a row."** (approved 2026-10-28),
     with **"Check again"** (the same reads) and **"Lock vault"**.
   - (0.1.95) A check with no answer while the estimate is above 0: the
     app re-reads `vault.status` and the member API's status (no try
     used). `vault.locking` or the API's `locked`: the locked screen
     (not the owner-check lock text; the cause is not known). A
     `vault.status` answer: the usual tries-left line with the real
     count. None: **"Your vault didn't
     answer, so that check may have counted. At least <N> tries left
     before your vault locks."** (singular **"At least 1 try left…"**;
     0.1.97, was "Up to", which read as a most; approved
     2026-10-28), with "Check in" offered again.
   - Every wrong try shows the tries left, never "Wrong credential
     password" alone. A wrong PIN shows only the PIN error; no check is
     sent and no check try is used.
   - The idle-lock texts (approved 2026-10-28; the row in the texts
     table above): **"You hadn't checked in for <N>, so your vault
     locked. Unlock it with your PIN and your credential password to
     carry on. New messages wait for up to 14 days."**, <N> written as
     e.g. "8 days" in production and "7 hours" on staging, and without "for
     <N>" when the time is unknown. After an idle lock the check is
     always overdue, so the screen always asks for both; the Security
     notification uses the same body.
7. **Settings**: the interval (1–24 h); shortening may hold the vault at
   once, so the app offers a check with the change.
   **Hold switch** (owner decision of 2026-10-06, §3.6.7): turning the
   hold off is part of a check (the same PIN-and-password screen, with
   `hold: false` and an optional end date up to 30 days ahead in the
   sealed payload) and comes with a plain warning of what it gives up;
   turning it on is a plain `settings.set`. While off: a persistent
   "hold is off" indicator (with the end date) on the main screens. The
   check is never dismissible: past the deadline the vault gates the app
   (`vault.status` `state: "due"`) exactly as when held, so the same
   check screen comes first; only desktops, agents, calls (which may
   ring, but the app answers only after the check) and presence keep
   running. Show `owner_check.hold_changed` feed items.
8. **Lock after ten failures**: show the locked state and the urgent
   feed item after the next unlock.
9. Tests: an injectable clock in the dev stack (vettid-vault) to drive a
   vault past its deadline; instrumented tests for the held screen, the
   check, a wrong PIN, a wrong password and the ten-failure lock.

**Location phase notes** (from vettid-dev `docs/plans/location-sharing-ux.md`,
input for when the location batch is specified in VAULT-MESSAGING): show a
shared location in three layers: an event when a connection **starts
sharing** with you (a feed item, once), a **glance** on the connection's row
(last-seen place and age), and **detail** on the connection screen (map with
accuracy and time). The viewer shows the latest location the vault cached
for that connection rather than tracking live, and offers a **request
location** action that asks the connection to share once. The vault
schema for the cache and the request verb belong to the location batch.

## 7. Dependencies on other work

- **Running vault**: v1 development uses the local dev stack; real devices
  need the V5 deployment (release pipeline, member API vault routes
  deployed, enrollment/recovery portal pages).
- **Push** (D7, owner 2026-10-09): three modes, the on-phone service
  (a foreground service that keeps the relay connection, PUSH-GATEWAY
  0.3.0 §11) the default and recommended, and the path for phones
  without Google services (for example GrapheneOS); Google push (FCM
  through the VettID push gateway) once the gateway, FCM credentials and
  VAULT-MESSAGING's `push.register` exist; and Off. No UnifiedPush
  (owner, 2026-10-09; replaces the "both paths" decision of 2026-10-03).
  Until a platform is enabled on the gateway (status 2026-10-23: the
  staging gateway has been deployed since 2026-10-11, but FCM needs
  Firebase credentials and APNs needs Apple's, so neither is enabled),
  v1 collects while the app is open and through the on-phone service.
- **Release notes** (0.1.31): What's new needs the release log on the
  build's channel: production's exists; staging's, and `log` text for
  every staging release, come with VAULT-RELEASES 0.1.10 (W11). Until
  then staging builds show "Release notes unavailable" with the link.
- **Membership**: enrollment requires an account.vettid.org member who has
  accepted the current terms; the portal checks it when it issues the
  setup code (MEMBER-API 2.0.0). The app itself never signs in.

### Signing and the two distributions (0.1.36; decided: option (a))

**No Google Play (0.1.154; owner decision b, GC #19650, 2026-11-27).**
VettID is not distributed through Google Play, now or later. Android
installs come from F-Droid proper and, beside it, VettID's own F-Droid
repository (`https://fdroid.vettid.org/repo`, 0.1.156, plan GC #31948;
docs/FDROID-REPO.md), which carries the same VettID-signed APK and lists
each reviewed release without waiting on F-Droid proper's queue (a
member gets it from there when VettID's repository is the app's
preferred one, FDROID-REPO §6), and directly
from `https://vettid.org/download/` (§4 "The release log check",
0.1.153). Production's F-Droid APK and the direct APK are
`fossRelease`; the staging app (`com.vettid.app.staging`, from
`/download/staging/`) is `fullStaging`, as §4 Notification modes, 4
says. Every one is signed by VettID's own keys, never given to Google.
**Open (owner):** whether VettID also publishes a direct `full`
production APK, the only production build with Google push (FCM mode
(b)), is asked under card GC #19654; until it is answered no published
production build carries FCM, and §4's "`full` (Google Play and
VettID's own releases)" and "a `full` direct build" below describe
that option, not a published build.

Every statement in this section about Google Play is kept as the
record of how option (a) was chosen and applies to no build VettID
publishes: Play App Signing and the key Google would hold, the signer
class `google_play` (never pinned), the Play certificate's later
release and its App Links digest, the Play listing, "both
distributions", and release 1 not waiting for the Play account.
**Member text that is now false:** the app as built (vettid-android
#116) shows Play in the "Installed from" row's explanation ("The
Google Play version is signed by Google…"), on every F-Droid or direct
install. It is owed a rewording for the owner's approval and an app
change (a follow-up card); until then a new build shows the row
and its card without that explanation (the signing certificate's
SHA-256 is still shown). The transfer confirmation's Play halves
are unreachable while `google_play` is never pinned; the confirmation
itself stays, unchanged.

**Versions.** Both distributions of a release have the same
`versionCode` and `versionName`, and each release is a tag
`v<versionName>` on the commit that sets them (F-Droid's update check
reads them from the tag). The signed `foss` APK of a release is
published at a stable address (a release asset,
`vettid-<versionName>-foss.apk`), where F-Droid fetches it to compare
with its own build. The F-Droid metadata is a draft in vettid-android
(`docs/fdroid/com.vettid.app.yml`); nothing has been submitted.

**History of the decision.** 0.1.34 (2026-10-11) recorded the owner's
choice of option (b): VettID supplies its own app-signing key to Google
Play, so that Play, F-Droid and direct builds share one signer. The
same day the owner asked: "it feels like giving my key to google will
let them have access into my app if they chose to try and insert a
backdoor (it is open source code). if this is possible we need to
rethink the keys". It is possible, as set out below, and the owner
decided: "yeah, we need to go back to option a." **0.1.36 replaces (b)
with (a).** 0.1.34's argument for (b), "Google holds the key that signs
Play installs under either option, so (b) adds no party that can sign",
was true of Play installs and wrong about the others: under (b) the
key Google holds is also the key of every F-Droid and direct install.

**The two options.** The choice is made when the app is first enrolled
in Play App Signing and cannot be changed afterwards for that app.
Every statement about Play in this section is to confirm in the Play
Console at enrolment; nothing in this repository verifies it.

- **(a) Google generates the Play app-signing key and is the only
  holder of it.** VettID's own key signs the F-Droid APK and direct
  builds and is never given to Google. Two signers. **Decided.**
- **(b) VettID supplies its own app-signing key to Play.** One signer
  for every install, and Google holds a copy of it. Chosen in 0.1.34,
  withdrawn the same day.

**What Google can do, under either option.** With Play App Signing
(required for new apps on Google Play), Google holds the key that
signs what Play installs. Google can therefore sign a build that
differs from VettID's source and deliver it to Play installs as an
ordinary update. The vault would accept it: the vault checks the app's
signing certificate through key attestation (VAULT-MESSAGING §11.7),
not the app's contents, and a build signed with the same key has the
same certificate and keeps the installed app's keys. Such an app holds
the credential and sees the PIN and the credential password as they
are typed. This is inherent to distributing through Google Play; no
choice of key removes it, and VettID being open source does not: the
source shows what VettID built, not what Play delivered (below, "What
can be checked about a Play install").

**What differs between the options.** Android installs an update only
over an app with the same signing certificate (or one the old key
itself has signed over to, by key rotation, which only the holder of
the old key can do). This is the package manager's rule on an honest
operating system; a hostile operating system is outside what any app
signature can address.

- Under (b) the key Google holds is the key of every install. A build
  signed by Google could replace an F-Droid or direct install as well
  as a Play install. (b) removes the one group of members who do not
  depend on Google's signing.
- Under (a) Google's key signs only Play installs. Google does not
  hold VettID's key, so Android refuses anything Google signs as an
  update to an F-Droid or direct install. Those installs are out of
  Google's reach.

The cost of (a), which 0.1.34 weighed the other way: a member cannot
move between Google Play and F-Droid or direct by updating (below).
The owner accepts that cost.

**The keys.**

| Key | Who holds it | What it signs | Pinned by vaults |
|---|---|---|---|
| **VettID's release key** (certificate SHA-256 `31a19613aa10f209e08945f947f94f7ce3e6e5ac342457ff9969a67986928e65`; "the upload key" in documents before 0.1.36) | The owner, as a file (confirmed 2026-10-11), kept off line; never given to Google | The F-Droid APK (F-Droid's reproducible builds publish the VettID-signed APK) and direct builds | Yes, class `vettid`: already in `enclave/releasecfg/prod.json` (W10-READINESS P8), and the only signer of production release 1 |
| **Play app-signing key** | Google, which generates it at enrolment; VettID never has it | Everything Google Play installs | Not by release 1. Added, class `google_play`, by the production release cut when the Play listing is prepared (below) |
| **Play upload key** (new, made for this purpose only) | The owner | Only the app bundle uploaded to the Play Console | Never |

**The Play upload key is a dedicated key, not VettID's release key**
(owner decision, 2026-10-11).
The upload key authenticates an upload to Play. Play checks it and
re-signs with the app-signing key, so nothing a member installs is
signed by the upload key. Reusing the release key as the upload key
would not give Google the key (Google would see its certificate and
signatures made with it, both public anyway), and it would not let
Google sign for F-Droid or direct installs. It is still the wrong
choice, for three reasons:

1. The upload key is used in the routine of every Play release, on a
   machine that talks to the Play Console. The release key is the one
   key that every F-Droid and direct install and every production
   vault trusts; it should be used only to sign releases, off line.
   One key for both jobs puts the trusted key in the routine one's
   place.
2. An upload key that is lost or exposed can be replaced by asking
   Google to reset it (to confirm in the Play Console). A release key
   cannot be reset: every install signed with it would have to be
   replaced. If they are the same key, an incident in the upload
   routine is an incident with the release key.
3. Two certificates keep the Play Console unambiguous: its "upload
   certificate" is then a certificate that no vault pins, so it cannot
   be pinned by mistake for the app-signing certificate.

If the Play Console turns out to require something else at enrolment,
that is reported to the owner before enrolling; the release key is not
uploaded to Google in any form.

**F-Droid.** F-Droid publishes the VettID-signed APK only while its own
build reproduces it. If a version fails to reproduce, F-Droid publishes
nothing for it (to confirm against F-Droid's reproducible-build policy
when the app is submitted); an APK signed with F-Droid's own key would
be a third signer, which no vault pins.

**Moving between Google Play and F-Droid or direct.** It is never an
update. Android refuses to install one over the other, and removing
the app erases its keys. The member either transfers the vault to the
other version on a second phone (VAULT-MESSAGING §6.7.1; no wait) or
uninstalls, installs the other version and recovers the vault (24
hours, §11.11). Both need the PIN and the credential password, and
both rebind the vault to the new app's signer (VAULT-MESSAGING 0.27.0
§11.7.1). F-Droid and direct builds share a signer, so moving between
those two is an ordinary update (a `full` direct build updated by
F-Droid's `foss` build loses Google push, which the fallback rule
covers, §4 Notification modes, 4).

**What members are told** (one sentence each; the wording is the
requirement, approved by the owner 2026-10-11):

- **The app**, Settings → Vault, under the vault's status, from the
  app's own entry in `device.list` (`signer.class`, VAULT-MESSAGING
  0.27.0 §10.3): "Installed from: Google Play (signed by Google)" or
  "Installed from: F-Droid or direct (signed by VettID)" (class
  `development`: "Development build"; no line when the vault reports
  no signer). Tapping the line shows: "The Google Play version is
  signed by Google, so it trusts Google's signing; the F-Droid and
  direct versions are signed by VettID and do not. To change version,
  transfer your vault to the other version on another phone, or
  reinstall and recover it, which takes 24 hours."
- **The app, approving a transfer** to an app with another signer,
  before the PIN (§6.7.1, `device.transfer.pending.signer_changed`):
  "The new phone's VettID was installed from Google Play (signed by
  Google); this one is from F-Droid or direct (signed by VettID).
  Continue only if you installed it yourself." (or the reverse), with
  Continue and Cancel.
- **As built** (0.1.37; vettid-android #116; staging S10). The two
  sentences above are in the app as written. Where the specification
  gave no text, the app has its own, listed here so the owner can
  reword them (they are requirements only once approved):
  - **Where the line is.** A row of Settings → Vault status, not of
    the devices screen. Tapping it opens a card in place with the
    explanation above and "Signing certificate (SHA-256): …", the
    digest in groups of eight. For class `development` the whole row
    reads "Development build", without "Installed from:". No row
    while the vault is not open, has no recorded signer, or reports a
    class this build does not know.
  - **The transfer confirmation.** Title "The new phone has another
    version of VettID". The sentence is built from two halves, "The
    new phone's VettID *A*; this one *B*. Continue only if you
    installed it yourself.": *A* is "was installed from Google Play
    (signed by Google)", "was installed from F-Droid or direct (signed
    by VettID)", "is a development build" or, for a class the build
    does not know, "has a different signer"; *B* is "is from Google
    Play (signed by Google)", "is from F-Droid or direct (signed by
    VettID)", "is a development build" or "has another signer".
    **Continue** and **Cancel**; Cancel leads to the question whether
    to reject the transfer. The app then sends the new app's class as
    `signer` in the approval.
  - **`signer_unconfirmed`** (the vault asked for a confirmation the
    approval did not carry): "Your vault asked you to confirm the new
    phone's version of VettID first. Nothing was counted; enter your
    PIN and password again." The one-time key of that attempt is spent
    (0.1.58; VAULT-MESSAGING 0.52.0): the next approval takes a fresh
    one.
  - **`signer_refused` at unlock.** Title "This installation is not
    accepted"; body, VAULT-MESSAGING §11.7.1's message ("This vault no
    longer accepts this installation of VettID. Update the app, or
    recover your vault with a current version."); a button "How to
    recover your vault" opening "Recovering or moving your vault":
    update first and try again, the PIN was not counted as wrong;
    otherwise start a recovery on the account site and recover with a
    current version, on this phone after removing this one or on
    another phone (24 hours, the PIN and the credential password); and
    "Moving your vault to a new phone directly is not possible while
    this phone cannot open it." The PIN field is cleared and no
    backoff is shown. The same body text answers a refused update
    approval and a refused unlock during a recovery.
  - **History** (titles): `device.signer_bound` "Version of VettID
    recorded for this vault"; `device.signer_changed` "Vault moved to
    another version of VettID"; `device.signer_refused` "An
    installation of VettID was refused". Second line: the class
    ("F-Droid or direct (signed by VettID)", "Google Play (signed by
    Google)", "A development build"); "From *old* to *new*"; and for a
    refusal "This vault release does not accept its signer"
    (`unpinned`) or "No signer was recorded for it" (`unbound`). A
    class the build does not know reads "another signer".
  - **Feed and notification.** Only `device.signer_changed` is a feed
    kind (VAULT-MESSAGING §10.9): "Your vault moved to another version
    of VettID", "From *old* to *new*", opening Devices, notified in
    the Security channel. `device.signer_bound` and
    `device.signer_refused` are audit entries only and appear in
    History.
  - **The chain** (VAULT-MESSAGING §11.7.1, "Vaults enrolled before
    0.27.0"). The app sends its key's certificate chain with every
    unlock until it has seen a `signer` on its own `device.list`
    entry, which it reads after every unlock. It starts sending again
    after every new attestation (enrollment, a recovery's register, a
    transfer's handshake) and after an unlock answered
    `signer_refused`, since a host could have served an older header.
    A `signer` it cannot read (a class it does not know, a malformed
    digest) counts as bound, and no row is shown. The chain is left
    out, and the unlock sent without it, when Android Keystore returns
    none, when it has more than 10 certificates or one above 16 KiB,
    or when the request would not fit its 12,288 bytes with it. It is
    not part of what the unlock signature covers.
- **The account site**, where it links to the Android app: "The Google
  Play version is signed by Google and trusts Google's signing; the
  F-Droid and direct versions are signed by VettID and do not, and
  moving between them means transferring or recovering your vault, not
  updating."
- **The Google Play listing**: "This version is signed by Google
  through Play App Signing; a version signed only by VettID is on
  F-Droid and vettid.org, and moving to it means transferring or
  recovering your vault."
- **The F-Droid listing and the direct download page**: "Signed by
  VettID from a reproducible build; it cannot update, or be updated
  by, the Google Play version, so moving between them means
  transferring or recovering your vault."

**Production release 1 pins only VettID's release key.** Release 1 is
for the owner and at most ten named testers (STAGING-DEVELOPMENT-PLAN
D7), who install the direct or F-Droid build. Its `android_signers` is
the one existing digest; the `TODO-O8` placeholder is removed, not
filled in; release 1 does not wait for the Google Play account
(W10-READINESS P9, P30, B4; VAULT-RELEASES O8).

**The Play certificate comes with a later release.** When the owner
has a Play account and enrols the app, Play shows the app-signing
certificate's SHA-256 (to confirm in the Play Console), and the next
production vault release pins it with class `google_play`. Until a
release that pins it is `active`, an app installed from Google Play
cannot enroll, receive a transfer or register for a recovery (the
vault refuses its attestation). So **the Play listing does not go live, on any
track that members can install from, before such a release is
active**; the same digest is added to the App Links document
(RELAY-PROTOCOL, "The Play app-signing key will be added when it
exists"). Per-vault signer binding (VAULT-MESSAGING 0.27.0 §11.7.1) is
in the release that first pins the Play certificate at the latest;
decided (owner, 2026-10-11): in release 1 already, so that no
production vault ever exists unbound.

**What can be checked about a Play install.** The F-Droid and direct
APKs can be compared with a build from source by anyone, byte for
byte apart from the signature: that is what reproducible builds give.
A Play install is different in kind:

- VettID uploads an app bundle; Play generates the APKs a phone
  receives from it (split by device configuration) and signs them with
  the key Google holds (to confirm in the Play Console). The files on
  a member's phone are therefore not the files VettID built, and they
  differ from phone to phone.
- What can be compared: the installed APKs can be pulled from a phone
  (`adb shell pm path`, `adb pull`) and their code and resources
  compared with the same version's reproducible build. It is a manual
  comparison of contents, not a byte comparison of files, and no tool
  for it exists in this project.
- What cannot be established: that every phone received the same
  thing. A build delivered to one account or one device would be seen
  only by someone who inspects that device. Nothing on the phone and
  nothing in the vault detects it: the signature is valid, and
  attestation reports the certificate, not the contents.
- **To evaluate, not a rule:** Google Play's "code transparency for
  app bundles", described as a transparency file signed with a key the
  developer holds, added to the bundle and verifiable with
  `bundletool` against the delivered APKs, and not enforced by
  Android. To verify against Google's current documentation: whether
  it still exists, what it covers (code only, or resources too), and
  whether a check could run inside the app or only from outside it. A
  check an altered app performs on itself proves nothing, so its value
  would be for outside inspection. Listed as a follow-up (§9 question
  15); nothing here depends on it.

The honest summary for members is the sentence the listings carry: the
Google Play version trusts Google's signing, and the F-Droid and direct
versions do not.

## 8. Risks

1. **Post-quantum crypto on Android**: Android has no platform ML-KEM; the
   suite needs BouncyCastle (or another library) supporting HPKE with
   MLKEM768X25519 (codepoint 0x647a) — the cross-implementation vectors are
   an open follow-up in VAULT-MESSAGING §15. Verify early (A1); fall back to
   a small audited implementation only if no library fits.
2. **Scope creep from the old app**: v1 is deliberately small; resist
   porting screens without a v1 need.
3. **Device attestation in the field**: key attestation varies by vendor;
   test on several devices before release.
4. **Background delivery without push**: until a platform is enabled on
   the gateway (deployed on staging since 2026-10-11; no platform
   enabled, blocked on Firebase and APNs credentials), messages arrive while the app is open or through the foreground
   service; set expectations in the UI. 0.1.23: the service's
   `specialUse` type needs Play's approval of the declaration, and
   some vendors' battery managers stop foreground services regardless;
   the status line and "Allow in background" are the mitigation, and
   collection at every foreground keeps nothing from being lost.
5. **GrapheneOS and device attestation** (resolved): GrapheneOS reports
   its own verified-boot key (`SelfSigned`); VAULT-MESSAGING 0.9.0 §11.7
   accepts it when the key is one of the pinned GrapheneOS fingerprints.
   Staging accepted GrapheneOS attestation on real phones on 2026-10-05
   (Pixel 10 Pro and Pixel 9 Pro, verified boot yellow / `SelfSigned`).

## 9. Open questions

Min SDK, search and biometrics decided 2026-10-03. The Notifications
screen's questions (0.1.23) were answered by the owner on 2026-10-09;
of the notification modes' questions, 10 was answered otherwise on
2026-10-09 (0.1.24) and 11–14 were answered as recommended when the
owner approved 0.1.23 (#188) on 2026-10-09.

### Notifications screen (answered)

Owner, 2026-10-09: 1, 2 and 4–9 as recommended; 3 replaced by the
notification modes (D7, §4 Notification modes).

1. **Bell, drawer entry, or both?** **Answered: the bell only**, in the
   top bar of every drawer screen.
2. **Should deciding an ask mark its feed item read?** **Answered: yes,
   by the app** (kind and `ref`, through `feed.update`); 0.1.23 also
   marks `message.received` items read when their conversation opens.
3. **System notifications for feed items before push.** **Answered
   otherwise:** the owner wants notifications now, through a service on
   the phone, Google push, or off (not recommended). Feed items notify
   through the chosen mode (§4 Notification modes, Mapping).
4. **"Mark all as read" without a bulk type.** **Answered: one
   `feed.update` per item**, no protocol change.
5. **Delete in the main list?** **Answered: no**; archive there,
   delete only from Archived, confirmed.
6. **Releases in the Notifications list?** **Answered: no**; the
   banner and the "Vault updates" channel carry them.
7. **Reading the whole feed, and retention drops.** **Answered: no
   protocol change**; the app drops items past retention itself, and a
   VAULT-MESSAGING 0.23.x erratum states that dropped items appear as
   `deleted` and that deleted entries are kept no longer than
   `feed.retention_days`.
8. **A setting for `feed.retention_days`?** **Answered: not now.**
9. **Kinds with no screen in v1.** **Answered: list them** with the
   "Not available in this version of the app" sheet.

### Open questions for the owner (notification modes)

Each with the recommended answer.

10. **UnifiedPush.** **Answered otherwise: no UnifiedPush** (owner,
    2026-10-09: "we're not doing unified push. the vettid service is
    our solution. and apps connected to vettid get to use our
    notification channel"). No fourth mode; the on-phone service is the
    path for phones without Google. The push gateway stays, for FCM and
    APNs; PUSH-GATEWAY 0.3.0 drops `unifiedpush` and "both paths".
11. **Foreground-service type.** **Answered (2026-10-09): `specialUse`** with the
    Play Console declaration (above); fall back to `remoteMessaging`
    only if Play refuses it, and never `dataSync` (6 hours a day on
    Android 15, no start from boot). Approve submitting the
    declaration and its video with the first build that has the
    service.
12. **FCM at build time.** **Answered (2026-10-09): one build**, Firebase
    initialised at runtime from Gradle properties (no
    `google-services.json`, no plugin), "not available yet" without
    them; a `foss` flavour without the Firebase library only if VettID
    is published on F-Droid. **Replaced (2026-10-11): two
    distributions.** `full` (Google Play and VettID's own releases)
    links Firebase Messaging as before; `foss` (F-Droid) contains no
    Google code. Same application id and version for both; F-Droid
    publishes the VettID-signed APK through reproducible builds (§4
    Notification modes, 4; §7).
13. **Default for existing installs.** **Answered (2026-10-09): the on-phone
    service for every install**, new and updated (the app has no other
    background path today), with POST_NOTIFICATIONS asked at the next
    open and a one-time note "VettID now notifies you in the
    background. Change this in Settings → Notifications".
14. **Notifications while the vault is locked.** A locked vault sends
    nothing (VAULT-MESSAGING §12.1, §14: "a 'vault locked, messages
    waiting' prompt would need a wake path that does not depend on the
    DEK"). **Answered (2026-10-09): accept it for now**: the app says "Vault
    locked: notifications resume after you unlock it" (status read
    from the member API at most hourly); a DEK-free "messages waiting"
    signal stays the separate future decision §14 names.
15. **The key that signs Play installs** (0.1.34; **answered
    2026-10-11: VettID's own key, option (b); replaced the same day by
    option (a)**, 0.1.36). The question was: let Google generate the
    Play app-signing key, or supply VettID's own at enrolment so that
    Google Play and F-Droid installs share a signer and members can
    move between them without uninstalling? 0.1.34 recommended, and
    the owner first chose, VettID's own key. The owner then asked
    whether giving the key to Google would let Google insert a
    backdoor, and on the answer (yes: under (b) a build signed by
    Google could replace F-Droid and direct installs too, not only
    Play installs) decided: "yeah, we need to go back to option a."
    **Answer: (a).** Google generates and holds the Play app-signing
    key; VettID's release key signs the F-Droid and direct builds and
    is never given to Google; a dedicated upload key authenticates
    uploads to Play; moving between Google Play and F-Droid or direct
    is a transfer or a recovery, never an update (§7 Signing and the
    two distributions). Follow-ups, none blocking: evaluate Google
    Play's code transparency for app bundles (to verify against
    Google's current documentation); a documented procedure for
    comparing a Play install's contents with the reproducible build.

### Open questions for the owner (wallet, presence, location; 0.1.42)

Owner, 2026-10-17: 16–27 as recommended.

Each with the recommended answer first. D8 (2026-10-17) already
decided the order, the staging networks and that the chain source is
the member's; these are the choices it left open (§4 "Wallet,
presence, location and video").

16. **How the app knows a `testnet` wallet is on testnet4.**
    **Recommended: a vault field** (the vault accepts `network:
    "testnet4"`, a small fix in the next staging release), **and an
    app-side label until then**, with "Which test network is this
    wallet on?" on a phone that lacks it. Not a wallet tag: the member
    can remove or merge tags, and they drive sharing.
17. **Default chain servers.** **Recommended: mempool.space's Esplora**
    for signet (`https://mempool.space/signet/api`) and testnet4
    (`https://mempool.space/testnet4/api`); the mainnet default is
    decided with the production approval.
18. **The member's own server.** **Recommended: an Esplora URL in W1**
    (`https` only, checked against the network's genesis block);
    **Electrum later**, after W2, if members ask; no proxy or Tor
    setting in these phases.
19. **The Bitcoin library.** **Decided (owner, 2026-10-29): ACINQ
    bitcoin-kmp** (with secp256k1-kmp), behind `:core:chain`; **BDK
    (`bdk-android`) is the fallback only if bitcoin-kmp fails
    conformance** with the vault. Reasons: +5.9 MB against +42.9 MB of
    APK, a simpler F-Droid recipe (one C library that F-Droid already
    builds, no Rust), and the vault fails closed (it re-derives and
    checks every PSBT). The price: the app writes its own coin
    selection, fee and PSBT-building code (W2). W0 spikes:
    vettid-android #217 (BDK) and #219 (bitcoin-kmp), not merged; W1:
    vettid-android #223 (conformance against the vault, 135 vectors).
20. **Receiving before the phrase is backed up.** **Recommended: no.**
    A new wallet shows no receive address until its phrase has been
    written down and checked (three words); the member may leave and
    come back, and the wallet says "Not backed up" until then. An
    imported wallet counts as backed up.
21. **Showing the phrase again.** **Recommended: yes**, from the
    wallet's ⋯ → Show recovery phrase, with the password each time
    (`item.reveal`, audited and in the feed).
22. **Presence on the Connections list.** **Recommended: no**; only on
    a connection's page and in the conversation, asked when they open.
    A list would ping every connection each time it is shown.
23. **Presence the first time.** The vault's default answers every
    connection with "Available". **Recommended: a one-time card** asking
    "Let your connections see when you're around?" with **Share with
    everyone** and **Not now** (which sets "No one").
24. **Location permissions.** **Recommended: foreground only** in L1
    and L2: while-in-use location, and a `location` foreground service
    started by the member's tap, which keeps sharing with the screen
    off; **no `ACCESS_BACKGROUND_LOCATION`**, so no Play
    background-location review (the foreground-service declaration
    only). The cost: shares start only from the app and do not restart
    by themselves after a reboot. F-Droid has no rule against either.
    Background location only if L3 (question 26) is wanted, as its own
    decision.
25. **A map.** **Recommended: no map in L1** (the position as text,
    its age and accuracy, the distance from this phone, and "Open in
    maps app" after a warning); **in L2 an embedded map** (MapLibre,
    no Google code) whose tile server the member can set, with a
    default to be chosen then and the same kind of privacy note as the
    chain server (a tile server learns which area is being looked at).
26. **The member's own location log.** **Recommended: not now**; L3
    only when members ask, and only with background location
    (question 24).
27. **A connection's location request.** **Recommended: in Approvals**,
    as the ask it is (VAULT-MESSAGING §10.4.1), with Share once, Share
    for a while and Not now; no answer is sent for Not now.
