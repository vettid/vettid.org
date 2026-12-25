import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { channelVault, loadConfig, VAULT_ROLE_NAMES } from '../lib/config';
import { VAULT_DATA_BUCKET_ALARM_BYTES, VAULT_HOST_METRIC_LIMITS, VAULT_HOST_METRIC_SCHEMA, VettidOrgVaultHostStack } from '../lib/stacks/vault-host-stack';
import { VettidOrgVaultReleaseStack, releaseStackId } from '../lib/stacks/vault-release-stack';
import { vaultEnv } from '../lib/stacks/vault-stack';
import { renderBuildComponent } from '../lib/vault/image-component';
import { VaultReleaseSpec, validateReleaseList, validateReleaseSpec } from '../lib/vault/releases';

/** A synthetic release (never deployed): the release stack's shape is tested on it. */
const SPEC: VaultReleaseSpec = {
  release: 7,
  channel: 'prod',
  tag: 'release/prod/7',
  sourceCommit: 'c'.repeat(40),
  pcr0: 'ab'.repeat(48),
  measurementsSha256: '1'.repeat(64),
  hostFilesSha256: '2'.repeat(64),
  nitroCliVersion: '1.5.0',
  baseAmi: 'ami-065b1b834d2a83a7a',
  amiRevision: 0,
  minInstances: 0,
  maxInstances: 2,
};

function host(stage = 'prod', releases: VaultReleaseSpec[] = []) {
  const app = new cdk.App({ context: { stage } });
  const config = loadConfig(app.node);
  const stack = new VettidOrgVaultHostStack(app, 'VettidOrgVaultHostStack', { config, env: vaultEnv(config, config.vault!), releases });
  return { config, stack, json: Template.fromStack(stack).toJSON(), t: Template.fromStack(stack) };
}
function release(spec: VaultReleaseSpec = SPEC, stage = 'prod') {
  const app = new cdk.App({ context: { stage } });
  const config = loadConfig(app.node);
  const stack = new VettidOrgVaultReleaseStack(app, releaseStackId(spec.release), { config, env: vaultEnv(config, config.vault!), spec });
  return { config, stack, json: Template.fromStack(stack).toJSON(), t: Template.fromStack(stack) };
}

const H = host('prod', [SPEC]);
const R = release();
const resources = (json: any, type: string) => Object.entries<any>(json.Resources).filter(([, r]) => r.Type === type).map(([id, r]) => ({ id, ...r }));
const statements = (json: any) => resources(json, 'AWS::IAM::Policy').flatMap((p) => p.Properties.PolicyDocument.Statement);
const asList = (x: unknown) => (Array.isArray(x) ? x : [x]);
const str = (x: unknown) => JSON.stringify(x);

describe('VettidOrgVaultHostStack: placement and guardrails', () => {
  test('vault account only', () => {
    expect(H.stack.account).toBe('369484479783');
    const app = new cdk.App();
    const config = loadConfig(app.node);
    expect(() => new VettidOrgVaultHostStack(app, 'X', { config, env: { account: '449757308783', region: 'us-east-1' }, releases: [] })).toThrow(/vault account/);
  });

  test.each([['host', H.json], ['release', R.json]])('%s stack: ≤ 200 resources, no Fn::ImportValue', (_n, json) => {
    expect(Object.keys(json.Resources).length).toBeLessThanOrEqual(200);
    expect(str(json)).not.toContain('Fn::ImportValue');
  });

  test('the fixed-name roles and instance profile are not created or changed here (VaultStack owns them)', () => {
    for (const json of [H.json, R.json]) {
      const names = [
        ...resources(json, 'AWS::IAM::Role').map((r) => r.Properties.RoleName),
        ...resources(json, 'AWS::IAM::InstanceProfile').map((r) => r.Properties.InstanceProfileName),
      ];
      for (const fixed of Object.values(VAULT_ROLE_NAMES)) expect(names).not.toContain(fixed);
      for (const p of resources(json, 'AWS::IAM::Policy')) expect(str(p.Properties.Roles)).not.toMatch(/vettid-org-vault-(host|key-retirement)"/);
    }
  });

  test('no IAM statement grants a service wildcard', () => {
    for (const s of statements(H.json)) {
      for (const a of asList(s.Action)) expect(a).not.toMatch(/^(\*|[a-z0-9-]+:\*)$/);
    }
  });
});

describe('VettidOrgVaultHostStack: network and egress (§8.4)', () => {
  test('host VPC: two AZs, public subnets only, no NAT, gateway endpoints for S3 and DynamoDB', () => {
    expect(resources(H.json, 'AWS::EC2::NatGateway')).toHaveLength(0);
    const hostVpc = resources(H.json, 'AWS::EC2::VPC').find((v) => v.Properties.CidrBlock === '10.45.0.0/24')!;
    const subnets = resources(H.json, 'AWS::EC2::Subnet').filter((s) => str(s.Properties.VpcId).includes(hostVpc.id));
    expect(subnets.map((s) => s.Properties.AvailabilityZone).sort()).toEqual(['us-east-1a', 'us-east-1b']);
    expect(subnets.every((s) => s.Properties.MapPublicIpOnLaunch === true)).toBe(true);
    const eps = resources(H.json, 'AWS::EC2::VPCEndpoint').filter((e) => (e.Properties.VpcEndpointType ?? 'Gateway') === 'Gateway');
    expect(eps.map((e) => str(e.Properties.ServiceName)).sort()).toEqual([expect.stringContaining('dynamodb'), expect.stringContaining('s3')]);
  });

  test('gateway endpoints admit only this account’s buckets and tables', () => {
    const gateways = resources(H.json, 'AWS::EC2::VPCEndpoint').filter((e) => (e.Properties.VpcEndpointType ?? 'Gateway') === 'Gateway');
    expect(gateways).toHaveLength(2);
    for (const e of gateways) {
      expect(e.Properties.PolicyDocument.Statement).toEqual([
        expect.objectContaining({ Effect: 'Allow', Condition: { StringEquals: { 'aws:ResourceAccount': '369484479783', 'aws:PrincipalAccount': '369484479783' } } }),
      ]);
    }
  });

  test('host security group: no inbound; outbound TCP 443 only', () => {
    const sg = resources(H.json, 'AWS::EC2::SecurityGroup').find((g) => g.Properties.GroupName === 'vettid-org-vault-host')!;
    expect(sg.Properties.SecurityGroupIngress).toBeUndefined();
    expect(sg.Properties.SecurityGroupEgress).toEqual([
      expect.objectContaining({ CidrIp: '0.0.0.0/0', IpProtocol: 'tcp', FromPort: 443, ToPort: 443 }),
    ]);
    // The only standalone ingress rule is the endpoint group's, from the host group.
    expect(resources(H.json, 'AWS::EC2::SecurityGroupIngress').filter((r) => str(r.Properties.GroupId).includes('HostSg'))).toHaveLength(0);
  });

  test('flow logs on the host VPC, logs retained one month', () => {
    expect(resources(H.json, 'AWS::EC2::FlowLog')).toHaveLength(1);
    for (const g of resources(H.json, 'AWS::Logs::LogGroup')) expect(g.Properties.RetentionInDays).toBe(30);
  });

  // CloudWatch Logs, from 2027-04-26: log-group actions need the log-group ARN (no `:*`).
  test('flow log role: DescribeLogStreams also on the plain log-group ARN, same role', () => {
    const st = resources(H.json, 'AWS::IAM::Policy').flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((x: any) => x.Action === 'logs:DescribeLogStreams');
    expect(st).toHaveLength(1);
    expect(str(st[0].Resource)).toContain(':log-group:/vettid-org/');
    expect(str(st[0].Resource)).toMatch(/vault-flow-logs"\]/);
    expect(resources(H.json, 'AWS::EC2::FlowLog')).toHaveLength(1);
  });

  // A change to this list is a security review item (VAULT-RELEASES §8.4).
  test('DNS Firewall allowlist (snapshot)', () => {
    const lists = resources(H.json, 'AWS::Route53Resolver::FirewallDomainList');
    expect(lists.find((l) => l.Properties.Name === 'vettid-org-vault-host-allow')!.Properties.Domains).toEqual([
      'relay.vettid.org',
      'kms.us-east-1.amazonaws.com',
      'android.googleapis.com',
      'push.vettid.org',
      'vettid-org-vault-recovery-369484479783.s3.us-east-1.amazonaws.com',
      'sqs.us-east-1.amazonaws.com',
      'dynamodb.us-east-1.amazonaws.com',
      '369484479783.ddb.us-east-1.amazonaws.com',
      's3.us-east-1.amazonaws.com',
      'vettid-org-vault-data-369484479783.s3.us-east-1.amazonaws.com',
      'ssm.us-east-1.amazonaws.com',
      'ssmmessages.us-east-1.amazonaws.com',
      'ec2messages.us-east-1.amazonaws.com',
      'logs.us-east-1.amazonaws.com',
      'monitoring.us-east-1.amazonaws.com',
      'autoscaling.us-east-1.amazonaws.com',
      '*.ec2.internal',
    ]);
    expect(lists.find((l) => l.Properties.Name === 'vettid-org-vault-host-block-all')!.Properties.Domains).toEqual(['*']);
  });

  // Channels cannot cross (VAULT-MESSAGING §11.10.8, §14.3; PUSH-GATEWAY §10.4):
  // each channel's hosts allow only that channel's push gateway.
  test('push gateway: each channel allows only its own gateway', () => {
    const allow = (stage: string) =>
      resources(host(stage).json, 'AWS::Route53Resolver::FirewallDomainList')
        .find((l) => l.Properties.Name.endsWith('vault-host-allow'))!.Properties.Domains as string[];
    const pushHosts = (stage: string) => allow(stage).filter((d) => d.startsWith('push.'));
    expect(pushHosts('prod')).toEqual(['push.vettid.org']);
    expect(pushHosts('staging')).toEqual(['push.staging.vettid.org']);
  });

  // Staging's whole list (a change here is a security review item too).
  test('DNS Firewall allowlist, staging (snapshot)', () => {
    const lists = resources(host('staging').json, 'AWS::Route53Resolver::FirewallDomainList');
    expect(lists.find((l) => l.Properties.Name.endsWith('vault-host-allow'))!.Properties.Domains).toEqual([
      'relay.vettid.org',
      'kms.us-east-1.amazonaws.com',
      'android.googleapis.com',
      'push.staging.vettid.org',
      'vettid-org-vault-recovery-347272280361.s3.us-east-1.amazonaws.com',
      'calls.staging.vettid.org',
      'sqs.us-east-1.amazonaws.com',
      'dynamodb.us-east-1.amazonaws.com',
      '347272280361.ddb.us-east-1.amazonaws.com',
      's3.us-east-1.amazonaws.com',
      'vettid-org-staging-vault-data-347272280361.s3.us-east-1.amazonaws.com',
      'ssm.us-east-1.amazonaws.com',
      'ssmmessages.us-east-1.amazonaws.com',
      'ec2messages.us-east-1.amazonaws.com',
      'logs.us-east-1.amazonaws.com',
      'monitoring.us-east-1.amazonaws.com',
      'autoscaling.us-east-1.amazonaws.com',
      '*.ec2.internal',
    ]);
  });

  // C2 (CALLING-SERVICE §5.5; VAULT-MESSAGING §10.10): staging hosts allow the
  // staging issuer only; production, which has no calling service, allows none.
  test('calling service: staging allows only its own issuer, production none', () => {
    const allow = (stage: string) =>
      resources(host(stage).json, 'AWS::Route53Resolver::FirewallDomainList')
        .find((l) => l.Properties.Name.endsWith('vault-host-allow'))!.Properties.Domains as string[];
    const callsHosts = (stage: string) => allow(stage).filter((d) => d.startsWith('calls.') || d.startsWith('turn.'));
    expect(callsHosts('prod')).toEqual([]);
    expect(callsHosts('staging')).toEqual(['calls.staging.vettid.org']);
  });

  // Release R (VAULT-HOST-PROTOCOL §8.1; VAULT-RELEASES §8.4): the enclave
  // reaches its channel's recovery counter bucket by its virtual-hosted name,
  // and no other channel's. The name is the one the release pins
  // (vettid-vault enclave/releasecfg/<channel>.json `recovery_counter`).
  test('recovery counter: each channel allows only its own bucket host, the one its release pins', () => {
    const allow = (stage: string) =>
      resources(host(stage).json, 'AWS::Route53Resolver::FirewallDomainList')
        .find((l) => l.Properties.Name.endsWith('vault-host-allow'))!.Properties.Domains as string[];
    const counter = (stage: string) => allow(stage).filter((d) => d.includes('vault-recovery'));
    expect(counter('prod')).toEqual(['vettid-org-vault-recovery-369484479783.s3.us-east-1.amazonaws.com']);
    expect(counter('staging')).toEqual(['vettid-org-vault-recovery-347272280361.s3.us-east-1.amazonaws.com']);
  });

  test('DNS Firewall rules: allow the list (redirections trusted), NXDOMAIN for everything else; associated, mutation-protected', () => {
    const [group] = resources(H.json, 'AWS::Route53Resolver::FirewallRuleGroup');
    const rules = group.Properties.FirewallRules.map((r: any) => [r.Priority, r.Action, r.BlockResponse ?? null, r.FirewallDomainRedirectionAction ?? null]);
    expect(rules).toEqual([[100, 'ALLOW', null, 'TRUST_REDIRECTION_DOMAIN'], [200, 'BLOCK', 'NXDOMAIN', null]]);
    const [assoc] = resources(H.json, 'AWS::Route53Resolver::FirewallRuleGroupAssociation');
    expect(assoc.Properties.MutationProtection).toBe('ENABLED');
    expect(resources(H.json, 'AWS::Route53Resolver::ResolverQueryLoggingConfigAssociation')).toHaveLength(1);
  });

  const IFACE = ['autoscaling', 'ec2messages', 'kms', 'logs', 'monitoring', 'sqs', 'ssm', 'ssmmessages'];
  const svcName = (e: any): string => {
    const sn = e.Properties.ServiceName;
    const parts = typeof sn === 'string' ? [sn] : (sn['Fn::Join'][1] as unknown[]).filter((x) => typeof x === 'string');
    return parts.join('');
  };
  const ifaceEndpoints = (json: any) => resources(json, 'AWS::EC2::VPCEndpoint').filter((e) => e.Properties.VpcEndpointType === 'Interface');

  test('interface endpoints (§4): the eight services, private DNS, in the host VPC and its two public subnets, own group', () => {
    const eps = ifaceEndpoints(H.json);
    expect(eps).toHaveLength(8);
    expect(eps.map((e) => IFACE.filter((n) => svcName(e).endsWith(`.${n}`))).sort()).toEqual(IFACE.map((n) => [n]).sort());
    const hostVpc = resources(H.json, 'AWS::EC2::VPC').find((v) => v.Properties.CidrBlock === '10.45.0.0/24')!;
    const hostSubnets = resources(H.json, 'AWS::EC2::Subnet').filter((x) => x.Properties.VpcId?.Ref === hostVpc.id);
    expect(hostSubnets.map((x) => x.Properties.AvailabilityZone).sort()).toEqual(['us-east-1a', 'us-east-1b']);
    const endpointSg = resources(H.json, 'AWS::EC2::SecurityGroup').find((g) => g.Properties.GroupName === 'vettid-org-vault-endpoints')!;
    for (const e of eps) {
      expect(e.Properties.VpcId).toEqual({ Ref: hostVpc.id });
      expect(e.Properties.PrivateDnsEnabled).toBe(true);
      expect(e.Properties.SubnetIds.map((x: any) => x.Ref).sort()).toEqual(hostSubnets.map((x) => x.id).sort());
      expect(e.Properties.SecurityGroupIds).toEqual([{ 'Fn::GetAtt': [endpointSg.id, 'GroupId'] }]);
    }
  });

  test('endpoint group: TCP 443 from the host group only, no egress', () => {
    const hostSg = resources(H.json, 'AWS::EC2::SecurityGroup').find((g) => g.Properties.GroupName === 'vettid-org-vault-host')!;
    const sg = resources(H.json, 'AWS::EC2::SecurityGroup').find((g) => g.Properties.GroupName === 'vettid-org-vault-endpoints')!;
    const rules = [
      ...(sg.Properties.SecurityGroupIngress ?? []),
      ...resources(H.json, 'AWS::EC2::SecurityGroupIngress').filter((r) => str(r.Properties.GroupId).includes(sg.id)).map((r) => r.Properties),
    ];
    expect(rules).toHaveLength(1);
    expect(rules[0]).toEqual(expect.objectContaining({ IpProtocol: 'tcp', FromPort: 443, ToPort: 443 }));
    expect(rules[0].CidrIp).toBeUndefined();
    expect(str(rules[0].SourceSecurityGroupId)).toContain(hostSg.id);
    expect(sg.Properties.SecurityGroupEgress).toEqual([expect.objectContaining({ CidrIp: '255.255.255.255/32', Description: 'Disallow all traffic' })]);
  });

  test('endpoint policies: this account’s principals; this account’s resources where evaluated; SQS the vault account only', () => {
    const doc = (json: any, n: string) => ifaceEndpoints(json).find((e) => svcName(e) .endsWith(`.${n}`))!.Properties.PolicyDocument;
    const st = (acct: string, extra: object, sid: string, action: unknown, resource: unknown = '*', cond?: object) => ({
      Sid: sid, Effect: 'Allow', Principal: { AWS: '*' }, Action: action, Resource: resource,
      Condition: cond ?? { StringEquals: { 'aws:PrincipalAccount': acct, ...extra } },
    });
    // Prod: the API account differs from the vault account and must not appear.
    for (const [stage, A] of [['prod', '369484479783'], ['staging', '347272280361']] as const) {
      const X = stage === 'prod' ? H : host('staging');
      expect(X.config.vault!.account).toBe(A);
      if (stage === 'prod') expect(X.config.vault!.apiAccount).not.toBe(A);
      for (const n of ['kms', 'logs']) expect(doc(X.json, n).Statement).toEqual([st(A, { 'aws:ResourceAccount': [A] }, 'ThisAccountOnly', '*')]);
      for (const n of ['ssmmessages', 'ec2messages', 'monitoring', 'autoscaling']) expect(doc(X.json, n).Statement).toEqual([st(A, {}, 'ThisAccountOnly', '*')]);
      expect(doc(X.json, 'sqs').Statement).toEqual([
        st(A, {}, 'ThisAccountsPrincipalsNoResource', ['sqs:ListQueues', 'sqs:CreateQueue']),
        st(A, { 'aws:ResourceAccount': [A] }, 'ThisAccountQueues', '*'),
      ]);
      const ssm = doc(X.json, 'ssm').Statement;
      expect(ssm).toHaveLength(3);
      expect(ssm[0]).toEqual(st(A, { 'aws:ResourceAccount': [A] }, 'ThisAccountOnly', '*'));
      const { Resource, ...rest } = ssm[1];
      expect(rest).toEqual({ Sid: 'AwsOwnedDocuments', Effect: 'Allow', Principal: { AWS: '*' }, Action: ['ssm:GetDocument', 'ssm:DescribeDocument'], Condition: { StringEquals: { 'aws:PrincipalAccount': A } } });
      expect(Resource).toEqual({ 'Fn::Join': ['', ['arn:', { Ref: 'AWS::Partition' }, ':ssm:us-east-1::document/*']] });
      expect(ssm[2]).toEqual(st(A, {}, 'ThisAccountNodeRegistration', 'ssm:RegisterManagedInstance', '*', { StringEquals: { 'ssm:NodeAccountId': A } }));
    }
  });

  test('retained Elastic IPs: one per AZ, tagged, published as refs, attached to nothing', () => {
    const eips = resources(H.json, 'AWS::EC2::EIP');
    expect(eips).toHaveLength(2);
    for (const e of eips) {
      expect(e.DeletionPolicy).toBe('Retain');
      expect(e.UpdateReplacePolicy).toBe('Retain');
      expect(e.Properties.Domain).toBe('vpc');
      expect(e.Properties.InstanceId).toBeUndefined();
    }
    expect(eips.flatMap((e) => e.Properties.Tags.filter((t: any) => t.Key === 'vettid:az').map((t: any) => t.Value)).sort()).toEqual(['us-east-1a', 'us-east-1b']);
    expect(resources(H.json, 'AWS::EC2::EIPAssociation')).toHaveLength(0);
    const params = resources(H.json, 'AWS::SSM::Parameter');
    for (const az of ['a', 'b']) {
      const eip = eips.find((e) => e.Properties.Tags.some((t: any) => t.Key === 'vettid:az' && t.Value === `us-east-1${az}`))!;
      const val = (k: string) => params.find((p) => p.Properties.Name === `/vettid-org/prod/vault/proxy-eip-${az}-${k}`)!.Properties.Value;
      expect(val('allocation-id')).toEqual({ 'Fn::GetAtt': [eip.id, 'AllocationId'] });
      expect(val('address')).toEqual({ Ref: eip.id });
    }
  });

  test('unchanged by the endpoints: 443-to-any egress, public subnets with the internet route', () => {
    const sg = resources(H.json, 'AWS::EC2::SecurityGroup').find((g) => g.Properties.GroupName === 'vettid-org-vault-host')!;
    expect(sg.Properties.SecurityGroupEgress).toHaveLength(1);
    expect(resources(H.json, 'AWS::EC2::InternetGateway').filter((g) => g.id.startsWith('HostVpc'))).toHaveLength(1);
    const defaults = resources(H.json, 'AWS::EC2::Route').filter((r) => r.Properties.DestinationCidrBlock === '0.0.0.0/0' && r.id.startsWith('HostVpc'));
    expect(defaults).toHaveLength(2);
    const igw = resources(H.json, 'AWS::EC2::InternetGateway').find((g) => g.id.startsWith('HostVpc'))!;
    for (const r of defaults) expect(r.Properties.GatewayId).toEqual({ Ref: igw.id });
  });
});

describe('VettidOrgVaultHostStack: Image Builder infrastructure (§8.3)', () => {
  test('builds in the separate build VPC, as its own role, IMDSv2', () => {
    const [infra] = resources(H.json, 'AWS::ImageBuilder::InfrastructureConfiguration');
    expect(infra.Properties.InstanceMetadataOptions).toEqual({ HttpTokens: 'required', HttpPutResponseHopLimit: 1 });
    expect(infra.Properties.TerminateInstanceOnFailure).toBe(true);
    const buildVpc = resources(H.json, 'AWS::EC2::VPC').find((v) => v.Properties.CidrBlock === '10.46.0.0/26')!;
    const subnetId = infra.Properties.SubnetId.Ref;
    expect(str(H.json.Resources[subnetId].Properties.VpcId)).toContain(buildVpc.id);
    expect(infra.Properties.InstanceProfileName).not.toBe(VAULT_ROLE_NAMES.host);
    // The build VPC has no DNS Firewall association (it needs GitHub and the repos).
    const [assoc] = resources(H.json, 'AWS::Route53Resolver::FirewallRuleGroupAssociation');
    expect(str(assoc.Properties.VpcId)).not.toContain(buildVpc.id);
  });
});

describe('VettidOrgVaultHostStack: scaler (§8.6)', () => {
  const fn = () => resources(H.json, 'AWS::Lambda::Function').find((f) => f.Properties.FunctionName === 'vettid-org-vault-scaler')!;

  test('one at a time (reserved concurrency 1); caps 2 per release, 6 total, 30 idle minutes', () => {
    expect(fn().Properties.ReservedConcurrentExecutions).toBe(1);
    expect(fn().Properties.Environment.Variables).toMatchObject({ CAP_PER_RELEASE: '2', CAP_TOTAL: '6', IDLE_MINUTES: '30', TABLE_VAULT_RELEASES: 'vettid-org-vault-releases' });
  });

  test('triggered by start requests on the vault-releases stream (from SSM) and every minute', () => {
    const [esm] = resources(H.json, 'AWS::Lambda::EventSourceMapping');
    expect(str(esm.Properties.EventSourceArn)).toMatch(/vaultvaultreleasesstreamarn/);
    expect(JSON.parse(esm.Properties.FilterCriteria.Filters[0].Pattern)).toEqual({
      eventName: ['MODIFY'],
      dynamodb: { NewImage: { start_requested_at: { S: [{ exists: true }] } } },
    });
    const rules = resources(H.json, 'AWS::Events::Rule').map((r) => r.Properties.ScheduleExpression).filter(Boolean);
    expect(rules.sort()).toEqual(['rate(1 minute)', 'rate(5 minutes)']);
  });

  test('least privilege: desired capacity only on tagged vault groups; only its own markers on release rows', () => {
    const role = fn().Properties.Role['Fn::GetAtt'][0];
    const st = resources(H.json, 'AWS::IAM::Policy').filter((p) => str(p.Properties.Roles).includes(role)).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const actions = st.flatMap((s) => asList(s.Action)).sort();
    expect(actions).toEqual(
      [
        'autoscaling:DescribeAutoScalingGroups', 'autoscaling:SetDesiredCapacity', 'dynamodb:DescribeStream', 'dynamodb:GetRecords',
        'dynamodb:GetShardIterator', 'dynamodb:ListStreams', 'dynamodb:Query', 'dynamodb:Scan', 'dynamodb:UpdateItem',
      ].sort(),
    );
    const set = st.find((s) => s.Action === 'autoscaling:SetDesiredCapacity')!;
    expect(set.Resource).toBe('arn:aws:autoscaling:us-east-1:369484479783:autoScalingGroup:*:autoScalingGroupName/vettid-org-vault-r*');
    expect(set.Condition).toEqual({ StringEquals: { 'aws:ResourceTag/vettid:vault-scaler': 'managed' } });
    const upd = st.find((s) => s.Action === 'dynamodb:UpdateItem')!;
    expect(upd.Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['release', 'start_issued_at', 'busy_at']);
  });
});

describe('VettidOrgVaultHostStack: manifest sync (§7)', () => {
  const fn = () => resources(H.json, 'AWS::Lambda::Function').find((f) => f.Properties.FunctionName === 'vettid-org-vault-manifest-sync')!;

  test('fetches the channel’s manifest; pinned keys from config', () => {
    expect(fn().Properties.Environment.Variables).toMatchObject({
      MANIFEST_URL: 'https://vettid.org/.well-known/vettid/pcr-manifest.json',
      PINNED_KEYS: JSON.stringify(channelVault('prod').vault.manifestKeys), // key A (W7)
      DATA_BUCKET: 'vettid-org-vault-data-369484479783',
      SSM_RELEASES_PATH: '/vettid-org/prod/vault/releases/',
    });
    expect(host('staging').json.Resources).toBeDefined();
  });

  test('writes routing attributes only, never start requests, rescue or scaler markers; never writes manifests/', () => {
    const role = fn().Properties.Role['Fn::GetAtt'][0];
    const st = resources(H.json, 'AWS::IAM::Policy').filter((p) => str(p.Properties.Roles).includes(role)).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const upd = st.find((s) => s.Action === 'dynamodb:UpdateItem')!;
    const attrs: string[] = upd.Condition['ForAllValues:StringEquals']['dynamodb:Attributes'];
    for (const a of ['start_requested_at', 'start_requests', 'rescue', 'start_issued_at', 'busy_at']) expect(attrs).not.toContain(a);
    expect(st.flatMap((s) => asList(s.Action))).not.toContain('s3:PutObject');
  });
});

describe('VettidOrgVaultHostStack: queue, logs, alarms, refs (§8.5, §8.7)', () => {
  test('the shared DLQ and the host log group carry the names the host role is granted', () => {
    H.t.hasResourceProperties('AWS::SQS::Queue', { QueueName: 'vettid-org-vault-dlq', SqsManagedSseEnabled: true });
    H.t.hasResourceProperties('AWS::Logs::LogGroup', { LogGroupName: '/vettid-org/prod/vault-host', RetentionInDays: 30 });
  });

  test('every alarm notifies the vault alerts topic (admin email)', () => {
    H.t.hasResourceProperties('AWS::SNS::Subscription', { Protocol: 'email', Endpoint: 'admin@vettid.org' });
    const alarms = resources(H.json, 'AWS::CloudWatch::Alarm');
    expect(alarms.length).toBeGreaterThanOrEqual(15);
    for (const a of alarms) expect(str(a.Properties.AlarmActions)).toContain('Alerts');
    const names = alarms.map((a) => a.Properties.AlarmName).sort();
    expect(names).toEqual(
      expect.arrayContaining([
        'vettid-org-vault-dlq-not-empty', 'vettid-org-vault-control-queue-age', 'vettid-org-vault-start-unfulfilled', 'vettid-org-vault-start-blocked',
        'vettid-org-vault-active-release-down', 'vettid-org-vault-manifest-rejected', 'vettid-org-vault-manifest-not-in-bucket',
        'vettid-org-vault-unlocked-vaults', 'vettid-org-vault-relay-in-flight', 'vettid-org-vault-relay-stream-wait',
        'vettid-org-vault-relay-growth-refused', 'vettid-org-vault-relay-connection-churn', 'vettid-org-vault-relay-stream-limit',
        'vettid-org-vault-host-time-source', 'vettid-org-vault-state-unsaved',
      ]),
    );
  });

  test('the data bucket\'s size (S3\'s daily metric, every version) alarms over 10 GiB, on both channels', () => {
    for (const [h, name, bucket] of [[H, 'vettid-org-vault-data-bucket-size', 'vettid-org-vault-data-369484479783'], [host('staging'), 'vettid-org-staging-vault-data-bucket-size', 'vettid-org-staging-vault-data-347272280361']] as const) {
      const [a] = resources(h.json, 'AWS::CloudWatch::Alarm').filter((x) => x.Properties.AlarmName === name);
      expect(a.Properties).toMatchObject({
        Namespace: 'AWS/S3',
        MetricName: 'BucketSizeBytes',
        Dimensions: expect.arrayContaining([{ Name: 'BucketName', Value: bucket }, { Name: 'StorageType', Value: 'StandardStorage' }]),
        Statistic: 'Maximum',
        Period: 86400,
        Threshold: 10 * 1024 ** 3,
        ComparisonOperator: 'GreaterThanThreshold',
        EvaluationPeriods: 2,
        DatapointsToAlarm: 1,
        TreatMissingData: 'notBreaching',
      });
      expect(a.Properties.Threshold).toBe(VAULT_DATA_BUCKET_ALARM_BYTES);
      expect(str(a.Properties.AlarmActions)).toContain('Alerts');
    }
  });

  test('the alerts topic admits this account\'s CloudWatch alarms beside the CloudTrail rules (#214\'s fault)', () => {
    const [policy] = resources(H.json, 'AWS::SNS::TopicPolicy');
    const st = policy.Properties.PolicyDocument.Statement;
    expect(st.map((s: any) => s.Principal.Service).sort()).toEqual(['cloudwatch.amazonaws.com', 'events.amazonaws.com']);
    const cw = st.find((s: any) => s.Principal.Service === 'cloudwatch.amazonaws.com');
    expect(cw).toMatchObject({ Sid: 'AlarmsOfThisAccount', Effect: 'Allow', Action: 'sns:Publish', Resource: { Ref: expect.stringMatching(/^Alerts/) } });
    expect(cw.Condition.StringEquals).toEqual({ 'aws:SourceAccount': '369484479783' });
    expect(str(cw.Condition.ArnLike)).toContain(':cloudwatch:us-east-1:369484479783:alarm:*');
  });

  describe.each([['prod', H.json, 'vettid-org'], ['staging', host('staging').json, 'vettid-org-staging']])('the parent\'s metrics, %s (§8.7, VAULT-RELAY-SCALING §6)', (stage, json, prefix) => {
    const byName = (n: string) => resources(json, 'AWS::CloudWatch::Alarm').find((a) => a.Properties.AlarmName === `${prefix}-${n}`)!;
    const q = (fn: string, m: string) => `SELECT ${fn}(${m}) FROM SCHEMA("VettID/Vault", InstanceId)`;

    test('the queries read the parent\'s namespace by instance only', () => {
      expect(VAULT_HOST_METRIC_SCHEMA).toBe('SCHEMA("VettID/Vault", InstanceId)');
    });

    test.each([
      ['vault-unlocked-vaults', q('MAX', 'UnlockedVaults'), 400, 5],
      ['vault-relay-in-flight', q('MAX', 'RelayRequestsInFlight'), 1638, 3],
      ['vault-relay-stream-wait', q('MAX', 'RelayStreamWaitMax'), 1000, 1],
      ['vault-relay-growth-refused', q('SUM', 'RelayGrowthRefused'), 0, 1],
      ['vault-state-unsaved', q('SUM', 'VaultStateUnsaved'), 0, 1],
    ])('%s: the worst instance, by a Metrics Insights query', (name, expression, threshold, periods) => {
      expect(byName(name).Properties).toMatchObject({
        ComparisonOperator: 'GreaterThanThreshold',
        Threshold: threshold,
        EvaluationPeriods: periods,
        DatapointsToAlarm: periods,
        TreatMissingData: 'notBreaching',
        Metrics: [{ Id: 'q', Expression: expression, Period: 60, ReturnData: true }],
      });
      expect(str(byName(name).Properties.AlarmActions)).toContain('Alerts');
    });

    test('in flight: 80 % of 16 connections of 128 streams', () => {
      const L = VAULT_HOST_METRIC_LIMITS;
      expect(Math.floor(L.inFlightShare * L.relayConnections * L.relayStreams)).toBe(1638);
    });

    test('churn: connections opened in an hour over every instance, against a fixed number', () => {
      const a = byName('vault-relay-connection-churn').Properties;
      expect(a).toMatchObject({ ComparisonOperator: 'GreaterThanThreshold', Threshold: 64, EvaluationPeriods: 1, DatapointsToAlarm: 1, TreatMissingData: 'notBreaching' });
      expect(a.Metrics).toEqual([{ Id: 'q', Expression: q('SUM', 'EgressOpenedRelay'), Period: 3600, ReturnData: true }]);
      // Twice a full set of 16 connections replaced twice in the hour.
      expect(VAULT_HOST_METRIC_LIMITS.relayOpenedPerHour).toBe(2 * 2 * VAULT_HOST_METRIC_LIMITS.relayConnections);
    });

    test('an alarm holds at most one Metrics Insights query and nothing beside it (CloudWatch refuses more: "Invalid metrics list")', () => {
      const withQuery = resources(json, 'AWS::CloudWatch::Alarm').filter((a) => (a.Properties.Metrics ?? []).some((m: any) => /^SELECT /.test(m.Expression ?? '')));
      expect(withQuery).toHaveLength(7); // the control-queue age and the parent's six
      for (const a of withQuery) {
        expect(a.Properties.Metrics).toHaveLength(1);
        expect(a.Properties.Metrics[0].ReturnData).toBe(true);
      }
    });

    test('the stream limit: a filter on the host log (plain fields), then an alarm', () => {
      const f = resources(json, 'AWS::Logs::MetricFilter').find((x) => x.Properties.MetricTransformations[0].MetricName === 'RelayStreamLimitSuspect')!;
      expect(f.Properties.FilterPattern).toBe('{ ($.msg = "metrics") && ($.relay_waiting > 0) && (($.relay_streams = 0) || ($.relay_streams = 100)) }');
      expect(f.Properties.MetricTransformations).toEqual([{ MetricNamespace: 'VettID/Vault', MetricName: 'RelayStreamLimitSuspect', MetricValue: '1' }]);
      expect(str(f.Properties.LogGroupName)).toContain('HostLogs');
      expect(byName('vault-relay-stream-limit').Properties).toMatchObject({
        Namespace: 'VettID/Vault',
        MetricName: 'RelayStreamLimitSuspect',
        Statistic: 'Sum',
        Period: 60,
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
        EvaluationPeriods: 3,
        DatapointsToAlarm: 2,
        TreatMissingData: 'notBreaching',
      });
    });

    test(`${stage}: the time source: a filter on the host log for "warning: time:", then an alarm (card #31640)`, () => {
      const f = resources(json, 'AWS::Logs::MetricFilter').find((x) => x.Properties.MetricTransformations[0].MetricName === 'HostTimeWarning')!;
      expect(f.Properties.FilterPattern).toBe('"warning: time:"');
      expect(f.Properties.MetricTransformations).toEqual([{ MetricNamespace: 'VettID/Vault', MetricName: 'HostTimeWarning', MetricValue: '1' }]);
      expect(str(f.Properties.LogGroupName)).toContain('HostLogs');
      const a = byName('vault-host-time-source');
      expect(a.Properties).toMatchObject({
        Namespace: 'VettID/Vault',
        MetricName: 'HostTimeWarning',
        Statistic: 'Sum',
        Period: 300,
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
        EvaluationPeriods: 1,
        TreatMissingData: 'notBreaching',
      });
      expect(str(a.Properties.AlarmActions)).toContain('Alerts');
    });

    test(`${stage}: no alarm names an instance, and none carries a per-instance dimension`, () => {
      for (const a of resources(json, 'AWS::CloudWatch::Alarm')) expect(str(a.Properties)).not.toMatch(/"InstanceId"|i-[0-9a-f]{8}/);
    });
  });

  test('CloudTrail rules: key deletion/rescue/policy, lockout bypass, the pinned roles', () => {
    const patterns = resources(H.json, 'AWS::Events::Rule').map((r) => r.Properties.EventPattern).filter(Boolean);
    const names = patterns.flatMap((p) => p.detail.eventName);
    expect(names).toEqual(expect.arrayContaining(['ScheduleKeyDeletion', 'CancelKeyDeletion', 'EnableKey', 'PutKeyPolicy', 'CreateKey', 'DeleteRole', 'UpdateAssumeRolePolicy']));
    const bypass = patterns.find((p) => p.detail.eventName.includes('CreateKey'));
    expect(bypass.detail.requestParameters).toEqual({ bypassPolicyLockoutSafetyCheck: [true] });
    expect(str(patterns)).toContain('vettid-org-vault-host');
    expect(str(patterns)).toContain('vettid-org-vault-key-retirement');
  });

  test('the smoke key admits the configured releases’ PCR0s only; none without releases', () => {
    const key = (json: any) => resources(json, 'AWS::KMS::Key')[0];
    const attested = (json: any) => key(json).Properties.KeyPolicy.Statement.filter((s: any) => s.Condition?.StringEqualsIgnoreCase);
    expect(attested(H.json).map((s: any) => s.Condition.StringEqualsIgnoreCase['kms:RecipientAttestation:ImageSha384'])).toEqual([[SPEC.pcr0], [SPEC.pcr0]]);
    expect(attested(host('prod').json)).toEqual([]);
  });

  test('refs for the release stacks and the hosts’ boot', () => {
    const names = resources(H.json, 'AWS::SSM::Parameter').map((p) => p.Properties.Name).sort();
    expect(names).toEqual(
      [
        'alerts-topic-arn', 'dlq-arn', 'host-log-group', 'host-security-group-id', 'host-subnet-ids', 'image-builder-infra-arn', 'proxy-eip-a-address', 'proxy-eip-a-allocation-id',
        'proxy-eip-b-address', 'proxy-eip-b-allocation-id', 'relay-host', 'smoke-key-arn',
      ].map((k) => `/vettid-org/prod/vault/${k}`),
    );
  });
});

describe('VettidOrgVaultRelease<N>Stack (synthetic release 7)', () => {
  test('release entries are validated', () => {
    expect(() => validateReleaseSpec({ ...SPEC, tag: 'v7' }, 'prod')).toThrow(/tag/);
    expect(() => validateReleaseSpec({ ...SPEC, pcr0: '0'.repeat(96) }, 'prod')).toThrow(/debug/);
    expect(() => validateReleaseSpec({ ...SPEC, maxInstances: 3 as never }, 'prod')).toThrow(/maxInstances/);
    expect(() => validateReleaseSpec(SPEC, 'staging')).toThrow(/channel/);
    expect(() => validateReleaseList([SPEC, { ...SPEC }], 'prod')).toThrow(/twice/);
    expect(() => validateReleaseList([SPEC, { ...SPEC, release: 8, tag: 'release/prod/8' }], 'prod')).toThrow(/PCR0/);
  });

  test('launch template: m7g.large, enclaves, IMDSv2 hop 1, the host instance profile, no key pair, encrypted gp3', () => {
    const [lt] = resources(R.json, 'AWS::EC2::LaunchTemplate');
    const d = lt.Properties.LaunchTemplateData;
    expect(d).toMatchObject({
      InstanceType: 'm7g.large',
      EnclaveOptions: { Enabled: true },
      MetadataOptions: { HttpTokens: 'required', HttpPutResponseHopLimit: 1 },
      IamInstanceProfile: { Name: 'vettid-org-vault-host' },
      BlockDeviceMappings: [{ DeviceName: '/dev/xvda', Ebs: { VolumeSize: 20, VolumeType: 'gp3', Encrypted: true } }],
      NetworkInterfaces: [expect.objectContaining({ AssociatePublicIpAddress: true })],
    });
    expect(d.KeyName).toBeUndefined();
    expect(str(d.NetworkInterfaces[0].Groups)).toMatch(/vaulthostsecuritygroupid/);
    expect(str(d.ImageId)).toMatch(/ImageId/);
  });

  test('user data only writes host.env: SSM prefix, region, release, group and hook', () => {
    const [lt] = resources(R.json, 'AWS::EC2::LaunchTemplate');
    const ud = lt.Properties.LaunchTemplateData.UserData['Fn::Base64'];
    expect(ud).toBe(
      [
        '#cloud-config', 'write_files:', '  - path: /etc/vettid/host.env', '    owner: root:root', "    permissions: '0644'", '    content: |',
        '      VETTID_SSM_PREFIX=/vettid-org/prod/vault', '      VETTID_REGION=us-east-1', '      VETTID_RELEASE=7',
        '      VETTID_ASG_NAME=vettid-org-vault-r7', '      VETTID_LIFECYCLE_HOOK=vault-drain', '',
      ].join('\n'),
    );
  });

  test('group: min/max from the entry, no desired capacity (the scaler owns it), no update policy, drain hook, scaler tags', () => {
    const [g] = resources(R.json, 'AWS::AutoScaling::AutoScalingGroup');
    expect(g.Properties).toMatchObject({ AutoScalingGroupName: 'vettid-org-vault-r7', MinSize: '0', MaxSize: '2' });
    expect(g.Properties.DesiredCapacity).toBeUndefined();
    expect(g.UpdatePolicy).toBeUndefined();
    expect(g.Properties.LifecycleHookSpecificationList).toEqual([
      { LifecycleHookName: 'vault-drain', LifecycleTransition: 'autoscaling:EC2_INSTANCE_TERMINATING', HeartbeatTimeout: 300, DefaultResult: 'CONTINUE' },
    ]);
    expect(g.Properties.Tags).toEqual(
      expect.arrayContaining([
        { Key: 'vettid:vault-scaler', Value: 'managed', PropagateAtLaunch: false },
        { Key: 'vettid:vault-release', Value: '7', PropagateAtLaunch: true },
        { Key: 'vettid:vault-pcr0', Value: SPEC.pcr0, PropagateAtLaunch: true },
      ]),
    );
    expect(str(g.Properties.VPCZoneIdentifier)).toMatch(/vaulthostsubnetids/);
    R.t.hasResourceProperties('AWS::SSM::Parameter', { Name: '/vettid-org/prod/vault/releases/7/group-name', Value: 'vettid-org-vault-r7' });
  });

  test('AMI: Image Builder on the pinned base AMI, content-hashed names, built in the host stack’s infrastructure', () => {
    const [recipe] = resources(R.json, 'AWS::ImageBuilder::ImageRecipe');
    expect(recipe.Properties.ParentImage).toBe(SPEC.baseAmi);
    expect(recipe.Properties.Name).toMatch(/^vettid-org-vault-r7-[0-9a-f]{10}$/);
    const [image] = resources(R.json, 'AWS::ImageBuilder::Image');
    expect(str(image.Properties.InfrastructureConfigurationArn)).toMatch(/vaultimagebuilderinfraarn/);
    // A new base AMI is a new recipe (and image); the same inputs keep the name.
    expect(release({ ...SPEC, baseAmi: 'ami-0123456789abcdef0' }).json).not.toEqual(R.json);
    expect(resources(release().json, 'AWS::ImageBuilder::ImageRecipe')[0].Properties.Name).toBe(recipe.Properties.Name);
  });

  test('the build component pins and verifies every input, and never runs a debug enclave', () => {
    const [c] = resources(R.json, 'AWS::ImageBuilder::Component');
    const doc: string = c.Properties.Data;
    expect(doc).toBe(renderBuildComponent(SPEC));
    for (const pin of [SPEC.pcr0, SPEC.measurementsSha256, SPEC.hostFilesSha256, SPEC.sourceCommit, SPEC.tag, SPEC.nitroCliVersion]) expect(doc).toContain(pin);
    expect(doc).toContain('https://github.com/${REPO}/releases/download/${TAG}');
    expect(doc).toContain('https://raw.githubusercontent.com/${REPO}/${COMMIT}/deploy/host');
    expect(doc).toContain('nitro-cli describe-eif');
    expect(doc).toContain('sha256sum --quiet --strict -c SHA256SUMS');
    expect(doc).not.toMatch(/debug-mode/);
  });

  test('the component script is valid bash', () => {
    const doc = renderBuildComponent(SPEC);
    const script = doc.split('            - |\n')[1].split('\n').map((l) => l.replace(/^ {14}/, '')).join('\n');
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vault-comp-')), 'build.sh');
    fs.writeFileSync(f, script);
    expect(() => execFileSync('bash', ['-n', f])).not.toThrow();
    expect(script.startsWith('set -euo pipefail\n')).toBe(true);
  });

  test('a staging release gets staging names', () => {
    const s = release({ ...SPEC, channel: 'staging', tag: 'release/staging/7' }, 'staging');
    expect(s.stack.account).toBe('347272280361');
    s.t.hasResourceProperties('AWS::AutoScaling::AutoScalingGroup', { AutoScalingGroupName: 'vettid-org-staging-vault-r7' });
    s.t.hasResourceProperties('AWS::SSM::Parameter', { Name: '/vettid-org/staging/vault/releases/7/group-name' });
  });

  test('an alarm when the group cannot keep its desired capacity in service', () => {
    R.t.hasResourceProperties('AWS::CloudWatch::Alarm', {
      AlarmName: 'vettid-org-vault-r7-short',
      AlarmActions: [Match.objectLike({ Ref: Match.stringLikeRegexp('alertstopicarn') })],
    });
  });
});
