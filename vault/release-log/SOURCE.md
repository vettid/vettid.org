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
repository publishes it. No production root is here yet.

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

`check:manifest` refuses any file here that is, or contains, the synthetic
test material of `testdata/release-log/` (VAULT-RELEASES §7.1).
