import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../lib/app';
import { loadConfig } from '../lib/config';
import { VettidOrgCallsStack, CALLS_STUB_CODE } from '../lib/stacks/calls-stack';
import { VettidOrgCallsDataStack } from '../lib/stacks/calls-data-stack';

/** The calling service's first stacks (CALLING-SERVICE §8.2; CALLS-PLAN §13.3 step 2). */
const STAGING = '347272280361';
const cfg = (context: Record<string, unknown>) => loadConfig(new cdk.App({ context }).node);
const of = (json: any, type: string): any[] => Object.values<any>(json.Resources ?? {}).filter((r) => r.Type === type);

function synth(context: Record<string, unknown>) {
  const app = new cdk.App({ context: { 'aws:cdk:bundling-stacks': [], stage: 'staging', ...context } });
  buildApp(app);
  const out = new Map<string, any>();
  for (const c of app.node.children) if (c instanceof cdk.Stack) out.set(c.stackName, Template.fromStack(c).toJSON());
  return out;
}

const dir = mkdtempSync(join(tmpdir(), 'calls-'));
const zip = join(dir, 'issuer.zip');
writeFileSync(zip, 'not really a zip');
const SHA = createHash('sha256').update('not really a zip').digest('hex');
const ARCHIVE = { stagingCallsIssuer: `https://github.com/vettid/vettid-calls/releases/download/t/issuer.zip@sha256:${SHA}`, stagingCallsIssuerFile: zip };

describe('context', () => {
  test('nothing without callsStages; the prod app ignores the staging keys', () => {
    expect(cfg({ stage: 'staging' }).calls).toBeUndefined();
    expect(cfg({ callsStages: 'staging', callsIssuerStub: true }).calls).toBeUndefined();
    expect(cfg({ stage: 'staging', callsStages: 'staging' }).calls?.issuer).toEqual({ kind: 'none' });
  });
  test('names', () => {
    const c = cfg({ stage: 'staging', callsStages: 'staging', callsIssuerStub: 'true' }).calls!;
    expect([c.host, c.turnHost, c.issuer.kind]).toEqual(['calls.staging.vettid.org', 'turn.staging.vettid.org', 'stub']);
  });
  // The vault hosts' DNS Firewall entry (VaultConfig.callsHost) is the name this front serves.
  test('the issuer front is the name staging vault hosts may reach', () => {
    const c = cfg({ stage: 'staging', callsStages: 'staging', callsIssuerStub: 'true' });
    expect(c.vault!.callsHost).toBe(c.calls!.host);
  });
  test('refusals', () => {
    expect(() => cfg({ stage: 'staging', callsStages: 'prod' })).toThrow(/no production calling service/);
    expect(() => cfg({ callsStages: 'prod' })).toThrow(/no production calling service/);
    expect(() => cfg({ stage: 'staging', callsIssuerStub: true })).toThrow(/does not name/);
    expect(() => cfg({ stage: 'staging', callsStages: 'staging', callsIssuerStub: true, ...ARCHIVE })).toThrow(/never runs beside/);
    expect(() => cfg({ stage: 'staging', callsStages: 'staging', stagingCallsIssuer: 'ghcr.io/x:latest', stagingCallsIssuerFile: zip })).toThrow(/expected <https:\/\/github\.com\/… URL>/);
    expect(() => cfg({ stage: 'staging', callsStages: 'staging', stagingCallsIssuer: ARCHIVE.stagingCallsIssuer })).toThrow(/stagingCallsIssuer: its archive is not downloaded .*npm run calls:fetch/);
    expect(() => cfg({ stage: 'staging', callsStages: 'staging', callsIssuerStub: 'yes' })).toThrow(/true or false/);
  });
});

describe('the stub (handshake test)', () => {
  const t = synth({ callsStages: 'staging', callsIssuerStub: true });
  const front = t.get('VettidOrgCallsStack');

  test('the stack set: data and service, nothing of the existing stacks changes', () => {
    expect([...t.keys()].filter((k) => /Calls/.test(k)).sort()).toEqual(['VettidOrgCallsDataStack', 'VettidOrgCallsStack']);
    const without = synth({});
    for (const [name, json] of without) expect(JSON.stringify(t.get(name))).toBe(JSON.stringify(json));
  });

  test('the front: CloudFront, HTTP/2, TLS 1.3 only, https only, no access log, no cache', () => {
    const [d] = of(front, 'AWS::CloudFront::Distribution');
    const c = d.Properties.DistributionConfig;
    expect(c.Aliases).toEqual(['calls.staging.vettid.org']);
    expect(c.HttpVersion).toBe('http2');
    expect(c.ViewerCertificate.MinimumProtocolVersion).toBe('TLSv1.3_2025');
    expect(c.ViewerCertificate.SslSupportMethod).toBe('sni-only');
    expect(c.Logging).toBeUndefined();
    expect(c.DefaultCacheBehavior.ViewerProtocolPolicy).toBe('https-only');
    expect(c.DefaultCacheBehavior.AllowedMethods).toHaveLength(7);
    expect(c.WebACLId).toBeUndefined();
    expect(of(front, 'AWS::CertificateManager::Certificate')[0].Properties.DomainName).toBe('calls.staging.vettid.org');
    expect(of(front, 'AWS::Route53::RecordSet').map((r) => r.Properties.Type).sort()).toEqual(['A', 'AAAA']);
  });

  test('the origin is the stub: no secret, no key, no metrics, logs to the data stack\'s group', () => {
    const [f] = of(front, 'AWS::Lambda::Function');
    expect(f.Properties.Code.ZipFile).toBe(CALLS_STUB_CODE);
    expect(f.Properties.Environment).toBeUndefined();
    expect(f.Properties.ReservedConcurrentExecutions).toBe(4);
    expect(f.Properties.LoggingConfig).toMatchObject({ LogFormat: 'JSON', SystemLogLevel: 'WARN', LogGroup: '/vettid-org/staging/calls-issuer' });
    const doc = JSON.stringify(of(front, 'AWS::IAM::Policy'));
    expect(doc).not.toMatch(/secretsmanager|kms:|PutMetricData/);
    expect(of(front, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName)).toEqual(['vettid-org-staging-calls-issuer-invocations']);
    expect(of(front, 'AWS::CloudWatch::Alarm')[0].Properties).toMatchObject({ Threshold: 1000, Period: 300, MetricName: 'Invocations' });
    expect(front.Outputs.IssuerKind.Value).toBe('stub');
    expect(CALLS_STUB_CODE).not.toMatch(/event\.(body|headers)/);
  });

  test('no log group, log bucket or flow log in the service stack', () => {
    for (const type of ['AWS::Logs::LogGroup', 'AWS::S3::Bucket', 'AWS::EC2::FlowLog']) expect(of(front, type)).toEqual([]);
  });
});

describe('the data stack', () => {
  const data = synth({ callsStages: 'staging', callsIssuerStub: true }).get('VettidOrgCallsDataStack');
  test('two keys, three 14-day retained log groups, alarm topic; terminationProtection', () => {
    expect(of(data, 'AWS::KMS::Alias').map((a) => a.Properties.AliasName)).toEqual(['alias/vettid-org-calls', 'alias/vettid-org-calls-tls']);
    const g = of(data, 'AWS::Logs::LogGroup');
    expect(g.map((x) => x.Properties.LogGroupName).sort()).toEqual(['/vettid-org/staging/calls-issuer', '/vettid-org/staging/calls-renewer', '/vettid-org/staging/calls-server']);
    for (const x of g) expect([x.Properties.RetentionInDays, x.DeletionPolicy]).toEqual([14, 'RetainExceptOnCreate']);
    expect(of(data, 'AWS::SNS::Topic')[0].Properties.TopicName).toBe('vettid-org-calls-alerts');
    // everything in the data stack is retained
    expect(of(data, 'AWS::SNS::Topic')[0].DeletionPolicy).toBe('Retain');
    for (const k of of(data, 'AWS::KMS::Key')) expect([k.DeletionPolicy, k.Properties.EnableKeyRotation]).toEqual(['Retain', true]);
    expect(of(data, 'AWS::SSM::Parameter').map((p) => p.Properties.Name)).toEqual(['/vettid-org/staging/calls/key-arn', '/vettid-org/staging/calls/tls-key-arn']);
    // No stack creates a secret (§8.3, §8.5): the operator does.
    expect(of(data, 'AWS::SecretsManager::Secret')).toEqual([]);
  });
  // The key policies, whole: every statement's principal, actions,
  // resources and conditions, with each ARN resolved to its full string
  // (the account and region pinned; no trailing wildcard but Secrets
  // Manager's six-character suffix).
  describe('the key policies, exactly', () => {
    const resolve = (x: any): any => {
      if (Array.isArray(x)) return x.map(resolve);
      if (x && typeof x === 'object') {
        if ('Fn::Join' in x) return x['Fn::Join'][1].map(resolve).join(x['Fn::Join'][0]);
        if ('Ref' in x && x.Ref === 'AWS::Partition') return 'aws';
        if ('Ref' in x || 'Fn::GetAtt' in x) throw new Error(`unresolved ${JSON.stringify(x)}`);
        return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, resolve(v)]));
      }
      return x;
    };
    const keyId = (alias: string) => {
      const a = of(data, 'AWS::KMS::Alias').filter((x) => x.Properties.AliasName === alias);
      expect(a).toHaveLength(1);
      return a[0].Properties.TargetKeyId['Fn::GetAtt'][0] as string;
    };
    const policy = (alias: string) => {
      const k = data.Resources[keyId(alias)];
      expect(k.Type).toBe('AWS::KMS::Key');
      expect(k.Properties.KeyPolicy.Version).toBe('2012-10-17');
      return resolve(k.Properties.KeyPolicy.Statement);
    };
    const root = { AWS: `arn:aws:iam::${STAGING}:root` };
    const owner = `arn:aws:iam::${STAGING}:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_VettIDAdmin_*`;
    const role = (r: string) => `arn:aws:iam::${STAGING}:role/vettid-org-staging-calls-${r}`;
    const secret = (n: string) => `arn:aws:secretsmanager:us-east-1:${STAGING}:secret:vettid-org/staging/calls/${n}-??????`;
    const viaSm = 'secretsmanager.us-east-1.amazonaws.com';
    const ADMIN = [
      'kms:Describe*', 'kms:Get*', 'kms:List*',
      'kms:CreateAlias', 'kms:UpdateAlias', 'kms:DeleteAlias',
      'kms:PutKeyPolicy', 'kms:UpdateKeyDescription',
      'kms:EnableKey', 'kms:DisableKey', 'kms:EnableKeyRotation', 'kms:DisableKeyRotation',
      'kms:TagResource', 'kms:UntagResource', 'kms:RevokeGrant', 'kms:RetireGrant',
      'kms:ScheduleKeyDeletion', 'kms:CancelKeyDeletion',
    ];
    const admin = { Sid: 'AdministerButNotDecrypt', Effect: 'Allow', Principal: root, Action: ADMIN, Resource: '*' };

    test('the TURN key: the issuer, the server and the owner decrypt; nothing of the renewer or the TLS secrets', () => {
      expect(policy('alias/vettid-org-calls')).toEqual([
        admin,
        { Sid: 'OwnerWritesAndReadsSecret', Effect: 'Allow', Principal: root, Action: ['kms:GenerateDataKey', 'kms:Decrypt'], Resource: '*',
          Condition: { ArnLike: { 'aws:PrincipalArn': owner }, StringEquals: { 'kms:ViaService': viaSm } } },
        ...['issuer', 'server'].map((r) => ({
          Sid: `${r[0].toUpperCase()}${r.slice(1)}Decrypts`, Effect: 'Allow', Principal: root, Action: 'kms:Decrypt', Resource: '*',
          Condition: { ArnEquals: { 'aws:PrincipalArn': role(r) }, StringEquals: { 'kms:ViaService': viaSm }, StringLike: { 'kms:EncryptionContext:SecretARN': secret('turn-secret') } },
        })),
      ]);
    });

    test('(0.3.0, §8.5) the TLS key: the renewer both secrets, the server the certificate, the owner creates and only passes the key-access check', () => {
      const both = { 'kms:EncryptionContext:SecretARN': [secret('tls-cert'), secret('acme-account')] };
      expect(policy('alias/vettid-org-calls-tls')).toEqual([
        admin,
        { Sid: 'OwnerCreatesSecrets', Effect: 'Allow', Principal: root, Action: 'kms:GenerateDataKey', Resource: '*',
          Condition: { ArnLike: { 'aws:PrincipalArn': owner }, StringEquals: { 'kms:ViaService': viaSm }, StringLike: both } },
        { Sid: 'OwnerKeyAccessCheck', Effect: 'Allow', Principal: root, Action: 'kms:Decrypt', Resource: '*',
          Condition: {
            ArnLike: { 'aws:PrincipalArn': owner },
            StringEquals: { 'kms:ViaService': viaSm, 'kms:EncryptionContext:SecretVersionId': 'RequestToValidateKeyAccess' },
            StringLike: both,
          } },
        { Sid: 'RenewerReadsAndPuts', Effect: 'Allow', Principal: root, Action: ['kms:GenerateDataKey', 'kms:Decrypt'], Resource: '*',
          Condition: { ArnEquals: { 'aws:PrincipalArn': role('renewer') }, StringEquals: { 'kms:ViaService': viaSm }, StringLike: both } },
        { Sid: 'ServerReadsCertificate', Effect: 'Allow', Principal: root, Action: 'kms:Decrypt', Resource: '*',
          Condition: { ArnEquals: { 'aws:PrincipalArn': role('server') }, StringEquals: { 'kms:ViaService': viaSm }, StringLike: { 'kms:EncryptionContext:SecretARN': secret('tls-cert') } } },
      ]);
    });

    test('the SSM refs name each key by its own ARN', () => {
      const ref = (name: string) => {
        const p = of(data, 'AWS::SSM::Parameter').filter((x) => x.Properties.Name === name);
        expect(p).toHaveLength(1);
        return p[0].Properties.Value;
      };
      expect(ref('/vettid-org/staging/calls/key-arn')).toEqual({ 'Fn::GetAtt': [keyId('alias/vettid-org-calls'), 'Arn'] });
      expect(ref('/vettid-org/staging/calls/tls-key-arn')).toEqual({ 'Fn::GetAtt': [keyId('alias/vettid-org-calls-tls'), 'Arn'] });
      expect(keyId('alias/vettid-org-calls')).not.toBe(keyId('alias/vettid-org-calls-tls'));
    });
  });
  test('stub: no EIP, no VPC (those are step 4)', () => {
    expect(of(data, 'AWS::EC2::EIP')).toEqual([]);
  });
  test('not built in the prod app', () => {
    const app = new cdk.App({ context: { callsStages: 'staging' } });
    expect(() => new VettidOrgCallsDataStack(app, 'X', { config: loadConfig(app.node), env: { account: STAGING, region: 'us-east-1' } })).toThrow();
    expect(() => new VettidOrgCallsStack(app, 'Y', { config: loadConfig(app.node) })).toThrow();
  });
});

describe('the real issuer archive', () => {
  const t = synth({ callsStages: 'staging', ...ARCHIVE });
  const svc = t.get('VettidOrgCallsStack');
  test('provided.al2023 arm64, its environment, scoped grants, alarms', () => {
    const [f] = of(svc, 'AWS::Lambda::Function');
    expect(f.Properties).toMatchObject({ Runtime: 'provided.al2023', Handler: 'bootstrap', Architectures: ['arm64'], ReservedConcurrentExecutions: 4 });
    expect(f.Properties.Environment.Variables).toMatchObject({
      CALLS_CHANNEL: 'staging', CALLS_TURN_HOST: 'turn.staging.vettid.org', CALLS_SECRET_ID: 'vettid-org/staging/calls/turn-secret',
      CALLS_METRICS_NAMESPACE: 'vettid-org/staging/calls',
    });
    const doc = JSON.stringify(of(svc, 'AWS::IAM::Policy'));
    expect(doc).toContain('secret:vettid-org/staging/calls/turn-secret-??????');
    expect(doc).toContain('"cloudwatch:namespace":"vettid-org/staging/calls"');
    expect(of(svc, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName).sort()).toEqual([
      'vettid-org-staging-calls-issuer-attestation-refusals', 'vettid-org-staging-calls-issuer-errors', 'vettid-org-staging-calls-issuer-invocations', 'vettid-org-staging-calls-issuer-manifest',
    ]);
    expect(svc.Outputs.IssuerKind.Value).toBe('archive');
  });
  test('a file that is not the pinned one fails the synth', () => {
    expect(() => synth({ callsStages: 'staging', stagingCallsIssuer: `https://github.com/vettid/vettid-calls/releases/download/t/i.zip@sha256:${'0'.repeat(64)}`, stagingCallsIssuerFile: zip })).toThrow(/stagingCallsIssuer: the archive .* has SHA-256 [0-9a-f]{64}, the pin is 0{64}; run `npm run calls:fetch` again/);
  });
});

test('no issuer yet: data stack only', () => {
  const t = synth({ callsStages: 'staging' });
  expect(t.has('VettidOrgCallsDataStack')).toBe(true);
  expect(t.has('VettidOrgCallsStack')).toBe(false);
});
