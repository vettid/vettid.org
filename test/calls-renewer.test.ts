import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../lib/app';
import { loadConfig } from '../lib/config';

/**
 * The certificate renewer (CALLING-SERVICE 0.3.0 §8.5; runbook 10 steps 2
 * and 4). Every control is compared whole, with CloudFormation's joins
 * resolved to strings: `ref:<logical id>` and `arn:<logical id>` stand
 * for a Ref and a GetAtt Arn.
 */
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

/** Fn::Join and Ref AWS::Partition resolved; other Refs and GetAtt Arn named. */
const resolve = (x: any): any => {
  if (Array.isArray(x)) return x.map(resolve);
  if (x && typeof x === 'object') {
    if ('Fn::Join' in x) return x['Fn::Join'][1].map(resolve).join(x['Fn::Join'][0]);
    if ('Ref' in x) return x.Ref === 'AWS::Partition' ? 'aws' : `ref:${x.Ref}`;
    if ('Fn::GetAtt' in x) {
      expect(x['Fn::GetAtt'][1]).toBe('Arn');
      return `arn:${x['Fn::GetAtt'][0]}`;
    }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, resolve(v)]));
  }
  return x;
};

const dir = mkdtempSync(join(tmpdir(), 'calls-renewer-'));
const file = (name: string, body: string) => {
  const p = join(dir, name);
  writeFileSync(p, body);
  return { p, sha: createHash('sha256').update(body).digest('hex') };
};
const issuer = file('issuer.zip', 'not really a zip');
const renewer = file('renewer.zip', 'not really a renewer');
const ARCHIVE = { stagingCallsIssuer: `https://github.com/vettid/vettid-calls/releases/download/t/issuer.zip@sha256:${issuer.sha}`, stagingCallsIssuerFile: issuer.p };
const RENEWER = { stagingCallsRenewer: `https://github.com/vettid/vettid-calls/releases/download/t/renewer.zip@sha256:${renewer.sha}`, stagingCallsRenewerFile: renewer.p };
const ACCOUNT = 'https://acme-v02.api.letsencrypt.org/acme/acct/123456789';
const BASE = { stage: 'staging', callsStages: 'staging', ...ARCHIVE };

const OWNER = `arn:aws:iam::${STAGING}:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_VettIDAdmin_*`;
const TOPIC = `arn:aws:sns:us-east-1:${STAGING}:vettid-org-calls-alerts`;
const SECRET = (n: string) => `arn:aws:secretsmanager:us-east-1:${STAGING}:secret:vettid-org/staging/calls/${n}-??????`;
const NS = 'vettid-org/staging/calls-renewer';

/** The ids the expectations name. */
function ids(svc: any) {
  const by = (type: string, pred: (p: any) => boolean) => {
    const e = Object.entries<any>(svc.Resources).filter(([, r]) => r.Type === type && pred(r.Properties ?? {}));
    expect(e).toHaveLength(1);
    return e[0][0];
  };
  const param = (name: string) => {
    const e = Object.entries<any>(svc.Parameters ?? {}).filter(([, p]) => p.Default === name);
    expect(e).toHaveLength(1);
    return e[0][0];
  };
  return {
    fn: by('AWS::Lambda::Function', (p) => p.FunctionName === 'vettid-org-staging-calls-renewer'),
    role: by('AWS::IAM::Role', (p) => p.RoleName === 'vettid-org-staging-calls-renewer'),
    zone: param('/vettid-org/staging/dns/zone-id'),
    tlsKey: param('/vettid-org/staging/calls/tls-key-arn'),
    machineRole: by('AWS::IAM::Role', (p) => p.RoleName === 'vettid-org-staging-calls-renewer-run'),
    // Only with the account:
    ruleRole: Object.entries<any>(svc.Resources).filter(([, r]) => r.Type === 'AWS::IAM::Role' && r.Properties.RoleName === 'vettid-org-staging-calls-renewer-schedule').map(([k]) => k)[0] as string,
    machine: Object.entries<any>(svc.Resources).filter(([, r]) => r.Type === 'AWS::StepFunctions::StateMachine').map(([k]) => k)[0] as string,
  };
}

/** The one inline policy attached to a role, resolved. */
function inlinePolicy(svc: any, role: string) {
  const attached = of(svc, 'AWS::IAM::Policy').filter((p) => JSON.stringify(p.Properties.Roles).includes(`"${role}"`));
  expect(attached).toHaveLength(1);
  return resolve(attached[0].Properties.PolicyDocument);
}

/** The state machine's role, whole, and that nothing else may invoke the function (both synths). */
function expectMachineRole(svc: any, id: ReturnType<typeof ids>) {
  expect(resolve(svc.Resources[id.machineRole].Properties)).toEqual({
    RoleName: 'vettid-org-staging-calls-renewer-run',
    Description: 'VettID calling service certificate renewer: the state machine that invokes the function synchronously',
    AssumeRolePolicyDocument: { Version: '2012-10-17', Statement: [{
      Action: 'sts:AssumeRole', Effect: 'Allow', Principal: { Service: 'states.amazonaws.com' },
      Condition: {
        StringEquals: { 'aws:SourceAccount': STAGING },
        ArnEquals: { 'aws:SourceArn': `arn:aws:states:us-east-1:${STAGING}:stateMachine:vettid-org-staging-calls-renewer-run` },
      },
    }] },
    Tags: [{ Key: 'vettid-service', Value: 'calls' }],
  });
  expect(inlinePolicy(svc, id.machineRole)).toEqual({
    Version: '2012-10-17',
    Statement: [{ Sid: 'InvokeRenewer', Effect: 'Allow', Action: 'lambda:InvokeFunction', Resource: `arn:${id.fn}` }],
  });
  // No other role (or policy) may invoke the function or start the machine.
  for (const pol of of(svc, 'AWS::IAM::Policy')) {
    const roles = JSON.stringify(resolve(pol.Properties.Roles));
    const doc = JSON.stringify(resolve(pol.Properties.PolicyDocument));
    if (!roles.includes(id.machineRole)) expect(doc).not.toMatch(/lambda:Invoke|lambda:\*/);
    if (!id.ruleRole || !roles.includes(id.ruleRole)) expect(doc).not.toMatch(/states:StartExecution|states:\*/);
  }
  expect(of(svc, 'AWS::IAM::ManagedPolicy').filter((r) => /lambda:Invoke|states:StartExecution/.test(JSON.stringify(r)))).toEqual([]);
}

/** The function's resource policy, whole (both synths). */
function expectPolicy(svc: any, id: ReturnType<typeof ids>) {
  const rps = of(svc, 'AWS::Lambda::ResourcePolicy');
  expect(rps).toHaveLength(1);
  expect(resolve(rps[0].Properties)).toEqual({
    ResourceArn: `arn:${id.fn}`,
    PolicyDocument: {
      Version: '2012-10-17',
      Statement: [{
        Sid: 'NobodyElseInvokes',
        Effect: 'Deny',
        Principal: '*',
        Action: ['lambda:InvokeFunction', 'lambda:InvokeAsync', 'lambda:InvokeFunctionUrl'],
        Resource: [`arn:${id.fn}`, `arn:${id.fn}:*`],
        Condition: { ArnNotLike: { 'aws:PrincipalArn': [OWNER, `arn:${id.machineRole}`] } },
      }],
    },
  });
  expect(JSON.stringify(rps[0])).not.toMatch(/SourceArn|SourceAccount|"Allow"/);
  expect(of(svc, 'AWS::Lambda::Permission').filter((r) => JSON.stringify(r).includes(id.fn))).toEqual([]);
}

/** The renewer's resources, by type (its construct id is Renewer). */
const renewers = (svc: any, type: string) => Object.entries<any>(svc.Resources).filter(([id, r]) => r.Type === type && id.startsWith('Renewer')).map(([, r]) => r);
/** A resource's properties without its free texts. */
const bare = (p: any) => {
  const { AlarmDescription: _d, Tags: _t, ...rest } = p;
  return rest;
};

/** The function, compared whole (both synths). */
function expectFunction(svc: any, id: ReturnType<typeof ids>, account?: string) {
  const { Code: _code, ...p } = resolve(svc.Resources[id.fn].Properties);
  expect(p).toEqual({
    FunctionName: 'vettid-org-staging-calls-renewer',
    Description: "VettID calling service certificate renewer (CALLING-SERVICE 8.5): Let's Encrypt, DNS-01",
    Runtime: 'provided.al2023', Handler: 'bootstrap', Architectures: ['arm64'], MemorySize: 128, Timeout: 300,
    ReservedConcurrentExecutions: 1,
    Role: `arn:${id.role}`,
    Environment: { Variables: {
      CALLS_TURN_HOST: 'turn.staging.vettid.org',
      CALLS_TLS_SECRET_ID: 'vettid-org/staging/calls/tls-cert',
      CALLS_ACME_ACCOUNT_SECRET_ID: 'vettid-org/staging/calls/acme-account',
      CALLS_ZONE_ID: `ref:${id.zone}`,
      CALLS_METRICS_NAMESPACE: NS,
      CALLS_ACME_PROFILE: 'classic',
      ...(account ? { CALLS_ACME_ACCOUNT: account } : {}),
    } },
    LoggingConfig: { LogFormat: 'JSON', SystemLogLevel: 'WARN', LogGroup: '/vettid-org/staging/calls-renewer' },
    Tags: [{ Key: 'vettid-service', Value: 'calls' }],
  });
  expect(renewers(svc, 'AWS::Lambda::EventInvokeConfig').map((c) => resolve(c.Properties))).toEqual([
    { FunctionName: `ref:${id.fn}`, Qualifier: '$LATEST', MaximumRetryAttempts: 0, MaximumEventAgeInSeconds: 300 },
  ]);
  for (const t of ['AWS::Lambda::Url', 'AWS::Lambda::Version', 'AWS::Lambda::Alias', 'AWS::Lambda::Permission']) {
    expect(of(svc, t).filter((r) => JSON.stringify(r).includes(id.fn))).toEqual([]);
  }
  // (The issuer has its function URL; the renewer has none.)
}

/** The role and its one policy, compared whole (both synths). */
function expectRole(svc: any, id: ReturnType<typeof ids>) {
  expect(resolve(svc.Resources[id.role].Properties)).toEqual({
    RoleName: 'vettid-org-staging-calls-renewer',
    Description: 'VettID calling service certificate renewer: the one DNS-01 TXT record, the two TLS secrets, its metrics and log',
    AssumeRolePolicyDocument: {
      Version: '2012-10-17',
      Statement: [{ Action: 'sts:AssumeRole', Effect: 'Allow', Principal: { Service: 'lambda.amazonaws.com' } }],
    },
    Tags: [{ Key: 'vettid-service', Value: 'calls' }],
  });
  const attached = of(svc, 'AWS::IAM::Policy').filter((p) => JSON.stringify(p.Properties.Roles).includes(`"${id.role}"`));
  expect(attached).toHaveLength(1);
  expect(resolve(attached[0].Properties.Roles)).toEqual([`ref:${id.role}`]);
  for (const t of ['AWS::IAM::ManagedPolicy', 'AWS::IAM::RolePolicy']) {
    expect(of(svc, t).filter((r) => JSON.stringify(r).includes(id.role))).toEqual([]);
  }
  expect(resolve(attached[0].Properties.PolicyDocument)).toEqual({
    Version: '2012-10-17',
    Statement: [
      { Sid: 'RenewerLog', Effect: 'Allow', Action: ['logs:CreateLogStream', 'logs:PutLogEvents'],
        Resource: `arn:aws:logs:us-east-1:${STAGING}:log-group:/vettid-org/staging/calls-renewer:*` },
      { Sid: 'ChallengeRecord', Effect: 'Allow', Action: 'route53:ChangeResourceRecordSets',
        Resource: `arn:aws:route53:::hostedzone/ref:${id.zone}`,
        Condition: { 'ForAllValues:StringEquals': {
          'route53:ChangeResourceRecordSetsNormalizedRecordNames': ['_acme-challenge.turn.staging.vettid.org'],
          'route53:ChangeResourceRecordSetsRecordTypes': ['TXT'],
          'route53:ChangeResourceRecordSetsActions': ['UPSERT', 'DELETE'],
        } } },
      { Sid: 'ChallengeRecordInSync', Effect: 'Allow', Action: 'route53:GetChange', Resource: 'arn:aws:route53:::change/*' },
      { Sid: 'TlsSecrets', Effect: 'Allow', Action: ['secretsmanager:GetSecretValue', 'secretsmanager:PutSecretValue'],
        Resource: [SECRET('tls-cert'), SECRET('acme-account')] },
      { Sid: 'TlsKey', Effect: 'Allow', Action: ['kms:GenerateDataKey', 'kms:Decrypt'], Resource: `ref:${id.tlsKey}`,
        Condition: {
          StringEquals: { 'kms:ViaService': 'secretsmanager.us-east-1.amazonaws.com' },
          StringLike: { 'kms:EncryptionContext:SecretARN': [SECRET('tls-cert'), SECRET('acme-account')] },
        } },
      { Sid: 'OwnMetrics', Effect: 'Allow', Action: 'cloudwatch:PutMetricData', Resource: '*',
        Condition: { StringEquals: { 'cloudwatch:namespace': NS } } },
    ],
  });
}

describe('context', () => {
  test('the archive and the account', () => {
    const c = cfg({ ...BASE, ...RENEWER, stagingCallsAcmeAccount: ACCOUNT }).calls!;
    expect([c.renewer, c.acmeAccount]).toEqual([{ url: 'https://github.com/vettid/vettid-calls/releases/download/t/renewer.zip', sha256: renewer.sha, file: renewer.p }, ACCOUNT]);
    const none = cfg(BASE).calls!;
    expect([none.renewer, none.acmeAccount]).toEqual([undefined, undefined]);
  });
  test('refusals', () => {
    for (const [k, v] of Object.entries({ ...RENEWER, stagingCallsAcmeAccount: ACCOUNT })) {
      expect(() => cfg({ stage: 'staging', [k]: v })).toThrow(new RegExp(`${k} is set but callsStages`));
    }
    expect(() => cfg({ ...BASE, stagingCallsRenewer: 'ghcr.io/x:latest', stagingCallsRenewerFile: renewer.p })).toThrow(/expected <https:\/\/github\.com\/… URL>/);
    expect(() => cfg({ ...BASE, stagingCallsRenewer: RENEWER.stagingCallsRenewer })).toThrow(/stagingCallsRenewer: its archive is not downloaded .*npm run calls:fetch/);
    expect(() => cfg({ ...BASE, stagingCallsRenewerFile: renewer.p })).toThrow(/expected <https:\/\/github\.com\/… URL>/);
    expect(() => cfg({ ...BASE, stagingCallsAcmeAccount: ACCOUNT })).toThrow(/needs the renewer/);
    // The service stack needs an issuer; the renewer is not dropped silently.
    expect(() => cfg({ stage: 'staging', callsStages: 'staging', ...RENEWER })).toThrow(/needs an issuer/);
    // The URL's form, anchored at both ends.
    for (const bad of [
      'http://acme-v02.api.letsencrypt.org/acme/acct/1',
      'https://acme-staging-v02.api.letsencrypt.org/acme/acct/1',
      'https://acme-v02.api.letsencrypt.org/acme/acct/',
      'https://acme-v02.api.letsencrypt.org/acme/acct/1/x',
      'https://acme-v02.api.letsencrypt.org/acme/acct/1a',
      `x${ACCOUNT}`,
      ` ${ACCOUNT}`,
      `${ACCOUNT} `,
      `${ACCOUNT}\n`,
      `${ACCOUNT}; validationmethods=http-01`,
      `${ACCOUNT}"`,
      'https://acme-v02.api.letsencrypt.org/acme/acct/123456789012345678901',
    ]) {
      expect(() => cfg({ ...BASE, ...RENEWER, stagingCallsAcmeAccount: bad })).toThrow(/Let's Encrypt account URL/);
    }
  });
  test('a renewer file that is not the pinned one fails the synth', () => {
    expect(() => synth({ callsStages: 'staging', ...ARCHIVE, stagingCallsRenewer: `https://github.com/vettid/vettid-calls/releases/download/t/r.zip@sha256:${'0'.repeat(64)}`, stagingCallsRenewerFile: renewer.p }))
      .toThrow(/stagingCallsRenewer: the archive .* has SHA-256 [0-9a-f]{64}, the pin is 0{64}; run `npm run calls:fetch` again/);
  });
  test('nothing of the renewer without its archive', () => {
    const svc = synth({ callsStages: 'staging', ...ARCHIVE }).get('VettidOrgCallsStack');
    expect(Object.keys(svc.Resources).filter((id) => id.startsWith('Renewer'))).toEqual([]);
    expect(of(svc, 'AWS::Lambda::ResourcePolicy')).toEqual([]);
  });
});

describe('without the account (runbook 10 step 2)', () => {
  const svc = synth({ callsStages: 'staging', ...ARCHIVE, ...RENEWER }).get('VettidOrgCallsStack');
  const id = ids(svc);

  test('the function, whole: arm64, 128 MB, 5 minutes, one at a time, never retried, no URL, version, alias or Permission', () => {
    expectFunction(svc, id);
  });

  test('no schedule, no CAA record, no renewer alarm yet', () => {
    expect(of(svc, 'AWS::Events::Rule')).toEqual([]);
    expect(of(svc, 'AWS::StepFunctions::StateMachine')).toEqual([]);
    expect(id.ruleRole).toBeUndefined();
    expect(of(svc, 'AWS::IAM::Policy').filter((p) => /states:StartExecution/.test(JSON.stringify(p)))).toEqual([]);
    expect(of(svc, 'AWS::Route53::RecordSet').filter((r) => r.Properties.Type === 'CAA')).toEqual([]);
    expect(renewers(svc, 'AWS::CloudWatch::Alarm')).toEqual([]);
    expect(of(svc, 'AWS::CloudWatch::CompositeAlarm')).toEqual([]);
  });

  test("the resource policy, whole: one Deny for all but the owner's role and the state machine's role; no SourceArn, no Allow", () => {
    expectPolicy(svc, id);
  });

  test("the state machine's role, whole: trust pinned to the one machine; the policy invokes only the function; no one else may", () => {
    expectMachineRole(svc, id);
  });

  test('its role, whole: the lambda trust, one inline policy of six statements, nothing managed, no boundary', () => {
    expectRole(svc, id);
  });
});

describe('with the account (runbook 10 step 4)', () => {
  const svc = synth({ callsStages: 'staging', ...ARCHIVE, ...RENEWER, stagingCallsAcmeAccount: ACCOUNT }).get('VettidOrgCallsStack');
  const id = ids(svc);
  const alarmId = (n: string) => {
    const a = Object.entries<any>(svc.Resources).filter(([, r]) => r.Type === 'AWS::CloudWatch::Alarm' && r.Properties.AlarmName === `vettid-org-staging-calls-${n}`);
    expect(a).toHaveLength(1);
    return a[0][0];
  };
  const alarm = (n: string) => bare(resolve(svc.Resources[alarmId(n)].Properties));
  const stat = (metricName: string, s: string, outcome?: string) => ({
    Metric: { MetricName: metricName, Namespace: NS, ...(outcome ? { Dimensions: [{ Name: 'outcome', Value: outcome }] } : {}) },
    Period: 86400,
    Stat: s,
  });

  test('the function and its role, whole, as without the account; the pinned account reaches the function', () => {
    expectFunction(svc, id, ACCOUNT);
    expectRole(svc, id);
    expectMachineRole(svc, id);
  });

  test('the daily rule, whole: renew, never retried, starting the state machine under its own role', () => {
    const rules = of(svc, 'AWS::Events::Rule');
    expect(rules).toHaveLength(1);
    expect(resolve(rules[0].Properties)).toEqual({
      Name: 'vettid-org-staging-calls-renewer-daily',
      Description: "VettID calling service: renew the TURN server's certificate (CALLING-SERVICE 8.5)",
      ScheduleExpression: 'cron(17 4 * * ? *)',
      State: 'ENABLED',
      Targets: [{ Id: 'renewer', Arn: `arn:${id.machine}`, RoleArn: `arn:${id.ruleRole}`, RetryPolicy: { MaximumRetryAttempts: 0 } }],
      Tags: [{ Key: 'vettid-service', Value: 'calls' }],
    });
  });

  test('the resource policy, whole: the same one Deny; no Allow, no SourceArn, no Permission', () => {
    expectPolicy(svc, id);
  });

  test('the state machine, whole: STANDARD, one synchronous Task with a timeout above the function\'s, no Retry or Catch', () => {
    const ms = of(svc, 'AWS::StepFunctions::StateMachine');
    expect(ms).toHaveLength(1);
    const { DefinitionString, ...rest } = resolve(ms[0].Properties);
    expect(rest).toEqual({
      StateMachineName: 'vettid-org-staging-calls-renewer-run',
      StateMachineType: 'STANDARD',
      RoleArn: `arn:${id.machineRole}`,
      Tags: [{ Key: 'vettid-service', Value: 'calls' }],
    });
    expect(JSON.parse(DefinitionString)).toEqual({
      Comment: 'VettID calling service: invoke the certificate renewer synchronously (CALLING-SERVICE 8.5)',
      StartAt: 'Renew',
      States: { Renew: {
        Type: 'Task', Resource: 'arn:aws:states:::lambda:invoke',
        Parameters: { FunctionName: `arn:${id.fn}`, Payload: { action: 'renew' } },
        TimeoutSeconds: 330, End: true,
      } },
    });
    // The Task waits a little longer than the function runs; the payload is a literal.
    const task = JSON.parse(DefinitionString).States.Renew;
    const fnTimeout = svc.Resources[id.fn].Properties.Timeout;
    expect(task.TimeoutSeconds).toBeGreaterThan(fnTimeout);
    expect(task.TimeoutSeconds - fnTimeout).toBeLessThanOrEqual(60);
    expect(JSON.stringify(task)).not.toMatch(/\.\$"|"Retry"|"Catch"/);
  });

  test('the schedule\'s role, whole: events trust, states:StartExecution on the one state machine and nothing else', () => {
    expect(resolve(svc.Resources[id.ruleRole].Properties)).toEqual({
      RoleName: 'vettid-org-staging-calls-renewer-schedule',
      Description: 'VettID calling service certificate renewer: the daily rule starts the one state machine',
      AssumeRolePolicyDocument: { Version: '2012-10-17', Statement: [{
        Action: 'sts:AssumeRole', Effect: 'Allow', Principal: { Service: 'events.amazonaws.com' },
        Condition: {
          StringEquals: { 'aws:SourceAccount': STAGING },
          ArnEquals: { 'aws:SourceArn': `arn:aws:events:us-east-1:${STAGING}:rule/vettid-org-staging-calls-renewer-daily` },
        },
      }] },
      Tags: [{ Key: 'vettid-service', Value: 'calls' }],
    });
    expect(inlinePolicy(svc, id.ruleRole)).toEqual({
      Version: '2012-10-17',
      Statement: [{ Sid: 'StartRenewerMachine', Effect: 'Allow', Action: 'states:StartExecution', Resource: `arn:${id.machine}` }],
    });
  });

  test("the CAA record, whole: the server's name, this account only, DNS-01 only, no wildcard", () => {
    const caa = of(svc, 'AWS::Route53::RecordSet').filter((r) => r.Properties.Type === 'CAA');
    expect(caa).toHaveLength(1);
    expect(resolve(caa[0].Properties)).toEqual({
      HostedZoneId: `ref:${id.zone}`,
      Name: 'turn.staging.vettid.org.',
      Type: 'CAA',
      TTL: '1800',
      ResourceRecords: [
        `0 issue "letsencrypt.org; accounturi=${ACCOUNT}; validationmethods=dns-01"`,
        '0 issuewild ";"',
        '0 iodef "mailto:security@vettid.org"',
      ],
    });
  });

  test('the alarms, whole: tls-certificate (a composite of two), renewer-errors and renewer-run-failed mail the topic', () => {
    expect(renewers(svc, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName).sort()).toEqual([
      'vettid-org-staging-calls-renewer-errors', 'vettid-org-staging-calls-renewer-run-failed', 'vettid-org-staging-calls-renewer-schedule-failed', 'vettid-org-staging-calls-tls-certificate-life', 'vettid-org-staging-calls-tls-certificate-runs',
    ]);
    expect(alarm('tls-certificate-life')).toEqual({
      AlarmName: 'vettid-org-staging-calls-tls-certificate-life',
      ComparisonOperator: 'GreaterThanOrEqualToThreshold', Threshold: 1, EvaluationPeriods: 1, TreatMissingData: 'notBreaching',
      Metrics: [
        { Id: 'expr_1', Label: 'short or failing', Expression: 'IF(FILL(life, 100) < 20 OR FILL(failed, 0) > 0, 1, 0)', ReturnData: true },
        { Id: 'life', MetricStat: stat('tls_life_left', 'Minimum'), ReturnData: false },
        { Id: 'failed', MetricStat: stat('renew', 'Sum', 'failed'), ReturnData: false },
      ],
    });
    const outcomes = ['kept', 'issued', 'registered', 'revoked', 'failed'];
    expect(alarm('tls-certificate-runs')).toEqual({
      AlarmName: 'vettid-org-staging-calls-tls-certificate-runs',
      ComparisonOperator: 'LessThanThreshold', Threshold: 1, EvaluationPeriods: 2, DatapointsToAlarm: 2, TreatMissingData: 'breaching',
      Metrics: [
        { Id: 'expr_1', Label: 'runs', Expression: outcomes.map((o) => `FILL(${o}, 0)`).join(' + '), ReturnData: true },
        ...outcomes.map((o) => ({ Id: o, MetricStat: stat('renew', 'Sum', o), ReturnData: false })),
      ],
    });
    expect(alarm('renewer-errors')).toEqual({
      AlarmName: 'vettid-org-staging-calls-renewer-errors',
      Namespace: 'AWS/Lambda', MetricName: 'Errors', Dimensions: [{ Name: 'FunctionName', Value: `ref:${id.fn}` }],
      Statistic: 'Sum', Period: 300,
      ComparisonOperator: 'GreaterThanOrEqualToThreshold', Threshold: 1, EvaluationPeriods: 1, TreatMissingData: 'notBreaching',
      AlarmActions: [TOPIC],
    });
    expect(alarm('renewer-run-failed')).toEqual({
      AlarmName: 'vettid-org-staging-calls-renewer-run-failed',
      ComparisonOperator: 'GreaterThanOrEqualToThreshold', Threshold: 1, EvaluationPeriods: 1, TreatMissingData: 'notBreaching',
      Metrics: [
        { Id: 'expr_1', Label: 'failed or timed out', Expression: 'FILL(failed, 0) + FILL(timedOut, 0)', ReturnData: true },
        ...[['failed', 'ExecutionsFailed'], ['timedOut', 'ExecutionsTimedOut']].map(([i, m]) => ({
          Id: i, ReturnData: false,
          MetricStat: { Metric: { MetricName: m, Namespace: 'AWS/States', Dimensions: [{ Name: 'StateMachineArn', Value: `arn:${id.machine}` }] }, Period: 300, Stat: 'Sum' },
        })),
      ],
      AlarmActions: [TOPIC],
    });
    expect(alarm('renewer-schedule-failed')).toEqual({
      AlarmName: 'vettid-org-staging-calls-renewer-schedule-failed',
      Namespace: 'AWS/Events', MetricName: 'FailedInvocations', Dimensions: [{ Name: 'RuleName', Value: 'vettid-org-staging-calls-renewer-daily' }],
      Statistic: 'Sum', Period: 300,
      ComparisonOperator: 'GreaterThanOrEqualToThreshold', Threshold: 1, EvaluationPeriods: 1, TreatMissingData: 'notBreaching',
      AlarmActions: [TOPIC],
    });
    const comps = of(svc, 'AWS::CloudWatch::CompositeAlarm');
    expect(comps).toHaveLength(1);
    expect(bare(resolve(comps[0].Properties))).toEqual({
      AlarmName: 'vettid-org-staging-calls-tls-certificate',
      AlarmRule: `(ALARM("arn:${alarmId('tls-certificate-life')}") OR ALARM("arn:${alarmId('tls-certificate-runs')}"))`,
      AlarmActions: [TOPIC],
      OKActions: [TOPIC],
    });
  });
});
