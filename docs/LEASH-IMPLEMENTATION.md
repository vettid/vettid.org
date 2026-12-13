# LEASH: VettID Implementation Status

**Status:** the agent connector is in beta, with staging vaults only. Not in
production (December 2026).

[LEASH](https://github.com/vettid/LEASH) is a vendor-neutral position paper on
how AI agents use secrets. VettID's vault is one LEASH implementation. This
document maps the paper onto the vault and records what is and is not built.
It was Appendix B of the paper until the paper was made vendor-neutral.

The vault's normative specification is [VAULT-MESSAGING](VAULT-MESSAGING.md)
(version 0.100.8, draft). Its §10.11 maps the paper's terms onto the vault. The
code is in [vettid/vettid-vault](https://github.com/vettid/vettid-vault). Section
numbers in the right-hand column refer to VAULT-MESSAGING unless stated.

| The paper | VettID's vault |
|-----------|----------------|
| Implementation tier (§6) | Tier 1: each member's vault runs as its own process inside an AWS Nitro Enclave. |
| Encrypted channel (§3.4) | The vault and the agent exchange end-to-end-encrypted messages through mailboxes on a relay ([RELAY-PROTOCOL](RELAY-PROTOCOL.md) 0.14.2, `relay.vettid.org`) that stores only ciphertext. Sessions use epochs and rekeys (§6). |
| Enrollment (§3.1) | Agent pairing (§6.7): the owner's app shows an 8-character code that is valid for 10 minutes, with a link as the fallback. The owner compares a six-digit code (§6.3) and approves in the app. |
| Connection Contract (§3.2) | The agent's grants. Each grant is a delegation signed with the owner's credential key, which is held in the owner's Protean Credential, so the owner must be present to issue one (§10.11, §3.5). The approval mode is per grant: `ask` (the default) or `auto`, within per-hour and per-day limits, matching the paper's two modes. |
| Access window | Besides its grants, an agent acts only within a time-limited access session that the owner's app grants: 60 seconds to 24 hours, 1 hour by default (§6.8). |
| Delegations and status statements (§3.5); revocation (§3.4) | Revoking a grant takes effect in the vault at once. For relying parties outside the vault, the vault signs short-lived status statements that the agent staples to its delegation. A statement lives 60 seconds to 1 hour, 15 minutes by default, so a revoked delegation is accepted for at most that long plus 60 seconds of clock skew (§10.11). The reference verifier is `leashwire.VerifyPresented` in vettid-vault. |
| Pattern 1: retrieval (§2.3) | `agent.request{op: "item.get"}`, only for an item the owner has allowed to be shown to that agent (off by default). The owner is asked every time (§10.11, §10.12). |
| Pattern 2: action execution (§2.3) | `agent.request{op: "item.use"}`, currently limited to HMAC-SHA-256 keyed with a stored value. The HTTP action, in which the vault makes a request with an injected secret, is not offered yet because it needs egress from the enclave beyond the relay (§10.11, §15 item 7). |
| Between the two patterns (a VettID binding) | Running one program with a secret (`item.run`) and a local proxy for an API key (`item.proxy`). The connector gets the value and the agent is not given it. The vault side is built. The connector does not offer either yet ("Connector", below). |
| Secret scope | Critical items, VettID's highest sensitivity class, are never reachable by agents (§10.11). |
| Rate limits and suspension (§3.2) | Per-grant hourly and daily limits, a cooldown after each refusal, at most 20 referrals to the owner per agent per hour, and suspension after 30 refusals within an hour (§10.11). |
| Audit logging (§3.4) | A hash-chained audit log with `leash.*` entry kinds (§10.9, §10.11). |
| Platform binding and connector integrity (§3.4) | Outside the vault's scope (§10.11). The connector protects its keys with a TPM on Linux, the Keychain on macOS (signed app only) or DPAPI on Windows. Otherwise it uses a passphrase, which does not bind them to the computer, and says so. **A known difference from the paper:** the connector does not report a hash of its binary to the vault, which the paper recommends (SHOULD), because a self-reported hash proves little without hardware attestation ([AGENT-PLAN](AGENT-PLAN.md) AG3, §7.3 Q1). |

## Alignment with the paper's §3.5

Since VAULT-MESSAGING 0.12.0, VettID's delegation and status statement use the
paper's §3.5 format. That covers the members, `sig` and `status_sig`, the
`leash/v1/delegation` and `leash/v1/status` context strings, the encoding
(RFC 8785, standard base64 with padding) and the revocation latency bound
(§10.11, §15 item 21). The vault's staging releases include it. No production
release offers LEASH yet.

Version 1.2 of the paper (December 2026) added requirements that VettID has not
built:

- **Approval statement.** The paper has the owner sign each request that an
  `ask` grant covers, so that a verifier outside the vault can check the
  approval. VettID's `ask` approvals are decided in the owner's app and enforced
  by the vault. They produce no signed statement for other verifiers.
- **Request-bound proof of possession.** The paper's proof covers the verifier,
  the delegation and the request. VettID's specification still describes a
  challenge or a DPoP proof, and the reference verifier leaves proof of
  possession to its caller.

Neither affects requests that the vault itself decides.

What stays VettID-specific are bindings the paper leaves open:

- **Transport:** delegations, status statements and agent requests travel over
  end-to-end-encrypted relay mailboxes ([RELAY-PROTOCOL](RELAY-PROTOCOL.md)).
- **Signer:** `iss` is the member's credential key, held in the Protean
  Credential. It signs only within the credential's unlock window, so the
  member must be present (§3.5).
- **Status issuer key rotation:** `status_issuer` is the vault's `ik`. When
  that key rotates, VettID statements carry a chain of `identity.rotate`
  statements (`rotations`, at most 32 links). The paper's version 1 does not
  define rotation, so a verifier that implements only the paper rejects
  statements after a rotation until the grant is re-signed. It fails closed.
- **Audit:** the hash-chained audit log uses `leash.*` entry kinds, with
  hourly summaries per agent (§10.9, §10.11).
- **Rate limits and suspension:** these go beyond the paper's `limits`. They
  are refusal cooldowns per scope, at most 20 referrals per agent per hour,
  and suspension after 30 refusals in an hour (§10.11).

## Cryptography

Key exchange and sealing use HPKE (RFC 9180) with the hybrid post-quantum KEM
ML-KEM-768 + X25519 (X-Wing style). Encryption uses ChaCha20-Poly1305 and
XChaCha20-Poly1305, and key derivation uses HKDF-SHA-256. Keys derived from a
PIN or password use Argon2id (VAULT-MESSAGING §4.1). Signatures, including the
signatures on LEASH delegations and status statements, are Ed25519. They are
classical, not post-quantum. A hybrid Ed25519 + ML-DSA-65 suite is reserved for
a later phase ([PQC-MIGRATION](PQC-MIGRATION.md)).

## Connector

The agent connector, [vettid/vettid-agent](https://github.com/vettid/vettid-agent),
has been rebuilt on this design and is in beta. It works with staging vaults.
No production vault can pair a connector until a production release offers the
`leash` feature.

- **Interface.** It is an MCP server over standard input and output, started by
  the MCP client. It opens no network listener, and its only network traffic
  goes to the vault's relay.
- **Tools.** `leash.list_available`, `leash.execute_action`,
  `leash.request_secret`, `leash.check_status` and `leash.connection_info`.
- **Not available yet.** Running a program with a secret and the local proxy.
  Both need the connector to run as a service in an account of its own, which is
  being built, first for Windows.
- **Releases.** No release of the rebuilt connector has been published yet. The
  repository's May 2026 releases are the earlier connector, written for the
  retired vettid.dev service, and do not work with the current vault.
