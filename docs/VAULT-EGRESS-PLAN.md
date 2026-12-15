---
title: VAULT-EGRESS-PLAN
status: draft for the owner's review (E6, E7 and E10 decided by the owner 2026-12-15; the rest open, and E3b is new)
version: 0.3.2
date: 2026-12-15
owner: Al Liebl (Mesmer)
related:
  - VAULT-PLAN.md §5.2 (D5: TLS in the enclave), §5.3 (D4: one process per vault), D1 (releases approved by the member)
  - VAULT-MESSAGING.md §10.11 ("Ways to use a secret"), §12.2, §15 item 7 (LEASH HTTP action, waiting on this decision)
  - VAULT-HOST-PROTOCOL.md §8 (egress connections), §11 (trust)
  - VAULT-RELEASES.md §8.4 (host network, DNS Firewall)
  - LEASH-IMPLEMENTATION.md (pattern 2: action execution)
  - vettid-vault enclave/egress, parent/forwarder.go, features/itemspec/ways.go, features/leash
changelog:
  - 0.3.2: the last items from the rechecks of 0.3.1 (GC #28436 and the
    Opus and Fable reports). The helper channel is sealed both ways
    (§5.4); the rollback threat and at-most-once wording (§4.3, §6, §8);
    phase 1 refers every send (E8); the status oracle estimate dropped
    (§4.1); gateway admission becomes an owner decision (§5.2); trailing
    slash and pin wording fixed
  - 0.3.1: the rechecks of 0.3.0 (GC #28432, #28433 and the Opus and
    Fable reports). All three: sound with changes, and all back E3b (b).
    Adds the helper's mechanism (§5.4), a vault-generated receipt, stricter
    `each: false` and path rules, one request canonicalization, gateway
    tickets that are single use and audience-bound, a correction of
    today's network (§5.2), and a longer at-most-once window
  - 0.3.0: the blind review of 0.2.0 by Opus, Fable and codex, GC
    #28415-#28417. New: the answer contract (§4.1), gateway admission and
    address rules (§5.2), the request builder (§4.2), at-most-once
    delivery (§4.3), the open decision E3b on where TLS runs, the
    phase 1 TLS surface (§5.1), the root bundle (§5.3), approval, audit,
    IPC, logging and limits (§6.1), and a longer phase 0 with the security
    review moved into it. Q1 of 0.2.0 corrected (the status list is
    Google's). E6, E7 and E10 are kept as decided
  - 0.2.0: owner decisions of 2026-12-15. E6: the egress gateway. E7:
    TLS 1.2 and 1.3, unless 1.3 alone proves enough (new §5.1 says how
    that is found out). E10: vettid.org's core offers it. §8, §9 and
    §10 follow; a question on vettid.org's limits is added
  - 0.1.0: first draft after the owner's request of 2026-12-15 ("support
    member approved hosts with the vault egress"); code read at
    vettid-vault fbfce97 and vettid.org 7a991ba, and vettid.dev's HTTP
    proxy read for comparison
classification: public (no secrets; safe for github.com/vettid)
---

# Member-approved hosts for vault egress (plan)

## 1. Summary

Today the enclave reaches a fixed list of hosts (the relay, KMS, Google's
status list, the push gateway, the calls issuer, the recovery counter
bucket). The list and each host's roots are in the measured image, so a
new host is a new release.

This plan lets a member approve other hosts, per agent and per item, so
that the vault itself can make an HTTPS request with a stored secret and
return a receipt. It closes VAULT-MESSAGING §15 item 7 and gives LEASH
pattern 2 its HTTP action.

The plan in one paragraph: a fifth way to use a secret, `send`, bound to
hosts the member approves on the phone; TLS ends inside the measured
enclave (in the vault process or in a short-lived helper, decision E3b),
against a public-CA bundle pinned in the image; the supervisor and the
parent carry ciphertext only; member hosts leave through a separate
egress gateway that admits only enclave-authorized connections, so the vault hosts need no general route to the internet for member traffic (§5.2 says what today's network allows).

**What does not change:** the infrastructure allowlist, its pinned roots,
and the shared HTTP/2 connections of §12.2.1. Bitcoin stays as decided in
§10.18 (the app broadcasts; the vault talks to no chain).

**What this plan says plainly:** a host the member approves can return
something as good as the secret (a minted token, a session cookie, an
account's private data). No scanner catches that. The default answer is
therefore a receipt, and returned body data is a separate approval (§4.1).

## 2. What vettid.dev did, and why it is not carried over

| vettid.dev | Problem | Here |
|---|---|---|
| The enclave gave the parent a plain HTTP request; the parent ran HTTPS (`http_proxy.go`) | The host saw URLs, headers and bodies. The org vault's database password crossed in an `X-DB-Password` header. Rejected in D5. | TLS ends inside the enclave |
| The allowlist was enforced by the parent only, with suffix matching | The parent is the untrusted side | The vault enforces the member's exact host names; the parent's check only protects the host's own network |
| WASM handlers declared `network_egress` in a signed manifest (design) | Third-party code with egress inside the enclave; signatures were checked by the parent | No third-party code. The declared-hosts idea is kept: hosts are data the member approves |

Kept from vettid.dev: method allowlist, size caps, timeouts, no redirects,
a rate limit (per vault here, and durable; it was process-wide there).

## 3. Decisions for the owner

Each has a recommendation. E6, E7 and E10 are decided (2026-12-15).
Nothing is built until the open ones are. Where a reviewer differed, the
position is recorded (O = Opus, F = Fable, C = codex).

| # | Decision | Recommendation | Status |
|---|---|---|---|
| E1 | **Scope of egress.** | Only the `send` way of §4: one request, one secret, one approved host, one field. No general fetch. Out of E1: secrets in the query or body, Basic auth built from two fields, signed requests, streaming, WebSocket and CONNECT. | open |
| E2 | **Where approved hosts live.** | In the item's ways for one agent (`item_ways.send`), like `proxy.hosts`. Not vault-wide. | open |
| E3 | **Where TLS ends.** | Inside the enclave, never in the supervisor or parent (D4: a request with an injected secret is a per-vault secret). Whether in the vault process or a helper is E3b. | open, see E3b |
| E3b | **New: which enclave process runs TLS.** (a) the vault process, or (b) a short-lived per-send helper (§5.4). | **(b).** F rated (a) High and wanted (b); O and C did not rate (a) High. The plan recommends (b) for the reasons in §5.4. | open |
| E4 | **Roots for member hosts.** | One public-CA bundle pinned in the image, Mozilla's store at a pinned commit, server-auth bit only, distrust-after dates applied (§5.3). Changes only with a release (D1). | open |
| E5 | **Parent allowlist.** | Two classes. Infrastructure hosts: unchanged. Member hosts: reached only through the gateway of E6, **and only with gateway tickets** (§5.2). Without tickets, E5 does not stand (O, C High). | open |
| E6 | **Host network.** | **Decided: the egress gateway**, in its own account and VPC. The vault hosts' DNS Firewall gains one name (the gateway). §5.2 corrects the claim that the network is closed today, and adds the admission rules the review required. | decided |
| E7 | **TLS versions.** | **Decided: TLS 1.3 and 1.2 for member hosts, unless 1.3 alone proves enough.** Phase 1 at TLS 1.3 only is proposed and **is to be confirmed with the owner**, not assumed; 1.2 is added only if the survey demands it (§5.1). Infrastructure hosts stay on 1.3 only. | decided |
| E8 | **Approval.** | Adding a host is a widening and needs the phone. **Phase 1 ships with every send referred.** `each: false` is a later phase, once its settings schema (operation, resource or tenant scope) is defined. When it comes, it needs `paths` other than `/` and an explicit operation scope (§4); GET only is no alternative, since a GET carries the secret too. Under an `ask` rule every send is referred. | open |
| E9 | **Who may use it.** | Agents only, through LEASH. Critical items never. Connections, service vaults and the WAG bridge are out of scope. | open |
| E10 | **Which service offers it.** | **Decided: vettid.org's core offers it**, behind the release feature flag `egress`, staging first. | decided |
| E11 | **Retries and unknown outcomes.** | **No retry at all, at any layer, GET included** (§4.3). A failure before the first request byte reaches TLS is `not_sent`; after that, `unknown`. (The 0.2.0 text retried GETs; all three reviewers rejected that.) | open |

## 4. The `send` way

A fifth entry in §10.11's table, between `use` and `run`:

| Way | In `ways` | Op | Who gets the value |
|---|---|---|---|
| Send to a bound host | `send` | `item.send` | the vault, and the host the member approved |

**Settings** (in `item_ways`, set with `leash.item.set` from an app):

```json
"send": { "hosts": ["api.example.com"],
          "paths": ["/v1/"],
          "field": "api_key",
          "header": "Authorization", "prefix": "Bearer ",
          "methods": ["GET", "POST"],
          "answer": false,
          "each": true }
```

- `hosts` (1-8): the rules of `proxy.hosts`, and stricter: port 443 only,
  no IP literals, no wildcards, none of the infrastructure hosts, none of
  the refused names of §5.2, and none of VettID's own zones (by suffix).
  The app shows internationalized names as punycode, as they are.
- `paths` (optional, but required for `each: false`): path prefixes the
  binding allows. A prefix of `/` does not count. Removing or emptying
  `paths`, or broadening a prefix, is a widening.
- `field`: the one secret field sent. An item with several secret fields
  needs the binding to name it.
- `header` and `prefix`: as for `proxy`.
- `methods`: a subset of GET, POST, PUT, PATCH, DELETE. Default `["GET"]`.
- `answer`: false by default (§4.1).
- `each: false` needs `paths` that are not `/`, with no GET-only
  alternative. Unattended sends also need an explicit operation, resource
  or tenant scope and the permitted parameters; otherwise every send is
  referred.
- A new host, path, method, field, a changed `header`, `answer` set to
  `true`, a member header name, or `each: false` is a widening and needs
  the phone. Edits and revocation invalidate any held send.

**Request** (`agent.request{op: "item.send"}`): `item_id`, `field`,
`method`, `host`, `path`, `query`, `headers` (`Accept`, `Content-Type` and `User-Agent` need no widening; any other name is one), `body` (at most 64 KiB,
proposed; text only in phase 1, binary is a spec gap, §6.1).

**Not covered by E1, said on the settings screen:** secrets in the query
or body, Basic auth built from two fields, signed requests (such as AWS
signatures), streaming, WebSocket and CONNECT.

### 4.1 The answer contract

**The risk.** An approved host can return something as good as the secret:
a minted token or API key, a session cookie, an OAuth exchange, or private
account data. A scan for the secret's own value cannot catch these.

- **Default answer: a receipt generated by the vault.** A fixed outcome
  enum and the status code, with no upstream string of any kind. The
  exact status code is itself an oracle on the host's side (what the
  secret is or is not allowed to do) and can carry more than a bit; no
  bound is claimed. Owner option: a coarser receipt, success or failure
  only, with the exact status shown to the member in the audit. Default
  proposed: the exact status.
- **Returned data comes only under `answer`,** an object in the binding
  that names what it returns: which response headers (`Location`,
  `Content-Type`, and so on) and/or which body. It is a widening approved
  on the phone, and it does not approve the whole body wholesale.
  `Set-Cookie` is never returned. Plainly: a host the member trusts for
  that purpose can still return equivalents of the secret, and this holds
  even for typed or named fields; the member is told so at that approval.
- **Sensitive answers are sent once or withheld, outbox included.**
  They are not cached in full. (Today the LEASH cache answers a
  retransmission before any session, suspension, grant or settings check,
  `features/leash/cache.go`; the spec for `send` keeps only the
  withheld copy there.)
- **The echo check is a tripwire, not a boundary.** It catches the
  careless case only. It:
  - sends `Accept-Encoding: identity` and withholds any answer that
    carries a `Content-Encoding`;
  - scans only what is returned (in receipt mode nothing upstream is
    returned, so there is nothing to scan), decoded headers, body and
    trailers, for the value, its common encodings (base64, hex, URL,
    JSON) and prefix plus value;
  - returns fixed error codes, never library error text;
  - counts `secret_echoed` as a refusal with a cooldown, and suspends the
    way for that item after a few (an echo check is a guessing oracle);
  - needs a minimum secret length for `send`.
- **At the connector:** treat returned data as untrusted (prompt
  injection), and record sensitive replies under LEASH's sent-once or
  withheld path (`features/leash/cache.go` already keeps a `withheld`
  copy).

### 4.2 Building the request

One typed builder in the vault owns framing, routing and credential
injection. The agent never supplies a URL or a raw header block.

- **One canonicalization rule,** and the displayed target and the
  transmitted target are identical.
- **Path.** Built from components. It starts with `/`, is visible ASCII,
  has no `#`, `?`, space or control character, and has a length cap.
  **Refused, never normalized:** dot-segments, `%2e`, `%2f`, `%5c`,
  backslash, empty segments (a single trailing slash ends a prefix and is
  not an empty segment, so the prefix `/v1/` is allowed), `;`, and any `%` not followed by two hex
  digits. `paths` prefixes match element by element on the exact bytes
  sent.
- **Query.** Its own rule: visible ASCII, no `#`, space or control
  character, and a length cap.
- The host and port are re-checked after building. Origin-form targets
  only.
- **`Host` and `:authority`:** always the bound host.
- **Header deny list** (a member header cannot be any of these):
  - the bound header, in any case, as an agent header too (only the
    vault injects it), and duplicates of it;
  - Authorization, Cookie and Proxy-* unless bound;
  - Host, Content-Length, Transfer-Encoding, Connection, Upgrade, TE,
    Trailer, Expect and Accept-Encoding;
  - Forwarded, X-Forwarded-*, X-Original-URL and X-Rewrite-URL;
  - X-HTTP-Method-Override and its variants.
- **Reserved names stay reserved** even when one is chosen as the injection header (Host, Content-Length and the other routing and framing names cannot be bound).
- **Header values:** visible ASCII, SP and HT only, with a length cap.
  Adding a member header name is a widening.
- **Framing:** `Content-Length` set by the vault; no chunked requests,
  trailers or 0-RTT.
- **One connection per send,** with `Connection: close`. No pooling for
  member hosts.
- **Finite limits** on decoded body size and header sizes, request and response.
- **Response bounds:** header bytes, the number of 1xx responses, and 101
  refused. A body with no framing end or no `close_notify` is flagged as
  truncated.

### 4.3 At most once

- **Never retry,** GET included, at any layer (connector, vault,
  transport).
- **Outcomes.** A failure before the first request byte is handed to TLS
  is `not_sent`. Anything after is `unknown`. `not_sent` rests on what the
  supervisor saw (no stream opened, or a failed connect), never on the
  helper's word.
- **Operation id.** Immutable, with an expiry; an expired request is
  rejected.
- **Durability.** The send intent and the operation id are persisted
  before transmission; "persisted" means the state write was
  acknowledged before the first byte goes out. `unknown` survives a restart. A crash after the
  intent and before the outcome stays `unknown`.
- **A consumed marker** is kept for the whole acceptance window, which is
  up to 16 days at the envelope layer, not 24 h. A retransmission in the
  window never sends again; one between the 24 h cache and the 16-day
  marker gets `already_sent` with no outcome. The marker and the answer cache have separate
  lifetimes.
- **Rollback threat.** The marker is as durable as the vault's state. A
  dishonest host, which runs the parent and the relay, can roll the
  vault's state back to just after an approval and redeliver the request,
  so an approved POST runs twice. VAULT-MESSAGING §13.2's rollback limits
  are what bound this; the spec states the assumption, and §6 and §8
  repeat it.
- **The cache** holds `withheld` with the status only for a sensitive
  answer (§4.1). For the connector, plainly: `withheld` means the body is
  gone for good, and the agent must not re-POST.
- **An approved held send runs at most once.**
- **Delayed delivery.** A dishonest parent or gateway can delay delivery,
  so an `unknown` request may still run later. The app says so.
- **Revalidation at dispatch:** the session, the hold, the grant, the
  item and field, and the binding version.

### 4.4 Approval, audit and binding

**Approval screen** (phone): agent, item name, method, host, path, query,
the added headers, field, header name, prefix, the TLS 1.2 flag, a bounded
body text preview, the body size and its SHA-256. Never the value.

**The approval binds all of those, the output policy (`answer`) and the binding version into the approved digest,** and is judged again at approval, as
`item.proxy` is (0.91.1). An app that cannot show all of it offers only
Deny. The default is each send referred.

**Audit:** `leash.item.sent` with method, host, the path (truncated) and
query, status and sizes, and the approval id. The audit log is private to
the member, so a path hash would only hide the path from the member.
Never the value or body.

**LEASH binding:** a tool next to `leash.run_with_secret` and
`leash.open_proxy`. Open: an action under `leash.execute_action`, or a new
`leash.send_with_secret` (§6.1).

## 5. Path of one request

```
agent - connector - relay -> vault process --+ (E3b: or a per-send helper)
                              | secret added  | TLS 1.3 (1.2 only if the survey asks)
                              v ciphertext    v
                         supervisor -> parent -> gateway -> api.example.com
                         (splice,       (ticket-checked, public addresses only)
                          signs ticket)
```

1. **Vault process** (always): checks the binding and the approval,
   builds the request, keeps the durable dispatch state, and releases the
   output. **TLS** (E3b): under (a) the vault process asks the supervisor
   for a stream and a ticket and runs TLS itself; under (b) the helper of
   §5.4 does, with ServerName and certificate name = the bound host,
   roots = the pinned bundle, ALPN `http/1.1`, sizes and a 15 s deadline.
2. **Supervisor.** A new multiplexed stream kind in the vault IPC (§6.1).
   It checks only what protects other vaults: at most 2 open member-host
   streams per vault (proposed), a durable per-vault dial rate, and that
   the name is not an infrastructure host. It signs the connection ticket
   (§5.2). It splices bytes and sees no plaintext.
3. **Parent.** Egress header version `0x02` adds a class byte
   (infrastructure or member). Member-class connections go only to the
   gateway. The parent keeps counting by class (`member` is new). It
   never logs member host names (§6.1).
4. **Gateway.** Admits only ticketed connections (§5.2), connects only to
   admitted addresses, and carries ciphertext.

### 5.1 The TLS surface (E7, F)

- **Phase 1:** HTTP/1.1 only (ALPN `http/1.1`) and TLS 1.3 only. TLS 1.2
  is added only if the survey demands it, which is consistent with E7's
  decision.
- **If 1.2 ships:** per-host and allowed by the member (a widening, the
  phone, marked on the settings and approval screens); no tickets or
  resumption, no renegotiation, extended master secret, ECDHE with AEAD
  only, no SHA-1, no RSA key exchange. A refused 1.3 shows as
  `tls_version` (named apart from the single code of §5.2 only if 1.2 ships) and the app offers "Allow older TLS for this host".
- **Downgrade.** Go enforces the RFC 8446 downgrade sentinel, so a
  dishonest parent cannot push a 1.3 host down to 1.2. A forged
  `tls_version` failure is unauthenticated (it can come from the parent),
  and the app says so rather than asserting the host is old.
- **Post-quantum.** Prefer X25519MLKEM768 in the key exchange, and note it
  in the PQC 2030 plan.
- **The survey.** Before phase 1 a survey connects to the hosts members
  are likely to bind (list: `[FOUNDER INPUT]`) and records what each
  offers. In staging and after, the enclave counts sends by negotiated
  version (counts only, no host names). If neither shows a need, 1.2 is
  never shipped.

Infrastructure hosts are not affected: TLS 1.3 only, as today.

### 5.2 The gateway

**The risk.** A gateway that connects to any public name on port 443 gives
a compromised parent a general HTTPS exit, using the instance role's
credentials and the account snapshots. So the gateway is not an open proxy.

**Today's network (corrects 0.3.0).** The vault hosts' security group
allows outbound TCP 443 to any IPv4 address
(`lib/stacks/vault-host-stack.ts`, `ec2.Peer.anyIpv4()`), and the hosts sit
in public subnets with no NAT. A compromised parent therefore already has
an HTTPS exit by IP literal: the DNS Firewall limits names, not routes. So
the vault hosts' network is not closed today, and the gateway does not
make it so by itself. Closing it is its own follow-up card for
VAULT-RELEASES §8.4 and does not block this plan. Options for that card:
AWS prefix lists and VPC endpoints for AWS services; PrivateLink or fixed
addresses for the relay and the push gateway; or a network firewall with
SNI rules. Until it lands, the tickets limit the gateway only, not the
parent's existing exit.

**Admission.** The gateway admits only enclave-authorized connections:

- A per-connection **ticket** {host, nonce, expiry, audience}, signed by a
  supervisor key bound in the attested descriptor. The gateway checks it
  against the measurements of every non-retired release with `egress`
  (D1).
  - **Single use,** enforced across all gateway instances. Audience names
    the stage and the gateway. A ticket is bound to one instance and one
    connection. **Owner decision (G1):** (i) proof of possession tied to the
    live stream, so a stolen ticket is useless, or (ii) explicit owner
    acceptance of bearer admission (whoever holds the ticket within its
    expiry, caps and single use). Recommendation: (i); the plan's claims
    use it, and if (ii) is chosen, §5.2 and the parent residual below are
    reworded to the bearer claim.
  - **Either way,** the gateway validates the resolved IP before the
    outbound connect.
  - **The single-use nonce store fails closed** when unavailable. It lives
    inside the gateway's own boundary (its VPC), consistent with the
    empty-VPC rule.
  - **The release measurements** come from the signed release log, never
    from the parent.
  - **The gateway resolves the ticket's host itself** and never takes an
    address from the parent.
  - Caps per ticket come from §4's sizes and deadline.
  - The ticket key is a new enclave signing key: it goes in the PQC
    inventory, and the attested descriptor apps verify carries it.
- The first bytes must be a TLS ClientHello whose SNI equals the ticket's
  host.
- **PrivateLink** from the vault hosts, not the public internet.
- Caps on bytes and time per connection and fleet-wide.
- A gateway VPC with nothing else in it: IMDS off, no peering, no
  endpoints, no role permissions.

**Addresses.** The policy is chosen in phase 0: IPv4 only in phase 1 (proposed, the smaller surface), or global unicast per the IANA special-purpose registries. The check runs on the IP of the connected socket (a dialer
`Control` hook), on every new connection, against rebinding. Explicitly
excluded:

- 0.0.0.0/8, 192.0.0.0/24, 198.18.0.0/15, 240.0.0.0/4 and multicast;
- IPv4-mapped and IPv4-compatible IPv6, NAT64 (64:ff9b::/96 and
  64:ff9b:1::/48), 6to4 and Teredo;
- AWS 169.254.169.253 and 169.254.169.123, and the ECS credential
  address;
- (as in 0.2.0) private, loopback, link-local, carrier-grade NAT,
  unique-local, and VettID's own ranges.

**Network-layer enforcement.** The gateway VPC uses routes and egress controls themselves, not only a DNS Firewall name; a DNS Firewall name is not a route restriction (see the correction above for the vault hosts).

**Names refused in the vault:** special-use names (.local, .internal,
.home.arpa, .arpa, .onion, .test, .invalid, .example and .alt) and
VettID's own zones by suffix.

**What a dishonest gateway can still do.** It cannot attest where it
connected. It can send a ticketed connection to the wrong address; TLS
name binding is the real defense, and the send then fails. The vault
returns one error code for refused, failed and TLS-failed member
connections, so the gateway cannot signal through the code (`tls_version` of §5.1 is separate, and exists only if 1.2 ships).

**What a compromised parent can still do** (stated for VAULT-RELEASES
§8.4): ride a ticket to a name some vault requested, within its expiry and
caps. It cannot mint tickets. "A name some vault requested" can be the
attacker's own enrolled vault's host, so the real bound is the caps and
rates, not the names.

### 5.3 The root bundle

- Mozilla's store at a pinned commit, the server-auth trust bit only, and
  Mozilla's distrust-after dates applied
  (`x509.CertPool.AddCertWithConstraint`).
- `golang.org/x/crypto/x509roots/fallback`, pinned by module version, is a
  candidate source. Phase 0 checks that it carries the distrust-after
  constraints before it is chosen.
- **A root distrusted between releases (corrects 0.2.0's Q1).** "The
  status list the enclave already fetches" is Google's Android
  attestation status list (`enclave/supervisor/statuslist.go`), which
  VettID cannot add to. The options: (1) a VettID-signed, deny-only list
  under a key pinned in the image, fetched over an infrastructure host
  (a new key for the PQC inventory, and new spec); or (2) an accepted
  risk bounded by the release's lifetime.
- Distrust-after keys on a certificate's notBefore, which a CA can backdate; the dates reduce the risk and do not remove it.
- **The reverse case.** A bundle frozen for a release's life can break
  hosts whose chains change.
- **Pin option in the first release.** "The member pins a host's key"
  moves into the first release as an option. At the least, the **root**
  that issued the host's chain (or an SPKI pin of it) is recorded at
  approval, and the send is referred again when it changes. The default
  records the root, not the intermediate (Let's Encrypt rotates those) and
  not the leaf key, because a leaf-key pin re-refers at each rotation and
  trains members to approve changes. Go checks neither revocation nor
  Certificate Transparency.

### 5.4 Where TLS runs: E3b (open)

Today the vault process has no sockets (`internal/seccomp`), and all TLS
runs in the supervisor (`enclave/vaultproc/deps.go`, `chanTransport`).

| | (a) In the vault process (E3 as written) | (b) A short-lived per-send helper |
|---|---|---|
| What it is | The vault process gains a TLS client | The same binary re-executed, own UID and seccomp, no vault state |
| Gets | everything the vault holds | the built request and the one secret |
| Exposure | A TLS, X.509 and HTTP parser, facing the parent and gateway before any peer is authenticated, runs beside the member's DEK and all items. A flaw costs the whole vault, and a panic locks it. | An exploit yields one secret that was going to that host anyway |
| Returns | the answer | a bounded, parsed answer over a strict framed pipe |
| D4 | changed (§6.1) | holds; the supervisor still sees only ciphertext |
| Cost | least work | more IPC and process work |

**The mechanism under (b).** The vault process cannot start a process or
receive descriptors (seccomp; D4's one channel), so the supervisor starts
the helper. The supervisor must never see the request in the clear. The
plan picks: **the helper makes an ephemeral key and the vault seals the
request to it, through the supervisor** (not a second pre-opened channel,
which would add a descriptor to D4's one-channel rule).

**Sealed both ways.** One HPKE exchange, using the HPKE library already in
the repo (`vms/envelope`, whose context exports a secret), gives
authenticated encryption in both directions: the request to the helper,
and the reply under the exported secret. No hand-built scheme. The
exchange is bound to the vault, the operation id, the binding version and
the helper's key. The helper returns only what `answer` permits, plus what
the echo tripwire needs; in receipt mode that is the outcome and status
only.

**What sealing guards, and what it does not (Opus N2).** It guards against
plaintext in the supervisor's memory and logs. It does not guard against a
dishonest supervisor: the supervisor is measured and trusted under D4, it
relays the helper key, and it could substitute it.

**Tests:** the supervisor sees neither plaintext, request or reply; and
the vault discards a late result after revocation or lock.

- The helper gets exactly one destination-bound stream and one ticket, no
  general dial interface, no vault state, no descriptors but its one channel, and no
  signing keys or DEK.
- The supervisor binds the helper to its vault and operation.
- The vault owns approval, request building, durable dispatch state, the
  echo tripwire, audit and the final release of output, and it parses the
  helper's answer as hostile input.
- The helper is destroyed on completion, lock, lease loss or deadline,
  and runs with its own RLIMIT_AS and seccomp.
- **Residual:** a compromised helper exposes that request's secret,
  request and response to whoever exploited it (maybe the parent), and can
  falsify its result. The added process is recorded in D4.

Recommendation: **(b),** and egress stays disabled until these isolation
checks pass. Fable rated (a) High; Opus and codex did not. Phase 1 builds the
chosen shape.

## 6. What each layer enforces

| Layer | Trusted by the member? | Enforces |
|---|---|---|
| Vault process (measured) | Yes | The member's hosts, paths, methods, approval, request building, durable dispatch state, the echo tripwire, audit, release of output |
| Helper (measured; under E3b (b) only) | Yes, for one request | TLS to the bound host, sizes and deadline; returns a bounded answer the vault parses as hostile. Under (a) the vault process does this too |
| Supervisor (measured) | Yes | Per-vault bounds; signs tickets; keeps member traffic off the shared pools |
| Parent | No | Class routing; metrics |
| Gateway | No | Ticket check; admitted addresses only; abuse limits |

A dishonest parent or gateway can refuse, delay or drop a request, or
connect it to the wrong address, where TLS then fails. **It cannot read or
change a request,** unless the attacker also holds a certificate for that
name from a bundled CA. It cannot make a vault send to a host the member
did not approve. It **cannot be trusted to say where it connected**
(§5.2). A dishonest host can also roll the vault's state back to just
after an approval and redeliver the request, so an approved POST runs
twice; §4.3 and VAULT-MESSAGING §13.2 bound this.

### 6.1 Approval, IPC, logging, limits and spec gaps

- **The IPC stream is a real protocol.** It is multiplexed over the
  existing length-prefixed channel (D4 allows no other file descriptor),
  with per-stream flow control and head-of-line rules so a slow host
  cannot delay lock, flush or relay frames. Sends are asynchronous,
  outside the batch lock (`vault/inbound.go`, `ProcessBatch`), and are
  aborted on lock, lease loss or revocation. vaultipc gets a new version,
  and the stream is fuzzed.
- **D4 text.** Name the D4 change: TLS now runs in vault processes or the
  helper.
- **Logging.** The parent never logs member host names (today it logs the
  host on "egress refused" and "egress dial failed",
  `parent/forwarder.go`). Gateway logs have a stated purpose (abuse only)
  and a retention. The "the host sees this" disclosure (§7) is shown when
  a host is bound, not only at each approval. The owner is asked before
  any existing log is changed.
- **Limits.** The per-vault dial rate is durable in vault state.
  Per-destination rate limits across vaults (one member's abuse can get
  the shared addresses blocked). Held approvals times body size are
  bounded. Open: whether a send counts toward `uses`, and
  `session_required`.
- **Gaps to name in the spec:** the error code table; a capability name;
  what the catalog exposes; behavior on lock or an overdue owner check
  mid-send; approval expiry against execution; binary bodies; HEAD and
  OPTIONS; the parent-to-gateway protocol; the LEASH tool name
  (`leash.execute_action` action or a new `leash.send_with_secret`);
  `leash.item.sent` in the audit summary kinds.

## 7. What the host learns (to add to VAULT-HOST-PROTOCOL §11.2)

- The name of each member host, and the time and size of every piece of
  ciphertext to it.
- **Which vault, in practice.** These connections are per vault, and the
  host already sees each vault's queue messages and timing. This is
  weaker than the shared relay connections of §12.2.1, and the screen
  shown when a host is bound says so plainly: "VettID's host can see that
  your vault contacted api.example.com. It cannot see what was sent."
- A host name that only one member uses identifies that member's
  interest in it.
- VAULT-HOST-PROTOCOL §11.5's "no connection per vault" no longer holds
  for member hosts; the spec edit says so.

Sharing these connections across vaults would hide the vault but would
put many vaults' secrets in one process, against D4. Not proposed.

## 8. Risks that remain

| Risk | Handling |
|---|---|
| An approved host returns a token, cookie or private data as good as the secret | Receipt-only default; body data only under the `answer` widening; said plainly (§4.1) |
| A hijacked agent misuses the secret **within** the approved host | Same limit as `proxy`; `paths` and `methods` narrow it; approval shows the whole request; each send referred by default; rate limits |
| The host echoes the secret | A tripwire only (§4.1), with cooldown and suspension |
| A hostile host attacks the TLS or HTTP code | Contained to one secret if E3b is (b); the whole vault if (a). The trusted code base: `crypto/tls` and `net/http` are already linked; what grows is the surface hostile servers exercise, plus the CA bundle (state this on the security page) |
| A compromised parent uses the gateway as an exit | Tickets, SNI check, PrivateLink, caps, an empty VPC (§5.2) |
| A public CA misissues a certificate for a member host | Pin option and recorded issuing CA (§5.3); no revocation or CT checks |
| A request that ran but whose answer was lost, or arrives late | E11 and §4.3 |
| The host rolls the vault's state back and redelivers an approved send | §4.3 and VAULT-MESSAGING §13.2 limits; said plainly; the app tells the member an approved POST can in this case run twice |
| A root is distrusted between releases | Open (Q1, §5.3) |
| Requests to internal addresses | Admitted-address rules at the socket; the vault refuses IP literals, special-use names and infrastructure names |
| Abuse from VettID addresses | Every send is tied to a member and an approval; per-vault and per-destination limits; separate addresses from the relay's |

## 9. Phases

| Phase | Work | Repos | Done when |
|---|---|---|---|
| 0 | Owner decides E1-E5, E3b, E8, E9, E11. TLS survey. **Spec text:** VAULT-MESSAGING §10.11, §12.2, §6.8, §8.2, §10.9 and §2.2, with §15 item 7 closed; VAULT-PLAN D4 and D5; VAULT-HOST-PROTOCOL §8 and §11.2-11.5; VAULT-RELEASES §8.4; LEASH-IMPLEMENTATION. **Then the independent security review of §5-§8 on the spec text, before any code.** | vettid.org | Docs merged and reviewed; no code yet |
| 1 | HTTP/1.1 and TLS 1.3 (in the helper if E3b is (b)); CA bundle in `vms/pins` with source, date and a reproducible build step; the typed request builder; IPC stream; supervisor splice, tickets and per-vault bounds. **Hostile-server suite:** wrong name, expired and untrusted certificates, old TLS and weak suites, redirect, oversized and slow responses, plus Host and authority tricks, encoded and compressed echoes, truncation without `close_notify`, oversized headers, delayed delivery, URL-building fuzzing, the header deny list, gateway ranges (IPv4-mapped and NAT64 included), rebinding, a retransmission that does not send again, and lock during a send | vettid-vault | Unit tests and the suite pass |
| 2 | Parent header `0x02` and class routing; gateway service and stack with admission; DNS Firewall entry; metrics class `member` | vettid-vault, vettid.org (CDK) | Staging host reaches a test host we run, and nothing else new |
| 3 | `send` in `itemspec` (every send referred; `each: false` is a later phase); `item.send` in `leash`; approval note; audit kind; answer contract; durable at-most-once; limits | vettid-vault | MUST-COVERAGE rows for every rule of §4 |
| 4 | App settings and approval screens (Android, iOS); connector tool; desktop | vettid-android, vettid-ios, vettid-agent, vettid-desktop | A send approved on a phone end to end in staging |
| 5 | Staging release with the `egress` feature; members approve it (D1); LEASH demo scenario S1 (GitHub pull request) on it | all | LEASH-DEMO-PLAN §11 question 1 answered by a working run |
| 6 | Review of the built code with the planned security review; production decision | - | Owner's go or no-go |

Every change is scanned with gitleaks before commit and in CI. Test
fixtures use clearly fake values.

## 10. Open questions

1. **Root bundle.** Source and refresh rate, and the choice in §5.3
   between a signed deny-only list and an accepted risk.
   `[FOUNDER INPUT]`
2. **The gateway's design and monthly cost** (E6, decided): sized in
   phase 2, with PrivateLink and the empty VPC. A cost of vettid.org's
   core (E10).
3. **TLS 1.2** (E7, decided): the list of hosts to survey
   `[FOUNDER INPUT]`. Phase 1 is 1.3 only.
4. **Limits on vettid.org** (E10, decided): how many sends a member gets
   per day at cost, and whether that is one of the published limits.
   `[FOUNDER INPUT]`
5. **Caps:** request and response size (64 KiB each proposed), streams
   per vault (2), deadline (15 s), header sizes, ticket expiry.
6. **Fixed egress addresses** as a VettID Cloud feature (customers
   allowlisting VettID at their own APIs). Not as it stands: a shared
   address is a confused deputy, since one member's traffic would act as
   every member's at the customer. It would need per-customer addresses.
7. **Later users of the same path:** connection actions, service vaults
   and the WAG bridge. Each needs its own approval model.
8. **E3b** (§5.4) and the unresolved spec gaps of §6.1.
