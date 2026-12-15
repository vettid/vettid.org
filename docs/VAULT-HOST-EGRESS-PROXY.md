---
title: VAULT-HOST-EGRESS-PROXY
status: draft (design note for the owner's review; nothing is built)
version: 0.1.0
date: 2026-12-15
owner: Al Liebl (Mesmer)
related:
  - VAULT-RELEASES.md (0.1.38) §8.4 (network and egress; control 3, control 4)
  - VAULT-HOST-PROTOCOL.md §8 (egress connections), §11 (trust)
  - VAULT-EGRESS-PLAN.md (0.3.2, draft) §5.2 (E6: the egress gateway)
  - RUNBOOK.md (alarms; the job-silent convention)
  - vettid.org lib/vault/egress.ts, lib/stacks/vault-host-stack.ts, lib/stacks/vault-release-stack.ts
  - vettid-vault parent/config.go (DefaultAllow), parent/forwarder.go, parent/aws.go, deploy/host/
changelog:
  - 0.1.0: first draft. Owner's choice (b), GC #28445, card #28439. Code
    read 2026-12-15: vettid.org master 7a991ba, vettid-vault origin/main.
    The VPC flow logs were NOT read, and no AWS command was run, so every
    destination below comes from code, not from observed traffic (§2)
---

# VAULT-HOST-EGRESS-PROXY

A plan for closing the vault hosts' outbound port 443 to everything except
named destinations. It is a design note for review: it changes no code.

## 1. The problem

- The host security group allows outbound TCP 443 to any IPv4 address
  (`lib/stacks/vault-host-stack.ts`: `addEgressRule(ec2.Peer.anyIpv4(),
  ec2.Port.tcp(443), ...)`; `allowAllOutbound: false`).
- The hosts sit in public subnets, two AZs (`VAULT_HOST_AZS = ['a', 'b']`),
  no NAT (`natGateways: 0`). The launch template gives each a public IP
  (`associatePublicIpAddress: true` in `lib/stacks/vault-release-stack.ts`).
  The same stack is deployed in two accounts, prod and staging.
- The DNS Firewall (`vaultHostDnsAllowlist` in `lib/vault/egress.ts`)
  filters names. It does not see an IP literal. A compromised parent can
  open a TCP 443 connection to any IPv4 address and send what it holds:
  the instance role's credentials (from IMDS; hop limit 1 does not stop
  the parent, which runs on the host) and the account's data, which for a
  vault host means the data bucket's snapshots it can read.
- VAULT-RELEASES §8.4 control 3 reads as if the route were closed. It is
  not. The enclave itself is not affected (its only path is the forwarder,
  which resolves exact allowlisted names itself); the exposure is the
  parent process and anything else on the host.

The target: a host can reach only the allowlisted names, whether it asks
by name or by address.

## 2. The destinations

Read from code. **Not yet checked against the VPC flow logs**
(`/vettid-org/<stage>/vault-flow-logs`); that check is step 0 of §7.

**The enclave, through the parent's forwarder** (`parent.DefaultAllow`,
port 443 only, exact names, `forwarder.handle`):
`<relayHost>` (relay.vettid.org), `kms.us-east-1.amazonaws.com`,
`android.googleapis.com`, both push gateways (`PushHosts`: the parent
carries prod's and staging's, the DNS Firewall answers only the stage's),
both recovery-counter bucket hosts (`CounterHosts`, S3 virtual-hosted
names), and `calls.staging.vettid.org` (`CallsHosts`; the DNS Firewall
admits it in staging only, `callsHost` in `lib/config.ts`).

**The parent itself (AWS SDK v2, `parent/aws.go`):** SQS, DynamoDB
(`dynamodb` and the account endpoint `<account>.ddb`), S3 (`s3` and the
data bucket's virtual host), and SSM (`ssm`, read at boot by
`vault-host-config`). S3 and DynamoDB already travel through the free
gateway endpoints, whose policies admit only this account's resources.

**The agents:** `ssmmessages`, `ec2messages` (with `ssm`, the SSM agent's
Run Command), `logs` and `monitoring` (CloudWatch agent), `autoscaling`
(lifecycle hook completion).

**Not port 443, and not filtered by the security group today:** IMDS
(169.254.169.254, IMDSv2 required), the VPC DNS resolver, and Amazon Time
Sync (169.254.169.123, UDP 123; assumed, as chrony's default on Amazon
Linux). All are link-local or VPC-local and keep working under any design
here. The security group also does not list UDP 53; DNS to the VPC
resolver is not subject to security groups.

The allowlist in `egress.ts` also carries `*.ec2.internal`, which is
VPC-internal and never leaves the VPC.

## 3. Design

### 3.1 Shape: an SNI-filtering proxy pair, one per AZ

One proxy instance per AZ, the only route out of the hosts. Two ways to
attach it.

| | Transparent (route target) | Explicit (forward proxy) |
|---|---|---|
| Hosts | New private subnets, no public IP. Default route 0.0.0.0/0 to the proxy's network interface in the host's AZ, like a NAT instance | Stay in the public subnets. The security group allows 443 only to the proxy's security group and to the gateway-endpoint prefix lists |
| Client changes | None. Every client opens 443 to the address its resolver gave; the proxy receives it | Every client needs a proxy setting: the SDK (`HTTPS_PROXY`), the SSM agent, the CloudWatch agent, and the **parent's forwarder** (its `net.Dialer` would have to do an HTTP CONNECT: a parent code change, and the parent is built once for every channel, so it rides a release) |
| What closes the route | The route table: private subnets have no internet gateway route. The security group can stay as is | The security group, plus nothing else; the hosts still have an internet route and public IPs |
| Public IPs on hosts | None (saves $3.65/month per host) | Still there |
| Proxy sees | The TLS ClientHello (SNI) | The CONNECT line (name and port) as well as the ClientHello if it chooses to look |
| Risks | Needs a DNAT/REDIRECT rule and source/destination check off on the proxy; a change to a host route table reopens the route | Misconfigured client bypasses nothing (the security group blocks it) but simply fails, which makes rollouts brittle |

Recommendation: **transparent.** No client changes, so no parent release,
no agent configuration and no per-release rollout beyond the launch
template; the hosts lose their public IPs; and the forwarder, which is the
enclave's path, is untouched. The explicit design's one advantage is that
the security group enforces it, but the route table is changed by the same
CDK deploy and the same roles as the security group, and the instance role
cannot change either. The transparent design's weakness (the host's
security group stays open to any 443 destination, so only the route
closes it) is stated in §9 and covered by a deploy-time test (§6).

Why not a NAT gateway: it routes but cannot filter by name, so it would
only move the hole. Why not AWS Network Firewall: it can filter by SNI
but costs about $0.395 per endpoint-hour (price to be rechecked) (about $288/month per endpoint,
two endpoints per account) plus data; the proxy pair costs under a tenth
of that.

### 3.2 What the proxy does

- TCP 443 only. Nothing else is accepted from the hosts.
- Reads the TLS ClientHello and its SNI. **Refuses** a connection with no
  SNI, with a malformed ClientHello, or with an SNI that is an IP literal.
- Allows only exact names from the stage's allowlist (§3.3). No wildcards
  except where the DNS Firewall already has one and the proxy needs it
  (none expected).
- **Resolves the name itself.** The destination address the client used
  is ignored. A client that connects to an IP literal with an allowed SNI
  reaches the allowed name's real address or nothing.
- Connects to public addresses only: the proxy refuses a resolution that
  returns any private, loopback, link-local (including 169.254.0.0/16),
  CGNAT or multicast address, so it cannot become a path to the VPC or to
  IMDS.
- **Does not terminate TLS.** It splices bytes. The enclave's TLS against
  pinned roots (D5) and the SDK's own TLS are untouched.
- Its own DNS goes through the same VPC resolver, so the DNS Firewall
  limits what the proxy can resolve too (a second check on the same
  list).
- Changes to the list only by a CDK deploy. No runtime reload API, no
  admin port.

Residual: encrypted ClientHello (ECH) would hide the real name behind a
public one. None of the destinations offers it for our names, and the proxy
refuses a ClientHello that carries the ECH extension (`0xfe0d`) with an
outer name not on the list. Domain fronting inside an allowlisted CDN is
the same as with the DNS Firewall today (§9).

**Software.** Candidates:

- **HAProxy** (TCP mode, `req.ssl_sni` ACLs, `do-resolve`). One config
  file of about 40 lines, one process, a small and old, widely reviewed
  code base, no TLS keys on the box. Resolving by SNI and dialing the
  result is supported (`tcp-request content do-resolve` with `set-dst`),
  as is refusing private ranges with an ACL on the resolved address.
- **Envoy** (`tls_inspector` plus `sni_dynamic_forward_proxy`). Does the
  same, with much more surface (a large binary, an admin interface to
  switch off, dynamic config machinery) for no feature we need.
- **Squid** (SslBump with `peek` and `splice`). Built for HTTP; the TLS
  peek mode works, but it is the largest of the three and its cache and
  ICAP features are surface we do not want.

Recommendation: **HAProxy.** Smallest surface and the easiest to review:
the whole policy is one short file that a snapshot test can pin. The exact
directives (`do-resolve`, `set-dst`, the ACL for private ranges, the
no-SNI rule) are to be proven in the staging build, and a failure of that
proof would send us to Envoy before it sends us to Squid.

### 3.3 One source for the allowlist

`vaultHostDnsAllowlist(config, vault)` stays the DNS Firewall's list. The
proxy's list is derived from the same function in code: the function
gets, for each name, where it travels:

- `proxy`: the relay, KMS, `android.googleapis.com`, the stage's push
  host, the calls host (staging), and (option B, §4) the AWS service names
  that go by proxy;
- `gateway`: S3 and DynamoDB names, including the counter bucket's host
  and the account endpoint. These go through the gateway endpoints by
  route and never reach the proxy. They stay out of the proxy's list on
  purpose: if the endpoint route ever fails, they fail closed rather than
  leave by the internet;
- `vpc`: `*.ec2.internal`.

Both lists come from the one function, both are snapshot-tested, and a
unit test checks that every name in the DNS Firewall list has exactly one
route. A change to either is a security review item, as `egress.ts`
already says. The parent's own `DefaultAllow` stays in vettid-vault; the
existing cross-repo habit (the vault tests that hold `CounterHosts` and
`CallsHosts` to the channel files) is the pattern, and a test in this
repository holds the proxy list to a copy of `DefaultAllow`'s names.

## 4. AWS services: endpoints or the proxy

KMS stays on its public endpoint and goes through the proxy:
VAULT-RELEASES §8.4 says the key policy cannot carry `aws:SourceVpce`, so
an interface endpoint buys no security there.

- **Option A: interface endpoints** for SQS, SSM, ssmmessages,
  ec2messages, logs, monitoring and autoscaling (7). They are VPC-local
  and never touch the proxy. At about $7.30 per endpoint per AZ per month,
  7 endpoints in 2 AZs cost about **$102 per account per month**, plus
  $0.01/GB processed. They would also carry endpoint policies and security
  groups to maintain.
- **Option B: all by name through the proxy.** $0 extra. These names are
  already on the DNS Firewall list; they join the proxy list. One more
  dependency on the proxy: when it is down, Run Command and log shipping
  stop in that AZ too.
- **Option C (hybrid): endpoints for the three SSM names only**
  (`ssm`, `ssmmessages`, `ec2messages`): 3 x 2 x $7.30 = about **$44 per
  account per month**. Run Command, the way we repair a host, keeps
  working while the proxy is down.

Recommendation: **B**, and take C only if the owner wants Run Command to
survive a proxy failure (§9, question 1). Reason: the host is useless
without the relay and KMS, which need the proxy in any case, and an
unhealthy proxy is replaced by the group (§5) faster than an operator
would log in. KMS costs nothing extra in any option.

The proxy list in B: relay, KMS, android.googleapis.com, push, calls
(staging), sqs, ssm, ssmmessages, ec2messages, logs, monitoring,
autoscaling: 11 names in prod, 12 in staging.

One thing to prove in staging, not assumed: that the account endpoint
`<account>.ddb.us-east-1.amazonaws.com` resolves into the DynamoDB prefix
list, so the gateway endpoint route carries it.

## 5. Availability

- One proxy per AZ, each in an Auto Scaling group of min 1, max 1, EC2
  status checks plus a health check of the proxy process (the heartbeat of
  §6). The group's instances come from a baked image (the Image Builder
  pipeline in the build VPC, so nothing is downloaded at boot) with
  HAProxy and the CloudWatch agent only.
- The hosts' route points at a network interface, not an instance. To
  survive replacement, the interface is a **persistent ENI per AZ** (the
  fck-nat pattern): the replacement instance attaches it at boot. The
  proxy role needs `ec2:AttachNetworkInterface` scoped to that one ENI's
  ARN, which is one permission beyond logs and metrics (§6); the
  alternative, a small Lambda that replaces the route on a lifecycle
  event, moves that permission to a function we then own. Recommendation:
  the ENI.
- **If a proxy dies.** The hosts in that AZ lose all outbound 443: relay
  connections drop, KMS and SQS calls fail, Run Command and log shipping
  stop (under B). The vaults on those hosts stop being reachable and
  cannot unlock or reconnect until the replacement is up. Replacement:
  about 2 to 5 minutes for the status check to fail and the group to act,
  then 1 to 2 minutes to boot the baked image and attach the ENI; call it
  **under 10 minutes**, unmeasured. Hosts in the other AZ are not affected:
  each AZ's route points only at its own proxy.
- **Compared with today:** the hosts' egress has no single point of
  failure beyond the internet gateway. This design adds one per AZ.
  Failing a whole AZ's hosts over to the other AZ's proxy needs a route
  change (a deploy or an operator action; automatic cross-AZ failover is
  not proposed: it adds $0.01/GB each way and a second moving part).
- **Alarms, in the job-alarm convention** (RUNBOOK): a heartbeat metric
  the proxy writes every minute (`VettID/Vault`, `EgressProxyHeartbeat`,
  dimension AZ; the proxy checks its own listener and one allowed name
  before it writes). `vault-egress-proxy-down-<az>` fires on its absence
  (missing data is breaching). Like the job-silent alarms, **it is in
  ALARM from the deploy until the first heartbeat, by design**, and the
  deploy note names it. Further alarms: refusals per five minutes above a
  baseline (set after the first week of staging data, as the DNS
  `DnsQueriesBlocked` alarm was), and the proxy's CPU credit balance and
  network use, since a burstable instance that runs out of credits is a
  quiet fault.

## 6. Hardening

- **Role:** logs and metrics to its own log group and namespace, the SSM
  agent's core set (to reach it with Run Command; no sessions, per the
  Vault OU policy), and the scoped `ec2:AttachNetworkInterface` above.
  Nothing else: no S3, no KMS, no DynamoDB, no SQS, no EC2 describe.
- IMDSv2 required, hop limit 1. Encrypted root volume.
- Minimal image: HAProxy, the CloudWatch agent, the SSM agent. No SSH, no
  key pair, no inbound security group rule except TCP 443 from the host
  security group. No login shells for services.
- The proxy's own egress: TCP 443 to anywhere (it is the exit; the
  hosts' names it cannot know in a security group) and DNS to the VPC
  resolver. It sits in the existing public subnets (the two /26s already in
  the VPC) with a public IP (two addresses, $3.65 each per month).
- **Logs:** it records each refusal (time, the name asked, the reason:
  not listed, no SNI, private address) and each connection's allowed
  name, time and byte counts; no client data and no payload. A new log
  group, `/vettid-org/<stage>/vault-egress-proxy`, one month retention
  like the others, with a metric filter for refusals. **No existing log,
  table or output changes.** The VPC flow logs already cover the whole VPC,
  so they will show host-to-proxy and proxy-to-internet flows; a
  reporting server of the owner's reads some logs (vettid.org access
  logs), so the owner is asked before any existing log changes (§9,
  question 5).
- **A deploy-time test of the claim**: a CDK test that no route table
  associated with a host subnet has a route to an internet gateway, and
  that the host security group has no inbound rule.

## 7. Migration

The host VPC is 10.45.0.0/24 with two /26 subnets in use; two more /26s
(private) fit in the unused half.

0. **Read the flow logs** of both accounts for the last 30 days and
   compare every remote address and port with §2. Anything not explained
   is a question before any change, not after.
1. Staging. Deploy the proxy image build and the two proxies (in the
   existing public subnets), the two private subnets and their route
   tables (gateway endpoints attached, default route to each AZ's proxy
   ENI), the proxy log group and the alarms. Hosts are not moved yet.
2. If option A or C: add the interface endpoints and their security
   groups.
3. Move the hosts: the per-release stacks change the launch template
   (`associatePublicIpAddress: false`) and the `host-subnet-ids` ref
   points at the private subnets. New hosts launch there; old hosts are
   replaced by the scaler's normal drain (the drain lifecycle hook gives
   up to 300 s). How releases that are not being redeployed get
   their hosts moved is open (§9, question 4).
4. Verify (below).
5. Remove `anyIpv4` from the host security group: allow 443 only to the
   proxies' security group, the S3 and DynamoDB prefix lists, and (under A
   or C) the endpoints' security group. In the transparent design the
   packet's destination is still the real address, so the **route** is what
   closes the path; the tightened group only limits traffic that stays
   in the VPC, and the §8.4 text must say so plainly.
6. Prod, after staging has run a week and the checks pass, in the same
   order.

**Checks (each from a host in staging, after step 3):**

- every name in the proxy list connects (a TLS handshake to each), and the
  S3 and DynamoDB names connect through the gateway endpoints;
- a connection to an IP literal (any public address) fails; a connection
  to a name not on the list fails; a ClientHello with no SNI fails; an
  allowed SNI sent to an arbitrary address reaches the real address of that
  name (check by the proxy's log);
- SSM Run Command and the CloudWatch agent's log and metric delivery still
  work; the lifecycle hook still completes;
- a vault unlock and a relay round trip work;
- kill one proxy: the hosts in that AZ fail, the other AZ does not, and the
  alarm and the replacement behave as in §5.

**Rollback:** restore the `anyIpv4` 443 rule, put the hosts' route back to
the internet gateway (public subnets again via the `host-subnet-ids` ref).
Both are a deploy of the previous commit; keep the old rule in a comment
until prod has run a release cycle.

## 8. Cost

Approximate us-east-1 on-demand prices of 2026, to be rechecked with the
pricing page when the build starts. Per account per month:

| Item | Cost |
|---|---|
| 2 x t4g.small proxies (about $12.26 each) | $24.50 |
| 2 x public IPv4 on the proxies ($3.65 each) | $7.30 |
| 2 x 8 GB gp3 root volumes | $1.30 |
| Log group, metric and alarms | a few dollars |
| **Option B total** | **about $35** |
| Option C adds 3 endpoints x 2 AZs | +$44 |
| Option A adds 7 endpoints x 2 AZs | +$102 |
| Hosts without public IPv4 | saves $3.65 per host |

Both accounts: about $70 a month under B, about $160 under C, about $270
under A. Data: the proxy adds no per-GB charge of its own; hosts pay the
same internet egress as now. The instance size is a guess: the first
flow-log read (step 0) gives the relay's byte rate, and the size is
chosen from it (a t4g.small has a low baseline network rate; if the relay
traffic is larger, a c7g.medium at about $26 is the next step).

## 9. Spec changes and what stays true

- **VAULT-RELEASES §8.4**: control 3 restated. "Route 53 Resolver DNS
  Firewall" stays as it is. A new control: "The hosts' only route out is
  the egress proxy, which passes a TLS connection only when its SNI is an
  exact name on the stage's list, resolves that name itself, and refuses
  any other." Control 4's text, "outbound TCP 443 only", changes to
  describe the real rule. The "As built" paragraph gets the proxy, its log
  group and its alarms.
- **The residual, stated:** a compromised parent can still reach every
  allowlisted name (for example, the S3 data bucket of this account or the
  relay), exactly as under the DNS Firewall today. What is closed is the
  route to any other address, and with it the way to send the instance
  role's credentials or snapshots to a server of the attacker's.
- **VAULT-EGRESS-PLAN (E6, draft 0.3.2).** The gateway sits in its own
  account and VPC, and the plan adds one name, the gateway's, to the DNS
  Firewall. With the proxy that name also joins the proxy list. The
  gateway needs no route of its own; the cost is that its traffic shares
  the proxy's failure domain. If its volume is large, a separate
  route is possible (the plan's call).
- Document the proxy in RUNBOOK (the alarm rows and "if the proxy is
  down").

## 10. Open questions for the owner

1. **AWS service names (§4):** B (all through the proxy, about $35 per
   account), or C (SSM names on endpoints, about $79)? Recommendation: B.
2. **Shape (§3.1):** transparent (recommended) or explicit?
3. **Proxy software (§3.2):** HAProxy, with Envoy as the fallback if the
   staging proof fails. Agree?
4. **Moving old hosts (§7 step 3):** the hosts of releases that stay
   active are replaced by the scaler's drain. Do you want that done in
   one batch at a quiet hour, or release by release? A drain locks the
   vaults on the host, and the ones moved this way go through the
   ordinary host-move path.
5. **Logs:** a new log group is proposed and nothing existing changes.
   Does the reporting server read anything in the vault accounts that the
   new flows in the VPC flow logs could affect?
6. **Hold to the VAULT-EGRESS-PLAN decision:** build this before the
   gateway, or in the same pass?
7. **Failure of one AZ's proxy:** accept under 10 minutes of that AZ's
   hosts being out (recommended), or pay for cross-AZ failover?
