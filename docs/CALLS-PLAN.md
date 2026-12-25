---
title: CALLS-PLAN
status: approved by the owner 2026-10-11 (D1–D11 as recommended; D1 with the owner's position of §3.1) and 2026-10-12 (§13, D12–D26 as recommended; D23 as (c))
version: 0.1.26
date: 2026-12-22
owner: Al Liebl (Mesmer)
related:
  - STAGING-DEVELOPMENT-PLAN.md (0.1.2) §2 rules, §2.4 promotion, §5 phase 2
  - CALLING-SERVICE.md (0.2.0 approved 2026-10-12; 0.2.2 current; 0.1.1 is what §5.1 describes)
  - VAULT-MESSAGING.md (0.100.26 §10.10 `call.end` reasons; 0.100.8 §10.10, §6.8, §3.6.3, §16 for §14; 0.98.1 §10.10 "Changing a call", V7; 0.28.0) §10.10 calls, §7.3, §8.5, §10.4.1, §11.10.8; (0.38.0) §14.2 trigger 5, the call wake (V4)
  - RELAY-PROTOCOL.md (0.7.1) §6.2–§6.4, §7.2 (rewritten in 0.7.0: limits per key)
  - PUSH-GATEWAY.md (0.4.4) §6, §14.2 item 13; (0.5.1) §8
  - ANDROID-PLAN.md (0.1.149 §4 "Video in calls (C4)"; 0.1.37; 0.1.71 "Sounds") §4 Notification modes, §5, §6
  - IOS-PLAN.md (0.1.91) §4 "Calls", C4
  - VAULT-RELEASES.md (0.1.19) §5.2 `calls_url`, §8.4 egress
  - vettid-android #123 (the C0 spike, not for merge) and its docs/calls/C0-FRAME-FORMAT.md
changelog:
  - 0.1.0: first draft. State read 2026-10-11 from vettid-vault
    `origin/main` (6b50425), vettid-relay `origin/main`, vettid-android
    `origin/master` (4e793592) and this repository (3a0f740); §11 has the
    references and what was not established
  - 0.1.1: approved by the owner 2026-10-11 ("i am good with it with
    the recommendations"). His question, "do we need stun and turn? i
    am not concerned about connected users seeing each other's IP",
    is answered in the new §3.1: both are still needed, TURN only as
    the fallback. Following from his position: direct media is the
    default with no reservation; the "Always relay calls" switch (V9)
    is deferred; C5 becomes the fallback and hostile-network phase and
    measures how often TURN is needed (§3, §6.1, §6.4, §7, §9, §10)
  - 0.1.2: decisions and findings since approval, in the new §12: the
    results of C0 (vettid-android #123 and its two-phone test of
    2026-10-12); the media stack confirmed (D2); AES-128-GCM frames
    for now, and cipher agility as a goal (D11); a universal APK, no
    ABI splits (owner, 2026-10-12); calls code in non-production builds
    only, and one `call.list` after unlock to learn whether a vault has
    calls; Telecom and its GrapheneOS proof move to C3. Sentences that
    had become false are corrected in place, each marked "0.1.2" (§4,
    §6.2, §6.4, §7, §8, §9, §11). The plan is otherwise unchanged and
    stays approved
  - 0.1.3 (2026-10-12): phase C2, in the new §13: its work by
    repository, the order, the exit test in measurable steps, and the
    owner decisions it needs (D12–D26), each with options and a
    recommendation. Written because the owner said on 2026-10-12 to
    start the C2 design so that C2 can begin as soon as C1's two-phone
    test passes. The edits that §6.6 and §12.7 listed for
    CALLING-SERVICE, VAULT-MESSAGING §10.10 and VAULT-RELEASES are made
    with this version (CALLING-SERVICE 0.2.0, VAULT-MESSAGING
    0.28.0, VAULT-RELEASES 0.1.19). Sentences that C2's design changes
    are marked "0.1.3" (§5.2, §6.6, §7, §12.7). **Approved by the
    owner 2026-10-12** on vettid.org #243 ("d23 should be c, all other
    d recommendations are approved"): D12–D22 and D24–D26 as
    recommended; D23 as (c), the app never pins a connection's identity
    key itself (§13.5)
  - 0.1.4 (2026-10-17): V4 specified. The VAULT-MESSAGING §14.2 text
    for the push wake of a ringing call is written and its wording
    approved by the owner 2026-10-17 (VAULT-MESSAGING 0.38.0, trigger
    5: the ordinary `notify` wake, no 5 s debounce, its own cap of 20
    an hour, no wake once the call stopped ringing; PUSH-GATEWAY 0.5.1
    §8 notes the per-token limit and the 2 s coalescing). §6.1 V4,
    §6.6, §7 (C3's exit test: a call within 2 s of another wake), §13.2,
    §13.3 step 1 and D24 say so, each marked "0.1.4". The plan is
    otherwise unchanged and stays approved
  - 0.1.5 (2026-10-23): editorial (approved by the owner and merged 2026-10-23, vettid.org #400). The
    media stack is `150.7871.04` (it carries the 256-bit key option,
    upstream PR #302; confirmed on two phones 2026-10-23, vettid-android
    #175). §6 (A), §12.2 and §12.3 say so; suite 2 is still not offered
    in form 1 (VAULT-MESSAGING 0.55.8)
  - 0.1.6 (2026-10-23): editorial (ANDROID-PLAN 0.1.71 "Sounds",
    approved by the owner 2026-10-23). §6 (A) Service and ringing: the
    ringing notification is on the `calls_v2` channel (the id changed
    once, before production release 1), whose sound is `vettid_ringtone`
    with `USAGE_NOTIFICATION_RINGTONE`, looped with `FLAG_INSISTENT`
    while it rings; missed calls have their own channel,
    `missed_calls_v2` (D7; owner decision of 2026-10-23), and every other
    notification on `calls_v2` is silent
  - 0.1.7 (2026-10-23): editorial (status as of 2026-10-23); no rule
    changes. §1 table, §7 phase table (new status column) and §13 say
    what is built (vettid-calls `main`; C1 partly in vettid-android) and
    what is not
  - 0.1.8 (2026-10-26): editorial (status as of 2026-10-26); no rule
    changes. The 0.1.5 entry above was merged (vettid.org #400), so it
    is no longer "awaiting approval". §1 and §13 say that nothing
    of calls has merged since 2026-10-23 (vettid-android #128 is still
    open and conflicting; vettid-calls has no pull request since
    2026-10-20, and the vault has none for calls since #67)
  - 0.1.9 (2026-11-11): erratum (owner decisions 2026-11-11, GC #8361 a and
    #8374 a; VAULT-MESSAGING 0.88.16). §13.2: form 2 of the shares and
    the key confirmation name both members' vault identity keys, each
    side from its own records, and so does form 2's call key (a second
    lock, GC #8387 a), so a shared connection cannot pass one member's
    call to another as its own; added before C2, in which form 2 first
    ships. The vault and app rows say so; the apps' form 2 media vectors
    are VAULT-MESSAGING §16's.
  - 0.1.10 (2026-11-14): erratum (owner decision 2026-11-14, GC #10461
    a). New §12.8: how the iPhone app keeps the media stack's logging
    off (source and archive scans, a simulator test), in place of
    Android's read-back of its log level, which the iOS build cannot
    do; what the scans and the test do not catch; `Release` carries
    no calls code (the release check of vettid-ios #269). §12.7 lists
    the IOS-PLAN edit.
  - 0.1.11 (2026-11-15): erratum (owner decisions 2026-11-14). §12.5:
    calls code is in every build on both apps, `Release` included,
    replacing the rule that production builds carry none; what a member
    sees stays gated at run time by the `call.list` probe, for incoming
    calls too, with no CallKit report for a refused one; every answer
    goes through the microphone permission (what a refusal does on
    each app); on iOS the lock screen and CallKit say "VettID call",
    and on Android the call notification's public version names
    nobody (no name at all when the member's notifications hide
    names). §12.8: the iOS guard also refuses the raw-audio taps,
    `turnLoggingId` and `TurnLoggingId`, with what it does not catch;
    `Release` now carries calls code. New §12.9: on iOS a live call
    goes on in the background (the `audio` mode, and the relay
    collection kept by long poll while the call is live, handling only
    call traffic and lock signals; the 32-event cap as built), an
    exception to IOS-PLAN §6.6. §12.4 (ARM-only release), the §6.4
    table (the button row "until 0.1.11", the incoming row) and §12.7
    follow.
  - 0.1.13 (2026-11-18): §12.10, the C1 exit test on two phones: 20
    calls Pixel 7 → Pixel 10 Pro Fold, tap to ring median 0.605 s
    (0.472 to 0.749 s); every call rang, was answered and connected.
    Ring-back on screen, decline, a glare and no answer each seen once;
    the vault's limit on unanswered calls met in an earlier run; what
    the test did not show (busy needs a third phone). §7: C1's status.
  - 0.1.12 (2026-11-17): erratum (owner decision 2026-11-17, GC #12832,
    merge go on vettid-vault#266). D25: the parent's allowlist, as built
    (vettid-vault#260, `parent/config.go`), names staging's calls host
    only; production's is added in the release that first gives
    production a `calls_url`. The owner kept the narrower list. The
    full promotion list is VAULT-RELEASES §8.4 Control 1
  - 0.1.14 (2026-11-30): C4 specified (owner-approved card GC #21125;
    for the owner's approval with VAULT-MESSAGING 0.98.0, ANDROID-PLAN
    0.1.148 and IOS-PLAN 0.1.90). V7, `call.update`, is written into
    VAULT-MESSAGING §10.10 "Changing a call": the fields, the signature
    (the call's own keys, a new role and `seq`), who may send it, one
    offer open at a time, the caller's offer winning a glare, 10 offers
    from each side in 10 minutes, and what a vault checks before it
    relays. The upgrade path from an audio call to a video call, video
    frames under video direction keys of their own, and a 2 Mbit/s video
    sender under the relay's 3 Mbit/s are there too. §2's network-change
    row, §6.1 V7 and §7's C4 row say so. No decision (D1–D26) changes;
    D5 and D15 stand. Owner decisions of Ground Control #21162: video
    frames are encrypted under video direction keys of their own (a
    distinct HKDF label, with test vectors), one-way video is not in
    C4, no signal tells that a camera is off, and CallKit's "video" on
    the lock screen is accepted. Not built
  - 0.1.15 (2026-12-01): erratum, for the owner's approval
    (owner-approved card GC #21443; VAULT-MESSAGING 0.98.1,
    ANDROID-PLAN 0.1.149, IOS-PLAN 0.1.91). V7 is built in
    vettid-vault#344 (f3c9aa4), and the C4 rulings made since 0.98.0 are
    written into VAULT-MESSAGING §10.10. §2's network-change row, §6.1
    V7 and §7's C4 row say what is built. No decision (D1–D26) changes
  - 0.1.16 (2026-12-02): desktop calls planned, for the owner's
    approval (owner-approved card GC #17709): the new §14, the plan
    for them against today's vault and relay (§8 kept them "required
    later"). It states where the desktop is, the rules VAULT-MESSAGING
    already holds a desktop to, five decisions (DD1 the media stack, DD2
    ringing from the tray, DD3 audio first, DD4 Windows and macOS first,
    DD5 how it collects during a live session, measured) and build items
    DC0–DC7. No decision (D1–D26) changes; no vault or relay change is
    expected. Not built
  - 0.1.17 (2026-12-13): §14 revised, for the owner's approval
    (checked against VAULT-MESSAGING 0.100.8). New §14.5, exit tests
    DT1–DT23: a named test for each item of §14.2, negatives included,
    as §13.4 steps 7–8 do. §14.2: both call forms and `v: 3` (form 1
    built only if staging still accepts it when DC1 starts); key
    confirmation, rule 4 and D23 named; the ICE checks (`call_id`,
    `exp`, the current `ik`, the 30 s backstop); an outgoing call
    still ringing when the session expires ends `unavailable` when the
    peer answers, not when the session ends, and an incoming one stops
    ringing on the desktop; collecting kept for a call after the
    session expires; the hold's qualifier; video offers and updates
    answered as audio until DC5; nothing of a call stored or passed
    across the IPC; rule 1 and a binding's own log sink. DC0 gains
    seven items (the webrtc-sdk commit, the key provider options,
    `DECRYPTIONFAILED`, SDP and statistics hooks, the stack's logs, a
    256-bit key patch, video in the Tauri window). DD1 states what (a)
    costs; DD2 the notification's content; DD4 Linux's cost; DD5 the
    long-poll as fallback. DC2 gains a threshold, DC4 waits on C5 for
    TCP/TLS 443, DC7 adds an iPhone and desktop to desktop; DC0, DC1,
    DC3, DC5 and DC7 and the total widen to 46–74 days. Risks become
    §14.6 and gain the stack's logs; §14.7 was §14.6. American spelling
    in §14. No decision (D1–D26) changes
  - 0.1.18 (2026-12-13): §14 revised again, for the owner's approval
    (VAULT-MESSAGING 0.100.8). §14.2: the video section's cryptors
    before any SDP with a video section, on the answering desktop too;
    `a=ssrc-group`, streams per section and rule 5's cryptor errors and
    missing keys; the `withheld` copy uses only its signed list and is
    never placed again; the `call.start` retries stop at the answer and
    reuse the inner `id`; an S10 vault when form 1 is built; `call.list`
    within a session; the hold's outgoing cases. New DD6, where
    decrypted video is drawn (recommended: a native view, so it never
    crosses the IPC). DD2 follows "Show in notifications". DC3 makes
    the video cryptors a prerequisite; DC4 reads the selected relay
    transport. DT2, DT3, DT5, DT6, DT8, DT9, DT11, DT13, DT17–DT21
    gain the matching cases. Also: no clock sweep against an S10 vault
    (its `call.list` names no call device); a `429` on the WebSocket
    upgrade starts long-polling at once, `retry_after` delaying only the
    next upgrade; DT20's crossed-key cases both ways; form 2 used at the
    vault's level; the video direction keys derived in DC3; "Names and
    message text" acts as Names for a call, and names kept off the lock
    screen. No decision (D1–D26) changes
  - 0.1.19 (2026-12-15): editorial, from VAULT-MESSAGING 0.100.13
    (vettid-vault#389). §13.4 exit test, step 4: a ringing call ends at
    the first housekeeping at or after `exp`; the pass is "within 30 s
    after `exp`" while collects return normally (housekeeping about every
    25 s), and during a relay outage the first housekeeping after `exp`.
    V2's "at least every 25 s" is marked as the original assumption. No
    decision changes
  - 0.1.20 (2026-12-18): erratum with ANDROID-PLAN 0.1.155. §12.5: on
    Android the ringing notification shows no name while the app lock
    would show on opening VettID (the owner's rule of 2026-11-02 for
    every notification; the ongoing call notice keeps the name); to be
    built in vettid/vettid-android#519. No decision changes
  - 0.1.21 (2026-12-19): erratum (as vettid/vettid-ios#416 built, on the
    owner's choice of GC #30489). §12.5: on iOS 27 a failed CallKit
    answer ends the call, so an Accept without the microphone is held
    back (fulfilled, nothing sent) while the app asks; while it still
    rings, Decline or CallKit's End sends a decline, and with the app in
    the background at the Accept it ends on this phone as missed
    (unanswered), nothing sent. No decision changes
  - 0.1.22 (2026-12-22): §13.9, the C2 exit test's first results (steps
    2, 3, 7, 9's limit, 11 and 12; GC #32367, #32410) and what they found: the
    vault's TURN pool runs dry after about 12 calls an hour
    (GC #32413), STUN is lost at a lock with the issuer unreachable, and
    three app findings (GC #32414). §13.8: step 12 showed coturn keeps
    an allocation past its credential's expiry; permissions, channels
    and media remain unsettled. No decision changes
  - 0.1.23 (2026-12-22): erratum with VAULT-MESSAGING 0.100.24 (card GC
    #32413). §5.2: moving the TURN server needs no vault release for the
    URLs the issuer answers, but the release constant `calls_stun` changes
    only with one.
  - 0.1.24 (2026-12-22): wording (card GC #32413): §5.2 "until an accepted
    answer lists STUN URLs"; §13.9 the pool's old limit in the past tense.
  - 0.1.25 (2026-12-22): erratum to §13.9 (GC #32535). Step 9's limit
    passes: the merged notification was the vault's one missed-call
    item with a count, as specified. The separate entries seen were the
    conversation's call history (§6.4; the app shows one row per call),
    and the two offers thought lost were recorded as unavailable but
    fell outside the conversation's loaded page. The feed item's second line read
    "N things"; vettid-android#525 makes it "N missed calls".
  - 0.1.26 (2026-12-22): VAULT-MESSAGING 0.100.26 (card GC #32414, the
    owner's choices a, GC #32442, and b, GC #32576): the new `call.end`
    reason `not_encrypted` for a call that could not be encrypted, sent
    by either device. §14 DC's form 1 refusal and DC3's 20 s rule, and
    DT2, DT3, DT5 (a), DT6 and DT20, end `not_encrypted`; DT5 (b), no
    connection, stays `failed`.
classification: public (no secrets; safe for github.com/vettid)
---

# 1:1 voice and video calls (plan)

## 1. Purpose and where we are

This is the plan for phase 2 of STAGING-DEVELOPMENT-PLAN §5: calls
between two connected members, built and proven on staging, reaching
production only through §2.4 there. It changes no code and no
infrastructure, and edits no other document: the edits it would need are
listed in §6.6. The owner's choices are in §9.

| Piece | State today | Where |
|---|---|---|
| Signalling spec | Written: seven `call.*` types, signed key shares, vault-signed ICE configuration | VAULT-MESSAGING §10.10 |
| Vault signalling | **Built and tested**, in every staging image (`calls` is on in S10, off in `prod.json`) | vettid-vault `features/calls`, `vms/callwire`, `features/all/all.go`, `enclave/releasecfg/*.json` |
| TURN credentials in the vault | The coturn issuer exists but **is not wired**: release builds pass no issuer, so every ICE configuration has an empty server list (no TURN, no STUN) | `cmd/vault-enclave/release.go:102`; `calls.NoServers` |
| Calling service (TURN) | **Specified. The code is built (status 2026-10-23): vettid-calls `main` (the issuer, the coturn image with `turn-agent`, `callsctl`; committed 2026-10-17, follow-ups #1 to #3 to 2026-10-20). No stack is deployed** | CALLING-SERVICE 0.1.1 |
| Relay | Nothing call-specific, and none needed (§6.2) | vettid-relay |
| Push wake for a ringing call | **Not built** (status 2026-10-23: no vault pull request since #67 touches it): call signalling wakes nothing | VAULT-MESSAGING §14.2; `vault/push.go` `wakeClass` |
| Android app | **(Status 2026-10-23: C1's signalling, media engine, state machine, audio and controller are merged, vettid-android #124 to #126, #175, #178; the call screens, #128, are open and conflict with master; unchanged on 2026-10-26.)** On 2026-10-12, only the `calls_v2` and `missed_calls_v2` notification channels and the "Missed call from …" text exist | ANDROID-PLAN §4; `:core:notify` |
| Old implementations (reference only) | Old Android app (tag `legacy-v1-final`): `features/calling/*` on the prebuilt `io.getstream:stream-webrtc-android:1.3.10`, frame encryption through its `FrameCryptor`. Old iOS: `Features/Calling` with CallKit and PushKit. Old desktop: Rust `webrtc` 0.17 behind a feature flag. Old backend (vettid-dev): coturn on EC2 with Elastic IPs (`cdk/lib/turn-stack.ts`). None works with today's vault | the archived repositories |

Two facts shape everything below. **A locked vault cannot be called**: it
does not collect its mailbox (VAULT-MESSAGING §1.1 rule 4), so the offer
waits and the caller times out. And **the media key never reaches a
vault**: the two devices agree it, the vaults only pass the public halves
along and vouch for which device made them.

## 2. How a call works end to end

A = caller, B = callee. "Exists" means in vettid-vault `origin/main`.

| # | Step | Who does it | Exists? |
|---|---|---|---|
| 1 | A taps Call. The app makes a `call_id`, a fresh KEM key pair and an SDP offer, signs the public half with the device key, sends `call.start` | A's app | No |
| 2 | A's vault checks it is not busy, checks and vouches for the share, makes its signed ICE configuration, sends B's vault `call.offer` (expires in 45 s), answers the app | A's vault | Yes; the ICE list is empty (§1) |
| 3 | B's vault checks the vouched share against A's pinned key; if held, does nothing; if busy, answers `busy`; otherwise sends `call.offer` with **its own** ICE configuration to B's app and desktops in a session | B's vault | Yes |
| 4 | B's phone rings. How the offer reaches it depends on the notification mode (§2.1) | B's app | No |
| 5 | B's app sends `call.ringing`; A hears a ring-back tone | both vaults forward once | Vault yes, apps no |
| 6 | B answers. Only now does B's app open a peer connection and gather addresses (so that calling someone never reveals their IP address unanswered). It encapsulates to A's key, signs, sends `call.answer` | B's app | No |
| 7 | B's vault vouches, forwards to A's vault, tells B's other devices `answered_elsewhere`; A's vault checks and passes the answer to A's calling device only | both vaults | Yes |
| 8 | Both apps derive `k_call`, exchange `call.ice` candidates (batched, at most 16 per message, 256 messages a call) | apps; vaults forward from memory | Vault yes, apps no |
| 9 | Media flows device to device, or through TURN when no direct path exists Every audio and video frame is encrypted under `k_call` on top of DTLS-SRTP | apps; the calling service | No |
| 10 | Either side hangs up: `call.end{hangup}` through both vaults; both record `call.ended` in the audit log | apps, vaults | Vault yes |

**The other endings.**

| Case | What happens | Exists? |
|---|---|---|
| Declined | Any of B's devices sends `call.end{decline}` while it rings; A sees "Declined"; B gets no missed call | Yes |
| Not answered | A's app sends `call.end{timeout}` at 45 s; B's vault records `call.missed` in the feed | Only if A's app sends it. **The vault has no timer**: if A's app dies first, B's devices stop ringing at `exp` by themselves but no missed call is recorded and the record stays `ringing` (§6.1 V2) |
| Busy | B's vault answers `call.end{busy}` and records a missed call | Yes |
| Callee held (daily check overdue) | No ring, no answer; A times out; B gets a missed call | Yes |
| Callee locked, or calls off in B's release | Nothing; A times out. B learns of it only if the offer is still meaningful after unlock (it is expired: no missed call today) | Yes (by absence) |
| Both call at once (glare) | Each vault is busy with its own outgoing call when the other's offer arrives, so **both calls end `busy`** and both get a missed call | That is what the code does; a tie-break is proposed (V6) |
| Network change mid-call (Wi-Fi to mobile) | ICE restart: a new offer/answer inside the same call | (0.1.14) **Specified**: `call.update` (V7), VAULT-MESSAGING 0.98.0 §10.10 "Changing a call". Before: `call.offer`/`call.answer` are once per call. (0.1.15) **Built**: the vault (vettid-vault#344) and both apps' `call.update` parts |
| App killed mid-call | The peer's media stops; its app ends the call after ICE fails (about 30 s). The dead side's vault keeps the call `active`, and so **busy, for up to 12 h** unless the peer's `call.end` arrives | Gap (V3) |
| Connection removed or blocked during a call | Both sides' calls end `unavailable` | Yes |

### 2.1 Ringing, by notification mode

| B's phone | Path of the offer | Expected time to ring | State |
|---|---|---|---|
| App open | relay WebSocket the app already holds | under 1 s (§6.2) | Transport exists; no call UI |
| App closed, **on-phone service** (the default) | the same collector, in `VaultConnectionService` | under 1 s when awake. In Doze without "Allow in background" Android suspends the network and the call is missed (ANDROID-PLAN §4, 3) | Service exists; ringing from it does not |
| App closed, **Google push** | B's vault asks the push gateway for a wake; FCM high priority; the app starts, collects, rings | 2–5 s typical, more on a sleeping phone; **not measured**, and no Firebase project exists yet | Vault wake for calls not built (V4); gateway unchanged |
| Notifications off | none | never rings; a missed call when the app is next opened | By design |

The push stays content-free: the gateway and Google learn that a wake
happened, not that it was a call (§6.5 for what iOS will force later).

## 3. Privacy and security

**Who learns what.**

| Party | Learns | Does not learn |
|---|---|---|
| Relay | That a mailbox received deposits, their sizes and times, the depositor's relay key. A call is a burst of 10–30 small deposits; a traffic observer could guess "a call started" | Who, content, keys; message types are inside the envelope |
| Vault hosts (parent) | The same bursts for a vault | Anything inside the enclave |
| The vaults | Who called whom, when, how long, audio or video; SDP and candidates pass through in memory, so both members' IP addresses are visible to both vaults during setup. History: 200 calls, no SDP, no keys | `k_call`, media |
| Calling service (TURN) | Client IP addresses, allocation times and byte counts | Who the members are (credentials name no one, V8), content |
| Google (push mode only) | That VettID was woken, and when | That it was a call; from whom |
| The other member | With a direct path: the member's public IP address (roughly city and provider) and local network addresses. When a call falls back to TURN: only the TURN server's address | — |
| Networks on the path | That the phone talks to a TURN server or to another address by UDP | Content |

**Direct or relayed (decided, D1).** Media goes directly between the
two phones whenever a direct path exists, and through TURN only when
none does. Each member's IP address is then visible to the other; the
owner accepts that between connections (2026-10-11: "they are connected
and should be trusted"). The callee still gathers no addresses before
answering (§2 step 6), which costs nothing.

### 3.1 Are STUN and TURN still needed? Yes, both

- **STUN** is how a phone behind a home router or a mobile network
  learns its own public address, so that the two phones can find a
  direct path at all. Without it only two phones on the same network
  can connect. It reveals the address to the phone itself and, through
  the signalling, to the other party, which is accepted above. It
  carries no media and costs nothing to run.
- **TURN** is the fallback for calls where no direct path exists: both
  sides behind strict (symmetric or carrier-grade) NAT, restrictive
  firewalls, some mobile and office networks. Without it those calls do
  not connect at all; they do not degrade, they fail. How often: it is
  commonly cited as roughly one call in five to ten on mobile networks.
  That is general experience, **not measured for VettID**; measuring it
  is an exit criterion of C5 (§7).
- Both are the same coturn server (§5): nothing extra is deployed for
  STUN.

What the owner's position changes:

1. Direct by default is confirmed without a privacy reservation, so TURN
   carries only fallback traffic. The cost of §5.4 is then mostly the
   idle $18 a month, and the $30 ceiling is comfortable.
2. **"Always relay calls" is deferred** (V9 and its setting are not
   built now). It is not free: a vault setting, a policy in the signed
   ICE configuration, a vault release, and the relay-to-relay case that
   failed in the old backend (§10 risk 6) to make work. With no privacy
   need behind it, that is not worth it yet. It can be added later
   without changing anything built here; the app keeps a forced-relay
   option in debug builds only, to test the fallback.
3. Same-network calls (C1) can go to staging testers before the calling
   service exists, as §7 already has it. Calls across networks wait for
   C2: today's vault gives its devices no servers at all, not even
   STUN (§1), and the app may use only servers its vault signs.

**Annoyance.** Today any active connection may ring, and the only limit
is a connection's bucket of durable messages, 2,000 at once and 60 a
minute after that (VAULT-MESSAGING §7.3, 0.100.33).
Calls are not "asks", so the cooldown and pause machinery of §10.4.1 does
not cover them, and muting a connection's asks does not mute its calls.
A connection could ring every 45 s without end, and while one call rings
every further offer becomes a high-priority missed-call item (and a push
wake). Proposed (V5): a per-connection **Calls: allowed / off** (off
answers nothing, like a locked callee, so it cannot be told from
absence), a limit on unanswered calls per connection (proposal: 3 in 10
minutes, 10 a day; beyond it no ring and one merged missed-call item with
a count), and blocking as today.

**Verification.** A call is bound to the connection's pinned identity:
each device checks the peer vault's signature under `peer_ik`, the same
key the connection's verification code (the SAS of §6.4) covers. No
separate per-call safety number is needed. **Rule for the app:** media
that does not decrypt under `k_call` is never played, because the SDP
itself is not signed (DTLS alone would not bind the call to the
connection). Residual, as specified: a member's own vault could swap
that member's shares.

**Never in the vault, logs or pushes:** media, `k_call`, SDP after
forwarding. The audit log and feed hold kinds and ids only (tested:
`calls.TestCallFlow`). The app has no recording feature; it cannot stop
the other side recording, and says nothing that suggests it can.
Android's own microphone and camera indicators show during a call.

## 4. The media stack on Android

No proprietary SDK is possible (F-Droid `foss` build, GrapheneOS). In
practice the choice is which build of libwebrtc (BSD-3-Clause with a
patent grant) to use; versions and sizes below were read from Maven
Central on 2026-10-11.

| Option | What it is | Frame encryption | F-Droid and reproducibility |
|---|---|---|---|
| **A. `io.github.webrtc-sdk:android` 150.7871.04** (0.1.5; 150.7871.01 of 2026-09-05 was the first pinned; BSD-3-Clause; arm64 library 12.3 MB) | libwebrtc with the webrtc-sdk patches (the webrtc-sdk project; 0.1.2: it also publishes iOS/macOS, desktop C++ and Rust builds with the frame cryptor, §12.1) | **Built in**: `org.webrtc.FrameCryptor` (AES-GCM; 0.1.2: AES-128-GCM only in .01; .04 also has AES-256-GCM, §12.3), the same API the old app used | A pinned Maven Central artifact is a fixed input, so the APK stays reproducible. F-Droid's policy admits free-licensed binaries from Maven Central; whether its reviewers accept this one is **not established** |
| B. `im.conversations.webrtc:webrtc-android` 149.0.0 (2026-09-09; Apache-2.0/MIT packaging; arm64 9.0 MB) | Unpatched libwebrtc, built for the Conversations app | Only the bare `FrameEncryptor`/`FrameDecryptor` hooks: VettID would write and maintain the cipher in C++ (NDK, JNI) | Same input rule. Conversations is distributed on F-Droid, so there is precedent; our own C++ would have to build reproducibly too |
| C. `io.getstream:stream-webrtc-android` 1.3.10 | What the old app used | `FrameCryptor` present | Last published 2025-09-11: stale, not proposed |
| D. Build libwebrtc ourselves | Google's source, our own artifact | As B, or carry patches | Over 20 GB of downloads and about an hour per build (F-Droid admin issue 364); the toolchain itself is downloaded prebuilt. Bit-for-bit reproducibility **not established**. Much work for little gain while A and B exist |
| E. Signal's RingRTC (`org.signal:ringrtc-android` 2.61.0) | Rust on a patched libwebrtc, shaped around Signal's signalling | Its own | AGPL (to be confirmed); a large adaptation; not proposed |
| F. No libwebrtc (Pion via gomobile, webrtc-rs, GStreamer) | Transport libraries without a phone-grade audio engine (echo cancellation, jitter buffer, hardware codecs) | — | Not realistic on a phone; webrtc-rs stays a candidate for the desktop later |

**Recommendation (D2): option A**, with B as the fallback if F-Droid
refuses A. A gives ready-made frame encryption (iOS and desktop later must
interoperate frame for frame, so one shared implementation matters) and
no security-critical C++ of our own. Its cost is trusting a
patched fork and a larger library (about 12 MB added per architecture;
0.1.2: 48.5 MB for the universal APK that is built, §12.4).
It also means CALLING-SERVICE §7 changes from "ChaCha20-Poly1305,
SFrame-style" to the FrameCryptor's AES-GCM format, keyed from `k_call`.

**Codecs.** Audio: Opus (royalty-free, in every build). Video: VP8 as the
baseline every device can do in software; H.264 only through the phone's
own hardware codec (no codec code of ours, no licence question); VP9 and
AV1 off at first (AV1 software encoding is heavy on phones; hardware
support on the test phones not established).

**Android integration.**

| Topic | Proposal |
|---|---|
| Permissions | `RECORD_AUDIO`; `CAMERA` (already declared for QR scanning); `BLUETOOTH_CONNECT`; `MODIFY_AUDIO_SETTINGS`; `FOREGROUND_SERVICE_PHONE_CALL` with `MANAGE_OWN_CALLS` (Android requires the latter, or the dialer role, for the `phoneCall` service type); `USE_FULL_SCREEN_INTENT` |
| Service and ringing | A `CallService` foreground service of type `phoneCall` for the life of a call; ringing as a `CallStyle` notification on the `calls_v2` channel (ANDROID-PLAN 0.1.71 "Sounds"), whose sound is `vettid_ringtone` with `USAGE_NOTIFICATION_RINGTONE`, looping via `FLAG_INSISTENT` while it rings (every other notification on `calls_v2`, the ongoing and outgoing call, is posted with `setSilent(true)`, so only ringing plays the ringtone); full screen when the phone is locked |
| Telecom | **Yes**, as a self-managed call through Jetpack `androidx.core:core-telecom` (part of Android, no Google services): VettID calls then behave beside mobile calls (hold, busy), Bluetooth and car buttons work, and the `phoneCall` rule is met |
| Audio routing | Earpiece, speaker, wired, Bluetooth through `AudioManager.setCommunicationDevice` (minimum SDK is 31, so only the current API); proximity sensor at the ear |
| Play | A declaration and a video per foreground service type. Since Android 14 the full-screen intent is granted by default only to apps whose main purpose is calling or alarms, so VettID may have to ask the member for it (to be confirmed at submission); without it the call rings as a banner |

**The spike (C0) must prove, before anything is committed:**

1. the `foss` flavour builds twice to the same APK with the library in
   it, and F-Droid's scanner (`fdroid scanner`, `fdroid build`) passes;
2. two test phones exchange Opus audio with `FrameCryptor` keyed from a
   32-byte key, and a wrong key gives silence, not noise or plain audio;
3. the exact key and frame format the `FrameCryptor` uses, written down
   well enough that iOS and a desktop can match it later;
4. `core-telecom`, the `phoneCall` service, microphone access after
   answering from a notification, and Bluetooth routing all work on
   GrapheneOS without Google services and on stock Android;
5. APK size and cold-start cost of the library.

*0.1.2:* proofs 2, 3 and 5 are done, proof 1 in part, proof 4 not: it
moves to C3 (§12.1, §12.6).

## 5. The calling service

### 5.1 What CALLING-SERVICE 0.1.1 says, and what to change

It specifies coturn with a small sidecar in one container, time-limited
HMAC credentials issued **inside the vault** from a shared secret, a
vault-signed ICE configuration, and frame encryption above DTLS-SRTP.
It was written before the push gateway, the release channels and the
egress controls existed. Proposed changes:

| 0.1.1 | Proposed | Why |
|---|---|---|
| The shared secret lives in the vault; how it gets there is open (§10 q1; VAULT-MESSAGING §15 item 6) | **The secret never enters a vault.** A small issuer in the calling service gives short-lived credentials to **attested vaults only**, checked against the channel's signed manifest exactly as the push gateway checks registrations (PUSH-GATEWAY §5.1). The vault fetches a credential at unlock and renews it hourly (not per call, so call setup never waits on it), and puts it in its signed ICE configuration as today | One pattern for both services; no fleet-wide secret in every enclave; rotation touches one place. The app still gets servers only from its own vault, so the service never sees who a member is |
| `username = expiry:call_id` | `expiry:<random>` | The TURN log line can then be tied to nothing |
| "Relay additions": five new deposit types | Remove: the relay sees only ciphertext and has no notion of types | §6.2 |
| One container behind a CDK construct | coturn on an instance with its own public address; the issuer separately behind an Amazon certificate | TURN needs UDP and a relay port range that no load balancer fronts; the enclave pins Amazon's roots (VAULT-RELEASES §8.4), so the issuer cannot use the Let's Encrypt certificate coturn would |
| ChaCha20-Poly1305 SFrame | The media stack's FrameCryptor format (§4) | Interoperability across platforms |
| Managed overflow (Cloudflare) | Not now | One provider until there is load |

### 5.2 Shape on staging

- **Repository** `vettid/vettid-calls` (AGPL-3.0 like the others): the
  issuer (Go; the attestation verifier is shared with vettid-push), the
  coturn configuration and a reproducible image; README for
  self-hosters.
- **Account: staging** (347272280361), not the main account. The push
  gateway went to the main account only to share the relay's load
  balancer; TURN shares nothing, and a public UDP relay is the piece
  most likely to be probed, so it stays away from the relay and the
  production data (D3).
- *0.1.3:* two stacks, `VettidOrgCallsDataStack` and
  `VettidOrgCallsStack`; the issuer behind CloudFront, not API Gateway;
  TLS on 443 in C5, not C2 (CALLING-SERVICE 0.2.0 §8.2, §4.3; D17, D18).
  The paragraph below is as approved.
- **Stack** `VettidOrgStageCallsStack`, us-east-1, one region: its own
  small VPC; one `t4g.small` with an Elastic IP, IPv4 and IPv6, in an
  Auto Scaling group of one; coturn on 3478 UDP and TCP, 443 TCP with
  TLS (for networks that allow nothing else), relay ports 49152–65535
  UDP; the issuer as a Lambda function behind an API Gateway custom
  domain (`calls.staging.vettid.org`, ACM certificate); the shared
  secret in Secrets Manager, read by both, rotated monthly with the
  previous one accepted for a day. Names: `turn.staging.vettid.org`.
- **Vault side:** a release constant `calls_url` per channel; the host
  name added to the parent's allowlist and to `lib/vault/egress.ts`; the
  STUN and TURN URLs come back from the issuer, so moving servers needs
  no vault release for those; (0.1.23) the release constant `calls_stun`
  (VAULT-MESSAGING 0.100.24), the STUN URL after an unlock until an
  accepted answer lists STUN URLs, changes only with a release.

### 5.3 Abuse and observability

- coturn: `use-auth-secret`; no TCP relaying; peers in private,
  loopback, link-local and metadata ranges denied (a TURN server is
  otherwise a door into its own network); per-allocation bandwidth cap
  (proposal 3 Mbit/s), a total cap and a per-address allocation limit.
- Issuer: attested callers only; a rate limit per source address; a
  credential lives 6 h at most.
- Logs: counters only (allocations, bytes relayed, authentication
  failures, issuer requests and refusals). No client addresses or
  usernames kept, no flow logs on this VPC (they would be a record of
  who called when). Alarms on bandwidth and on authentication failures.

### 5.4 Cost (estimate, us-east-1 list prices; not a measurement)

| | USD |
|---|---|
| `t4g.small`, always on ($0.0168/h, read from the price API 2026-10-11) | 12.3 a month |
| Public IPv4 ($0.005/h, as on the staging bill) | 3.7 a month |
| Disk, secret, DNS, issuer, logs | about 2 a month |
| **Idle total** | **about 18 a month** |
| Relayed voice: about 50–80 kbit/s each way, both directions leave the server; 45–72 MB an hour at $0.09/GB | under 0.01 per call hour |
| Relayed video (720p, 1–2.5 Mbit/s each way): 0.9–2.3 GB an hour | 0.08–0.20 per call hour |

The first 100 GB a month of an account's outbound data is free, which
covers roughly 45 hours of relayed video: on staging the traffic cost is
expected to be zero. Direct calls cost nothing. Proposed ceiling (D8):
$30 a month, with a billing alarm.

## 6. What changes in each component

### 6.1 Vault (all need a staging release; `calls` stays off in production)

| # | Change | Why (found by reading the code) |
|---|---|---|
| V1 | Wire an ICE issuer that fetches credentials from the calling service (§5.1); `calls_url` constant | `release.go:102` passes none; `Coturn` assumes a secret in the vault |
| V2 | End a ringing call at its `exp` from housekeeping: `timeout`, `call.end` to the devices, a missed call for incoming | No timer exists; housekeeping runs with every collect, at least every 25 s (the original assumption; revised in 0.1.19: about every 25 s, with no fixed upper bound, §13.4 step 4, VAULT-MESSAGING §12.2) |
| V3 | A liveness rule for active calls: the call's device sends a keep-alive (proposal: every 30 s; the call ends after 90 s of silence), and an app that restarts ends its stale call | Today a dead device leaves the vault busy for up to 12 h |
| V4 | A push wake for `call.offer` to the app, exempt from the 5 s debounce and counted separately from the hourly cap. *0.1.4:* specified in VAULT-MESSAGING 0.38.0 §14.2 (trigger 5, the call wake), wording approved 2026-10-17 | `wakeClass` wakes only for feed items, `vault.held` and the alarm |
| V5 | Per-connection call permission, a limit on unanswered calls, missed calls merged per connection (§3) | No call-specific limit exists |
| V6 | Glare: when an offer arrives from the connection the vault is itself calling, the call with the lower `call_id` wins and the other ends quietly | Both end `busy` today |
| V7 | `call.update` (a new offer/answer inside an active call) for network changes and for adding or dropping video. *0.1.14:* **specified in VAULT-MESSAGING 0.98.0 §10.10** ("Changing a call"). *0.1.15:* **built**, vettid-vault#344 (f3c9aa4); the rulings since are in VAULT-MESSAGING 0.98.1 | Was not in §10.10 |
| V8 | TURN usernames carry a random part, not the `call_id` | §5.1 |
| V9 | **Deferred (0.1.1, §3.1).** "Always relay" as a vault setting, carried in the signed ICE configuration as a policy the devices obey | So one switch covers every device; not needed while direct media is accepted |

Not changed: the key agreement, the signatures, one call at a time, no
handoff, desktops ring within a session (already in the code and tested
by `e2e.TestDesktopCalls`, so nothing here designs desktops out).

**What a connection can do today to a staging vault whose owner never
used calls:** send `call.offer`; the vault records it, sends the offer to
an app that ignores it, and after the caller gives up records a missed
call, which the app already shows as "Missed call from …". In production
(`calls` off) the same message is an unknown type and nothing happens.

### 6.2 Relay: no change

Call signalling is ordinary deposits. The relay never sees message types,
an offer (SDP at most 32 KiB plus a 1.2 KiB key) is far below the 256 KiB
payload limit, order per mailbox is arrival order, and a parked collector
is woken the moment a deposit commits (`internal/api/hub.go`; across
relay processes through the wake bus). CALLING-SERVICE §9's "relay
additions" is a misnomer. No relay release is needed.

**Latency.** An offer makes four relay hops (A's app → A's vault → B's
vault → B's app) and two vault state writes. A request to the relay took
18–20 ms on a warm connection from the workstation on 2026-10-11; a
phone adds its own network time at each end. Reasoned, not measured:
**0.3–1 s from tap to ring** when B's app or on-phone service is
connected, so ringing within two seconds is achievable there. C1's exit
test measures it.

Two limits to watch, neither needing a code change: the relay's
per-sender limit is 5 deposits a second with a burst of 20, so the app
must batch ICE candidates (the vault already caps them); and the per-IP
limit of 20 requests a second covers every vault on one host, since the
enclave's traffic leaves through the host's one address. Fine on
staging; to be checked against a full production host before calls reach
production (no exemption for vault hosts was found in
`internal/api/middleware.go`). *0.1.2:* RELAY-PROTOCOL 0.7.0 (§7.2
there) replaces the per-address limit by limits per key, so a host's
vaults no longer share one budget; this paragraph describes a relay
before it.

### 6.3 Member API and portal: nothing

Calls need no account route. The only backend work is the new stack and
the egress entry (§5.2).

### 6.4 Android

New modules: `:core:calls` (the media stack behind an interface, call
state machine, `CallService`, Telecom, audio routing; no UI) and
`:feature:calls` (screens). `:core:vault` gains the seven call types and
`callwire` (the share signatures and the key derivation, against the
vault's vectors); `:core:notify` rings from the on-phone service and
from a push wake.

| Screen or surface | States | Texts to specify later |
|---|---|---|
| Call buttons on a connection and in a conversation | enabled; disabled (vault locked, calls off for this connection, no microphone permission); 0.1.2 (until 0.1.11): **absent** in a build without calls code, and hidden for a vault that answers `call.list` with `unsupported_type` (§12.5); (0.1.11) every build has calls code, and the buttons are hidden until the probe has said the vault has calls (§12.5) | reasons for each disabled state |
| Outgoing call | calling; ringing; connecting; declined; busy; no answer; failed | one line per ending |
| Incoming call (full screen and notification) | ringing; answered on another device | "<First Last> is calling" (0.1.11: in VettID's own screen, once the phone is unlocked; what the lock screen shows is §12.5's: "VettID call" on iOS, and on Android no name unless the member shows all notification content), Answer, Decline |
| In call | audio; video; reconnecting; relayed or direct indicator; muted; speaker, Bluetooth | the encryption line; "Reconnecting…" |
| Permission prompts | microphone, camera, Bluetooth, full-screen intent | why each is asked |
| Call history (in the conversation; a list later) | outgoing, incoming, missed, with duration | — |
| Connection settings | Calls allowed / off ("Always relay calls" is deferred, §3.1) | — |
| Settings → Notifications | "Calls ring only while the vault is unlocked"; the battery line for the on-phone service | — |

### 6.5 Push gateway

Android: nothing; the fixed payload is already high priority and a wake
means "collect everything". Its 24 h lifetime is harmless: a late wake
finds an expired offer and a missed call. **iOS later** needs a second,
distinct wake: a PushKit VoIP push, which Apple requires to be reported
to CallKit at once. That makes "this wake is a call" visible to the
gateway and to Apple, and is a PUSH-GATEWAY change for the iOS phase;
V4's wake class in the vault is named so that it can carry over.

### 6.6 Proposed edits to other documents (not made in this PR)

*0.1.3:* the edits to CALLING-SERVICE, to VAULT-MESSAGING §10.10,
§11.10.8 and §15 item 6, and to VAULT-RELEASES §8.4 are now made and
approved (2026-10-12), for C2's part (V1–V3, V5, V6, V8). V4 (§14.2) is
C2's first spec follow-up: it rides in C2's vault release (D24) and its
text is to be written and approved before that release is cut
(*0.1.4:* done: VAULT-MESSAGING 0.38.0 §14.2, wording approved by the
owner 2026-10-17; PUSH-GATEWAY 0.5.1 §8 and §14.2 item 13 with it). V7 (`call.update`), ANDROID-PLAN, PUSH-GATEWAY, RUNBOOK and
STAGING-DEVELOPMENT-PLAN are still to do.

- **VAULT-MESSAGING**: §10.10 (V2–V8: timeouts, keep-alive, glare,
  `call.update`, permission and limits, the issuer; "the callee gathers no candidates before
  answering"; "media not decrypted under `k_call` is never played");
  §10.4 `connection.update` (the calls permission); §10.9 (merged missed
  calls); §11.10.8 (`calls_url`); §14.2 (the call wake); §15 item 6
  (closed by §5.1) and item 32.
- **CALLING-SERVICE**: the table of §5.1; §10's open questions answered
  or restated.
- **ANDROID-PLAN**: §4 (the screens of §6.4, the Mapping row for
  ringing), §5 (two modules, permissions, the `phoneCall` service), §6
  (phases C0–C6), §8 risks.
- **RELAY-PROTOCOL**: nothing normative; Appendix A may note that call
  wakes use the same pattern.
- **PUSH-GATEWAY**: §14.2 item 13 answered for Android ("no change");
  the iOS VoIP wake recorded as future work.
- **VAULT-RELEASES** §8.4 and `lib/vault/egress.ts`: the calling
  service's issuer host. **RUNBOOK**: a "Calling service" section.
  **STAGING-DEVELOPMENT-PLAN** §5 row 2 and §8.4: the relay question is
  answered (no change).

## 7. Phasing on staging

Test phones: Pixel 10 Pro (GrapheneOS, no Google services), Pixel 7
(stock Android), the owner's Pixel 9 Pro (GrapheneOS). Effort is working
days of implementation and review, as ranges; owner testing is extra.

| Phase | Contents | Exit test on real phones | Needs | Effort | Status (2026-10-23) |
|---|---|---|---|---|---|
| C0 | Spike (§4): library in the `foss` flavour, audio between two phones on one Wi-Fi with hard-coded signalling, frame encryption, Telecom (0.1.2: done except Telecom, which moves to C3; results in §12.1) | The five proofs of §4, written up; the owner confirms D2 | Nothing deployed | 5–8 | Partly: the spike and its results are written up (§12.1; vettid-android #123, not for merge). The F-Droid (`foss`) scanner and build check and the build on a second machine have never run |
| C1 | Voice calls through two staging vaults, app open, same network (the vault gives no servers yet) | Pixel 10 Pro ↔ Pixel 7 on S10: call, ring-back, answer, hang up, decline, busy, no answer; time from tap to ring measured 20 times | **No vault release** (S10 as it is) | 12–18 | Partly: #124 to #126 (signalling, engine, state machine, audio, controller), #175 (media stack 150.7871.04, suite 2 in the engine) and #178 (a refused `setKeys` ends the call) are merged. #128 (the call screens) has been open since 2026-10-12 and has 6 conflicts with master. (0.1.13) The two-phone exit test ran on 2026-11-18 on the Pixel 7 and the Pixel 10 Pro Fold, against staging vaults newer than S10 (§12.10) |
| C2 | The calling service on staging; vault fixes V1–V3, V5, V6, V8; 0.1.3: also the media suites as signed members and key confirmation (§12.3), detailed in §13 | The same calls with one phone on mobile data and one on Wi-Fi; app killed mid-call frees both vaults within 2 minutes; glare connects one call (0.1.3: in measurable steps, §13.4) | New service and stack; **a vault release**; host stack deploy (egress) | 12–20 (0.1.3: 14–22, for the added scope, §13.6) | The service only: vettid-calls `main` (the issuer, the coturn image with `turn-agent`, `callsctl`; committed 2026-10-17, follow-ups #1 to #3 to 2026-10-20). No stack deployed; no vault work (V1 to V8, signed suites, release C2) and no app work (§13.2) |
| C3 | Ringing with the app closed; 0.1.2: Telecom (`core-telecom`, the `phoneCall` service, `CallStyle`, answering from a notification) and its proof on GrapheneOS and stock, moved here from C0 and C1 (§12.6) | On-phone service: rings within 2 s on both kinds of phone, screen off, including after a reboot; behaviour in Doze recorded. Google push on the Pixel 7 once Firebase exists (does not block the phase); *0.1.4:* including a call that rings within 2 s of another wake of the same phone (the gateway answers that wake without a second push, PUSH-GATEWAY §5.2 step 4; the app woken by the first push must still find the offer) | **A vault release** for V4 (can ride with C2's) | 6–10 | Not started |
| C4 | Video: camera, switching cameras, adding video to a voice call, network change (V7) | Video both ways for 10 minutes; walk from Wi-Fi to mobile data without the call dropping | A vault release (V7) | 8–14 | Spec 0.98.0 and 0.98.1; merged: the vault (vettid-vault#344) and both apps' parts 1 and 2; the apps' video parts and the exit test carded |
| C5 | The TURN fallback and hostile networks | A call from a network allowing only TCP 443; a call with relay forced on one side and on both (debug option; both on one TURN server: the old backend ran two servers because this case failed there); **the share of calls that needed TURN, counted over at least 50 real calls on mobile data and home networks** (the app records direct or relayed per call, locally) and written into this plan | App only (0.1.3: and a stack deploy for TURN over TLS on 443, which D18 puts here) | 4–7 | Not started |
| C6 | Hardening: call limits and spam, battery over 24 h idle and an hour's call, Bluetooth and wired headsets, a mobile call arriving during a VettID call, accessibility, texts | A written test sheet passed on all three phones | App only | 8–12 | Not started |
| Promotion | STAGING-DEVELOPMENT-PLAN §2.4: specs merged, a published staging release, both kinds of phone, a move to the next release with call history intact, seven quiet days, the production calling service deployed, the owner's approval | — | A production vault release with `calls` listed; a production calling service (what changes in the parent, the enclave, `prod.json` and the DNS Firewall: VAULT-RELEASES §8.4 Control 1) | 3–5 plus the seven days | Not started |

Total: roughly 60–95 working days. No phase needs a relay release.
At most two staging releases a week (§2.1 there) is not a constraint:
two or three vault releases cover C2–C4.

## 8. Out of scope for now

- **Group calls.** A different service (a media router), never this one.
- **Desktop calls.** Required later; (0.1.16) planned in §14. Already kept open: the vault rings
  desktops within a session, first answer wins, shares are device-signed
  and vault-vouched. Not to be designed out: the frame format must be
  one a desktop can implement (§4 proof 3), and nothing in the app may
  assume the member has one device.
- **Call handoff between devices.** Never (owner, 2026-10-03): end the
  call and start a new one.
- **iOS.** Later. To keep in mind: CallKit must show every VoIP push as
  a call, so iOS cannot use a content-free generic wake for ringing
  (§6.5); the media stack must exist for iOS (0.1.2: it does for
  option A, §12.1; its option parity was not read).
- **Phone-network calls**, voicemail, call recording, calls with
  non-connections.

## 9. Owner decisions

**Answered (owner, 2026-10-11): all as recommended**, with one position
on D1: seeing each other's IP address is not a concern between
connections (§3.1).

| # | Decision | Recommendation |
|---|---|---|
| D1 | Direct or always-relayed media by default | **Decided: direct when possible**, TURN as the fallback only. STUN and TURN are both still needed (§3.1). The "Always relay calls" switch recommended in 0.1.0 is deferred: no privacy need, and it is not cheap. |
| D2 | The media stack | **`io.github.webrtc-sdk:android`** (libwebrtc with built-in frame encryption), confirmed or replaced after the C0 spike; fallback the Conversations build with our own cipher. *0.1.2: confirmed after C0 (§12.2).* |
| D3 | Where the calling service runs on staging | **The staging account**, one small instance in us-east-1, in its own network. The production home is decided at promotion. |
| D4 | Who issues TURN credentials | **The calling service, to attested vaults only**; the shared secret never enters a vault. This adds one host name to the vaults' egress list. |
| D5 | Voice before video | **Yes**: voice is usable from C1–C3; video follows in C4 on the same plumbing. |
| D6 | Call permission for a new connection | **Allowed**, with "Calls: off" per connection and the limit on unanswered calls. "Ask each time" adds nothing: ringing is the ask. |
| D7 | Missed calls in the feed with the caller's name | **Yes**, as the app already does ("Missed call from <First Last>"), following the member's "Show in notifications" choice, posted on the `missed_calls_v2` channel with `vettid_message` (owner decision of 2026-10-23); repeated ones merge into one item with a count. |
| D8 | Ring timeout, and the TURN cost ceiling on staging | **45 s** (as built; the spec allows up to 90). **$30 a month**, with a billing alarm. |
| D9 | Telecom integration and the full-screen ringing permission | **Yes to both**: calls behave like calls beside mobile calls; if Android does not grant the full-screen permission the call rings as a banner. |
| D10 | "Busy" tells a connection that the member is on another call | **Keep** (it is what callers expect); the alternative is to answer nothing, as a held vault does. |
| D11 | Change CALLING-SERVICE §7's cipher to the media stack's built-in one (AES-GCM) | **Yes**, if the spike documents the format; writing our own cipher in C++ is the larger risk. *0.1.2: the format is documented; it is AES-128-GCM, accepted for now (§12.3).* |

## 10. Risks

| # | Risk | Answer |
|---|---|---|
| 1 | F-Droid refuses the prebuilt library, or the `foss` build stops being reproducible | C0 proves it first; fallback option B, then D. Nothing else starts before C0 ends |
| 2 | Ringing is unreliable when the phone sleeps (on-phone service in Doze; FCM delays; no Firebase project yet) | Measured in C3; the app says plainly when background use is not allowed. This is the weakest point of a no-Google design and may stay imperfect |
| 3 | A locked vault cannot be called, and members will not expect that | Said in the app (§6.4); an enclave restart locks every vault on the host, so calls stop until each member unlocks |
| 4 | The fork behind option A slows down or changes its frame format | Version pinned; the format written down (C0 proof 3); B remains possible |
| 5 | The TURN server is abused as a free relay or as a way into its network | §5.3; its own account-level alarm and ceiling (D8) |
| 6 | A call where both sides need the relay fails when both use the same TURN server (seen in the old backend) | Rare with direct by default (both sides must lack a direct path); tested in C5; a second server costs about $16 a month |
| 7 | Android or Play policy on `phoneCall` services and full-screen intents changes | Confirmed at submission; the F-Droid and direct builds are unaffected |
| 8 | Calls add bursts to the shared production relay from staging | Small (tens of deposits a call); no load testing against it (STAGING-DEVELOPMENT-PLAN §3 risk 6) |
| 9 | Effort: the app side is the bulk and has no code to start from | Phases are cut so that each ends in something the owner can use |

## 11. Facts

Read 2026-10-11, at the commits in the changelog.

| Claim | Source |
|---|---|
| Types and roles: `call.start`, `call.list` (app, desktop); `call.offer` (connections only); `call.answer`, `call.end`, `call.ice`, `call.ringing` (devices and connections; the last two ephemeral) | vettid-vault `features/calls/calls.go` `Types()` |
| Limits: offer 45 s, ephemeral 30 s, ICE credentials 6 h, busy for at most 12 h, SDP 32 KiB, 16 candidates of 1,024 bytes, 256 ICE messages a call, 200 calls kept | same file, constants |
| State: one record per call, no SDP or keys. Audit `call.outgoing`, `.incoming`, `.answered`, `.ended`, `drop.call_share`; feed `call.missed` (high) | same file; `calls_test.go` `TestCallFlow` |
| No timers; glare ends `busy` | nothing time-driven in `features/calls`; `start` then `offer` → `busyExcept`. `housekeeping` (`vault/outbox.go:327`) runs per batch; long-poll wait 25 s (`vault/relay.go:151`) |
| ICE issuer not wired | `cmd/vault-enclave/release.go:102`; `features/all/all.go` (`ICE` nil → `calls.NoServers`); `docs/V4-NOTES.md` "Not in batch 2" |
| Calls wake nothing | `vault/push.go` `wakeClass`; VAULT-MESSAGING §14.2 |
| A connection's buckets of durable messages (2,000, refilled at 60 a minute); ephemeral not counted | `vault/ratebucket.go`, `vault/inbound.go` `dispatch` |
| A locked vault does not collect | VAULT-MESSAGING §1.1 rule 4 |
| The vault collects by long-poll | `enclave/vaultproc/vaultproc.go:196` |
| Relay limits (payload 262,144 bytes; per IP 20/s burst 40; per sender 5/s burst 20), none overridden in deployment; wake-on-deposit | vettid-relay `internal/config/config.go`, `internal/api/hub.go`, `internal/coord/wake.go`; `lib/stacks/relay-stack.ts` here |
| Egress: exact host names, Amazon roots pinned | `lib/vault/egress.ts`; VAULT-RELEASES §8.4 |
| App: no call code; service type `specialUse`; minimum SDK 31 | vettid-android `core/notify/…/VaultConnectionService.kt`, `build-logic/…/VettIdBuild.kt` |
| Library versions, dates, licences, sizes, `FrameCryptor` present or not | `maven-metadata.xml`, POMs and archive listings on repo1.maven.org |
| F-Droid policy; libwebrtc build cost; `phoneCall` rule; Play declarations | f-droid.org/en/docs/Inclusion_Policy; gitlab.com/fdroid/admin/-/issues/364; developer.android.com "Foreground service types"; support.google.com/googleplay/android-developer/answer/13392821 (read as search summaries, not in full) |

**Not established** (and how to find out):

- Whether F-Droid accepts option A, and whether today's Conversations
  build on F-Droid uses the Maven artifact: fdroiddata's metadata and
  F-Droid's own tools (C0).
- The FrameCryptor's key derivation and frame layout: the webrtc-sdk
  source (C0). *0.1.2: established, §12.1.*
- RingRTC's licence; hardware AV1 on the test phones; whether coturn
  re-checks a credential's expiry during a long call (6 h credential,
  12 h call): upstream sources and a C2 test.
- Every latency here except the one relay round trip; the vault's state
  write was not timed. FCM wake delivery times (no Firebase project).
- The exact Android 14+ rule for full-screen intents, and `core-telecom`
  on GrapheneOS: the Play article in full, and C0.
- Prices other than the instance's are list prices as known, not read
  from the price API.

## 12. Decisions and findings since approval (2026-10-12)

Added in 0.1.2. The plan above stands as approved on 2026-10-11; this
section records what C0 found and what was decided for C1 and after.
Where it differs from a sentence above, this section holds, and the
sentence is marked "0.1.2".

### 12.1 What C0 found

Source: vettid-android #123 ("Spike: calls C0", a draft that is not
merged, build `fefa1d02`) and the two-phone test recorded on it on
2026-10-12: Pixel 7 (stock Android 17) calling Pixel 10 Pro
(GrapheneOS, Android 17), same Wi-Fi, different subnets, no vault and
no server involved.

| §4 proof | Result |
|---|---|
| 1. The `foss` build is reproducible with the library in it; F-Droid's tools pass | **In part.** Three builds of `fossRelease` on one machine gave the same APK (57,618,195 bytes). The artifact has no Google Play services, Firebase or Play name in its classes or native libraries. **Not done:** `fdroid scanner` and `fdroid build`, a second machine. F-Droid's main repository already carries an app built against exactly this artifact (FluffyChat 2.10.0); whether a reviewer accepts it for VettID is still not established |
| 2. Two phones exchange Opus audio under a typed key; a wrong key gives silence | **Yes.** Connected on a direct path (host candidates, UDP, 9–10 ms round trip), Opus both ways, frame cryptor OK both ways. Sound from the Pixel 7 arrived and decrypted at the level it was recorded. The other direction is weaker evidence (the sound source hardly registered on the Pixel 10's microphone) and is to be repeated with a voice. With a wrong key, and with one side sending unencrypted, the receiver reported a decryption failure and played **silence** |
| 3. The key and frame format written down | **Yes:** vettid-android `docs/calls/C0-FRAME-FORMAT.md`, checked against the native library by a self-check on both phones. AES-128-GCM, 16-byte tag, 12-byte IV built from the SSRC and the RTP timestamp (no randomness); the frame key is the first 16 bytes of HKDF-SHA-256 of the key; 30 bytes added per frame; one byte of each audio frame stays clear and authenticated; no replay protection of its own |
| 4. `core-telecom`, the `phoneCall` service, the microphone after answering from a notification, Bluetooth, on GrapheneOS and stock | **Not done** on a phone; read from documentation and AOSP only. Moves to C3 (§12.6). Read: `core-telecom` 1.0.1 has no Google services in it; a call service needs the types `phoneCall` and `microphone` together; a `microphone` service cannot start at ring time from the background, so the app rings as `phoneCall` and adds `microphone` after the Answer tap |
| 5. APK size and start-up cost | Universal `fossRelease`: 9.1 MB → 57.6 MB (+48.5 MB); arm64 alone would add 12.7 MB. The library is not loaded until a call screen opens (confirmed on both phones); load and factory creation took 55 + 27 ms (Pixel 7) and 39 + 22 ms (Pixel 10 Pro). Process memory in a call, debug build: 221 MB and 270 MB |

Also found:

- **Both screens off for 75 s:** audio kept flowing.
- **GrapheneOS with the Network permission off:** the engine waits for
  addresses for ever, with no error. The app needs a timeout and a
  message that names the permission.
- **A receiver that failed decryption stays deaf** after the sender's
  key is corrected, until its own key is set again. The app must set
  the key again or end the call on a decryption failure.
- **The library can log key material** (the input key, the salt, the
  derived key) when its logging is at INFO or below. The app never
  turns that logging on; no key line appeared in `logcat` on either
  phone with it off.
- **One key for both directions** makes IV uniqueness rest on the two
  senders' random SSRCs differing: the app uses two keys derived from
  `k_call`, one per direction.
- **Received frames are not length-checked** in the library (read from
  the source, not tested): a peer in the call could crash the receiver.
  A denial of service by a connection; to be reported upstream.
- The same project publishes builds for iOS and macOS, a desktop C++
  wrapper and Rust bindings, each with the frame cryptor. That they
  exist was verified; whether their options match was not read.
- Not tested in C0: speech, Bluetooth and the route chips, a mobile
  network.

### 12.2 D2: the media stack is confirmed

`io.github.webrtc-sdk:android` 150.7871.04 (0.1.5; 150.7871.01 at
the spike), pinned by SHA-256 in the build (AAR
`1872dda4e3bf7d6ea6f7c6e11861332081c57081a1e62fc82fab72415c69c84c`).
The spike's conditions: the two-phone test passes (it did, with the one
direction to repeat); the owner accepts AES-128 for media
frames (§12.3); `fdroid scanner` and `fdroid build` are run on the
recipe before C1 ends (open; risk 1 of §10 stays until then).

### 12.3 D11: AES-128-GCM for now; cipher agility as a goal

- **Frames are encrypted with AES-128-GCM.** The library's key provider
  could not reach 256-bit keys in 150.7871.01. 0.1.5: 150.7871.04
  carries the option (webrtc-sdk/webrtc pull request 302) and it works
  on two phones; the app moves to 256 bits when a second suite may be
  offered: once form 1 is retired (VAULT-MESSAGING §10.10 "Mixed releases").
- **128 bits is acceptable for a first production calls release**
  (decision recorded 2026-10-12). It is said plainly where the cipher is
  specified: the frame cipher is then the weakest part of a call, below
  the key agreement's MLKEM768X25519 (CALLING-SERVICE §7, when that
  section is rewritten for D11).
- **Known-good algorithms only.** Nothing experimental is on in a
  build that members use: in particular the media stack's post-quantum
  DTLS field trial stays off outside a debug switch. Calls do not
  depend on DTLS for their secrecy; the frame encryption under `k_call`
  is what protects them (§3).
- **Cipher agility is a goal.** Media suites are versioned and
  negotiated, and the chosen suite is bound into the keys derived from
  `k_call`, so that a suite cannot be swapped under a call and a
  stronger one can be added without a flag day. On S10 the suite
  travels as an SDP attribute, which nothing signs (§3 "the SDP itself
  is not signed"): binding it into the keys is what protects it there.
  From C2's vault release it is a signed field of the call's
  signalling. Both go into VAULT-MESSAGING §10.10 with C2's edits
  (§6.6).

### 12.4 One universal APK

Owner decision of 2026-10-12: **no ABI splits.** Each build is one APK,
never one per architecture; the spike's proposal of per-architecture
APKs is not taken. With calls compiled in, an APK with all four
architectures is about 57.6 MB where it was 9.1 MB (§12.1). (0.1.11)
Staging and debug builds carry all four architectures; a release
carries ARM only (owner decision 2026-11-05, recorded in vettid-android's
build rules, not in ANDROID-PLAN). Since 2026-11-14 a
release carries calls too (§12.5): on 2026-11-14 the `full` release
went from 31.3 to 51.0 MB and the `foss` release from 30.7 to 50.3 MB.

### 12.5 Where calls code is, and how the app knows a vault has calls

- **(0.1.11) Calls code is in every build, `Release` included**
  (owner decision 2026-11-14, on both apps: "they will need to be there
  at some point, let's do it now"). This replaces the rule of 0.1.2
  that production builds carry no calls code, no media library and
  none of the calls permissions until promotion. A production APK or
  app now carries the media library and declares the microphone
  permission (asked for only when a call needs it); the
  permission texts are the ones already approved. The build checks
  require calls code instead of refusing it (Android:
  `check<Variant>Calls`, with the media stack's native libraries pinned
  for the build's architectures), and keep refusing what never ships:
  the call-test build's marker and its test switches in a release, and
  on iOS the test hooks outside debug builds. Promotion (§7) is still
  what turns calls on: a production vault release without `calls`
  answers the probe (next items) with `unsupported_type`, so production
  members see nothing of calls.
- **(0.1.11) What a member sees is gated at run time by the probe**
  below (owner decisions 2026-11-14). The call buttons (the connection
  page's Call, the calls row and the conversation's button) show only
  once the probe has said the vault has calls (on Android `READY`, or
  `IN_CALL` while a call goes on; on iOS `ready`). A
  vault without calls, or one that has not answered yet, shows none of
  them: the conversation's button is no longer shown with a "calls not
  available" notice (replacing the choice of 2026-10-12). **Incoming
  calls are gated on the same answer:** an offer rings only once the
  probe said the vault has calls, waiting for that answer within the
  same 10 s it gives an unlock that is completing (during a live call it
  does not wait: the probe has answered); otherwise it is refused, with
  no `call.ringing`, no call screen, no CallKit report (iOS) and no
  microphone prompt, and it leaves no missed-call record on this phone,
  as an offer to a locked vault does (from C2 the vault records the
  missed call, §6.1 V2).
- **(0.1.11) Answering needs the microphone.** Every answer goes
  through the microphone permission first. On iOS (until 0.1.21) a
  refused Accept, then Decline, ended the call as missed with nothing
  sent. (0.1.21: as built in vettid/vettid-ios#416, on the owner's
  choice of GC #30489, since on iOS 27 a failed CallKit answer ends the
  call.) An Accept from CallKit on a ringing call without the
  microphone is held back: CallKit's answer is fulfilled, nothing is
  sent to the vault, and the call keeps ringing for the caller while the
  app asks for the microphone, or offers Open Settings when it is turned
  off. Dismissing the prompt leaves it ringing. Once the system grants
  the microphone while the same call still rings, the app answers
  through its own gate (or the member taps the app's Answer). While the
  call still rings after a held-back Accept, the app's Decline or End
  on CallKit's screen sends a decline; the ring timeout or the caller
  hanging up ends it as missed, reported to CallKit as unanswered; a
  provider reset ends it as missed with nothing sent. If the app is in
  the background at the Accept, the call ends at once on this phone as
  missed, reported to CallKit as unanswered, with nothing sent, so the
  caller rings on until the ring runs out. Once the app has answered,
  End or a provider reset hangs up as for any call. A second Accept
  while the call is already being answered is fulfilled and leaves the
  call up. On Android a
  refused permission leaves the call ringing, with nothing answered or
  sent, and the member may Answer again or Decline, or let it ring out.
- **(0.1.11) The lock screen does not say with whom** (owner
  decision 2026-11-14; on iOS "VettID call", on Android as below). On iOS, CallKit's caller name is "VettID
  call" for every call, ringing or going on, and its handle is an opaque
  value per call, not the connection's id; the name shows only in
  VettID's own call screen, once the phone is unlocked. Android's rule
  is its call notification's public version, the one the lock screen
  shows when the member hides sensitive content: it says that a call is
  going on, never with whom. A member who lets the lock screen show all
  notification content sees the name there (the notification is
  `VISIBILITY_PRIVATE`). When the member's notifications hide names,
  Android's call notification shows no name at all, in either version.
  (0.1.20.) Nor does the ringing notification while VettID's app lock
  would show on opening the app (ANDROID-PLAN 0.1.155, D6 and
  Notification modes 8: the owner's rule of 2026-11-02 that no
  notification shows a name under the app lock's cover; the ongoing
  call notice is that rule's one exception; to be built in
  vettid/vettid-android#519).
  Names are bidi-isolated wherever they are shown.
- **The app cannot read a feature list, because there is none.**
  VAULT-MESSAGING §11.10.8 ("No list in the protocol"): no message
  carries a release's features, and an app learns that a feature is
  absent from `unsupported_type`. A rule of the form "show the call
  button when the vault's release lists `calls`" cannot be built as
  written, and this plan does not ask for one.
- **Decision for C1: one probe.** A build that has calls code (since
  0.1.11, every build) sends one
  `call.list` after each unlock. An answer means the vault has calls,
  and the call buttons are shown (§6.4). `unsupported_type` means it
  does not: the buttons are hidden for that vault until the next
  unlock. Nothing is cached across releases, since a later release may
  turn the feature on (§11.10.8 "Turning a feature on").
- This costs one request per unlock and tells the vault nothing it
  does not know. Read from vettid-vault at the S10 tag by the Android
  work for C1: `call.list` is an app and desktop type of the `calls`
  feature (§11), and an unregistered feature's types are unknown types.

### 12.6 Telecom moves to C3

Telecom integration (D9 stays "yes") and proof 4 of §4, on GrapheneOS
and on stock Android, move **from C0 and C1 to C3**, the phase that
rings with the app closed. C1 is calls with the app open (§7): it needs
a `microphone` foreground service started from the visible call screen,
which C0 showed working, and no `phoneCall` service, no `CallStyle`
notification and no Telecom registration. Those matter when a call
arrives with the app in the background, which is C3. C1's exit test is
unchanged.

### 12.7 Edits this leaves for other documents

Not made here, in addition to §6.6 (*0.1.3:* the first item is made,
approved 2026-10-12, in VAULT-MESSAGING 0.28.0 §10.10 and CALLING-SERVICE 0.2.0 §6;
the media section of CALLING-SERVICE is §6 there, not §7):

- **VAULT-MESSAGING §10.10** and **CALLING-SERVICE §7**: the frame keys
  (two direction keys from `k_call`, the provider's fixed options, test
  vectors), ending or re-keying a call on a decryption failure, the
  versioned media suite and where it is carried and signed (§12.3).
- **ANDROID-PLAN** §4 to §6: the probe (§12.5), the build rule for
  calls code ((0.1.11) now calls in every build, with the run-time
  gate of §12.5, incoming calls included), the universal APK's size,
  Telecom in C3.
- **IOS-PLAN** (0.1.10): the log guard of §12.8, its scans and its
  test. (0.1.11) The build rule that `Release` links no calls code is
  withdrawn (§12.5); the exception to IOS-PLAN §6.6 of §12.9.

### 12.8 The log guard on iOS

Added in 0.1.10 (owner decision 2026-11-14, GC #10461 a). This is how
the iPhone app keeps VAULT-MESSAGING §10.10 rule 1 ("Never enable the
media stack's logging"). The key lines §12.1 found were in 150.7871.01;
from 150.7871.04 the key derivations log sizes only, at VERBOSE (that
rule), but the rule stands.

On Android the app reads the stack's log level back and refuses to set
call keys while logging is on (`MediaLogGuard`). The iOS build of
webrtc-sdk 150.7871.04 can set its log level but not read it back.
Setting it turns the stack's output to stderr on. That was measured on
the macOS slice of the same release under `swift test`, and the iOS
build is assumed to do the same: with the level set to `none` or
`error`, a two-engine call printed about 6,300 lines. They carried ICE
username fragments, connection ids, IP addresses and ports, interface
names, SSRCs, cnames, stream ids, session ids and STUN transaction ids.
The lines carry no severity. They look like INFO, but whether VERBOSE
lines were among them was not checked. Six lines mention keys, with no
values; no key bytes were seen, but none being there is not proved. So,
in place of the read-back:

- **The app never calls the log-level setter**, nor the stack's
  tracing (the internal tracer and its capture), metrics,
  callback-logger, file-logger, RTC-event-log or AEC-dump APIs.
- **A source scan** refuses any source file that names them, so a
  lookup by a literal name (`dlsym`, `NSClassFromString`,
  `NSSelectorFromString`, `perform`) is refused too.
- **An archive scan** of the `Release` and `Staging` archives reads the
  app executable and every Mach-O file in the bundle except
  `WebRTC.framework` itself. It refuses those names as symbols, defined
  or imported (the C functions and the logger classes), and as
  Objective-C method names and selector references (the event-log and
  AEC-dump methods).
- **The limit:** a name assembled at run time from pieces is seen by
  neither scan, and a test pins that limit.
- **A test on the iOS simulator** captures stderr over a whole loopback
  call and finds nothing from the stack. It checks stderr only: a
  callback logger, file logger, event log or dump started through a
  name assembled at run time writes elsewhere and is not caught. Its
  positive control proves that the capture sees a line written to
  stderr. The setter's effect is measured only in the separate macOS
  test, off by default, because the setting is process-wide. The test
  runs on the simulator; the scans are the guarantee for the device
  build.
- **(0.1.11) The raw-audio taps and `turnLoggingId`** are refused by both scans as well,
  the iOS counterparts of what Android's guard refuses
  (`setSamplesReadyCallback`, `setPlaybackSamplesReadyCallback`,
  `setEnableVolumeLogger`): `addRenderer:` and `RTCAudioRenderer`, an
  adoption of `RTCAudioCustomProcessingDelegate` and a custom
  `RTCAudioDevice` outside the tests, each of which would hand decrypted
  audio to code outside the engine's path; and `turnLoggingId` (and
  `TurnLoggingId`), which would label the TURN traffic with an
  identifier. Limits: in the archive an adoption is found only by the
  protocol's name in the class-name section (`__objc_classname`, which
  survives stripping); "outside the tests" is the source scan's rule
  only.
- **This guard is iOS's in place of Android's read-back**: Android keeps
  `MediaLogGuard` (the level read back, call keys refused while logging
  is on); iOS, which cannot read the level back, keeps the setter
  unused and the scans and test above.
- **`Release`, iOS's production build,** (0.1.11) carries calls code
  since 2026-11-14 (§12.5), so the scans above are what keep it safe
  there: the release check runs them on the `Release` archive. Until
  0.1.11 it refused an app target that linked the calls packages
  (vettid-ios #269).

### 12.9 iOS: a live call in the background (0.1.11)

Owner decisions of 2026-11-14. A live call goes on when the member
leaves VettID (the home screen, another app, the iPhone locking), as on
Android, where the call's foreground service keeps it.

- **The `audio` background mode** (`UIBackgroundModes`), which keeps the
  app running only while a call's audio is active. iOS shows its call
  indicator, and CallKit's own call screen brings the member back. With
  no call live, VettID is suspended as before. **Not** the `voip` mode:
  that is for ringing a closed app, with PushKit, later.
- **The relay collection is kept only while a call is live in the
  background**, and stopped as soon as the call ends if the app is
  still in the background. The hold is decided at the start of the
  app's background work and checked again at its end; at the hold's
  end the collection stops after any pending hang-ups. "Live" is any phase from starting to
  active, an incoming call still ringing included. The collection goes
  on by long poll: the WebSocket is cut at the switch, so the frames it
  had leased come back after their lease (up to 60 s). Without it the
  other side's hang-up would not be received, a hang-up from the lock
  screen or a headset would not be sent, and the call would end only
  when its media failed.
- **Only call traffic and lock signals are handled while held:** the
  call's messages (`call.offer`, `call.answer`, `call.ringing`,
  `call.end`, `call.ice`), the lock signals (`vault.locking`,
  `device.unlinked`, `vault.held`), what the device layer handles by
  itself (pairing, relay tokens, identity rotation, the handshake,
  replies) and an event a device step is waiting for. Every other
  event waits for the foreground, which handles it as before; most are
  left unacked at the relay and redelivered after their lease:
  - `credential.alarm`, `sync.event` and `connection.authenticate.*`
    are never acked while held;
  - up to 32 other unsolicited events, each counted once (one that
    comes back after its lease is held again, not counted again).
    Past 32 the rest are acked and kept in memory (at most
    500, the oldest dropped) and replayed at the foreground; if any
    were dropped, the foreground ends the unlock window, forgets the
    authentication and re-reads the owner check, the alarm and the
    account. The figure 32 is as built in vettid-ios #274.
- **At the foreground** the events kept in memory are replayed, then
  the lists and the alarm are re-read. An alarm event older, in vault
  time, than the newest alarm event applied or than the alarm read is
  dropped; a dropped alarm event and a read that shows an alarm both
  end the unlock window. A redelivered list change is dropped only
  when that list's own read (requests, approvals, grants, shares,
  critical uses) was applied and already covers it, within 120 s in
  vault time. A list's mark is set only as its read is applied, while
  it is still the current read and the vault is open; a failed,
  unsupported or superseded read sets no mark. A redelivery
  after 120 s or after a restart is not guarded: it can leave a list
  stale, never security state. Messages, feed, vote and connection
  events and the state events are always applied.
- **A held background is still a background** for everything else
  (quiet reads, the settlement clock, session starts, and the count of
  backgrounds, once), and **the app
  lock's background time is unchanged** by a held call.
- This is an exception to IOS-PLAN §6.6, which closes the socket when
  the app leaves the screen; IOS-PLAN marks it "(chosen; not in the
  spec)". It goes into the App Store review notes with the microphone
  and CallKit.

### 12.10 The C1 exit test (0.1.13)

Run on 2026-11-18 by the agent through adb, on the owner's go. The owner
chose the **Pixel 10 Pro Fold** (stock Android) in place of the Pixel 10
Pro.

**Setup.**
- **Phones and build:** the Pixel 7 (caller) and the Pixel 10 Pro Fold
  (callee) ran `com.vettid.app.staging` 2.0.0-a2-staging (version code
  102, last updated on both 2026-11-14; not rebuilt for this test).
- **Vaults:** two test-only staging members. The Fold's vault ran release
  30, and the Pixel 7's a release before 32 (its app offered 32). No
  update was approved.
- **Connection:** the two members were connected for the test by a link
  invitation, comparing the safety code.
- **Screens:** the app was open and in front on both phones, with the
  screens on.
- **Network:** both on Wi-Fi, on two network names whose BSSIDs differ
  only in the first byte: likely one access point, but not strictly
  "one network".

**How it was timed.**
- **Tap time:** the caller's clock right after `input tap` on Call
  returned, so the tap itself was a little earlier.
- **Ring time:** the callee's audio service logging a new
  `USAGE_NOTIFICATION_RINGTONE` player, in millisecond device time.
- **Clocks:** both times were converted to the host's clock through each
  phone's offset from it. Each offset was measured before each call as
  the lowest round trip of five, 17 to 90 ms. Each offset can be off by
  half its round trip, and the two add, so a call's error is under
  about 70 ms.
- **Checks on each call:** a screen dump on both phones confirmed
  "<name> is calling" on the callee and "Ringing…" on the caller. The
  callee then answered, both phones showed the call's timer running 3 s
  later, and the caller hung up.

**Results: 20 of 20 calls rang, were answered and connected.**

| | Tap to ring (s) |
|---|---|
| Minimum | 0.472 |
| Median (mean of the 10th and 11th) | 0.605 |
| 90th percentile (nearest rank: the 18th of 20) | 0.696 |
| Maximum | 0.749 |

The 20 values, in order: 0.594, 0.619, 0.680, 0.571, 0.523, 0.696,
0.472, 0.729, 0.478, 0.564, 0.585, 0.749, 0.675, 0.623, 0.568, 0.558,
0.618, 0.637, 0.616, 0.538.

**The other cases, each tried once.**
- **Ring-back:** the caller showed "Ringing…" on every call (the screen;
  no ring-back tone was listened for).
- **Decline:** the callee's Decline ended the call, and the caller
  recorded "Call declined".
- **Two calls at once (a glare, a C2 case):** each side called the other
  at the same moment. One call connected (40 s, "end-to-end encrypted"
  and a running timer on both screens), and the other ended "Call not
  answered: busy".
- **No answer, and the limit on unanswered calls:**
  - An earlier run of 20 calls that nobody answered rang only for its
    first call (unanswered trial calls before it had already counted).
    From then on the callee's vault refused the offers ("Call refused:
    too many calls" in its History), as VAULT-MESSAGING §10.10 says: 3
    unanswered calls in the last 10 minutes, or 10 in the last 24 hours,
    and declined, busy and refused calls count.
  - The caller saw each of those as "Call not answered", with nothing to
    tell a refusal from no answer.
  - The counts cleared when the Fold placed one call to the Pixel 7. The
    measured run answers every call, which clears them again each time.

**What it did not show.**
- **Busy:** a call to a phone already in a call needs a third phone and
  was not made.
- **Direction and who hangs up:** the caller always hung up; the callee
  never did. The Fold called the Pixel 7 only in the glare and to clear
  the counts.
- **The callee's screen:** the ring time is the ringtone starting; when
  the incoming screen was drawn was only seen within the 2 s of a screen
  dump.
- **Audio:** no one listened, so whether either side heard the other,
  and the ring-back tone, are not checked. The calls lasted about 10 s.
- **The background:** no ringing with the app in the background, the
  screen off or the phone locked (C3).
- **Networks and phones:** no mobile data or a different network (C2),
  and not the Pixel 10 Pro or a GrapheneOS phone.
- **Releases:** the vault releases were 30 (the Fold) and one before 32
  (the Pixel 7), not S10; nothing on release 32.

## 13. Phase C2 (0.1.3; approved by the owner 2026-10-12)

Added in 0.1.3. The owner said on 2026-10-12: start the C2 design now,
so that C2 can begin as soon as C1's two-phone test passes. This
section is that design at the level of the plan. The specifications are
CALLING-SERVICE 0.2.0 and VAULT-MESSAGING 0.28.0 §10.10. The owner
approved it on 2026-10-12 with the decisions of §13.5. Status as of
2026-10-23 (unchanged on 2026-10-26): of the work in §13.2 only the vettid-calls repository (`main`: the
issuer, the coturn image with `turn-agent`, `callsctl`; committed
2026-10-17, follow-ups #1 to #3 to 2026-10-20) is built. No stack is
deployed, and there is no vault work and no app work for C2.

State when written: C1's first three pull requests are merged
(vettid-android #124–#126); the fourth and the two-phone exit test are
not done. What C1 has found so far is in §13.7.

### 13.1 C2 in plain words

After C1 two phones can call each other only on the same network,
because the vault gives its devices no servers. C2 makes a call work
across networks, and makes the vault look after a call by itself.

1. **A server.** One small machine in the staging account runs the
   standard open-source STUN/TURN server. STUN tells a phone its own
   public address so that two phones can find a direct path. TURN
   forwards the call when there is no direct path. It forwards audio it
   cannot hear: the audio is encrypted between the two phones before it
   leaves them.
2. **Who may use it.** Only a phone whose vault gave it a short-lived
   pass. Only genuine VettID vaults can get passes, by proving what
   software they run, the way they already prove it to the push
   gateway. The pass names nobody. The server's secret is never in a
   vault.
3. **The vault ends calls by itself.** A call nobody answers ends when
   its ring time is over and is recorded as missed, even if the
   caller's app has died. A call whose phone has died is noticed within
   two minutes, and both vaults are free again (today: busy for up to
   12 hours).
4. **Two people calling each other at the same moment** get one call
   instead of two "busy".
5. **Calls can be turned off per connection**, and a connection that
   keeps ringing without being answered stops ringing the phone.
6. **The cipher choice is signed.** Which media cipher a call uses is
   signed by both phones and both vaults, and each phone proves to the
   other that it holds the call's key before any microphone audio is
   sent. This is the owner's condition for ever offering a second
   cipher (§12.3).

What does not change: direct media by default (D1); AES-128-GCM frames
(suite 1) until form 1 is retired (the stack has the 256-bit option
since 150.7871.04); calls off in
production; the staging vaults use the production relay; no Google
code or key is involved anywhere in this.

### 13.2 Work, by repository

| Repository | Work | Spec |
|---|---|---|
| **vettid-vault** (a staging release, "release C2") | **V1, V8:** an issuer client: a request with a fresh key and an attestation, the pool of 4, one credential per call, the limits and backoff; the release constant `calls_url` and its checks; the enclave's allowlist entry; the parent's `DefaultAllow`; remove the `Coturn` issuer that holds a secret. **V2:** the ring timer in housekeeping. **V3:** `call.keepalive`, watched calls, the 90 s rule. **V5:** `call.permission.set` and `.list`, the unanswered-call counts, merged missed calls. **V6:** glare. **Signed suites:** form 2 of the shares, both forms vouched, the form checks; (0.1.9) `m2` names both members' vault keys, and the `calls.json` vectors for form 2's `k_call` (VAULT-MESSAGING 0.88.16). `call.list`'s new members. Vectors for `m2` and the confirmation in `calls.json`. **V4** (the push wake for a ringing call; D24), once its §14.2 text is approved (*0.1.4:* approved 2026-10-17, VAULT-MESSAGING 0.38.0). MUST-COVERAGE for all of it | VAULT-MESSAGING 0.28.0 §10.10, §11.10.8; VAULT-RELEASES 0.1.19 §5.2 |
| **vettid-calls** (new, AGPL-3.0) | The issuer (Go; the attestation and manifest code shared with vettid-push); the coturn image with its configuration and `turn-agent`; `callsctl`; reproducible builds in CI; a README | CALLING-SERVICE 0.2.0 §4, §5, §7, §10 |
| **vettid.org** | `VettidOrgCallsDataStack` and `VettidOrgCallsStack` in the staging app; `callsHost` in `lib/config.ts` and `lib/vault/egress.ts` (snapshot test); the host stack deploy; RUNBOOK "Calling service"; the release list entry and log text for release C2; the open source page lists `vettid-calls` | CALLING-SERVICE §8, §10, §11; VAULT-RELEASES §8.4 |
| **vettid-android** | Learn the vault's level from `call.list` (`v`); form 2 (`suites`, `ek_sig2`, `suite`, `offered`), key confirmation with the microphone held back on the callee; (0.1.9) both members' vault keys in `m2`, `confirm` and form 2's `k_call` (new media vectors for form 2), and the "couldn't be encrypted" text when a check fails (VAULT-MESSAGING 0.88.16); `keepalive` and `call.keepalive`; the stale sweep by `device_id`, `exp` and `now`; glare (`superseded_by`); "Calls: allowed / off" on a connection and the limited state; relay or direct recorded per call; a debug-only forced-relay switch to test the fallback (§3.1); all of it while still working against S10. No pin of a connection's identity key (D23): `docs/calls/CALL-MEDIA.md` §7 rule 6 stops calling that an open question | VAULT-MESSAGING §10.10 "Call forms", "Key confirmation", "Liveness", "Glare", "Mixed releases" |

No relay change, no member API change, no push gateway change.

### 13.3 Order

1. **Done 2026-10-12:** the owner answered §13.5 and the
   specifications say what was decided. **First spec follow-up:** the
   VAULT-MESSAGING §14.2 text for the push wake of a ringing call (V4),
   which rides in release C2 (D24); it is written and approved before
   step 6. *0.1.4:* written, and its wording approved by the owner
   2026-10-17 (VAULT-MESSAGING 0.38.0 §14.2 trigger 5).
2. **The handshake test first** (stacks, a day): the issuer's front
   deployed with a stub behind it, and a development enclave completes
   a TLS 1.3, HTTP/2 handshake against it under the pinned Amazon
   roots. If that fails, the issuer's deployment changes (CALLING-SERVICE
   §13) before anything is built on it.
3. In parallel: **vettid-calls** (issuer and image); **vettid-vault**
   (the items of §13.2, against the issuer's development stand-in);
   **vettid-android** (everything that can be tested against the
   development vault).
4. **The calling service on staging:** the data stack, the secret (by
   the operator), the service stack, the checks of CALLING-SERVICE §11.
5. **The host stack** with the issuer's name in the DNS Firewall.
6. **Release C2** cut, rebuilt independently, published as a staging
   release; each test vault moves to it with its member's approval, as
   every move does.
7. **The exit test** (§13.4), on the released staging build.
8. A later staging release refuses S10's unsigned form (D20). It is not
   part of C2.

Steps 2 to 5 need no vault release. Step 6 is the one release of C2;
V4 (C3's push wake) rides in it (D24).

### 13.4 Exit test

On the released staging build and release C2, Pixel 10 Pro (GrapheneOS)
and Pixel 7 (stock), **one phone on mobile data and the other on
Wi-Fi**, both vaults on release C2. Each step passes or fails; numbers
are written into this plan.

| # | Step | Passes when |
|---|---|---|
| 1 | Call, ring-back, answer, talk for 2 minutes, hang up; in both directions | Both hear each other; both vaults record `call.ended`; each phone's diagnostics say direct or relayed and which address family |
| 2 | Decline; busy (a third call during a call); no answer | The endings of §2; a missed call where §2 says so |
| 3 | Time from tap to ring, 20 calls | Recorded (§6.2 reasons that under 2 s is achievable; C1 measures the same on one network) |
| 4 | **No answer with the caller's app killed** right after the tap | The callee stops ringing at `exp`; its vault records one missed call; both vaults show the call `ended` within 30 s after `exp` while collects return normally (housekeeping about every 25 s); during a relay outage the call ends at the first housekeeping after `exp` (VAULT-MESSAGING 0.100.13 §10.10, §12.2) |
| 5 | **App killed mid-call**, on the caller's side, then on the callee's side | The surviving phone's vault shows the call `ended` **within 2 minutes** of the kill, and that phone can place a new call then. The killed phone's vault shows, when its app is next opened, reason `failed` and an `ended_at` within 2 minutes of the kill and before the restart (so the vault ended it, not the app's sweep) |
| 6 | **Glare:** both members tap Call within a second, 5 times | Each time exactly one call connects, with audio both ways, and no missed call remains on either phone |
| 7 | **Forced relay** (the debug switch) on one phone | The call connects through `turn.staging.vettid.org`; audio both ways; the server's `allocations` counter moves; no address or username appears in any log group |
| 8 | **Signed suites and confirmation:** a test build that sends a wrong `confirm`; one that changes `suites` after signing; (0.1.9) a test build acting as a shared connection C that passes A's call to B as its own, once re-vouching the shares and once re-signing them with its own device | The caller ends the first call as not encrypted before any audio; the second never rings (`drop.call_share` in the callee's History); (0.1.9) the re-vouched relay never rings B (`drop.call_share`), the re-signed one rings B, A refuses the answer before any key or audio, and B's call ends within about 80 s (as not encrypted, or as not connected after 60 s); separately, a genuine call through TURN on a slow network still connects (the 60 s rule does not cut it); no frame decrypts on either side |
| 9 | **Calls off** for the connection; then **4 unanswered calls in 10 minutes** | Off: no ring, nothing in the feed, the caller sees "no answer". Limit: the fourth does not ring; one missed-call item with a count |
| 10 | **Mixed:** the C2 app against a vault still on S10; the last C1 app build against a vault on release C2 | Calls connect on one network in the first case and across networks in the second, with S10's known gaps and nothing worse |
| 11 | The issuer made unreachable (the DNS Firewall entry removed on a test host) | Calls on one network still connect; a call that needs the relay fails with "could not connect"; nothing else of the vault is affected |
| 12 | A relayed call that outlasts a short-lived test credential | Recorded whether the server cuts it (CALLING-SERVICE §13); the credential lifetime (D14) is confirmed or changed |

Not in C2's exit test: ringing with the app closed (C3), video (C4),
networks that allow only TCP 443 and relay on both sides (C5), the
share of calls that need TURN (C5).

### 13.5 Owner decisions for C2

**Answered (owner, 2026-10-12, on vettid.org #243): "d23 should be c,
all other d recommendations are approved."** So D12–D22 and D24–D26 are
decided as recommended, and **D23 is decided as (c): never.** The last
column says what holds. D12–D26 continue §9's numbering. What earlier decisions already settle is not
asked again: D1 (direct by default, "Always relay" deferred), D3 (the
staging account, one small instance), D4 (credentials from the calling
service to attested vaults), D8 (45 s, $30), D11 and §12.3 (suite 1 now,
suite 2 registered, signed suites in C2's release, key confirmation
before a second suite).

| # | Decision | Options | Recommendation | Decided (2026-10-12) |
|---|---|---|---|---|
| D12 | How a vault learns that a call's device is gone (V3) | (a) The device sends `call.keepalive` every 30 s; the vault ends the call after 90 s without one. (b) The vault asks and the device answers: the same traffic, more state. (c) Nothing new: rely on the other phone noticing and hanging up, which already frees both vaults when that phone is alive. (d) Tie it to the device's session: not buildable, an app has no session and the relay does not tell a vault who is connected | **(a)**, as §6.1 V3 proposed. It is the only one that meets "within 2 minutes" when both phones die. Its cost, said plainly: the relay then sees one small deposit every 30 s during a call, so a call's length is visible to it as a pattern | **As recommended** |
| D13 | TURN credentials per call or per unlock window | (a) One credential per unlock window, renewed hourly (the approved §5.1 text): every call of the window shows the server the same username. (b) A fetch per call: call setup waits for the issuer, and the issuer and the host see when calls happen. (c) **A pool of 4 fetched at unlock and refilled in the background, one credential used per call** | **(c)**. It keeps what (a) was chosen for (a call never waits, the issuer does not learn call times) and gives each call its own username, which is what V8 wants | **As recommended** |
| D14 | How long a credential lives | 2 h; **6 h** (the vault's constant today, and §5.3's limit); 13 h (longer than the longest call) | **6 h**, with a credential never handed out in its last 2 h, and exit test step 12 to find out whether the server cuts a call at expiry. If it does, the lifetime is revisited before C4 | **As recommended** |
| D15 | The relay's bandwidth cap per call, and what the member sees at it | (a) 3 Mbit/s now (§5.3's proposal, sized for video). (b) **256 kbit/s while calls are voice only, 3 Mbit/s with C4.** At the cap packets are dropped: voice never reaches it. Text for a call that could not get a relay: (i) the plain "could not connect" in C2, the reason in the call diagnostics, a specific text in C6; (ii) a specific text now | **(b)** and **(i)**. A relay that carries only voice-sized streams is of no use to an abuser | **As recommended** |
| D16 | Total caps on staging, and whether the relay stops by itself | Caps: 100 allocations and 4 Mbit/s in total. (a) Alarms only. (b) **An alarm at 5 GB in a day, and at 30 GB in a day the relay is switched off until the operator turns it on** | **(b)**. The bandwidth caps alone do not bound cost (4 Mbit/s all day is 43 GB); the stop does, at under $3 for the worst day. While it is off, direct calls work and relayed ones do not connect | **As recommended** |
| D17 | Where the credential issuer lives | (a) **Its own small service from `vettid-calls`, in the staging account**, as a Go function behind CloudFront (D4 and §5.2, with CloudFront in place of API Gateway). (b) In the push gateway's process: no new egress name, no host deploy, 2–3 days saved; but the TURN secret then lives in the management account beside the push credentials, two services release together, and D3's separation is given up. (c) In the member API: it knows members, and the enclave does not reach it. (d) On the TURN instance: the most probed machine would parse HTTPS and attestations, and it cannot have an Amazon certificate | **(a)**. It is a stated exception to "functions are Node": the attestation verifier exists in Go and should not be written twice | **As recommended** |
| D18 | TURN over TLS on 443 in C2 or in C5 | (a) C2: C5 then stays app-only as §7 has it, at the price of a certificate and its renewal on the instance now. (b) **C5** | **(b)**. C2's exit test does not need it; C5 gains a small stack deploy | **As recommended:** C5, which therefore needs a stack deploy |
| D19 | Logging and retention on the TURN server | (a) **Counters only; coturn's own log discarded on the instance; no flow logs; the issuer logs starts and errors for 14 days.** (b) The session log kept on the instance for 24 h. (c) Shipped to CloudWatch for 14 days | **(a)**, as §5.3 has it, with (b) as a manual step during an abuse incident only, written in the runbook | **As recommended** |
| D20 | S10's unsigned form beside C2's signed one | (a) **Both in C2:** an offer carries both signatures so that an S10 vault or a C1 app on the other side still works; only suite 1 while that lasts; the first staging release cut after every release without C2 is removed refuses the unsigned form; **production never accepts it**. (b) A hard cut at C2: simpler, but calls between a moved and an unmoved staging vault fail silently, and the app needs both forms anyway to keep working against S10. (c) Keep both for good: then no second suite, ever | **(a)** | **As recommended** |
| D21 | Glare (V6) | (a) **The lower `call_id` wins; the phone whose call lost answers the winning call by itself**, while its outgoing-call screen is still showing. (b) The same, but that phone rings and the member taps Answer. (c) As today: both busy | **(a)**. The member asked for this call seconds earlier; (b) makes two people who are calling each other wait for each other | **As recommended** |
| D22 | The call limits (V5) | The proposal of §3: **3 unanswered calls in 10 minutes or 10 in 24 hours** per connection, then no ring and one merged missed-call item. To confirm: a declined call counts as unanswered; an answered call or a call back clears the counts; "Calls: off" stops both directions (the member's own calls to that connection too) | **As proposed**, with those three points | **As recommended** |
| D23 | Should the app pin a connection's identity key itself, so that the call's `peer_ik` check also holds against the member's own vault | What it would take: a store on each device of every connection's key, taken at the first sight or when the member compares the verification code; the vault handing the device each key rotation with its proof, and the device checking it; a warning screen for a changed key and a way to accept it; re-pinning after a transfer, a recovery or a new desktop, where the store starts empty and the vault must be believed again. What it would give: the member's own vault could no longer listen to a call by swapping key shares without the phone noticing, provided the other member's vault is honest. It would protect calls only: the member's own vault still reads every message and holds the member's identity key. Options: (a) in C2; (b) later, as a design of its own across calls and messages, if the threat model is changed to distrust the member's own enclave; (c) **never** | Recommended was (b). The owner chose otherwise | **(c) Never.** The app does not pin a connection's identity key itself, keeps no pin store and shows no changed-key warning. The member's own vault is trusted, for calls and messages alike (VAULT-MESSAGING §2.1). The `peer_ik` check binds a call to the connection the vault names and to the fingerprint shown; it is not a defence against the member's own vault, by design |
| D24 | Does the push wake for a ringing call (V4, a C3 item) ride in C2's vault release | (a) **Yes, if its text for VAULT-MESSAGING §14.2 is approved before the release is cut**: one release and one round of moves fewer. (b) Its own release with C3 | **(a)** | **As recommended:** it rides in release C2. Its §14.2 text is still to be written and approved before the release is cut. *0.1.4:* written and approved 2026-10-17 (VAULT-MESSAGING 0.38.0) |
| D25 | The parent's allowlist names the issuer of both channels now | (a) **`calls.staging.vettid.org` and `calls.vettid.org`**, as it names both push gateways: production's DNS Firewall does not admit the name, and production has no `calls_url`. (b) Staging's only: production's name then needs another parent change later | **(a)** | **As recommended.** *Erratum 0.1.12 (2026-11-17):* the code (vettid-vault#260) lists staging's name only, which is option (b) in effect, with its stated cost: production's name needs another parent change at promotion (VAULT-RELEASES §8.4 Control 1 lists everything that changes then). The owner kept the narrower list (owner decision 2026-11-17, GC #12832, merge go on vettid-vault#266) |
| D26 | Key confirmation in every signed-form call, or only when more than one suite is offered | (a) **Every call.** (b) Only with two or more suites offered | **(a)**: one path, tested from the first day, and audio is never sent to a device that has not shown it holds the key | **As recommended** |

### 13.6 Effort

The ranges of §7 are kept as they are. The record does not support
changing them: C0 and three of C1's four pull requests were done within
two days of the plan's approval, far faster than the ranges, but the
work that remains in every phase is bounded by other things than
writing code: the owner's tests on real phones, vault releases (at most
two a week, each with a rebuild and a move on every test phone), and
new infrastructure. C1's own exit test is not done, so even C1 has no
actual figure yet.

C2's row alone changes, **from 12–20 to 14–22**, and for scope, not for
speed: the signed suites, the key confirmation and the two forms were
not in the row when the plan was approved (§12.3 added them).

| | Days |
|---|---|
| vettid-vault | 5–8 |
| vettid-calls | 3–4 |
| vettid.org (stacks, egress, runbook, release) | 3–5 |
| vettid-android | 3–5 |
| **C2** | **14–22** |

### 13.7 What the code and C1 showed

Found while writing this, by reading vettid-vault `origin/main`
(`079cde7`) and vettid-android `origin/master` (`19a60a7a`):

1. **"Host and server-reflexive candidates"** in VAULT-MESSAGING §10.10
   (and in the vault's comment on `NoServers`) was wrong: without a
   STUN server a device has no server-reflexive candidate. §3.1 item 3
   of this plan had it right. Corrected in 0.28.0.
2. **The vault's `Coturn` issuer puts the `call_id` into the TURN
   username** and holds the secret. It was never wired; C2 removes it.
3. **256 `call.ice` messages a call** are counted for both directions
   together in the code; the specification read as if per vault.
   Written as built.
4. **`call.start`'s errors** in the specification's table lacked
   `owner_check_required` and `internal`, which the code and the app
   know.
5. **§5.2's API Gateway for the issuer**: the enclave's egress accepts
   only TLS 1.3 and requires HTTP/2 of hosts it shares connections to
   (`enclave/egress`). Whether an API Gateway custom domain gives both
   was not established, so 0.2.0 puts the issuer behind CloudFront and
   tests the handshake first.
6. **§5.2's Go issuer as a function** meets the repository's convention
   that functions are Node through `ApiFunction` (RUNBOOK). D17 grants
   the exception.
7. **§5.1's "a credential at unlock, renewed hourly"** gives every call
   of an hour the same TURN username, which works against V8's aim.
   D13's pool answers it.
8. **An S10 vault drops members it does not know** from `call.start`,
   `call.offer` and `call.answer` (it rebuilds each message from named
   members) **and refuses an unknown `call.end` reason** as
   `bad_request`. So new signed members cannot pass an S10 vault, and
   C2 adds no reason. This is what shaped D20.
9. **C1's findings**, all answered in 0.28.0: no ring timer (the caller
   sends the timeout, the callee must not); no liveness (a stale sweep
   by the phone's clock, right only for one call device); `call.list`
   without `exp` and device; ring time from the phone's clock; glare;
   no ICE servers; no signed suite field; a failed `call.start` leaves
   a call ringing unless the device sends a hang-up.
10. **PQC-MIGRATION row 5a** still says SFrame. Not edited here; it
    should follow D11 when that document is next touched.

### 13.8 Not settled

- Everything in CALLING-SERVICE 0.2.0 §13: the enclave's handshake with
  the issuer's front; whether coturn keeps a call's permissions,
  channels and media past its credential's expiry (step 12 showed only
  the allocation, §13.9); whether the pinned coturn takes several
  secrets and a change without a restart, and its exact option names;
  relay on both sides through one server; IPv6 on the test networks; the
  cost of an attestation per request at production scale.
- The share of calls that need TURN (C5), and so the real traffic cost.
- Whether C1's last pull request and its two-phone test change anything
  written here. They are not done; the specifications are corrected
  if they do.
- The state of the media stack's 256-bit option (webrtc-sdk/webrtc pull
  request 302) was re-read 2026-10-23: it is in 150.7871.04 (0.1.5).
- The vectors for the key confirmation in VAULT-MESSAGING §16 were
  computed by one script only; the vault's and the app's
  implementations must reproduce them.
- F-Droid's acceptance of the media library (§10 risk 1) is still open
  and is not a C2 item.

### 13.9 C2 exit test results (0.1.22)

Run 2026-12-21 (step 12) and 2026-12-22 (the rest) on staging release
r38. **Phones:** Pixel 10 Pro (GrapheneOS, mobile data; "Calls Ten") and
Pixel 7 (stock, Wi-Fi; "Calls Seven") on the call-test build of master
0f1be6c, later a7673bf (vettid-android#524, which shows the ICE servers
a call got); the Pixel 10 Pro Fold (Wi-Fi; "Calls Fold") on a normal
staging build of 0f1be6c. Times are UTC.

| # | Result | Notes |
|---|---|---|
| 2 | **Pass** | Decline: "Declined", no missed call. Busy: a Fold call during a 10 Pro ↔ 7 call got busy; the 7 recorded a missed call from the Fold. No answer: a missed call |
| 3 | **Pass** | 20 calls 7 → 10 Pro (Wi-Fi to mobile data), all rang: tap to ring median **0.961 s**, p90 1.485 s, max 1.799 s. Tap is the caller's `call STARTING`, ring the callee's new ringtone player, both on a host clock synced to UTC. Each call was answered, to keep the unanswered limit clear; none connected (the pool finding below) |
| 7 | **Pass** | Forced relay on the 10 Pro: audio both ways; the server counted 2 allocations and 4.2 MB relayed; no address or username in the calling service's log groups (issuer, renewer, TURN server). The vault and relay log groups were not searched |
| 9 (limit only) | **Pass** (0.1.25; first recorded as a fail) | After 3 unanswered calls in 10 minutes the next offers did not ring and updated one merged missed-call notification, which is the body of the vault's one merged missed-call item with a count, as designed (the feed item itself was not looked at on screen). The separate entries first taken for a failure were the conversation's call history (§6.4; the app shows one row per call); two offers thought lost were recorded as unavailable but fell outside the conversation's loaded page (GC #32535). The feed item's second line read "N things", now "N missed calls" (vettid-android#525). The calls-off half was not run |
| 11 | **Pass**, with a finding | The issuer's name out of the vault host's DNS allowlist for 15:18:46–15:25:36, both vaults locked and unlocked: a normal call between two Wi-Fi subnets of one site connected direct; a relay-only call failed, though with "cannot reach the network for calls" where the step expects "could not connect" (GC #32414); messages went both ways. **Finding:** the new opening had no STUN either (`ice: none`): a lock clears the STUN URLs, and they come only from an issuer answer |
| 12 | **Pass** for the allocation (operator side) | 2026-12-21: an allocation made with a 3-minute credential (`callsctl credential -ttl 3m`) was refreshed 2 and 7 minutes after the credential expired and held 14 minutes. The server does not cut an allocation at its credential's expiry, so D14 (6 h) stands. Not shown: permission and channel refreshes with an expired credential, and media on such a call (§13.8) |

**Not run yet:** steps 1, 4, 5, 6, 8, 9 (calls off), 10.

**Found:**
- **The TURN pool runs dry** (GC #32369, #32413). From about 14:10 to
  15:00 no phone opened a TURN allocation, and every call that needed
  the relay failed: 8 s gather timeout for a relay-only phone, ICE
  failure at about 15 s otherwise, with no message saying why. The
  issuer, the TURN server and the clocks were sound. A caller's vault
  spends one credential per placed call, even one that never rings, and
  a callee's vault spends one per answered call. A vault asked the issuer
  at most 4 times in any hour (the one at unlock included; 15 since
  VAULT-MESSAGING 0.100.24), and only
  when fewer than 2 credentials are left, for as many as fill the pool
  of 4 (usually 3). So about 13 calls in the hour after an unlock, and
  about 12 in any later hour, left a vault with no relay until an hour
  after the earliest of those requests. One result is not explained: a
  call into the 10 Pro 1.5 minutes after its vault was locked and
  unlocked (a fresh pool) also failed.
- **The callee's end message** (GC #32414): when a relay-only caller ends
  for want of an address, the callee shows "This call couldn't be
  encrypted", a security message for a network failure.
- **The Fold's calls** (normal build) rang but did not connect, within
  the same window; not tested after the pool refilled.

## 14. Desktop calls (0.1.16, revised in 0.1.17 and 0.1.18; for the owner's approval)

§8 kept desktop calls "required later". This section is the plan for
them, against today's vault and relay, with build items DC0–DC7. It
replaces DESKTOP-REWORK-PLAN's Phase 6, which was written for NATS
(that document is edited in its own repository once this is approved,
§14.7).

### 14.1 Where the desktop is (read 2026-12-02, vettid-desktop `main` 1df77cd)

| Piece | State | Where |
|---|---|---|
| The protocol for desktops | **Specified**: a desktop within its access session places and answers calls like an app; without a session it is not rung and its `call.start` is answered `session_required`; a call it is in outlives an expired session and ends on an access ended on purpose or an unlink | VAULT-MESSAGING §10.10 "Devices", §6.8 (0.88.13) |
| The vault | **Built**: it rings desktops in a session with the app, first answer wins (`answered_elsewhere` to the others), and applies the session rules above | vettid-vault `features/calls` |
| Relay | Nothing call-specific, and none needed (§6.2). It offers a streaming collect over WebSocket (RELAY-PROTOCOL §6.4) | vettid-relay |
| The desktop's link to its vault | Pairing, the access session, `vault.status`, and `message.new`/`sync.event` into the views (Phase 5.1). It collects its mailbox over HTTPS **every 5 s** with `wait=0` while a session is live; no WebSocket | `src-tauri/src/link.rs` (`COLLECT_EVERY`) |
| Call signaling in the desktop | **None for today's protocol.** `commands/calls.rs` has the old NATS wire shape; every call operation that would reach the vault answers "not available in this build" (only the local SDP and ICE steps act) | `src-tauri/src/commands/calls.rs`, `commands/unavailable.rs` |
| Media in the desktop | Behind the `webrtc` Cargo feature: webrtc-rs 0.17, microphone through cpal, Opus through libopus, and a frame cryptor with libwebrtc FrameCryptor's frame layout (AES-128-GCM, audio only). Its key is derived with PBKDF2 from the secret the old vault held, not suite 1's HKDF direction keys, and `webrtc/session.rs` falls back to public STUN servers, which VAULT-MESSAGING §10.10 "Vault-signed ICE configuration" forbids; both go in DC1 and DC3. Built in CI on three platforms (`calls-build`); never used against today's vault | `src-tauri/src/webrtc/`, `src-tauri/src/crypto/frame_cryptor.rs` |
| Call screens | An old `CallOverlay` (ring, accept, decline) bound to the old events | `src/lib/components/CallOverlay.svelte`, `src/lib/stores/calls.ts` |

### 14.2 What a desktop must do

A desktop is a calling device under VAULT-MESSAGING §10.10 in every
respect an app is ("Devices"), plus the session rules of VAULT-MESSAGING
§6.8 and the hold rules of its §3.6.3. VAULT-MESSAGING §10.10 is the one
normative source; this list only names, by its headings, what DC1 and
DC3 must build, so that nothing an app does is left out on a desktop.
§14.5 names a test for each item, negatives included.

- **"Call forms" and "Mixed releases"**: form 2 always implemented,
  and used at the level the vault answers; suite 1 only,
  and the vault's level learned from the `call.list` it sends after
  each unlock, within an access session (a desktop whose session starts
  after the unlock sends it then; nothing is cached across an unlock;
  no `v`: S10; `v: 2`: C2; `v: 3`: form 1 retired). With `v: 2` a
  `call.start` carries form 1 as well as form 2, and a form 1 answer is
  taken under the fail-closed rules 1–3; with `v: 3` the desktop sends
  form 2 only and refuses a form 1 answer (`call.end{not_encrypted}`,
  rule 2).
  Form 1 is built only if staging still accepts it when DC1 starts
  (§14.4); without it, a desktop whose vault answers without `v` or
  with `v: 2` offers no calls, rings for none, and says that its vault
  needs a newer release; with it, against an S10 vault it does what
  "What S10 leaves to the device" says (form 1 only, no keep-alives,
  `call.end{timeout}` as caller, and a C2 type answered
  `unsupported_type` taken as not offered), except the stale sweep by
  its own clock, which it never runs: S10's `call.list` names no call
  device, so the sweep could end the member's call on the phone. "Signed key-exchange shares" and "Media suites
  and keys": the hybrid X25519 + ML-KEM-768 KEM (MLKEM768X25519),
  `k_call`, `k_confirm`, the audio and video direction keys (both in
  DC3, the video ones for rule 2); the
  VAULT-MESSAGING §16 vectors, the negative ones included (and form 1's
  if form 1 is built), reproduced by the desktop's code.
- **"Key confirmation"**: as caller, nothing of a form 2 answer used
  (no key set, no SDP applied, no frame sent) before `confirm`
  verifies, and frames sent at once after, muted or not; as callee, no
  outgoing track, microphone or camera, enabled before the first frame
  decrypts; the call ended `not_encrypted` 20 s after its connection is
  established without a decrypted frame, and ended `failed` 60 s after
  its `call.answer` without a connection; each with its own text.
- **"Rules for a device" 1–7**, where a call could otherwise go out
  unencrypted: the stack's logging never enabled (rule 1, and the last
  item of this list); both cryptors created and enabled before any SDP
  is applied and never disabled, and the video section's cryptors
  created and enabled before the first SDP with a video section is
  applied, by the answering desktop too, even for an offer whose video
  it rejects (`port 0`); the "Sections" check of the SDP before it
  reaches the stack; remote `a=ssrc` and `a=ssrc-group` lines removed,
  and more than one received stream of a section (audio, or video at
  the same time) ending the call; a sender without a key sending
  nothing (rule 4: the calling desktop sends no frame before its key is
  set); `DECRYPTIONFAILED`, any cryptor error, or a missing key once
  the keys are set and media flows, ending the call (rule 5); the
  `peer_ik` check, with no
  pin of the desktop's own (D23: no pin store and no changed-key
  warning; the check is not a defense against the member's own vault,
  by design); and a hang-up before the desktop's own `vault.lock`.
- **"Vault-signed ICE configuration"**: before any server is used,
  `ice_sig` verified under the vault's current `ik`, its `call_id` the
  call's, and its `exp` not passed; a configuration that fails any of
  these is not used, and no server comes from any other source (no
  public STUN fallback). The `withheld` copy (VAULT-MESSAGING 0.97.0)
  kept as the call: only its signed list is used (a STUN entry, or
  none), and the call is never placed again. The 30 s backstop of its "Order":
  a `call.answer` or `call.ice` that arrives before the `call.start`
  answer is kept until that answer arrives or 30 s pass, and a
  `call.end` for it ends the pending call. The credentials go to the
  media stack and nowhere else.
- **Ringing and ending, as a device**: with no answer to `call.start`,
  the same request (the same inner `id`) sent again at 10 s and 20 s
  and the call ended at 30 s (VAULT-MESSAGING 0.97.0); the timer stops
  when the answer arrives, and the call then rings until its `exp`; a
  repeated `call.offer` ignored; a callee ringing for the offer's `exp`
  minus its `ts` by the vault's clock, whatever the desktop's own clock
  says; a callee never sending `timeout`; glare as "Glare" says; the
  sweep of stale calls at start (`call.list`, its own `device_id`),
  which matters after a crash or a sleep; "Permission and limits"
  (`calls_off`, `call.permission.set` and `.list`, `limited`); no call
  offered to a service connection.
- **No addresses before answering** (§2 step 6; VAULT-MESSAGING §10.10
  "Ringing"): the callee's desktop gathers no candidates and opens its
  peer connection only on Answer.
- **First answer wins**: a desktop that rings stops at
  `call.end{answered_elsewhere}`. One whose answer arrives after
  another device's gets `call.end{unavailable}` ("Answering"); it
  stops at once, with no microphone opened and no frame sent, and shows
  the call as ended.
- **Sessions (VAULT-MESSAGING §6.8, 0.88.13)**: no ring and no
  `call.start` without a session. A call the desktop is in outlives an
  expired session. For an **active** call only that call's
  `call.keepalive`, `call.ice`, `call.update` and `call.end` pass. For
  its own outgoing call still ringing, only its `call.end` passes, and
  the vault's `call.ice` and `call.end`, the ring timer's
  `call.end{timeout}` included, reach it; the vault ends that call
  `unavailable` because the desktop cannot receive the answer, so it
  ends when the peer answers, not when the session ends. So the desktop
  keeps collecting while it is a call's device, whatever its session
  (DD5), and stops when the call ends. An incoming call that rings when
  the session ends stops ringing on the desktop at once, by the
  desktop's own decision: its answer would not pass, and the vault's
  later `call.end` for it may not reach it. Access ended on purpose
  ends the call (`unavailable`): the member's End access, "Deny and end
  access now", an unlink, **and the desktop's own End session**, so the
  desktop warns before that ends a call.
- **The hold (VAULT-MESSAGING §3.6.3)**: a held vault rings no device
  and answers a desktop's `call.start` `owner_check_required`. With the
  hold off, or while `hold_off_until` still holds it off, a desktop may
  answer while the daily check is due, but a call answered at or after
  the deadline ends `unavailable` when the hold begins; a call answered
  before the deadline continues; a ringing one stops with
  `call.end{unavailable}`. The desktop's own outgoing call still ringing
  when the hold begins is ended `unavailable`, and one the peer answers
  while the vault is held is ended the same way, never made active.
  While held, only `call.end`, `call.ice`,
  `call.update` and `call.keepalive` of a call answered before the
  deadline pass.
- **"Liveness" and "Changing a call"**: the keep-alive every 30 s from
  the moment the call is active on the desktop; `call.update` with its
  signature and `seq`, built in DC1 and DC3 for ICE restarts and for
  the audio-only answers below; the 12 h end, a MUST once a call has
  carried video, with the video SSRC check (DC5).
- **Audio only until DC5** (DD3): a desktop without video answers a
  video `call.offer` with audio (its video section rejected,
  `port 0`, as "Glare"'s table and "Changing a call" allow), and a
  peer's `call.update` offer with `media: "video"` with
  `media: "audio"`; it answers a peer's ICE restart (`call.update`,
  `media: "audio"`) as any device does. Before it applies such an
  offer or update it creates and enables the video section's cryptors
  (rule 2), and its camera stays off. It rings for a video call
  rather than refusing its SDP, so a phone's video call reaches the
  member's desktop as a voice call.
- **Nothing of a call is stored, and nothing crosses the IPC**: keys,
  `k_call`, `k_confirm`, the frame keys, the TURN credentials, SDP and
  candidates stay in memory in the Rust process, are wiped after use
  and are never written to disk; the webview gets only what the screens
  show (the connection, the call's state and reason, mute). Decrypted
  video does not cross the IPC either, unless the owner decides
  otherwise (DD6).
- **Nothing in the call reaches a log** (rule 1; §12.8 for the phones):
  no SDP, candidates, addresses, keys, frame contents, or TURN usernames
  and credentials, in the desktop's own logs, its console output or a
  crash report. Not calling the stack's log setter is not enough with a
  Rust binding: LiveKit's Rust crates register a log sink for the stack
  by default, and §12.8 measured on macOS that the stack still printed
  about 6,300 lines of ICE details with its level set to `none` or
  `error`. DC0 establishes how the chosen binding's sink is kept off and
  what still prints; DC3 and DC7 test it (§14.5, DT22
  and DT23).

### 14.3 Owner decisions (with recommendations)

| # | Decision | Recommendation |
|---|---|---|
| DD1 | **The media stack.** (a) libwebrtc, the phones' engine (webrtc-sdk, at least the phones' 150.7871.04), through Rust bindings (one candidate, not yet checked: LiveKit's Rust crates over webrtc-sdk); (b) the webview's own WebRTC (WebView2, WKWebView, WebKitGTK), with frames encrypted in a script transform; (c) webrtc-rs, as scaffolded | **(a), confirmed or replaced by the DC0 spike.** Several of the "Rules for a device" (§14.2) are behaviors of libwebrtc's frame cryptor that the phones already rely on, and its frame format, echo cancellation, codecs and network handling are proven there. (b) puts the frame keys into the webview, beside the page's script, and its WebRTC differs per platform (WebKitGTK's is a build-time option; whether the distributions' builds have it is not checked). (c): the scaffold has no echo cancellation, noise suppression or video encoding of its own (what webrtc-rs itself offers is not checked); all of it, and the cryptor rules, would be ours to build. **What (a) costs**, each shown or measured in DC0: echo cancellation runs in the stack's audio processing, so the microphone and the speaker go through the stack's audio device module rather than the scaffold's cpal, or the far-end audio must be fed to it; video frames come out of the stack in Rust and must be drawn in the Tauri window, which DD6 decides; and ringing from the tray needs the stack and the collect alive with the window closed, which the OSes' power rules (App Nap on macOS, efficiency mode on Windows) may slow |
| DD2 | **Ringing with the window closed.** The desktop keeps running in the tray and rings with an OS notification, or rings only while its window is open | **In the tray, while the app runs with an access session** (DESKTOP-REWORK-PLAN Phase 7's background mode; without a session the vault doesn't ring it). No start at sign-in unless the member turns it on. **The notification** follows a "Show in notifications" setting on the desktop, as the apps' does (ANDROID-PLAN §4 Notification modes): with Names (the default) "Incoming call from" the connection's name, and "Names and message text" acting as Names for a call; with Nothing a call from VettID without a name; never an email address or anything of the call. Names are kept off the lock screen, and the notification out of the OS's notification history, where the OS allows. It is withdrawn when the ringing stops and at a lock, a hold or an unlink |
| DD3 | **Video in the first pass** | **No: audio first** (DC1–DC4), video in DC5, as D5 did for the phones. Until DC5 a desktop answers video as audio (§14.2 "Audio only until DC5") |
| DD4 | **Platforms** | **Windows and macOS first; Linux best effort** (PipeWire, the camera portal), not blocking the exit test. Linux is not in §14.4's total: its audio and camera paths, WebKitGTK and its packaging are estimated at 5–10 more working days, to be refined by DC0 |
| DD5 | **How a desktop collects while its session is live.** Today's collect (`wait=0` every 5 s, holding the link's lock) would add up to 5 s to ringing and to every step of answering and ICE. Options: (a) the relay's WebSocket collect (RELAY-PROTOCOL §6.4; vettid-relay serves it); (b) a long-poll (`wait` up to 25 s, which the device crate already does, and which a deposit wakes at once), run without holding the link's lock | **Decided in DC2 by measurement**, for the whole live session (a ring arrives through the collect, so a switch at the ring is too late). Not switched between the two mid-call: a message leased to one collect reaches the other only when its lease ends. If (a) is chosen, (b) stays as the fallback when the WebSocket cannot be opened. Either way the desktop keeps collecting while it is a call's device after its session expires (§14.2 "Sessions") |
| DD6 | **Where decrypted video is drawn.** (a) By a native view of the Rust process over the Tauri window: decrypted frames never leave the Rust process; (b) copied to the webview over the IPC, a copy per frame: decrypted video crosses the IPC into the page's process, beside its script (keys and credentials still never do), an exception to §14.2 "Nothing of a call is stored, and nothing crosses the IPC" | **(a)**: the boundary of §14.2 holds for video as for audio. DC0 item (7) shows (a) on Windows and macOS; if it cannot be done, (b) comes back to the owner as that exception, with what it costs |

### 14.4 Build items

| Item | Contents | Exit test | Needs | Effort |
|---|---|---|---|---|
| DC0 | **Spike** (no merge): DD1's stack built on Windows and macOS, its size, its build time, and where its binaries come from (built from source, or a pinned prebuilt with a checksum); one audio call between the desktop and a phone on one network with hard-coded signaling, frames encrypted under suite 1 both ways; echo cancellation heard on laptop speakers. **It also establishes**, each in writing: (1) the webrtc-sdk commit the bindings pin, and whether it carries upstream pull requests 297, 302 and 311 (the magic bytes, `keySize`, the key-derivation logs), as the phones' `a545de4` does; (2) each key provider option of VAULT-MESSAGING §10.10's table, set to its value through the bindings: on a first reading they offer no `key_size` or `uncrypted_magic_bytes` and derive with PBKDF2 by default, so HKDF is set explicitly, and the other two are shown to be at their safe values or patched; (3) `DECRYPTIONFAILED` and the missing-key state reaching the desktop's code; (4) a way to edit the remote SDP before the stack applies it, and statistics that list the received streams of each section; (5) the stack's log output over a whole call with the bindings' default sink and with it off (rule 1; §12.8's measurement); (6) what a patch for `keySize` 256 costs, for cipher agility (§12.3); (7) a video frame drawn in the Tauri window by a native view (DD6 (a)) | A written result for each item, as §12.1 is for C0, and the owner's confirmation of DD1 | Nothing deployed | 8–12 |
| DC1 | **Signaling** in the device engine (`crates/vettid-vms`, `crates/vettid-device`): the `call.*` types of VAULT-MESSAGING §10.10 in form 2, and in form 1 only if staging still accepts form 1 when DC1 starts; the levels `v: 2` and `v: 3`; the KEM, the signatures and the vault's vouching checked, `k_call` and the key confirmation, `ice_sig` with its checks; `call.update` (its signature and `seq`); the vectors of VAULT-MESSAGING §16; the session rules of §14.2 | Unit tests on the vectors, negatives included, and §14.5's DC1 tests; a desktop and a phone exchange offer, answer and confirmation through two staging vaults (no media) | Nothing deployed | 7–12 |
| DC2 | **Collecting for calls** (DD5): the WebSocket collect and the long-poll measured, one chosen (the long-poll kept as the fallback), run for the live session without holding the link's lock, and kept for a call after the session expires | Time from the caller's tap to the desktop ringing, measured 20 times: the median under 2 s and none over 5 s (chosen); a call's ICE exchange not slowed by the collect; a call goes on after the session expires; a WebSocket upgrade refused with `429`: long-polling starts at once, a call event arrives over HTTPS during the backoff, and no upgrade is tried before the `retry_after` (DT17) | Nothing deployed | 3–5 |
| DC3 | **Audio calls**: place, ring (with the window open and in the tray), answer, decline, hang up, busy, no answer, ring-back; first answer wins with a phone of the same member ringing too; a call through an expired session and its end on End session; ringing stopped when the session ends; video offers and updates answered as audio, and ICE restarts, with the video section's cryptors created and enabled before such an SDP is applied and the camera off (a prerequisite: rule 2); the old `calls.rs` wire shape and screens removed | Desktop ↔ phone on staging: each case once, "first answer wins" both ways (the desktop answers, the phone answers), and §14.5's DC3 tests | DC1, DC2 | 10–15 |
| DC4 | **TURN**: the vault's servers used (UDP, and TCP/TLS 443 when C5's are), the `withheld` copy kept as the call, only its signed list used and the call never placed again (VAULT-MESSAGING 0.97.0) | A call with the desktop on a network that blocks UDP, the selected candidate pair read from the statistics as relayed, and its transport recorded, with no address logged; a genuine call through TURN on a slow network not cut by the 60 s rule | The calling service as C2 has it; the TCP/TLS 443 case only once C5 has deployed it | 2–4 |
| DC5 | **Video**: camera, adding and dropping video with `call.update`, the video direction keys (derived in DC3) in use, a network change mid-call, video drawn in the window (DD6) | Video both ways for 10 minutes with a phone; Wi-Fi to wired and back without the call dropping; §14.5's DC5 tests | DC3 | 10–16 |
| DC6 | **Devices and permissions per OS**: microphone and camera permission prompts and their refusal (macOS usage strings and the hardened runtime's entitlements; Windows "Let desktop apps access your microphone/camera"; Linux portals), choosing devices, a headset plugged in mid-call, what the member sees when a permission is off | A written test sheet passed on Windows and macOS | DC3 (DC5 for the camera) | 3–5 |
| DC7 | **The desktop exit test**: DC3–DC6's cases and §14.5 on Windows and macOS against an Android phone and an iPhone on staging, with the phone and the desktop of one member ringing together, and desktop to desktop (two members' desktops) | All cases pass, written up in this section | All the above | 3–5 |

Total: roughly 46–74 working days (Linux on top, DD4), after C2 (the
vault's form 2 and the calling service) and alongside C4. No vault or
relay release is expected: the vault rings desktops already. If DC1
finds a gap in the vault (a rule it does not hold for desktops), it is a
vault card, not a desktop workaround.

### 14.5 Exit tests

Each item of §14.2 has a named test. Each passes or fails, and the
results are written into this section, as for §13.4. A case that needs
a misbehaving other side uses a test build of the phone app or a test
harness on staging, as §13.4 step 8 does; never a switch in a desktop
build a member can run. A case a staging vault stops before the desktop
sees it (a tampered share, a wrong `peer_ik`, a bad `ice_sig`) is a unit
test on the desktop's code, with the VAULT-MESSAGING §16 vectors and
altered copies of them.

| # | §14.2 item | Test | Passes when | In |
|---|---|---|---|---|
| DT1 | Call forms | Unit: the §16 vectors, negatives included. Staging: a call desktop ↔ phone | Every vector reproduced and every negative refused; the call is form 2 with key confirmation | DC1 |
| DT2 | Call forms | Unit: a `v: 3` vault and a form 1 answer to the desktop's form 2 offer. Staging: the desktop against a `v: 2` vault; once a release with `v: 3` is on staging, a form 1 answer (a test build) to the desktop's form 2 offer. If form 1 is built: the desktop against an S10-era vault (no `v`) | Unit: `call.end{not_encrypted}`, no key set. `v: 2`: form 1 sent too and a form 1 answer taken, or, without form 1, no calls and the text. Staging `v: 3`: the answer dropped (`drop.call_share`) and the call rings on until it ends. S10: form 1 only, no `keepalive` and no `call.keepalive`, `call.end{timeout}` sent as caller at `exp`, no clock sweep (a phone's live call is left alone), and an `unsupported_type` answer taken as not offered, with nothing else broken | DC1, DC3 |
| DT3 | Key confirmation | A test build of the phone answers the desktop with a wrong `confirm`; one answers, correctly signed and confirmed, with a `suite` not in the offered list; one calls the desktop with `suites` changed after signing; unit: an offer whose `m2` signatures fail | Wrong `confirm`, and a `suite` not offered: the desktop sets no key, applies no SDP, sends no frame, ends `not_encrypted` and says the call could not be encrypted. Changed `suites`: the call never rings (`drop.call_share` in the History). Unit: no ring, nothing shown | DC1, DC3 |
| DT4 | Key confirmation | A test build acting as a shared connection C passes a phone's call to the desktop as its own, and the desktop's call to a phone; once re-vouching the shares, once re-signing them with its own device | Re-vouched: never rings (`drop.call_share`). Re-signed, desktop calling: it refuses the answer before any key or audio. Re-signed, desktop called: it rings, its microphone is never enabled, and its call ends within about 80 s (not encrypted, or not connected after 60 s). No frame decrypts on either side | DC3 |
| DT5 | Key confirmation | The desktop answers a test build that (a) connects and sends no frame; (b) never lets the connection establish. As caller: a packet capture from `call.start` to the verified answer | No microphone audio leaves the desktop, and the microphone is off (the OS's indicator), before the first decrypt; (a) ended `not_encrypted` 20 s after the connection, "could not be encrypted"; (b) ended `failed` 60 s after `call.answer`, "could not connect". As caller: no frame sent before its key is set (rule 4), seen in a packet capture | DC3 |
| DT6 | Rules for a device | A test build of the phone sends (a) clear audio (its sending cryptor off); (b) frames under a wrong key; (c) a second audio stream, in clear, beside the encrypted one; (d) in DC5, a second video stream at the same time. Unit: an SDP with remote `a=ssrc` and `a=ssrc-group` lines, in the audio and the video section; one that fails "Sections"; a peer connection with an extra transceiver; a cryptor error, and a missing-key report once media flows | (a), (b): nothing played, `DECRYPTIONFAILED` seen by the desktop's code, `call.end{not_encrypted}`, "could not be encrypted", no key set again; (c), (d): nothing of the second stream played, the call ended `not_encrypted`. Unit: the lines removed before the stack sees the SDP; the failing SDP refused before it is applied, the call ended `not_encrypted`; the extra transceiver, the cryptor error and the missing key each end the call `not_encrypted`; cryptors enabled before the first SDP | DC3, DC5 |
| DT7 | Rules for a device | Unit: an event whose `peer_ik` is not the key shown on the connection; one for a pending or blocked connection; an answer naming another connection | Each refused; nothing rings; no pin is stored | DC1 |
| DT8 | Rules for a device | The member locks the vault from the desktop mid-call; again with the relay unreachable from the desktop | The desktop's `call.end` deposit is accepted by the relay before it sends `vault.lock`, and the phone sees `hangup`, not `failed` 90 s later. Relay down: `vault.lock` is sent no later than 2 s after the hang-up, not held back by it | DC3 |
| DT9 | ICE configuration | Unit: an `ice_sig` that does not verify; one under a former vault `ik`; an `exp` that has passed; another call's `call_id`. Staging: a call with a packet capture; calls whose first `call.start` answer is the `withheld` copy, once with a STUN entry and once with an empty list | Unit: the configuration not used, and no server from anywhere else. Capture: only the signed servers contacted, never a public STUN server. `withheld`: the call kept and not placed again, only the copy's STUN server contacted (none with the empty list) | DC1, DC4 |
| DT10 | ICE configuration | Unit: a `call.answer` and a `call.ice` before the `call.start` answer; a `call.end` before it; nothing for 30 s | Kept and used once the answer arrives; dropped after 30 s; the `call.end` ends the pending call and a later answer is ignored | DC1 |
| DT11 | Ringing and ending | The `call.start` answer kept from the desktop (its collect blocked after the send); the answer let through at 15 s and the call answered by the phone 35 s after the tap, before `exp`; a repeated `call.offer`; the desktop's clock 5 minutes fast, then slow; a call nobody answers | Sent again at 10 s and 20 s with the same inner `id`, `call.end{hangup}` at 30 s and "could not be placed"; with the answer at 15 s, no send at 20 s and no end at 30 s, and the call answered at 35 s connects; the repeat ignored; rings for `exp` minus `ts` whatever its clock; as callee it never sends `timeout` | DC3 |
| DT12 | Ringing and ending | Glare: the desktop and a phone call each other within a second, 5 times, each side first in turn | Each time exactly one call connects, audio both ways; the desktop answers *Y* without asking, with never more than *X*'s media; no missed call left | DC3 |
| DT13 | Liveness | The desktop's process killed mid-call, as caller and as callee, and started again (a) after 5 minutes, (b) within 60 s; the desktop put to sleep mid-call and woken 5 minutes later; the desktop killed while its outgoing call rings and started again after `exp` | The phone's vault shows the call `ended` (`failed`) within 2 minutes; (b): at start the desktop's sweep ends it `failed` before the vault's 90 s do; after the sleep the desktop shows the call ended and does not treat it as live; at start the sweep ends any call of its own `device_id` still live, judged by `now` and `exp`, never its own clock | DC3 |
| DT14 | Permission and limits | Calls turned off from the desktop; a call to that connection and one from it; off while one rings; 4 unanswered calls in 10 minutes; a service connection | `calls_off` shown; no ring; the ringing call ends `unavailable`; the fourth does not ring and `limited` shows; the phone shows the change; no call offered to a service connection | DC3 |
| DT15 | No addresses before answering | The desktop rings 30 s and declines; then rings and is answered; packet capture | No STUN, no candidate gathered and no `call.ice` from the desktop before Answer; nothing at all after a decline | DC3 |
| DT16 | First answer wins | The desktop and the phone ring: (a) the desktop answers; (b) the phone answers; (c) both tap Answer within 200 ms, 10 times | (a), (b): the other stops at `answered_elsewhere`; (c): exactly one becomes the call's device; the other gets `answered_elsewhere` or `call.end{unavailable}`, opens no microphone, sends no frame, and shows the call ended | DC3 |
| DT17 | Sessions | (a) No session: a call to the member, and one from the desktop. (b) The session expires during an active call. (c) It expires while the desktop's outgoing call rings, then the peer answers; again with no answer. (d) It expires while an incoming call rings. (e) End session mid-call; End access from the phone; "Deny and end access now"; an unlink. (f) During a call after the session expired, the WebSocket upgrade refused with `429`, and a call event (the peer's `call.ice`) sent during the backoff | (a) Not rung; `session_required`. (b) The call goes on to its end, keep-alives passing. (c) Ended `unavailable` when the peer answers, and the desktop told; with no answer, the ring timer's `call.end{timeout}` reaches it. (d) The desktop stops ringing at once; the phone still rings. (e) A warning before End session; each ends the call `unavailable` on both sides. (f) The desktop long-polls at once and gets the event over HTTPS; no upgrade is tried before the `retry_after`; the call goes on | DC2, DC3 |
| DT18 | The hold | (a) A held vault: a call to the member; one from the desktop. (b) Hold off, check due: the desktop answers, then the hold begins (`hold_off_until` lapses). (c) A call answered before the deadline, through the hold's start. (d) A call ringing when the hold begins. (e) The desktop's outgoing call ringing when the hold begins. (f) The peer answers the desktop's outgoing call while the vault is held | (a) The desktop not rung, the caller times out; `owner_check_required`. (b) Ended `unavailable` when the hold begins, both sides told. (c) Goes on to its end. (d) Stops ringing (`call.end{unavailable}`). (e), (f) Ended `unavailable`, both sides told; (f) never active, no audio | DC3 |
| DT19 | Audio only until DC5 | Before DC5: a phone places a video call to the desktop, turns video on mid-call, and changes network mid-call | The video section's cryptors created and enabled before each SDP with a video section is applied (checked in the engine), the camera never on (the OS's indicator); the desktop rings and answers with audio (video `port 0`); it answers the update `media: "audio"`; it answers the ICE restart and the call stays up | DC3 |
| DT20 | Liveness, Changing a call | Keep-alives over a 10-minute call; video added and dropped; a video section dropped and added again; a test-only desktop build whose re-added video sender reuses an old SSRC; unit: the video direction keys against the audio ones, each key on its own frames, a video frame under the audio key, and an audio frame under the video key; unit: the 12 h end on the engine's clock, for a call whose video was dropped | A keep-alive every 30 s; video both ways and dropped on either side; the re-added sender's new SSRC checked by the desktop, and the reused one ends the call `not_encrypted`; the keys differ; each key opens its own frames; neither crossed frame decrypts; the 12 h end sent 12 h after the call's first answer, though video was dropped | DC3, DC5 |
| DT21 | Nothing stored | After a relayed video call: the app's data folder, its settings and the OS's credential store searched for the call's SDP, candidates, ICE username fragment, TURN username and credential; the IPC traced in a test build | None found; the IPC carries only call state, and no media frame (DD6) | DC3, DC5 |
| DT22 | Nothing in a log | A whole relayed call with the desktop's log at the most verbose level a member can choose; stdout, stderr, the log files and a forced crash report captured and searched for the call's addresses, ICE username fragments, SSRCs, SDP lines and the TURN username and credential; a positive control line written and found | Nothing of the call or the stack found; the bindings' log sink off | DC3 |
| DT23 | Nothing in a log | DT22 repeated on Windows and macOS, the stack's own output captured as §12.8 did on macOS | Nothing from the stack in any output | DC7 |

### 14.6 Risks

1. **DD1's binary**: libwebrtc is large and slow to build; a prebuilt
   from a third party is a supply-chain dependency of a security-relevant
   component. DC0 records size and provenance; the choice is the owner's.
2. **Interop**: the desktop's frames must be byte-for-byte the phones'
   format. DC0 and DC1 test against a phone, not only against
   themselves.
3. **Ringing while the desktop sleeps**: a desktop asleep, with the
   app closed or without an access session is not rung; the phone still
   is. Nothing promises desktop ringing beyond "while the app runs with
   an access session".
4. **Two devices answering at once**: the vault decides (first answer
   wins); the loser gets `call.end{answered_elsewhere}` or
   `call.end{unavailable}`, and must stop its media at once and say so.
5. **The stack's logs**: a binding that installs its own log sink, or a
   stack that prints whatever its level (§12.8), would put addresses
   and ICE details into the desktop's output. DC0 measures it; if it
   cannot be kept off, the binding is patched or DD1 is revisited.

### 14.7 What this changes elsewhere (not edited in this PR)

- **DESKTOP-REWORK-PLAN** (vettid-desktop): Phase 6 points here, and
  its "reuse the signalling subjects from Android" and "TURN (already
  deployed)" lines go.
- **VAULT-MESSAGING**: nothing, unless DC1 finds a gap.
- **§7's table** gains the DC items once this section is approved; the
  build cards are proposed then, one per item.
