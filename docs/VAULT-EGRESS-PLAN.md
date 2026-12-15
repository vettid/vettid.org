---
title: VAULT-EGRESS-PLAN
status: draft for the owner's review (E6, E7 and E10 decided by the owner 2026-12-15; the rest open)
version: 0.2.0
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
return the answer. It closes VAULT-MESSAGING §15 item 7 and gives LEASH
pattern 2 its HTTP action.

The plan in one paragraph: a fifth way to use a secret, `send`, bound to
hosts the member approves on the phone; TLS ends in **the vault's own
process**, against a public-CA bundle pinned in the image; the supervisor
and the parent carry ciphertext only; member hosts leave through a
separate egress gateway so the vault hosts' network stays closed.

**What does not change:** the infrastructure allowlist, its pinned roots,
and the shared HTTP/2 connections of §12.2.1. Bitcoin stays as decided in
§10.18 (the app broadcasts; the vault talks to no chain).

## 2. What vettid.dev did, and why it is not carried over

| vettid.dev | Problem | Here |
|---|---|---|
| The enclave gave the parent a plain HTTP request; the parent ran HTTPS (`http_proxy.go`) | The host saw URLs, headers and bodies. The org vault's database password crossed in an `X-DB-Password` header. Rejected in D5. | TLS ends in the vault's process |
| The allowlist was enforced by the parent only, with suffix matching | The parent is the untrusted side | The vault enforces the member's exact host names; the parent's check only protects the host's own network |
| WASM handlers declared `network_egress` in a signed manifest (design) | Third-party code with egress inside the enclave; signatures were checked by the parent | No third-party code. The declared-hosts idea is kept: hosts are data the member approves |

Kept from vettid.dev: method allowlist, size caps, timeouts, no redirects,
a rate limit (per vault here; it was process-wide there).

## 3. Decisions for the owner

Each has a recommendation. E6, E7 and E10 are decided (2026-12-15);
nothing is built until the rest are.

| # | Decision | Recommendation |
|---|---|---|
| E1 | **Scope of egress.** | Only the `send` way of §4: one request, one secret, one approved host. No general fetch, no egress for connection actions in this plan. |
| E2 | **Where approved hosts live.** | In the item's ways for one agent (`item_ways.send.hosts`), like `proxy.hosts`. Not vault-wide: a host approved for one key is not approved for another. |
| E3 | **Where TLS ends.** | In the vault's process. D4 says the supervisor holds no per-vault secrets, and a request with an injected secret is one. Cost: connections are per vault (§7). |
| E4 | **Roots for member hosts.** | One public-CA bundle pinned in the image, from a named source and date, rebuilt reproducibly (D3). It changes only with a release (D1). Infrastructure hosts keep their own pins. |
| E5 | **Parent allowlist.** | Two classes. Infrastructure hosts: unchanged. Member hosts: any DNS name on port 443, reached only through the gateway of E6. |
| E6 | **Host network.** | **Decided: the egress gateway**, in its own account and VPC. The vault hosts' DNS Firewall gains one name (the gateway) and stays closed otherwise. |
| E7 | **TLS versions.** | **Decided: TLS 1.3 and 1.2 for member hosts, unless 1.3 alone proves enough** (§5.1). Infrastructure hosts stay on 1.3 only. |
| E8 | **Approval.** | Adding a host is a widening and needs the phone. Each send is referred to the phone unless the member turns `each` off for that item; under an `ask` rule every send is referred. |
| E9 | **Who may use it.** | Agents only, through LEASH. Critical items never (unchanged). Connections, service vaults and the WAG bridge are out of scope here. |
| E10 | **Which service offers it.** | **Decided: vettid.org's core offers it.** It ships behind the release feature flag `egress`, staging first. The gateway is then a cost of the core (§10 questions 2 and 4). |
| E11 | **Unknown outcomes.** | If the connection fails after the request was written, the answer is `unknown`. The vault never retries a request that is not a GET. |

## 4. The `send` way

A fifth entry in §10.11's table, between `use` and `run`:

| Way | In `ways` | Op | Who gets the value |
|---|---|---|---|
| Send to a bound host | `send` | `item.send` | the vault, and the host the member approved |

**Settings** (in `item_ways`, set with `leash.item.set` from an app):

```json
"send": { "hosts": ["api.example.com"],
          "header": "Authorization", "prefix": "Bearer ",
          "methods": ["GET", "POST"],
          "each": true }
```

- `hosts` (1–8): the rules of `proxy.hosts`, and stricter: port 443 only,
  no names under `.local`, no IP literals, no wildcards, and none of the
  infrastructure hosts.
- `header` and `prefix`: as for `proxy`.
- `methods`: a subset of GET, POST, PUT, PATCH, DELETE. Default `["GET"]`.
- A new host, a new method, a changed `header`, or `each` set to `false`
  is a widening and needs the phone.

**Request** (`agent.request{op: "item.send"}`): `item_id`, `field`,
`method`, `host`, `path`, `query`, `headers` (a short allowlist:
`Accept`, `Content-Type`, `User-Agent`, and names the member adds), `body`
(at most 64 KiB, proposed).

**The vault** refuses unless the host and method are bound; builds the
request itself (the agent never supplies a URL); adds the secret in the
bound header; sends it once; follows no redirects.

**Answer:** status code, an allowlist of response headers, and the body
up to a cap (64 KiB proposed). If the secret's value appears in the
response headers or body, the answer is withheld (`secret_echoed`) and
the member is told.

**Approval screen** (phone): agent, item name, method, host, path, body
size and SHA-256. Never the value. The same note is used for
`approval.pending`.

**Audit:** `leash.item.sent` with host, method, a hash of the path,
status, sizes and the approval id. Never the value, query or body.

**LEASH binding:** a tool next to `leash.run_with_secret` and
`leash.open_proxy`; proposed name `leash.send_with_secret`, to be checked
against the LEASH specification.

## 5. Path of one request

```
agent ─ connector ─ relay ─► vault process ──TLS 1.3 or 1.2───────────► api.example.com
                              │  (secret added here)                        ▲
                              ▼ ciphertext                                  │
                         supervisor ─► parent ─► egress gateway ────────────┘
                         (splice)      (splice)   (public addresses only)
```

1. **Vault process.** Checks the binding and the approval, opens a
   stream to the supervisor naming the host, runs TLS on it (ServerName
   and certificate name = the bound host; roots = the pinned bundle),
   speaks HTTP/1.1 or HTTP/2 by ALPN, enforces sizes and a 15 s deadline.
2. **Supervisor.** A new stream kind in the vault IPC. It checks only
   what protects other vaults: at most 2 open member-host streams per
   vault (proposed), a per-vault dial rate, and that the name is not an
   infrastructure host. It splices bytes and sees no plaintext.
3. **Parent.** Egress header version `0x02` adds a class byte
   (infrastructure or member). Member-class connections go only to the
   gateway. The parent keeps counting by class (`member` is new).
4. **Gateway.** Resolves the name and connects only to public addresses:
   it refuses private, loopback, link-local (the instance metadata
   address included), carrier-grade NAT and unique-local IPv6 ranges, and
   VettID's own ranges. It carries ciphertext and applies abuse limits.

### 5.1 TLS versions (E7)

Member hosts are other people's servers, and some still offer TLS 1.2
only. The proposal, for the owner's approval:

- **TLS 1.3 by default.** A new binding tries 1.3 only.
- **TLS 1.2 per host, by the member.** If a host refuses 1.3, the send
  fails with `tls_version` and the app offers "Allow older TLS for this
  host". Allowing it is a widening (the phone), stored with the host in
  the binding. Nobody but the member lowers the version.
- **TLS 1.2 as allowed here:** ECDHE key exchange with AES-GCM or
  ChaCha20-Poly1305 only; nothing below 1.2; the same pinned bundle and
  name check. The settings and the approval screen mark such a host.
- **What 1.2 costs.** The server's certificate crosses in the clear,
  which tells the host nothing new (it already sees the name), and the
  handshake has fewer protections than 1.3's. Contents stay private.
- **Finding out whether 1.3 alone is enough.** Before phase 1, a survey
  connects to the hosts members are likely to bind (list:
  `[FOUNDER INPUT]`) and records what each offers. In staging and
  after, the enclave counts sends by negotiated version (counts only,
  no host names). If the survey and the counts show no need for 1.2,
  a later release removes it; until then both are supported.

Infrastructure hosts (the relay, KMS and the rest of §8's allowlist) are
not affected: TLS 1.3 only, as today.

## 6. What each layer enforces

| Layer | Trusted by the member? | Enforces |
|---|---|---|
| Vault process (measured) | Yes | The member's hosts, methods, approval, TLS, sizes, secret-echo check, audit |
| Supervisor (measured) | Yes | Per-vault bounds; keeps member-host traffic off the shared pools |
| Parent | No | Class routing; metrics |
| Gateway | No | Public addresses only; abuse limits; fixed source addresses |

A dishonest parent or gateway can refuse, delay or drop a request, or
connect it to the wrong address, where TLS then fails. It cannot read or
change a request, or make a vault send to a host the member did not
approve.

## 7. What the host learns (to add to VAULT-HOST-PROTOCOL §11.2)

- The name of each member host, and the time and size of every piece of
  ciphertext to it.
- **Which vault, in practice.** These connections are per vault, and the
  host already sees each vault's queue messages and timing. This is
  weaker than the shared relay connections of §12.2.1, and the approval
  screen should say so plainly: "VettID's host can see that your vault
  contacted api.example.com. It cannot see what was sent."
- A host name that only one member uses identifies that member's
  interest in it.

Sharing these connections across vaults would hide the vault but would
put many vaults' secrets in one process, against D4. Not proposed.

## 8. Risks that remain

| Risk | Handling |
|---|---|
| A hijacked agent misuses the secret **within** the approved host (any path, any body) | Same limit as `proxy`, said plainly; approval shows method, path and body hash; `methods` narrows it; rate limits |
| The host echoes the secret | Response scan; changing `header` is a widening |
| A hostile host attacks the TLS or HTTP code | Contained in that vault's process (D4); size and time caps; the trusted code base grows by the HTTP client and the CA bundle (state this on the security page) |
| A public CA misissues a certificate for a member host | Accepted for member hosts; infrastructure hosts keep narrow pins. Later option: the member pins a host's key at approval |
| A member host offers only TLS 1.2 | Allowed per host by the member only, with strong suites (§5.1); marked in the app; counted so it can be removed if unused |
| A root is distrusted between releases | Open (Q1): a denylist in the status list the enclave already fetches |
| Requests to internal addresses | Gateway check; vault refuses IP literals and infrastructure names |
| Abuse from VettID addresses (spam, scanning) | Every send is tied to a member and an approval; gateway limits; separate addresses from the relay's |
| A request that ran but whose answer was lost | E11 |

## 9. Phases

| Phase | Work | Repos | Done when |
|---|---|---|---|
| 0 | Owner decides E1–E5, E8, E9, E11 and §5.1's wording. TLS survey of likely hosts (§5.1). Spec text: §10.11 `send`, §15 item 7 closed, VAULT-HOST-PROTOCOL §8 (header `0x02`) and §11.2, VAULT-RELEASES §8.4, LEASH-IMPLEMENTATION row | vettid.org | Docs merged; no code yet |
| 1 | CA bundle in `vms/pins` with its source, date and a reproducible build step; per-process TLS dialer; IPC stream kind; supervisor splice and per-vault bounds | vettid-vault | Unit tests, and a hostile-server suite: wrong name, expired and untrusted certificates, TLS 1.1 and below, weak TLS 1.2 suites, TLS 1.2 without the member's allowance, redirect, oversized and slow responses |
| 2 | Parent header `0x02` and class routing; gateway service and its stack; DNS Firewall entry; metrics class `member` | vettid-vault, vettid.org (CDK) | Staging host reaches a test host we run, and nothing else new |
| 3 | `send` in `itemspec`; `item.send` in `leash`; approval note; audit kind; secret-echo check; limits | vettid-vault | MUST-COVERAGE rows for every rule of §4 |
| 4 | App settings and approval screens (Android, iOS); connector tool; desktop | vettid-android, vettid-ios, vettid-agent, vettid-desktop | A send approved on a phone end to end in staging |
| 5 | Staging release with the `egress` feature; members approve it (D1); LEASH demo scenario S1 (GitHub pull request) on it | all | LEASH-DEMO-PLAN §11 question 1 answered by a working run |
| 6 | Independent review of §5–§8 with the planned security review; production decision | — | Owner's go or no-go |

Every change is scanned with gitleaks before commit and in CI. Test
fixtures use clearly fake values.

## 10. Open questions

1. **Root bundle.** Which source and how often it is refreshed; how a
   distrusted root is handled between releases. `[FOUNDER INPUT]`
2. **The gateway's design and monthly cost** (E6, decided): sized in
   phase 2. It is a cost of vettid.org's core (E10).
3. **TLS 1.2** (E7, decided): the list of hosts to survey
   `[FOUNDER INPUT]`, and whether §5.1's per-host allowance is the
   wanted form (the alternative is 1.2 for every member host without
   asking).
4. **Limits on vettid.org** (E10, decided): how many sends a member gets
   per day at cost, and whether that is one of the published limits.
   `[FOUNDER INPUT]`
5. **Caps:** request and response size (64 KiB each proposed), streams
   per vault (2), deadline (15 s).
6. **Fixed egress addresses** as a VettID Cloud feature (customers
   allowlisting VettID at their own APIs).
7. **Later users of the same path:** connection actions, service vaults
   and the WAG bridge. Each needs its own approval model.
