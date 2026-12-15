---
title: VAULT-HOST-EGRESS-PROXY
status: draft (design note for the owner's review; nothing is built)
version: 0.2.0
date: 2026-12-15
owner: Al Liebl (Mesmer)
related:
  - VAULT-RELEASES.md (0.1.38) §8.4 (network and egress; control 3, control 4; KMS paragraph), check 7 (key policy conditions)
  - VAULT-HOST-PROTOCOL.md §8 (egress connections), §11 (trust)
  - VAULT-EGRESS-PLAN.md (0.3.2, draft) §5.2 (E6: the egress gateway)
  - RUNBOOK.md (alarms; the job-silent convention)
  - vettid.org lib/vault/egress.ts, lib/stacks/vault-host-stack.ts, lib/stacks/vault-release-stack.ts, lib/stacks/relay-stack.ts (RELAY_WAF_RATE_LIMIT), lib/config.ts (VAULT_ROLE_NAMES)
  - vettid-vault parent/config.go (DefaultAllow), parent/forwarder.go, parent/aws.go, deploy/host/
changelog:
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
  IP (`associatePublicIpAddress: true` in
  `lib/stacks/vault-release-stack.ts`). The stack is deployed in two
  accounts, prod and staging.
- The DNS Firewall (`vaultHostDnsAllowlist`, `lib/vault/egress.ts`)
  filters names, not IP literals. A compromised parent can open 443 to any
  IPv4 address and send what it holds: the instance role's credentials
  (IMDS; hop limit 1 does not stop the parent, which runs on the host) and
  what the role can read.
- **A second hole, found in review of 0.1.0:** the shared AWS regional
  endpoints (`sqs.us-east-1.amazonaws.com` and the rest) serve every
  account. A parent holding the attacker's own AWS keys can call them by
  their honest names and write into the attacker's account. A name filter,
  whether the DNS Firewall or an SNI proxy, cannot see that. So the proxy
  alone does not close the exit; the AWS services need a path that checks
  the account (§4), and the credentials need to be tied to the VPC (§5).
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
| `endpoint` (interface endpoint, private DNS) | `kms`, `sqs`, `ssm`, `ssmmessages`, `ec2messages` (only if the deployed agent needs it, §4), `logs`, `monitoring`, `autoscaling` |
| `gateway` (gateway endpoint, by route) | `s3`, the data bucket's host, the counter bucket's host, `dynamodb`, the account endpoint |
| `vpc` | `*.ec2.internal` |

## 3. The design in one page

1. The hosts' default route points at a **proxy** in their AZ (a
   transparent SNI proxy, §6). Only four names use it.
2. Every AWS API the hosts use goes to an **interface endpoint** with
   private DNS and an endpoint policy that limits it to this account (§4).
   S3 and DynamoDB keep their gateway endpoints.
3. The **host role has an explicit Deny** unless the request comes from the
   host VPC (§5). A stolen credential works nowhere else.
4. The route, plus no public IP, is what closes the path (§7). The host
   security group stays open to TCP 443, for good.

### 3.1 Why transparent, not an explicit proxy

An explicit forward proxy needs every client to be told to use it,
including the parent's forwarder (a `net.Dialer` that would have to do an
HTTP CONNECT: a parent code change, and the parent is built once for every
channel, so it rides a release). Transparent needs no client change. The
price of transparent is that the host security group cannot be tightened:
a security group rule matches the packet's destination, not the next hop,
so the group must keep admitting TCP 443 to any address (§7). What closes
the path is the route table (no internet gateway, no NAT, no other next
hop) and the absence of a public IP. A NAT gateway cannot filter by name;
AWS Network Firewall can filter by SNI but costs about $0.395 per
endpoint-hour (about $288/month per endpoint, price to be rechecked).

### 3.2 Software

- **HAProxy** (TCP mode, SNI ACLs, static backends). One config of a few
  dozen lines, one process, no TLS keys on the box, a long-reviewed code
  base.
- **Envoy** (`tls_inspector`, `sni_dynamic_forward_proxy`): the same
  features with a much larger surface (admin interface, dynamic config).
- **Squid** (SslBump `peek`/`splice`): built for HTTP; the largest surface
  of the three.

Recommendation: **HAProxy**, with Envoy as the fallback if a rule in §6
cannot be proved in staging.

### 3.3 One allowlist source

`vaultHostDnsAllowlist(config, vault)` stays the DNS Firewall's list, and
the proxy list, the endpoint list and the gateway list are all derived from
it: each name is tagged `proxy`, `endpoint`, `gateway` or `vpc` in the one
function, and a unit test checks that every name has exactly one route and
that none is missing. All lists are snapshot-tested; a change is a security
review item. A named test holds the `proxy` and `endpoint` names that the
enclave reaches to vettid-vault's `DefaultAllow` (a copy of its names kept
in this repository, in the pattern of the vault tests that hold
`CounterHosts` and `CallsHosts` to the channel files). The `*.ec2.internal`
wildcard stays on the DNS Firewall list only, never in the proxy's.

The DNS Firewall keeps its fail-closed block-all. Its
`TRUST_REDIRECTION_DOMAIN` setting means a CNAME target of an allowed name
is trusted without being listed; that stays (the relay and AWS names are
CNAME chains), and the review item is that it is a trust in the DNS of
the names we already allow, no wider.

## 4. AWS services: interface endpoints with account-limited policies

Interface endpoints for SQS, SSM, ssmmessages, ec2messages, logs,
monitoring, autoscaling and KMS, in both AZs, **private DNS on**, so the
names the SDK and the agents already use resolve to the endpoints'
addresses inside the VPC and the traffic never reaches the proxy. The
endpoints take the same security group rule: inbound 443 from the host
security group.

**Endpoint policy.** Each endpoint's policy allows its actions only where
the request is this account's:

- `aws:PrincipalAccount` equal to this account (stops a request signed with
  an attacker's keys), and
- `aws:ResourceAccount` equal to this account where the service evaluates
  it (stops our own role from being used on someone else's queue, log
  group or key that has granted it access).

Which services honor endpoint policies and the condition keys is
**checked, not assumed**: from the AWS documentation before the build
(the review says SQS, SSM, logs, monitoring, autoscaling and KMS do;
ssmmessages and ec2messages to be confirmed) and by test in staging (a
call with another account's keys, and a call on another account's
resource, must both be refused at the endpoint). Where `ResourceAccount`
does not apply (the SSM agent reads AWS-owned documents), the policy uses
`PrincipalAccount` alone for that action. If a service has no endpoint
policy, it is a finding: the choices are then to accept the residual for
that service or to keep it off the hosts.

**`ec2messages`.** The SSM agent used by the image may no longer need it
for Run Command. It gets an endpoint only if the staging test shows the
deployed agent calls it (remove it and run a command).

**KMS.** VAULT-RELEASES §8.4 says an interface endpoint "adds no
security". With the endpoint policy it does: it limits the destination
account, and it does so **without a key-policy condition**. Check 7 limits
conditions in the *key policy* (`aws:SourceVpce` is not allowed there), and
an endpoint policy is a different document, so check 7 is unaffected. The
enclave's TLS against the pinned roots still ends in the enclave; the
endpoint serves the same name with an Amazon certificate, which the roots
accept (the spec's own reasoning). The endpoint must pass the attested
`Decrypt` and `GenerateDataKey` calls: **proved in staging**, with the
release-key checks as they run today.

Cost: 8 endpoints x 2 AZs x about $7.30 = **about $117 per account per
month**, plus $0.01/GB processed (about $117 to $150 depending on
traffic). This replaces 0.1.0's recommendation (B, all by proxy); the
endpoints are what stop the cross-account write.

## 5. The role condition

An explicit Deny on the host role (`vettid-org-vault-host`,
`VAULT_ROLE_NAMES.host`, defined in the vault stack): all actions, all
resources, unless the request came through this VPC.

- Condition: `StringNotEquals` `aws:SourceVpc` = the host VPC id, **and**
  `Bool` `aws:ViaAWSService` = false. Requests through the VPC's interface
  and gateway endpoints carry `aws:SourceVpc` and `aws:SourceVpce`; a
  request over the internet does not, so it is denied, and a stolen
  credential is useless from anywhere else. (A `aws:SourceVpce` list of the
  endpoints' ids can replace or narrow `aws:SourceVpc`.) `ViaAWSService`
  is exempted for calls an AWS service makes on the role's behalf; whether
  any exists for this role is checked in staging, and the exemption is
  dropped if none does.
- It goes **on the role** (a managed policy the host stack attaches to the
  imported role, or a permission boundary), **not** on the release key
  policies (check 7).
- It is the **last** step of the rollout (§10): endpoints first, then
  verify, then the Deny; a Deny before the endpoints would lock every host
  out of its own AWS calls.
- **Proved in staging:** attested KMS calls through the endpoint, S3 and
  DynamoDB through the gateway endpoints (their policies already limit to
  this account), SSM (boot parameters, Run Command), logs and metrics,
  Auto Scaling, SQS. Nothing the host role does goes through the proxy,
  which is what makes this possible: the proxy's four names are not AWS
  APIs, and the role's credentials never travel to them.
- **Elastic IPs on the proxies** (see §6): a fixed source address for the
  four names, which matters for the relay (below).

**The relay's per-IP limit.** `RELAY_WAF_RATE_LIMIT` in
`lib/stacks/relay-stack.ts` limits requests per source IP: 60,000 per
300 s. Today each host has its own public address. With the proxy, every
vault in an AZ (and staging shares the production relay) arrives from one
or two addresses, so the limit becomes shared. The proxies' Elastic IPs
make the addresses stable, and the relay stack's web ACL can then treat
them separately (an allow rule or a higher limit for the two or four
addresses). Sizing comes from the relay's request rate per host, which
step 0 reads; this is a relay-stack change in the same release.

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
- **A static backend per name**, with a resolver section (the VPC
  resolver), IPv4 only, and `init-addr none`: if the name does not
  resolve, the connection is rejected. Never `do-resolve` + `set-dst`
  with a fall-through to the destination the client asked for: the proxy
  never uses the client's destination. The backend is chosen by a map from
  the SNI.
- **Public addresses only.** HAProxy cannot filter a server address by
  range, so the kernel does: an nftables `output` rule drops the proxy
  user's packets to private, loopback, link-local (including IMDS),
  CGNAT and multicast ranges, with an exception for the resolver's port
  53. A name that resolves to such an address (or flips to one) simply
  fails to connect.
- **ECH.** The proxy sees only the outer SNI. A compromised parent that
  sends an encrypted ClientHello with an allowed outer name is connected to
  that allowed name's own server, because the proxy picks the destination,
  so ECH opens no new exit; the server's own front end decides what it
  does with the inner name. Refusing the ECH extension (`0xfe0d`) is
  attempted only if HAProxy has a clean test for it (a payload regex on the
  random key-share bytes would false-positive); **proved in staging or the
  claim is dropped**, and the note says which.
- No TLS termination: it splices. No MASQUERADE or NAT anywhere.

### 6.2 The kernel path

- `net.ipv4.ip_forward=0`. Nothing is forwarded.
- An nftables `REDIRECT` (not TPROXY) of `tcp dport 443` arriving on the
  persistent interface to HAProxy's listener (a high port); default drop
  in `input`, `forward` and `output` except what is listed; no other
  listener is reachable. The ruleset is loaded by a unit that HAProxy
  `Requires`, so no ruleset means no HAProxy.
- **Fail closed:** with the listener down the REDIRECT answers with a reset;
  with the rules missing, `ip_forward=0` and the default drop discard the
  packets. A canary (§8) checks the ruleset's presence.
- Source/destination check **off on the persistent ENI, set in CDK**
  (`CfnNetworkInterface` `sourceDestCheck: false`).
- **Policy routing for replies.** The persistent ENI is a secondary
  interface; replies to the hosts must leave by it. Amazon Linux 2023's
  `ec2-net-utils` writes the per-interface rules and tables; confirmed on
  the baked image in staging, with explicit `ip rule` lines as the
  fallback.

### 6.3 Timeouts and capacity

- The relay's streams are long-lived. The `timeout tunnel` is set **above
  the relay's HTTP/2 keepalive interval** (not read here; measured in step
  0 and set with margin), with `clitcpka` and `srvtcpka`, and half-close
  honored (`timeout client-fin`, `timeout server-fin`).
- Size from the scaler's caps: at most 6 instances in total and about 16
  relay connections each (the parent's own bound, see the
  `vault-relay-growth-refused` alarm text), so a few hundred connections.
  `maxconn` 4096 and `nf_conntrack_max` sized to match, with a margin that
  an alarm on conntrack use watches.
- Instance: t4g.small in **standard** credit mode (unlimited mode bills
  surplus credits silently), with alarms on the credit balance and on
  network use; c7g.medium (about $26/month) if the relay's byte rate from
  step 0 needs it.

### 6.4 Logs

A new log group, `/vettid-org/<stage>/vault-egress-proxy`, one month. It
records each refusal (time, reason: not listed, no SNI, private address,
timeout) and each allowed connection (name, time, bytes). The SNI is a
client-supplied string: it is **cut to 100 characters and escaped** (JSON
conversion) before it is written, and the refusal log is rate-limited
(journald `RateLimit`, plus a counter metric that keeps counting past the
cap), so a hostile client cannot fill the group or forge lines. No client
data, no payload. **No existing log, table or output changes.** The VPC
flow logs cover the whole VPC and will show the new flows; the owner is
asked before any existing log changes (§11).

### 6.5 Hardening

- HAProxy: `chroot` to an empty directory, runs as a non-root user, binds
  a high port. systemd: `NoNewPrivileges`, `ProtectSystem=strict`,
  `SystemCallFilter=@system-service`, a private `/tmp`.
- IMDSv2 required, hop limit 1. Encrypted root volume. Minimal baked image
  (Image Builder, nothing downloaded at boot): HAProxy, nftables, the
  CloudWatch agent. **No SSH, no key pair, no SSM agent on the proxies:**
  repair is replacement, debugging is the log group. (If the owner wants
  Run Command on them, §9 lists the narrow inline policy.)
- The proxy's own egress: TCP 443 to anywhere (it is the exit) and DNS
  to the VPC resolver. Its DNS goes through the same VPC resolver, so the
  DNS Firewall limits what it can resolve too.
- **Roles:** one role **per AZ**, inline policies only (never
  `AmazonSSMManagedInstanceCore`, which reads every SSM parameter): its own
  log streams (the ARN of the AZ's stream prefix) and `PutMetricData`
  (namespace-conditioned). **No EC2 permissions at all** (§9).

### 6.6 The proxy is a new target

A parser bug in HAProxy that lets a ClientHello through gives an open 443
to the proxy's own egress, which is no worse than today. It cannot reach the
VPC (nftables `output`), cannot read IMDS (hop limit, nftables), and the
role holds only logs and metrics.

## 7. The security group stays open, and the route closes the path

Delete the idea of tightening the host security group in the transparent
design. A security group matches the packet's destination address, not
its next hop: a packet to a public address is admitted by the existing
TCP 443 rule whether the route sends it to an internet gateway or to the
proxy. So the group keeps `443 to 0.0.0.0/0` **permanently** (and the
text of §8.4 control 4 must say that it is the route, not the group, that
bounds the destination).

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
  `associatePublicIpAddress` false in the launch templates.

The same test asserts that the host security group has no inbound rule and
that the interface endpoints' groups admit 443 from the host group only.
A CloudTrail rule (the stack already has them) raises an alert on any
`CreateRoute`, `ReplaceRoute`, `DeleteRoute`, `AssociateRouteTable` or
`CreateInternetGateway` in the vault accounts that does not come from the
stack's deploy role.

## 8. Availability and repair

### 8.1 One proxy per AZ, fixed route

Each AZ has an Auto Scaling group of min 1, max 1 and a **persistent
ENI** (in a small proxy subnet) that carries the Elastic IP and is the
route target. The route is therefore static in CDK (testable, §7); only
the instance behind the ENI changes. Instance replacement is handled by a
**small control-plane reconciler**, not by the proxy:

- A Lambda on the ASG launch lifecycle event (EventBridge). It finds the
  new instance in the right AZ, force-detaches the ENI from a dead
  instance if one still holds it, attaches the ENI at device index 1, and
  completes the lifecycle action once the instance's canary (§8.2) is
  green.
- Its role: `ec2:AttachNetworkInterface` and `ec2:DetachNetworkInterface`
  scoped to the ENI ARNs and to instances tagged as proxies,
  `ec2:Describe*` (no resource-level form), and
  `autoscaling:CompleteLifecycleAction` on the two groups. **The proxy role
  holds no EC2 rights**: attaching an ENI needs the EC2 API, which the
  DNS allowlist blocks for the hosts and which IAM authorizes on both the
  ENI and the instance, so giving it to the proxy would give a compromised
  proxy the ENI of the other AZ unless scoped per AZ.
- The Lambda runs outside the host VPC (public EC2 endpoint), with a role
  per AZ or a tag condition per AZ, and its own log group and an alarm on
  errors.

(Alternative: an EC2 interface endpoint and an inline policy on the proxy
role with `ec2:AttachNetworkInterface` on the ENI ARN and an
`aws:ResourceTag` condition on the instance, per AZ. Rejected: it adds an
endpoint, and the compromised-proxy case then holds an EC2 right.)

### 8.2 Health goes beyond the EC2 check

- systemd `Restart=always` for HAProxy (and the ruleset unit).
- A **canary on the proxy**, once a minute: a real HTTPS request through
  HAProxy's listener (not only a handshake) to an allowed name with that
  name's SNI, plus a check that the ruleset and `ip_forward=0` are in
  place. On success it writes the heartbeat metric (`VettID/Vault`,
  `EgressProxyHeartbeat`, per AZ).
- A heartbeat alarm per AZ (`vault-egress-proxy-down-<az>`, missing data is
  breaching) drives **replacement**: alarm, then SNS, then a small Lambda
  that marks the instance unhealthy in the group, with a **churn limit**
  (at most two replacements per AZ per hour; past that it only alarms). Like
  the job-silent alarms, **the alarm is in ALARM from the deploy until the
  first heartbeat, by design**; the deploy note names it.
- **Tested on a live instance with a dead HAProxy** (stop and mask the
  unit): the connections get resets, the heartbeat stops, the alarm fires,
  the instance is replaced and the ENI moves.

### 8.3 What a dead proxy does, and what stays alive

With b+, KMS, SQS, SSM, logs, metrics and Auto Scaling do **not** depend on
the proxy. A dead proxy takes out only the four names: the relay, push, the
calls issuer and the Google status list.

- Hosts in that AZ cannot reach the relay: their vaults are unreachable to
  members and cannot send or receive. The unlock itself (KMS) still works.
- **The host looks healthy:** the heartbeat to DynamoDB goes through the
  gateway endpoint and keeps working, the EC2 check passes, and the scaler
  sees live instances. So a proxy outage strands vaults without any host
  alarm today. New: a **host alarm on egress dial failures** (from the
  parent's per-class egress counts and the forwarder's `egress dial failed`
  log; the exact metric the parent emits is checked in vettid-vault before
  the alarm is written, and a small parent change is the fallback), and a
  RUNBOOK line: "relay unreachable from one AZ: check the proxy alarm."
- **Hosts already running are not drained:** a drain locks vaults, which
  is worse than waiting for the proxy.
- **A host launched during a proxy outage** boots normally: its boot reads
  SSM and the lifecycle completes through the endpoints, so
  `vault-host-config`'s 300 s SSM deadline (`SSM_DEADLINE_S`) no longer
  depends on the proxy. It comes up with no relay, and joins when the proxy
  returns (the parent dials with backoff).
- Recovery: about 2 to 5 minutes for the check to fail and the group to
  act, 1 to 2 minutes to boot the baked image and attach the ENI: **under
  10 minutes, unmeasured** (measured in staging). The other AZ's hosts are
  not affected.

### 8.4 Patching: a planned per-AZ outage

Each image update replaces a proxy and is an outage for that AZ's relay
path. Procedure, one AZ at a time, in a quiet hour:

1. Point the AZ's host route at the **other AZ's proxy** (a CDK parameter
   or a reviewed one-line deploy; cross-AZ data costs $0.01/GB each way,
   and the other proxy carries both AZs).
2. Start the group's instance refresh; wait for the canary and the
   reconciler.
3. Point the route back. Check the heartbeat and the relay connections.
4. Repeat for the other AZ.

## 9. Role details

- **Proxy role (per AZ):** inline only; logs to its stream prefix; metrics
  by namespace; nothing else. If the owner wants Run Command on proxies,
  add the SSM agent's minimal action set, spelled out in the policy
  (`UpdateInstanceInformation`, the `ssmmessages` channel actions, the
  `ec2messages` actions, `GetDocument`/`ListAssociations`-class reads), and
  not `GetParameter*`.
- **Reconciler role:** §8.1. **Churn Lambda:** `autoscaling:SetInstanceHealth`
  on the two groups.
- **Host role:** unchanged except the Deny of §5.

## 10. Migration

The host VPC is 10.45.0.0/24 with two /26 host subnets; the other half
holds the new small subnets.

### Two candidates

**(i) Route flip (recommended).** Keep the host subnets. Put the proxies in
two **new** small public subnets (/28, written as explicit `CfnSubnet`s so
the Vpc construct's CIDR allocation does not move, with `cdk diff` proving
no existing subnet is replaced). Then repoint each host subnet's
`0.0.0.0/0` from the internet gateway to its AZ's proxy ENI. A PUBLIC
subnet in CDK adds the internet route itself, so the stack writes the
routes explicitly: it changes the existing `DefaultRoute` resource's
target **in place** (same logical id; `GatewayId` out, `NetworkInterfaceId`
in), because deleting one route and creating another to the same
destination in one update would collide. Believed to be an update with no
interruption; confirmed by `cdk diff` and a staging deploy. Hosts keep
their now-useless public IPs until turnover; the launch template and
`mapPublicIpOnLaunch` change for new hosts. One host-stack deploy cuts
over; one rolls back.

**(ii) New private subnets and a new SSM ref**, one release stack at a
time: the hosts launch in new private subnets via a new
`vault/host-subnet-ids` value. More resources, a rollout across every
release stack, and old hosts are replaced by drain (which locks vaults).

Recommendation: **(i)**. Fewer moving parts, no per-release rollout, no
drain. Cost: the cutover resets every host's established outbound
connections once (a route change moves flows to a box that has no state
for them), so the relay streams reconnect; it is done in staging at a
quiet time first, then in prod in a planned window.

Codex's point applies to both: the `host-subnet-ids` ref is read when each
release stack deploys, so a mid-rollout state has some hosts on each side;
under (i) there is no such state, which is a second reason to prefer it.

### Order

0. **Read the evidence** (both accounts): the VPC flow logs and the
   Resolver query logs (one month retention, so now, not later), plus
   application canaries, against §2. Anything unexplained is a question
   before any change. Also read the relay's request rate per host for §5,
   the KMS key ARNs seen (all in this account?), and the relay's keepalive
   interval for §6.3. Check that the S3 and DynamoDB gateway endpoints are
   on the host route tables (and, under (ii), on the new ones).
1. Staging: the proxy image, the persistent ENIs and Elastic IPs, the
   proxies and the reconciler, the new subnets, the log group, the alarms.
   The hosts' route is unchanged.
2. The interface endpoints and policies. Test an endpoint policy with
   another account's keys and resource (must refuse). Test private DNS
   from a host.
3. The route flip (i). Verify.
4. The role Deny (§5). Verify.
5. Remove nothing from the host security group (§7).
6. Prod, a week later, after the checks pass, in the same order.

**Checks (from a host, staging):**

- every `proxy` name connects; every `endpoint` name resolves to a private
  address and works; every `gateway` name works;
- an IP literal fails; an unlisted name fails; no SNI fails; a split
  ClientHello works; an allowed SNI sent to an arbitrary address reaches
  the real address of that name (by the proxy's log);
- another account's keys and another account's resource are refused at each
  endpoint (§4);
- Run Command, CloudWatch logs and metrics, the lifecycle hook, SQS, KMS
  (attested unlock) and DynamoDB/S3 work with the Deny on;
- a vault unlock and a relay round trip work;
- the `android.googleapis.com` test (§12);
- the dead-HAProxy test and the proxy-replacement test (§8).

### Rollback

An ordinary rollback keeps the inspected path: fix or replace the proxy, or
point the AZ's route at the other proxy. **Reopening unrestricted egress is
a separate, time-limited emergency change**, not the rollback: a reviewed
commit that restores the internet-gateway route with an expiry date, a
reminder and an alarm until it is reverted. The role Deny is lifted
independently, by an IAM administrator, if it ever blocks recovery.

## 11. Cost

Approximate us-east-1 on-demand prices, to be rechecked when the build
starts. Per account per month:

| Item | Cost |
|---|---|
| 8 interface endpoints x 2 AZs | about $117 (plus $0.01/GB: $117 to $150) |
| 2 x t4g.small proxies | $24.50 |
| 2 x Elastic IP on the ENIs, 2 x public IP on the primaries | $14.60 |
| Volumes, log group, alarms, Lambdas | a few dollars |
| **Total** | **about $160 to $195** |
| Hosts without a public IPv4 (as they turn over) | saves $3.65 per host |

Both accounts: about $320 to $390 a month. The proxy adds no per-GB charge
of its own.

## 12. The residual, stated honestly

SNI filtering limits **names, not tenants.** After b+:

- A compromised parent can still reach every name that is allowed, and
  what is served there:
  - **`android.googleapis.com`** is a Google front end; it may serve other
    Google services by the request's `:authority` or path, which a
    pass-through proxy cannot see. **A staging test** sends the allowed SNI
    with another Google API's host as the authority; if it is served, the
    note says so, and the fix is a VettID mirror of the status list (the
    enclave reads it from our own name) instead of a name on Google's
    front end.
  - **The relay and the push gateway accept any VettID account**: a
    compromised parent can use either as a channel to someone with a
    VettID account. They are VettID's own services and end-to-end
    encrypted; it is a narrow, accounted channel, not a bypass.
  - **`calls`** (CloudFront in front of the calling service, staging only)
    is low.
  - **HTTP/2 connection coalescing** (a client reusing a connection for
    another name on the same certificate) cannot be seen without TLS
    termination, which this design does not do.
- The AWS endpoints now check the account (§4), but a request that is
  this account's can still do what the role's IAM policy allows; that is
  the least-privilege question, unchanged.
- The proxy itself is a new target (§6.6): a parser bug gives back an open
  443, which is no worse than today.

What this closes: sending the instance role's credentials, or the
account's data, to any server not on the list, and using the shared AWS
endpoints to write into someone else's account.

## 13. Spec changes

- **VAULT-RELEASES §8.4**: control 3 restated (the DNS Firewall stays);
  a new control for the proxy and the route; a new control for the
  endpoint policies and the role Deny; control 4 corrected (the security
  group keeps 443 to any address and the route is what bounds it); the KMS
  paragraph rewritten (an endpoint policy limits the destination account
  without a key-policy condition, so check 7 is untouched; the cost is
  about $15 a month for KMS alone); the "As built" paragraph gets the
  proxy, the endpoints, the log group and the alarms.
- **The residual (§12)** goes into §8.4 as written, not softened.
- **VAULT-EGRESS-PLAN (E6, draft 0.3.2).** The egress gateway is built
  **after** this and is reviewed against the tenant residual then: its
  name would join the `proxy` list, and its own admission rules (the
  plan's §5.2) are what limit it, since a name filter cannot.
- **RUNBOOK**: the alarm rows, "relay unreachable from one AZ", the
  patching procedure (§8.4), and the emergency reopening rule.

## 14. Open questions for the owner

1. **Migration (§10):** (i) the route flip, recommended, or (ii) new
   private subnets with a new ref?
2. **The relay's per-IP limit (§5):** the proxies' Elastic IPs share the
   relay's 60,000 per 300 s per-IP window across every vault in an AZ. A
   relay-stack change (an allow rule or a higher limit for those
   addresses) goes in the same release. Agree?
3. **Run Command on the proxies (§6.5):** none (recommended; repair is
   replacement), or the narrow inline policy?
4. **Proxy size (§6.3):** t4g.small in standard mode (recommended to
   start), c7g.medium if the byte rate needs it?
5. **Logs (§6.4):** one new log group, nothing existing changes. Does the
   reporting server read anything in the vault accounts that the new flows
   in the VPC flow logs could affect?
6. **The Google status list (§12):** if the staging test shows
   `android.googleapis.com` serves other Google services, do we mirror the
   list under a VettID name?
7. **Cutover window (§10):** the route flip resets every host's relay
   streams once. A quiet hour in prod, announced?
