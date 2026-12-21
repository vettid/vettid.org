---
title: FDROID-REPO
status: draft
version: 0.1.0
date: 2026-12-21
changelog:
  - 0.1.0: first draft (plan GC #31948, owner-approved; task GC #31951). The repository's layout, address, categories, review gate, keys, hosting and its place beside F-Droid proper. ANDROID-PLAN 0.1.156 takes the update address this needs.
---

# VettID's F-Droid repository

## 1. What it is and why

VettID runs its own F-Droid repository at `https://fdroid.vettid.org/repo`.
Anyone with an F-Droid client can add it. It carries:
- the VettID app (`com.vettid.app`);
- a few other apps the owner trusts, in a category of their own (§3).

It sits **beside** F-Droid proper, not instead of it. The owner decided on 2026-11-27 (GC #19650): F-Droid proper first, and no Google Play. The submission to F-Droid proper goes ahead unchanged. Our own repository lets a reviewed release reach members the day it is ready, while each release waits in F-Droid's review queue.

The two sources carry **the same APK**, signed by VettID (§6). A member can install from either source, update from either, and move between them without a reinstall.

## 2. Layout and address

- **Tooling:** `fdroidserver` (2.4.6 tested on 2026-12-21). The repository is static files: `index-v2.json`, its signed `entry.jar`/`entry.json`, the older `index-v1.jar`, the APKs, icons and screenshots.
- **Address:** `https://fdroid.vettid.org/repo`. The add link is `https://fdroid.vettid.org/repo?fingerprint=<the index key's SHA-256>`, and a QR code carries the same link. F-Droid clients pin the fingerprint when they add the repository.
- **HTTPS only.** The client refuses a plain-HTTP add link (seen on F-Droid 2.0.3, 2026-12-21).
- **No archive** at first: `archive_older: 0`, and only the current release of each app is listed.

## 3. Categories

Each app's metadata lists its categories. The repository defines its own category names in `config/categories.yml`, and `fdroid update` writes them into `index-v2.json` under `repo.categories`. Two categories:

| Category | Apps |
|---|---|
| **VettID** | `com.vettid.app` |
| **Tools we trust** | `com.mesmerverse.gantry` (Gantry), `com.mesmerverse.weatherballoon` (Weather Balloon) |

- **Checked on 2026-12-21:** fdroidserver 2.4.6 wrote both names into the index, with each app under its category.
- **Still to check:** that the F-Droid client (2.0.3) shows these names. This is done on a phone once the HTTPS host serves (task GC #31953).
- **If the client does not show repository-defined names,** we run two repositories from the same tooling instead: `fdroid.vettid.org/repo` (VettID) and `fdroid.vettid.org/trusted/repo` (Tools we trust). Each has its own index and its own key.

## 4. The review gate

Nothing reaches the repository without the owner's signed go. For each release of any app:

1. **The source** is a signed tag. For VettID it is the release tag of `vettid-android`; for the other apps, their own release tags.
2. **The build** is reproducible: built from the tag, with the hash of its unsigned contents matching an independent rebuild (task GC #31952 for VettID). For a first listing of an app that does not yet build reproducibly, the owner decides whether to list it on its developer-signed release APK alone.
3. **The review:** a blind review of the diff since the last listed release, by the rules of the app's own repository. For VettID, Rule 2 applies wherever the diff touches lock, unlock, owner check, erase, recovery, keys or money.
4. **The go:** a GC ask tagged merge-request and needs-owner, naming each APK's SHA-256 and signer.
5. **Publishing:** the owner signs the index (§5), and the pipeline uploads it (task GC #31955).

The review gate decides what we **list**. Signing is separate: each APK keeps its developer's own signature (§6), so the repository cannot change an app's code.

## 5. Keys

**The repository index key**
- **What it does:** it signs the index (`entry.jar`, `index-v1.jar`). It is not an APK signing key.
- **If it leaks:** Android checks an update's APK signature against the installed app's, so a stolen index key cannot replace an installed app. It can list a different app, or a different first install, for someone adding the repository later. That is why it is kept like a release key.
- **Kept:** offline, on the owner's machine or a hardware token. It never goes to AWS or to an agent's machine. Agents prepare the unsigned index; the owner signs it with `fdroid signindex` at a ceremony (task GC #31954).
- **Algorithm:** whatever fdroidserver signs with today (RSA). It goes in the PQC inventory (docs/PQC-MIGRATION.md), to be replaced when F-Droid supports a post-quantum or hybrid index signature.
- **Its fingerprint** is published on vettid.org (task GC #31956) and here (§8).

**APK signing keys**
- VettID's APK is signed with VettID's developer key, the same as the key in ANDROID-PLAN §7 (certificate `31a19613…8e65`).
- Gantry and Weather Balloon keep their own developer keys (Mesmerverse; SHA-256 `c4ead71e…07158` and `3d49ad0c…d160f`). Listing them changes nothing for people who installed them from their GitHub releases.

## 6. Beside F-Droid proper

- **F-Droid proper** builds VettID from source. With a reproducible build and `AllowedAPKSigningKeys` naming VettID's key, it publishes **our signed APK** after checking that its own build matches. So both sources carry byte-for-byte the same APK.
- **Updates:** a client takes an update from whichever enabled repository has the higher `versionCode` with the same signer. A member who adds both repositories gets each release from whichever lists it first.
- **The app cannot tell which repository installed it.** The installer is `org.fdroid.fdroid` (or `org.fdroid.basic`) either way. So the app's "Get the update" address for F-Droid installs must work for both sources: ANDROID-PLAN 0.1.156 changes it from `https://f-droid.org/packages/com.vettid.app/` to `https://vettid.org/fdroid/`. That page lists both sources, and it works before F-Droid proper lists the app.

## 7. Hosting and logs

- **Hosting:** an S3 bucket behind CloudFront with OAC, under its own CDK stack in this repository (task GC #31953). It has no public write. The publish pipeline is the only writer, through a role the owner's go unlocks.
- **Logs:** CloudFront access logs in the same format as the site's. They are a new source for the owner's reporting server, so it is added with the owner's agreement.
- **Caching:** the index files are served `no-cache`, and APKs immutable.

## 8. Published fingerprints

| Key | SHA-256 |
|---|---|
| Repository index key | (after the ceremony, task GC #31954) |
