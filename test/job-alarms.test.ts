/**
 * Every background job has an alarm: a Lambda on a schedule, one on a
 * missing finished run (lib/constructs/job-alarms.ts); a Lambda fed by a
 * table stream, one on its errors and one on the records it gave up on. A
 * job added without them fails here.
 */
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { buildApp } from '../lib/app';
import { loadConfig, ORG } from '../lib/config';
import { COVERS } from '../lib/constructs/job-alarms';
import { VettidOrgMemberApiStack } from '../lib/stacks/member-api-stack';
import { VettidOrgSignupStack } from '../lib/stacks/signup-stack';
import { JOBS, JOBS_NAMESPACE, JOB_DONE, jobDone } from '../lambda/shared/job-done';
import { CHECK_BUDGET_MS, LOCK_SECONDS, NOTICES_LOCK_S, PENDING_JOB_TIMEOUT_S, REQUEST_TIMEOUT_MS } from '../lambda/shared/pending-jobs';
import { MAIL_JOBS_BACKOFF_S, MAIL_JOBS_BATCH, MAIL_JOBS_CALLS_PER_MESSAGE, MAIL_JOBS_CALL_DEADLINE_MS, MAIL_JOBS_MAX_RECEIVES, MAIL_JOBS_TIMEOUT_S, MAIL_JOBS_VISIBILITY_S } from '../lambda/shared/mail-queue';

type Res = { Type: string; Properties: any; Metadata?: Record<string, unknown> };
const TOPIC = `:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`;
const of = (t: Template, type: string) => t.findResources(type) as Record<string, Res>;

/** The schedules: logical id, and the logical id of the function each runs. */
const schedules = (t: Template) => {
  // The schedules below are read by their shape: one target each, a plain function, and no EventBridge Scheduler.
  expect(of(t, 'AWS::Scheduler::Schedule')).toEqual({});
  return Object.entries(of(t, 'AWS::Events::Rule'))
    .filter(([, r]) => r.Properties.ScheduleExpression)
    .map(([id, r]) => {
      const runs = (r.Properties.Targets as any[]).map((x) => !!of(t, 'AWS::Lambda::Function')[x.Arn?.['Fn::GetAtt']?.[0]]);
      expect({ id, state: r.Properties.State, runs }).toEqual({ id, state: 'ENABLED', runs: [true] });
      return { id, fn: r.Properties.Targets[0].Arn['Fn::GetAtt'][0] as string };
    });
};
const alarms = (t: Template) => Object.values(of(t, 'AWS::CloudWatch::Alarm'));
const errorsAlarm = (t: Template, fn: string) =>
  alarms(t).find((a) => a.Properties.Namespace === 'AWS/Lambda' && a.Properties.MetricName === 'Errors' && a.Properties.Dimensions?.[0]?.Value?.Ref === fn);

const app = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000' } });
const env = { account: ORG.management, region: 'us-east-1' };
const member = Template.fromStack(new VettidOrgMemberApiStack(app, 'MemberApi', { config: loadConfig(app.node), env }));

describe('member API jobs', () => {
  test('every schedule is on, runs one Lambda and is named by one alarm on missing data', () => {
    const rules = schedules(member);
    expect(rules).toHaveLength(9);
    for (const r of rules) {
      const covering = alarms(member).filter((a) => a.Metadata?.[COVERS] === r.id);
      expect({ rule: r.id, alarms: covering.length }).toEqual({ rule: r.id, alarms: 1 });
      expect(covering[0].Properties).toMatchObject({ TreatMissingData: 'breaching', ComparisonOperator: 'LessThanThreshold', Threshold: 1, Statistic: 'SampleCount' });
    }
  });

  test.each([
    [JOBS.verifications, 'rate(15 minutes)', undefined, 900, 4],
    [JOBS.cleanupDaily, 'cron(0 7 * * ? *)', undefined, 3600, 26],
    [JOBS.cleanupRequests, 'rate(15 minutes)', 'requests', 900, 4],
    [JOBS.cleanupStartOver, 'rate(5 minutes)', 'start_over', 300, 4],
    [JOBS.vaultAttempts, 'rate(5 minutes)', undefined, 300, 4],
    [JOBS.vaultNotices, 'cron(0 15 * * ? *)', undefined, 3600, 26],
    [JOBS.vaultAlarmsWaiting, 'rate(15 minutes)', 'waiting', 900, 4],
    [JOBS.vaultNamesWaiting, 'rate(15 minutes)', 'waiting', 900, 4],
  ])('%s: its own schedule, and longer than one run apart', (job, schedule, task, period, periods) => {
    const a = alarms(member).find((x) => x.Properties.AlarmName === `vettid-org-job-silent-${job}`)!;
    expect(a.Properties).toMatchObject({
      Namespace: JOBS_NAMESPACE, MetricName: JOB_DONE, Dimensions: [{ Name: 'Job', Value: job }],
      Period: period, EvaluationPeriods: periods, DatapointsToAlarm: periods,
    });
    const rule = of(member, 'AWS::Events::Rule')[a.Metadata![COVERS] as string].Properties;
    expect(rule.ScheduleExpression).toBe(schedule);
    expect(rule.Targets[0].Input).toBe(task ? JSON.stringify({ task }) : undefined);
  });

  test('every stream source reports the records it gives up on, and its function alarms on errors', () => {
    const sources = Object.values(of(member, 'AWS::Lambda::EventSourceMapping')).filter((s) => !JSON.stringify(s.Properties.EventSourceArn).includes('MailJobs'));
    expect(sources).toHaveLength(3);
    const queue = Object.keys(of(member, 'AWS::SQS::Queue')).find((k) => k.startsWith('StreamFailures'))!;
    for (const s of sources) {
      expect(s.Properties.DestinationConfig).toEqual({ OnFailure: { Destination: { 'Fn::GetAtt': [queue, 'Arn'] } } });
      expect(errorsAlarm(member, s.Properties.FunctionName.Ref)?.Properties).toMatchObject({ Threshold: 1, EvaluationPeriods: 1, Statistic: 'Sum' });
    }
    expect(alarms(member).find((a) => a.Properties.AlarmName === 'vettid-org-stream-failures')!.Properties).toMatchObject({
      Namespace: 'AWS/SQS', MetricName: 'ApproximateNumberOfMessagesVisible', Dimensions: [{ Name: 'QueueName', Value: { 'Fn::GetAtt': [queue, 'QueueName'] } }], Threshold: 1,
    });
  });

  test.each([
    ['recovery-attempt-notice-failing', 'RecoveryAttemptNoticeFailures'],
    ['recovery-cancel-notice-failing', 'RecoveryCancelNoticeFailures'],
  ])('%s: 3 failed runs of the last 6', (name, metric) => {
    expect(alarms(member).find((a) => a.Properties.AlarmName === `vettid-org-${name}`)!.Properties).toMatchObject({
      Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Maximum', Period: 300, EvaluationPeriods: 6, DatapointsToAlarm: 3, Threshold: 1, TreatMissingData: 'notBreaching',
    });
  });

  // Written by every run, 0 included: no data says nothing about the count, so the alarm keeps its state.
  test.each([
    ['vault-alarms-waiting', 'VaultAlarmsWaiting', 900, 'ignore'],
    ['vault-names-waiting', 'VaultNameChangesWaiting', 900, 'ignore'],
    ['vault-notices-refused', 'VaultNoticesRefused', 3600, 'ignore'],
  ])('%s: one run that counts any is enough', (name, metric, period, missing) => {
    expect(alarms(member).find((a) => a.Properties.AlarmName === `vettid-org-${name}`)!.Properties).toMatchObject({
      Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Maximum', Period: period, EvaluationPeriods: 1, Threshold: 1,
      ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: missing,
    });
  });

  test.each([
    ['request-mail-failing', 'RequestMailFailures'],
    ['vault-alarm-mail-refused', 'VaultAlarmMailsRefused'],
    ['name-change-mail-refused', 'NameChangeMailsRefused'],
  ])('%s: each one', (name, metric) => {
    expect(alarms(member).find((a) => a.Properties.AlarmName === `vettid-org-${name}`)!.Properties).toMatchObject({
      Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Sum', EvaluationPeriods: 1, Threshold: 1, TreatMissingData: 'notBreaching',
    });
  });

  test('the lock of each job that takes one outlasts its timeout', () => {
    for (const [id, lock] of [['VaultAlarmMailer', LOCK_SECONDS], ['VaultNamesJob', LOCK_SECONDS], ['VaultNoticeJob', NOTICES_LOCK_S]] as const) {
      const fn = Object.entries(of(member, 'AWS::Lambda::Function')).find(([x]) => x.startsWith(id))![1];
      expect(fn.Properties.Timeout).toBeLessThan(lock);
    }
  });

  test('the mail jobs end on their own: their check stops in time, and a hung AWS call fails first', () => {
    expect(CHECK_BUDGET_MS / 1000 + 3 * REQUEST_TIMEOUT_MS / 1000).toBeLessThan(PENDING_JOB_TIMEOUT_S);
    for (const id of ['VaultAlarmMailer', 'VaultNamesJob', 'VaultNoticeJob']) {
      const fn = Object.entries(of(member, 'AWS::Lambda::Function')).find(([x]) => x.startsWith(id))![1];
      expect(fn.Properties.Environment.Variables.AWS_REQUEST_TIMEOUT_MS).toBe('10000');
    }
  });

  test('in production each of them emails the owner, when it starts and when it ends', () => {
    const mine = alarms(member).filter((a) => /^vettid-org-(job-|stream-failures|recovery-|vault-(alarms|names)-waiting|vault-notices-refused|request-mail-failing|vault-alarm-mail-refused|name-change-mail-refused|mail-)/.test(a.Properties.AlarmName));
    expect(mine).toHaveLength(8 + 3 + 1 + 2 + 6 + 3 + 4 + 4); // the mail jobs: the worker's errors, two iterator ages; the DLQ, retrying, backlog, enqueue failures; stuck, unknown outcome, late try pending, daily count missed
    for (const a of mine) {
      expect(JSON.stringify(a.Properties.AlarmActions)).toContain(TOPIC);
      expect(JSON.stringify(a.Properties.OKActions)).toContain(TOPIC);
    }
  });
});

describe('the mail-jobs queue (docs/MAIL-JOBS-QUEUE.md)', () => {
  const queues = of(member, 'AWS::SQS::Queue');
  const named = (n: string) => Object.entries(queues).find(([, q]) => q.Properties.QueueName === n)!;
  const [mainId, main] = named('vettid-org-mail-jobs');
  const [dlqId, dlq] = named('vettid-org-mail-jobs-dlq');
  const worker = Object.entries(of(member, 'AWS::Lambda::Function')).find(([x]) => x.startsWith('MailJobsWorker'))!;
  const alarm = (n: string) => alarms(member).find((a) => a.Properties.AlarmName === `vettid-org-${n}`)!.Properties;

  test('SSE-SQS, TLS only, 14 days on both queues; the DLQ after about 3 days of attempts', () => {
    for (const q of [main, dlq]) expect(q.Properties.SqsManagedSseEnabled).toBe(true);
    expect(main.Properties.MessageRetentionPeriod).toBe(14 * 86_400); // a message outlives the backlog alarm (6 hours) by days
    expect(dlq.Properties.MessageRetentionPeriod).toBe(14 * 86_400);
    expect(main.Properties.RedrivePolicy).toEqual({ deadLetterTargetArn: { 'Fn::GetAtt': [dlqId, 'Arn'] }, maxReceiveCount: MAIL_JOBS_MAX_RECEIVES });
    const backoffS = [...Array(MAIL_JOBS_MAX_RECEIVES).keys()].reduce((sum, k) => sum + MAIL_JOBS_BACKOFF_S[Math.min(k, MAIL_JOBS_BACKOFF_S.length - 1)], 0);
    expect(backoffS / 86_400).toBeGreaterThan(3);
    expect(backoffS / 86_400).toBeLessThan(3.5);
    // A message moved to the DLQ keeps its first queue time: it has what is left of 14 days after its attempts.
    expect(dlq.Properties.MessageRetentionPeriod - backoffS).toBeGreaterThan(10 * 86_400);
    const policies = Object.values(of(member, 'AWS::SQS::QueuePolicy'));
    for (const id of [mainId, dlqId]) {
      const p = policies.find((x) => JSON.stringify(x.Properties.Queues) === JSON.stringify([{ Ref: id }]))!;
      // Only the TLS deny: the rights are the roles' own, and the operator's redrive is not refused.
      expect(p.Properties.PolicyDocument.Statement).toEqual([expect.objectContaining({ Effect: 'Deny', Action: 'sqs:*', Condition: { Bool: { 'aws:SecureTransport': 'false' } } })]);
    }
  });

  test('the worker: visibility six times its timeout, partial batch responses, a bounded batch and concurrency', () => {
    expect(worker[1].Properties.Timeout).toBe(MAIL_JOBS_TIMEOUT_S);
    expect(main.Properties.VisibilityTimeout).toBe(MAIL_JOBS_VISIBILITY_S);
    expect(MAIL_JOBS_VISIBILITY_S).toBeGreaterThanOrEqual(6 * MAIL_JOBS_TIMEOUT_S);
    // One message per run: the longest path's calls, write retries and the visibility call included, each ended by its
    // deadline (16 x 4 s = 64 s; test/lambda/mail-jobs.test.ts counts that path), end before the timeout with a margin of 20 s or more.
    expect(MAIL_JOBS_BATCH).toBe(1);
    expect(MAIL_JOBS_CALLS_PER_MESSAGE * MAIL_JOBS_CALL_DEADLINE_MS).toBe(64_000);
    expect(MAIL_JOBS_TIMEOUT_S * 1000 - MAIL_JOBS_CALLS_PER_MESSAGE * MAIL_JOBS_CALL_DEADLINE_MS).toBeGreaterThanOrEqual(20_000);
    expect(worker[1].Properties.Environment.Variables.AWS_REQUEST_TIMEOUT_MS).toBe('10000');
    expect(worker[1].Properties.Environment.Variables.MAIL_REFUSED_GIVE_UP).toBeUndefined(); // production
    const source = Object.values(of(member, 'AWS::Lambda::EventSourceMapping')).find((s) => JSON.stringify(s.Properties.EventSourceArn).includes(mainId))!;
    expect(source.Properties).toMatchObject({
      FunctionName: { Ref: worker[0] }, BatchSize: MAIL_JOBS_BATCH, FunctionResponseTypes: ['ReportBatchItemFailures'], ScalingConfig: { MaximumConcurrency: 5 },
    });
    expect(source.Properties.Enabled).not.toBe(false);
  });

  test('`-c mailWorkerDisabled=true`: the worker\'s event source is created disabled (the first deploy of a stage with old outcomes to migrate)', () => {
    const off = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000', mailWorkerDisabled: 'true' } });
    const t = Template.fromStack(new VettidOrgMemberApiStack(off, 'MemberApi', { config: loadConfig(off.node), env }));
    const source = Object.values(of(t, 'AWS::Lambda::EventSourceMapping')).find((s) => JSON.stringify(s.Properties.EventSourceArn).includes('MailJobs'))!;
    expect(source.Properties.Enabled).toBe(false);
  });

  test('alarms: the DLQ, a retried email 30 minutes old, the backlog, failed enqueues, the worker\'s errors and throttles, and both streams\' iterator age', () => {
    expect(alarm('mail-jobs-dlq')).toMatchObject({ Namespace: 'AWS/SQS', MetricName: 'ApproximateNumberOfMessagesVisible', Dimensions: [{ Name: 'QueueName', Value: { 'Fn::GetAtt': [dlqId, 'QueueName'] } }], Threshold: 1 });
    // A failed attempt comes every 15 minutes at most: 1 of 4 five-minute periods (20 minutes), so the alarm does not flap between attempts.
    expect(alarm('mail-jobs-retrying')).toMatchObject({ Namespace: 'VettID/MemberApi', MetricName: 'MailJobsRetrying', Statistic: 'Maximum', Period: 300, Threshold: 1800, EvaluationPeriods: 4, DatapointsToAlarm: 1 });
    expect(4 * 300).toBeGreaterThan(MAIL_JOBS_BACKOFF_S[MAIL_JOBS_BACKOFF_S.length - 1]);
    expect(alarm('mail-jobs-backlog')).toMatchObject({ Namespace: 'AWS/SQS', MetricName: 'ApproximateAgeOfOldestMessage', Dimensions: [{ Name: 'QueueName', Value: { 'Fn::GetAtt': [mainId, 'QueueName'] } }], Threshold: 1800 });
    // No progress: messages queued (visible plus in flight) and none deleted, in 72 of 72 five-minute periods (6 hours). Quiet under steady traffic, on with the worker disabled.
    const stuck = alarm('mail-jobs-stuck');
    expect(stuck).toMatchObject({ Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', EvaluationPeriods: 72, DatapointsToAlarm: 72, TreatMissingData: 'notBreaching' });
    expect(72 * 300).toBe(6 * 3600);
    const stuckStats = stuck.Metrics.filter((m: any) => m.MetricStat).map((m: any) => [m.Id, m.MetricStat.Metric.MetricName, m.MetricStat.Metric.Dimensions[0].Value, m.MetricStat.Period, m.MetricStat.Stat]);
    expect(stuckStats).toEqual([
      ['v', 'ApproximateNumberOfMessagesVisible', { 'Fn::GetAtt': [mainId, 'QueueName'] }, 300, 'Maximum'],
      ['n', 'ApproximateNumberOfMessagesNotVisible', { 'Fn::GetAtt': [mainId, 'QueueName'] }, 300, 'Maximum'],
      ['d', 'NumberOfMessagesDeleted', { 'Fn::GetAtt': [mainId, 'QueueName'] }, 300, 'Sum'],
    ]);
    const expr = stuck.Metrics.filter((m: any) => m.ReturnData !== false).map((m: any) => m.Expression);
    expect(expr).toEqual(['IF(FILL(v, 0) + FILL(n, 0) > 0 AND FILL(d, 0) == 0, 1, 0)']);
    expect(alarm('mail-jobs-unknown-outcome')).toMatchObject({ Namespace: 'VettID/MemberApi', MetricName: 'MailJobsUnknownOutcome', Statistic: 'Sum', Threshold: 1 });
    // An email waiting for its late try (each delivery that meets the 3-hour wait) and an unconfirmed daily-count increment: each alarms, on the same topic as the rest.
    const unknownOutcome = alarm('mail-jobs-unknown-outcome');
    expect(alarm('mail-jobs-late-try-pending')).toMatchObject({ Namespace: 'VettID/MemberApi', MetricName: 'MailJobsLateTryPending', Statistic: 'Sum', Period: 3600, Threshold: 1, EvaluationPeriods: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching' });
    expect(alarm('mail-jobs-daily-count-missed')).toMatchObject({ Namespace: 'VettID/MemberApi', MetricName: 'MailJobsDailyCountMissed', Statistic: 'Sum', Period: 86_400, Threshold: 1, EvaluationPeriods: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching' });
    expect(unknownOutcome.AlarmActions).toBeDefined();
    expect(unknownOutcome.AlarmActions.length).toBeGreaterThan(0);
    for (const name of ['mail-jobs-late-try-pending', 'mail-jobs-daily-count-missed']) expect(alarm(name).AlarmActions).toEqual(unknownOutcome.AlarmActions);
    expect(alarm('mail-enqueue-failures')).toMatchObject({ Namespace: 'VettID/MemberApi', MetricName: 'MailEnqueueFailures', Statistic: 'Sum', Period: 900, Threshold: 1 });
    const errs = alarm('job-errors-mail-jobs');
    expect(errs).toMatchObject({ Threshold: 1, EvaluationPeriods: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching' });
    const stats = errs.Metrics.filter((m: any) => m.MetricStat).map((m: any) => [m.MetricStat.Metric.MetricName, m.MetricStat.Metric.Dimensions[0].Value, m.MetricStat.Period, m.MetricStat.Stat]);
    expect(stats).toEqual([['Errors', { Ref: worker[0] }, 300, 'Sum'], ['Throttles', { Ref: worker[0] }, 300, 'Sum']]);
    expect(errs.Metrics.filter((m: any) => m.ReturnData !== false).map((m: any) => m.Expression)).toEqual(['e + t']); // either counts
    for (const [name, fn] of [['vault-alarms', 'VaultAlarmMailer'], ['vault-names', 'VaultNamesJob']]) {
      const a = alarm(`job-iterator-age-${name}`);
      expect(a).toMatchObject({ Namespace: 'AWS/Lambda', MetricName: 'IteratorAge', Statistic: 'Maximum', Threshold: 3_600_000 });
      expect(a.Dimensions[0].Value.Ref).toMatch(new RegExp(`^${fn}`));
    }
  });
});

/**
 * Every stack of the app, in both stages, built with the settings a deploy
 * uses (cdk.json's context; the release log monitor's image, which is not
 * there yet, and the calling service's zip files, which a deploy downloads,
 * stand in): a schedule that starts something of ours has an alarm on its
 * silence. A schedule watched another way is named, with its one alarm.
 */
const zip = (key: string) => {
  const p = join(mkdtempSync(join(tmpdir(), 'job-alarms-')), `${key}.zip`);
  writeFileSync(p, key);
  return { [key]: `https://github.com/vettid/vettid-calls/releases/download/t/${key}.zip@sha256:${createHash('sha256').update(key).digest('hex')}`, [`${key}File`]: p };
};
const wholeApp = (stage: 'prod' | 'staging') => {
  const whole = new cdk.App({
    context: {
      ...JSON.parse(readFileSync(join(__dirname, '..', 'cdk.json'), 'utf8')).context,
      'aws:cdk:bundling-stacks': [],
      headscaleLoginServer: 'https://headscale.example.net',
      ...(stage === 'prod'
        ? { releaseMonitorImage: `ghcr.io/vettid/release-log-monitor@sha256:${'a'.repeat(64)}`, releaseMonitorPingsSecretArn: 'arn:aws:secretsmanager:us-east-1:449757308783:secret:vettid/release-monitor/pings-AbCdEf' }
        : { stage, ...zip('stagingCallsIssuer'), ...zip('stagingCallsRenewer') }),
    },
  });
  buildApp(whole);
  return whole.node.children.filter((c): c is cdk.Stack => c instanceof cdk.Stack).map((s) => ({ name: s.stackName, kind: s.constructor.name, t: Template.fromStack(s) }));
};
const APPS = { prod: wholeApp('prod'), staging: wholeApp('staging') };

test('the two apps build every kind of stack there is, so that no schedule is left out below', () => {
  const dir = join(__dirname, '..', 'lib', 'stacks');
  const kinds = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
    .flatMap((f) => [...readFileSync(join(dir, f), 'utf8').matchAll(/export class (\w+) extends (?:cdk\.)?Stack\b/g)].map((m) => m[1]));
  const built = new Set([...APPS.prod, ...APPS.staging].map((s) => s.kind));
  // Built only by hand, for one test of the enclave (RUNBOOK); nothing in it may run on a schedule.
  const BY_HAND = 'VettidOrgVaultSmokeStack';
  expect(readFileSync(join(dir, 'vault-smoke-stack.ts'), 'utf8')).not.toMatch(/Schedule/i);
  built.add(BY_HAND);
  expect(kinds.filter((k) => !built.has(k))).toEqual([]);
  expect(kinds.length).toBeGreaterThan(30);
});

describe.each(['prod', 'staging'] as const)('every stack, %s', (stage) => {
  const stacks = APPS[stage];
  const all = stacks.flatMap((s) => alarms(s.t).map((a) => a.Properties));
  /** By stack and the rule's id without its hash. */
  const OTHERWISE: Record<string, string> = stage === 'prod'
    ? { // The hourly heartbeats to the management account: the audit stack alarms when one stops.
      'VettidOrgVaultAlertForwardStack/Heartbeat': 'vettid-org-security-alert-heartbeat-vaultProd',
      'VettidOrgProteusAlertForwardStack/Heartbeat': 'vettid-org-security-alert-heartbeat-proteus',
    }
    : { // The certificate renewer: no renew metric for 2 days.
      'VettidOrgCallsStack/RenewerDaily': 'vettid-org-staging-calls-tls-certificate-runs',
    };
  // Staging's heartbeat: its alarm is in production's audit stack.
  const ELSEWHERE: Record<string, string> = stage === 'prod' ? {} : { 'VettidOrgVaultAlertForwardStack/Heartbeat': 'vettid-org-security-alert-heartbeat-vaultStaging' };
  const found = stacks.flatMap(({ name, t }) => [
    ...Object.entries(of(t, 'AWS::Events::Rule')).filter(([, r]) => r.Properties.ScheduleExpression),
    ...Object.entries(of(t, 'AWS::Scheduler::Schedule')),
  ].map(([id, r]) => ({ at: `${name}/${id.replace(/[0-9A-F]{8}$/, '')}`, id, r, t })));

  test('each schedule is on and has one alarm on missing data, or is named above', () => {
    const open: string[] = [];
    for (const { at, id, r, t } of found) {
      if (at in OTHERWISE || at in ELSEWHERE) continue;
      const covering = alarms(t).filter((a) => a.Metadata?.[COVERS] === id);
      if (covering.length !== 1 || covering[0].Properties.TreatMissingData !== 'breaching') open.push(at);
      // A schedule that is off by design keeps its alarm on until it starts (the release log monitor).
      if (r.Properties.State !== 'ENABLED' && !at.startsWith('VettidOrgReleaseMonitorStack/')) open.push(`${at}: off`);
    }
    expect(open).toEqual([]);
  });

  test('the schedules named above exist once each, and so do their alarms, on missing data', () => {
    const prod = APPS.prod.flatMap((s) => alarms(s.t).map((a) => a.Properties));
    for (const [named, where] of [[OTHERWISE, all], [ELSEWHERE, prod]] as const) {
      for (const [at, alarm] of Object.entries(named)) {
        expect({ at, n: found.filter((f) => f.at === at).length }).toEqual({ at, n: 1 });
        expect(where.filter((a) => a.AlarmName === alarm).map((a) => a.TreatMissingData)).toEqual(['breaching']);
      }
    }
  });

  test('each Lambda fed by a table stream alarms on its errors', () => {
    const open = stacks.flatMap(({ name, t }) => Object.entries(of(t, 'AWS::Lambda::EventSourceMapping'))
      .filter(([, m]) => m.Properties.StartingPosition)
      .filter(([, m]) => !errorsAlarm(t, m.Properties.FunctionName.Ref))
      .map(([id]) => `${name}/${id}`));
    expect(open).toEqual([]);
  });

  test('every JOBS name has one alarm, and each emails when it starts and when it ends', () => {
    const named = all.filter((a) => a.MetricName === JOB_DONE);
    const here = Object.values(JOBS).filter((j) => stage === 'prod' || j !== JOBS.mailingListSweep); // the list is in production only
    expect(named.map((a) => a.Dimensions[0].Value).sort()).toEqual([...here].sort());
    for (const a of named) {
      if (stage === 'staging' && !/vault-(scaler|manifest-sync)$/.test(a.AlarmName)) continue; // staging's member API alarms have no recipient
      expect(a.AlarmActions).toHaveLength(1);
      expect(a.OKActions).toEqual(a.AlarmActions);
    }
  });

  test.each<[string, string, number, number]>([
    [JOBS.vaultScaler, 'rate(1 minute)', 60, 10],
    [JOBS.vaultManifestSync, 'rate(5 minutes)', 300, 4],
    ...(stage === 'prod' ? [[JOBS.mailingListSweep, 'rate(15 minutes)', 900, 4] as [string, string, number, number]] : []),
  ])('%s: its own schedule, and longer than one run apart', (job, schedule, period, periods) => {
    const { t, a } = stacks.flatMap((s) => alarms(s.t).map((x) => ({ t: s.t, a: x }))).find((x) => x.a.Properties.Dimensions?.[0]?.Value === job)!;
    expect(a.Properties).toMatchObject({
      AlarmName: `vettid-org-${stage === 'prod' ? '' : 'staging-'}job-silent-${job}`, Namespace: JOBS_NAMESPACE, MetricName: JOB_DONE, Statistic: 'SampleCount', Threshold: 1,
      ComparisonOperator: 'LessThanThreshold', Period: period, EvaluationPeriods: periods, DatapointsToAlarm: periods, TreatMissingData: 'breaching',
    });
    expect(of(t, 'AWS::Events::Rule')[a.Metadata![COVERS] as string].Properties.ScheduleExpression).toBe(schedule);
  });
});

test('the mailing list sweep alarms on its errors', () => {
  const s = new cdk.App();
  const zone = new route53.PublicHostedZone(new cdk.Stack(s, 'SignupZone', { env }), 'Zone', { zoneName: 'test.example.com' });
  const t = Template.fromStack(new VettidOrgSignupStack(s, 'Signup', { hostedZone: zone, env }));
  const rules = schedules(t);
  expect(rules).toHaveLength(1);
  expect(errorsAlarm(t, rules[0].fn)).toBeDefined();
});

test('jobDone writes one embedded-metric line with the Job dimension', () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    jobDone(JOBS.vaultAttempts, 1_700_000_000_000);
    expect(log.mock.calls.map(([l]) => JSON.parse(l as string))).toEqual([{
      _aws: { Timestamp: 1_700_000_000_000, CloudWatchMetrics: [{ Namespace: 'VettID/Jobs', Dimensions: [['Job']], Metrics: [{ Name: 'JobDone', Unit: 'Count' }] }] },
      Job: 'vault-attempts',
      JobDone: 1,
    }]);
  } finally {
    log.mockRestore();
  }
});
