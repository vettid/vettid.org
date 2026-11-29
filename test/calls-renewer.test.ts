import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../lib/app';
import { loadConfig } from '../lib/config';

/** The certificate renewer (CALLING-SERVICE 0.3.0 §8.5; runbook 10 steps 2 and 4). */
const cfg = (context: Record<string, unknown>) => loadConfig(new cdk.App({ context }).node);
const of = (json: any, type: string): any[] => Object.values<any>(json.Resources ?? {}).filter((r) => r.Type === type);

function synth(context: Record<string, unknown>) {
  const app = new cdk.App({ context: { 'aws:cdk:bundling-stacks': [], stage: 'staging', ...context } });
  buildApp(app);
  const out = new Map<string, any>();
  for (const c of app.node.children) if (c instanceof cdk.Stack) out.set(c.stackName, Template.fromStack(c).toJSON());
  return out;
}

const dir = mkdtempSync(join(tmpdir(), 'calls-renewer-'));
const file = (name: string, body: string) => {
  const p = join(dir, name);
  writeFileSync(p, body);
  return { p, sha: createHash('sha256').update(body).digest('hex') };
};
const issuer = file('issuer.zip', 'not really a zip');
const renewer = file('renewer.zip', 'not really a renewer');
const ARCHIVE = { stagingCallsIssuer: `https://example.org/issuer.zip@sha256:${issuer.sha}`, stagingCallsIssuerFile: issuer.p };
const RENEWER = { stagingCallsRenewer: `https://example.org/renewer.zip@sha256:${renewer.sha}`, stagingCallsRenewerFile: renewer.p };
const ACCOUNT = 'https://acme-v02.api.letsencrypt.org/acme/acct/123456789';
const BASE = { stage: 'staging', callsStages: 'staging', ...ARCHIVE };

const renewerFn = (svc: any) => of(svc, 'AWS::Lambda::Function').find((f) => f.Properties.FunctionName === 'vettid-org-staging-calls-renewer');
const isRenewers = (x: any) => JSON.stringify(x).includes('Renewer');
/** The statements of the policies attached to the role named roleName. */
function policyOf(svc: any, roleName: string): any[] {
  const roles = Object.entries<any>(svc.Resources).filter(([, r]) => r.Type === 'AWS::IAM::Role' && r.Properties.RoleName === roleName);
  expect(roles).toHaveLength(1);
  const [id] = roles[0];
  return of(svc, 'AWS::IAM::Policy').filter((p) => JSON.stringify(p.Properties.Roles).includes(`"${id}"`)).flatMap((p) => p.Properties.PolicyDocument.Statement);
}

describe('context', () => {
  test('the archive and the account', () => {
    const c = cfg({ ...BASE, ...RENEWER, stagingCallsAcmeAccount: ACCOUNT }).calls!;
    expect([c.renewer, c.acmeAccount]).toEqual([{ url: 'https://example.org/renewer.zip', sha256: renewer.sha, file: renewer.p }, ACCOUNT]);
    const none = cfg(BASE).calls!;
    expect([none.renewer, none.acmeAccount]).toEqual([undefined, undefined]);
  });
  test('refusals', () => {
    expect(() => cfg({ stage: 'staging', ...RENEWER })).toThrow(/stagingCallsRenewer is set but callsStages/);
    expect(() => cfg({ stage: 'staging', stagingCallsAcmeAccount: ACCOUNT })).toThrow(/stagingCallsAcmeAccount is set but callsStages/);
    expect(() => cfg({ ...BASE, stagingCallsRenewer: 'ghcr.io/x:latest', stagingCallsRenewerFile: renewer.p })).toThrow(/expected <https URL>/);
    expect(() => cfg({ ...BASE, stagingCallsRenewer: RENEWER.stagingCallsRenewer })).toThrow(/archive is needed/);
    expect(() => cfg({ ...BASE, stagingCallsAcmeAccount: ACCOUNT })).toThrow(/needs the renewer/);
    for (const bad of [
      'http://acme-v02.api.letsencrypt.org/acme/acct/1',
      'https://acme-staging-v02.api.letsencrypt.org/acme/acct/1',
      'https://acme-v02.api.letsencrypt.org/acme/acct/1/x',
      `${ACCOUNT}; validationmethods=http-01`,
      `${ACCOUNT}"`,
    ]) {
      expect(() => cfg({ ...BASE, ...RENEWER, stagingCallsAcmeAccount: bad })).toThrow(/Let's Encrypt account URL/);
    }
  });
  test('a renewer file that is not the pinned one fails the synth', () => {
    expect(() => synth({ callsStages: 'staging', ...ARCHIVE, stagingCallsRenewer: `https://example.org/r.zip@sha256:${'0'.repeat(64)}`, stagingCallsRenewerFile: renewer.p }))
      .toThrow(/stagingCallsRenewerFile: SHA-256 is/);
  });
  test('nothing of the renewer without its archive', () => {
    const svc = synth({ callsStages: 'staging', ...ARCHIVE }).get('VettidOrgCallsStack');
    expect(renewerFn(svc)).toBeUndefined();
    expect(of(svc, 'AWS::Lambda::ResourcePolicy')).toEqual([]);
  });
});

describe('without the account (runbook 10 step 2)', () => {
  const svc = synth({ callsStages: 'staging', ...ARCHIVE, ...RENEWER }).get('VettidOrgCallsStack');
  const f = renewerFn(svc);

  test("the function: arm64, 5 minutes, one at a time, never retried, logs to the data stack's group", () => {
    expect(f.Properties).toMatchObject({
      Runtime: 'provided.al2023', Handler: 'bootstrap', Architectures: ['arm64'], Timeout: 300, ReservedConcurrentExecutions: 1,
      LoggingConfig: { LogFormat: 'JSON', SystemLogLevel: 'WARN', LogGroup: '/vettid-org/staging/calls-renewer' },
    });
    expect(f.Properties.Environment.Variables).toEqual({
      CALLS_TURN_HOST: 'turn.staging.vettid.org',
      CALLS_TLS_SECRET_ID: 'vettid-org/staging/calls/tls-cert',
      CALLS_ACME_ACCOUNT_SECRET_ID: 'vettid-org/staging/calls/acme-account',
      CALLS_ZONE_ID: expect.anything(),
      CALLS_METRICS_NAMESPACE: 'vettid-org/staging/calls-renewer',
    });
    const invokeConfigs = of(svc, 'AWS::Lambda::EventInvokeConfig').filter(isRenewers);
    expect(invokeConfigs).toHaveLength(1);
    expect(invokeConfigs[0].Properties.MaximumRetryAttempts).toBe(0);
    // No version, no alias: the resource policy below is the function's own.
    expect(of(svc, 'AWS::Lambda::Version')).toEqual([]);
    expect(of(svc, 'AWS::Lambda::Alias')).toEqual([]);
  });

  test('no schedule, no CAA record, no renewer alarm yet', () => {
    expect(of(svc, 'AWS::Events::Rule')).toEqual([]);
    expect(of(svc, 'AWS::Route53::RecordSet').filter((r) => r.Properties.Type === 'CAA')).toEqual([]);
    expect(of(svc, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName).filter((n) => /renewer|tls/.test(n))).toEqual([]);
    expect(of(svc, 'AWS::CloudWatch::CompositeAlarm')).toEqual([]);
  });

  test("the resource policy: one Deny for all but the owner's role and the rule; no Permission", () => {
    expect(of(svc, 'AWS::Lambda::Permission').filter(isRenewers)).toEqual([]);
    const rps = of(svc, 'AWS::Lambda::ResourcePolicy');
    expect(rps).toHaveLength(1);
    expect(JSON.stringify(rps[0].Properties.ResourceArn)).toContain('Renewer');
    const st: any[] = rps[0].Properties.PolicyDocument.Statement;
    expect(st.map((s) => [s.Sid, s.Effect])).toEqual([['NobodyElseInvokes', 'Deny']]);
    const [deny] = st;
    expect(deny.Principal).toBe('*');
    expect(deny.Action).toEqual(['lambda:InvokeFunction', 'lambda:InvokeAsync']);
    // The function's ARN and ARN:* (a qualified invocation).
    expect(deny.Resource).toHaveLength(2);
    expect(JSON.stringify(deny.Resource[1])).toContain(':*');
    // Both conditions in the one statement, so they are ANDed.
    expect(Object.keys(deny.Condition).sort()).toEqual(['ArnNotEquals', 'ArnNotLike']);
    expect(Object.keys(deny.Condition.ArnNotLike)).toEqual(['aws:PrincipalArn']);
    expect(JSON.stringify(deny.Condition.ArnNotLike)).toContain('aws-reserved/sso.amazonaws.com/AWSReservedSSO_VettIDAdmin_*');
    expect(Object.keys(deny.Condition.ArnNotEquals)).toEqual(['aws:SourceArn']);
    expect(JSON.stringify(deny.Condition.ArnNotEquals)).toContain(':rule/vettid-org-staging-calls-renewer-daily');
  });

  test('its rights: the one TXT record, the two TLS secrets, its key, its metrics and log; nothing else', () => {
    const st = policyOf(svc, 'vettid-org-staging-calls-renewer');
    expect(st.map((s) => s.Sid).sort()).toEqual(['ChallengeRecord', 'ChallengeRecordInSync', 'OwnMetrics', 'RenewerLog', 'TlsKey', 'TlsSecrets']);
    for (const s of st) expect(s.Effect).toBe('Allow');
    const sid = (s: string) => st.find((x) => x.Sid === s);
    expect(sid('ChallengeRecord').Action).toBe('route53:ChangeResourceRecordSets');
    expect(sid('ChallengeRecord').Condition).toEqual({
      'ForAllValues:StringEquals': {
        'route53:ChangeResourceRecordSetsNormalizedRecordNames': ['_acme-challenge.turn.staging.vettid.org'],
        'route53:ChangeResourceRecordSetsRecordTypes': ['TXT'],
        'route53:ChangeResourceRecordSetsActions': ['UPSERT', 'DELETE'],
      },
    });
    expect(JSON.stringify(sid('ChallengeRecord').Resource)).toContain('hostedzone/');
    expect(sid('ChallengeRecordInSync').Action).toBe('route53:GetChange');
    expect(JSON.stringify(sid('ChallengeRecordInSync').Resource)).toContain('":route53:::change/*"');
    expect(sid('TlsSecrets').Action).toEqual(['secretsmanager:GetSecretValue', 'secretsmanager:PutSecretValue']);
    expect(sid('TlsSecrets').Resource.map((r: any) => JSON.stringify(r)).map((r: string) => (r.includes('tls-cert-??????') ? 'cert' : r.includes('acme-account-??????') ? 'account' : r)))
      .toEqual(['cert', 'account']);
    expect(sid('TlsKey').Action).toEqual(['kms:GenerateDataKey', 'kms:Decrypt']);
    expect(sid('TlsKey').Condition.StringEquals).toEqual({ 'kms:ViaService': 'secretsmanager.us-east-1.amazonaws.com' });
    expect(sid('TlsKey').Condition.StringLike['kms:EncryptionContext:SecretARN']).toHaveLength(2);
    // The data stack's TLS key, by its SSM ref (not the TURN key's).
    expect(svc.Parameters[sid('TlsKey').Resource.Ref].Default).toBe('/vettid-org/staging/calls/tls-key-arn');
    expect(sid('OwnMetrics').Condition.StringEquals['cloudwatch:namespace']).toBe('vettid-org/staging/calls-renewer');
    expect(JSON.stringify(sid('RenewerLog').Resource)).toContain(':log-group:/vettid-org/staging/calls-renewer:*');
    const all = JSON.stringify(st);
    expect(all).not.toMatch(/turn-secret|calls\/key-arn"|CreateSecret|DeleteSecret|CreateGrant|"kms:\*"|"secretsmanager:\*"|"route53:\*"/);
  });
});

describe('with the account (runbook 10 step 4)', () => {
  const svc = synth({ callsStages: 'staging', ...ARCHIVE, ...RENEWER, stagingCallsAcmeAccount: ACCOUNT }).get('VettidOrgCallsStack');
  const alarm = (n: string) => of(svc, 'AWS::CloudWatch::Alarm').find((a) => a.Properties.AlarmName === `vettid-org-staging-calls-${n}`)?.Properties;

  test('the pinned account reaches the function', () => {
    expect(renewerFn(svc).Properties.Environment.Variables.CALLS_ACME_ACCOUNT).toBe(ACCOUNT);
  });

  test('the daily schedule: renew, never retried; the rule may invoke, and no Permission is added', () => {
    const rules = of(svc, 'AWS::Events::Rule');
    expect(rules).toHaveLength(1);
    expect(rules[0].Properties).toMatchObject({ Name: 'vettid-org-staging-calls-renewer-daily', ScheduleExpression: 'cron(17 4 * * ? *)', State: 'ENABLED' });
    expect(rules[0].Properties.Targets).toHaveLength(1);
    expect(rules[0].Properties.Targets[0]).toMatchObject({ Input: '{"action":"renew"}', RetryPolicy: { MaximumRetryAttempts: 0 } });
    const st: any[] = of(svc, 'AWS::Lambda::ResourcePolicy')[0].Properties.PolicyDocument.Statement;
    expect(st.map((s) => [s.Sid, s.Effect])).toEqual([['ScheduleInvokes', 'Allow'], ['NobodyElseInvokes', 'Deny']]);
    expect(st[0]).toMatchObject({ Principal: { Service: 'events.amazonaws.com' }, Action: 'lambda:InvokeFunction' });
    expect(JSON.stringify(st[0].Condition.ArnEquals['aws:SourceArn'])).toContain(':rule/vettid-org-staging-calls-renewer-daily');
    expect(JSON.stringify(st[0].Condition.StringEquals)).toContain('aws:SourceAccount');
    expect(of(svc, 'AWS::Lambda::Permission').filter(isRenewers)).toEqual([]);
  });

  test("the CAA record: the server's name, this account only, DNS-01 only, no wildcard", () => {
    const caa = of(svc, 'AWS::Route53::RecordSet').filter((r) => r.Properties.Type === 'CAA');
    expect(caa).toHaveLength(1);
    expect(caa[0].Properties.Name).toBe('turn.staging.vettid.org.');
    expect(caa[0].Properties.ResourceRecords).toEqual([
      `0 issue "letsencrypt.org; accounturi=${ACCOUNT}; validationmethods=dns-01"`,
      '0 issuewild ";"',
      '0 iodef "mailto:security@vettid.org"',
    ]);
  });

  test('the alarms: tls-certificate (composite of two) and renewer-errors; only those two mail', () => {
    const names = of(svc, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName).filter((n) => /renewer|tls/.test(n)).sort();
    expect(names).toEqual(['vettid-org-staging-calls-renewer-errors', 'vettid-org-staging-calls-tls-certificate-life', 'vettid-org-staging-calls-tls-certificate-runs']);
    expect(alarm('tls-certificate-life').AlarmActions).toBeUndefined();
    expect(alarm('tls-certificate-runs').AlarmActions).toBeUndefined();
    expect(alarm('renewer-errors').AlarmActions).toHaveLength(1);
    expect(alarm('renewer-errors')).toMatchObject({ MetricName: 'Errors', Namespace: 'AWS/Lambda', Threshold: 1, TreatMissingData: 'notBreaching' });

    const life = alarm('tls-certificate-life');
    expect(life.Metrics.find((m: any) => m.Expression).Expression).toBe('IF(FILL(life, 100) < 20 OR FILL(failed, 0) > 0, 1, 0)');
    expect(life).toMatchObject({ EvaluationPeriods: 1, Threshold: 1, TreatMissingData: 'notBreaching' });
    const runs = alarm('tls-certificate-runs');
    expect(runs).toMatchObject({ EvaluationPeriods: 2, DatapointsToAlarm: 2, TreatMissingData: 'breaching', ComparisonOperator: 'LessThanThreshold', Threshold: 1 });
    expect(runs.Metrics.filter((m: any) => m.MetricStat).map((m: any) => m.MetricStat.Metric.Dimensions[0].Value).sort())
      .toEqual(['failed', 'issued', 'kept', 'registered', 'revoked']);
    for (const a of [life, runs]) {
      for (const m of a.Metrics.filter((x: any) => x.MetricStat)) {
        expect([m.MetricStat.Period, m.MetricStat.Metric.Namespace]).toEqual([86400, 'vettid-org/staging/calls-renewer']);
      }
    }

    const comps = of(svc, 'AWS::CloudWatch::CompositeAlarm');
    expect(comps).toHaveLength(1);
    const comp = comps[0].Properties;
    expect(comp.AlarmName).toBe('vettid-org-staging-calls-tls-certificate');
    const rule = JSON.stringify(comp.AlarmRule);
    expect([rule.includes('OR'), rule.includes('TlsLife'), rule.includes('TlsRuns')]).toEqual([true, true, true]);
    expect([comp.AlarmActions, comp.OKActions].map((a) => a.length)).toEqual([1, 1]);
  });
});
