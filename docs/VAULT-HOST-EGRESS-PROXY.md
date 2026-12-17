---
title: VAULT-HOST-EGRESS-PROXY
status: accepted by the owner 2026-12-15 (GC #28483); staging has the endpoints, the gateway principal condition and the two proxy Elastic IPs (VAULT-RELEASES 0.1.40); nothing else is built yet
version: 0.4.1
date: 2026-12-15
owner: Al Liebl (Mesmer)
related:
  - VAULT-RELEASES.md (0.1.40) §8.4 (network and egress; control 3, control 4; KMS paragraph), check 7 (key policy conditions)
  - VAULT-HOST-PROTOCOL.md §8 (egress connections), §11 (trust)
  - VAULT-EGRESS-PLAN.md (0.3.2, draft) §5.2 (E6: the egress gateway)
  - RELAY-PROTOCOL.md §7.2 (rate limiting: limits 1, 3, 5, 8, 9, 11, 12); PUSH-GATEWAY.md §8 (per source address)
  - RUNBOOK.md (alarms; the job-silent convention)
  - vettid.org lib/vault/egress.ts, lib/stacks/vault-host-stack.ts, lib/stacks/vault-release-stack.ts, lib/stacks/vault-stack.ts, lib/stacks/relay-stack.ts (RELAY_WAF_RATE_LIMIT), lib/config.ts (VAULT_ROLE_NAMES)
  - vettid-vault parent/config.go (DefaultAllow), parent/forwarder.go, parent/aws.go, deploy/host/
changelog:
  - 0.4.1: text fixes from the review of vettid/vettid.org#767 (Opus, Fable, codex
    GC #28509): the endpoint kinds, the interim Google destination, the
    queue-policy reader, decision 8 as a factual question, the carve-out
    qualifier; no change to the design
  - 0.4.0: accepted by the owner, 2026-12-15 (GC #28483): all ten decisions
    of §14 as recommended; no other change to the design. The build cards
    are #28485 to #28490; the VAULT-RELEASES §8.4 erratum is 0.1.39
  - 0.3.2: the rechecks of 0.3.1 (GC #28478 and the Opus report)
  - 0.3.1: the rechecks of 0.3.0 (GC #28474, #28475 and the Opus and Fable
    reports)
  - 0.3.0: the rechecks of 0.2.0 (GC #28469, #28470 and the Opus and Fable
    reports)
  - 0.2.0: the owner's b+ (GC #28456) and the blind review of 0.1.0
    (#28449, #28450 and the Opus and Fable reports)
  - 0.1.0: first draft. Owner's choice (b), GC #28445, card #28439. Code
    read 2026-12-15: vettid.org master 7a991ba, vettid-vault origin/main.
    The VPC flow logs were NOT read, and no AWS command was run, so every
    destination below comes from code, not from observed traffic (§2)
---

# VAULT-HOST-EGRESS-PROXY

A plan for closing the vault hosts' outbound port 443. It is a design
note for review: it changes no code. The owner chose **b+**: an SNI proxy
for the few names that leave AWS, interface endpoints (with endpoint
policies) for every AWS service, and a condition on the host role that
makes its credentials useless outside the host VPC.

## 1. The problem

- The host security group allows outbound TCP 443 to any IPv4 address
  (`lib/stacks/vault-host-stack.ts`: `addEgressRule(ec2.Peer.anyIpv4(),
  ec2.Port.tcp(443), ...)`; `allowAllOutbound: false`).
- The hosts sit in public subnets, two AZs (`VAULT_HOST_AZS = ['a', 'b']`),
  no NAT (`natGateways: 0`), and the launch template gives each a public
  IP (`associatePublicIpAddress: true`, `lib/stacks/vault-release-stack.ts`,
  in every release's template). The stack is deployed in two accounts,
  prod and staging.
- The DNS Firewall (`vaultHostDnsAllowlist`, `lib/vault/egress.ts`)
  filters names, not IP literals. A compromised parent can open 443 to any
  IPv4 address and send what it holds: the instance role's credentials
  (IMDS; hop limit 1 does not stop the parent, which runs on the host) and
  what the role can read.
- **The shared AWS regional endpoints are a second exit.** They serve every
  account. A parent holding the attacker's own AWS keys can call
  `sqs.us-east-1.amazonaws.com` by its honest name and write into the
  attacker's account. A name filter cannot see that, so the AWS services
  need a path that checks the account (§4) and the credentials need to be
  tied to the VPC (§5).
- VAULT-RELEASES §8.4 control 3 reads as if the route were closed. It is
  not. The enclave is not affected (its only path is the forwarder, which
  resolves exact allowlisted names itself); the exposure is the parent
  process and anything else on the host.

## 2. The destinations

Read from code. **Not yet checked against the VPC flow logs or the
Resolver query logs** (`/vettid-org/<stage>/vault-flow-logs`,
`/vettid-org/<stage>/vault-dns`; one month retention); that is step 0 of
§10.

**The enclave, through the parent's forwarder** (`parent.DefaultAllow`,
port 443 only, exact names, `forwarder.handle`): the relay, KMS,
`android.googleapis.com`, both push gateways (`PushHosts`: the parent
carries both, the DNS Firewall answers the stage's only), both
recovery-counter bucket hosts (`CounterHosts`, S3 virtual-hosted names)
and `calls.staging.vettid.org` (`CallsHosts`, staging only).

**The parent (AWS SDK v2, `parent/aws.go`):** SQS, DynamoDB (`dynamodb`,
and the account endpoint `<account>.ddb`), S3 (`s3`, the data bucket's
virtual host), SSM (`ssm`, read at boot by `vault-host-config`).

**The agents:** `ssmmessages`, `ec2messages` (with `ssm`: Run Command),
`logs`, `monitoring` (CloudWatch agent), `autoscaling` (lifecycle hook
completion).

**Not port 443, and not filtered by the security group:** IMDS, the VPC
DNS resolver, and Amazon Time Sync (169.254.169.123; assumed, as chrony's
default). These are link-local or VPC-local and keep working.

**Which route each name takes in this design** (one function, §3.3):

| Route | Names |
|---|---|
| `proxy` (the only names that leave AWS) | the relay, the stage's push gateway, `calls.staging.vettid.org` (staging), `android.googleapis.com` |
| `endpoint` (interface endpoint, private DNS) | `kms`, `sqs`, `ssm`, `ssmmessages` and `ec2messages` (only if they enforce the account, §4), `logs`, `monitoring`, `autoscaling` |
| `gateway` (gateway endpoint, by route) | `s3`, the data bucket's host, the counter bucket's host, `dynamodb`, the account endpoint |
| `vpc` | `*.ec2.internal` |

## 3. The design in one page

1. The hosts' default route points at a **proxy** in their AZ (a
   transparent SNI proxy, §6). Only four names use it.
2. S3 and DynamoDB use **gateway endpoints** (which get a principal
   condition); the other AWS services use **interface endpoints** with
   private DNS and an endpoint policy that limits them to this account (§4).
   The owner decided (decision 5) that SSM messaging comes off the hosts, with
   no Run Command, if account enforcement cannot be proved.
3. The **host role has an explicit Deny** unless the request comes from the
   host VPC (§5). A stolen credential works nowhere else, except any action-specific carve-out recorded in the residual (§5.1).
4. The route, plus no public IP, is what closes the path (§7). The host
   security group stays open to TCP 443, for good.
5. **Prerequisite:** the relay and the push gateway limit per source
   address, sized per host. Once all of an AZ's hosts share one address,
   they share the limits. That is a relay change with its own card (§5.4).

### 3.1 Why transparent, not an explicit proxy

An explicit forward proxy needs every client to be told to use it,
including the parent's forwarder (a `net.Dialer` that would have to do an
HTTP CONNECT: a parent code change, and the parent is built once for every
channel, so it rides a release). Transparent needs no client change. The
price is that the host security group cannot be tightened: a security
group rule matches the packet's destination, not the next hop, so the
group keeps admitting TCP 443 to any address (§7). What closes the path is
the route table and the absence of a public IP. A NAT gateway cannot
filter by name; AWS Network Firewall can filter by SNI but costs about
$0.395 per endpoint-hour (about $288/month per endpoint, price to be
rechecked).

### 3.2 Software

- **HAProxy** (TCP mode, SNI ACLs, `server-template` backends). One config
  of a few dozen lines, one process, no TLS keys on the box, a long-reviewed
  code base.
- **Envoy** (`tls_inspector`, `sni_dynamic_forward_proxy`): the same
  features with a much larger surface.
- **Squid** (SslBump `peek`/`splice`): built for HTTP; the largest surface.

Recommendation: **HAProxy**, with Envoy as the fallback if a rule in §6
cannot be proved in staging.

### 3.3 One allowlist source

`vaultHostDnsAllowlist(config, vault)` stays the DNS Firewall's list, and
the proxy list, the endpoint list and the gateway list are all derived from
it: each name is tagged `proxy`, `endpoint`, `gateway` or `vpc` in the one
function, and a unit test checks that every name has exactly one route.
All lists are snapshot-tested; a change is a security review item. **A
named test holds the names the enclave reaches to vettid-vault's
`DefaultAllow`** (a copy of its names kept in this repository, in the
pattern of the vault tests that hold `CounterHosts` and `CallsHosts` to the
channel files). The `*.ec2.internal` wildcard stays on the DNS Firewall
list only, never in the proxy's.

The DNS Firewall keeps its fail-closed block-all. Its
`TRUST_REDIRECTION_DOMAIN` setting means a CNAME target of an allowed name
is trusted without being listed; that stays (the relay and AWS names are
CNAME chains), and it is a trust in the DNS of names we already allow, no
wider.

## 4. AWS services: interface endpoints with account-limited policies

Interface endpoints for SQS, SSM, ssmmessages, ec2messages, logs,
monitoring, autoscaling and KMS, in both AZs, **private DNS on**, so the
names the SDK and the agents already use resolve to the endpoints'
addresses inside the VPC and the traffic never reaches the proxy. Private
DNS applies **VPC-wide**, so it also applies to the proxies (§6.6).

**Endpoint policy.** Each endpoint's policy allows its actions only where
the request is this account's:

- `aws:PrincipalAccount` equal to this account (stops a request signed with
  an attacker's keys), and
- `aws:ResourceAccount` equal to this account where the service evaluates
  it (stops our own role from being used on someone else's queue, log
  group or key that has granted it access).

Which services honor endpoint policies and each key is **checked, not
assumed**: from the AWS documentation before the build and by test in
staging. The tests use fixtures that are otherwise authorized: a foreign
principal that a resource policy admits, and our role on a foreign
resource that admits it; both must be refused at the endpoint. Actions
with no resource of ours to compare, `cloudwatch:PutMetricData`,
`sqs:ListQueues` and `sqs:CreateQueue`, are named in the tests and use
`PrincipalAccount` alone.

**`ssmmessages` and `ec2messages` are not an "accept the residual" case.**
They must enforce `aws:PrincipalAccount`, **proved in staging with a
foreign hybrid activation** (a managed node registered by another account
must be refused at our endpoint), or they come off the hosts. Without
them there is no Run Command on the hosts (the `ssm` endpoint stays for
the boot parameters); that is an owner question (§14). `ec2messages` gets
an endpoint only if the deployed agent still calls it (remove it and run a
command).

**KMS.** VAULT-RELEASES §8.4 says an interface endpoint "adds no
security". With the endpoint policy it does: it limits the destination
account, and it does so **without a key-policy condition**. Check 7 limits
conditions in the *key policy* (`aws:SourceVpce` is not allowed there), and
an endpoint policy is a different document, so check 7 is unaffected. The
enclave's TLS against the pinned roots still ends in the enclave; the
endpoint serves the same name with an Amazon certificate, which the roots
accept (the spec's own reasoning). The endpoint must pass the attested
`Decrypt` and `GenerateDataKey` calls: **proved in staging**.

**The gateway endpoints.** The S3 and DynamoDB gateway endpoints'
policies today are `AnyPrincipal` with `aws:ResourceAccount` only
(`lib/stacks/vault-host-stack.ts`). A foreign principal that a bucket or
table policy admits in this account would pass. Add `aws:PrincipalAccount`
equal to this account, and verify the denials with otherwise-authorized
fixtures, as above. (Both conditions together: a request must be our
principal on our resource.)

Cost: 8 endpoints x 2 AZs x about $7.30 = **about $117 per account per
month**, plus $0.01/GB processed.

## 5. The role condition, and the relay's limits

### 5.1 The Deny

An explicit Deny on the host role (`vettid-org-vault-host`,
`VAULT_ROLE_NAMES.host`), as a **managed policy** that the host stack
attaches to the role (not a permission boundary, which would limit the
role's allows instead of adding a deny, and is harder to read):

- All actions, all resources, `StringNotEquals` `aws:SourceVpc` = the host
  VPC id. A request through the VPC's interface or gateway endpoint carries
  the key; a request over the internet does not, so it is denied, and a
  stolen credential is useless elsewhere.
- **No `aws:ViaAWSService` exemption**, because none is needed: the data
  bucket is SSE-S3 (`BucketEncryption.S3_MANAGED`), the DynamoDB tables use
  the owned key and the queues are SQS-managed (`lib/stacks/vault-stack.ts`),
  so no AWS service calls KMS on the role's behalf. Step 0 re-reads the
  live encryption settings; if SSE-KMS turns up, the exemption goes in
  with that finding.
- **Fallback where a service does not populate `aws:SourceVpc`:** an
  **action-specific** exception, a `NotAction` carve-out for those
  actions only, recorded in §12 as a residual with its effect on the
  off-VPC guarantee: for those actions the credentials work from
  anywhere, so the guarantee of §5.1 does not hold for them, and the list
  is short and named. `aws:EC2InstanceSourceVPC` (the VPC the credentials
  were issued in) compared with `aws:SourceVpc` is **not** a fallback: when
  the request has no source VPC the comparison cannot recover it, so it
  would not close that case. Which actions, if any, need the exception is
  read from the staging test below.
- It goes on the role, not the release key policies (check 7).
- It is the **last** step of the rollout (§10): endpoints first, then
  verify, then the Deny.

**Proved in staging, in pairs.** In-VPC success: attested KMS through the
endpoint, S3 and DynamoDB through the gateway endpoints, SQS, logs and
metrics, Auto Scaling, and the SSM agent's `ssm`, `ssmmessages` and
`ec2messages` calls (a Run Command). Paired with an **outside-VPC
denial**: a disposable staging role with the same managed policy, used from
outside the VPC, must get `AccessDenied` on each.

**A CloudTrail alert** (the stack has the rules) on `DetachRolePolicy`,
`CreatePolicyVersion`, `SetDefaultPolicyVersion` or `DeletePolicy` for the
Deny policy, and on any change to the host role's policies.

### 5.2 The proxies' addresses

Each proxy has an **Elastic IP on its persistent ENI** (§8.1) and the
proxy's upstream connections leave by it (§6.5). So the relay, the push
gateway and the calls issuer see two stable addresses per account (four
across prod and staging, because **staging shares the production relay**).

### 5.3 What the relay and the push gateway limit per address

From RELAY-PROTOCOL §7.2 and `lib/stacks/relay-stack.ts`:

| What | Key | Default | Where |
|---|---|---|---|
| WAF rate rule (`RELAY_WAF_RATE_LIMIT`) | address | 60,000 requests per 300 s (twice the flood guard) | relay stack, load balancer web ACL |
| Flood guard (limit 1) | network | 100/s, burst 300 | every `/v1` request, first, before anything is parsed |
| New mailboxes (limit 3) | network | 1/s, burst 30 | registrations that create a mailbox, and rotations |
| Claim fetches (limit 5) | network | 1/s, burst 10 | `GET /v1/claim/{id}` |
| WebSocket sessions (limits 8, 9) | network, per relay process | 1,024 (second sessions of a mailbox), 2,000 ceiling | upgrades |
| Stored bytes (limit 11) | network ceiling, relay-wide | 768 KiB/s, burst 8 MiB | deposits and claims |
| Blob bytes (limit 12) | network ceiling, relay-wide | 8 MiB/s, burst 256 MiB | blob uploads and downloads |
| Parked collectors (limit 6) | mailbox | 4 | long-polls and sockets |

Push gateway (PUSH-GATEWAY §8): per source address, registrations 30 a
minute and wakes 6,000 a minute ("vault hosts carry many vaults behind one
address"), applied before the signature check.

**These are sized per host.** The relay stack's comment: a host of 900
vaults sends 36 requests a second idle and about 81 at a message a minute
per vault (18% and 41% of the WAF limit), and the flood guard's 100/s is
sized for hosts of that size. With one address per AZ, every host in the AZ
shares one flood guard, one new-mailbox budget, one set of WebSocket
ceilings and one byte budget; at the scaler's cap of 6 instances in total
(3 per AZ), three busy hosts are 108 to 243 requests a second against a
guard of 100, and unlocks after a relay deploy come in a burst. A shared
limit refuses a known host because of another host.

### 5.4 The fix: a prerequisite of the first route flip

It is a **relay change** (and a push-gateway one for the wake limit), with
its own card, a RELAY-PROTOCOL erratum and a review. It is not part of the
CDK change here, and it is ordered **before the first route flip, staging
included**, because staging's hosts use the production relay.

- **Option 1 (recommended): a configured list of the proxies' addresses
  with separately sized budgets.** The relay reads the list (an
  environment value written from the host stack's Elastic IPs) and gives
  those networks their own limits, sized as N hosts of the projected size
  (flood guard, new mailboxes, WebSocket ceilings, byte budgets), instead
  of one host's. The flood guard has to work before anything is parsed, so
  it can only key on the network; that is why Option 1 and not Option 2.
- **Option 2: key the limits per authenticated host or key** instead of
  per address. Right in principle, but the flood guard and limits 3, 5, 11
  and 12's network ceiling run before or without authentication, so it
  would leave those pre-auth limits as they are and is a larger rewrite.
- **WAF:** a **separate, higher rate-based rule scoped to those addresses**
  (a scope-down statement on an IP set), and the general rule scoped to
  everything else. **Not a terminating Allow**: an Allow stops evaluation
  and would skip every later rule.
- The push gateway's wakes limit (6,000 a minute per address) is read
  against the same sizing and raised for the same addresses.
- **Owner question** (§14): which option, and the card.

## 6. The proxy

### 6.1 Rules

- TCP 443 only, accepted from the host subnets only.
- **Check the SNI before any resolution.** Accept a connection only if its
  SNI is on the list, exact match (case-folded), else reject. A ClientHello
  with no SNI, an IP-literal SNI or a malformed ClientHello is rejected.
- **Wait for the whole ClientHello.** A modern Go client's ClientHello
  with post-quantum key shares is larger than one TCP segment. HAProxy
  waits for the data a rule needs until `inspect-delay` ends, and a
  connection that has not shown an allowed SNI by then is rejected. Proved
  in staging with a Go client (the parent's own TLS stack) and a hand-split
  ClientHello.
- **`server-template` backends with `option redispatch`**, one template
  per name (not one server per name): a name with several addresses gets
  several slots, a failed slot is retried on another. Resolver section is
  the VPC resolver, IPv4 only, `init-addr none`: if the name does not
  resolve, the connection is rejected. Never `do-resolve` + `set-dst`
  with a fall-through to the client's destination: the proxy never uses
  the client's destination. The backend is chosen by a map from the SNI.
- No TLS termination: it splices. No MASQUERADE or NAT anywhere.

### 6.2 The kernel path, exactly

`net.ipv4.ip_forward=0`: nothing is forwarded. One `inet` nftables table
(so IPv6 is covered by the same rules; the VPC has no IPv6, and the table
drops it), loaded by a unit that HAProxy `Requires`:

- **prerouting (nat):** `iifname "<persistent interface>" tcp dport 443
  redirect to :8443` (REDIRECT, not TPROXY). The interface is matched by
  **`iifname`, a string**, not `iif`, because the ENI attaches after boot.
  HAProxy binds **0.0.0.0:8443** for the same reason.
- **input:** policy drop; `ct state established,related accept`; accept
  tcp 8443 on that interface from the host subnets only (and, **for the
  pre-flip canary test only**, from the canary subnet's exact CIDR, removed
  after cutover, §10); loopback.
- **output:** policy drop, in exactly this order:
  1. `ct state established,related accept`
  2. **DNS and time, keyed on the destination for every user**: UDP and
     TCP to 10.45.0.2 (this VPC's resolver) port 53, and UDP to
     169.254.169.123 port 123. On Amazon Linux 2023 the daemons run as
     other users (`systemd-resolved` forwards as `systemd-resolve`,
     `chronyd` as `chrony`), so a rule keyed on `haproxy`, `root` and the
     agent would miss them. `haproxy` keeps its own explicit DNS rule as
     well. The daemon users are **verified on the baked image**.
  3. `meta skuid haproxy ct state new ip daddr @private drop`, where
     `@private` is 0.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8,
     169.254.0.0/16 (link-local, IMDS included, stays denied to
     `haproxy`), 172.16.0.0/12, 192.168.0.0/16, 198.18.0.0/15,
     224.0.0.0/4 and 240.0.0.0/4. **It sits above the loopback accept**, so
     `haproxy` cannot reach 127/8 either.
  4. loopback accept (for the other users)
  5. `meta skuid haproxy tcp dport 443 accept`
  6. the agent's user to the `logs` and `monitoring` endpoint addresses
     (the host subnets) on tcp 443
  7. **IMDS** 169.254.169.254 tcp 80 for `root` and the agent's user only
  8. DHCP renewal (udp 67/68): likely unneeded, since systemd-networkd
     uses packet sockets that nftables' output hook does not see; **kept
     if the baked image shows it is needed, otherwise dropped**
  9. everything else drops.

  Root needs IMDS because `ec2-net-utils` reads it to write the policy
  routing of the hot-plugged ENI, and the agent needs instance
  credentials from it. `haproxy` has neither.

- **forward:** policy drop. An `ip6` drop-all.

**Verified on the final rules** (staging): backend DNS resolves, and a
log line and a metric arrive, on a **cold start** and **after a credential
refresh**, since both need IMDS and DNS under the output chain above.

**Fail closed:** with the listener down the REDIRECT answers with a reset;
with the rules missing, `ip_forward=0` and the default drops discard the
packets. A canary checks the ruleset's presence (§8.2).

Optional: a **reset for `ct state invalid` packets** on the persistent
interface (`reject with tcp reset`), so flows broken by a move end quickly
instead of hanging (§10, §8.4).

Source/destination check is **off on the persistent ENI, set in CDK**
(`CfnNetworkInterface` `sourceDestCheck: false`). **Policy routing for
replies:** the persistent ENI is a secondary interface; replies must leave
by it. Amazon Linux 2023's `ec2-net-utils` writes the per-interface rules
and tables; confirmed on the baked image in staging, with explicit
`ip rule` lines as the fallback.

### 6.3 ECH and shared fronts: an owner decision

The proxy sees only the outer SNI. A compromised parent that sends an
encrypted ClientHello with an allowed outer name is connected to that
allowed name's own server, because the proxy picks the destination; ECH
opens no new exit to a different server. The open point is a **shared
front** (a server that serves many tenants behind one name): there, what
the inner name selects is the front's business, not ours. Two ways, and
the owner chooses:

- **(A) Refuse the ECH extension (`0xfe0d`)** at the proxy, **proved as a
  release criterion for the pinned HAProxy version** (a payload regex on
  random key-share bytes would false-positive; a clean parser test is
  needed). If it cannot be proved, (A) is not available.
- **(B) The owner's recorded acceptance of the shared-front residual** (§12),
  with the way to confine it: a controlled origin (a VettID mirror of the
  Google status list).

Both reviewers accepted dropping the refusal for the reason above;
Recommendation: **(B)**, recorded in the §8.4 text.

### 6.4 Timeouts and capacity

- The relay's streams are long-lived. `timeout tunnel` is set **above the
  relay's HTTP/2 keepalive interval** (not read here; measured in step 0,
  set with margin), with `clitcpka` and `srvtcpka`, and half-close honored
  (`timeout client-fin`, `timeout server-fin`).
- Size from the scaler's caps: at most 6 instances in total and about 16
  relay connections each (the parent's own bound), so a few hundred
  connections. `maxconn` 4096, `nf_conntrack_max` sized to match, an alarm
  on conntrack use.
- Instance: t4g.small in **standard** credit mode (unlimited mode bills
  surplus credits silently), with alarms on the credit balance and
  network use; c7g.medium (about $26/month) if step 0's byte rate needs it.

### 6.5 The source address

Each backend carries `source <persistent ENI address>`, and the policy
routing of §6.2 sends that source out by the persistent ENI, so the
upstream connections leave by its **Elastic IP**. HAProxy starts at boot with
`ip_nonlocal_bind=1` (§8.4), so the source address is accepted before the
ENI is attached; until the ENI is there, the REDIRECT has no interface to
match and the path is closed. The **primary interface needs no
public IP**. **Verified in staging:** the address the relay observes is the
EIP, after a replacement and during maintenance (§8.4).

### 6.6 The proxy's own telemetry

Private DNS (§4) resolves `logs` and `monitoring` to the interface
endpoints for the proxy too, so its CloudWatch agent's traffic goes there,
not out by the internet. So:

- the **proxy security group is admitted on the `logs` and `monitoring`
  endpoints only** (their groups admit the host group and the proxy group;
  the other six admit the host group alone), with the proxy role's actions
  scoped to its own log streams and `PutMetricData` (§6.8);
- an nftables output accept for the **agent's own user** (the CloudWatch
  agent runs as a dedicated non-root user on the proxy image, not the
  template's `root`) to the host subnets' addresses on 443, where the
  endpoint ENIs are;
- **receipt is verified from each proxy** (a log line and a metric arrive)
  after private DNS is enabled and **before replacement is armed**: a
  proxy that cannot report looks dead to the alarm.

### 6.7 Logs

A new log group, `/vettid-org/<stage>/vault-egress-proxy`, one month. It
records each refusal (time, reason: not listed, no SNI, private address,
timeout) and each allowed connection (name, time, bytes). The SNI is a
client-supplied string: it is **cut to 100 characters and escaped** (JSON
conversion) before it is written, and the refusal log is rate-limited
(journald `RateLimit`, plus a counter metric that keeps counting past the
cap). No client data, no payload. **No existing log, table or output
changes.** The VPC flow logs cover the whole VPC and will show the new
flows; the owner is asked before any existing log changes (§14).

### 6.8 Hardening and roles

- HAProxy: `chroot` to an empty directory, non-root, high port. systemd:
  `NoNewPrivileges`, `ProtectSystem=strict`, `SystemCallFilter=@system-service`,
  a private `/tmp`.
- IMDSv2 required, hop limit 1. Encrypted root volume. Minimal baked image
  (Image Builder, nothing downloaded at boot): HAProxy, nftables, the
  CloudWatch agent. **No SSH, no key pair, no SSM agent on the proxies:**
  repair is replacement, debugging is the log group.
- The proxy's egress is the persistent ENI: TCP 443 to anywhere (it is the
  exit) and DNS to the VPC resolver.
- **Roles:** one **per AZ**, inline policies only (never
  `AmazonSSMManagedInstanceCore`, which reads every SSM parameter): its own
  log streams (the ARN of the AZ's stream prefix) and `PutMetricData`
  (namespace-conditioned). **No EC2 permissions at all** (§8.1).
- **A new target:** a parser bug in HAProxy that lets a ClientHello
  through gives an open 443 from the proxy, no worse than today. It cannot
  reach the VPC or IMDS (§6.2), and its role holds only logs and metrics.

## 7. The security group stays open, and the route closes the path

A security group matches the packet's destination address, not its next
hop: a packet to a public address is admitted by the existing TCP 443 rule
whether the route sends it to an internet gateway or to the proxy. So the
host group keeps `443 to 0.0.0.0/0` **permanently**, and §8.4 control 4
must say that the route, not the group, bounds the destination.

What closes the path, asserted by a CDK test on the host route tables
(exactly this set, nothing else):

- `local`;
- the two gateway-endpoint prefix lists (S3 and DynamoDB);
- `0.0.0.0/0` to the **same-AZ proxy ENI**;
- no internet gateway, no NAT gateway, no peering connection, no virtual
  private gateway, no transit gateway;
- no IPv6 CIDR on the VPC or the subnets, and no egress-only internet
  gateway;
- `mapPublicIpOnLaunch` false on the host subnets and
  `associatePublicIpAddress` false in the launch templates (§10, step 3).

The same test asserts that the host security group has no inbound rule,
that the interface endpoints **sit in the host subnets** (so their
addresses are inside the CIDRs the proxy's agent rule names, §6.2), that the
endpoints' groups admit 443 from the host group, **that
the `logs` and `monitoring` endpoints' groups also admit the proxy group
and no other endpoint does**, and that the **proxy subnets' route table
has no gateway-endpoint routes** (the proxies resolve only their four
names). **The test is staged, or parameterized by a stage**, so the intermediate
deploys pass without weakening the final assertion: before §10 step 6 the
host launch templates and `mapPublicIpOnLaunch` are allowed to keep public
IPs and the test says so explicitly; from step 6 the assertions above hold
with no exception, and the test fails if the stage constant is left at
"intermediate" after the final deploy. The route assertions apply from the
flip on.

A CloudTrail rule (the stack has them) raises an alert on any
`CreateRoute`, `ReplaceRoute`, `DeleteRoute`, `AssociateRouteTable` or
`CreateInternetGateway` in the vault accounts not made by the stack's
deploy role.

## 8. Availability and repair

### 8.1 One proxy per AZ, fixed route, a reconciler

Each AZ has an Auto Scaling group of min 1, max 1 and a **persistent
ENI** (in a small proxy subnet) carrying the Elastic IP and serving as the
route target. The route is static in CDK (testable, §7); only the instance
behind the ENI changes. A **reconciler Lambda** handles replacement; the
proxy role holds no EC2 rights (attaching an ENI needs the EC2 API, which
the DNS allowlist blocks, and IAM authorizes both the ENI and the instance).

The Lambda, on the group's **launch lifecycle event** (a launch, not an
operator's handoff: §8.4 says how they are told apart):

1. takes the **instance id from the event** and checks that the instance's
   `aws:autoscaling:groupName` tag is this AZ's proxy group;
2. if the ENI is attached to another instance, **force-detaches it only
   when that holder is not the group's in-service instance**;
3. attaches the ENI at device index 1;
4. **waits** for the completion gate (§8.2), inside one invocation,
   polling `cloudwatch:GetMetricData` every 15 s for up to about 5 minutes,
   sending lifecycle heartbeats;
5. completes the lifecycle action with CONTINUE when the gate is met.

**The hook's default result is ABANDON, with a timeout**: a proxy that
never proves itself is terminated, and the group launches another. The
loop is **bounded by the churn limit**: after 3 abandons or replacements
per AZ in an hour (read from `DescribeScalingActivities`) the reconciler
suspends the group's launch process and raises an alarm. **Two rules:**
it never acts on both AZs at once, and it **never suspends launches while
the group has no in-service instance** (it would leave the AZ with no
proxy and no way to get one; it alarms and waits for an operator
instead).

Its role, per AZ or by tag condition: `ec2:AttachNetworkInterface` and
`ec2:DetachNetworkInterface` scoped to the ENI's ARN and to instances with
the proxy tag; only `ec2:DescribeInstances` and
`ec2:DescribeNetworkInterfaces`; `autoscaling:CompleteLifecycleAction`,
`RecordLifecycleActionHeartbeat`, `DescribeAutoScalingGroups`,
`DescribeScalingActivities`, `SuspendProcesses`,
`TerminateInstanceInAutoScalingGroup` on the two groups;
`cloudwatch:GetMetricData`. It runs outside the host VPC, with its own log
group and an error alarm.

### 8.2 The canary, and the gates

A check made by the proxy against its own listener cannot tell whether the
hosts' path works. So:

- **A canary host in each AZ**, a small instance (t4g.nano) in the host
  subnet, on the host route table and with the host security group, no
  public IP, **not** the host role (its own role: `PutMetricData` only, by
  namespace). Once a minute it does, as one probe: a **real HTTPS request
  through the actual route** to an allowed name (one with a harmless GET,
  chosen at build) with the expected result; a request with an **unlisted
  SNI to a public IP literal**, which must be refused by the proxy itself
  (testing the proxy's refusal, not only the DNS Firewall); and an unlisted
  name, which the DNS Firewall refuses. It writes `EgressCanary` (result per
  check) and its own `EgressCanaryHeartbeat` per AZ through the
  `monitoring` endpoint. About $3 a month each.
- **Proxy-local checks** (on the proxy, once a minute, written as
  `EgressProxyLocal` with the instance id): the HAProxy process and its
  listener, the ruleset, `ip_forward=0`, the persistent interface **and its
  address**, the policy-routing rule, and **root's IMDS reachability** (the
  output chain of §6.2 must not have cut it).
- **The completion gate** (which the reconciler uses, in each case):

| Case | The launch completes when |
|---|---|
| The AZ's canary host is healthy (its heartbeat fresh) | the proxy-local checks pass **and** the canary host's expected HTTPS result succeeds on a probe made **after the attachment**; **both signals come from the same probe**: the canary logs the probe's **source port** and time, the proxy logs the connection's source address, port and time, and the two are matched on source port within a short time window, with the instance id. An accepted connection alone is **not** enough: a connection can be accepted and still fail upstream |
| **Crash recovery only:** the canary host is itself unhealthy (heartbeat stale) | the proxy-local checks pass, and an alarm is raised that the independent check was not available |
| **Crash recovery only:** the canary host is healthy but its target fails **through the other AZ too** (an upstream outage, not this proxy) | treated as upstream: the proxy-local gate, with an alarm |

**The local-only fallback is scoped to crash recovery, and it is a
trade-off:** after a crash an AZ with no proxy has no relay path at all, so
a launch completes on the local checks rather than leaving the AZ without
one, accepting that the client path was not independently proved. **A
planned handoff never uses it** (§8.4).

- **The replacement gate** (when the proxy is replaced): only on
  - a **proxy-local failure** (the local checks fail, after
    `Restart=always` has had its chance), or
  - the **proxy heartbeat missing together with a reported canary failure**
    in that AZ.

  **Missing data alone never replaces.** A CloudWatch or monitoring-endpoint
  fault, or a canary-host fault, raises an alarm and replaces nothing. A
  client-path failure with healthy local checks (a route error, an upstream
  outage: the names fail from everywhere) alarms and does not replace. It
  acts on one AZ at a time, under the churn limit.
- Alarms: `vault-egress-proxy-down-<az>` (heartbeat, missing data
  breaching) and `vault-egress-canary-failed-<az>`, separate. Like the
  job-silent alarms, **the proxy-down alarm is in ALARM from the deploy
  until the first heartbeat, by design**, and the deploy note names it.
- Replacement is by a small Lambda that marks the instance unhealthy in
  the group, under the same gates.
- **Prove it on a staging canary route before flipping live routes**: the
  canary needs its own subnet, since route tables attach to subnets (a
  canary host in a subnet whose table points at a staging proxy). **Then
  repeat the check on the real host tables after the cutover.** Test on a
  live instance with a dead HAProxy (stop and mask the unit): resets, the
  heartbeat stops, the alarm fires, replacement and the ENI move follow.

### 8.3 What a dead proxy does, and what stays alive

With b+, KMS, SQS, SSM, logs, metrics and Auto Scaling do **not** depend on
the proxy. A dead proxy takes out only the four names: the relay, push, the
calls issuer and the Google status list.

- The AZ's hosts cannot reach the relay: their vaults are unreachable to
  members and cannot send or receive. The unlock itself (KMS) still works.
- **The host looks healthy:** the heartbeat to DynamoDB uses the gateway
  endpoint and keeps working, the EC2 check passes, and the scaler sees
  live instances. So a proxy outage strands vaults without any host alarm
  today. New: a **host alarm on egress dial failures** (from the parent's
  per-class egress counts and the forwarder's `egress dial failed` log; the
  exact metric the parent emits is checked in vettid-vault before the alarm
  is written, and a small parent change is the fallback), and a RUNBOOK
  line: "relay unreachable from one AZ: check the proxy alarms."
- **Hosts already running are not drained** (a drain locks vaults, worse
  than waiting for the proxy).
- **A host launched during a proxy outage** boots normally: its boot reads
  SSM and the lifecycle completes through the endpoints, so
  `vault-host-config`'s 300 s SSM deadline no longer depends on the proxy.
  It comes up with no relay and joins when the proxy returns.
- Recovery: about 2 to 5 minutes to detect, 1 to 2 minutes to boot and
  attach: **under 10 minutes, unmeasured** (measured in staging). The other
  AZ is not affected.

### 8.4 Patching: a planned handoff

A handoff is a **separate, operator-started maintenance mode**, not a
launch. The operator sets a tag on the AZ's group (and starts the
handoff); the reconciler reads the tag at the launch event: with it, the
launch follows this section; without it, §8.1. The tag expires, so a
forgotten one cannot turn a later crash launch into a handoff.

HAProxy starts at boot with **`net.ipv4.ip_nonlocal_bind=1`** (or
`freebind` on the listener and the backends), so `source <ENI address>` is
accepted before the address is there. "ENI address present" is a **health
check** (§8.2), not a start condition.

Procedure, one AZ at a time, in a quiet hour. **A planned handoff never
uses the alarmed local-only fallback of §8.2**: it moves nothing without
the independent proof, and if the proof is unavailable it restores the old
holder.

1. **Require a fresh canary heartbeat** for the AZ before anything moves.
   If the canary host is not healthy, stop: the handoff does not start.
2. Raise the AZ's group to a temporary max and desired of 2; the new
   instance boots from the new image.
3. The **ENI-independent prechecks** run on the new instance first
   (process, listener, ruleset, `ip_forward`, root's IMDS, the telemetry
   path).
4. The **explicit transfer**: the reconciler detaches the ENI from the old
   instance and attaches it to the new one.
5. The **post-attach checks** of §8.2 (the same-probe gate: the
   independent canary probe through the replacement, matched on source
   port and time).
6. **If the checks fail, or the proof is unavailable** (the canary
   heartbeat went stale, the probe times out), **restore the old holder**:
   move the ENI back to it; it is still running.
7. Only after a **successful independent probe through the replacement**,
   remove the old instance **by id**
   (`TerminateInstanceInAutoScalingGroup` with
   `ShouldDecrementDesiredCapacity`) and return the group to 1.

**Established flows hang at each move** (the new holder has no state for
them), so a handoff, and a rollback, is a short stall of the relay path
for that AZ. The relay-observed address stays the EIP throughout
(verified, §6.5), and no cross-AZ traffic is paid for. **Before
production, exercise one successful handoff and one failed post-attach
check** in staging. If a cross-AZ route flip is ever used instead, the §7
test is parameterized for it and the stack's deploy role makes the change.

## 9. Role details

- **Proxy role (per AZ):** inline only; logs to its stream prefix; metrics
  by namespace; nothing else. No SSM (§6.8). If the owner wants Run Command
  on proxies, the narrow inline set is spelled out then, never
  `GetParameter*`.
- **Reconciler and replacement Lambdas:** §8.1, §8.2.
- **Canary host role:** `PutMetricData` only.
- **Host role:** unchanged except the Deny of §5.1.

## 10. Migration

The host VPC is 10.45.0.0/24 with two /26 host subnets; the other half
holds the new small subnets.

### Two candidates

**(i) Route flip (recommended).** Keep the host subnets. Put the proxies in
two **new** small public subnets (/28, explicit `CfnSubnet`s so the Vpc
construct's CIDR allocation does not move, with `cdk diff` proving no
existing subnet is replaced; **no gateway-endpoint routes on their route
table**, §7). Repoint each host subnet's `0.0.0.0/0` from the internet
gateway to its AZ's persistent ENI. A PUBLIC subnet in CDK adds the
internet route itself, so the stack uses an **escape hatch on the existing
`DefaultRoute`**: same logical id, `GatewayId` out, `NetworkInterfaceId`
in, so it is an **in-place update**. **`cdk diff` must show an in-place
update of that route, not a replacement** (a delete and a create to the
same destination would collide), and the staging deploy confirms it. Hosts
keep their public IPs through the cutover (see "Release templates"). One
host-stack deploy cuts over.

**(ii) New private subnets and a new SSM ref**, one release stack at a
time. More resources, a rollout across every release stack, and the old
hosts are replaced by drain (which locks vaults).

Recommendation: **(i)**. Fewer moving parts, no per-release rollout, no
drain, and no half-moved state. The `vault/host-subnet-ids` ref is read
when each release stack deploys, so under (ii) a mid-rollout state has hosts
on both sides; under (i) none.

**Existing flows.** A route flip moves established connections to a box with
no state for them. They mostly **hang** (conntrack marks the packets
INVALID and drops them) rather than reset, until the peers time out or the
clients' keepalives notice; recovery time is **measured in staging**, and
the cutover is planned for a quiet hour (§14).

### Release templates

`associatePublicIpAddress: true` is in every release's launch template
(`lib/stacks/vault-release-stack.ts`), and each ASG follows the latest
template version. **Public-IP assignment stays on the active templates
through the inspected-route cutover**: a host launched without one could
not use the internet-gateway route if the cutover had to be undone.
**Only after a successful per-AZ host-path check** (§8.2, on the real
tables) are the templates and the subnets' `mapPublicIpOnLaunch` switched.
Then: **track every active release template and ASG version**, redeploy
each release stack with `associatePublicIpAddress: false` **without forcing
a drain** (new template versions apply to new instances only), and
**verify a fresh no-public-IP launch for each active template**. The §7
test checks the final state.

### Order

0. **Read the evidence** (both accounts): the VPC flow logs and the
   Resolver query logs (one month retention, so now), plus application
   canaries, against §2. Also read: the relay's request rate per host
   (§5.3), the KMS key ARNs seen (all in this account?), the relay's
   keepalive interval (§6.4), the live encryption of the data bucket (§5.1),
   and that the S3 and DynamoDB gateway endpoints are on the host route
   tables (and, under (ii), the new ones). Anything unexplained is a
   question before any change.
1. **Allocate the four Elastic IPs first** (two per account), **retained**
   (not deleted with a stack), and **commit their addresses as
   configuration** for the relay change. The relay lives in the production
   account, so it cannot read them by a stack reference.
2. **The relay and push-gateway change of §5.4**, deployed in staging and
   prod, with the budgets **sized for 6 hosts in one AZ** (the scaler's cap
   if all instances were in one AZ), not for 3. The first flip, in staging,
   already sends staging hosts to the production relay from these
   addresses.
3. **The `logs` and `monitoring` interface endpoints with private DNS**,
   before the receipt check; then the staging proxy image, the persistent
   ENIs (with the EIPs), the proxies, the reconciler, the canary hosts and
   their **own canary subnet and route table** (whose exact CIDR is added to
   the proxy's ingress rules, in the security group and the nftables input
   chain, for this test only), the new subnets, the log
   group and the alarms. **Telemetry receipt is verified** (§6.6), and the
   canary and the gates proved on the canary route (§8.2), before anything
   is armed. The hosts' route is unchanged.
4. The other interface endpoints and policies (§4), and the gateway
   endpoints' principal condition. Test them with foreign keys and
   resources.
5. The route flip (i). Verify; **repeat the check from the real host
   subnets on the real host tables**, then remove the canary subnet's
   ingress rule.
6. After the per-AZ host-path check passes: the template and subnet
   public-IP changes, and the fresh-launch verification (above).
7. The role Deny (§5.1). Verify, in pairs.
8. The host security group is **not** touched (§7).
9. Prod, a week later, after the checks pass, in the same order.

**Checks (from a host, staging):**

- every `proxy` name connects; every `endpoint` name resolves to a private
  address and works; every `gateway` name works;
- an IP literal fails; an unlisted name fails; no SNI fails; a split
  ClientHello works; an allowed SNI sent to an arbitrary address reaches
  the real address of that name (by the proxy's log); **the relay sees the
  proxy's EIP**;
- foreign keys and foreign resources are refused at each endpoint (§4);
- Run Command (if kept), CloudWatch logs and metrics, the lifecycle hook,
  SQS, KMS (attested unlock) and DynamoDB/S3 work with the Deny on, and
  the disposable role is refused outside the VPC;
- a vault unlock and a relay round trip work;
- the `android.googleapis.com` test (§12);
- the dead-HAProxy test and the proxy-replacement test (§8).

### Rollback, and the emergency reopening

These are two different things and are not mixed.

- **Rollback** returns to the previous working state **with the inspected
  path kept**: fix or replace the proxy, move the ENI back (§8.4), or point
  the AZ's route at the other AZ's proxy. The Deny is lifted separately, by
  an IAM administrator, if it ever blocks recovery.
- **Emergency reopening** of unrestricted egress is a separate,
  time-limited change: a reviewed commit that restores the internet-gateway
  route with an expiry date, a reminder and an alarm until it is reverted.
  **It cannot recover hosts that have lost their public IPs**: hosts
  launched after the template change have none, so the internet-gateway
  route does nothing for them. That is one more reason the emergency path
  is the exception.

## 11. Cost

Approximate us-east-1 on-demand prices, to be rechecked when the build
starts. Per account per month:

| Item | Cost |
|---|---|
| 8 interface endpoints x 2 AZs | about $117 (plus $0.01/GB: $117 to $150) |
| 2 x t4g.small proxies | $24.50 |
| 2 x Elastic IP on the persistent ENIs | $7.30 |
| 2 x t4g.nano canary hosts | about $6 |
| Volumes, log group, alarms, Lambdas | a few dollars |
| **Total** | **about $160 to $195** |
| Hosts without a public IPv4 (as they turn over) | saves $3.65 per host |

Both accounts: about $320 to $390 a month (a primary interface with no
public IP saves the $7.30 that 0.2.0 counted). The proxy adds no per-GB
charge of its own. The relay-side change of §5.4 has its own card.

## 12. The residual, stated honestly

SNI filtering limits **names, not tenants.** After b+:

- A compromised parent can still reach every name that is allowed, and
  what is served there. **Credentials are useless outside the VPC (§5),
  but data can still leave by the relay or by Google.**
  - **The relay and the push gateway** accept any VettID account: a
    compromised parent has **a full-rate channel to anyone with a VettID
    account**, at the limits of §5.3. They are VettID's own services and
    end-to-end encrypted, but the channel exists.
  - **`android.googleapis.com`** is a Google front end and may serve other
    Google services by the request's `:authority` or path, which a
    pass-through proxy cannot see. A **staging test** sends the allowed
    SNI with another Google API's host as the authority. A *negative*
    result **cannot establish tenant confinement**: it says only that this
    request failed today. Only **a controlled origin**, a VettID mirror of
    the status list under our own name, confines it; if the test is
    positive, the mirror is the fix. **The mirror is approved whatever the
    test shows** (decision 9, §14): the Google destination is **interim**, and
    after the mirror ships the Google name leaves the proxy list.
  - **`calls`** (CloudFront in front of the calling service, staging only)
    is low.
  - **HTTP/2 connection coalescing** (a client reusing a connection for
    another name on the same certificate) cannot be seen without TLS
    termination, which this design does not do.
  - **ECH and shared fronts** (§6.3): refused as a release criterion, or
    accepted by the owner and recorded.
- **Queue-policy exfiltration.** The host role holds `sqs:CreateQueue` and
  `sqs:SetQueueAttributes` (`lib/stacks/vault-stack.ts`), and **today the
  parent creates its queues** (`parent/aws.go`, `CreateQueue` with the
  policy attribute from the published `vault/control-queue-policy`). A
  compromised parent can write a queue policy, from inside the VPC, that
  grants the attacker's account `GetQueueAttributes`, with data hidden in
  the policy text; the **outside principal the policy names** then reads the
  attribute from the attacker's account **over the public endpoint**, which
  neither the endpoint policies nor the role Deny see (they limit what our
  role does, not who reads our queue). That is why the control sits on the
  resource side. **The size:** the parent's
  `MaxQueuePolicy` is 20,480 bytes (`parent/queuepolicy.go`), and the
  AWS quota for a queue policy is documented as **8,192 bytes**; the real
  limit is the one AWS enforces, to be confirmed against AWS's current
  documentation when the card is written (this note did not fetch it).
  Either way it is room for data, so the risk stands. (Separately, and not
  this note's to fix: a parent that accepts 20,480 bytes likely exceeds the
  quota, so a long policy fails at SQS; a note for vettid-vault.) Fixes:
  1. **A resource control policy (RCP)** on the vault accounts, denying
     SQS, S3 and KMS access to principals outside a named boundary, **with
     the `aws:PrincipalIsAWSService` exemption** (AWS services act on these
     resources without an org principal). **The boundary is not "the vault
     accounts alone"**: that would break production. The control-queue
     policy (`vaultControlQueuePolicy` in `lib/vault/access.ts`) admits
     `sqs:SendMessage` from `vault.apiAccount`, the member API's account;
     in prod that is 449757308783, a different account from the vault
     account 369484479783 (in staging both are 347272280361), and the table
     and stream resource policies (`VAULT_API_ACCESS` consumers) name the
     same account. The boundary is therefore **derived from
     `access.ts` and the configuration**: each channel's vault account,
     plus its `apiAccount`, plus any principal from another account that a
     key policy or a bucket policy names. **A test holds the boundary to the
     generated policies**: it reads every resource policy the stacks
     produce (queue, tables, stream, key and bucket policies), collects
     every account id other than the vault account, and fails if one is
     not in the boundary. The key is `aws:PrincipalAccount` (or
     `aws:PrincipalOrgPaths` for the right branch); `aws:PrincipalOrgID`
     alone would also admit sibling accounts and is the wide fallback.
     Recommendation: the derived list (vault account, its API account, and
     what the test finds). An organization change in the management
     account: an owner question (§14).
  2. **Move queue-policy setting off the host role** (*a proposed change*:
     the scaler or the stack creates the queues, and the parent only uses
     them): a vettid-vault and stack change, with its own review.
  3. **A CloudTrail alert** on any `CreateQueue` or `SetQueueAttributes`
     carrying a policy that differs from the published one. **This is
     detection, not prevention**: the data has left by the time it fires.
- The AWS endpoints now check the account (§4), but a request that is this
  account's can still do what the role's IAM policy allows: the
  least-privilege question, unchanged.
- The proxy itself is a new target (§6.8): a parser bug gives back an open
  443, which is no worse than today.

What the route closes: direct connections to arbitrary public
destinations. Data can still reach another recipient through the accepted
relay, push and shared-front channels. What this closes: sending the
instance role's credentials, or the account's data, to any server not on
the list, and using the shared AWS endpoints to write into someone else's
account.

## 13. Spec changes

- **VAULT-RELEASES §8.4**: control 3 restated (the DNS Firewall stays);
  a new control for the proxy and the route; a new control for the
  endpoint policies and the role Deny; control 4 corrected (the security
  group keeps 443 to any address and the route is what bounds it); the KMS
  paragraph rewritten (an endpoint policy limits the destination account
  without a key-policy condition, so check 7 is untouched; about $15 a
  month for KMS alone); the "As built" paragraph gets, when built, the proxy, the
  endpoints, the log group and the alarms. The residual (§12) goes in as
  written.
- **RELAY-PROTOCOL §7.2** (erratum, own card): the configured list of the
  proxies' addresses and their sizing (§5.4). **PUSH-GATEWAY §8**: the same
  for the wake limit.
- **VAULT-EGRESS-PLAN (E6, draft 0.3.2).** The egress gateway is built
  **after** this and is reviewed against the tenant residual then.
- **RUNBOOK**: the alarm rows, "relay unreachable from one AZ", the
  patching procedure (§8.4), and the emergency reopening rule.

## 14. Decisions (owner, 2026-12-15, GC #28483)

The owner accepted all ten, **each as recommended**. The questions are kept
with the answer.

1. **Migration (§10):** (i) the route flip or (ii) new private subnets with
   a new ref? **Decided: (i), the route flip.**
2. **The relay's per-address limits (§5.4):** Option 1, a configured list
   of the proxies' addresses with separately sized budgets, or Option 2,
   per-key limits? **Decided: Option 1.** A relay change with its own card,
   erratum and review, ordered before the first flip.
3. **ECH and shared fronts (§6.3):** (A) an ECH refusal proved as a release
   criterion, or (B) the owner's recorded acceptance of the shared-front
   residual? **Decided: (B), accepted and recorded.**
4. **A resource control policy (§12)** denying SQS, S3 and KMS to
   principals outside a boundary, with the `aws:PrincipalIsAWSService`
   exemption? **Decided: yes, with the boundary derived from `access.ts`**
   (each vault account, its `apiAccount`, and what the policies name, held
   by a test), not the vault accounts alone and not the whole
   organization. An organization-level change.
5. **`ssmmessages` and `ec2messages` (§4):** if the foreign-activation test
   shows they do not enforce the account, take them off the hosts?
   **Decided: yes, in advance** (no Run Command on hosts then).
6. **Run Command on the proxies (§6.8):** **Decided: none.** Repair is
   replacement.
7. **Proxy size (§6.4):** **Decided: t4g.small in standard mode** to start,
   c7g.medium if the byte rate needs it.
8. **Logs (§6.7):** one new log group, nothing existing changes.
   A factual question, recorded as: **the owner flagged no reports-server
   reads in the vault accounts (GC #28483); confirm in step 0** before any
   existing log changes.
9. **The Google status list (§12):** **Decided: mirror it under a VettID
   name**, whatever the test shows.
10. **Cutover window (§10):** **Decided: a quiet hour in prod,
    announced.**
