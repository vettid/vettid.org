/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): claim, daily slot, send,
 * audit, record; retries with a backoff; the one duplicate window.
 */
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { Call, FakeDdb, boom } from './ddb-fake';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_RATELIMITS: 'rl',
  SENDER_EMAIL: 'no-reply@vettid.org', ACCOUNT_HOST: 'account.vettid.org',
  MAIL_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/vettid-org-mail-jobs', MAIL_CALL_DEADLINE_MS: '200',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const worker = require('../../lambda/jobs/mail-jobs');
const { MAIL_JOBS_VISIBILITY_S, MAX_MAILS_PER_DAY } = require('../../lambda/shared/mail-queue');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ses = mockClient(SESv2Client);
const sqs = mockClient(SQSClient);

const VID = 'a'.repeat(32);
const AID = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const NOW = Date.parse('2026-12-10T12:00:00.000Z') / 1000;
const ENQ = new Date((NOW - 60) * 1000).toISOString();

let db: FakeDdb;
let now: number;
let sesError: () => Error | null;
let accepted: number;
let log: jest.SpyInstance;
let error: jest.SpyInstance;
const named = (name: string, status?: number) => Object.assign(new Error('x'), { name, ...(status ? { $metadata: { httpStatusCode: status } } : {}) });
const at = (op: Call['op'], table: string, what = '') => (c: Call) => c.op === op && c.table === table && JSON.stringify(c.input).includes(what);

beforeEach(() => {
  ddb.reset(); ses.reset(); sqs.reset();
  delete process.env.MAIL_REFUSED_GIVE_UP;
  now = NOW;
  jest.spyOn(Date, 'now').mockImplementation(() => now * 1000);
  log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  db = new FakeDdb({ members: 'user_guid', audit: 'ts_id', rl: 'key' }, 'members');
  db.install(ddb);
  sesError = () => null;
  accepted = 0;
  ses.on(SendEmailCommand).callsFake(() => { const e = sesError(); if (e) throw e; accepted++; return {}; });
  sqs.on(ChangeMessageVisibilityCommand).resolves({});
  db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Grace', last_name: 'Hopper', state: 'member', account_status: 'active',
    name_change_applied: { vault_id: VID, seq: 1, first_name: 'Ada', last_name: 'Lovelace' } });
});
afterEach(() => {
  // Never logged: an address, a name, a body.
  expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toMatch(/m@x\.org|Grace|Hopper|Lovelace|enqueued_at/);
  jest.restoreAllMocks();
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
const audits = (action?: string) => [...db.tables.get('audit')!.values()].filter((a) => !action || a.action === action);
const record = (key = `mail-sent#vault_alarm#${VID}#${AID}`) => db.item('rl', key);
const metric = (name: string) => log.mock.calls.map(([l]) => { try { return JSON.parse(String(l)); } catch { return {}; } }).filter((l) => name in l).map((l) => l[name]);
const texts = () => ses.commandCalls(SendEmailCommand).map((c) => c.args[0].input.Content!.Simple!.Body!.Text!.Data!);

describe('once', () => {
  test('sent, audited, recorded done; a second delivery sends nothing', async () => {
    const m = msg(alarm());
    expect(failed(await run(m))).toEqual([]);
    expect(accepted).toBe(1);
    expect(record()).toMatchObject({ state: 'done', mailed: true });
    expect(audits('vault.alarm_email').map((a) => [a.ts_id, a.subject, a.detail])).toEqual([[`${ENQ}#mail#vault_alarm#${VID}#${AID}`, 'g1', { vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: true }]]);
    expect(texts()[0]).toContain(new Date((NOW - 120) * 1000).toISOString());
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(1);
    expect(audits()).toHaveLength(1);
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
    await new Promise((res) => setImmediate(res));
    await second;
    release();
    expect(failed(await first)).toEqual([]);
    expect(failed((await second) as never)).toHaveLength(1);
    expect(visibility()).toEqual([MAIL_JOBS_VISIBILITY_S - 10]);
    expect(accepted).toBe(1);
  });

  test('the one window: SES times out after it accepted; sent again only after the lease, and then no more', async () => {
    sesError = () => { accepted++; return named('TimeoutError'); }; // accepted, but no answer
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    sesError = () => null;
    now += 61; // the backoff: the lease is still held
    expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
    expect(accepted).toBe(1);
    expect(visibility()).toEqual([60, MAIL_JOBS_VISIBILITY_S - 61]);
    now = NOW + MAIL_JOBS_VISIBILITY_S + 1;
    expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
    expect(accepted).toBe(2);
    expect(failed(await run(msg(alarm(), 4)))).toEqual([]);
    expect(accepted).toBe(2);
    expect(audits()).toHaveLength(1);
  });

  test('the record is tried 3 times: two failures do not send again', async () => {
    let k = 0;
    db.fail = (c) => at('update', 'rl', ':done')(c) && ++k <= 2;
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(record()).toMatchObject({ state: 'done' });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(1);
  });

  test('a record that cannot be written: the message stays queued, and the email waits as retrying', async () => {
    db.fail = at('update', 'rl', ':done');
    expect(failed(await run(msg(alarm(), 1, NOW - 1900)))).toHaveLength(1);
    expect(metric('MailJobsRetrying')).toEqual([1900]);
  });
});

describe('the daily slot (alarm emails, 4 per vault and UTC day)', () => {
  const ULIDS = ['01JABCDEFGHJKMNPQRSTVWXYZ1', '01JABCDEFGHJKMNPQRSTVWXYZ2', '01JABCDEFGHJKMNPQRSTVWXYZ3', '01JABCDEFGHJKMNPQRSTVWXYZ4', '01JABCDEFGHJKMNPQRSTVWXYZ5'];
  const day = NOW - (NOW % 86_400);

  test('four are mailed, the fifth is audited as rate limited and done', async () => {
    for (const id of ULIDS) expect(failed(await run(msg(alarm({ alarm_id: id }))))).toEqual([]);
    expect(accepted).toBe(MAX_MAILS_PER_DAY);
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'done', mailed: false, reason: 'rate_limited' });
    expect(audits('vault.alarm_email').map((a) => a.detail.mailed)).toEqual([true, true, true, true, false]);
  });

  test('deletion notices take no slot', async () => {
    for (const id of ULIDS) await run(msg(alarm({ alarm_id: id, kind: 'vault_deleted' })));
    expect(accepted).toBe(5);
    expect(db.item('rl', `vault-alarm-mail#${VID}#${day}`)).toBeUndefined();
  });

  test('a send SES refuses gives its slot back', async () => {
    sesError = () => named('ThrottlingException', 400);
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(db.item('rl', `vault-alarm-mail#${VID}#${day}`)?.ids).toBeUndefined();
  });

  test('claimed first: a duplicate on a later day finds the email done and takes no slot', async () => {
    await run(msg(alarm()));
    now += 86_400;
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(db.item('rl', `vault-alarm-mail#${VID}#${day + 86_400}`)).toBeUndefined();
    expect(record()).toMatchObject({ state: 'done', mailed: true });
    expect(accepted).toBe(1);
  });
});

describe('retries', () => {
  test('a refusal is counted and backs off by the receive count; the age goes to MailJobsRetrying', async () => {
    sesError = () => named('MessageRejected', 400);
    for (const k of [1, 2, 3, 4, 5, 9]) expect(failed(await run(msg(alarm(), k, NOW - 100 * k)))).toHaveLength(1);
    expect(visibility()).toEqual([60, 120, 240, 480, 900, 900]);
    expect(metric('MailJobsRetrying')).toEqual([100, 200, 300, 400, 500, 900]);
    expect(metric('VaultAlarmMailsRefused')).toEqual([1, 1, 1, 1, 1, 1]);
    expect(record()).toMatchObject({ state: 'sending', lease_until: 0 }); // released: SES answered
    expect(audits()).toEqual([]);
  });

  test('staging (MAIL_REFUSED_GIVE_UP): a refusal is given up at once, audited', async () => {
    process.env.MAIL_REFUSED_GIVE_UP = '1';
    sesError = () => named('MessageRejected', 400);
    expect(failed(await run(msg(change())))).toEqual([]);
    expect(record(`mail-sent#name_change#g1#1`)).toMatchObject({ state: 'done', mailed: false, reason: 'rejected', error: 'MessageRejected' });
    expect(audits('member.name_change_not_mailed').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, reason: 'rejected', error: 'MessageRejected' }]);
    expect(metric('NameChangeMailsRefused')).toEqual([1]);
  });

  test('a malformed body, and an unknown kind (a version gap), fail until the DLQ: nothing audited or recorded', async () => {
    const out = await run(msg('{not json'), msg({ ...alarm(), v: 2 }), msg(alarm({ kind: 'new_kind' })));
    expect(failed(out)).toHaveLength(3);
    expect(visibility()).toEqual([60, 60, 60]);
    expect(audits()).toEqual([]);
    expect(record()).toMatchObject({ state: 'sending' }); // the unknown kind's claim, until its lease ends
    expect(accepted).toBe(0);
  });

  test('no member row (a read that found nothing): audited as not mailed; a failed read is retried, not recorded', async () => {
    db.fail = at('get', 'members');
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(audits()).toEqual([]);
    db.fail = () => false;
    db.tables.get('members')!.delete('g1');
    now += MAIL_JOBS_VISIBILITY_S;
    expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
    expect(record()).toMatchObject({ state: 'done', mailed: false, reason: 'no_member' });
    expect(audits('vault.alarm_email')[0].detail).toEqual({ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'no_member' });
  });

  test('a call that hangs fails by its deadline, and the message is retried', async () => {
    db.before = (c) => (c.op === 'get' && c.table === 'members' ? new Promise(() => undefined) : undefined);
    const t0 = process.hrtime.bigint();
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(Number(process.hrtime.bigint() - t0) / 1e6).toBeLessThan(2000);
    expect(accepted).toBe(0);
  });

  test('the budget: no message is started 20 seconds into a run; those get a short visibility, no backoff and no retry metric', async () => {
    ses.on(SendEmailCommand).callsFake(() => { now += 21; accepted++; return {}; });
    const out = await run(msg(alarm()), msg(alarm({ alarm_id: '01JABCDEFGHJKMNPQRSTVWXYZ1' })), msg(change()));
    expect(failed(out)).toEqual([`m${n - 1}`, `m${n}`]);
    expect(accepted).toBe(1);
    expect(visibility()).toEqual([30, 30]);
    expect(metric('MailJobsRetrying')).toEqual([]);
  });
});

describe('suppressed by hand (RUNBOOK)', () => {
  test('a done record written by hand is respected and audited once', async () => {
    db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'suppressed', done_at: '2026-12-10T11:00:00.000Z' });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(0);
    expect(audits('vault.alarm_email').map((a) => [a.ts_id, a.detail.reason])).toEqual([[`2026-12-10T11:00:00.000Z#mail#vault_alarm#${VID}#${AID}`, 'suppressed']]);
    expect(record()).toMatchObject({ audited: true });
    expect(db.calls.filter((c) => c.op === 'put' && c.table === 'audit')).toHaveLength(1); // not even tried again
  });
});

describe('name changes', () => {
  test('the names from the member row: from the applied change, to the row\'s', async () => {
    expect(failed(await run(msg(change())))).toEqual([]);
    expect(texts()[0]).toContain('from Ada Lovelace to Grace Hopper');
    expect(record('mail-sent#name_change#g1#1')).toMatchObject({ state: 'done', mailed: true });
    expect(audits()).toEqual([]); // the change's own audit entry is the hand-off's
  });

  test('a newer change applied since: the email goes without the names', async () => {
    db.seed('members', { ...db.item('members', 'g1'), name_change_applied: { vault_id: VID, seq: 2, first_name: 'Grace', last_name: 'Hopper' }, first_name: 'Amazing', last_name: 'Grace' });
    expect(failed(await run(msg(change())))).toEqual([]);
    expect(texts()[0]).toContain(`changed in your VettID app on ${ENQ}`);
    expect(texts()[0]).not.toMatch(/Ada|Lovelace|Hopper|Amazing/);
  });

  test('no address: audited as not mailed', async () => {
    db.seed('members', { ...db.item('members', 'g1'), email: undefined });
    expect(failed(await run(msg(change())))).toEqual([]);
    expect(audits('member.name_change_not_mailed').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, reason: 'no_address' }]);
  });
});

test('an audit that fails leaves the record unwritten, and the message is retried', async () => {
  db.fail = at('put', 'audit');
  expect(failed(await run(msg(alarm())))).toHaveLength(1);
  expect(record()).toMatchObject({ state: 'sending' });
  void boom;
});
