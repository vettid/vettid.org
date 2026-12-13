# vault/release-log: the pinned Sigstore TrustedRoots

Each file in `vault/release-log/<channel>/` is a Sigstore TrustedRoot JSON
document that a supported app build of that channel pins for the release
log check (VAULT-RELEASES §7.1 "The trusted roots"; VAULT-MESSAGING
§11.10.1). They are exactly as Sigstore publishes them, never edited by
hand, and added or removed only by PR with the owner's approval and a
second person checking the PR that adds one. This file sits outside the
channel folders so that those hold only root files.

## `staging/trusted_root.json`

Sigstore's **staging** instance (`https://rekor.sigstage.dev`), as its TUF
repository publishes it.

| | |
|---|---|
| sha256 | `44deb991d4bbf2150751ccee235d9810bce4434383c26d8898c1bcadbace6ed8` |
| size | 12,722 bytes |
| TUF repository | `https://tuf-repo-cdn.sigstage.dev` |
| TUF target | `trusted_root.json` |
| TUF root version | 15 (expires 2027-03-13T01:31:42Z) |
| fetched | 2026-12-07 |
| client | sigstore-go v1.3.0 `pkg/tuf` (go-tuf v2.4.2) |
| initial trusted root | the staging TUF root embedded in sigstore-go v1.3.0 (`tuf.StagingRoot()`) |

How: `scripts/release-log/fetchroot` (read-only) starts from sigstore-go's
embedded staging root, updates and verifies the whole metadata chain (root,
timestamp, snapshot, targets) with go-tuf, fetches the target, which the
client checks against its length and hashes in the signed targets
metadata, and writes its bytes unchanged:

```sh
cd scripts/release-log
go run ./fetchroot -instance staging -out ../../vault/release-log/staging/trusted_root.json
# mirror https://tuf-repo-cdn.sigstage.dev
# tuf_root_version 15 (expires 2027-03-13T01:31:42Z)
# sha256 44deb991d4bbf2150751ccee235d9810bce4434383c26d8898c1bcadbace6ed8  ../../vault/release-log/staging/trusted_root.json
```

To check it, run the same command into another path and compare the
sha256 (the TUF root version may have moved on; a different file is a new
root, which needs its own PR).

What the release log check uses from it: the `tlogs[]` entry whose
`baseUrl` is exactly `https://rekor.sigstage.dev` (ECDSA P-256, valid from
2021-01-12T11:53:27Z). Its other `tlogs[]` entries (the Rekor v2 shards),
its certificate authorities, CT logs and timestamp authorities are not
accepted or not read by the apps (VAULT-RELEASES §7.1 "Which logs").

## `production/trusted_root.json`

Sigstore's **public** instance (`https://rekor.sigstore.dev`), as its TUF
repository publishes it. The folder is `production/`, the name vettid-android
already packages it under (`release-log/production/`) and the iOS pin
work names,
while the channel's id elsewhere in this repository is `prod`
(`vault/releases/prod.json`); code that builds the path from a channel id
maps `prod` to `production`. Production app builds will
pin this file with cutover serial `C` = 1 once it is on `master`
(VAULT-RELEASES §7.1 "Cutover, per channel", step 2); no app build pins it
yet.

| | |
|---|---|
| sha256 | `6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66` |
| size | 6,787 bytes |
| TUF repository | `https://tuf-repo-cdn.sigstore.dev` |
| TUF target | `trusted_root.json` |
| TUF root version | 16 (expires 2027-04-22T19:27:31Z) |
| fetched | 2026-12-13 |
| client | sigstore-go v1.3.0 `pkg/tuf` (go-tuf v2.4.2) |
| initial trusted root | the production TUF root embedded in sigstore-go v1.3.0 (`tuf.DefaultRoot()`) |

How, as for staging:

```sh
cd scripts/release-log
go run ./fetchroot -instance production -out ../../vault/release-log/production/trusted_root.json
# mirror https://tuf-repo-cdn.sigstore.dev
# tuf_root_version 16 (expires 2027-04-22T19:27:31Z)
# sha256 6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66  ../../vault/release-log/production/trusted_root.json
```

The file is byte for byte the test-only copy at
`test/fixtures/release-log/sigstore-production-trusted_root.json`, and a
test keeps the two equal.

What the release log check uses from it: the `tlogs[]` entry whose
`baseUrl` is exactly `https://rekor.sigstore.dev` (ECDSA P-256, valid from
2021-01-12T11:53:27Z). Its other `tlogs[]` entry (the Rekor v2 shard
`log2025-1.rekor.sigstore.dev`), its certificate authorities, CT logs and
timestamp authorities are not accepted or not read by the apps
(VAULT-RELEASES §7.1 "Which logs").

Production has served no document with a `tlog` yet, so `check:manifest`
has nothing to verify against this root until production release 1.

`check:manifest` refuses any file here that is, or contains, the synthetic
test material of `testdata/release-log/` (VAULT-RELEASES §7.1).
