---
title: W10-READINESS
status: living checklist (update as items close; not a plan)
version: 0.1.15
date: 2026-12-03
owner: Al Liebl (Mesmer)
related:
  - VAULT-RELEASES.md (0.1.37) §7.1 the release transparency log, §8.8 capacity, §10.1 release steps, §12 first deployment, §13 W9/W10, §15 O1–O10
  - RUNBOOK.md "Vault", "Adding a release", "Publishing a manifest", "Canary routing", "Canary manifest on the test phone", "Staging", "Security alerts", "Production drift"
  - VAULT-MESSAGING.md (0.99.0) §11.10 release updates and the release log check, §13.9 canary manifest, §11.12 enrollment codes
  - MEMBER-API.md (2.0.0), ENROLLMENT-CODES.md (0.2.1), ANDROID-PLAN.md
  - W9-REPORT.md (PR #136) — the W9 staging record (B9)
  - vettid-vault docs/RELEASING.md, docs/SMOKE.md
changelog:
  - 0.1.15: 2026-12-03, with VAULT-RELEASES 0.1.37 §7.1 (for the owner's
    approval; the blind pair's round 2 fixes, vettid/vettid.org#706).
    §3 steps 9, 11 and 12 follow the release transparency log's sign
    step: serial 1 is production's cutover serial, so it is signed
    through an intent PR whose scoped `release_patch` makes release 1
    `active` (`prod.json` is not edited before signing), logged in
    Rekor, completed with `sig_sha256`, backed up, and published with
    `sig`; a failed canary marks the row `unserved` in its own PR.
    Round 3: that PR deletes release 1's entry (no later key admits
    it); step 11 names the `canary` row on `vettid-org-vault-releases`;
    `related:` cites VAULT-MESSAGING 0.99.0. Round 4: the step 6
    rollback (and step 8's, which reuses it) deletes release 1's entry
    instead of making it `removed`; `cdk destroy` runs before the entry
    goes; release 2's key only after release 1's entry is deleted.
    Round 5: both rollbacks record release 1 in `failed_releases` and
    merge right after `cdk destroy`, with no deploy in between.
    Round 6: the PR is green and approved before `cdk destroy` runs.
    Final pair: the sign step's account opens the flow's PRs (steps
    9, 11, 12).
  - 0.1.14: editorial: §3 "Before starting" no longer names S4 as the
    staging twin; the twin is the newest staging release that passed
    the plan's §2.4 (STAGING-DEVELOPMENT-PLAN §7); no rule changes
  - 0.1.13: B12 implemented (vettid.org #429): `lib/vault/release-list.ts` now
    refuses a production release 1 entry without `ends_after_days: 90`,
    as a candidate and in every later status. No requirement changes
  - 0.1.12: editorial (status as of 2026-10-26). §1.6: staging release
    23 also carries vettid-vault #151 (an unlock that finishes a
    recovery's step 3 ends the recovery record; VAULT-MESSAGING 0.63.2).
    No requirement changes
  - 0.1.11: editorial (status as of 2026-10-26). §1.6: staging release
    23 also carries vettid-vault #150 (a repeated recovery open rebinds
    the same identity's invitation; VAULT-MESSAGING 0.63.0 §11.14.6
    "Pairing"). No requirement changes
  - 0.1.10: editorial (status as of 2026-10-26). §1.6: staging release
    S22 is published (2026-10-24), S23 carries release L and the
    durable app key writes; a new bullet for release L and the app
    changes since 2026-10-23. P28b and B12 checked again: still open.
    No requirement changes
  - 0.1.9: editorial (status as of 2026-10-23). Rows P19a, P26, P28a,
    P28b, P31, P32, B1, B2, B6, B9, B12 and I13 to I17 marked with what
    has happened since 2026-10-11; new §1.6 (staging releases S11 to
    S21, release R, the time scale, which production must keep at 1).
    No requirement changes
  - 0.1.0: first readiness review for production release 1 (W10), state
    as of 2026-10-05 21:40 UTC (read-only AWS checks in the management
    account, vettid-vault-prod and vettid-vault-staging)
  - 0.1.1: the §4.2 inconsistencies fixed in the documents they name;
    staging release names: S3 = the W9 release, S4 = the 0.11.0 release
  - 0.1.2: P31/B5 done (vettid-android #63; VAULT-RELEASES 0.1.6 §10.1,
    VAULT-MESSAGING 0.14.0 §11.10.1 and §13.9, RUNBOOK "Canary manifest on
    the test phone"); I18 resolved; B6 still open
  - 0.1.3: #122 approved 2026-10-06 and merged as VAULT-MESSAGING 0.15.0
    and MEMBER-API 2.0.0 (drafted as 0.11.0; renumbered after 0.14.0 and
    the kill switch, MEMBER-API 1.2.0): P19a, B2, B6, I12; staging
    release S4 is the 0.15.0 release
  - 0.1.4: state as of 2026-10-06 evening. P20 capacity done (S3); O6
    decided (P11, B3: keep 1 vCPU / 5120 MiB for release 1); P26 S2 key
    drill done (serial 5, #141), the drill with a vault and notice emails
    moved to S3 at S4; P27 recovery and the old-phone wipe pass
    (vettid-android #66); P28 S3 done (serial 4, #140); S4 scope (#122
    with #135 and vettid-vault #38); B6 planned with S4; P5/B7 done (prod
    profiles verified); B8 token set up; B9 drafted (#136); I1–I11
    re-checked and marked resolved (VAULT-RELEASES 0.1.7 records capacity
    and O6 in §8.8)
  - 0.1.5: P32 without UnifiedPush (owner decision, 2026-10-09;
    PUSH-GATEWAY 0.3.0)
  - 0.1.6: owner decisions of 2026-10-11 (STAGING-DEVELOPMENT-PLAN 0.1.0
    §6; VAULT-RELEASES 0.1.11, VAULT-MESSAGING 0.26.0). §3: the staging
    twin is the staging release that passed the plan's §2.4, not S4 by
    name; step 1 sets `features` and `android_package`; step 5 sets
    `ends_after_days: 90` (D2). B1: the S3 drill and the key
    confirmations are tracked in the plan's §7. R1: release 1 lives
    until 90 days after release 2
  - 0.1.7: owner decision of 2026-10-11 (ANDROID-PLAN 0.1.36 §7,
    VAULT-RELEASES 0.1.12 §5.2 and O8): Google holds only the Play
    app-signing key, and **release 1 pins only VettID's release key**,
    the certificate already in `prod.json`. P9 and B4 no longer block
    release 1 (the `TODO-O8` placeholder is removed in the release
    commit, §3 step 1); P30 moves after release 1; new P9a and B10,
    per-vault signer binding (VAULT-MESSAGING 0.27.0 §11.7.1) in the
    release-1 candidate; R7 rewritten; the key called "the upload key"
    in P8, P29, B8 and step 11 is VettID's release key
  - 0.1.8: state after staging release S10 (2026-10-11; vettid-vault
    #62–#65; VAULT-MESSAGING 0.27.1). P9, P9a and B10 done: the signer
    binding and the key attestation chain rules are in vettid-vault
    `main` and ran on S10, and `prod.json` already has the single
    `vettid` signer, `android_package` and `features: []`. New §2
    list, "What still blocks release 1 after S10": the production
    backend rollout with the missing enroll-code key (B11), the
    release build signed with the owner's key (B8), and the check that
    requires `ends_after_days` (B12; decided by the owner 2026-10-11,
    not yet implemented). Not the Play
    account. §3 step 1 follows
classification: public (no secrets; safe for github.com/vettid)
---

# Production release 1: readiness checklist (W10)

VAULT-RELEASES is the approved plan for how releases work. This page is
the opposite kind of document: a dated status board for one event,
production vault release 1, which changes daily until the release is out
and is then finished. It is kept separate so that the approved plan's
version history does not churn with status updates. Once release 1 is
published, the durable parts (the release-day steps that apply to every
release) move into RUNBOOK "Vault" (a W10 deliverable, VAULT-RELEASES
§12.1 step 8) and this page is marked historical.

Legend: **done** (with evidence), **pending** (work or waiting time
remains, nobody is blocked), **blocked** (waits on a named owner action or
dependency), **on hold** (deliberately paused by the owner).

## 1. Status

### 1.1 Decisions, keys and configuration

| # | Prerequisite | Status | Evidence / what remains |
|---|---|---|---|
| P1 | Owner decisions O1–O10 | **done** | Accepted 2026-10-04 (VAULT-RELEASES §15). O6 revisited after the capacity measurement and confirmed 2026-10-06 (P11). |
| P2 | Manifest key A (KMS `ECC_NIST_P256`, `SIGN_VERIFY`, vettid-vault-prod) | **done** | `alias/vettid-org-vault-manifest` → key `5197fbf9…`, Enabled, created 2026-10-04 (read-only `kms describe-key`). key_id `4353463f85c4012f`, pinned in `lib/config.ts`. |
| P3 | Manifest key B (offline YubiKey, PIV slot 9c, P-256) pinned | **done** | key_id `1abd49da96970b6e`, generated on the token 2026-10-04; pinned in `lib/config.ts` (#100, merged 2026-10-04 22:40), in vettid-vault `enclave/releasecfg/prod.json` and in the app (vettid-android #52). |
| P4 | Manifest-signer role `vettid-org-vault-manifest-signer` | **done** | Exists in vettid-vault-prod (created 2026-10-04 16:29); SSM `/vettid-org/prod/vault/manifest-signer-role-arn`. |
| P5 | Owner's CLI profiles for the prod signer and retirement roles | **done** | 2026-10-06: the owner added `vault-prod-key-retirement` and `vault-prod-manifest-signer` to `~/.aws/config`; both assume their roles in vettid-vault-prod 369484479783 (verified with `aws sts get-caller-identity`). Names as in RUNBOOK "Accounts and profiles" / "Publishing a manifest". |
| P6 | Tag-signing key registered on GitHub | **done** | The release workflow's gate refuses unverified tags; `release/staging/1` and `/2` passed it (2026-10-04/05). |
| P7 | `releasecfg/prod.json`: account, retirement principal and window, manifest keys, relay URL | **done** | `go run ./cmd/releasecfg check prod` (vettid-vault `721c3ad`, read-only) reports only `release, android_signers` missing. |
| P8 | `releasecfg/prod.json`: the certificate digest of **VettID's release key** (called the upload certificate until 0.1.7; it signs the F-Droid and direct builds, ANDROID-PLAN 0.1.36 §7) | **done** | `31a19613…8e65`, pinned by vettid-vault #20. From 0.1.7 it is the only signer release 1 pins. |
| P9 | `releasecfg/prod.json`: **Play app-signing** certificate digest (O8) | **not needed for release 1** (owner decision 2026-10-11; was blocked) | Release 1 pins only P8 (VAULT-RELEASES 0.1.12 §5.2). `prod.json` still holds the `TODO-O8: …` entry, which the release gate refuses; the release commit deletes it (§3 step 1). *0.1.8: already deleted (vettid-vault #63); `prod.json` lists the one `vettid` signer.* The Play certificate is pinned by a later production release, when the Play listing exists (P30). |
| P9a | Per-vault signer binding and signer classes (VAULT-MESSAGING 0.27.0 §11.7.1) in the release-1 candidate | **done** (0.1.8: vettid-vault #63 and, for the key attestation chain rules, #64; both in staging release S10, published 2026-10-11, manifest serial 12; `prod.json` has `android_signers: [{digest 31a19613…8e65, class vettid}]`, `android_package: "com.vettid.app"`, `features: []`; `releasecfg check prod` now reports only `release` missing). Was: pending (engineering; the spec was approved by the owner 2026-10-11) | In release 1 (owner decision, 2026-10-11), so that no production vault is ever unbound. vettid-vault: the binding and `{digest, class}` entries, proven on staging release S10; then `prod.json` `android_signers: [{"digest": "31a19613…8e65", "class": "vettid"}]` (B10). |
| P10 | `releasecfg/prod.json`: `release: 1` | **pending** | Set in the release commit (§3, step 1); release 0 is a deliberate placeholder. |
| P11 | Enclave size fixed for release 1 (O6) | **done** | **Owner decision 2026-10-06: keep 1 vCPU / 5120 MiB enclave (m7g.large) for release 1; revisit when unlock queueing shows in metrics.** No change to vettid-vault `deploy/host/` (the size is pinned by `host_files_sha256` at the release commit). Basis: P20; recorded in VAULT-RELEASES 0.1.7 §8.8 and §15 O6. |

### 1.2 Production infrastructure (vettid-vault-prod 369484479783)

| # | Prerequisite | Status | Evidence / what remains |
|---|---|---|---|
| P12 | `VettidOrgVaultStack` (tables, data bucket, fixed roles, key A, release-key creator) | **done** | UPDATE_COMPLETE 2026-10-04 18:21, termination protection on; roles `vettid-org-vault-host`, `-key-retirement`, `-release-key-creator`, `-image-builder` exist; 22 SSM refs under `/vettid-org/prod/vault/`; `vettid-org-vault-releases` and `vettid-org-vaults` empty; data bucket empty. |
| P13 | `VettidOrgVaultHostStack` (VPC, DNS Firewall, scaler, manifest sync with keys A+B, alarms) | **done** | UPDATE_COMPLETE 2026-10-04 22:40 (after #100); Image Builder service-linked role present; SNS `vettid-org-vault-alerts` email subscription **confirmed**. No release groups yet. |
| P14 | Vault OU SCP `vettid-vault-key-protection` | **done** | Attached to OU `ou-kuf0-plfg393o` (Workloads/Vault). Workloads OU carries `vettid-workloads-baseline`, `-deny-root`, `vettid-alert-forwarder-protection`. |
| P15 | Security alerts for the member accounts | **done** | #119 merged 2026-10-05 18:03; `VettidOrgVaultAlertForwardStack` deployed in vault-prod (18:09) and vault-staging (18:08); `VettidOrgAuditStack` updated 18:04. |
| P16 | Daily production drift check | **done** | #118 merged 2026-10-05; `VettidOrgCiReadOnlyStack` and `VettidOrgVaultCiReadOnlyStack` deployed; run 37355100189 (2026-10-05 18:19, manual) **green**: every production stack equals master, including the vault stacks. The first scheduled run is 2026-10-06 13:23 UTC. |
| P17 | Ubuntu 26.04 CI | **done** | vettid.org #121, vettid-vault #35, vettid-android #59 (all 2026-10-05). Reproducibility across the runner change confirmed: the `staging` dry runs on `ubuntu-24.04-arm` (main, run 37371921288) and `ubuntu-26.04-arm` (run 37371927341) produced the same PCR0 `e15d835d…`, enclave binary `de899a49…`, parent `ae27dbf7…` and measured-EIF hash `23d3f7f3…`. drift.yml has not yet run on 26.04 (first scheduled run 2026-10-06). |

### 1.3 Member API and account portal (production, management account)

| # | Prerequisite | Status | Evidence / what remains |
|---|---|---|---|
| P18 | Member API vault routes, dark in production | **done** | `VettidOrgMemberApiStack` updated 2026-10-05 18:35 (#117, MEMBER-API 1.1.0); with no `active` release `GET /api/vault/enclave` answers `503 vault_unavailable` (MEMBER-API "Dark launch"). There is no separate switch: the routes light up when the manifest sync writes an `active` row (§3 step 12). Production manifest URL answers 404 (checked 2026-10-05). |
| P19 | Account portal: vault tab, recovery request/QR page, cancel link | **done** | #114 (vault tab and recovery) and #117 (registered recoveries, cancel results, lock state); `VettidOrgAccountSiteStack` updated 2026-10-05 18:33 in prod and 18:32 in staging. (An earlier note that the portal had no recovery UI is out of date.) `androidAppUrl` is still unset (P29). |
| P19a | Enrollment-code redesign (#122: VAULT-MESSAGING 0.15.0, MEMBER-API 2.0.0) | **spec approved 2026-10-06 and merged; implementation next; must land before release 1** | Spec drafted as 0.11.0 and renumbered at merge (0.12.0–0.14.0 and MEMBER-API 1.2.0 landed first). It changes the enroll wire format (app key in enroll and register, `X-VettID-App` request signing, account snapshot in unlock), which release 1 freezes for at least a year (VAULT-RELEASES §14 risk 2). So: spec merged (done) → vettid-vault 0.15.0 → member API + portal → Android → staging release S4 on 0.15.0 (S4 also carries the daily owner check, #135 / VAULT-MESSAGING 0.13.0, and vettid-vault #38, LEASH / 0.12.0) → only then the release-1 tag. *0.1.9 (status 2026-10-23): built. The enrollment codes are in vettid-vault #40, vettid-android #68 and the member API and portal, and ran on staging release S4. Nothing of this is next any more.*|

### 1.4 Staging proof (W9, vettid-vault-staging 347272280361)

| # | Feature | Status | Evidence |
|---|---|---|---|
| P20 | Capacity measurement (→ O6) | **done** | S3 run 2026-10-05 (m7g.large, enclave 1 vCPU / 5 GiB; `vault-parent -selftest -capacity`): PASS; unlock p50 195 ms at concurrency 1, ~400 ms ×2, ~830 ms ×4 (Argon2id serialized on one vCPU); 58 vaults held when the fill stopped at the memory floor; ~76 MiB transient per unlock, 4.1 MiB steady marginal per vault, ~980 idle vaults projected per host. Record: [W9-REPORT](W9-REPORT.md) (#136) §4; VAULT-RELEASES 0.1.7 §8.8. |
| P21 | Release pipeline end to end (tag, two builds, independent rebuild, key, keycheck, AMI, self-test, sign, publish) | **done** | S1: #103 (rebuild MATCH), #104 (keycheck pass), #105 (self-test PASS, serial 1), 2026-10-04/05. S2: #109 (rebuild MATCH), #110 (keycheck pass), #111 (self-test PASS, serial 2), 2026-10-05. |
| P22 | Enrollment on real phones, incl. GrapheneOS (`SelfSigned` boot key) and stock Android | **done** | Owner's W9 session 2026-10-05 (two test members, one per phone). Written up in [W9-REPORT](W9-REPORT.md) (#136) §3. |
| P23 | Lock / unlock | **done** | Same session. |
| P24 | S1 → S2 move (deprecated release, member approval) | **done** | Same session; manifest serial 2 (#111) made S1 `deprecated`. |
| P25 | Two-phone connect, commit-then-reveal SAS, messaging both ways | **done** | Same session (VAULT-MESSAGING 0.10.2–0.10.4 on S2). |
| P26 | Retirement drill (VAULT-RELEASES §11.3) | **partly done** | **S1** (no vaults, 2026-10-05, #112): refusals, schedule → cancel → enable, keycheck pass, serial 3 `removed`, stack deleted, key PendingDeletion until 2026-10-12 ~15:34 UTC. **S2** (no vaults, 2026-10-06): retirement role refused a 30-day window, admin role refused; schedule / cancel / enable / keycheck pass; serial 5 `removed` (#141); `VettidOrgVaultRelease2Stack` deleted; key `aa8a3e11…` scheduled with 7 days (deletes ~2026-10-13). Record: [W9-REPORT](W9-REPORT.md) (#136) §8. **Remaining:** confirm S1's key deleted after 2026-10-12 and S2's after 2026-10-13 (read-only `describe-key`, CloudTrail `DeleteKey`); the drill **with a vault** still on the retiring release (unlock after re-enable) and the **notice emails**: owner decision 2026-10-06, run on S3 when S4 deprecates it (keep one test vault on S3 then). *0.1.9 (status 2026-10-23): S1 key deleted (owner confirmed NotFoundException, 2026-10-12 about 18:23 UTC); S2 key deleted (2026-10-13 about 19:00 UTC). The S3 drill ran on 2026-10-13: manifest serial 10 retired S3 (ends 2026-10-13 15:30 UTC, #198), serial 13 removed S3 to S6 (#260), the four release stacks were deleted and the owner scheduled the key deletions (7-day window, due 2026-10-20), with the notice emails checked and a rescue rehearsal on 2026-10-13 that moved a vault from release 3 to 10 (the owner's records). Done, except that the deletion of the S3 to S6 keys on 2026-10-20 is not recorded here.*|
| P27 | Recovery test (lost phone, 24 h wait, QR, new phone) | **done** | Passed 2026-10-06 15:25–15:35 UTC: test member 1's vault recovered onto a Pixel 10 Pro Fold (code from the portal, typed; credential rotated; conversation intact); autofill finding fixed by vettid-android #65. The replaced Pixel 7's wipe first failed (crash on `relay: 403 token_revoked`, queued `device.unlinked` never read) and **passed after vettid-android #66** (merged 2026-10-06). Record: [W9-REPORT](W9-REPORT.md) (#136) §6. |
| P28 | S3 (vettid-vault `5cd11db`: 0.10.5 declines, 0.10.6 recovery marker, capacity self-test; vettid-android #55) | **done** | Tag `release/staging/3` (run 37383081168); rebuild MATCH #128, keycheck pass #129; self-test + capacity PASS; manifest serial 4 (#140, merged 2026-10-06): S3 `active`, S2 `deprecated`; both test vaults moved S2 → S3 on 2026-10-06 18:04/18:09 UTC with member approval, messaging on S3. Record: [W9-REPORT](W9-REPORT.md) (#136) §2, §7. #122's 0.15.0 release is S4 (I12). |
| P28a | Canary routing (a `canary` row, flagged member, no `active` release) | **planned with S4** | Staging S1–S3 were published directly; the release-1 canary path (MEMBER-API "Canary releases") has only unit tests. S3 went out without it; exercise it with S4 (§2, B6). *0.1.9 (status 2026-10-23): the canary path ran on staging for every release since S8 that went through it (vettid-android #107 names the S8 canary; S11 to S15, S17 to S21, the S19 to S21 canaries on the Pixel 10 Pro "the Pixel 10 Pro" with a signed canary manifest loaded in the app). What no run covers is production release 1 (the case of a 404 manifest; the staging channel has a published manifest).*|
| P28b | Negative tests of VAULT-RELEASES §12.1 step 5 (debug-mode enclave refused by KMS; S2 refused before approval; keycheck refuses a variant key) | **not recorded** | The keycheck variants are covered by fixtures (vettid-vault, `test/vault-keypolicy.test.ts`); no staging record of the other two. *0.1.9 (status 2026-10-23): still not recorded: nothing in the repository or the owner's records shows the debug-mode enclave refused by KMS or the release refused before approval being tried on staging.*|

### 1.5 Android and push

| # | Prerequisite | Status | Evidence / what remains |
|---|---|---|---|
| P29 | Android release build signed with the upload key (direct install) | **pending (owner)** | The owner's hardware token is set up (2026-10-06). `:app:assembleRelease` is built unsigned in CI; release builds are signed outside the repository (vettid-android README). Still needed: the upload-key-signed direct build, when the canary step comes (§3 step 11). The upload digest is pinned (P8). |
| P30 | Play app signing and a Play track (closed testing) | **after release 1** (owner; was blocking through B4) | Waits for the owner's Play account. Google generates the app-signing key; a dedicated upload key, pinned nowhere, is made for uploads (ANDROID-PLAN 0.1.36 §7; every Play Console step to confirm there). Gives the Play certificate's digest for a later production release and the `androidAppUrl` link (RUNBOOK "The Android app link"). The listing does not go live on any track members can install from before a release that pins the Play certificate is `active`. |
| P31 | App support for an unpublished canary manifest | **done** (2026-10-06; not yet run on a phone) | vettid-android #63 (`da72029`): the tester shares the signed `served-<s>.json` to the app, which verifies it under the build's pinned keys, shows serial, key and releases and installs it on confirmation; it is used while newer than the published manifest, also on a 404 (release 1), and dropped on publication. Spec: VAULT-RELEASES 0.1.6 §10.1, VAULT-MESSAGING 0.14.0 §11.10.1, §13.9 (accepted risk). Procedure: RUNBOOK "Canary manifest on the test phone". First end-to-end run is B6. *0.1.9 (status 2026-10-23): run on a phone: the signed canary manifest is loaded on the Pixel 10 Pro for each staging release (S19 to S21 recorded), see P28a.*|
| P32 | Push gateway (FCM) | **deferred, not blocking** | No FCM credentials (on hold with Play). No UnifiedPush (owner, 2026-10-09; PUSH-GATEWAY 0.3.0). ANDROID-PLAN §7: v1 collects while the app is open and through the on-phone service. *0.1.9 (status 2026-10-23): the push gateway (vettid-push) has been deployed for staging since 2026-10-11 (PUSH-GATEWAY §10.4); no platform is enabled (Firebase and APNs credentials). The app side (vettid-android #109, #129) and the vault side (vettid-vault push N3) are built. Still not blocking release 1.*|

### 1.6 Since 2026-10-11 (status as of 2026-10-23; staging releases and release L 2026-10-26)

This section was added in 0.1.9 and records what the other rows do not.

- **Staging releases.** S11 to S15 and S17 to S21 were published (2026-10-13
  to 2026-10-22; S16 was not published); S22 was published on
  2026-10-24 (vettid-vault #143, manifest serial 24, vettid.org #414
  and #416) and staging is at S22. S23 is the release that carries
  release L (below) and the durable app key writes (vettid-vault #148,
  #149); it is not yet cut (2026-10-26). Release 1 will
  be cut from the newest staging release that passed
  STAGING-DEVELOPMENT-PLAN §2.4 (§3), not from S10.
- **Release L** (VAULT-LOCK 0.1.4; VAULT-MESSAGING 0.29.0 §3.6.8,
  §10.2 "Locks") is built and merged: the vault side in vettid-vault
  #144 to #147 (the transfer's pending unlink, the lock bound to its
  unlock, the lock queue, the idle lock), the member API's side in
  MEMBER-API 2.5.0 (vettid.org #407), the Android app in #190, #191 and
  #193. It ships as staging release 23, with vettid-vault #148 and #149
  (the app key's writes and confirmations bound to the vault's lease;
  VAULT-HOST-PROTOCOL 0.1.15 and 0.1.16: the parent and the enclave of a
  release are built from the same tag and change together) and #150 (a
  repeated recovery open rebinds the same identity's invitation, enclave
  only; VAULT-MESSAGING 0.63.0 §11.14.6 "Pairing") and #151 (an unlock
  that finishes a recovery's step 3 ends the recovery record, enclave
  only; VAULT-MESSAGING 0.63.2). It changes
  what a vault does when it locks and when it holds, as release R did
  for unlock and recovery, so release 1 is a different candidate again.
  The iOS app's L1 and L2 (vettid-ios #138, #140) are merged.
- **Release R** (recovery and unlock, VAULT-MESSAGING 0.33.0 §11.14) is
  built: the vault side in vettid-vault #96, #97 and #101 (in S15) and the
  app side in vettid-android #134 to #143. It changes what a production
  vault does at unlock and recovery, so release 1 is a different
  candidate from the one this page was written for.
- **The time scale.** Staging runs on a time scale (STAGING-TIME-SCALE;
  VAULT-MESSAGING 0.43.0 §11.10.8): 1 day = 1 hour on staging.
  **Production must be scale 1**: `releasecfg` refuses any other value
  for the production channel, and the app refuses a production vault
  that reports another value (vettid-android #145, #146, #153, #154).
  Check that `prod.json` says `1` when the release commit is made.
- **Calls, wallet, presence, location, LEASH** are not in the
  production feature list (`features: []`, P9a); staging lists them.
- **Answers of the member API to a phone** (since 2026-10-24):
  `410 vault_deleted` and `410 account_deleted` (MEMBER-API 2.11.0),
  `409 key_in_use` (2.12.0) and `410 recovery_ended` (2.13.0), with the
  apps' rules for them (vettid-android #194 and #195; #192 is the earlier no-erase-on-401 stop-gap). They are in
  the member API's staging deployment; production's backend is behind
  master (B11), so they reach it with the deploy of B11.
- **Other work since**: photo attachments (vettid-android #131 to #133),
  the notification sounds (#180, channel ids change once before release
  1), and the iOS app's progress (IOS-PLAN). None changes a row above.

## 2. Blockers

Everything that must close before step 1 of §3. "Owner" = an action only
the owner can take; "engineering" = an agent or developer can do it once
unblocked.

| # | Blocker | Unblocked by | Kind |
|---|---|---|---|
| B1 | W9 staging tests finish. **Mostly done** 2026-10-06: S3 (P28), capacity (P20), recovery and old-phone wipe (P27), S1 and S2 key drills (P26). Remaining: confirm the S1 key deleted (after 2026-10-12) and the S2 key (after 2026-10-13); the retirement drill with a vault and the notice emails, on S3 when S4 deprecates it (P26); the §12.1 step 5 negative tests are still unrecorded (P28b). *0.1.6: the S3 drill (ends 2026-10-13) and the two key confirmations are now tracked in STAGING-DEVELOPMENT-PLAN §7, actions 2–4* | wall-clock waits; S4 (B2) | engineering *0.1.9 (status 2026-10-23): the S3 drill and both key confirmations are done (P26). Still open: P28b.*|
| B2 | Enrollment-code redesign (#122) approved, implemented in all three repos, proven on a staging release | approved 2026-10-06 (merged as VAULT-MESSAGING 0.15.0, MEMBER-API 2.0.0); implementation next: engineering (estimate in #122: about 11–16 days), proven on staging release S4 (S4 also carries the daily owner check, #135 / VAULT-MESSAGING 0.13.0, and vettid-vault #38, LEASH / 0.12.0) | engineering *0.1.9 (status 2026-10-23): built and proven on staging release S4 (P19a); done.*|
| B3 | ~~O6 instance and enclave size confirmed from the capacity result~~ **done** 2026-10-06 | Owner decision: keep 1 vCPU / 5120 MiB enclave on m7g.large for release 1; revisit when unlock queueing shows in metrics (P11, P20; VAULT-RELEASES 0.1.7 §8.8). No change to `deploy/host/allocator.yaml` or `VAULT_HOST_INSTANCE_TYPE`. | — |
| B4 | ~~Play app-signing digest (O8) in `releasecfg/prod.json` (also P30)~~ **no longer a blocker** (owner decision 2026-10-11) | Release 1 pins only VettID's release key (P8, P9). The Play digest is pinned by a later release, before the Play listing goes live (P30) | — |
| B5 | ~~Canary manifest on the test phone (P31)~~ **done** 2026-10-06 | app: vettid-android #63; spec: VAULT-RELEASES 0.1.6 §10.1, VAULT-MESSAGING 0.14.0 §11.10.1, §13.9; RUNBOOK "Canary manifest on the test phone". Exercised on a phone only by B6. | — |
| B6 | The canary path itself never ran (P28a) | **planned with S4**: run S4 (the 0.15.0 staging release) through the canary procedure (row + flag, nothing new `active`) before publishing it, with the canary manifest loaded on a staging build (RUNBOOK "Canary manifest on the test phone"; the staging channel has a published manifest, so this exercises "canary newer than published", not the release-1 404 case) | engineering *0.1.9 (status 2026-10-23): done on staging (P28a); the production 404 case stays untested until release 1.*|
| B7 | ~~Prod CLI profiles for the signer and retirement roles (P5)~~ **done** 2026-10-06 | owner added both profiles; `sts get-caller-identity` verified for each (P5) | — |
| B8 | A signed Android build for the canary phone (P29): direct build signed with the upload key | the owner's hardware token is set up (2026-10-06); still needs the upload-key-signed direct build when the canary step comes (§3 step 11). Owner only (the upload key never leaves the owner's machine) | owner |
| B9 | W9 results written up (enrollment, moves, messaging, recovery, drill, capacity) as the V5 exit-test record (VAULT-RELEASES §12.1 step 5) | **drafted**: [W9-REPORT](W9-REPORT.md), PR #136 (ready for review); its open sections are the S1/S2 key-deletion confirmations and the drill with a vault at S4 | engineering *0.1.9 (status 2026-10-23): merged: W9-REPORT is docs/W9-REPORT.md (vettid.org #136). Its sections on the S1 and S2 key confirmations and the drill have since been done (P26); the report text was not updated.*|
| B10 | ~~Signer binding (P9a), in release 1 by the owner's decision of 2026-10-11~~ **done** 2026-10-11 | VAULT-MESSAGING 0.27.0 §11.7.1 approved (2026-10-11); implemented in vettid-vault #63 with the chain rules of #64, and run on staging release S10 with real phones (VAULT-MESSAGING 0.27.1 §11.7.1 "Tests required") | — |
| B11 | The production backend is behind master and cannot issue setup codes: the SSM parameter `/vettid-org/prod/member/enroll-code-key` does not exist (STAGING-DEVELOPMENT-PLAN §2.3, §8.3; RUNBOOK "Setup codes and app keys") | The owner creates the parameter and lifts "the prod deploy waits"; then the member API, portal and admin stacks are deployed from master and the drift check is green | owner, then engineering |
| B12 | (0.1.8) `check:manifest` must refuse a production release 1 entry without `ends_after_days: 90` (owner decision 2026-10-11). ~~Today nothing requires the member: an entry without it passes and has no checked window~~ **done** 2026-10-26 (vettid.org #429; VAULT-RELEASES 0.1.33 §3.5) | The validation change in `lib/vault/release-list.ts` with its test, before the release entry PR (§3 step 5). **Done (0.1.13):** `validateReleaseFile` refuses a production release 1 entry without it, as a candidate and in every later status (test/vault-manifest.test.ts) | engineering |

**What still blocks release 1 after S10** (0.1.8): B11 (the production
backend rollout, with the missing enroll-code key), B8 (a release
build of the app signed with the owner's key, for the canary phone)
(0.1.13: B12 done), and whatever of the older rows (B1, B2, B6,
B9) is still open, which this revision did not check again. **Not**
the Google Play account (P9, P30), and nothing of S10's scope: the
feature allowlist, the per-channel package, the signer binding and the
attestation chain fix are all in vettid-vault `main` at the commit S10
was cut from; the release commit changes `release: 0` to `1` and
nothing else in `prod.json`.

Not blocking release 1, but blocking **first members** (§3 step 14): a
way for members to get the app (P30, or a direct-download page for named
testers) and `androidAppUrl` set.

## 3. Release-day runbook

Release 1 is the canary release of an empty production: no member can be
affected until step 12, so the sequence favours stopping early. Steps
follow VAULT-RELEASES §10.1 (numbers in brackets); commands are in the
referenced RUNBOOK and vettid-vault RELEASING sections and are not
repeated here. Every vettid.org change goes through a PR and is deployed
**from master** right after its merge (the daily drift check flags
anything merged and not deployed, or deployed and not merged). Rollback
per step follows VAULT-RELEASES §12.3; the rule throughout: before a
member is on release 1, retire it at once and ship release 2.

Before starting: §2 is empty; `aws sso login` (default, vault-prod);
`free -g` shows room for builds; the staging twin (0.1.6: the newest
staging release that passed STAGING-DEVELOPMENT-PLAN §2.4)
is built from the same source as the release commit except the channel
files. From VAULT-MESSAGING 0.26.0 the channel files differ in behaviour
too: production's `features` is empty and staging's lists all seven
(§11.10.8), so production's list is first run on hardware by this
release's canary (steps 8–11).

| Step | What | Verify | Rollback |
|---|---|---|---|
| 1 [1] | **Release commit** (vettid-vault): `enclave/releasecfg/prod.json` `release: 1`; (0.1.6) `features: []` and `android_package: "com.vettid.app"` (VAULT-MESSAGING 0.26.0 §11.10.8); (0.1.7) the `TODO-O8` entry deleted, leaving VettID's release certificate as the only signer, as `{digest, class: "vettid"}` (P9a; VAULT-MESSAGING 0.27.0 §11.10.8); (0.1.8) the last three are already in `main` since vettid-vault #62 and #63, so the commit sets `release: 1` only; review; merge. | `go run ./cmd/releasecfg check prod` exits 0; CI green. | Revert the PR. Nothing exists yet. |
| 2 [1] | **Owner signs the tag**: `git tag -s release/prod/1 -m "Vault production release 1"`, push (RELEASING "A release, step by step" 1). | GitHub shows the tag *Verified*. | Until step 6 nothing references release 1: delete the tag and any draft release, fix, re-tag (owner's call). |
| 3 [2] | **Release workflow** runs on the tag: gate, two arm64 builds, compare, attest, draft release. | All jobs green; `measurements.json` says `channel: prod`, `release: 1`; note PCR0. | Delete the draft release; as step 2. |
| 4 [3] | **Independent rebuild** by the owner on a separate arm64 machine (RELEASING "Rebuild and match"); then publish the draft GitHub release. | `eifinfo match`/`compare` MATCH: same PCR0–2, binaries, measured sections. | Mismatch: stop, do not publish; investigate (toolchain lock, runner image). |
| 5 [5] | **Release entry PR** (vettid.org): release 1 in `vault/releases/prod.json`, `status: candidate`, PCR0–2, `seal_key: ""`, `admitted_pcr0s: []` (no earlier release), `notes: https://vettid.org/security/releases/1/`, `log`, (0.1.6) `ends_after_days: 90` (VAULT-RELEASES 0.1.11 §3.5, D2), and `host` with `min_instances: 0`, `max_instances: 2` (RUNBOOK "Adding a release" 1–2, "Creating a release key"). | `npm test`, `npm run check:manifest`; `npx cdk diff VettidOrgVaultStack --profile vault-prod` shows exactly one `Custom::VettidReleaseKey` and its SSM parameter, policy of the §11.10.7 shape with the 30-day window. | Revert the PR (no key yet). |
| 6 [6] | **Release key**: deploy `VettidOrgVaultStack` (prod) from master; read the ARN from SSM `…/vault/releases/1/seal-key-arn`; PR with `seal_key`; **keycheck** as the retirement role against the draft manifest, `-record keycheck/1` (RUNBOOK "Creating a release key" 2–4). | Deploy succeeds (the custom resource re-checks the policy); keycheck exits 0; VaultStack diff after the `seal_key` PR is empty. | The key is immutable and permanent. If keycheck fails: open a PR that deletes release 1's entry from `prod.json` and records it in `failed_releases` (number, PCR0, no `serial`: no row exists before step 9; not `removed`: with nothing served, `check:manifest` refuses a list with releases); once it is green and approved, run `npx cdk destroy VettidOrgVaultRelease1Stack --profile vault-prod` if the stack exists (from step 7 on; `cdk deploy` does not delete a stack that has left the app), then merge at once, with no other deploy in between; schedule the key's deletion as the retirement role with the pinned 30 days (RUNBOOK "Retirement"), ship release 2, whose key is created only after the deletion (VAULT-RELEASES §7.1: no later key while an earlier candidate exists). |
| 7 [7] | **Host + release stacks (AMI)**: `npx cdk diff VettidOrgVaultHostStack VettidOrgVaultRelease1Stack --profile vault-prod` (host: only the smoke key gains PCR0; release stack new), deploy both (RUNBOOK "Adding a release" 4). Image build 20–40 min. | Stack CREATE_COMPLETE; group `vettid-org-vault-r1` (min 0, max 2); SSM `vault/releases/1/group-name`; Image Builder log clean (hash and PCR0 checks passed). | Destroy `VettidOrgVaultRelease1Stack` (stateless); redeploy the host stack from master. A hash or PCR0 mismatch fails the build: stop and investigate. |
| 8 [8] | **Canary self-test**: desired capacity 1; through SSM the self-test sequence with the 60 s wait (RUNBOOK "Adding a release" 5). Optionally the capacity run on production hardware while no member exists (SMOKE "Capacity measurement"). | `"result": "PASS"` with `key_policy_check: 6` (the deletable smoke key is refused by design); parent restarts cleanly; no alarm, DLQ empty. | Desired 0. A FAIL is a canary failure: as step 6 rollback. |
| 9 [9] | **Sign manifest serial 1** (key A, signer role), production's cutover serial, through the sign step of VAULT-RELEASES §7.1 (0.1.37; this checklist 0.1.15). Every PR of this flow (intent, completion, publication, an `unserved` one) is opened by **the sign step's account**, a GitHub account used only by the sign step, not a code owner and without admin, and approved by the owner (VAULT-RELEASES §7.1 "The record's approval"); it must exist before this step. The intent PR raises `signed_serial` and adds serial 1's `pending` row, whose scoped `release_patch` makes release 1 `active` with its `published_at` (`prod.json`'s `releases` is **not** edited; `log` is already there from step 5); the owner approves and merges it; `npm run vault:manifest -- sign --channel prod` signs, logs the DSSE envelope in Rekor and checks the bundle offline; the completion PR fills the row with `sig_sha256` (no `sig`); the served file is backed up off the machine; `upload` the bucket copy (RUNBOOK "Publishing a manifest" 1–3). | Output `local/vault/prod/served-1.json` verifies under key_id `4353463f85c4012f` with a `tlog` that the production root accepts; the row is `logged` on `master`; the backup exists; `manifests/<sha256>.json` in the data bucket; nothing served (URL still 404). | Never publish this document; mark its row `unserved` in its own PR; the next signature uses serial 2. |
| 10 [9] | **Canary row + flag**: put the `canary` row for release 1's PCR0 (RUNBOOK "Canary routing"); flag the owner's test member on the admin site. | Row present without `manifest_serial`; the member appears under "Vault canary testers"; an unflagged member still gets `503 vault_unavailable`. | Delete the row; clear the flag (no vault yet). |
| 11 [9] | **Canary vault on a real phone**: the upload-key-signed app with the canary manifest `served-1.json` loaded (B5; RUNBOOK "Canary manifest on the test phone") enrolls into release 1, unlocks, locks, unlocks again; a second canary phone connects (SAS) and messages; recovery request and cancel; soak 24 h. (No older release exists, so the move step of §11.3 starts with release 2.) | Status shows release 1 `canary`; the enclave's own key check passed at first enrollment (no `release_key` error); scaler started and later stopped the group; no alarm; DLQ and queue age 0; the host log holds no secrets. | Canary failure: delete the canary vaults from the app (PIN + password) **before** clearing the flag, then remove the canary manifest (Settings → Attestation) (a cleared member's canary vault is unreachable, 410); delete the `canary` row for release 1's PCR0 on `vettid-org-vault-releases`; open one PR that marks the serial 1 row in `signed` `unserved`, deletes release 1's entry from `prod.json` and records it in `failed_releases` with serial 1 (VAULT-RELEASES §10.1 "If the canary fails"); once it is green and approved, run `npx cdk destroy VettidOrgVaultRelease1Stack --profile vault-prod` (a deploy does not delete a stack that has left the app), then merge at once, with no other deploy in between; schedule the key's deletion (30 days); ship release 2 (VAULT-RELEASES §10.1, "If the canary fails"). |
| 12 [10] | **Publish serial 1**: `npm run vault:manifest -- publish --channel prod --in local/vault/prod/served-1.json` (applies the row's `release_patch` to `prod.json`, adds the row's `sig`, commits the served file and the release log), PR opened by the sign step's account (CI `check:manifest`), merge, `npm run deploy:site`, invoke the manifest sync (RUNBOOK "Publishing a manifest" 4, "Manifest sync"). This is the step that turns the member API's vault routes on for production. | `https://vettid.org/.well-known/vettid/pcr-manifest.json` 200, serial 1, key_id `4353463f85c4012f`; `/security/releases/1/` live and linked; the `vault-releases` row is `active` with `manifest_serial` 1; an unflagged test member gets `GET /api/vault/enclave` 200; the canary vault still unlocks. | A published manifest cannot be withdrawn or lowered. Before anyone else enrolls: publish serial 2 with release 1 `removed` (§12.3); the routes go dark again (503). |
| 13 [11] | **Always-on minimum** (O7): stays 0 until the Android beta opens; then `min_instances: 1` on release 1 (PR, deploy `VettidOrgVaultRelease1Stack`). | One instance in service; the "newest active release, minimum 1, no live instance" alarm stays OK. | Set it back to 0. |
| 14 | **First members**: set `androidAppUrl` (cdk.json, PR, deploy `VettidOrgAccountSiteStack`); distribute the app (Play closed track when P30 is unblocked, or a direct build to named testers); registration codes as usual. Clear the owner's canary flag once their vault is on the published release. | Account site Vault tab shows the app link; first enrollments in the audit log; no alarms. | Stop distribution; unset `androidAppUrl`. Members' vaults stay; they can only be removed by the member (or support's `delete` op under #122). |
| 15 | **After publishing** (vettid-vault RELEASING "After publishing"): freeze `testdata/releases/1`, add `release/prod/1` to `compat/live-releases.txt`. vettid.org: fill in RUNBOOK "Vault" (intro, "Still to come") and mark this page historical. | Compat matrix green with release 1. | — |

## 4. Open risks and inconsistencies

### 4.1 Risks

- **R1. Release 1 freezes the enrollment wire for a year or more**
  (VAULT-RELEASES §14 risk 2; 0.1.6: for release 1 itself, until 90
  days after release 2 is published, VAULT-RELEASES 0.1.11 §3.5). Shipping before #122 would leave the cookie-
  signed enrollment in a release that must keep working, move-only, until
  it is removed. Hence B2 before the tag.
- **R2. No kill switch for the vault routes after publication.** The
  member API lights up from the manifest; the only way back is a new
  manifest serial with release 1 `removed`, which also strands anyone
  already on it. Until first members, the real gate is app distribution
  (step 14). *Owner decision 2026-10-05: add one.* The vault service
  pause (MEMBER-API "Vault service pause", RUNBOOK "Pausing the vault
  service") is the off switch; deploy it before step 12 and try it on
  staging (pause, an unlock refused, resume). *Done:* MEMBER-API 1.2.0
  (#126), #127 deployed 2026-10-05 in staging and production (not paused
  in production); staging pause, phone unlock refused, resume: pass
  2026-10-06 (W9-REPORT §5).
- **R3. Enclave size is per release.** The allocator size is in the release
  commit's host files (P11), so a wrong O6 guess costs a release, not a
  redeploy; and `VAULT_HOST_INSTANCE_TYPE` is one constant for every
  release stack, so changing it later also changes old releases' hosts.
- **R4. The canary path is new in production** (P28a, P31): nothing that
  ran on staging used a `canary` row with no `active` release.
- **R5. Parent EMF metrics** (unlocked vaults, latency, lease conflicts,
  KMS errors) are still "with the parent's own instrumentation" (VAULT-
  RELEASES §8.7 as built); the production alarms watch the scaler, queues,
  DLQ and registry only. With O6 kept at 1 vCPU (P11), unlock queueing
  is the signal to revisit the size, so these metrics matter.
- **R6. W9 evidence is not in the repository.** *Addressed 2026-10-06:*
  [W9-REPORT](W9-REPORT.md) (PR #136) records the phone tests, moves,
  recovery, capacity and drills; it closes when merged (B9).
- **R7. Play installs come later** (rewritten in 0.1.7; owner decision
  2026-10-11, ANDROID-PLAN 0.1.36 §7). Release 1 pins only VettID's
  release key, so it is built without a Play account. No app installed
  from Google Play can enroll, receive a transfer or register for a
  recovery until a production release pins the Play certificate; the
  Play listing must not go live on any track members can install from
  before that release is `active`. The earlier way out, giving Play an
  app-signing key the owner provides, is withdrawn: Google would then
  hold the key that signs the F-Droid and direct builds as well.
- **R8. Single always-on instance, cold starts, region-bound keys**:
  unchanged from VAULT-RELEASES §14 (6, 7, 9).

### 4.2 Inconsistencies found

Fixed on 2026-10-05 in the documents named (vettid.org, vettid-vault
RELEASING.md, vettid-android README), except I12, which is a naming rule
(S3 = the W9 release, S4 = the 0.15.0 release, formerly drafted as 0.11.0), which #122 adopted.
I1–I11 re-checked against master on 2026-10-06: all resolved (the line
numbers below are those of 2026-10-05); the two that had gone stale again
since (I4: S2 is now `removed`; I11: §8.8 now has the measurement) are
corrected by VAULT-RELEASES 0.1.7 and RUNBOOK.

| # | Where | What | Suggested fix |
|---|---|---|---|
| I1 | docs/VAULT-RELEASES.md:465 | "**Key B is a TODO** until the owner's hardware token exists" | Key B was pinned by #100 (key_id `1abd49da96970b6e`, YubiKey PIV 9c); say so (RUNBOOK:612 already does). *Resolved:* VAULT-RELEASES 0.1.5 (§6.1 as built). |
| I2 | docs/VAULT-RELEASES.md:457 and :590, :1209 | `scripts/vault/sign-manifest.ts` | The script is `scripts/vault/manifest.ts` (`npm run vault:manifest`), as §7 "As built (W7)" says. *Resolved:* VAULT-RELEASES 0.1.5. |
| I3 | docs/RUNBOOK.md:346 vs :572 | Signer profile is `vault-manifest-signer` in "Accounts and profiles" but `vault-prod-manifest-signer` in "Publishing a manifest" (vettid-vault RELEASING.md:199 uses `vault-manifest-signer`) | Pick one; `vault-prod-manifest-signer` matches the staging name `vault-staging-manifest-signer`. Same for `vault-key-retirement` → `vault-prod-key-retirement` if renamed. *Resolved:* RUNBOOK uses `vault-prod-key-retirement` / `vault-prod-manifest-signer` in both places; vettid-vault RELEASING.md on `main` too. |
| I4 | docs/RUNBOOK.md:315, :323 | "No release and no release key exist yet"; release stacks "one per entry in `lib/vault/releases.ts` (none yet)" | Staging has releases S1 (removed) and S2; release stacks come from `vault/releases/<channel>.json`. *Resolved:* RUNBOOK "Vault" intro (updated again 2026-10-06: S1 and S2 `removed`, S3 `active`); release stacks from `vault/releases/<channel>.json`. |
| I5 | docs/RUNBOOK.md:704–707 "Still to come" | Lists "Publishing a release (manifest signing, W7)" | Done (W7, "Publishing a manifest"); keep the remaining items, link this checklist. *(This PR only adds the link.)* *Resolved:* RUNBOOK "Still to come" links this checklist and says publishing is "Publishing a manifest". |
| I6 | docs/VAULT-RELEASES.md:1047 | "there is no member-facing or admin-UI switch" for the canary flag | The admin site has one since #95 (RUNBOOK "Canary routing", ADMIN-API "Vault canary"). *Resolved:* VAULT-RELEASES 0.1.5 (§10.1, admin-site flag). |
| I7 | docs/VAULT-RELEASES.md:1022, :416 | Tag `vault-rN`, `git checkout vault-rN` | The workflow uses `release/<channel>/<n>` (RELEASING.md notes this). Also "from `main`": the release commit is merged to `main` and tagged there. *Resolved:* VAULT-RELEASES 0.1.5. |
| I8 | docs/VAULT-RELEASES.md:551, :1026 | `vault/releases.json` | `vault/releases/<channel>.json` (§7 as built). Also :728 `lib/vault/releases.ts`. *Resolved:* VAULT-RELEASES 0.1.5 (`lib/vault/releases.ts` remains only in the dated W6 note and changelog). |
| I9 | docs/VAULT-RELEASES.md:1026 | "admitted PCR0s = N plus every release not `removed`" | `admitted_pcr0s` lists only earlier releases (`lib/vault/release-list.ts:164`); N's own PCR0 is implicit. RUNBOOK "Creating a release key" has it right. *Resolved:* VAULT-RELEASES 0.1.5 (§10.1 step 5). |
| I10 | docs/VAULT-RELEASES.md:41, :60–65 | `related` cites VAULT-MESSAGING 0.9.1; "Today" says the member API vault routes and tables are "not deployed" and no vault infrastructure exists | Current: VAULT-MESSAGING 0.10.7; W4–W9 deployed. A one-line "superseded by the as-built notes" would do. *Resolved:* VAULT-RELEASES 0.1.5 ("Today" marked as the state when written). |
| I11 | docs/VAULT-RELEASES.md:762 (§8.3) vs :962 (§8.8) vs :1253 (O6) | Allocator "memory O6", "up to about 6 GiB", O6 "5 GiB" | 5120 MiB as built (vettid-vault `deploy/host/allocator.yaml`); align §8.8. *Resolved:* VAULT-RELEASES 0.1.5 (5 GiB throughout); §8.8 has the S3 measurement and the O6 decision since 0.1.7. |
| I12 | PR #122 rollout vs W9 plan | #122 re-enrolls staging vaults "under a staging release S3" on 0.11.0; the W9 plan's S3 is 0.10.5/0.10.6 + capacity, used for the retirement drill on S2 | Name them apart: S3 = the W9 release (now), S4 = 0.15.0. **Resolved:** #122 merged (2026-10-06) as VAULT-MESSAGING 0.15.0 with S4 (VAULT-MESSAGING §15 item 20, ENROLLMENT-CODES §8). |
| I13 | docs/ANDROID-PLAN.md:55 vs :9 | D2 says gold `#F4B942`; the 0.1.2 changelog says brand gold `#FFC125` (owner, 2026-10-04) | Update D2 to `#FFC125`. **Resolved** (checked 2026-10-23): ANDROID-PLAN D2 and §3 say `#FFC125`. |
| I14 | docs/ANDROID-PLAN.md:192–195 (risk 5) | GrapheneOS "does not accept yet" | VAULT-MESSAGING 0.9.0 added the SelfSigned allowlist; staging enrolled a GrapheneOS phone on 2026-10-05. Mark resolved. **Resolved** (checked 2026-10-23): ANDROID-PLAN risk 5 is marked resolved. |
| I15 | docs/ANDROID-PLAN.md:16, :127 | VAULT-MESSAGING "(0.6.x)", RELAY-PROTOCOL "(0.4.0)" / "RELAY-PROTOCOL 0.4" | 0.10.7 and 0.6.0. Also :107 "Onboarding — Sign-in flow" changes with #122 (which edits ANDROID-PLAN). **Resolved** for the lines named (checked 2026-10-23: no "0.6.x" or "RELAY-PROTOCOL 0.4" remains; the sign-in flow row follows VAULT-MESSAGING 0.15.0). ANDROID-PLAN `related` still names older versions of other documents (VAULT-MESSAGING 0.23.1, RELAY-PROTOCOL 0.6.0, CALLS-PLAN 0.1.3). |
| I16 | vettid-vault docs/RELEASING.md:20–34, :82 | "Today: dry runs only … placeholders"; "two `ubuntu-24.04-arm` runners" | Staging releases 1 and 2 were built for real; runners are `ubuntu-26.04-arm` since #35 (its body lists the follow-up). **Resolved** (checked 2026-10-23: vettid-vault docs/RELEASING.md names the `ubuntu-26.04-arm` runners). |
| I17 | vettid-android README.md:8 | "Status: phase A2" | A4 and the recovery/transfer work are merged. **Still open** (checked 2026-10-23): vettid-android README.md says "A0 to A4 done; A5 (items) and A6 (hardening) to come"; A5 is done and A6 is partly done (ANDROID-PLAN §6). |
| I18 | VAULT-RELEASES §10.1 (as built) vs vettid-android | "The test device loads the canary manifest out of band" | No such path exists in the app (P31, B5). *Resolved 2026-10-06: vettid-android #63; VAULT-RELEASES 0.1.6.* |
