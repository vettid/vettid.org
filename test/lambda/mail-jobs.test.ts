/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): claim, daily slot, send,
 * audit, record; retries with a backoff; the one duplicate window.
 */
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { Call, FakeDdb, boom } from './ddb-fake';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_RATELIMITS: 'rl',
  SENDER_EMAIL: 'no-reply@vettid.org', ACCOUNT_HOST: 'account.vettid.org',
  MAIL_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/vettid-org-mail-jobs', MAIL_CALL_DEADLINE_MS: '200',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const worker = require('../../lambda/jobs/mail-jobs');
const { MAIL_JOBS_BATCH, MAIL_JOBS_VISIBILITY_S, MAX_MAILS_PER_DAY, ulidTime } = require('../../lambda/shared/mail-queue');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ses = mockClient(SESv2Client);
const sqs = mockClient(SQSClient);

const VID = 'a'.repeat(32);
const AID = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const NOW = Date.parse('2026-12-10T12:00:00.000Z') / 1000;
const ENQ = new Date((NOW - 60) * 1000).toISOString();
/** An email's audit time: its alarm's own (the ULID's). */
const AUDIT_AT = ulidTime(AID);
const agedMs = (s: number) => new Date((NOW - s) * 1000).toISOString();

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
    expect(audits('vault.alarm_email').map((a) => [a.ts_id, a.subject, a.detail])).toEqual([[`${new Date(NOW * 1000).toISOString()}#mail#vault_alarm#${VID}#${AID}#mailed`, 'g1', { vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: true }]]);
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
    expect(failed(await run(msg(alarm({ enqueued_at: agedMs(1900) }), 1, NOW - 5)))).toHaveLength(1);
    expect(metric('MailJobsRetrying')).toEqual([1900]); // from the envelope's own time, not the queue's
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
    for (const k of [1, 2, 3, 4, 5, 9]) expect(failed(await run(msg(alarm({ enqueued_at: agedMs(100 * k) }), k, NOW - 7)))).toHaveLength(1);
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
    expect(record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done', mailed: false, reason: 'rejected', error: 'MessageRejected' });
    expect(audits('member.name_change_not_mailed').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, mailed: false, reason: 'rejected', error: 'MessageRejected' }]);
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

  test('one message per run (batch size 1): nothing is left unstarted, no idle receive, no budget', async () => {
    expect(MAIL_JOBS_BATCH).toBe(1);
    ses.on(SendEmailCommand).callsFake(() => { now += 40; accepted++; return {}; });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(1);
    expect(visibility()).toEqual([]);
  });
});

describe('suppressed by hand (RUNBOOK)', () => {
  test('a done record written by hand is respected and audited once', async () => {
    db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'suppressed', done_at: '2026-12-10T11:00:00.000Z' });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(0);
    expect(audits('vault.alarm_email').map((a) => [a.ts_id, a.detail.reason])).toEqual([[`${AUDIT_AT}#mail#vault_alarm#${VID}#${AID}`, 'suppressed']]);
    expect(record()).toMatchObject({ audited: true });
    expect(db.calls.filter((c) => c.op === 'put' && c.table === 'audit')).toHaveLength(1); // not even tried again
  });
});

describe('name changes', () => {
  test('the names from the member row: from the applied change, to the row\'s', async () => {
    expect(failed(await run(msg(change())))).toEqual([]);
    expect(texts()[0]).toContain('from Ada Lovelace to Grace Hopper');
    expect(record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done', mailed: true });
    expect(audits().map((a) => a.action)).toEqual(['member.name_change_mailed']); // the change's own audit entry is the hand-off's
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
    expect(audits('member.name_change_not_mailed').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, mailed: false, reason: 'no_address' }]);
  });
});

test('an audit that fails leaves the record unwritten, and the message is retried', async () => {
  db.fail = at('put', 'audit');
  expect(failed(await run(msg(alarm())))).toHaveLength(1);
  expect(record()).toMatchObject({ state: 'sending' });
  void boom;
});

const slotKey = `vault-alarm-mail#${VID}#${NOW - (NOW % 86_400)}`;
const ULIDS = ['01JABCDEFGHJKMNPQRSTVWXYZ1', '01JABCDEFGHJKMNPQRSTVWXYZ2', '01JABCDEFGHJKMNPQRSTVWXYZ3', '01JABCDEFGHJKMNPQRSTVWXYZ4', '01JABCDEFGHJKMNPQRSTVWXYZ5'];

describe('only a clear refusal releases (SES answered with a 4xx)', () => {
  test.each([[200], [500], [503], [undefined]])('an error with status %s is an unknown outcome: the marker, the claim and the slot stay; the next claim counts it once', async (status) => {
    sesError = () => named('SerializationException', status);
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    const r = record()!;
    expect(r.lease_until).toBeGreaterThan(NOW + 100); // not released
    expect(typeof r.attempt_by).toBe('string'); // written before SES was called
    expect(r.unknown_count).toBeUndefined();
    expect(db.item('rl', slotKey)?.ids.has(AID)).toBe(true);
    expect(db.item('rl', slotKey)?.consumed.has(AID)).toBe(true); // an unknown outcome uses the slot
    // A second delivery waits out the lease.
    expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
    expect(accepted).toBe(0);
    expect(visibility()[1]).toBeGreaterThan(300);
    // After it, the earlier attempt is one unknown outcome, once.
    now += MAIL_JOBS_VISIBILITY_S + 1;
    sesError = () => named('SerializationException', status);
    await run(msg(alarm(), 3));
    expect(record()!.unknown_count).toBe(1);
  });

  test('the marker is on the record before SES is called, and an accepted send resolves it', async () => {
    let seen: unknown;
    ses.on(SendEmailCommand).callsFake(() => { seen = record()!.attempt_by; accepted++; return {}; });
    await run(msg(alarm()));
    expect(typeof seen).toBe('string');
    expect(record()).not.toHaveProperty('attempt_by');
    expect(record()).not.toHaveProperty('unknown_count');
  });

  test.each([['ENOTFOUND'], ['EAI_AGAIN'], ['ECONNREFUSED'], ['ERR_TLS_CERT_ALTNAME_INVALID']])('a connection that was never made (%s) is not sent: released, no marker, nothing counted', async (code) => {
    sesError = () => Object.assign(named('TimeoutError'), { code });
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(record()).toMatchObject({ state: 'sending', lease_until: 0 });
    expect(record()).not.toHaveProperty('attempt_by');
    expect(db.item('rl', slotKey)?.ids).toBeUndefined();
    sesError = () => null;
    expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
    expect(record()!.unknown_count).toBeUndefined();
  });

  test('a reset after the request was written, a timeout, are unknown', async () => {
    sesError = () => Object.assign(named('TimeoutError'), { code: 'ECONNRESET', syscall: 'read' });
    await run(msg(alarm()));
    expect(record()!.lease_until).toBeGreaterThan(NOW + 100);
    expect(typeof record()!.attempt_by).toBe('string');
  });

  test.each([[400], [429], [499]])('status %s: nothing was sent; the claim and the slot go back', async (status) => {
    sesError = () => named('ThrottlingException', status);
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(record()).toMatchObject({ state: 'sending', lease_until: 0 });
    expect(record()!.unknown_count).toBeUndefined();
    expect(db.item('rl', slotKey)?.ids).toBeUndefined();
    // A retry at once is not made to wait.
    sesError = () => null;
    expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
    expect(accepted).toBe(1);
  });

  test('a slot that cannot be given back fails the message, and the claim is still released', async () => {
    sesError = () => named('ThrottlingException', 400);
    db.fail = at('update', 'rl', 'DELETE ids');
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(record()).toMatchObject({ lease_until: 0 });
    expect(error).toHaveBeenCalledWith('mail job failed', expect.stringContaining('ProvisionedThroughputExceededException'));
    // The retry the same day finds its own slot.
    db.fail = () => false;
    sesError = () => null;
    expect(failed(await run(msg(alarm(), 2)))).toEqual([]);
    expect(accepted).toBe(1);
  });

  test('the SES client does not repeat a send by itself (maxAttempts 1)', async () => {
    await run(msg(alarm()));
    const client = ses.calls()[0].thisValue as SESv2Client;
    expect(await client.config.maxAttempts()).toBe(1);
  });
});

describe('unknown outcomes are capped: no more sends, no give-up, no delete', () => {
  const lapse = () => { now += MAIL_JOBS_VISIBILITY_S + 1; };

  test('after 2 unknown outcomes nothing is sent, written as done or audited, and the message keeps failing (to the DLQ); a redrive after the operator clears the count sends', async () => {
    sesError = () => { accepted++; return named('TimeoutError'); };
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    lapse();
    expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1);
    lapse();
    expect(accepted).toBe(2);
    sesError = () => null;
    for (let k = 3; k <= 6; k++) {
      expect(failed(await run(msg(alarm(), k)))).toHaveLength(1); // fails again and again: it reaches the DLQ
      expect(accepted).toBe(2);
    }
    expect(record()).toMatchObject({ state: 'sending', unknown_count: 2, lease_until: 0 });
    expect(record()).not.toHaveProperty('attempt_by');
    expect(audits()).toEqual([]);
    expect(metric('MailJobsUnknownOutcome')).toEqual([1, 1, 1, 1]);
    // The operator clears the count (RUNBOOK) and redrives: one more send.
    db.seed('rl', { ...(() => { const { unknown_count: _u, ...rest } = record()!; return rest; })() });
    expect(failed(await run(msg(alarm(), 7)))).toEqual([]);
    expect(accepted).toBe(3);
    expect(record()).toMatchObject({ state: 'done', mailed: true });
  });

  test('a name email too', async () => {
    sesError = () => named('TimeoutError');
    for (let k = 1; k <= 2; k++) {
      await run(msg(change(), k));
      lapse();
    }
    sesError = () => null;
    expect(failed(await run(msg(change(), 3)))).toHaveLength(1);
    expect(record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'sending', unknown_count: 2 });
    expect(audits()).toEqual([]);
    expect(accepted).toBe(0);
  });

  test('an attempt is counted once, however often its count is written: a lost write response does not count it twice', async () => {
    sesError = () => named('TimeoutError');
    await run(msg(alarm()));
    lapse();
    sesError = () => null;
    db.lostResponse = (c) => c.op === 'update' && c.table === 'rl' && JSON.stringify(c.input).includes('ADD unknown_count');
    expect(failed(await run(msg(alarm(), 2)))).toHaveLength(1); // the write happened, its answer was lost
    db.lostResponse = () => false;
    lapse();
    expect(failed(await run(msg(alarm(), 3)))).toEqual([]);
    expect(record()!.unknown_count).toBe(1); // sent once more, counted once
    expect(accepted).toBe(1);
  });

  test('an attempt that died before it could write anything after its send is still counted (its marker was written first)', async () => {
    sesError = () => named('TimeoutError');
    db.fail = (c) => c.op === 'update' && c.table === 'rl' && JSON.stringify(c.input).includes('consumed'); // nothing after the send can be written
    await run(msg(alarm()));
    db.fail = () => false;
    lapse();
    await run(msg(alarm(), 2));
    expect(record()!.unknown_count).toBe(1);
  });

  test('a same-day retry of an email that holds a slot is let in, though the day is full (contains)', async () => {
    for (const id of ULIDS.slice(0, 3)) await run(msg(alarm({ alarm_id: id })));
    sesError = () => named('TimeoutError');
    await run(msg(alarm({ alarm_id: ULIDS[3] })));
    expect(db.item('rl', slotKey)!.ids.size).toBe(MAX_MAILS_PER_DAY);
    sesError = () => null;
    now += MAIL_JOBS_VISIBILITY_S + 1;
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[3] }), 2)))).toEqual([]);
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[3]}`)).toMatchObject({ state: 'done', mailed: true });
    // A different email still finds the day full.
    await run(msg(alarm({ alarm_id: ULIDS[4] })));
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ reason: 'rate_limited' });
  });
});

describe('the slot is reserved last', () => {
  test('four failed member reads do not make a fifth distinct warning rate limited', async () => {
    db.fail = at('get', 'members');
    for (const id of ULIDS.slice(0, 4)) expect(failed(await run(msg(alarm({ alarm_id: id }))))).toHaveLength(1);
    expect(db.item('rl', slotKey)).toBeUndefined(); // no slot was ever taken
    db.fail = () => false;
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toEqual([]);
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ mailed: true });
    expect(accepted).toBe(1);
  });

  test('no member row, or none with an address: no slot is taken, so none is released', async () => {
    db.tables.get('members')!.delete('g1');
    await run(msg(alarm()));
    db.seed('members', { user_guid: 'g1', first_name: 'Grace', last_name: 'Hopper' });
    await run(msg(alarm({ alarm_id: ULIDS[0] })));
    expect(record()).toMatchObject({ reason: 'no_member' });
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[0]}`)).toMatchObject({ reason: 'no_member' });
    expect(db.calls.filter((c) => c.table === 'rl' && JSON.stringify(c.input).includes('vault-alarm-mail#'))).toEqual([]);
  });

  test('the member is read for the fields the worker needs, no more', async () => {
    await run(msg(alarm()));
    const get = db.calls.find((c) => c.op === 'get' && c.table === 'members')!;
    expect(get.input.ProjectionExpression).toBe('email, first_name, last_name, name_change_applied');
  });
});

describe('the email is one alarm of a vault, or one change of a member in a vault', () => {
  const VID2 = 'b'.repeat(32);

  test('a done record of an old vault\'s change 1 does not swallow the new vault\'s change 1', async () => {
    await run(msg(change()));
    expect(accepted).toBe(1);
    db.seed('members', { ...db.item('members', 'g1'), name_change_applied: { vault_id: VID2, seq: 1, first_name: 'Joan', last_name: 'Clarke' } });
    expect(failed(await run(msg(change({ vault_id: VID2 }))))).toEqual([]);
    expect(accepted).toBe(2);
    expect(texts()[1]).toContain('from Joan Clarke to Grace Hopper');
    expect(record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'done' });
    expect(record(`mail-sent#name_change#g1#${VID2}#1`)).toMatchObject({ state: 'done', mailed: true });
  });

  test('the names are used only when the applied change matches the vault and the seq together', async () => {
    db.seed('members', { ...db.item('members', 'g1'), name_change_applied: { vault_id: VID2, seq: 1, first_name: 'Joan', last_name: 'Clarke' } });
    await run(msg(change())); // this vault, seq 1: the record names another vault's change 1
    expect(texts()[0]).not.toMatch(/Joan|Clarke|Ada|Lovelace/);
    db.seed('members', { ...db.item('members', 'g1'), name_change_applied: { vault_id: VID, seq: 2, first_name: 'Joan', last_name: 'Clarke' } });
    await run(msg(change({ vault_id: VID, seq: 1 })));
    expect(texts()[0]).not.toMatch(/Joan|Clarke/);
  });

  test('a record past its expiry is no record (the TTL deletes late): the email is claimed afresh and the old fields are gone', async () => {
    db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: false, reason: 'rate_limited', audited: true, unknown_count: 2, done_at: 'x', expires_at: NOW - 1 });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(1);
    const r = record()!;
    expect(r).toMatchObject({ state: 'done', mailed: true });
    expect(r).not.toHaveProperty('reason');
    expect(r).not.toHaveProperty('audited');
    expect(r).not.toHaveProperty('unknown_count');
    expect(r.expires_at).toBe(NOW + 30 * 86_400);
  });

  test('a record not yet expired still ends the message', async () => {
    db.seed('rl', { key: `mail-sent#vault_alarm#${VID}#${AID}`, state: 'done', mailed: true, expires_at: NOW + 1 });
    expect(failed(await run(msg(alarm())))).toEqual([]);
    expect(accepted).toBe(0);
  });
});

describe('one audit entry per email', () => {
  test('the same alarm queued twice, a day apart: one entry', async () => {
    await run(msg(alarm({ enqueued_at: agedMs(86_400) })));
    db.tables.get('rl')!.delete(`mail-sent#vault_alarm#${VID}#${AID}`); // even a lost record writes no second entry
    await run(msg(alarm({ enqueued_at: agedMs(60) })));
    expect(audits('vault.alarm_email')).toHaveLength(1);
  });

  test('a not-mailed entry is never rewritten: a send after it adds the entry under its own key, at the send time', async () => {
    for (const id of ULIDS.slice(0, 4)) await run(msg(alarm({ alarm_id: id })));
    // The fifth: the day has 4 consumed slots, so it is audited as not mailed; its record cannot be written, so the message is retried.
    db.fail = at('update', 'rl', ':done');
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toHaveLength(1);
    db.fail = () => false;
    const entries = () => audits('vault.alarm_email').filter((a) => a.detail.alarm_id === ULIDS[4]);
    const first = structuredClone(entries()[0]);
    expect(first.detail).toMatchObject({ mailed: false, reason: 'rate_limited' });
    // The next UTC day its slot is free; the retry sends it.
    now += 86_400;
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }), 2)))).toEqual([]);
    expect(accepted).toBe(5);
    const all = entries();
    expect(all).toHaveLength(2); // at most two per email; the later corrects
    expect(all.find((a) => a.ts_id === first.ts_id)).toEqual(first); // the first stays as it was
    const second = all.find((a) => a.ts_id !== first.ts_id)!;
    expect(second.detail).toMatchObject({ mailed: true });
    expect(second.ts_id).toBe(`${new Date(now * 1000).toISOString()}#mail#vault_alarm#${VID}#${ULIDS[4]}#mailed`);
    expect(second.ts).toBe(new Date(now * 1000).toISOString());
  });

  test('a name email first audited as not mailed is followed by its own mailed entry', async () => {
    db.seed('members', { ...db.item('members', 'g1'), email: undefined });
    db.fail = at('update', 'rl', ':done');
    expect(failed(await run(msg(change())))).toHaveLength(1);
    db.fail = () => false;
    db.seed('members', { ...db.item('members', 'g1'), email: 'm@x.org' });
    now += MAIL_JOBS_VISIBILITY_S;
    expect(failed(await run(msg(change(), 2)))).toEqual([]);
    expect(audits().map((a) => [a.action, a.detail.mailed]).sort()).toEqual([['member.name_change_mailed', true], ['member.name_change_not_mailed', false]]);
  });

  test('a sent name email is audited once, as mailed', async () => {
    await run(msg(change()));
    await run(msg(change()));
    expect(audits().map((a) => a.action)).toEqual(['member.name_change_mailed']);
  });

  test('the audit write ends with the call\'s deadline (the abort signal goes to DynamoDB)', async () => {
    await run(msg(alarm()));
    const put = ddb.calls().find((c) => c.args[0] instanceof PutCommand && (c.args[0] as PutCommand).input.TableName === 'audit')!;
    expect((put.args as unknown[])[1]).toEqual({ abortSignal: expect.any(AbortSignal) });
  });
});

describe('the record and the claim are this attempt\'s', () => {
  test('a claim lost before the record: the message is retried, not deleted; the record is not overwritten', async () => {
    ses.on(SendEmailCommand).callsFake(() => {
      accepted++;
      db.seed('rl', { ...record()!, by: 'other', lease_until: NOW + 999 }); // another attempt took the email over
      return {};
    });
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(record()).toMatchObject({ state: 'sending', by: 'other' });
    expect(error).toHaveBeenCalledWith('mail job record lost its claim', expect.any(String));
  });

  test('a record that another attempt already finished is not written over', async () => {
    ses.on(SendEmailCommand).callsFake(() => {
      accepted++;
      db.seed('rl', { ...record()!, state: 'done', mailed: true, reason: 'theirs' });
      return {};
    });
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(record()).toMatchObject({ state: 'done', reason: 'theirs' });
  });

  test('a refusal releases only this attempt\'s claim', async () => {
    ses.on(SendEmailCommand).callsFake(() => {
      db.seed('rl', { ...record()!, by: 'other', lease_until: NOW + 999 });
      throw named('ThrottlingException', 400);
    });
    await run(msg(alarm()));
    expect(record()).toMatchObject({ by: 'other', lease_until: NOW + 999 });
  });
});

describe('SES accepted: the record says so before the audit', () => {
  test('an audit outage after the accept: exactly one SES call across many deliveries; the later one finishes the audit and the record', async () => {
    db.fail = at('put', 'audit');
    for (let k = 1; k <= 6; k++) {
      expect(failed(await run(msg(alarm(), k)))).toHaveLength(1);
      now += MAIL_JOBS_VISIBILITY_S + 1;
    }
    expect(accepted).toBe(1);
    expect(record()).toMatchObject({ state: 'sending', mailed: true, accepted_at: expect.any(String) });
    expect(record()).not.toHaveProperty('attempt_by'); // resolved by the accept
    db.fail = () => false;
    expect(failed(await run(msg(alarm(), 7)))).toEqual([]);
    expect(accepted).toBe(1);
    expect(record()).toMatchObject({ state: 'done', mailed: true });
    expect(audits('vault.alarm_email')).toHaveLength(1);
    expect(audits('vault.alarm_email')[0].ts).toBe(record()!.accepted_at); // the send time
  });

  test('a record that cannot say accepted is an unknown outcome at the next claim, not lost', async () => {
    db.fail = at('update', 'rl', 'accepted_at');
    expect(failed(await run(msg(alarm())))).toHaveLength(1);
    expect(accepted).toBe(1);
    db.fail = () => false;
    now += MAIL_JOBS_VISIBILITY_S + 1;
    await run(msg(alarm(), 2));
    expect(record()!.unknown_count).toBe(1);
  });
});

describe('daily slots: provisional until the send is known', () => {
  test('five concurrent warnings: four reserve and are refused by SES, the fifth is not made rate limited and is sent', async () => {
    let calls = 0;
    ses.on(SendEmailCommand).callsFake(async () => {
      await new Promise((r) => setImmediate(r)); // let every warning reserve first
      if (++calls <= 4) throw named('ThrottlingException', 400);
      accepted++;
      return {};
    });
    const out = await Promise.all(ULIDS.map((id) => run(msg(alarm({ alarm_id: id })))));
    expect(out.map((o) => failed(o).length)).toEqual([1, 1, 1, 1, 1]);
    for (const id of ULIDS) expect(record(`mail-sent#vault_alarm#${VID}#${id}`)).not.toMatchObject({ reason: 'rate_limited' });
    expect(audits()).toEqual([]);
    expect(db.item('rl', slotKey)?.ids).toBeUndefined(); // every refused send gave its slot back
    // The fifth, tried again, is sent.
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }), 2)))).toEqual([]);
    expect(accepted).toBe(1);
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'done', mailed: true });
  });

  test('a day with 4 consumed slots is final: the fifth is rate limited', async () => {
    for (const id of ULIDS.slice(0, 4)) await run(msg(alarm({ alarm_id: id })));
    expect(db.item('rl', slotKey)!.consumed.size).toBe(4);
    await run(msg(alarm({ alarm_id: ULIDS[4] })));
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'done', reason: 'rate_limited' });
  });

  test('a day full of provisional reservations only makes the fifth retry', async () => {
    db.seed('rl', { key: slotKey, ids: new Set(ULIDS.slice(0, 4)), expires_at: NOW + 99_999 });
    expect(failed(await run(msg(alarm({ alarm_id: ULIDS[4] }))))).toHaveLength(1);
    expect(record(`mail-sent#vault_alarm#${VID}#${ULIDS[4]}`)).toMatchObject({ state: 'sending', lease_until: 0 });
    expect(accepted).toBe(0);
  });
});

describe('the staging give-up is for an answer', () => {
  test('MessageRejected without a 4xx status (an unreadable answer, a 5xx) is not given up', async () => {
    process.env.MAIL_REFUSED_GIVE_UP = '1';
    for (const status of [undefined, 500, 200]) {
      sesError = () => named('MessageRejected', status);
      expect(failed(await run(msg(change())))).toHaveLength(1);
      expect(record(`mail-sent#name_change#g1#${VID}#1`)).toMatchObject({ state: 'sending' });
      now += MAIL_JOBS_VISIBILITY_S + 1;
    }
    expect(audits()).toEqual([]);
  });
});
