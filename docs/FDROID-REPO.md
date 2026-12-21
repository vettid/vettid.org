---
title: FDROID-REPO
status: draft
version: 0.1.0
date: 2026-12-21
changelog:
  - 0.1.0: first draft (plan GC #31948, owner-approved; task GC #31951). The repository's layout, address, categories, review gate, keys, hosting and its place beside F-Droid proper. ANDROID-PLAN 0.1.156 takes the update address this needs. Revised after the blind reviews of vettid/vettid.org#805 at 3f935f0: how the client picks the repository an update comes from, the page's availability rule, what a stolen index key can do, what the owner checks before signing, the archive, the add link, the PQC row, logs and freshness.
---

# VettID's F-Droid repository

## 1. What it is and why

VettID runs its own F-Droid repository at `https://fdroid.vettid.org/repo`.
Anyone with an F-Droid client can add it. It carries:
- the VettID app (`com.vettid.app`, the `fossRelease` APK of ANDROID-PLAN §7);
- two other apps by the owner (Mesmerverse), in a category of their own, "From the VettID team" (§3).

It never lists the staging app (`com.vettid.app.staging`), which stays at `https://vettid.org/download/staging/`.

It sits **beside** F-Droid proper, not instead of it. The owner decided on 2026-11-27 (GC #19650): F-Droid proper first, and no Google Play. The submission to F-Droid proper goes ahead unchanged. Our own repository lists a reviewed release the day it is ready, while F-Droid proper's build and review of each release take longer.

The two sources carry **the same APK**, signed by VettID (§6). Because the signer is the same, a member can switch the source an app updates from without reinstalling it. But a member gets updates from one source at a time, the app's **preferred repository** (§6), so a member who wants VettID's releases first has to choose ours.

## 2. Layout and address

**Tooling:** `fdroidserver` (2.4.6, tested on 2026-12-21).

**What is published:** static files:
- `index-v2.json`, with its signed `entry.jar`/`entry.json` and the `diff/*.json` files;
- the APKs, icons and screenshots.

**Only the current index format.** fdroidserver also writes two older formats, `index-v1.jar` and the legacy `index.jar`, and signs them with SHA-1 (SHA1withRSA). We don't publish them (owner decision a, GC #31975), so no SHA-1 signature covers the repository. The pipeline removes them before upload.
- F-Droid clients older than 1.20 (May 2024) read only those formats, so they can't use the repository. The vettid.org page tells them to update F-Droid.
- The phone check (§3) confirms that F-Droid 2.0.3 adds the repository from `entry.jar` alone.

**Address:** `https://fdroid.vettid.org/repo`.

**The add link:** `fdroidrepos://fdroid.vettid.org/repo?fingerprint=<SHA-256 of the index signing certificate>`.
- The F-Droid client opens this link when it is tapped, or scanned with the phone's camera.
- The `https://…/repo?fingerprint=…` form works too, but only when pasted into the client or scanned with the client's own scanner.
- We don't use the `fdroid.link` form, because it passes through a third party's host.
- Both forms carry the fingerprint. The client refuses the repository if the certificate doesn't match, and it pins the certificate from then on.

**HTTPS only.** CloudFront serves no plain HTTP. The client allows no cleartext either, except to `.onion` addresses.

**Only the current release.** `archive_older: 0` turns the archive off, but it doesn't remove anything, and every APK left in `repo/` stays listed. So the pipeline stages exactly the approved APK of each app before it writes the index. The previous APK leaves the published `repo/` once the new index is live.

## 3. Categories

Each app's metadata lists its categories. The repository defines its own categories in `config/categories.yml`, by an id with no spaces and a display `name`. `fdroid update` writes them into `index-v2.json` under `repo.categories`.

| Id | Name | Apps |
|---|---|---|
| `VettID` | VettID | `com.vettid.app` |
| `FromTheVettIDTeam` | From the VettID team (owner decision a, GC #31974) | `com.mesmerverse.gantry` (Gantry), `com.mesmerverse.weatherballoon` (Weather Balloon) |

The second category doesn't use the site's name "Tools we trust". That page says VettID has no relationship with the projects it lists, and these two apps are the owner's own.

**Checked on 2026-12-21:** fdroidserver 2.4.6 writes both categories into the index, with each app under its category. The client's source shows repository-defined categories in Discover.

**Still to check:** that F-Droid 2.0.3 on a phone shows them. This is done once the HTTPS host serves (task GC #31953).

**A limit:** the client takes an app's metadata, categories included, from that app's preferred repository. Weather Balloon is already in F-Droid proper, under F-Droid's own category. A member with both repositories sees it there unless ours is its preferred repository. The same will hold for VettID once F-Droid proper lists it.

## 4. The review gate

Nothing changes the published index without the owner's signed go. That covers:
- a new release of any app;
- a first listing;
- a removal;
- a change to metadata, categories or the repository's configuration.

For each change:

1. **The source** is a release commit, named by its full hash in the go. VettID's release tag is `v<versionName>` (ANDROID-PLAN §7). Gantry and Weather Balloon tag their releases without signatures today, so the go names the commit hash; a signed tag is preferred when one exists.
2. **The build** is reproducible: built from that commit, with its unsigned contents matching an independent rebuild (task GC #31952 for VettID). Listing an APK that hasn't been rebuilt that way needs the owner's explicit approval, named in the go for that APK. Weather Balloon passes this check today in F-Droid proper's own build.
3. **The review:** a blind review of the diff since the last listed release. For VettID, Rule 2 applies wherever the diff touches lock, unlock, owner check, erase, recovery, keys or money.
4. **The go:** a GC ask tagged merge-request and needs-owner, naming each package, `versionCode`, APK SHA-256 and signer certificate SHA-256 that the new index will list.
5. **Preparing:** the pipeline runs `fdroid update --nosign`, with the index certificate (`repo_pubkey`) in its configuration and no key. It then produces a **listing**: every package, `versionCode`, APK SHA-256 and signer in `index-v2.json`, with a diff against the last signed index.
6. **Checking and signing, on the owner's machine:**
   1. A check script that the owner keeps (not one sent with the index) recomputes the listing from the index files, and compares it with the go.
   2. The owner signs only if they match exactly: nothing more, nothing less.
   3. `fdroid signindex` runs with the owner's own `config.yml` (key path, token settings, tool paths). Only the index files come from the pipeline, because the config chooses the programs that run with the key.
7. **Publishing:** the pipeline uploads the APKs, `index-v2.json` and `diff/` first, and `entry.json`/`entry.jar` last. That way a client never sees an entry pointing at an index it can't fetch.

**A mechanical check on signers:** our metadata sets `AllowedAPKSigningKeys` for each app: VettID's key, and each Mesmerverse app's own key. `fdroid update` then refuses an APK signed by anyone else.

The review gate decides what we **list**. Each APK keeps its developer's signature (§5), so the repository can't change an app's code.

## 5. Keys

### The repository index key

**What it does:** it signs the index (`entry.jar`, which pins `index-v2.json` by its SHA-256). It is not an APK signing key.

**What a stolen key can do.** Using it also needs write access to the host, or a position in the TLS path. Then it can:
- **List any app, under any signer,** for every member who has added the repository, the first time they install that app or reinstall it. That covers members who added the repository long ago, not only new ones.
- **Make the client push for a reinstall.** Android refuses an update whose signer differs from the installed app's, and the client offers only signer-compatible versions. But if a forged index lists only a wrong-signer build for an app whose preferred repository is ours, the client reports that no compatible signer exists. It suggests uninstalling and reinstalling, which loses the app's data.
  - For VettID, that reinstall erases the phone's credentials and installs the thief's app. The vault's signer pin (ANDROID-PLAN §7) refuses that app. But it could still ask the member for their PIN, password or recovery phrase.
  - Gantry and Weather Balloon have no such pin.
- **Offer older builds and change the listing's metadata:** list an older genuine build for new installs, and change descriptions, links and mirrors.

**What the host alone can do,** without the key: freeze the index. The client ignores an index whose timestamp isn't newer, so the host can't roll it back. But F-Droid indexes have no expiry, so the host can withhold a fix from members until someone notices.

**No rotation.** The client pins the certificate. Recovering from a leak, or moving to a new algorithm, means every member removes the repository and adds it again with the new fingerprint. Members learn of it from vettid.org.

**How it is kept:** offline, on the owner's machine or a hardware token (`keystore: NONE`). It never goes to AWS or to an agent's machine. The owner signs at each change (§4, step 6), and the ceremony that makes the key is task GC #31954.

**Algorithm:** RSA-4096, the size `fdroid init` makes. `entry.jar` is signed with apksigner's defaults (SHA-256 with RSA). The older formats, which fdroidserver signs SHA1withRSA, aren't published (§2). The key is row 27 of docs/PQC-MIGRATION.md §4, to be replaced when F-Droid supports a post-quantum or hybrid index signature.

**The fingerprint is the trust root for new members.**
- It is the SHA-256 of the index signing **certificate**.
- It is published in two places:
  - in §8 here, merged under the owner's go;
  - on vettid.org (task GC #31956).
- The page links to §8 in this repository on GitHub, so a member can compare the two. A change to vettid.org's copy alone, by whoever can deploy the site, doesn't match §8.

### APK signing keys

- **VettID's APK** is signed with VettID's release key from ANDROID-PLAN §7 (certificate SHA-256 `31a19613…8e65`).
- **Gantry and Weather Balloon** keep their own Mesmerverse developer keys (SHA-256 `c4ead71e…daf07158` and `3d49ad0c…e32d160f`).
  - Listing them changes nothing for people who installed them from their GitHub releases.
  - Weather Balloon is already in F-Droid proper, with `AllowedAPKSigningKeys` naming the same key.

## 6. Beside F-Droid proper

**The same APK in both.** F-Droid proper builds VettID from source. With a reproducible build, `Binaries` and `AllowedAPKSigningKeys` naming VettID's key, it checks that its build matches ours, then publishes **our signed APK**. So both sources carry byte-for-byte the same APK.

**Where updates come from.** An F-Droid client (1.20 and later) offers an app's update only from that app's **preferred repository**.
- **By default,** that's the highest-ranked enabled repository listing the app. A newly added repository ranks lowest, so F-Droid proper wins for any app it lists.
- **Updates elsewhere:** a newer same-signer release in another repository isn't offered. After 7 days the client flags it as an update in another repository.
- **So,** once F-Droid proper lists VettID, a member who added both gets VettID's releases on F-Droid proper's schedule, unless they choose otherwise. To get our releases first, they set VettID's repository as the app's preferred repository, in the app's page in F-Droid. Or they move our repository above F-Droid's in the repository list. Because the signer is the same, either switch takes effect without a reinstall.
- **The vettid.org page tells members this** (ANDROID-PLAN §4, the address below).

**Which repository installed the app is unknown to the app.** The installer is `org.fdroid.fdroid` (or `org.fdroid.basic`) either way. So the app's "Get the update" address for F-Droid installs must work for both sources: ANDROID-PLAN 0.1.156 changes it from `https://f-droid.org/packages/com.vettid.app/` to `https://vettid.org/fdroid/`. That page carries:
- the add link and QR code, with the fingerprint and how to check it;
- the step that makes our repository the app's preferred repository;
- a link to F-Droid proper's listing;
- the direct APK at `https://vettid.org/download/`, which has the same signer, so it installs over an F-Droid install.

The page is built under task GC #31956. Unlike the old address, which the F-Droid client opened directly, it opens in a browser.

## 7. Hosting and logs

**Hosting:**
- an S3 bucket behind CloudFront with OAC, under its own CDK stack in this repository (task GC #31953);
- no public write, and plain HTTP refused;
- the publish pipeline is the only writer, through a role used only after the owner's go.

**Caching:** `entry.json`, `entry.jar` and `index-v2.json` are served `no-cache`. An APK's file name carries its `versionCode`, so it is cached as immutable while it is listed.

**Logs:**
- Every F-Droid client that has added the repository polls it. So the access logs show who uses VettID's repository (address and F-Droid's User-Agent), even when they install nothing.
- CloudFront access logs use the same format as the site's, and are kept as long as the site's logs.
- They are a new source for the owner's reporting server, added only with the owner's agreement.

**Freshness:** a check alarms if the published `entry.json` timestamp is older than the last owner-approved publish. That catches a frozen index (§5).

## 8. Published fingerprints

| Key | SHA-256 |
|---|---|
| Repository index signing certificate | (after the ceremony, task GC #31954) |
