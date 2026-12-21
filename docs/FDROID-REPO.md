---
title: FDROID-REPO
status: draft
version: 0.1.0
date: 2026-12-21
changelog:
  - 0.1.0: first draft (plan GC #31948, owner-approved; task GC #31951). The repository's layout, address, categories, review gate, keys, hosting and its place beside F-Droid proper. ANDROID-PLAN 0.1.156 takes the update address this needs. Revised after the blind reviews of vettid/vettid.org#805 at 3f935f0, 005bde9, f4cdb53 and 667b125 (the later rounds: no diffs, the old formats removed before signing, the go bound to the exact index, the owner's whole-index check and timestamp bounds, the host's older-index risk, the freshness check, the two-repository fallback kept, a fresh `tmp/` with the last index seeded, strict entry and parse checks, the owner's signed record for the freshness check): how the client picks the repository an update comes from, the page's availability rule, what a stolen index key can do, what the owner checks before signing, the archive, the add link, the PQC row, logs and freshness.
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

**What is published:** static files, uploaded from an allowlist (never a whole directory):
- `index-v2.json` and its signed `entry.jar`/`entry.json`;
- the APKs, icons and screenshots the index lists.

fdroidserver's other output is never uploaded: `repo/status/`, the AltStore file, and `repo/index.html` and `repo/index.png`. The last two are a page and QR code with a fingerprint taken from the pipeline's configuration. They would be a third, unchecked fingerprint source next to §8 and vettid.org.

**No diffs.** fdroidserver can list `diff/<timestamp>.json` files in `entry.json`. A client that already has the repository applies such a diff instead of downloading `index-v2.json`, and never compares the result with it. A diff is therefore a second payload that the owner would sign unseen. We publish none: the owner's check refuses an `entry.json` whose `diffs` isn't empty (§4, step 6). Clients then fetch the whole index, which is small for a few apps.

**Only the current index format** (owner decision a, GC #31975). fdroidserver 2.4.6 has no switch to skip the older formats. Even with `--nosign`, `fdroid update` writes `index-v1.json`, `index.xml` and `index_unsigned.jar`, and `fdroid signindex` signs whatever of them it finds; `index-v1.jar` is signed SHA1withRSA. So they are removed **before signing**, on the owner's machine (§4, step 6), never after. The owner's key then signs only `entry.jar`, and no SHA-1 signature by it exists.
- **Who this shuts out:** clients without index v2 (F-Droid before 1.16, February 2023), and third-party clients that read only `index-v1.jar`. The vettid.org page tells them to update F-Droid.
- **What it doesn't break:** `entry.json` refers only to `index-v2.json`, and F-Droid 2.0.3 adds a repository from `entry.jar` and `index-v2.json` (it tries v1 only when `entry.jar` is missing) and updates it from them. This is from the client's source. The phone check (§3) will confirm it.

**Address:** `https://fdroid.vettid.org/repo`.

**The add link:** `fdroidrepos://fdroid.vettid.org/repo?fingerprint=<SHA-256 of the index signing certificate>`.
- The F-Droid client opens this link when it is tapped. Whether a phone's camera app passes it on from a QR code depends on that app; the phone check (§3) tries it.
- The `https://…/repo?fingerprint=…` form works too, but only when pasted into the client or scanned with the client's own scanner.
- We don't use the `fdroid.link` form, because it passes through a third party's host.
- Both forms carry the fingerprint. The client refuses the repository if the certificate doesn't match, and it pins the certificate from then on.

**HTTPS only.** That is VettID's hosting rule: CloudFront serves no plain HTTP. The client's own policy differs by build (the `basic` build refuses cleartext; the full build allows it), so it isn't relied on.

**Only the current release.** `archive_older: 0` turns the archive off, but it doesn't remove anything, and every APK left in `repo/` stays listed. So the pipeline stages exactly the approved APK of each app before it writes the index. The previous APK leaves the published `repo/` once the new index is live. The owner's `config.yml` also sets `archive_older: 0`, so `fdroid signindex` doesn't look for `archive/`.

## 3. Categories

Each app's metadata lists its categories. The repository defines its own categories in `config/categories.yml`, by an id with no spaces and a display `name`. `fdroid update` writes them into `index-v2.json` under `repo.categories`.

| Id | Name | Apps |
|---|---|---|
| `VettID` | VettID | `com.vettid.app` |
| `FromTheVettIDTeam` | From the VettID team (owner decision a, GC #31974) | `com.mesmerverse.gantry` (Gantry), `com.mesmerverse.weatherballoon` (Weather Balloon) |

The second category doesn't use the site's name "Tools we trust". That page says VettID has no relationship with the projects it lists, and these two apps are the owner's own.

**Checked on 2026-12-21:** fdroidserver 2.4.6 writes both categories into the index, with each app under its category. The client's source shows repository-defined categories in Discover.

**Still to check:** that F-Droid 2.0.3 on a phone shows them. This is done once the HTTPS host serves (task GC #31953).

**If it doesn't show them,** we run two repositories from the same tooling (plan GC #31948): `fdroid.vettid.org/repo` for VettID, and `fdroid.vettid.org/team/repo` for "From the VettID team". Each has its own index key and fingerprint, and each goes through §4.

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
4. **Preparing:** the pipeline runs `fdroid update --nosign`, with the index certificate (`repo_pubkey`) in its configuration and no key, in a fresh working tree each time, with an empty `tmp/`. fdroidserver 2.4.6 keeps a copy of each index it makes in `tmp/` and writes a diff against each earlier one it finds there, so a reused `tmp/` would produce diffs that step 6 refuses. The tree's `repo/` is seeded with the last published `index-v2.json`, the owner's copy (step 6.5), not one fetched from the host. fdroidserver keeps the recorded `added` date for each APK file name it finds there, so unchanged apps keep their dates. An app whose only APK is replaced by a new release may get its first-listed date reset; the owner sees that in the whole-index difference (step 6.5). It doesn't pass `--pretty`. It hands over `entry.json` and `index-v2.json` only.
5. **The go:** a GC ask tagged merge-request and needs-owner. It names:
   - each package, `versionCode`, APK SHA-256 and signer certificate SHA-256 the new index will list;
   - every other change: metadata, categories, the repository's configuration, a removal;
   - the SHA-256 of the exact `index-v2.json` to be signed, and its timestamp.
6. **Checking and signing, on the owner's machine,** with a check script and a `config.yml` the owner keeps. Neither comes with the index, because the config chooses the programs that run with the key.
   - **The script** lives in this repository, under review with Rule 2 (it guards a key). Its SHA-256 is in the owner's signed go that merged it, and the owner checks it against that before running it.
   - **The owner's tools:** fdroidserver is installed from pinned hashes (`pip install --require-hashes`). The JDK and apksigner, which run with the key, are the owner's own installs, at versions the RUNBOOK names (added with the key ceremony, task GC #31954).
   1. The script refuses a bundle holding anything but `entry.json` and `index-v2.json` (so the older formats of §2 never reach `signindex`). In particular it refuses `index-v1.json`, `index.xml`, `index_unsigned.jar`, any other `.jar` and any `archive/`.
   2. It checks `entry.json` strictly. It holds exactly `timestamp`, `version`, `index` and `diffs`, and nothing else (`maxAge` only if the go names it, as an integer equal to the go's):
      - `timestamp`, `index.size` and `index.numPackages` are JSON integers (not booleans or floats), and `version` is the integer `20002` (fdroidserver 2.4.6);
      - `index` holds exactly `name`, `sha256`, `size` and `numPackages`;
      - `index.name` is `/index-v2.json`;
      - `index.sha256` is the file's SHA-256 and the one in the go;
      - `index.size` is the file's size in bytes;
      - `index.numPackages` is the number of packages it lists;
      - `diffs` is `{}`.
   3. It parses both files strictly, and any decoding error is a refusal. It refuses a duplicate key at any depth, and `NaN`, `Infinity` and `-Infinity`. It checks each field's type and range against an allowlist in the script, which is reviewed with it. It re-serializes each file as fdroidserver 2.4.6 writes it, and requires the result to be byte-identical to the file. That form is Python's `json.dump` with `ensure_ascii=False`, keys in their own order (never sorted), separators `", "` and `": "`, no indent and no final newline. So the owner signs only what a plain parse shows, whichever parser a client uses (the owner's rule of 2026-12-17: refuse unusual input).
   4. It checks the timestamps in `entry.json` and `index-v2.json`: equal to each other and to the go's, newer than the last index the owner signed, and not ahead of the owner's clock by more than an hour. A far-future timestamp, once signed, would make clients ignore every later index, and with no rotation (§5) that can't be undone.
   5. It shows the **whole** difference between this `index-v2.json` and the owner's own copy of the last one **published**, kept on the owner's machine outside fdroidserver's `tmp/`. The owner keeps two copies: the last signed, whose timestamp is step 4's floor, and the last published, which is this baseline. A signed index becomes the last published only when its record is not withdrawn and the freshness check (§7) sees it served. So after a withdrawal, the next change is still shown against what members actually have. For the first signing there is no last one: the baseline is empty, the whole index is shown, and the timestamp has only the clock bound. The listing (package, `versionCode`, APK SHA-256, signer) is compared with the go mechanically. The owner reads every other change against the go.
   6. The owner signs only if everything matches: nothing more, nothing less. `fdroid signindex` runs. The script then checks:
      - that `entry.jar` is the only new signed file, by comparing `repo/` before and after. The only other changes allowed are `status/running.json` and `status/signindex.json`, which `fdroid signindex` always writes; `entry.json` and `index-v2.json` must be unchanged;
      - that `entry.jar` has no duplicate entry names and holds byte for byte the `entry.json` it checked, plus `META-INF/MANIFEST.MF` and the `.SF` and `.RSA` files for the key's alias, and nothing else;
      - that `entry.jar` verifies against the pinned certificate.

      It keeps a copy of this `index-v2.json` as the new last-signed one (the last-published copy changes as step 5 says). `entry.jar` and the checked `entry.json` (the bytes inside the jar) go back to the pipeline, which uploads those and not its own copy. The owner's `config.yml` leaves `deploy_process_logs` off, so `signindex` sends nothing anywhere.
   7. **The owner records the expected release before upload.** The script prints the signed timestamp, the SHA-256 of `index-v2.json` and a deadline (signing plus two hours). The owner posts them on GC as a reply to the go, signed as every owner record is. The pipeline doesn't write this record, because it is what the freshness check (§7) checks. If a signed index is never published, the owner posts a signed withdrawal of that record, and the check goes back to the previous one.
7. **Publishing:** only after the owner's record of step 6.7 is posted, the pipeline uploads the APKs first, then `index-v2.json`, then `entry.json`/`entry.jar`. `index-v2.json` keeps its name from one release to the next, so for a moment a client holding the previous `entry.jar` can fetch the new `index-v2.json`. Its hash check then fails, and it retries later. That is safe, but brief failures are possible.
8. **Receipt:** the pipeline replies on GC when the upload is done. That is a receipt only; the freshness check uses the owner's record from step 6.7.

**A mechanical check on signers in the pipeline:** our metadata sets `AllowedAPKSigningKeys` for each app: VettID's key, and each Mesmerverse app's own key. `fdroid update` leaves out an APK signed by anyone else, with a warning, and the pipeline treats that warning as a failure. The metadata is in the pipeline's hands, though, so the owner's check in step 6 is the control that counts.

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

**What the host alone can do,** without the key:
- **Freeze the index** for members who already have the repository. Their client ignores an index whose timestamp isn't newer, so the host can't roll them back. But F-Droid indexes have no expiry, so the host can withhold a fix until the freshness check (§7) notices.
- **Serve an older signed index** to a member adding the repository, or installing from it for the first time. A newly added repository starts with no timestamp, so any earlier signed `entry.jar`, with that release's genuine APK, is accepted. That gives them an older genuine build, perhaps one with a fixed flaw, until the host serves the current index again.

**No rotation.** The client pins the certificate. Recovering from a leak, or moving to a new algorithm, means every member removes the repository and adds it again with the new fingerprint. Members learn of it from vettid.org.

**How it is kept:** offline, either in a keystore file on the owner's machine or on a hardware token (`keystore: NONE`, PKCS#11). An RSA-4096 key on a token needs one that supports it, for example YubiKey PIV firmware 5.7 or later; task GC #31954 chooses. It never goes to AWS or to an agent's machine. The owner signs at each change (§4, step 6), and the ceremony that makes the key is task GC #31954.

**Algorithm:** RSA-4096, the size `fdroid init` makes. `entry.jar` is signed with apksigner's defaults (SHA-256 with RSA). The older formats are never signed (§2). The key is row 27 of docs/PQC-MIGRATION.md §3 and §4: an exception like the Rekor anchor keys, with a decision due before 2029 (owner decision a, GC #31981). It is to be replaced when F-Droid supports a post-quantum or hybrid index signature.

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
- a link to F-Droid proper's listing, shown only once F-Droid proper lists the app;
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

**Freshness:** a check runs hourly, outside the AWS account that holds the bucket.
- It fetches `entry.jar` and `index-v2.json` through the public address, as a client does.
- It verifies `entry.jar` against the pinned certificate, and the index's SHA-256 against the entry.
- It reads the owner's records (§4, step 6.7) from GC, taking only owner records posted as a reply to a merge-request go. It verifies the owner's signature on each record itself, against the owner's public key pinned in its own configuration. It doesn't trust a flag the bus returns. It uses the one with the highest timestamp that hasn't been withdrawn, and never goes back to a lower one it has already accepted except by a signed withdrawal. It keeps the records it has accepted in its own store, outside the bucket's account; if that store is lost or unreadable, it alarms rather than starting again from what the bus shows. Until the first record exists, it reports "not yet published" and doesn't alarm. A post by anyone else, the pipeline included, is ignored.
- It compares the served timestamp and SHA-256 with that record.

It alarms to the alerts topic:
- **at once** (after one retry five minutes later, to pass over the upload's moment in §4 step 7):
  - when the fetch fails, or the owner's records can't be read;
  - when the signature or hash doesn't verify;
  - when the served (timestamp, SHA-256) pair is not exactly the latest active record's, or, before that record's deadline, its active predecessor's (with no predecessor, only the latest is accepted). Withdrawn records never match;
- **after the record's deadline,** when the served pair is still not exactly the latest active record's;
- **when the check itself goes silent,** by its own job-silent alarm (the owner's rule of 2026-12-12).

"At once" means at that hourly run. This catches a frozen or stale index (§5). Its limit: a host that serves the current index to the check and an older one to some members isn't caught.

## 8. Published fingerprints

| Key | SHA-256 |
|---|---|
| Repository index signing certificate | (after the ceremony, task GC #31954) |
