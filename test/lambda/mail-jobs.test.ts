/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): claim, daily count, send,
 * audit, record; retries with a backoff; the one duplicate window.
 *
 * Every DynamoDB call of the worker goes to DynamoDB Local
 * (test/lambda/ddb-local.ts says how to run it here; CI runs it as a
 * service): claim, record, attempt marker, accept, done, daily count, audit
 * append and member read are evaluated by DynamoDB itself. Failures are
 * injected only where DynamoDB Local cannot produce them (a failed call, a
 * lost answer, an SDK retry of a write that happened, a call that hangs).
 * SES and SQS are stubs.
 *
 *   DYNAMODB_LOCAL_ENDPOINT=http://127.0.0.1:8000 npx jest --maxWorkers=2 test/lambda/mail-jobs.test.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mockClient } from 'aws-sdk-client-mock';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { Call, ENDPOINT, LocalDdb, describeLocal, useLocal } from './ddb-local';
import { checks } from '../../scripts/ops/mail-jobs-iam-check';

useLocal();
Object.assign(process.env, {
  SENDER_EMAIL: 'no-reply@vettid.org', ACCOUNT_HOST: 'account.vettid.org',
  MAIL_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/vettid-org-mail-jobs', MAIL_CALL_DEADLINE_MS: '1500',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const worker = require('../../lambda/jobs/mail-jobs');
const { ddb: workerDdb } = require('../../lambda/shared/aws');
const { SentPhaseAgent } = require('../../lambda/shared/mail');
const { MAIL_JOBS_BATCH, MAIL_JOBS_CALLS_PER_MESSAGE, MAIL_JOBS_LATE_TRY_S, MAIL_JOBS_VISIBILITY_S, MAX_MAILS_PER_DAY, ulidTime } = require('../../lambda/shared/mail-queue');
/* eslint-enable */

const ses = mockClient(SESv2Client);
const sqs = mockClient(SQSClient);

const VID = 'a'.repeat(32);
const AID = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const NOW = Date.parse('2026-12-10T12:00:00.000Z') / 1000;
const ENQ = new Date((NOW - 60) * 1000).toISOString();
/** An email's audit time: its alarm's own (the ULID's). */
const AUDIT_AT = ulidTime(AID);
const agedMs = (s: number) => new Date((NOW - s) * 1000).toISOString();
const DAY = NOW - (NOW % 86_400);
const countKey = (day = DAY) => `vault-alarm-mail#${VID}#${day}`;
const ULIDS = ['01JABCDEFGHJKMNPQRSTVWXYZ1', '01JABCDEFGHJKMNPQRSTVWXYZ2', '01JABCDEFGHJKMNPQRSTVWXYZ3', '01JABCDEFGHJKMNPQRSTVWXYZ4', '01JABCDEFGHJKMNPQRSTVWXYZ5'];

let db: LocalDdb;
let now: number;
let sesError: () => Error | null;
let accepted: number;
let log: jest.SpyInstance;
let error: jest.SpyInstance;
/** Every UpdateExpression DynamoDB Local evaluated in this file. */
const evaluated = new Set<string>();
/** Every DynamoDB call the worker made in this file: operation, table, key prefix, projected attributes. */
const calls = new Set<string>();
const OP = { get: 'GetItem', put: 'PutItem', update: 'UpdateItem', delete: 'DeleteItem', scan: 'Scan', query: 'Query' } as const;
const TABLE: Record<string, string> = { rl: 'ratelimits', members: 'members', audit: 'audit' };
const signature = (c: Call) => JSON.stringify([
  OP[c.op], TABLE[c.table] ?? c.table,
  c.table === 'rl' ? String(c.input.Key?.key ?? '').split('#')[0] : '',
  c.input.ProjectionExpression ? String(c.input.ProjectionExpression).split(',').map((a: string) => a.trim()).map((a: string) => (a.startsWith('#') ? c.input.ExpressionAttributeNames[a] : a)).sort() : [],
]);
const named = (name: string, status?: number) => Object.assign(new Error('x'), { name, ...(status ? { $metadata: { httpStatusCode: status } } : {}) });
const at = (op: Call['op'], table: string, what = '') => (c: Call) => c.op === op && c.table === table && JSON.stringify(c.input).includes(what);

describeLocal('the mail-jobs worker, against DynamoDB Local', () => {
  jest.setTimeout(30_000);

  beforeEach(async () => {
    ses.reset(); sqs.reset();
    delete process.env.MAIL_REFUSED_GIVE_UP;
    now = NOW;
    db = new LocalDdb([
      { name: 'members', key: 'user_guid' },
      { name: 'audit', key: 'month', sort: 'ts_id', indexes: [{ name: 'subject-index', key: 'subject', sort: 'ts_id' }] },
      { name: 'rl', key: 'key' },
    ]);
    const t = await db.create();
    Object.assign(process.env, { TABLE_MEMBERS: t.members, TABLE_AUDIT: t.audit, TABLE_RATELIMITS: t.rl });
    db.install(workerDdb);
    db.install(worker.ddbOnce);
    jest.spyOn(Date, 'now').mockImplementation(() => now * 1000);
    log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    sesError = () => null;
    accepted = 0;
    ses.on(SendEmailCommand).callsFake(() => { const e = sesError(); if (e) throw e; accepted++; return {}; });
    sqs.on(ChangeMessageVisibilityCommand).resolves({});
    await db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Grace', last_name: 'Hopper', state: 'member', account_status: 'active',
      name_change_applied: { vault_id: VID, seq: 1, first_name: 'Ada', last_name: 'Lovelace' } });
  });
  afterEach(async () => {
    for (const e of db.evaluated) evaluated.add(e.update);
    for (const c of db.calls) calls.add(signature(c));
    // Never logged: an address, a name, a body.
    expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toMatch(/m@x\.org|Grace|Hopper|Lovelace|enqueued_at/);
    jest.restoreAllMocks();
    await db.drop();
  });

  const alarm = (extra: Record<string, unknown> = {}) => ({ v: 1, type: 'vault_alarm', vault_id: VID, user_guid: 'g1', kind: 'credential_clone', alarm_id: AID, at: NOW - 120, enqueued_at: ENQ, ...extra });
  const change = (extra: Record<string, unknown> = {}) => ({ v: 1, type: 'name_change', vault_id: VID, user_guid: 'g1', seq: 1, changed_at: ENQ, enqueued_at: ENQ, ...extra });
  let n = 0;
  const msg = (body: unknown, receives = 1, sentAt = NOW - 60) => ({
    messageId: `m${++n}`, receiptHandle: `r${n}`, body: typeof body === 'string' ? body : JSON.stringify(body),
    attributes: { ApproximateReceiveCount: String(receives), SentTimestamp: String(sentAt * 1000) },
  });
  const run = (...records: unknown[]) => worker.handler({ Records: records });
  const failed = (out: { batchItemFailures: { itemIdentifier: string }[] }) => out.batchItemFailures.map((f) => f.itemIdentifier);
  const visibility = () => sqs.commandCalls(ChangeMessageVisibilityCommand).map((c) => c.args[0].input.VisibilityTimeout);
  const audits = async (action?: string) => (await db.all('audit')).filter((a) => !action || a.action === action);
  const record = (key = `mail-sent#vault_alarm#${VID}#${AID}`) => db.item('rl', key);
  const metric = (name: string) => log.mock.calls.map(([l]) => { try { return JSON.parse(String(l)); } catch { return {}; } }).filter((l) => name in l).map((l) => l[name]);
  const texts = () => ses.commandCalls(SendEmailCommand).map((c) => c.args[0].input.Content!.Simple!.Body!.Text!.Data!);
  const sentToday = async (day = DAY) => (await db.item('rl', countKey(day)))?.sent_count;
  /** Past the claim's lease. */
  const lapse = () => { now += MAIL_JOBS_VISIBILITY_S + 1; };

  describe('once', () => {
    test('sent, audited, recorded done; a second delivery sends nothing', async () => {
      const m = msg(alarm());
      expect(failed(await run(m))).toEqual([]);
      expect(accepted).toBe(1);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect((await audits('vault.alarm_email')).map((a) => [a.ts_id, a.subject, a.detail])).toEqual([[`${new Date(NOW * 1000).toISOString()}#mail#vault_alarm#${VID}#${AID}#mailed`, 'g1', { vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: true }]]);
      expect(texts()[0]).toContain(new Date((NOW - 120) * 1000).toISOString());
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(1);
      expect(await audits()).toHaveLength(1);
    });

    test('two deliveries at once: one email; the other waits out the lease', async () => {
      let release!: () => void;
      const gate = new Promise<void>((res) => { release = res; });
      let second: Promise<unknown> | undefined;
      ses.on(SendEmailCommand).callsFake(async () => {
        if (!second) {
          now += 10;
          second = run(msg(alarm())); // claimed while this one sends
          await second;
        }
        await gate;
        accepted++;
        return {};
      });
      const first = run(msg(alarm()));
      while (!second) await new Promise((res) => setTimeout(res, 5));
      await second;
      release();
      expect(failed(await first)).toEqual([]);
      expect(failed((await second) as never)).toHaveLength(1);
      expect(visibility()).toEqual([MAIL_JOBS_VISIBILITY_S - 10]);
      expect(accepted).toBe(1);
    });

    test('the one window: SES times out after it accepted; sent once more only after the late-try wait, and then no more', async () => {
      sesError = () => { accepted++; return named('TimeoutError'); }; // accepted, but no answer
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      sesError = () => null;
      now += 61; // the backoff: the lease is still held
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
      expect(accepted).toBe(1);
      lapse(); // the lease is over: the earlier attempt is one unknown outcome, and the next send waits
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1);
      expect(accepted).toBe(1);
      expect(await record()).toMatchObject({ unknown_count: 1, unknown_at: now, lease_until: 0 });
      expect(visibility()).toEqual([60, MAIL_JOBS_VISIBILITY_S - 61, MAIL_JOBS_LATE_TRY_S]);
      now += MAIL_JOBS_LATE_TRY_S;
      expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
      expect(accepted).toBe(2);
      expect(failed(await run(msg(alarm(), 5)))).toEqual([]);
      expect(accepted).toBe(2);
      expect(await audits()).toHaveLength(1);
    });

    test('the record is tried 3 times: two failures do not send again', async () => {
      let k = 0;
      db.fail = (c) => at('update', 'rl', 'SET #s = :done')(c) && ++k <= 2;
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done' });
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(1);
    });

    test('a record that cannot be written: the message stays queued, and the email waits as retrying', async () => {
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(alarm({ enqueued_at: agedMs(1900) }), 1, NOW - 5)))).toHaveLength(1);
      expect(metric('MailJobsRetrying')).toEqual([1900]); // from the envelope's own time, not the queue's
    });
  });

  describe('the daily limit: 4 accepted alarm emails per vault and UTC day', () => {
    test('four are mailed and counted, the fifth is audited as rate limited and done', async () => {
      for (const id of ULIDS) expect(failed(await run(msg(alarm({ alarm_id: id }))))).toEqual([]);
      expect(accepted).toBe(MAX_MAILS_PER_DAY);
      expect(await db.item('rl', countKey())).toEqual({ key: countKey(), sent_count: 4, expires_at: DAY + 86_400 + 60 });
      expect(await record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'done', mailed: false, reason: 'rate_limited' });
      expect((await audits('vault.alarm_email')).map((a) => a.detail.mailed).sort()).toEqual([false, true, true, true, true]);
    });

    test('deletion notices are not counted', async () => {
      for (const id of ULIDS) await run(msg(alarm({ alarm_id: id, kind: 'vault_deleted' })));
      expect(accepted).toBe(5);
      expect(await db.item('rl', countKey())).toBeUndefined();
    });

    test('only an accepted send counts: a refusal and an unknown outcome leave the count as it was', async () => {
      sesError = () => named('ThrottlingException', 400);
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      sesError = () => named('TimeoutError');
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[0] }))))).toHaveLength(1);
      expect(await sentToday()).toBeUndefined();
      sesError = () => null;
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[1] }))))).toEqual([]);
      expect(await sentToday()).toBe(1);
    });

    test('four failed member reads do not make a fifth distinct warning rate limited', async () => {
      db.fail = at('get', 'members');
      for (const id of ULIDS.slice(0, 4)) expect(failed(await run(msg(alarm({ alarm_id: id }))))).toHaveLength(1);
      expect(await db.item('rl', countKey())).toBeUndefined();
      db.fail = () => false;
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toEqual([]);
      expect(await record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ mailed: true });
    });

    test('five concurrent warnings, four refused by SES: none is rate limited and the fifth is sent', async () => {
      let calls = 0;
      ses.on(SendEmailCommand).callsFake(async () => {
        await new Promise((r) => setTimeout(r, 20)); // let every warning read the count first
        if (++calls <= 4) throw named('ThrottlingException', 400);
        accepted++;
        return {};
      });
      const out = await Promise.all(ULIDS.map((id) => run(msg(alarm({ alarm_id: id })))));
      expect(out.map((o) => failed(o).length).sort()).toEqual([0, 1, 1, 1, 1]);
      for (const id of ULIDS) expect(await record(`mail-sent#vault_alarm#${VID}#${id}`)).not.toMatchObject({ reason: 'rate_limited' });
      expect(accepted).toBe(1);
      expect(await sentToday()).toBe(1);
    });

    test('the accepted residual: concurrent warnings that all read the count before any is counted all go out (a fifth email that day)', async () => {
      ses.on(SendEmailCommand).callsFake(async () => { await new Promise((r) => setTimeout(r, 20)); accepted++; return {}; });
      const out = await Promise.all(ULIDS.map((id) => run(msg(alarm({ alarm_id: id })))));
      expect(out.map(failed)).toEqual([[], [], [], [], []]);
      expect(accepted).toBe(5);
      expect(await sentToday()).toBe(5);
      // The day is full now: a sixth is rate limited.
      await run(msg(alarm({ alarm_id: '01JABCDEFGHJKMNPQRSTVWXYZ6' })));
      expect(await record(`mail-sent#vault_alarm#${VID}#01JABCDEFGHJKMNPQRSTVWXYZ6`)).toMatchObject({ reason: 'rate_limited' });
    });

    test('an unconfirmed count increment does not hold the email back: it is done, the count may stay one short, and nothing counts it again', async () => {
      db.fail = at('update', 'rl', 'vault-alarm-mail#');
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect(error).toHaveBeenCalledWith('mail job daily count unconfirmed', expect.stringContaining('ProvisionedThroughputExceededException'));
      expect(metric('MailJobsDailyCountMissed')).toEqual([1]);
      db.fail = () => false;
      await run(msg(alarm()));
      expect(await sentToday()).toBeUndefined();
    });

    test('the count is raised also when the accept cannot be recorded (SES has the email)', async () => {
      db.fail = at('update', 'rl', 'accepted_at = :at');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await sentToday()).toBe(1);
    });

    test('the count is read strongly consistent', async () => {
      await run(msg(alarm()));
      const reads = db.calls.filter((c) => c.op === 'get' && c.table === 'rl' && String(c.input.Key.key).startsWith('vault-alarm-mail#'));
      expect(reads).toHaveLength(1);
      expect(reads[0].input.ConsistentRead).toBe(true);
    });

    test('an increment applied whose answer is lost is counted once: the ADD is sent by a client that tries once (a retrying client would count it twice)', async () => {
      const isAdd = (i: any) => i.UpdateExpression === 'ADD #n :one SET #exp = if_not_exists(#exp, :exp)';
      db.lostUnderRetry = isAdd;
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(1);
      expect(await sentToday()).toBe(1);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect(error).toHaveBeenCalledWith('mail job daily count unconfirmed', expect.stringContaining('TimeoutError'));
      expect(metric('MailJobsDailyCountMissed')).toEqual([1]);
      expect(await worker.ddbOnce.config.maxAttempts()).toBe(1);
      // The same injection (one lost answer) through the worker's retrying client counts the one increment twice.
      let once = 1;
      db.lostUnderRetry = (i) => isAdd(i) && once-- > 0;
      await workerDdb.send(new UpdateCommand({
        TableName: process.env.TABLE_RATELIMITS, Key: { key: countKey(DAY + 86_400) },
        UpdateExpression: 'ADD #n :one SET #exp = if_not_exists(#exp, :exp)', ExpressionAttributeNames: { '#n': 'sent_count', '#exp': 'expires_at' }, ExpressionAttributeValues: { ':one': 1, ':exp': 1 },
      }));
      expect(await sentToday(DAY + 86_400)).toBe(2);
    });

    test('rows an older release kept under the day\'s key count too: four alarm ids (`ids`) fill the day', async () => {
      await db.seed('rl', { key: countKey(), ids: new Set(ULIDS.slice(0, 4).map((u) => `old-${u}`)), expires_at: DAY + 86_400 + 60 });
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toEqual([]);
      expect(accepted).toBe(0);
      expect(await record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'done', mailed: false, reason: 'rate_limited' });
    });

    test('rows an older release kept under the day\'s key count too: ids, an older count and the worker\'s sent_count add up', async () => {
      await db.seed('rl', { key: countKey(), ids: new Set(['x1', 'x2']), count: 1, expires_at: DAY + 86_400 + 60 });
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[0] }))))).toEqual([]);
      expect(accepted).toBe(1); // 3 before it
      expect(await db.item('rl', countKey())).toMatchObject({ sent_count: 1, count: 1 });
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[1] }))))).toEqual([]);
      expect(accepted).toBe(1); // 2 + 1 + 1 = 4: the day is full
      expect(await record(`mail-sent#vault_alarm#${VID}#${ULIDS[1]}`)).toMatchObject({ reason: 'rate_limited' });
    });

    test('a failed read of the count fails the message: retried, not sent, not rate limited', async () => {
      db.fail = at('get', 'rl', 'vault-alarm-mail#');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(accepted).toBe(0);
      expect(await record()).toMatchObject({ state: 'sending' });
      expect(await record()).not.toHaveProperty('attempt_by');
    });

    test('claimed first: a duplicate on a later day finds the email done and touches no count', async () => {
      await run(msg(alarm()));
      now += 86_400;
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(await db.item('rl', countKey(DAY + 86_400))).toBeUndefined();
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect(accepted).toBe(1);
    });

    test('no member row, or none with an address: the count is not read', async () => {
      await db.remove('members', 'g1');
      await run(msg(alarm()));
      await db.seed('members', { user_guid: 'g1', first_name: 'Grace', last_name: 'Hopper' });
      await run(msg(alarm({ alarm_id: ULIDS[0] })));
      expect(await record()).toMatchObject({ reason: 'no_member' });
      expect(await record(`mail-sent#vault_alarm#${VID}#${ULIDS[0]}`)).toMatchObject({ reason: 'no_member' });
      expect(db.calls.filter((c) => c.table === 'rl' && JSON.stringify(c.input).includes('vault-alarm-mail#'))).toEqual([]);
    });
  });

  describe('retries', () => {
    test('a refusal is counted and backs off by the receive count; the age goes to MailJobsRetrying', async () => {
      sesError = () => named('MessageRejected', 400);
      for (const k of [1, 2, 3, 4, 5, 9]) expect(failed(await run(msg(alarm({ enqueued_at: agedMs(100 * k) }), k, NOW - 7)))).toHaveLength(1);
      expect(visibility()).toEqual([60, 120, 240, 480, 900, 900]);
      expect(metric('MailJobsRetrying')).toEqual([100, 200, 300, 400, 500, 900]);
      expect(metric('VaultAlarmMailsRefused')).toEqual([1, 1, 1, 1, 1, 1]);
      expect(await record()).toMatchObject({ state: 'sending', lease_until: 0 }); // released: SES answered
      expect(await audits()).toEqual([]);
    });

    test('a malformed body, and an unknown kind (a version gap), fail until the DLQ: nothing audited or recorded', async () => {
      const out = await run(msg('{not json'), msg({ ...alarm(), v: 2 }), msg(alarm({ kind: 'new_kind' })));
      expect(failed(out)).toHaveLength(3);
      expect(visibility()).toEqual([60, 60, 60]);
      expect(await audits()).toEqual([]);
      expect(await record()).toMatchObject({ state: 'sending' }); // the unknown kind's claim, until its lease ends
      expect(accepted).toBe(0);
    });

    test('no member row (a read that found nothing): audited as not mailed; a failed read is retried, not recorded', async () => {
      db.fail = at('get', 'members');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await audits()).toEqual([]);
      db.fail = () => false;
      await db.remove('members', 'g1');
      now += MAIL_JOBS_VISIBILITY_S;
      expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done', mailed: false, reason: 'no_member' });
      expect((await audits('vault.alarm_email'))[0].detail).toEqual({ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'no_member' });
    });

    test('a call that hangs fails by its deadline, and the message is retried', async () => {
      db.before = (c) => (c.op === 'get' && c.table === 'members' ? new Promise(() => undefined) : undefined);
      const t0 = process.hrtime.bigint();
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(Number(process.hrtime.bigint() - t0) / 1e6).toBeLessThan(6000);
      expect(accepted).toBe(0);
    });

    test('one message per run (batch size 1): nothing is left unstarted, no idle receive, no budget', async () => {
      expect(MAIL_JOBS_BATCH).toBe(1);
      ses.on(SendEmailCommand).callsFake(() => { now += 40; accepted++; return {}; });
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(1);
      expect(visibility()).toEqual([]);
    });

    test('the longest path fits the call budget: every write retry and the visibility call counted', async () => {
      // An expired done record (claim refused, read, claimed afresh), the member, the count, the marker, the send,
      // the accept's 3 tries, the count's raise, the audit, the record's 3 tries (all failing), then the visibility.
      await db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'rate_limited', expires_at: NOW - 1 });
      let accepts = 0;
      db.fail = (c) => (at('update', 'rl', 'accepted_at = :at')(c) && ++accepts <= 2) || at('update', 'rl', 'SET #s = :done')(c);
      const before = db.calls.length;
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      const calls = db.calls.length - before + ses.commandCalls(SendEmailCommand).length + sqs.commandCalls(ChangeMessageVisibilityCommand).length;
      expect(calls).toBe(MAIL_JOBS_CALLS_PER_MESSAGE);
      expect(accepted).toBe(1);
    });
  });

  describe('staging (MAIL_REFUSED_GIVE_UP): a definitive refusal', () => {
    beforeEach(() => { process.env.MAIL_REFUSED_GIVE_UP = '1'; });

    test('is given up at once, audited', async () => {
      sesError = () => named('MessageRejected', 400);
      expect(failed(await run(msg(change())))).toEqual([]);
      expect(await record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done', mailed: false, reason: 'rejected', error: 'MessageRejected', refused: 'MessageRejected' });
      expect((await audits('member.name_change_not_mailed')).map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, mailed: false, reason: 'rejected', error: 'MessageRejected' }]);
      expect(metric('NameChangeMailsRefused')).toEqual([1]);
    });

    test('is on the record before its audit: two audit failures leave no unknown count and no second send; the audit is written once it recovers', async () => {
      sesError = () => named('MessageRejected', 400);
      db.fail = at('put', 'audit');
      for (let k = 1; k <= 2; k++) {
        expect(failed(await run(msg(alarm(), k)))).toHaveLength(1);
        expect(await record()).toMatchObject({ state: 'sending', refused: 'MessageRejected' });
        expect(await record()).not.toHaveProperty('attempt_by'); // resolved by the refusal
        lapse();
      }
      expect(await record()).not.toHaveProperty('unknown_count');
      expect(ses.commandCalls(SendEmailCommand)).toHaveLength(1); // a retry only finishes the audit
      db.fail = () => false;
      expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done', reason: 'rejected', error: 'MessageRejected' });
      expect((await audits('vault.alarm_email')).map((a) => a.detail)).toEqual([{ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'rejected', error: 'MessageRejected' }]);
      expect(ses.commandCalls(SendEmailCommand)).toHaveLength(1);
    });

    test('a refusal that cannot be written releases the claim and its marker: the retry is no unknown outcome', async () => {
      sesError = () => named('MessageRejected', 400);
      db.fail = at('update', 'rl', 'SET refused');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).toMatchObject({ lease_until: 0 });
      expect(await record()).not.toHaveProperty('attempt_by');
    });

    test('MessageRejected without a 4xx status (an unreadable answer, a 5xx) is not given up', async () => {
      for (const status of [undefined, 500, 200]) {
        sesError = () => named('MessageRejected', status);
        expect(failed(await run(msg(change())))).toHaveLength(1);
        expect(await record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'sending' });
        lapse();
        now += MAIL_JOBS_LATE_TRY_S;
      }
      expect(await audits()).toEqual([]);
    });
  });

  describe('suppressed by hand (RUNBOOK)', () => {
    test('a done record written by hand is respected and audited once', async () => {
      await db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'suppressed', done_at: '2026-12-10T11:00:00.000Z' });
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(0);
      expect((await audits('vault.alarm_email')).map((a) => [a.ts_id, a.detail.reason])).toEqual([[`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}#suppressed`, 'suppressed']]);
      expect(await record()).toMatchObject({ audited: true });
      expect(db.calls.filter((c) => c.op === 'put' && c.table === 'audit')).toHaveLength(1); // not even tried again
    });

    /** The RUNBOOK's suppression update, its expressions as written there. */
    const suppress = async (key: string) => {
      const doc = readFileSync(join(__dirname, '../../docs/RUNBOOK.md'), 'utf8');
      const arg = (name: string) => new RegExp(`--${name} '([^']+)'`).exec(doc)![1];
      const raw = DynamoDBDocumentClient.from(new DynamoDBClient({ endpoint: ENDPOINT, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } }));
      await raw.send(new UpdateCommand({
        TableName: process.env.TABLE_RATELIMITS, Key: { key },
        UpdateExpression: arg('update-expression'), ConditionExpression: arg('condition-expression'),
        ExpressionAttributeNames: JSON.parse(arg('expression-attribute-names')),
        ExpressionAttributeValues: { ':done': 'done', ':t': true, ':at': '2026-12-12T00:00:00.000Z', ':exp': now + 30 * 86_400, ':sending': 'sending', ':now': now },
      }));
    };

    test('suppressed after two unknown outcomes (RUNBOOK): the record keeps its history, and the audit says suppressed with the delivery uncertain', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(alarm()));
      lapse();
      await run(msg(alarm(), 2));
      now += MAIL_JOBS_LATE_TRY_S;
      await run(msg(alarm(), 3)); // the late try: unknown too
      lapse();
      expect(failed(await run(msg(alarm(), 4)))).toHaveLength(1); // stopped: to the DLQ
      expect(await record()).toMatchObject({ state: 'sending', unknown_count: 2 });
      await suppress(`mail-sent#vault_alarm#${VID}#${AID}`);
      expect(await record()).toMatchObject({ state: 'done', suppressed: true, unknown_count: 2, unknown_at: expect.any(Number) });
      expect(failed(await run(msg(alarm(), 5)))).toEqual([]);
      const entries = await audits('vault.alarm_email');
      expect(entries.map((a) => [a.ts_id, a.detail])).toEqual([[`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}#suppressed`, { vault_id: VID, kind: 'credential_clone', alarm_id: AID, delivery: 'uncertain', unknown_outcomes: 2, reason: 'suppressed' }]]);
      expect(entries[0].detail).not.toHaveProperty('mailed');
    });

    test('suppressed over an attempt whose marker was never resolved: one unknown outcome (a name email, under its uncertain action)', async () => {
      const key = `mail-sent#name_change#g1#${VID}#1`;
      await db.seed('rl', { key, state: 'sending', by: 'x', lease_until: now - 1, attempt_by: 'y' });
      await suppress(key);
      expect(failed(await run(msg(change())))).toEqual([]);
      expect(accepted).toBe(0);
      expect(await audits('member.name_change_not_mailed')).toEqual([]);
      expect((await audits('member.name_change_mail_uncertain')).map((a) => [a.ts_id, a.detail])).toEqual([[
        `${ENQ}#mail#name_change#g1#${VID}#1#suppressed`, { vault_id: VID, seq: 1, delivery: 'uncertain', unknown_outcomes: 1, reason: 'suppressed' },
      ]]);
    });

    test('suppressed with no unknown outcome: audited not mailed', async () => {
      await suppress(`mail-sent#vault_alarm#${VID}#${AID}`);
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect((await audits('vault.alarm_email')).map((a) => a.detail)).toEqual([{ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'suppressed' }]);
    });

    test('a rate_limited audit written, its finish failed, then suppressed: the redelivery writes the suppression\'s own entry', async () => {
      await db.seed('rl', { key: countKey(), sent_count: MAX_MAILS_PER_DAY, expires_at: DAY + 86_400 + 60 });
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(alarm())))).toHaveLength(1); // audited rate_limited; the record not finished
      db.fail = () => false;
      lapse();
      await suppress(`mail-sent#vault_alarm#${VID}#${AID}`);
      expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
      expect((await audits('vault.alarm_email')).map((a) => [a.ts_id, a.detail.reason])).toEqual([
        [`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}`, 'rate_limited'],
        [`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}#suppressed`, 'suppressed'],
      ]);
      expect(await record()).toMatchObject({ state: 'done', suppressed: true, audited: true });
      expect(accepted).toBe(0);
    });

    test('marked audited only once its entry is written: a failed audit write leaves it to the next delivery', async () => {
      await suppress(`mail-sent#vault_alarm#${VID}#${AID}`);
      db.fail = at('put', 'audit');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).not.toHaveProperty('audited');
      db.fail = () => false;
      expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
      expect(await record()).toMatchObject({ audited: true });
      expect((await audits('vault.alarm_email')).map((a) => a.detail.reason)).toEqual(['suppressed']);
    });
  });

  describe('name changes', () => {
    test('the names from the member row: from the applied change, to the row\'s', async () => {
      expect(failed(await run(msg(change())))).toEqual([]);
      expect(texts()[0]).toContain('from Ada Lovelace to Grace Hopper');
      expect(await record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done', mailed: true });
      expect((await audits()).map((a) => a.action)).toEqual(['member.name_change_mailed']); // the change's own audit entry is the hand-off's
      expect(db.calls.filter((c) => JSON.stringify(c.input).includes('vault-alarm-mail#'))).toEqual([]); // not counted
    });

    test('a newer change applied since: the email goes without the names', async () => {
      await db.seed('members', { ...(await db.item('members', 'g1')), name_change_applied: { vault_id: VID, seq: 2, first_name: 'Grace', last_name: 'Hopper' }, first_name: 'Amazing', last_name: 'Grace' });
      expect(failed(await run(msg(change())))).toEqual([]);
      expect(texts()[0]).toContain(`changed in your VettID app on ${ENQ}`);
      expect(texts()[0]).not.toMatch(/Ada|Lovelace|Hopper|Amazing/);
    });

    test('no address: audited as not mailed', async () => {
      await db.seed('members', { ...(await db.item('members', 'g1')), email: undefined });
      expect(failed(await run(msg(change())))).toEqual([]);
      expect((await audits('member.name_change_not_mailed')).map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, mailed: false, reason: 'no_address' }]);
    });

    test('the member is read for the fields the worker needs, no more', async () => {
      await run(msg(alarm()));
      const get = db.calls.find((c) => c.op === 'get' && c.table === 'members')!;
      expect(get.input.ProjectionExpression).toBe('email, first_name, last_name, name_change_applied');
    });
  });

  test('an audit that fails leaves the record unwritten, and the message is retried', async () => {
    db.fail = at('put', 'audit');
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(await record()).toMatchObject({ state: 'sending' });
  });

  describe('only a clear refusal or a request never written releases', () => {
    test.each([[200], [500], [503], [undefined]])('an error with status %s is an unknown outcome: the marker and the claim stay; the next claim counts it once', async (status) => {
      sesError = () => named('SerializationException', status);
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      const r = (await record())!;
      expect(r.lease_until).toBeGreaterThan(NOW + 100); // not released
      expect(typeof r.attempt_by).toBe('string'); // written before SES was called
      expect(r.unknown_count).toBeUndefined();
      // A second delivery waits out the lease.
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
      expect(accepted).toBe(0);
      expect(visibility()[1]).toBeGreaterThan(300);
      // After it, the earlier attempt is one unknown outcome, once.
      lapse();
      await run(msg(alarm(), 3));
      await run(msg(alarm(), 4));
      expect((await record())!.unknown_count).toBe(1);
    });

    test('the marker is on the record before SES is called, and an accepted send resolves it', async () => {
      let seen: unknown;
      // Read before SES answers: the send waits for it.
      ses.on(SendEmailCommand).callsFake(async () => { seen = (await record())!.attempt_by; accepted++; return {}; });
      await run(msg(alarm()));
      expect(typeof seen).toBe('string');
      expect(await record()).not.toHaveProperty('attempt_by');
      expect(await record()).not.toHaveProperty('unknown_count');
    });

    test.each([
      ['ENOTFOUND', () => Object.assign(named('Error'), { code: 'ENOTFOUND' })],
      ['EAI_AGAIN', () => Object.assign(named('Error'), { code: 'EAI_AGAIN' })],
      ['ECONNREFUSED', () => Object.assign(named('Error'), { code: 'ECONNREFUSED' })],
      ['the connection timeout', () => Object.assign(named('TimeoutError'), { message: '@smithy/node-http-handler - the request socket did not establish a connection with the server within the configured timeout of 3000 ms.' })],
      ['EPROTO before the handshake ended', () => Object.assign(named('Error'), { code: 'EPROTO', requestWritten: false })],
      ['a reset before the handshake ended', () => Object.assign(named('TimeoutError'), { code: 'ECONNRESET', requestWritten: false })],
    ])('a request never written (%s) is not sent: released, no marker, nothing counted', async (_n, e) => {
      sesError = e;
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).toMatchObject({ state: 'sending', lease_until: 0 });
      expect(await record()).not.toHaveProperty('attempt_by');
      sesError = () => null;
      expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
      expect((await record())!.unknown_count).toBeUndefined();
    });

    test.each([
      ['a reset after the request was written', () => Object.assign(named('TimeoutError'), { code: 'ECONNRESET', syscall: 'read' })],
      ['EPROTO after the handshake', () => Object.assign(named('Error'), { code: 'EPROTO', requestWritten: true })],
      ['a TLS error after the handshake', () => Object.assign(named('Error'), { code: 'ERR_SSL_DECRYPTION_FAILED_OR_BAD_RECORD_MAC', requestWritten: true })],
      ['EPROTO with no mark', () => Object.assign(named('Error'), { code: 'EPROTO' })],
      ['a timeout', () => named('TimeoutError')],
    ])('%s is an unknown outcome', async (_n, e) => {
      sesError = e;
      await run(msg(alarm()));
      expect((await record())!.lease_until).toBeGreaterThan(NOW + 100);
      expect(typeof (await record())!.attempt_by).toBe('string');
    });

    test.each([[400], [429], [499]])('status %s: nothing was sent; the claim goes back', async (status) => {
      sesError = () => named('ThrottlingException', status);
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).toMatchObject({ state: 'sending', lease_until: 0 });
      expect((await record())!.unknown_count).toBeUndefined();
      // A retry at once is not made to wait.
      sesError = () => null;
      expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
      expect(accepted).toBe(1);
    });

    test('the SES client does not repeat a send by itself (maxAttempts 1), and its agent marks errors before the request is written', async () => {
      await run(msg(alarm()));
      const client = ses.calls()[0].thisValue as SESv2Client;
      expect(await client.config.maxAttempts()).toBe(1);
      const handler = client.config.requestHandler as unknown as { config?: { httpsAgent?: unknown }; configProvider?: Promise<{ httpsAgent?: unknown }> };
      const config = handler.config ?? (await handler.configProvider);
      expect(config!.httpsAgent).toBeInstanceOf(SentPhaseAgent);
      // No kept-alive connection: every send makes its own, so a failure before its handshake ended is provably not sent.
      expect((config!.httpsAgent as { keepAlive?: boolean }).keepAlive).toBe(false);
    });
  });

  describe('uncertainty is kept: after an unknown outcome', () => {
    /** One unknown outcome, counted; then past the late-try wait. */
    const toLateTry = async (body: unknown) => {
      sesError = () => named('TimeoutError');
      expect(failed(await run(msg(body)))).toHaveLength(1);
      lapse();
      expect(failed(await run(msg(body, 2)))).toHaveLength(1); // counted; waits
      now += MAIL_JOBS_LATE_TRY_S;
      sesError = () => null;
    };
    const uncertainAudit = (extra: Record<string, unknown>) => ({ vault_id: VID, kind: 'credential_clone', alarm_id: AID, delivery: 'uncertain', unknown_outcomes: 1, ...extra });

    test('the late try is not held by the daily limit: the same email, not a new one', async () => {
      await toLateTry(alarm());
      await db.seed('rl', { key: countKey(), sent_count: MAX_MAILS_PER_DAY, expires_at: DAY + 86_400 + 60 });
      const before = db.calls.length;
      expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
      expect(accepted).toBe(1);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect(db.calls.slice(before).filter((c) => c.op === 'get' && c.table === 'rl' && String(c.input.Key.key).startsWith('vault-alarm-mail#'))).toHaveLength(0);
    });

    test('a member gone at the late try: the record and audit say delivery uncertain, never a plain not mailed', async () => {
      await toLateTry(alarm());
      await db.remove('members', 'g1');
      expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
      const rec = await record();
      expect(rec).toMatchObject({ state: 'done', delivery: 'uncertain', unknown_outcomes: 1, reason: 'no_member' });
      expect(rec).not.toHaveProperty('mailed');
      expect((await audits('vault.alarm_email')).map((a) => a.detail)).toEqual([uncertainAudit({ reason: 'no_member' })]);
    });

    test('an address gone at the late try (a name email): uncertain, under its own audit action', async () => {
      await toLateTry(change());
      await db.seed('members', { user_guid: 'g1', first_name: 'Grace', last_name: 'Hopper', name_change_applied: { vault_id: VID, seq: 1, first_name: 'Ada', last_name: 'Lovelace' } });
      expect(failed(await run(msg(change(), 3)))).toEqual([]);
      const rec = await record(`mail-sent#name_change#g1#${VID}#1`);
      expect(rec).toMatchObject({ state: 'done', delivery: 'uncertain', unknown_outcomes: 1, reason: 'no_address' });
      expect(rec).not.toHaveProperty('mailed');
      expect(await audits('member.name_change_not_mailed')).toEqual([]);
      expect((await audits('member.name_change_mail_uncertain')).map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, delivery: 'uncertain', unknown_outcomes: 1, reason: 'no_address' }]);
    });

    test('a staging refusal at the late try: uncertain (the first send may have gone out), with the refusal', async () => {
      process.env.MAIL_REFUSED_GIVE_UP = '1';
      await toLateTry(alarm());
      sesError = () => named('MessageRejected', 400);
      expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
      const rec = await record();
      expect(rec).toMatchObject({ state: 'done', delivery: 'uncertain', unknown_outcomes: 1, reason: 'rejected', error: 'MessageRejected' });
      expect(rec).not.toHaveProperty('mailed');
      expect((await audits('vault.alarm_email')).map((a) => a.detail)).toEqual([uncertainAudit({ reason: 'rejected', error: 'MessageRejected' })]);
    });

    test('a rate-limited audit, a failed finish, a send the next day that times out, the member gone at the late try: the audit ends with its own uncertain entry', async () => {
      await db.seed('rl', { key: countKey(), sent_count: MAX_MAILS_PER_DAY, expires_at: DAY + 86_400 + 60 });
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(alarm())))).toHaveLength(1); // audited rate_limited; the record not finished
      db.fail = () => false;
      expect((await audits('vault.alarm_email')).map((a) => a.detail.reason)).toEqual(['rate_limited']);
      now += 86_400; // a new day: the count is empty
      sesError = () => named('TimeoutError');
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
      lapse();
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1); // counted; waits
      now += MAIL_JOBS_LATE_TRY_S;
      sesError = () => null;
      await db.remove('members', 'g1');
      expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
      const entries = (await audits('vault.alarm_email')).map((a) => [a.ts_id, a.detail]);
      expect(entries).toEqual([
        [`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}`, { vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'rate_limited' }],
        [`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}#uncertain`, { vault_id: VID, kind: 'credential_clone', alarm_id: AID, delivery: 'uncertain', unknown_outcomes: 1, reason: 'no_member' }],
      ]);
      expect(await record()).toMatchObject({ state: 'done', delivery: 'uncertain', unknown_outcomes: 1 });
    });

    test('a refusal recorded at the late try whose finish failed: the next delivery still says uncertain', async () => {
      process.env.MAIL_REFUSED_GIVE_UP = '1';
      await toLateTry(alarm());
      sesError = () => named('MessageRejected', 400);
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1);
      db.fail = () => false;
      expect(await record()).toMatchObject({ refused: 'MessageRejected', unknown_count: 1 });
      lapse();
      expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done', delivery: 'uncertain', unknown_outcomes: 1, reason: 'rejected' });
      expect(accepted).toBe(0);
    });
  });

  describe('unknown outcomes: one late try, then no more sends, no give-up, no delete', () => {
    test('after 2 unknown outcomes (the second 3 hours after the first) nothing is sent, written as done or audited, and the message keeps failing (to the DLQ); the operator\'s count of 1 allows one more send', async () => {
      sesError = () => { accepted++; return named('TimeoutError'); };
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      lapse();
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1); // counted; waits
      expect(accepted).toBe(1);
      now += MAIL_JOBS_LATE_TRY_S;
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1); // the late try
      expect(accepted).toBe(2);
      lapse();
      sesError = () => null;
      for (let k = 4; k <= 7; k++) {
        expect(failed(await run(msg(alarm(), k)))).toHaveLength(1); // fails again and again: it reaches the DLQ
        now += MAIL_JOBS_LATE_TRY_S;
        expect(accepted).toBe(2);
      }
      expect(await record()).toMatchObject({ state: 'sending', unknown_count: 2, lease_until: 0 });
      expect(await record()).not.toHaveProperty('attempt_by');
      expect(await audits()).toEqual([]);
      expect(metric('MailJobsUnknownOutcome')).toEqual([1, 1, 1, 1]);
      // The first unknown outcome, once: the late try is pending (not again at the second).
      expect(metric('MailJobsLateTryPending')).toEqual([1]);
      // The operator sets the count to 1 (RUNBOOK) and redrives: one more send.
      await db.seed('rl', { ...(await record())!, unknown_count: 1 });
      expect(failed(await run(msg(alarm(), 8)))).toEqual([]);
      expect(accepted).toBe(3);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
    });

    test('at most one late send per event: many deliveries and a second message of the same event, at once after the wait', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(alarm()));
      lapse();
      for (let k = 2; k <= 5; k++) {
        expect(failed(await run(msg(alarm(), k)))).toHaveLength(1);
        now += 600;
      }
      expect(ses.commandCalls(SendEmailCommand)).toHaveLength(1); // none during the wait
      now = NOW + MAIL_JOBS_VISIBILITY_S + 1 + MAIL_JOBS_LATE_TRY_S;
      await Promise.all([run(msg(alarm(), 6)), run(msg(alarm({ enqueued_at: agedMs(10) }), 1))]);
      expect(ses.commandCalls(SendEmailCommand)).toHaveLength(2); // one late send
      for (let k = 0; k < 3; k++) { lapse(); now += MAIL_JOBS_LATE_TRY_S; await run(msg(alarm(), 7 + k)); }
      expect(ses.commandCalls(SendEmailCommand)).toHaveLength(2);
      expect((await record())!.unknown_count).toBe(2);
    });

    test('a short outage needs no operator: the late try sends', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(alarm()));
      sesError = () => null;
      lapse();
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
      now += MAIL_JOBS_LATE_TRY_S - 1;
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1);
      expect(visibility().at(-1)).toBe(1);
      now += 1;
      expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
      expect(await record()).toMatchObject({ state: 'done', mailed: true, unknown_count: 1 });
      expect(accepted).toBe(1);
    });

    test('a name email too', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(change(), 1));
      lapse();
      await run(msg(change(), 2));
      now += MAIL_JOBS_LATE_TRY_S;
      await run(msg(change(), 3));
      lapse();
      sesError = () => null;
      expect(failed(await run(msg(change(), 4)))).toHaveLength(1);
      expect(await record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'sending', unknown_count: 2 });
      expect(await audits()).toEqual([]);
      expect(accepted).toBe(0);
    });

    test('an attempt is counted once, however often its count is written: a lost answer', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(alarm()));
      lapse();
      sesError = () => null;
      db.lostResponse = (c) => c.op === 'update' && c.table === 'rl' && JSON.stringify(c.input).includes('ADD unknown_count');
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1); // the write happened, its answer was lost
      db.lostResponse = () => false;
      expect((await record())!.unknown_count).toBe(1);
      expect(metric('MailJobsLateTryPending')).toEqual([]);
      lapse();
      expect(failed(await run(msg(alarm(), 3)))).toHaveLength(1); // the next delivery meets the wait: the alert, though nothing was counted now
      expect(metric('MailJobsLateTryPending')).toEqual([1]);
      now += MAIL_JOBS_LATE_TRY_S;
      expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
      expect((await record())!.unknown_count).toBe(1); // sent once more, counted once
      expect(accepted).toBe(1);
    });

    test('the SDK\'s retry of a count that had been written finds it counted, and reads its time', async () => {
      sesError = () => named('TimeoutError');
      await run(msg(alarm()));
      lapse();
      db.repeat = (c) => c.op === 'update' && JSON.stringify(c.input).includes('ADD unknown_count');
      expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
      expect(visibility().at(-1)).toBe(MAIL_JOBS_LATE_TRY_S); // the wait, from the time the record has
      expect((await record())!.unknown_count).toBe(1);
      expect(metric('MailJobsLateTryPending')).toEqual([1]); // decided at the wait, not at the count write (its repeat was refused)
    });

    test('an attempt that died before it could write anything after its send is still counted (its marker was written first)', async () => {
      ses.on(SendEmailCommand).callsFake(() => {
        db.fail = (c) => c.op === 'update' || c.op === 'put'; // nothing more can be written
        throw named('TimeoutError');
      });
      await run(msg(alarm()));
      db.fail = () => false;
      lapse();
      await run(msg(alarm(), 2));
      expect((await record())!.unknown_count).toBe(1);
    });
  });

  describe('the email is one alarm of a vault, or one change of a member in a vault', () => {
    const VID2 = 'b'.repeat(32);

    test('a done record of an old vault\'s change 1 does not swallow the new vault\'s change 1', async () => {
      await run(msg(change()));
      expect(accepted).toBe(1);
      await db.seed('members', { ...(await db.item('members', 'g1')), name_change_applied: { vault_id: VID2, seq: 1, first_name: 'Joan', last_name: 'Clarke' } });
      expect(failed(await run(msg(change({ vault_id: VID2 }))))).toEqual([]);
      expect(accepted).toBe(2);
      expect(texts()[1]).toContain('from Joan Clarke to Grace Hopper');
      expect(await record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done' });
      expect(await record(`mail-sent#name_change#g1#${VID2}#1`)).toMatchObject({ state: 'done', mailed: true });
    });

    test('the names are used only when the applied change matches the vault and the seq together', async () => {
      await db.seed('members', { ...(await db.item('members', 'g1')), name_change_applied: { vault_id: VID2, seq: 1, first_name: 'Joan', last_name: 'Clarke' } });
      await run(msg(change())); // this vault, seq 1: the record names another vault's change 1
      expect(texts()[0]).not.toMatch(/Joan|Clarke|Ada|Lovelace/);
    });

    test('a record past its expiry is no record (the TTL deletes late): the email is claimed afresh and the old fields are gone', async () => {
      await db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'rate_limited', error: 'x', audited: true, unknown_count: 2, unknown_at: 5, refused: 'MessageRejected', accepted_at: 'x', done_at: 'x', delivery: 'uncertain', unknown_outcomes: 2, suppressed: true, expires_at: NOW - 1 });
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(1);
      const r = (await record())!;
      expect(r).toMatchObject({ state: 'done', mailed: true });
      for (const f of ['reason', 'error', 'audited', 'unknown_count', 'unknown_at', 'refused', 'delivery', 'unknown_outcomes', 'suppressed']) expect(r).not.toHaveProperty(f);
      expect(r.expires_at).toBe(NOW + 30 * 86_400);
    });

    test('a record not yet expired still ends the message', async () => {
      await db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: true, expires_at: NOW + 1 });
      expect(failed(await run(msg(alarm())))).toEqual([]);
      expect(accepted).toBe(0);
    });
  });

  describe('one audit entry per decision', () => {
    test('the same alarm queued twice, a day apart: one entry', async () => {
      await run(msg(alarm({ enqueued_at: agedMs(86_400) })));
      await db.remove('rl', `mail-sent#vault_alarm#${VID}#${AID}`); // even a lost record writes no second entry
      await run(msg(alarm({ enqueued_at: agedMs(60) })));
      expect(await audits('vault.alarm_email')).toHaveLength(1);
    });

    test('a not-mailed entry is never rewritten: a send after it adds the entry under its own key, at the send time', async () => {
      for (const id of ULIDS.slice(0, 4)) await run(msg(alarm({ alarm_id: id })));
      // The fifth: the day has 4 accepted, so it is audited as not mailed; its record cannot be written, so the message is retried.
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toHaveLength(1);
      db.fail = () => false;
      const entries = async () => (await audits('vault.alarm_email')).filter((a) => a.detail.alarm_id === ULIDS[4]);
      const first = (await entries())[0];
      expect(first.detail).toMatchObject({ mailed: false, reason: 'rate_limited' });
      // The next UTC day its count is 0; the retry sends it.
      now += 86_400;
      expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }), 2)))).toEqual([]);
      expect(accepted).toBe(5);
      const all = await entries();
      expect(all).toHaveLength(2); // one per decision (not mailed, then mailed); the later corrects
      expect(all.find((a) => a.ts_id === first.ts_id)).toEqual(first); // the first stays as it was
      const second = all.find((a) => a.ts_id !== first.ts_id)!;
      expect(second.detail).toMatchObject({ mailed: true });
      expect(second.ts_id).toBe(`${new Date(now * 1000).toISOString()}#mail#vault_alarm#${VID}#${ULIDS[4]}#mailed`);
      expect(second.ts).toBe(new Date(now * 1000).toISOString());
    });

    test('a name email first audited as not mailed is followed by its own mailed entry', async () => {
      await db.seed('members', { ...(await db.item('members', 'g1')), email: undefined });
      db.fail = at('update', 'rl', 'SET #s = :done');
      expect(failed(await run(msg(change())))).toHaveLength(1);
      db.fail = () => false;
      await db.seed('members', { ...(await db.item('members', 'g1')), email: 'm@x.org' });
      now += MAIL_JOBS_VISIBILITY_S;
      expect(failed(await run(msg(change(), 2)))).toEqual([]);
      expect((await audits()).map((a) => [a.action, a.detail.mailed]).sort()).toEqual([['member.name_change_mailed', true], ['member.name_change_not_mailed', false]]);
    });

    test('the audit write ends with the call\'s deadline (the abort signal goes to DynamoDB)', async () => {
      await run(msg(alarm()));
      const put = db.calls.find((c) => c.op === 'put' && c.table === 'audit')!;
      expect(put.opts).toEqual({ abortSignal: expect.any(AbortSignal) });
    });
  });

  describe('the record and the claim are this attempt\'s', () => {
    test('a claim lost before the record: the message is retried, not deleted; the record is not overwritten', async () => {
      ses.on(SendEmailCommand).callsFake(async () => {
        accepted++;
        await db.seed('rl', { ...(await record())!, by: 'other', lease_until: NOW + 999 }); // another attempt took the email over
        return {};
      });
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).toMatchObject({ state: 'sending', by: 'other' });
      expect(error).toHaveBeenCalledWith('mail job record lost its claim', expect.any(String));
    });

    test('a record that another attempt already finished is not written over', async () => {
      ses.on(SendEmailCommand).callsFake(async () => {
        accepted++;
        await db.seed('rl', { ...(await record())!, state: 'done', mailed: true, reason: 'theirs' });
        return {};
      });
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(await record()).toMatchObject({ state: 'done', reason: 'theirs' });
    });

    test('a refusal releases only this attempt\'s claim', async () => {
      ses.on(SendEmailCommand).callsFake(async () => {
        await db.seed('rl', { ...(await record())!, by: 'other', lease_until: NOW + 999 });
        throw named('ThrottlingException', 400);
      });
      await run(msg(alarm()));
      expect(await record()).toMatchObject({ by: 'other', lease_until: NOW + 999 });
    });
  });

  describe('SES accepted: the record says so before the audit', () => {
    test('an audit outage after the accept: exactly one SES call across many deliveries; the later one finishes the audit and the record', async () => {
      db.fail = at('put', 'audit');
      for (let k = 1; k <= 6; k++) {
        expect(failed(await run(msg(alarm(), k)))).toHaveLength(1);
        lapse();
      }
      expect(accepted).toBe(1);
      expect(await record()).toMatchObject({ state: 'sending', mailed: true, accepted_at: expect.any(String) });
      expect(await record()).not.toHaveProperty('attempt_by'); // resolved by the accept
      expect(await sentToday()).toBe(1); // counted once
      db.fail = () => false;
      expect(failed(await run(msg(alarm(), 7)))).toEqual([]);
      expect(accepted).toBe(1);
      expect(await record()).toMatchObject({ state: 'done', mailed: true });
      expect(await audits('vault.alarm_email')).toHaveLength(1);
      expect((await audits('vault.alarm_email'))[0].ts).toBe((await record())!.accepted_at); // the send time
      expect(await sentToday()).toBe(1);
    });

    test('a record that cannot say accepted is an unknown outcome at the next claim, not lost', async () => {
      db.fail = at('update', 'rl', 'accepted_at = :at');
      expect(failed(await run(msg(alarm())))).toHaveLength(1);
      expect(accepted).toBe(1);
      db.fail = () => false;
      lapse();
      await run(msg(alarm(), 2));
      expect((await record())!.unknown_count).toBe(1);
    });
  });

  /**
   * Every UpdateExpression the worker sends has run against DynamoDB Local in
   * the tests above (a reserved word, an unused value or a malformed
   * expression would have failed them). A new update in the worker must be
   * added here, and get a test that runs it.
   */
  describe('every UpdateExpression of the worker ran against DynamoDB Local', () => {
    const EXPECTED = [
      'SET #s = :sending, lease_until = :lease, #by = :me, expires_at = :exp',
      'SET #s = :sending, lease_until = :lease, #by = :me, expires_at = :exp REMOVE mailed, done_at, #reason, #err, audited, unknown_count, unknown_at, attempt_by, accepted_at, refused, #dl, unknown_outcomes, suppressed',
      'ADD unknown_count :one SET unknown_at = :now REMOVE attempt_by',
      'SET attempt_by = :me',
      'SET mailed = :t, accepted_at = :at REMOVE attempt_by',
      'SET refused = :err REMOVE attempt_by',
      'SET #s = :done, mailed = :mailed, done_at = :at, expires_at = :exp REMOVE lease_until, attempt_by',
      'SET #s = :done, mailed = :mailed, done_at = :at, #reason = :reason, expires_at = :exp REMOVE lease_until, attempt_by',
      'SET #s = :done, mailed = :mailed, done_at = :at, #reason = :reason, #err = :error, expires_at = :exp REMOVE lease_until, attempt_by',
      'SET #s = :done, #dl = :uncertain, unknown_outcomes = :n, done_at = :at, #reason = :reason, expires_at = :exp REMOVE lease_until, attempt_by',
      'SET #s = :done, #dl = :uncertain, unknown_outcomes = :n, done_at = :at, #reason = :reason, #err = :error, expires_at = :exp REMOVE lease_until, attempt_by',
      'SET audited = :t',
      'SET lease_until = :zero REMOVE attempt_by',
      'ADD #n :one SET #exp = if_not_exists(#exp, :exp)',
    ];

    test('each of them, and no other', () => {
      expect([...evaluated].sort()).toEqual([...EXPECTED].sort());
    });

    test('the worker has as many update calls as this list accounts for', () => {
      const src = readFileSync(join(__dirname, '../../lambda/jobs/mail-jobs.ts'), 'utf8');
      // claim, reclaim, count, marker, settle (accept, refusal), done (5 forms), audited, release, daily count
      expect(src.match(/UpdateExpression:/g)).toHaveLength(9);
      expect(src.match(/return settle\(key, me, '/g)).toHaveLength(2);
    });

    test('every DynamoDB call the worker made has an allowed check in scripts/ops/mail-jobs-iam-check.ts (operation, table, key prefix, attributes)', () => {
      const allowed = checks('prod', '123456789012').filter((c) => c.expect === 'allowed');
      expect(calls.size).toBeGreaterThan(5);
      for (const sig of calls) {
        const [op, tbl, prefix, attrs] = JSON.parse(sig) as [string, string, string, string[]];
        const match = allowed.filter((c) => c.action === `dynamodb:${op}` && c.resource.endsWith(`:table/vettid-org-${tbl}`)).find((c) => {
          const keys = c.context.find((e) => e.ContextKeyName === 'dynamodb:LeadingKeys')?.ContextKeyValues ?? [];
          const named = c.context.find((e) => e.ContextKeyName === 'dynamodb:Attributes')?.ContextKeyValues;
          return (!prefix || keys.some((k) => k.split('#')[0] === prefix)) && (!named || attrs.every((a) => named.includes(a)));
        });
        expect({ call: sig, checked: !!match }).toEqual({ call: sig, checked: true });
      }
    });

    test('the harness gives each client its own send back when the test ends: wrappers never stack', async () => {
      const l = new LocalDdb([]);
      const client = new DynamoDBClient({ endpoint: ENDPOINT, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
      const send = client.send;
      l.install(client);
      l.install(client);
      expect(client.send).not.toBe(send);
      await l.drop();
      expect(client.send).toBe(send);
      expect(Object.prototype.hasOwnProperty.call(client, 'send')).toBe(false);
      client.destroy();
    });

    test('DynamoDB Local refuses a reserved word left unaliased (the bug class this guards against)', async () => {
      const raw = DynamoDBDocumentClient.from(new DynamoDBClient({ endpoint: ENDPOINT, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } }));
      await expect(raw.send(new UpdateCommand({
        TableName: process.env.TABLE_RATELIMITS, Key: { key: 'x' }, UpdateExpression: 'ADD consumed :id', ExpressionAttributeValues: { ':id': new Set(['a']) },
      }))).rejects.toMatchObject({ name: 'ValidationException', message: expect.stringMatching(/reserved keyword: consumed/i) });
    });
  });
});
