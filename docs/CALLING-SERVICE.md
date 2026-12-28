---
title: CALLING-SERVICE
status: approved by the owner 2026-10-12 (D12–D26 of CALLS-PLAN §13.5; D23 as (c))
version: 0.3.7
date: 2026-12-28
owner: Al Liebl (Mesmer)
component: calling-service (optional, media plane only): a STUN/TURN server and a credential issuer
related:
  - CALLS-PLAN.md (0.1.3) §3, §5, §7, §9 D1–D11, §12, §13 (phase C2; D12–D26, decided 2026-10-12)
  - VAULT-MESSAGING.md (0.100.25) §10.10 calls, §11.10.8 `calls_url`, `calls_stun`
  - PUSH-GATEWAY.md (0.4.4) §5.1 (the attestation check this service reuses), §10 (the deployment it is modelled on)
  - RELAY-PROTOCOL.md (0.7.1) §4.1 signed requests, §7.1 error bodies
  - VAULT-RELEASES.md (0.1.19) §5.2, §8.4 egress
  - VAULT-HOST-PROTOCOL.md (0.1.2) §8 egress, §11.2 what the parent sees
  - PQC-MIGRATION.md
changelog:
  - 0.1.1 (2026-10-03): first draft, written before the push gateway,
    the release channels and the egress controls existed: coturn with a
    sidecar in one container, the shared secret inside the vault,
    ChaCha20-Poly1305 SFrame
  - 0.2.0 (2026-10-12): rewritten so that phase C2 of CALLS-PLAN can be
    built from it. **Approved by the owner 2026-10-12** on vettid.org
    #243 ("d23 should be c, all other d recommendations are approved":
    D12–D22 and D24–D26 as recommended; D23, an app-side pin of a
    connection's identity key, never). Follows the owner's
    decisions of 2026-10-11 and 2026-10-12 (CALLS-PLAN §9 D1, D3, D4,
    D8, D11 and §12). **The shared secret never enters a vault:** a
    small issuer gives short-lived TURN credentials to attested vaults
    only, with the attestation check of PUSH-GATEWAY §5.1 (§5).
    Usernames are `<expiry>:<random>` and name nobody (§5.3). The
    server is coturn on one small instance in the staging account
    (§8). What C2 deploys and what waits (§4.3, §12). Limits, caps and
    what happens at each (§7). What every party sees (§9). Logging:
    counters only (§10). Stacks, names, secrets made by the operator,
    alarms, the runbook outline, cost (§8, §11). Media encryption is
    the media stack's AES-GCM frame format under keys from `k_call`,
    specified in VAULT-MESSAGING §10.10 and only summarised here (§6);
    the SFrame text is gone. "Relay additions" is gone: the relay
    carries no call-specific type (CALLS-PLAN §6.2)
  - 0.2.1 (2026-10-17): for the owner's approval. (1) **The total
    bandwidth cap is sized for C4's video** (§7.2, §7.3): `bps-capacity`
    120 Mbit/s on staging, was 4 Mbit/s (D16). coturn reserves
    `max-bps` for every allocation, used or not, and a phone keeps every
    relay allocation it made for the life of a call, so 4 Mbit/s fitted
    15 voice allocations and a single one at C4's 3 Mbit/s; 120 Mbit/s
    is 40 at 3 Mbit/s. (2) **How refusals are counted** (§10): coturn
    has no counter for refused allocations, so `turn-agent` reads
    coturn's verbose log through a pipe, counts the refusal lines in
    memory and drops every line (owner approval of 2026-10-17). As built
    in vettid-calls
  - 0.2.2 (2026-10-23): editorial, awaiting the owner's approval. §6
    point 2: the media stack can do suite 2 (AES-256-GCM) since
    150.7871.04, confirmed on two phones; it is offered only once
    form 1 is retired (VAULT-MESSAGING 0.55.8, §10.10 "Mixed releases")
  - 0.2.3 (2026-10-29): editorial, from the review of vettid.org #454.
    §8.2 records the decision that the issuer's function URL is not
    IAM-authenticated, and that the front is TLS 1.3 only
  - 0.2.4 (2026-11-17): erratum (owner decision 2026-11-17, GC #12832).
    §5.5: the parent's allowlist lists staging's calls host only, as
    built (vettid-vault#260); production's is added in the release that
    first gives production a `calls_url` (CALLS-PLAN D25, erratum
    0.1.12; VAULT-RELEASES §8.4 Control 1)
  - 0.3.0 (2026-11-27): for the owner's approval. **TURN over TLS on
    TCP 443 (C5, D18)**, by the design the owner chose on 2026-11-27
    (GC #19421, "a"): a Let's Encrypt certificate for the server's name,
    issued and renewed by a scheduled function off the server, with
    DNS-01 on Route 53; its key in a secret of its own under a key of
    its own; `turn-agent` keeps the last good certificate, puts it on
    the tmpfs, has coturn reload it without dropping calls, and checks
    what coturn actually serves with a handshake of its own every
    minute (§8.5). The server's name gets its own CAA record, Let's
    Encrypt only, bound to this service's ACME account and to DNS-01
    (§8.5). One switch turns TLS on (§8.5). TCP 443 inbound (§8.2); the
    TLS rules and the caps for a third TURN URL, `user-quota` 12 (§7.2,
    §7.3); the issuer lists a `turns:` URL only while the server reports
    a verified certificate, how long a stale answer lasts in a vault's
    pool (§5.2, §8.5); the compromise rows, with the
    window a stolen key stays usable (§7.6); metrics and alarms (§10);
    runbook items (§11); what C5 still has to find out (§13)
  - 0.3.1 (2026-11-29): erratum, for the owner's approval. §8.5, §10
    and §11 are brought in line with what was built and reviewed in
    vettid-calls #9 and #10 and vettid.org #681 and #682:
    - the renewer's invoke policy is an `AWS::Lambda::ResourcePolicy`,
      not a custom resource. It also denies `InvokeAsync` and
      `InvokeFunctionUrl`, and is proven live on a scratch function
      before the first deployment (runbook 10 step 2);
    - asynchronous invocations older than 5 minutes are dropped, and
      the input is strict;
    - `rollover` stores its new key as pending first; while one is
      pending, `register` changes nothing and every other action fails;
    - a certificate secret that cannot be read fails the run at
      `cert_read` before anything is issued or revoked, and
      `tls_life_left` is not put then;
    - a held certificate is listed only if it verifies for the server's
      name alone (a check of name and chain, not of the account);
    - `CALLS_ACME_PROFILE`;
    - the operator's `Decrypt` for Secrets Manager's key-access check
      at creation only;
    - `tls-certificate` as built, and expected to fire from runbook 10
      step 4 until about a day after step 3;
    - `{}` is put with the CLI or the API, not the console
  - 0.3.2 (2026-11-30): erratum, for the owner's approval. §10's
    `relay-capacity` alarm counts against what the relay admits,
    `min(total-quota, bps-capacity / max-bps)`, not `total-quota`
    alone: coturn reserves `max-bps` for every allocation, so the total
    of 100 cannot be reached at 3 Mbit/s: 32 of 40 at today's
    settings, §7.2 (the lead's ruling, Ground Control #20992). §7.2's
    `max-bps` row says 3 Mbit/s is set (vettid.org #675)
  - 0.3.3 (2026-11-30): erratum, owner decision #21226 a (Ground Control
    #21223). §8.5, §10 and §11 item 10: the renewer's schedule no longer
    invokes the function. A function with the invoke `Deny` (principal
    `*`) has every asynchronous invocation dropped by Lambda's own
    delivery, and an EventBridge rule and EventBridge Scheduler both
    invoke asynchronously. The daily rule now starts a Step Functions
    STANDARD state machine whose one Task state, `lambda:invoke`
    (request-response), calls the function synchronously under its own
    role. The `Deny` exempts the operator's role and that role, and no
    longer names `aws:SourceArn`; the rule's `Allow` is gone. The live
    check on 2026-11-30 (a scratch function in staging) showed that the
    `Deny` drops asynchronous invocations, including the owner's; a role
    with lambda:* was refused on every route; the owner's role and the
    state machine passed. The state machine's payload is fixed
    (`renew`) and its execution input is ignored; the two roles' trust
    is pinned by `aws:SourceAccount` and `aws:SourceArn`. §10 gains
    `renewer-run-failed` (the state machine's `ExecutionsFailed` and
    `ExecutionsTimedOut`) and `renewer-schedule-failed` (the rule's
    `FailedInvocations`). Operator invocations are synchronous with no
    CLI retry (vettid.org#687)
  - 0.3.4 (2026-12-01): erratum, owner-approved card GC #21489. §8 and
    §11 item 10: the issuer's and the renewer's archives are pinned in
    `cdk.json` (`stagingCallsIssuer`, `stagingCallsRenewer`), and
    `npm run calls:fetch` downloads them, checks each SHA-256 against its
    pin and keeps them where the synth reads them, so no staging command
    needs a calls value of its own. Nothing deployed changes
  - 0.3.5 (2026-12-22): erratum with VAULT-MESSAGING 0.100.24 (card GC
    #32413; the owner's choice a+c, GC #32438; from the C2 exit test).
    §5.4: a vault's own limit is 15 requests an hour and 120 a day (was
    4 and 24, which left about 12 calls an hour with the relay); after an
    unlock, until an accepted answer has listed STUN URLs, a vault gives
    its devices the release constant `calls_stun`. The issuer does not
    change
  - 0.3.6 (2026-12-22): erratum with VAULT-MESSAGING 0.100.25 (card GC
    #32413). §5.4 decides TURN (URLs and a usable credential) and STUN
    (learned URLs, else `calls_stun`) separately, and says that relayed
    calls fail once a vault has no TURN entry to give; §11 item 8 says
    "until an accepted answer has listed STUN URLs"; §7.5's per-address
    rule counts the vaults behind one address, a zone's after
    VAULT-RELEASES §8.4's per-zone egress proxy (GC #28490).
  - 0.3.7 (2026-12-28): erratum, with the stack's switch for TLS
    (vettid.org #873). §10's `turns-not-listed` is raised by two
    breaching hours out of the last six, not by one: a request soon
    after a start reads the initial or an old status before `tls` turns
    1, and with nobody asking again that hour a single hour breaches
    while all is well. A real fault breaches every hour with a request,
    and pages at the second, if two such hours fall within six; with
    requests further apart it never pages, and `turn-tls-status` covers
    a failed put without any request. Two requests just after a start,
    on both sides of a full hour, can still page once. §8.2 records that the pinned image's
    `turnserver` already carries `cap_net_bind_service`; the boot's port
    setting is kept, so binding 443 does not depend on how the image is
    built
classification: public (no secrets; safe for github.com/vettid)
review-cycle: 6 months or upon WebRTC PQC / AWS milestone, whichever first
---

# VettID Calling Service

Conformance keywords MUST, SHOULD, MAY are per RFC 2119.

## 1. Purpose

An **optional, self-hostable service for the media plane** of 1:1 voice
and video calls between VettID connections. It does two things:

1. **STUN:** it tells a phone its own public address, so that two phones
   behind routers can find a direct path.
2. **TURN:** it forwards a call's packets when no direct path exists.
   What it forwards is encrypted twice (§6) and it holds no key.

Media goes directly between the two devices whenever it can, and through
TURN only as the fallback (owner decision D1, CALLS-PLAN §3 and §3.1:
members who are connected seeing each other's IP address is accepted;
an "Always relay" switch is deferred). STUN and TURN are both needed and
are one server.

Scope is **1:1 only**. Group calls need a media router, which is a
different service and never this one.

This version describes what **phase C2** builds on staging. §12 lists
what is not in C2.

**Decided.** Where a number or a choice here carries a decision's
number (D12–D26), the owner decided it on 2026-10-12 (CALLS-PLAN
§13.5). Earlier decisions are cited the same way (D1, D3, D4, D8, D11;
CALLS-PLAN §9 and §12). Nothing here is built yet; what is still to be
verified is in §13.

## 2. Position in the architecture

| Plane | Carried by | Sees |
|---|---|---|
| Signalling | The relay, inside the end-to-end sessions (device → its vault → the peer's vault → the peer's devices; VAULT-MESSAGING §10.10) | The relay: ciphertext. The two vaults: the signalling |
| Media | Device to device, or through this service's TURN server | Frames encrypted under the call's keys inside DTLS-SRTP |
| Keys | Agreed between the two devices; the vaults pass the public halves and vouch for them | `k_call` never reaches a vault, the relay or this service |
| TURN credentials | Issued by this service to attested vaults; given by each vault to its own devices in a signed ICE configuration | The issuer: a vault host's address and the release. The TURN server: a random username |

It is a separate service because it differs from everything else VettID
runs: UDP instead of HTTPS, bandwidth instead of requests, a public
relay that will be probed, and no trust placed in it.

## 3. What this service will never do

1. Terminate, decrypt or inspect media. No key is ever available to it.
2. See or carry signalling: offers, answers and candidates travel over
   the relay.
3. Hold a member's identity, a vault's identity, credentials of members
   or any database of users.
4. Record, transcode or analyse calls. "Call quality analytics" is
   included: it would need media access or per-call records.
5. Keep per-call records: no call-detail records, no log line per
   allocation, per credential or per request (§10).
6. Route media between more than two parties.
7. Hold a VettID signing key of any kind, or any credential of Google's
   or Apple's (owner: Google must never hold a VettID key; this service
   has nothing to do with app distribution or push).

A feature that conflicts with this list is a new service.

## 4. Parts

### 4.1 The TURN/STUN server

**coturn**, a mature C implementation of STUN and TURN (RFC 8489,
RFC 8656), at a pinned version, in a container image built reproducibly
in this service's repository. It is the one place in VettID's own
services that is not Go: writing a UDP media relay would break the rule
of using well-tested components. Its configuration is §7.2.

### 4.2 The credential issuer

A small Go program (§5): one HTTPS endpoint that verifies a Nitro
attestation and answers with TURN credentials. It keeps no state and
writes nothing. It shares the attestation and manifest code of
`vettid/vettid-push` (PUSH-GATEWAY §5.1) rather than a second
implementation of it.

### 4.3 What C2 deploys, and what waits

| | C2 | Waits for |
|---|---|---|
| STUN, UDP 3478 | yes | |
| TURN over UDP 3478 | yes | |
| TURN over TCP 3478 | yes (it costs nothing extra and helps networks that block UDP) | |
| TURN over TLS on TCP 443 (`turns:`) | **no** (D18); added in C5 (0.3.0, §8.5) | C5, the hostile-network phase: it needs a certificate on the instance and its renewal, and C2's exit test does not need it |
| Relayed addresses over IPv4 and IPv6 | yes; IPv6 is tested as far as the test networks allow (§7.4) | |
| The issuer | yes | |
| A second server, a second region, a managed overflow provider | no | load that staging does not have |
| A production deployment | no | promotion (CALLS-PLAN §7); its home is decided then (D3) |

### 4.4 Repository

`vettid/vettid-calls`, public, AGPL-3.0 like the vault and the push
gateway (CALLS-PLAN §5.2). It holds: the issuer (`cmd/vettid-calls`);
the coturn image (a pinned coturn, the configuration template of §7.2,
and `turn-agent`, a small Go program beside coturn that reads the
secret, renders the configuration and turns coturn's counters into
metrics, §10); `callsctl` for the operator (§8.3); (0.3.0) the
certificate renewer (`cmd/calls-renewer`, §8.5); a README for
self-hosters. Reproducibility is checked in CI as in vettid-push
(`make image-repro`, and the same for the issuer's and the renewer's
archives).

## 5. Credentials

No static credential exists anywhere, and **the shared secret never
enters a vault** (owner decision D4, CALLS-PLAN §5.1). 0.1.1 had the
vault compute credentials from the secret; that would have put one
fleet-wide secret into every enclave.

### 5.1 Who may get one

**An attested vault, and nobody else.** A vault proves that it is a
VettID vault release listed in its channel's signed manifest, exactly as
it does when it registers with the push gateway. An app, a desktop, a
member and an agent never talk to the issuer: a device gets servers and
credentials only from its own vault, inside the signed ICE configuration
(VAULT-MESSAGING §10.10).

### 5.2 The request

```
POST /v1/credentials
X-VettID-Key:         <base64 Ed25519 public key, made for this one request>
X-VettID-Timestamp:   <RFC 3339, fractional seconds allowed>
X-VettID-Sig:         <signature per RELAY-PROTOCOL §4.1>
X-VettID-Attestation: <base64 Nitro attestation document>
{ "count": 1..4 }

→ 200 { "stun": ["stun:<host>:3478"],
        "turn": ["turn:<host>:3478?transport=udp", "turn:<host>:3478?transport=tcp",
                 "turns:<host>:443?transport=tcp"],
        "credentials": [ { "username": "<expiry>:<random>",
                           "credential": "<base64>",
                           "exp": <Unix seconds> } ] }
```

(0.3.0) The `turns:` URL is listed only while TLS is switched on and
the server reports a verified certificate (§8.5); otherwise the answer
is as in 0.2.

`GET /v1/health` is unauthenticated and returns `200 {}`. A request body
is at most 1 KiB. Error bodies follow RELAY-PROTOCOL §7.1.

The issuer, in order:

1. checks the signature and that the timestamp is within 90 s
   (RELAY-PROTOCOL §4.1; `401 signature_invalid`, `timestamp_stale`);
2. **verifies the attestation** with the rules of PUSH-GATEWAY §5.1
   step 2, unchanged: a COSE_Sign1 Nitro attestation document whose
   certificate chain ends at the pinned AWS Nitro Enclaves root;
   `timestamp` within 300 s; `public_key` = the 32 bytes of
   `X-VettID-Key`; `user_data` = the request's 32-byte digest;
   `pcrs[0]` equal to the `pcr0` of a release in the channel's trusted
   manifest whose status is `active` or `deprecated`. The issuer fetches
   and verifies the manifest itself under the channel's pinned manifest
   keys, refuses a lower `serial`, refreshes every 10 minutes, and
   trusts a manifest it could not refresh for at most 7 days
   (`403 attestation_invalid` in every failing case, identically);
3. checks the body (`400 bad_request`);
4. makes `count` credentials (§5.3) under the current secret and
   answers. Nothing is written anywhere.

Where this differs from the push gateway, and why:

- **An attestation on every request, and a fresh key each time.** The
  push gateway attests once and then recognises a wake key. Here there
  is nothing to recognise: two requests of one vault share no key, so
  the issuer cannot tell that they came from the same vault. A request
  is rare (§5.4), so the cost of an attestation per request is small.
- **No replay cache.** The issuer keeps no state. A replayed request
  would yield another credential, to someone who already holds a valid
  request; only the vault does, because TLS ends inside the enclave.
- **The manifest's age** is measured on the wall clock, since an issuer
  that runs as a function is frozen between requests (the gateway uses
  a monotonic clock).

The key of `X-VettID-Key` MUST be made for the one request and discarded
after it. It MUST NOT be the vault's relay key, an identity key, a wake
key, the credential key or any end-to-end key (as PUSH-GATEWAY §3 says
of the wake key).

### 5.3 The credential, and what a username says (V8)

The TURN REST form that coturn's `use-auth-secret` checks:

```
username   = <expiry> ":" <random>
             expiry: Unix seconds, decimal; the moment the credential stops being accepted
             random: 16 bytes from the issuer's random source, base64url without padding (22 characters)
credential = standard base64 of HMAC-SHA-1(shared secret, username)
```

- **A username identifies nobody.** It holds a time and random bytes
  that the issuer makes and does not keep. It carries no `call_id` (as
  0.1.1 had it), no vault, no member, no device and no connection, so a
  TURN session cannot be tied to a call record or to a person through
  it. The vault does not choose any part of it.
- **One credential serves one call on one side** (VAULT-MESSAGING
  §10.10: a vault retires a credential once a call that carried it was
  placed or answered). The two sides of a call use credentials from
  their own vaults, which have nothing in common. So the TURN server
  cannot link two calls of one member by username. It can still link
  them by the phone's address, as any server can.
- **Lifetime: 6 hours** (D14; the vault code's `ICETTL` today, and the
  limit of CALLS-PLAN §5.3). A vault does not give a device a
  credential in its last 2 hours. Whether coturn ends an allocation
  when its credential expires during a long call is **not established**
  (CALLS-PLAN §11); C2 tests it (§13).
- **HMAC-SHA-1** is what coturn computes here, and TURN's own message
  integrity is HMAC-SHA-1 keyed with an MD5 digest (RFC 8489 long-term
  credentials). Neither is a choice of ours, and neither protects a
  call: they gate who may use the relay. The owner's rule "known-good
  algorithms only" (CALLS-PLAN §12.3) is about what protects members'
  data, which here is the frame encryption of §6. Said plainly so that
  nobody reads SHA-1 and MD5 as protecting media.

### 5.4 How a vault uses the issuer

Normative in VAULT-MESSAGING §10.10 ("Vault-signed ICE configuration");
in short:

- The channel's release constant `calls_url` names the issuer
  (`https://calls.staging.vettid.org` on staging; absent in production,
  where calls stay off). Without it the vault gives its devices an empty
  server list, as every vault does today.
- A vault keeps a **pool of up to 4 credentials in memory**, fetched
  once after unlock and refilled when calls have used them or they have
  aged (D13). A call never waits for the issuer except when the pool is
  empty, and then at most 2 s. The pool is never written to the vault's
  state.
- The vault's own limit is (0.3.5) 15 requests an hour and 120 a day
  (4 and 24 before): about 45 calls placed or answered an hour, and
  about 360 a day, at about 3 credentials a request. It is part of the
  measured release, which is what the attestation proves.
- (0.3.5, 0.3.6) When the issuer cannot be reached, TURN and STUN are
  decided separately:
  - **TURN:** a TURN entry needs TURN URLs and a usable credential. A
    vault keeps the credentials it still holds and gives TURN entries
    until they are used or no longer usable (2 h before their `exp`);
    then, and in a new opening that has had no accepted answer, none.
  - **STUN:** the URLs of the last accepted answer that listed any, kept
    for the opening; in a new opening before such an answer, the
    release constant `calls_stun` (`stun:turn.staging.vettid.org:3478`
    on staging), or none without it. An accepted answer with an empty
    `stun` list still gives TURN, and leaves STUN as it was.

  Direct calls still connect in each case; (0.3.6) calls that need the
  relay fail once a vault has no TURN entry to give. `calls_stun` adds no egress or DNS entry: devices reach it,
  not the vault.

### 5.5 How a vault reaches the issuer

Through the parent's forwarder, as it reaches the relay and the push
gateway (VAULT-HOST-PROTOCOL §8; VAULT-RELEASES §8.4):

- the enclave's release allowlist gains the host of `calls_url`, with
  Amazon's roots, TLS 1.3 and HTTP/2;
- the parent's `DefaultAllow` (through `parent.CallsHosts`) gains
  `calls.staging.vettid.org` only. `calls.vettid.org` serves nothing
  yet; it is added in the release that first gives production a
  `calls_url` (D25, erratum 0.1.12). One parent binary serves every
  channel, so production's parent also carries staging's name, which
  production's DNS Firewall and enclave allowlist block;
- each stage's DNS Firewall admits only its own channel's name
  (`lib/vault/egress.ts`). Production's does not admit one until
  production has a calling service; its entry is deployed before that
  release's hosts start (VAULT-RELEASES §5.2, §8.4 Control 1).

So the issuer MUST present a certificate that chains to an Amazon root,
MUST accept TLS 1.3 and HTTP/2, and MUST answer on port 443. This
decides how it is deployed (§8.2).

## 6. Media encryption (summary; normative in VAULT-MESSAGING §10.10)

The service forwards media it cannot read:

1. The two devices agree `k_call` with MLKEM768X25519 through their
   vaults; each share is signed by its device and vouched for by that
   device's vault. No vault holds `k_call`.
2. From `k_call` each device derives two direction keys, bound to the
   negotiated **media suite**, to the caller's whole list of suites and
   to the `call_id`. Suite 1 is AES-128-GCM in the media stack's frame
   format; suite 2 (AES-256-GCM) is registered; the media stack can do it
   (150.7871.04, confirmed on two phones 2026-10-23) and it is offered
   only once form 1 is retired (VAULT-MESSAGING §10.10 "Mixed
   releases") (owner decisions of 2026-10-12,
   CALLS-PLAN §12.3: 128 bits accepted for now, cipher agility as a
   goal). **With suite 1 the frame cipher is the weakest part of a
   call**, below the key agreement.
3. Every audio and video frame is encrypted under those keys before it
   is packetised. DTLS-SRTP below it is kept and **not relied upon**:
   the SDP is not signed, so DTLS alone would not bind a call to the
   connection.
4. So this service, and anyone on the path, sees SRTP packets whose
   payload is already ciphertext under keys they do not have. Choosing
   a TURN provider is a transport decision, not a trust decision.

0.1.1's item 3 (SFrame with ChaCha20-Poly1305 and a ratchet) is replaced
by the above (owner decision D11).

## 7. Limits and abuse

### 7.1 Who can use the relay

Whoever holds a credential that has not expired: a device of a member
whose attested vault is unlocked, and anyone that device passes the
credential to. A credential gives its holder a relay address and the
right to exchange UDP with peers it names, within the caps below. It
gives no access to anything of VettID's.

### 7.2 The server's configuration

coturn is configured as follows. The option names are coturn's as known
when this was written; they are to be confirmed against the pinned
version when the image is built (§13).

| Rule | Setting | Why |
|---|---|---|
| Credentials | `use-auth-secret`; realm = the server's name; no static users | §5 |
| No TCP relaying | `no-tcp-relay` | Calls are UDP; a TCP relay is a general proxy |
| Where a relay may send | `denied-peer-ip` for loopback, link-local, private (RFC 1918), shared (100.64.0.0/10), multicast, reserved and documentation ranges, the instance metadata address, IPv6 loopback, unique-local, link-local and IPv4-mapped ranges, and the service's own network range; `no-multicast-peers` | A TURN server is otherwise a door into its own network. **The server's own public addresses stay allowed**: a call in which both sides are relayed is one allocation sending to another on the same server (CALLS-PLAN §10 risk 6) |
| Bandwidth per allocation | `max-bps`: 256 kbit/s in each direction while calls are voice only; **3 Mbit/s** when video arrives in C4 (D15; (0.3.2) set to 3 Mbit/s by vettid.org #675) | A voice call with frame encryption uses about 60–90 kbit/s each way. A low cap makes the relay useless for anything else |
| Allocations per credential | `user-quota`: **12** (0.3.0; 10 until then) | One device may allocate once per TURN URL, network and address family: with `turns:` that is 3 × 2 × 2 = 12 for a dual-stack phone on two networks. 12 covers that and stops one credential serving a crowd |
| Allocations in total | `total-quota`: **100** on staging (D16) | |
| Bandwidth in total | `bps-capacity`: **120 Mbit/s** on staging (0.2.1; 4 Mbit/s until then, D16) | coturn reserves `max-bps` out of it for **every allocation, used or not**, and a phone keeps every relay allocation it made for the life of a call: one per TURN URL per network and address family. (0.3.0, three URLs with `turns:`) The counts used here are for one address family: up to 6 per phone and 12 per call, relayed or direct (8 per call before). 120 Mbit/s is **40 allocations at C4's 3 Mbit/s**: **three video calls at that count** (five before `turns:`), six when each phone is on one network. A call between two dual-stack phones each on two networks holds 24, so fewer than 2 video calls at that strictest count. That is fewer than staging's testers (at most 10) could hold at once; it is kept because the instance's baseline bandwidth is the limit, and a call over it does not connect through the relay (§7.3). While calls are voice only it admits 469, so `total-quota` binds first. It stays under a `t4g.small`'s baseline network bandwidth (128 Mbit/s). Cost is bounded by the daily stop (§7.3) |
| Allocation lifetime | coturn's default (10 minutes, refreshed by the client) | A dead client's allocation goes within 10 minutes |
| STUN | no RFC 5780 behaviour discovery, no pre-RFC 5389 compatibility, no software attribute | Smaller answers, nothing to fingerprint |
| Management | no CLI listener, no web admin | |
| Transport security | no TLS or DTLS listener in C2 (§4.3). (0.3.0, C5) **TURN over TLS on TCP 443**: `tls-listening-port=443` with the certificate and key of §8.5, only while TLS is switched on and `turn-agent` holds a valid certificate. TLS 1.2 and 1.3 only: in coturn 4.18.0 TLS 1.0 and 1.1 are opt-in (`tlsv1`, `tlsv1_1`) and are not set. `cipher-list` names both the TLS 1.2 suites (ECDHE with AES-GCM or ChaCha20-Poly1305) and the TLS 1.3 ones. `ec-curve-name` is not set, so OpenSSL's default groups, X25519MLKEM768 among them, stay offered. coturn detects TLS on every TCP listener: TCP 3478 also accepts TLS, and 443 also accepts plain TURN. Still no DTLS listener. The security group opens 443 and nothing else for TLS (§8.2) | TLS on 443 is what a network that allows only HTTPS lets through. The media inside is already encrypted (§6): TLS here is for getting through, not for secrecy, so the older versions are left out only because nothing needs them |

### 7.3 What happens at each cap

| Cap | What the server does | What the member sees |
|---|---|---|
| Bandwidth per allocation | Drops the packets above the rate | Voice is far below it. Video above it degrades as on a poor network |
| Allocations per credential | Refuses the allocation (TURN error 486) | Nothing, unless that device needed more than 12 (0.3.0; 10 before) |
| Allocations in total, bandwidth in total | Refuses new allocations; calls already relayed continue | A new call that needs the relay does not connect: the app says the call could not be connected. Direct calls are not affected. An alarm fires (§10) |
| Traffic per day (D16) | An alarm at **5 GB** out in a day. At **30 GB** in a day the instance group is set to zero: **the relay is off** until the operator turns it on again | As the row above, for every call that needs the relay, until the operator acts |
| The vault's own request limit (§5.4) | The vault gives STUN only | As above for calls that need the relay |

In C2 the app does not say why a relayed call failed beyond "could not
connect"; its call diagnostics record the TURN error. A specific text is
C6's (D15).

The daily stop exists because the bandwidth caps alone do not bound
cost: (0.2.1) 120 Mbit/s for a whole day would be about 1.3 TB, and a
server relaying at that rate would reach 30 GB in about 35 minutes
(4 Mbit/s, the cap until 0.2.1, was about 43 GB a day). At 30 GB a day's traffic
beyond the account's free allowance costs under $3.

### 7.4 IPv6

The instance has an IPv4 address and an IPv6 address, both fixed, both
in DNS. coturn listens on both and gives relayed addresses of either
family (RFC 8656). Many mobile networks give phones IPv6 only and reach
IPv4 through the carrier's translation; a phone there reaches the server
over IPv6 directly. What C2 verifies is limited to the networks the test
phones are on, and is written into CALLS-PLAN with the exit test.
Candidate priorities are left to the media stack.

### 7.5 The issuer's limits

- **Unattested callers get nothing.** The signature is checked before
  the attestation, so a flood without a valid signature costs one
  Ed25519 check per request.
- **In total:** the issuer runs at most 4 requests at once on staging;
  more are answered `429`. An attacker can therefore keep vaults from
  getting credentials while the flood lasts. What that costs members is
  the relay, not calls: vaults keep their pools and their STUN URL, and
  (0.3.6) new calls that need the relay fail once a vault's stock is
  spent; calls already relayed keep their relay.
- **Per source address:** not in C2 (it needs a stateful rule in front
  of the issuer, about $6 a month). Required before production. (0.3.5)
  Every vault on a host reaches the issuer through that host's parent,
  so one address carries all of them: size the rule at the number of
  vaults behind that address × 15 requests an hour (each vault's own
  limit; (0.3.6) a host's vaults today, a zone's once VAULT-RELEASES
  §8.4's per-zone egress proxy carries them),
  with room for unlocks. Ordinary `429`s from it raise no alarm.
- **Per vault:** the issuer cannot count per vault, and that is
  intended (§5.2). The vault's own limit (§5.4) is in the measured code
  the attestation proves. What a credential can do is bounded at the
  TURN server (§7.2).

### 7.6 What a compromise yields

| Compromised | The attacker gets | Recovery |
|---|---|---|
| The TURN server (its memory, its secret) | Free relaying within the caps; the addresses and traffic volumes of calls relayed while it lasts; the ability to drop or delay relayed media. **No content**, and no way to change it unnoticed | Rotate the secret (§8.3), rebuild the instance from the image |
| The issuer | The same secret, so the same | The same |
| (0.3.0) The TLS certificate's key (from the server, or from its secret) | The ability to answer as `turn.<stage>.vettid.org` on TLS to anyone who can redirect a phone's traffic to the attacker. That gives what a TURN server sees (above) and no more: the TURN credential is checked by the real server, and the media is encrypted under the call's keys (§6). **It stays usable until the certificate's own end** (up to its lifetime, §8.5): the apps' WebRTC checks no revocation, and Let's Encrypt has ended OCSP | The renewer's `rekey` (runbook 11): a new key and certificate at once, through `SIGUSR2` without a restart, and the old one revoked for whatever does check. It shortens nothing for the apps: the window is the old certificate's remaining life |
| (0.3.0) The renewer, or its role | Certificates for the server's name only (its Route 53 rights are the one TXT record, §8.5), and the key above | As above, and the ACME account key rolled over (runbook 12); the account URL, and so the CAA record, stay |
| A vault's enclave (not this service's concern, stated for completeness) | Credentials within that vault's limit | A vault release |

## 8. Deployment on staging

### 8.1 Account and names

**The staging account** (vettid-vault-staging, 347272280361), one
region (us-east-1), in a network of its own (owner decision D3: a public
UDP relay is the piece most likely to be probed, so it stays away from
the relay and from production's data in the management account).

| Name | What |
|---|---|
| `turn.staging.vettid.org` | The TURN/STUN server: A and AAAA records to the instance's fixed addresses, in the staging zone |
| `calls.staging.vettid.org` | The issuer, behind an Amazon certificate |

Production's names would be `turn.vettid.org` and `calls.vettid.org`;
nothing serves them.

### 8.2 Stacks

Two stacks, after what the push gateway's first deployment taught
(PUSH-GATEWAY §10.1 "As built": a stateful stack first, so that a failed
service deployment leaves the log that says why). Both are built only in
the staging app (`-c stage=staging`) and only when context `callsStages`
names the stage, as `pushStages` does for the gateway. CALLS-PLAN §5.2
named one stack, `VettidOrgStageCallsStack`; these two replace it.

| Stack | Kind | Owns |
|---|---|---|
| `VettidOrgCallsDataStack` | **stateful**, retained, termination protection | The key `alias/vettid-org-calls`; (0.3.0) the key `alias/vettid-org-calls-tls` (§8.5); the Elastic IP and the fixed IPv6 address of the server (they are in DNS and in no vault release, but phones cache them); the log groups; the alarm topic `vettid-org-calls-alerts` |
| `VettidOrgCallsStack` | stateless | A small VPC with one public subnet (IPv4 and IPv6), no NAT, **no flow logs** (§10); the security group; an Auto Scaling group of one `t4g.small` (arm64, Amazon Linux 2023, IMDSv2, no key pair, no inbound but the ports below, Systems Manager sessions only) that takes the fixed addresses at boot and runs the coturn image, pinned by digest; the issuer and what fronts it; the DNS records; (0.3.0) the renewer, its schedule and the server name's CAA record (§8.5); the alarms |

**What is stateful:** only the addresses, the key, the secret and the
log groups. The instance holds nothing: replacing it loses the calls
being relayed at that moment and nothing else.

**Inbound to the instance:** UDP 3478, TCP 3478 and UDP 49152–65535,
IPv4 and IPv6, from anywhere. Nothing else; TCP 443 is not open in C2.
(0.3.0, C5) **TCP 443 too**, IPv4 and IPv6, from anywhere (§7.2). coturn
runs as `nobody` and binds it because the instance's boot sets
`net.ipv4.ip_unprivileged_port_start=443` before `docker run` (the
container has the host's network). Its scope: any process in the host's
network namespace may then bind ports 443–1023, IPv4 and IPv6; on this
instance that is coturn, `turn-agent`, Docker and the Systems Manager
agent, and the security group lets nothing in on those ports but 443.
The alternative, `cap_net_bind_service` on coturn's binary in the
image, is narrower but changes the image's privileges; it is not taken.
(0.3.7) The pinned image's `turnserver` carries `cap_net_bind_service`
already, and binds 443 as `nobody` without the setting; the setting is
kept all the same, so that binding 443 does not depend on how the image
is built.
**Outbound:** UDP to anywhere (that is the relay), TCP 443 (the image
registry, Secrets Manager, CloudWatch, Systems Manager).

**The issuer** is the Go program of §4.2 as a function (arm64, at most
4 at once), behind a CloudFront distribution with the name
`calls.staging.vettid.org` and an ACM certificate (D17). Reasons:

- the enclave's egress requires TLS 1.3, HTTP/2 and an Amazon root
  (§5.5). CloudFront gives all three for certain. CALLS-PLAN §5.2
  proposed an API Gateway custom domain; whether that meets the
  enclave's TLS 1.3 and HTTP/2 requirement was not established, so it
  is not relied on. **The first implementation step is a handshake from
  a development enclave against the deployed name** (§13);
- **The function URL is open (auth type NONE); decided 2026-10-29.**
  CloudFront's origin access control signs requests with SigV4 and, for a
  POST, needs the caller's `x-amz-content-sha256` (it cannot sign an
  unsigned payload); a vault cannot supply that. The issuer authenticates
  every request itself (the request signature, then the attestation), so
  a request that reaches the function URL directly gets exactly what one
  through the front gets. A secret header from CloudFront would not stop a
  flood, which is the only thing an open URL adds. Reserved concurrency
  (4) caps parallel runs, not volume, so the cost of a flood is bounded by
  an alarm on invocations, not by the limit (§10), and the stub is removed
  right after the handshake test;
- the front's security policy is TLS 1.3 only (`TLSv1.3_2025`), as the
  enclave's egress, so a handshake test cannot pass on a version the
  enclave would refuse;
- it costs nothing while idle and needs no load balancer (about $16 a
  month, as much as the server);
- it is **a stated exception** to the repository's convention that
  functions are Node through `ApiFunction` (RUNBOOK "CDK conventions"):
  the attestation verifier exists in Go and is security-critical, and a
  second implementation in TypeScript would be the larger risk. The
  function's archive is built reproducibly in `vettid-calls` and pinned
  by SHA-256 in `cdk.json`, as images are pinned by digest.

**Context** (`cdk.json`): `callsStages`; `stagingCallsTurnImage` (the
coturn image by digest); `stagingCallsIssuer` (the issuer's archive: a
release URL and its SHA-256); (0.3.0) `stagingCallsRenewer` (the
renewer's archive, the same way), `stagingCallsAcmeAccount` (the ACME
account's URL) and `stagingCallsTurnTls` (the switch), §8.5. (0.3.4) The
issuer's and the renewer's pins are committed, and `npm run calls:fetch`
downloads both archives, checks each one's SHA-256 against its pin and
keeps them, not committed, where the synth reads them; the synth checks
the SHA-256 again. A value not yet committed must be on every staging
deploy command (RUNBOOK "Push gateway" says why).

**Vault side** (VAULT-RELEASES §5.2, §8.4): the release constant
`calls_url`; the parent's allowlist; `callsHost` beside `pushHost` in
`lib/config.ts` and `lib/vault/egress.ts`. A host stack deploy and a
vault release.

### 8.3 The secret

One secret, `vettid-org/staging/calls/turn-secret`, in Secrets Manager
under `alias/vettid-org-calls`:

```
{ "current": "<id>", "secrets": { "<id>": "<base64 of 32 random bytes>", … } }
```

- **No stack creates it; the operator does** (the lesson of
  vettid.org #216, PUSH-GATEWAY §10.2): the owner's administrator role
  creates it with its value and is the only principal with
  `kms:GenerateDataKey` under the key. The issuer's role and the
  instance's role may `kms:Decrypt` through Secrets Manager for this
  secret only. A secret is never deleted and created again.
- `callsctl secret new | rotate | drop <id> | list` prepares the value;
  its output goes straight into Secrets Manager.
- The issuer signs with `current`. The server accepts every secret
  listed. **Rotation, monthly:** `rotate` adds a secret and makes it
  current; after a day (longer than a credential's 6 hours) `drop`
  removes the old one. Whether the pinned coturn accepts more than one
  secret at a time, and takes a change without a restart, is to be
  confirmed when the image is built (§13); a restart ends the calls
  being relayed, which staging can accept.
- The issuer reads the secret when it starts and again every 10
  minutes. `turn-agent` does the same for the server.

### 8.4 Cost (estimate, us-east-1 list prices; not a measurement)

| | USD a month |
|---|---|
| `t4g.small`, always on | 12.3 |
| One public IPv4 address | 3.7 |
| Key, secret | 1.4 |
| Alarms (about 8) and custom metrics (about 8) | 3.2 |
| Disk, logs, the issuer, CloudFront, DNS records | under 1 |
| **Idle total** | **about 21** |
| Relayed voice (about 60–90 kbit/s each way, both directions leave the server: 55–80 MB an hour, at $0.09/GB after the account's first 100 GB) | under 0.01 per call hour |

CALLS-PLAN §5.4 estimated 18; the difference is the alarms, the metrics
and the key. A `t4g.micro` would save about 6 and would carry staging;
D3 says a small instance, and the difference is not worth a second
decision. The ceiling stays **$30 a month** (D8), held by a budget on
this service's cost tag with an alarm, and by the daily stop of §7.3.
The share of calls that need TURN is not known (general experience: one
in five to ten on mobile networks) and is measured in C5.

(0.3.0) TLS on 443 adds the second key (1.0), two secrets (0.8), the
renewer (under 0.1: a run a day), a standard parameter (free) and six
alarms (0.6): about 2.4 a month.

### 8.5 The TLS certificate (0.3.0, C5)

The design is the owner's choice of 2026-11-27 (GC #19421, "a"). The
server is replaced at every failure and each time the group is set back
to one after the daily stop (§7.3), so it cannot get its own certificate
at boot: Let's Encrypt issues at most 5 certificates a week for the same
names, and the internet-facing server would need the right to change
DNS. The certificate is therefore issued and renewed **off the server**,
and the server only reads it.

**The switch.** Context `stagingCallsTurnTls` (off until the end of
runbook 10) turns on, together: coturn's TLS lines, the server's status
for the issuer, the issuer's `turns:` entry, and the alarms
`turn-no-tls`, `turn-tls-served` and `turns-not-listed` (§10). The
renewer exists whether it is on or not, so that a certificate is there
before it is turned on; (0.3.3) its schedule, with the state machine
and the rule's role, and with them the alarms `tls-certificate`,
`renewer-errors`, `renewer-run-failed` and `renewer-schedule-failed`,
are made only once `stagingCallsAcmeAccount` is set (runbook 10). The
state machine's role, which the function's `Deny` exempts, exists
before that.

**The certificate.** From Let's Encrypt (its production directory), for
`turn.<stage>.vettid.org` alone; an ECDSA P-256 key, made new at every
issuance (§13 has the question of the apps' trusted roots). The ACME
profile is the renewer's setting: `classic` (90 days). The rules below
are relative to the lifetime and hold as written for lifetimes of 45
days or more. A short profile (Let's Encrypt's `shortlived`, about 6
days) also needs a schedule every few hours and thresholds of its own:
with a daily run the served certificate would sit under 20 % for hours,
and one failed run would leave one more attempt.

**What "valid" means**, for the renewer and for `turn-agent` alike: the
chain parses as PEM; `x509.Verify` succeeds against the program's own
roots, for the DNS name `turn.<stage>.vettid.org` and
server authentication, at the current time, with every intermediate
within its own validity; and the key matches the leaf. A valid value is
written out re-encoded (the parsed key as PKCS#8 PEM, the parsed
certificates as PEM), never as the secret's raw bytes. The two programs'
roots are not the same set: the renewer has the Lambda runtime's,
`turn-agent` the image's. A chain one accepts and the other refuses
shows as `tls_invalid` on the server while the renewer reports `kept`
(runbook 9 says so).

**The renewer** (`cmd/calls-renewer` in vettid-calls; a Go function,
arm64, built reproducibly and pinned like the issuer):

- **Who runs it:** (0.3.3) a **Step Functions STANDARD state machine**
  that an EventBridge rule starts once a day (action `renew`), and the
  operator's administrator role, which invokes the function
  **synchronously** (`RequestResponse`). The function's resource policy
  **denies `lambda:InvokeFunction`, `lambda:InvokeAsync` and
  `lambda:InvokeFunctionUrl` to every other principal**, in **one**
  `Deny` statement on the function's ARN and `ARN:*`: `aws:PrincipalArn`
  is not the operator's role and is not the state machine's role. The
  policy is set whole as an `AWS::Lambda::ResourcePolicy`,
  CloudFormation's form of `PutResourcePolicy` (vettid.org #682). No
  `Allow` and no `aws:SourceArn` are in it. No `AWS::Lambda::Permission`
  is made for the function, since AWS warns that the two overwrite each
  other; no version or alias is published, since each would have a
  policy of its own.
  **Why a state machine (0.3.3):** what was measured is that, with a
  principal-`*` `Deny` in the function's policy, every asynchronous
  invocation, the operator's own included, shows as `AsyncEventsReceived`
  and then `AsyncEventsDropped`, and the function does not run. The
  likely cause is that Lambda's own internal delivery step is denied by
  that `Deny`. An EventBridge rule and EventBridge Scheduler both invoke
  Lambda asynchronously, so neither can start the function directly.
  The state machine has one Task state, `arn:aws:states:::lambda:invoke`
  (request-response), with a timeout of 330 seconds (the function's is
  300) and no retry, under its **own IAM role**, which may
  `lambda:InvokeFunction` on exactly the renewer's ARN and nothing else.
  The rule has its own role, which may `states:StartExecution` on that
  one state machine and nothing else. Both roles' trust is pinned by
  `aws:SourceAccount` and `aws:SourceArn` (the state machine, the rule).
  **The state machine can only renew:** its Task's payload is the fixed
  `{"action":"renew"}` and the execution's input is ignored, since Step
  Functions has no resource policy and whoever may start an execution
  would otherwise choose the action (`revoke`, `force`). Operator
  actions are the owner's direct, synchronous invoke only, run as:
  `AWS_MAX_ATTEMPTS=1 aws lambda invoke --function-name <name> --payload '{"action":"register"}' --cli-binary-format raw-in-base64-out --cli-read-timeout 0 out.json`
  (never `--invocation-type Event`; the CLI's default 60 s read timeout
  with a retry could repeat a `rekey` or a `force`, hence no read
  timeout and one attempt).
  **Proven live** on a scratch function before the first deployment
  (runbook 10 step 2): the live check on 2026-11-30 (a scratch function
  in staging) showed that the Deny drops asynchronous invocations,
  including the owner's; a role with lambda:* was refused on every route
  (unqualified, `:$LATEST`, Event, `InvokeAsync` and the function URL);
  the owner's role (synchronous and by function URL) and the state
  machine passed. That run also settled that `PutResourcePolicy`
  accepts and evaluates `lambda:InvokeAsync`, so it stays in the `Deny`.
  Its result and its log carry no key material. Reserved concurrency 1; a
  timeout of 5 minutes with an internal deadline of 4, after which it
  stops, deletes its TXT record and fails; **no retries** (none on the
  Task state, none on the rule's target; asynchronous
  `MaximumRetryAttempts` 0, unused), so a bug
  after an issuance cannot spend the weekly limit; (0.3.3) with
  concurrency 1, a run that collides with another is throttled at once,
  the execution fails (`renewer-run-failed`) and that day's renew is
  skipped, not queued (the function's asynchronous settings,
  `MaximumEventAgeInSeconds` 300 and no retry, are a fallback that never
  applies, since every asynchronous invocation is dropped);
  `renewer-errors` alarms on any error (§10). (0.3.1) The input is strict: a field it does not know fails the
  invocation, so a misspelled `serials` is never read as "none given".
- **Its actions** (the input's `action`):
  - `register`: when the account secret holds no account, makes an
    account key, registers (agreeing to the terms) and stores the key
    and the account URL. When it holds one, changes nothing. Either way
    it logs the URL, which is not a secret;
  - `renew` (the schedule's): issues when the certificate secret holds
    no valid value, or when less than a third of its lifetime is left;
    otherwise `kept`. It never registers;
  - `force`: issues now, whatever is held;
  - `rekey`: logs the serial of the certificate held (if one that
    parses is held, valid or not), issues now, puts the new value, then does `revoke` with no
    serial. The server is never left without a certificate, and moves
    to the new one at its next read (at most 10 minutes) through
    `SIGUSR2`, without a restart. If the revoke fails, the operator runs
    `revoke`, not `rekey` again: a second `rekey` would revoke the
    replacement and leave the leaked one;
  - `revoke`: issues nothing. **The renewer keeps a list of the
    certificates it issued that have not ended** (serial, leaf, end;
    public, no keys) in the account secret, so that one renewed away is
    still within reach: after a renewal the one before stays valid for
    up to a third of its lifetime. With no serial, `revoke` revokes
    every listed certificate but the one in the certificate secret's
    `AWSCURRENT` version; with serials, those, which must be listed.
    `AWSCURRENT`'s own serial is refused unless the input also says
    `"current": true`. Reason `keyCompromise`, signed with the account
    key. Each outcome is logged by serial; nothing to revoke is said so
    and is not a failure;
  - `rollover`: a new account key (RFC 8555 §7.3.5); the account URL,
    and so the CAA record, stay. (0.3.1) The new key is stored in the
    account secret as `pending` before the CA is asked, so a failure
    between the CA's switch and the put cannot lose the account. Once
    that put has succeeded, a failed `rollover` leaves the key pending.
    While a key is pending, `register` returns `kept` and changes
    nothing, and every other action fails at step `account`, so the
    daily renew stops and `renewer-errors` and `tls-certificate` fire,
    until `rollover` is run again. That run asks the CA which account
    the pending key has (RFC 8555 §7.3.1, `onlyReturnExisting`). If it
    is ours, the CA switched, and the key is promoted. If it has none,
    the rollover is tried again with the same key. If it is another
    account's, the run fails and nothing changes;
  - `register` again, for an account an attacker has rolled over or
    deactivated: only once the operator has put `{}` in the account
    secret (runbook 12).
- **The account:** with `stagingCallsAcmeAccount` set, every action but
  `register` first checks that the stored account URL is that one, and
  fails at step `account` if not.
- (0.3.1) **What is held, read first.** What the certificate secret
  holds decides what `renew` issues and what `revoke` may revoke. A read
  of it that fails (Secrets Manager, a right taken away) therefore fails
  `renew`, `force`, `rekey` and `revoke` at step `cert_read`, before
  anything is issued or revoked; it never counts as "nothing held".
  - A held leaf that parses but does not verify for the renewer is
    still the current certificate for `revoke`, because the server's
    roots are not the renewer's and it may be serving it. `renew`
    replaces it.
  - `rekey` passes the leaf it just issued as the current one; it does
    not read it back.
  - A held leaf missing from the list (an account put that failed after
    the certificate put) is listed by the next `renew`, `force`, `rekey`
    or `revoke` (`register` and `rollover` do not read the certificate),
    but only if it verifies for the server's name alone, as the
    renewer's own issuances do. This is a check of the name and the
    chain, not of the account: the renewer cannot tell a valid
    certificate put in the secret by hand from one of its own.
- (0.3.1) **The profile:** `CALLS_ACME_PROFILE`, `classic` by default
  and set to it by the stack. `none` asks for the CA's default, for a
  CA without profiles. A profile the CA's directory does not list fails
  the order before it is sent.
- **Issuing:** DNS-01 on Route 53 through the ACME client of
  `golang.org/x/crypto/acme`: it writes the TXT record, waits until
  Route 53 reports the change `INSYNC`, answers the challenge, waits
  for the order, finalizes it with a CSR for a new key, fetches the
  chain, and deletes the record whatever the outcome. It checks the new
  value is valid (above) and writes it to the certificate secret in one
  `PutSecretValue`.
- **Every run** puts its metrics, whatever the outcome (§10). On a
  failure it keeps what is there, logs the step that failed (never a
  key, a token or a record value), and returns the error; the next
  day's run tries again.

**Its rights**, and nothing else:

- Route 53: `ChangeResourceRecordSets` on the stage's zone's ARN only,
  with `ForAllValues:StringEquals` on
  `route53:ChangeResourceRecordSetsNormalizedRecordNames`
  (`_acme-challenge.turn.<stage>.vettid.org`),
  `route53:ChangeResourceRecordSetsRecordTypes` (`TXT`) and
  `route53:ChangeResourceRecordSetsActions` (`UPSERT`, `DELETE`);
  `route53:GetChange` on `change/*`;
- Secrets Manager: `GetSecretValue` and `PutSecretValue` on the two
  secrets below; no create, no delete;
- KMS, under `alias/vettid-org-calls-tls`: `GenerateDataKey` and
  `Decrypt`, through Secrets Manager (`kms:ViaService`), with
  `kms:EncryptionContext:SecretARN` one of the two secrets;
- its own metric namespace and log group (14 days).

**The key and the secrets.** A second key, `alias/vettid-org-calls-tls`,
in the data stack, so that the TURN secret's key keeps its rule that
only the operator may encrypt under it (§8.3). Its policy, written as
§8.3's is:

- the operator's administrator role administers the key and may
  `GenerateDataKey` under it, to create the two secrets. (0.3.1) Also
  `kms:Decrypt`, through Secrets Manager and for the two secrets only,
  as every statement here, and only with
  `kms:EncryptionContext:SecretVersionId` equal to
  `RequestToValidateKeyAccess`. That is the one call Secrets
  Manager makes, and discards, to check the caller's access when a
  secret is created under a customer-managed key. A real version's id
  is never that value, so the operator still cannot read either secret
  (vettid.org #681);
- the renewer's role: as above;
- the instance's role: `kms:Decrypt` only, through Secrets Manager, with
  `kms:EncryptionContext:SecretARN` the certificate secret; no put
  right on any secret;
- no other principal, no `kms:CreateGrant`.

Two secrets under it, **created empty (`{}`) by the operator**, as every
secret of this service is (§8.3); the renewer only puts values:

- `vettid-org/<stage>/calls/tls-cert`: `{ "key": "<PKCS#8 PEM>",
  "chain": "<PEM, leaf first>" }`. The instance's role may read it, and
  nothing else may but the renewer. Secrets Manager keeps the previous
  version readable as `AWSPREVIOUS` (runbook 11);
- `vettid-org/<stage>/calls/acme-account`: the ACME account's key and
  URL, made by `register`, and the list of unexpired certificates it
  issued (for `revoke`). Only the renewer may read it.

**CAA.** The stage's zone allows only Amazon to issue (a CAA record at
its apex). The server's name gets a CAA record of its own, which takes
precedence for that name only:

```
turn.<stage>.vettid.org. CAA 0 issue "letsencrypt.org; accounturi=<the account URL>; validationmethods=dns-01"
turn.<stage>.vettid.org. CAA 0 issuewild ";"
turn.<stage>.vettid.org. CAA 0 iodef "mailto:security@vettid.org"
```

(RFC 8659, RFC 8657.) So only this service's ACME account, and only by
DNS-01, can get a certificate for the name. The `iodef` line is the
zone's; Let's Encrypt sends no reports to it. The record is made only
when `stagingCallsAcmeAccount` is set, and the account exists only
after `register`, so the first deployment is in steps (runbook 10);
until the record exists Let's Encrypt refuses, by the zone's own record.

**On the server**, while TLS is switched on. `turn-agent` reads the
certificate secret when it reads the TURN secret (at start and every 10
minutes, §8.3) and keeps **the certificate in use**, the last valid
value it read:

- **a new valid value:** it writes the key and chain to the tmpfs
  (`0600`, owned by `nobody`, written to a new file and renamed). If
  coturn runs with TLS and has finished starting (it answers on its
  Prometheus port: in 4.18.0 the listeners come up before the `SIGUSR2`
  handler is installed, so a passing handshake does not mean that), it
  sends `SIGUSR2`, which reloads the certificate without ending a call.
  If the handshake still sees the old leaf 10 minutes later, it
  restarts coturn with TLS and counts `coturn_restarts{reason="tls_reload"}`.
  If coturn runs without TLS, it restarts it with TLS;
- **a read that fails** (Secrets Manager or the network): the
  certificate in use stays, `agent_errors{kind="tls_read"}`;
- **a value that is empty, or fails the checks:** the certificate is
  no longer used, coturn is restarted without TLS,
  `agent_errors{kind="tls_invalid"}`. An empty value is how the
  operator takes TLS off (runbook 11);
- **the certificate in use reaches its end:** coturn is restarted
  without TLS at that time, not at the next read;
- moving between with and without TLS restarts coturn, which ends the
  calls being relayed, 3478's too (as a secret change does, §8.3);
  `SIGUSR2` does not;
- the key is never logged or sent anywhere, and `print-config` shows it
  as `REDACTED`.

**What coturn actually serves.** A failed reload keeps the old
certificate and only logs it, and a failed bind of 443 retries quietly,
so `turn-agent` checks for itself: every minute it makes a TLS handshake
to the server's own 443, on its private IPv4 address and on its IPv6
address, with the server's name as SNI, verifies the chain as above, and
compares the served leaf with the certificate in use (until the first
handshake after a `SIGUSR2`, the previous one is accepted too). `tls`
is 1 only when every check holds; `tls_served_life_left` is the served
leaf's (§10); a failure is `agent_errors{kind="tls_probe"}`.

**The status for the issuer.** A standard SSM parameter of type
`String`, `/vettid-org/<stage>/calls/turns-status`, not a secret, made
by the service stack with the value `{"verified_at":0,"not_after":0}`.
The instance's role may put that one parameter, the issuer's role may
get it, and nothing else may put it.

- **`turn-agent` writes** `{"verified_at": <Unix s>, "not_after": <Unix s>}`
  when `tls` turns 1 and every 10 minutes while it stays 1. A handshake
  that fails does not write: the status stops being refreshed and ages
  out (below), so one failure, a restart or the moment after a
  `SIGUSR2` does not take `turns:` away. It writes
  `{"verified_at":0,"not_after":0}` at once only when TLS is taken off:
  `tls_invalid`, the certificate's end, or coturn running without TLS.
  A put that fails is `agent_errors{kind="tls_status"}`.
- **The issuer** reads it with its secret (at start and every 10
  minutes); when a read fails it keeps the last value it read. It
  parses strictly: a JSON object of exactly the two integer members, at
  most 256 bytes; a `verified_at` more than 5 minutes ahead of the
  issuer's clock is refused, so a far-future value cannot stay fresh.
  Missing, unreadable on the first read, or malformed means "not
  verified"; it never fails a request and is never counted as
  `internal`. **At each request** it lists `turns:` only while
  `verified_at` is less than 25 minutes old and `not_after` is in the
  future, and its metric `turns_listed` (§10) says which.
- **How long a wrong answer lasts.** At the issuer, a `turns:` URL that
  stopped working leaves the answer within about 35 minutes (25 minutes'
  age and a read every 10), and one that started working joins it
  within 20. **In a vault, longer:** a vault keeps the URLs of its last
  answer until its next fetch, and fetches when its pool runs low, at
  the latest once its credentials have aged, 4 hours after they were
  issued (VAULT-MESSAGING §10.10 "The pool"; vettid-vault
  `features/calls`, `UsableFor`). So a vault may give out a dead
  `turns:` URL, or none while the server is healthy, for up to about 4
  hours. A dead one costs a phone one failed candidate; a missing one
  costs the TLS path for that window only. A changed URL list makes the
  vault drop the credentials it holds for the old one at that fetch.

## 9. What each party sees and can do

After C2, for a call between members A and B.

| Party | Sees | Can do | Cannot |
|---|---|---|---|
| **The TURN server and its operator (VettID)**, relayed call | The public address of each phone that uses it, the address it relays to (the other phone, or the other phone's relay address), the times, and the size and timing of every packet. With both sides relayed: both phones' addresses and that they are in one call | Drop, delay or refuse media; stop the service | Read or change media (frame encryption under `k_call`, inside DTLS-SRTP); learn who the members are from the service's own data: a username is random |
| The same, direct call | For STUN: the phone's public address and the time of each binding request. Not the peer's address | Refuse to answer | Know whether a call followed, or with whom |
| **The issuer and its operator (VettID)** | For each request: the vault host's address (shared by every vault on the host), the release (PCR0) and the enclave's module id, the time. It makes the usernames | Refuse credentials; issue credentials to itself | Know which vault asked (a fresh key per request); know when calls happen (a vault fetches at unlock and to refill, not per call) |
| **VettID as the operator of everything** | Could, with request logs of the issuer, session logs of the server and the hosts' records together, link a username to a vault host and, by timing, guess the vault. On staging one host carries a handful of vaults, so there the guess is easy | | Not from what is kept: the issuer keeps no request log and the server no session log (§10) |
| **The vault host (the parent)** | That the enclave opened a connection to the issuer's name, when, and the sizes of the ciphertext (VAULT-HOST-PROTOCOL §11.2). With one vault unlocked on the host, that is that vault's | Refuse or cut the connection: the vault then gives STUN only | Read the credentials (TLS ends in the enclave); learn anything about a call from this that it does not already see from the relay traffic and the vault's state writes |
| **The relay** | Nothing of this service. Of a call: the bursts of deposits (CALLS-PLAN §3), and from C2 one small deposit every 30 s from the device in a call to its vault (the keep-alive of VAULT-MESSAGING §10.10), which shows how long a call lasts | Delay or drop signalling | Read it |
| **The other member's vault** | The signalling: SDP and candidates, hence both members' addresses during setup (accepted, D1) and whether a relay candidate was offered | Change the unsigned SDP so that a call fails; it cannot make media play that is not encrypted under the call's keys (VAULT-MESSAGING §10.10) | Learn `k_call`; get the other side's TURN credential (each vault gives credentials to its own devices only) |
| **The other member** | Direct call: the member's public address and local addresses. Relayed on this member's side: the TURN server's address instead | | |
| **A network observer** | That a phone exchanges UDP with the TURN server or with another address, and how much | Block it: the call fails, or falls back to TCP 3478 (and in C5 to TLS on 443) | Read or change media |

## 10. Observability, logging and retention

**Counters only** (D19; CALLS-PLAN §5.3). Nothing that names an
address, a username or a single request is kept anywhere.

- **The server.** coturn's own log, which has a line per session with
  the client's address and username, is **discarded on the instance**
  (the container runs with no log driver) and never shipped. `turn-agent`
  reads coturn's counters on the loopback interface and emits, once a
  minute, in namespace `vettid-org/<stage>/calls`: `allocations`
  (current), `allocations_refused{reason}` (`quota_user`, `quota_total`,
  `capacity`), `auth_failures`, `bytes_relayed`, `stun_bindings`, and a
  heartbeat. No dimension holds an address or a username.
  (0.2.1) coturn has no counter for refused allocations and writes them
  only to its verbose log, so coturn runs verbose with its log going to
  `turn-agent` through a pipe; `turn-agent` matches each line against
  fixed texts, adds to `allocations_refused`, and drops the line. No
  line, address, username or session id is stored, written or sent.
  `capacity` counts the refusals that mean the server is full
  (bandwidth fully reserved, no relay socket left), not those about the
  request itself.
  `agent_errors{kind}` counts `turn-agent`'s own failures by kind:
  `secret`, `config`, `start`, `exit`, `scrape`, `metrics`, and (0.3.0)
  `tls_read` (the certificate secret could not be read; the last good
  copy is kept), `tls_invalid` (a value that fails the checks of §8.5),
  `tls_probe` (the handshake of §8.5 failed or served another
  certificate) and `tls_status` (the status parameter could not be
  put). `coturn_restarts{reason}` gains `tls_reload` (§8.5).
  (0.3.0, while TLS is switched on) `tls`: 1 when the minute's handshake
  to the server's own 443 verified and served the certificate
  `turn-agent` wrote, else 0; `tls_served_life_left`: the served
  certificate's remaining validity as a percentage of its lifetime.
- (0.3.0) **The issuer:** `turns_listed`, 1 when an answer listed
  `turns:` and 0 when it did not, at each answer, and the status's age
  at each read (§8.5).
- (0.3.0) **The renewer.** On every run, success or not: `renew{outcome}`
  (`kept`, `issued`, `registered`, `revoked`, `failed`), and `tls_life_left` (the
  held certificate's remaining validity as a percentage of its lifetime,
  0 when there is none; (0.3.1) not put at all when the certificate
  secret could not be read, rather than a false 0). Log: one line per run with the action, the
  outcome, the account URL (not a secret) and, on failure, the step;
  never a key, a token or a record value. 14 days.
- **No VPC flow logs** on this network: they would be a record of which
  address used the relay when, that is, of who called when.
- **The issuer.** Metrics `requests{outcome}`,
  `attestation_failures{reason}`, `manifest_refresh{outcome}`,
  `internal_errors`; every value from a closed set. Logs: starts and
  errors only, 14 days, at most one line a minute per kind, never a
  key, an attestation document, a username or a source address.
  CloudFront's access log stays off for this name.
- **Retention:** metrics as CloudWatch keeps them; the two log groups
  14 days. There is nothing else to retain.
- **During an incident** the operator may keep coturn's log on the
  instance for at most 24 hours to find an abuser. That is a manual
  step, written in the runbook, and the log is deleted when it ends.

**Alarms** (to `vettid-org-calls-alerts`, mail to the admin address):

| Alarm | Fires when |
|---|---|
| `no-turn-heartbeat` | no heartbeat from the server for 5 minutes (and on recovery) |
| `relay-volume-day` | more than 5 GB sent in a day |
| `relay-stopped` | the daily stop of §7.3 acted |
| `relay-capacity` | allocations at 80 % of what the relay admits, `min(total-quota, bps-capacity / max-bps)`, 32 of 40 at today's settings (0.3.2, #20992), or any refusal for `quota_total` or `capacity`, for 10 minutes |
| `turn-auth-failures` | more than a baseline in an hour; a public TURN server is probed constantly, so the baseline is set from the first week's numbers (0.3.0: HTTPS scanners on 443 will raise it; it is set again after TLS is switched on) |
| `issuer-errors` | any `internal`; more than 25 refused attestations in an hour |
| `issuer-invocations` | more than 1,000 invocations of the issuer's function in 5 minutes (a flood costs money; also on the stub) |
| `issuer-manifest` | manifest refresh failing for an hour |
| (0.3.0) `tls-certificate` | `tls_life_left` under 20 (a renewal is due at 33), or any `failed`, or no `renew` metric for 2 days (missing data breaches). (0.3.1) As built (vettid.org #682), a composite that mails, on OK too, of two that do not: `-life` (the day's minimum under 20, or a `failed`) and `-runs` (no `renew` datum of any outcome for 2 days) |
| (0.3.0) `renewer-errors` | any error of the renewer's function (it is never retried, §8.5) |
| (0.3.3) `renewer-run-failed` | any `ExecutionsFailed` or `ExecutionsTimedOut` of the renewer's state machine (§8.5), within 5 minutes: the invoke was refused or the function failed or was throttled |
| (0.3.3) `renewer-schedule-failed` | any `FailedInvocations` of the daily rule (`AWS/Events`) within 5 minutes: the rule could not start the state machine (§8.5) |
| (0.3.0) `turn-no-tls` | only while TLS is switched on: `tls` under 1 for 30 minutes. Missing data does not breach: a server that is not running is `no-turn-heartbeat`'s, and the daily stop's |
| (0.3.0) `turn-tls-served` | only while TLS is switched on: `tls_served_life_left` under 20 for 30 minutes (coturn serves an old certificate: a reload that did not take) |
| (0.3.0) `turns-not-listed` | only while TLS is switched on: an hour breaches when at least one `turns_listed` sample exists, every one is 0, and `tls` was 1 (the status is not reaching the issuer: a failed put, a right taken away); (0.3.7) two such hours out of the last six raise it, so that a request soon after a start, which reads the initial or an old status, does not page. With requests more than six hours apart it never pages (`turn-tls-status` covers a failed put without any request), and two requests just after a start, on both sides of a full hour, can still page once. `turns_listed` exists only when a vault fetches, which is rare on staging, so missing data does not breach; the check that needs no request is the next alarm |
| (0.3.0) `turn-tls-status` | only while TLS is switched on: `agent_errors{kind="tls_status"}` in every 5 minutes for 30 minutes (the server cannot put its status) |
| the cost budget | this service's tagged cost forecast above $30 for the month |

## 11. Runbook outline

To be written into RUNBOOK as a section "Calling service" with the
stacks' pull request (not in this one). Its parts:

1. **What is where:** the two stacks, the names, the context values,
   the secret, the log groups, the alarm topic.
2. **First deployment:** the data stack; the operator creates the secret
   (`callsctl secret new`); the service stack with the image and the
   issuer's archive; the DNS records; then the host stack (the DNS
   Firewall entry); then the vault release with `calls_url`.
3. **Checks after a deployment:** a STUN binding request from outside;
   an allocation with a credential made by `callsctl` (a test mode that
   signs with the secret, for the operator only); `GET /v1/health`; a
   request without an attestation is `403`; the handshake from an
   enclave (§13).
4. **Rotating the secret** (§8.3), monthly, and at once after any
   suspicion.
5. **Replacing the instance:** what members notice (relayed calls drop);
   the addresses stay.
6. **After the daily stop:** read the metrics, decide, set the group
   back to one.
7. **An abuse incident:** the 24-hour log (§10), rotating the secret,
   lowering the caps.
8. **Changing a cap or the server's name:** the caps are in the image's
   configuration; the URLs are in the issuer's configuration, so moving
   the server needs no vault release for what the issuer answers.
   (0.3.5) But the release constant `calls_stun`, the STUN URL a vault
   gives after an unlock until an accepted answer has listed STUN URLs,
   changes only
   with a vault release: until one is out, a vault that cannot reach
   the issuer after an unlock gives the old STUN URL.
9. **Alarms:** what each means and what to do. (0.3.0) `tls_invalid`
   on the server while the renewer reports `kept` can be the two root
   sets disagreeing (§8.5): check the chain from the image.
10. (0.3.0) **TLS on 443, first deployment:**
    1. the data stack (the second key); the operator creates the two
       empty secrets (§8.5);
    2. (0.3.1) **first, the live check of the invoke `Deny`** on a
       scratch function with the same resource policy (§8.5): a role
       whose own policy allows `lambda:*` gets AccessDenied, unqualified,
       on `:$LATEST`, as an Event and through `InvokeAsync` and through a
       function URL; the operator's administrator role (synchronously and
       by function URL) and the state machine's role get through.
       (0.3.3) **Results, 2026-11-30:**
       the live check on 2026-11-30 (a scratch function in staging)
       showed that the Deny drops asynchronous invocations, including the
       owner's; a role with lambda:* was refused on every route; the
       owner's role and the state machine passed. So the schedule starts
       the state machine, which invokes the function synchronously, and
       every operator invocation below is synchronous, run as in §8.5
       (`AWS_MAX_ATTEMPTS=1`, `--cli-read-timeout 0`, never `Event`).
       The state machine's role already exists at this step and is
       exempt from the `Deny`. Then the
       service stack with the renewer (`stagingCallsRenewer`; 0.3.4:
       committed in `cdk.json`, its archive fetched and checked by
       `npm run calls:fetch`), TLS switched off; the renewer has no schedule, no state machine and no
       alarms yet;
    3. the operator invokes the renewer with `register` (synchronously,
       as in §8.5): it registers the account and logs its URL;
    4. commit the URL to `stagingCallsAcmeAccount` and deploy (the CAA
       record, the renewer's state machine and schedule and its
       alarms). (0.3.1)
       `tls-certificate` is expected to fire from here until about a
       day after step 3, because `register`'s run put `tls_life_left`
       0. It may not fire at all if this step comes more than a day
       after step 3;
    5. do the first `renew` by **`states:StartExecution` on the state
       machine** (not a direct invoke), which proves the scheduled path:
       it issues;
    6. confirm that the first scheduled execution (04:17 UTC) succeeded
       (the state machine's execution history, `renewer-run-failed` and
       `renewer-schedule-failed` quiet, a `kept` renew metric);
    7. set `stagingCallsTurnTls` and deploy: within 10 minutes the
       server listens on 443, `tls` is 1, and the issuer lists
       `turns:`.
    Checks, run from the image (a one-off container of it, so with its
    roots): a handshake to `turn.<stage>.vettid.org:443` shows the
    certificate and the chain the renewer stored (and which root it
    ends at); TLS 1.0, TLS 1.1 and a CBC suite are refused; an
    allocation over `turns:` with a `callsctl` credential.
11. (0.3.0) **A compromised TLS key:** if the server may be where it
    leaked, replace the instance first. Invoke the renewer with `rekey`
    (0.3.3: synchronously, with the §8.5 command: one attempt, no CLI
    read timeout, since a repeated `rekey` revokes its own replacement);
    the server takes the new certificate at its next read (at most 10
    minutes); check that the served certificate changed (`tls` at 1, the
    serial of a handshake). `rekey`'s revoke covers every unexpired
    certificate the renewer issued but the new one (§8.5); if it failed,
    or listed one as not revoked, invoke `revoke` until each is, and
    only then remove the `AWSPREVIOUS` stage from the secret's old
    version so the old key is no longer readable through it. State in
    the incident note that the old keys work against the apps until
    their certificates' end (§7.6). A compromised key is handled with
    `rekey`, never with `{}`: putting `{}` in the certificate secret
    takes TLS off (`turn-agent` restarts coturn without it) but
    revokes nothing. (0.3.1) Whenever `{}` is put in either TLS secret,
    it is put with the CLI or the API (`put-secret-value`), never in the
    console: the console's edit flow decrypts the current value first,
    which the operator's role may not do (§8.5), and it would show the
    key if it could.
12. (0.3.0) **A compromised ACME account key:** invoke the renewer with
    `rollover` (RFC 8555 §7.3.5; 0.3.3: every invocation here with the §8.5
    command, as in 11): a new account key, the same account
    URL, so the CAA record stays; then `rekey`. If the attacker rolled
    the account over or deactivated it first: put `{}` in the account
    secret, `register`, commit the new URL to `stagingCallsAcmeAccount`
    and deploy (the CAA record now names only the new account), then
    `rekey`. (0.3.1) `{}` goes in with the CLI or the API, as in 11. A
    `rollover` that fails after storing its new key leaves that key
    pending. Until `rollover` is run again and settles which key the CA
    holds (§8.5), `register` changes nothing and every other action, the
    daily renew included, fails at step `account`.

## 12. Not in C2

- TURN over TLS on 443 (C5), and with it the certificate on the
  instance. (0.3.0: specified for C5 in §8.5.)
- "Always relay calls" (deferred by the owner, CALLS-PLAN §3.1; V9).
- Video's bandwidth cap and anything else of video (C4).
- A per-address limit in front of the issuer (before production).
- A production calling service; a second server or region; a managed
  overflow provider (0.1.1's Cloudflare profile); an appliance profile.
  The artifacts are published so that a self-hoster can run them, and
  nothing more is promised for self-hosting in C2.
- The push wake for a ringing call (V4) is not this service's: it is a
  vault rule, and it rides in C2's vault release (D24) once its
  VAULT-MESSAGING §14.2 text is written and approved.
- Any measurement of how often TURN is needed (C5).

## 13. Not established, and how C2 finds out

| Question | How |
|---|---|
| That the enclave's egress (TLS 1.3, HTTP/2, Amazon roots) completes a handshake with the issuer's front | The first step of the stacks' work: a development enclave against the deployed name. If it fails, the issuer moves behind a load balancer |
| Whether coturn ends an allocation when its credential expires during a call | A test with a credential of a few minutes and a relayed call that outlasts it |
| Whether the pinned coturn accepts several secrets and a change without a restart; the exact option names of §7.2 | Reading the pinned version's source and a test when the image is built |
| Whether a call relayed on both sides through this one server connects (CALLS-PLAN §10 risk 6) | C5's test; C2 only keeps the configuration from ruling it out (§7.2) |
| IPv6 on the test phones' mobile network | The exit test records which address family each call used |
| The load of an attestation per request on the enclave's supervisor at production scale | Measured on staging with the capacity test's vault count before promotion |
| The share of calls that need TURN | C5 |
| (0.3.0) That the apps' WebRTC accepts the Let's Encrypt chain on `turns:`. Its TURN client checks the certificate against its own root set, not the phone's; an ECDSA certificate's chain ends at ISRG Root X2, or at X1 through a cross-sign, depending on what Let's Encrypt serves then (runbook 10 records which) | C5's first test: a call with `turns:` as the only URL on each app. If a root is missing, the renewer asks for an RSA-2048 certificate (its chain ends at ISRG Root X1) or the alternate chain, and this section says which |
| (0.3.0) That coturn 4.18.0's `SIGUSR2` reloads the certificate without ending an allocation over TLS | Reading the pinned source and a test: a relayed call over `turns:` across a renewal |

## 14. References

- RFC 8656 (TURN), RFC 8489 (STUN), RFC 8445 (ICE)
- coturn, `use-auth-secret` (the TURN REST credential form)
- PUSH-GATEWAY.md §5.1 (attestation), §10 (deployment)
- VAULT-MESSAGING.md §10.10 (signalling, media suites and keys, the
  signed ICE configuration)
- PQC-MIGRATION.md §5.1 (hybrid KEM), §5.2 (hybrid signatures)
