/**
 * The two stream jobs fed by a mark on the vault row, as hand-offs to the
 * mail-jobs queue (docs/MAIL-JOBS-QUEUE.md), end to end: the host's writes,
 * the stream's tries, the 15-minute sweep, the queue and the worker. Each
 * test counts the emails SES accepted over the whole of it.
 */
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { ChangeMessageVisibilityCommand, SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { VAULT_API_ACCESS } from '../../lib/vault/access';
import { Call, FakeDdb, boom, drive, record, segmentOf } from './ddb-fake';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_VAULTS: 'vaults', TABLE_RATELIMITS: 'rl', TABLE_VAULT_REQUESTS: 'requests',
  TABLE_SUBSCRIPTIONS: 'subs', TABLE_TERMS: 'terms',
  SENDER_EMAIL: 'no-reply@vettid.org', ACCOUNT_HOST: 'account.vettid.org', ACCOUNT_PUSH_FN: 'push',
  MAIL_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/vettid-org-mail-jobs', MAIL_CALL_DEADLINE_MS: '1000',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const alarms = require('../../lambda/jobs/vault-alarms');
const names = require('../../lambda/jobs/vault-names');
const worker = require('../../lambda/jobs/mail-jobs');
const pending = require('../../lambda/shared/pending-jobs');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ses = mockClient(SESv2Client);
const lambda = mockClient(LambdaClient);
const sqs = mockClient(SQSClient);

const VID = 'a'.repeat(32);
const AID = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const AID2 = '01JABCDEFGHJKMNPQRSTVWXYZ1';
const NOW = Date.parse('2026-12-10T12:00:00.000Z') / 1000;

let db: FakeDdb;
let now: number;
let log: jest.SpyInstance;
let error: jest.SpyInstance;
/** The bodies in the queue. */
let queue: string[];
/** SQS: the error each SendMessage gets, or null. */
let sqsError: () => Error | null;
/** The emails SES accepted. */
let accepted: number;
const named = (name: string) => Object.assign(new Error('x'), { name });
const logged = (metric: string) => log.mock.calls.map(([l]) => { try { return JSON.parse(String(l)); } catch { return {}; } }).filter((l) => metric in l).map((l) => l[metric]);
const texts = () => ses.commandCalls(SendEmailCommand).map((c) => c.args[0].input.Content!.Simple!.Body!.Text!.Data!);

let n = 0;
/** The worker takes every message in the queue once; those it reports failed stay. */
async function deliver(): Promise<void> {
  const left: string[] = [];
  for (const body of queue.splice(0)) {
    n++;
    const out = await worker.handler({ Records: [{ messageId: `m${n}`, receiptHandle: `r${n}`, body, attributes: { ApproximateReceiveCount: '1', SentTimestamp: String(now * 1000) } }] });
    if (out.batchItemFailures.length) left.push(body);
  }
  queue.push(...left);
}

beforeEach(() => {
  ddb.reset(); ses.reset(); lambda.reset(); sqs.reset();
  now = NOW;
  jest.spyOn(Date, 'now').mockImplementation(() => now * 1000);
  jest.spyOn(Math, 'random').mockReturnValue(0); // the sweep reads its sources in order: the members' notices first
  log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  db = new FakeDdb({ vaults: 'vault_id', members: 'user_guid', audit: 'ts_id', rl: 'key', requests: 'request_id' }, 'vaults');
  db.indexSort['members/notice-index'] = 'name_notice_at';
  db.install(ddb);
  queue = [];
  sqsError = () => null;
  sqs.on(SendMessageCommand).callsFake((i) => { const e = sqsError(); if (e) throw e; queue.push(i.MessageBody); return {}; });
  sqs.on(ChangeMessageVisibilityCommand).resolves({});
  accepted = 0;
  ses.on(SendEmailCommand).callsFake(() => { accepted++; return {}; });
  lambda.on(InvokeCommand).resolves({});
  db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Ada', last_name: 'Lovelace', state: 'member', account_status: 'active' });
  db.seed('vaults', { vault_id: 'user#g1', current_vault_id: VID });
});
afterEach(() => {
  expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toMatch(/m@x\.org|Lovelace|Hopper|Clarke/);
  jest.restoreAllMocks();
});

const clone = (extra: Record<string, unknown> = {}) => ({ vault_id: VID, user_guid: 'g1', state: 'unlocked', alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW }, alarm_pending: true, ...extra });
const deletion = (extra: Record<string, unknown> = {}) => clone({ state: 'deleted', alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW }, app_key: { key: 'k', kid: 'i' }, ...extra });
const change = (extra: Record<string, unknown> = {}) => ({ vault_id: VID, user_guid: 'g1', state: 'unlocked', name_change: { seq: 1, first_name: 'Grace', last_name: 'Hopper', at: NOW }, name_change_pending: true, ...extra });
const second = () => change({ name_change: { seq: 2, first_name: 'Joan', last_name: 'Clarke', at: now } });

const vault = () => db.item('vaults', VID);
const alarmFilter = (i: any) => i.alarm_pending === true || (i.state === 'deleted' && !('att_sweep_pending' in i) && i.alarm?.kind === 'vault_deleted' && 'handled_at' in i.alarm);
const nameFilter = (i: any) => i.name_change_pending === true;

const JOB = {
  alarm: { mark: 'alarm_pending', job: alarms, filter: alarmFilter, metric: 'VaultAlarmsWaiting', done: 'vault-alarms-waiting', ended: () => typeof vault()!.alarm.handled_at === 'number' && vault()!.alarm_pending === undefined },
  deletion: { mark: 'alarm_pending', job: alarms, filter: alarmFilter, metric: 'VaultAlarmsWaiting', done: 'vault-alarms-waiting', ended: () => vault() === undefined },
  name: { mark: 'name_change_pending', job: names, filter: nameFilter, metric: 'VaultNameChangesWaiting', done: 'vault-names-waiting', ended: () => vault()!.name_change_result?.status === 'applied' },
} as const;
const ROW = { alarm: clone, deletion, name: change };
const at = (op: Call['op'], table: string, what = '') => (c: Call) => c.op === op && c.table === table && JSON.stringify(c.input).includes(what);
const ok = (k: keyof typeof JOB) => drive(db, JOB[k].filter, (r) => JOB[k].job.processRecord(r));
const check = (k: keyof typeof JOB) => JOB[k].job.handler({ task: 'waiting' });
const audits = (action?: string) => [...db.tables.get('audit')!.values()].filter((a) => !action || a.action === action);
const SQS = 'sqs' as const;

/** Every step that can fail, for longer than the stream's tries: then the sweep finishes it, and one email goes. */
const STEPS: [string, keyof typeof JOB, ((c: Call) => boolean) | typeof SQS][] = [
  ['the queueing', 'alarm', SQS],
  ['the row read', 'alarm', at('get', 'vaults')],
  ['the last write', 'alarm', at('update', 'vaults')],
  ['the queueing', 'deletion', SQS],
  ['the row read', 'deletion', at('get', 'vaults')],
  ['the pointer delete', 'deletion', at('delete', 'vaults', 'user#g1')],
  ['the row delete', 'deletion', at('delete', 'vaults', `"vault_id":"${VID}"`)],
  ['the record kept of the vault', 'deletion', at('put', 'requests')],
  ['the lock', 'name', at('put', 'rl', 'vault-name-lock#')],
  ['the row read', 'name', at('get', 'vaults', VID)],
  ['the pointer read', 'name', at('get', 'vaults', 'user#g1')],
  ['the member read', 'name', at('get', 'members')],
  ['the member write', 'name', at('update', 'members', 'SET first_name')],
  ['the audit entry', 'name', at('put', 'audit')],
  ['the queueing', 'name', SQS],
  ['the last write', 'name', at('update', 'vaults')],
];

describe('a failure that lasts, then clears', () => {
  test.each(STEPS)('%s (%s): 4 runs, the row as it was and still pending; the sweep finishes it; one email', async (_n, k, fails) => {
    db.write('vaults', ROW[k]());
    if (fails === SQS) sqsError = () => named('ServiceUnavailable');
    else db.fail = fails;
    expect(await ok(k)).toEqual({ runs: 4, gaveUp: 1 });
    expect(vault()).toEqual(ROW[k]()); // not one write to it: each would be another run
    // The sweep while it lasts: the row waits, counted once it is old; so does the member's notice, if the change was applied and its email is not queued.
    const rows = db.item('members', 'g1')?.name_change_applied?.notice_pending === true ? 2 : 1;
    now = NOW + 31 * 60;
    expect(await check(k)).toEqual({ found: rows, settled: 0, waiting: rows });
    expect(db.stream).toHaveLength(0);
    db.fail = () => false;
    sqsError = () => null;
    now += 15 * 60;
    expect(await check(k)).toEqual({ found: rows, settled: rows, waiting: 0 });
    expect(JOB[k].ended()).toBe(true);
    expect(vault()?.[JOB[k].mark]).toBeUndefined();
    expect(db.item('members', 'g1')).not.toHaveProperty('name_notice_pending');
    expect(logged(JOB[k].metric)).toEqual([rows, 0]);
    // Every message queued (one per try that got that far) is one email.
    await deliver();
    expect(queue).toEqual([]);
    expect(accepted).toBe(1);
    // What the last write started is nothing.
    expect(await ok(k)).toEqual({ runs: 0, gaveUp: 0 });
    expect(queue).toEqual([]);
    expect([...db.tables.get('rl')!.keys()].filter((x) => x.includes('-lock#'))).toEqual([]);
  });

  test.each(['alarm', 'deletion', 'name'] as const)('the queueing (%s): counted and logged with ids only, the mark kept', async (k) => {
    db.write('vaults', ROW[k]());
    sqsError = () => named('ServiceUnavailable');
    await ok(k);
    expect(logged('MailEnqueueFailures')).toEqual([1, 1, 1, 1]);
    const type = k === 'name' ? 'name_change' : 'vault_alarm';
    expect(error).toHaveBeenCalledWith('mail not queued', JSON.stringify({ type, vault_id: VID, error: 'ServiceUnavailable' }));
    expect(vault()![JOB[k].mark]).toBe(true);
  });

  test('the push of the new snapshot fails: the request is settled all the same', async () => {
    db.write('vaults', change());
    lambda.on(InvokeCommand).rejects(boom());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(JOB.name.ended()).toBe(true);
  });
});

describe('no loss when a row is replaced', () => {
  test('an alarm replaced right after its hand-off: both emails go', async () => {
    db.write('vaults', clone());
    let once = true;
    sqs.on(SendMessageCommand).callsFake((i) => {
      queue.push(i.MessageBody);
      if (once) db.write('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW } }));
      once = false;
      return {};
    });
    expect(await ok('alarm')).toEqual({ runs: 2, gaveUp: 0 });
    expect(vault()).toMatchObject({ alarm: { alarm_id: AID2, handled_at: NOW } });
    expect(vault()!.alarm_pending).toBeUndefined();
    await deliver();
    expect(accepted).toBe(2);
    expect(audits('vault.alarm_email').map((a) => a.detail.alarm_id).sort()).toEqual([AID, AID2]);
  });

  test('an alarm whose stream record is read only after a newer alarm replaced it (a stream behind): still emailed', async () => {
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW + 3600 } }));
    now = NOW + 7200;
    expect(await alarms.processRecord(record(clone()))).toBe('queued');
    expect(vault()!.alarm_pending).toBe(true); // the newer alarm keeps its own mark
    await deliver();
    expect(accepted).toBe(1);
    expect(audits('vault.alarm_email')[0].detail).toMatchObject({ alarm_id: AID });
  });

  test('an alarm whose row is gone before its record is read: still emailed', async () => {
    expect(await alarms.processRecord(record(clone()))).toBe('queued');
    await deliver();
    expect(accepted).toBe(1);
  });

  test('a name change applied, then a crash before the queueing, then a newer change: the older is queued first, and both emails go', async () => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    expect(await ok('name')).toEqual({ runs: 4, gaveUp: 1 });
    expect(db.item('members', 'g1')).toMatchObject({ first_name: 'Grace', name_change_applied: { seq: 1, notice_pending: true } });
    sqsError = () => null;
    now = NOW + 31 * 86_400; // the next change may be applied
    db.write('vaults', second());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(queue.map((b) => JSON.parse(b).seq)).toEqual([1, 2]);
    expect(vault()!.name_change_result).toEqual({ seq: 2, status: 'applied' });
    await deliver();
    expect(accepted).toBe(2);
    // The first change's names are gone by its email: it says when instead.
    expect(texts()[0]).toContain(`changed in your VettID app on ${new Date(NOW * 1000).toISOString().slice(0, 10)}`);
    expect(texts()[1]).toContain('from Grace Hopper to Joan Clarke');
    expect(audits('member.name_change').map((a) => a.detail.seq)).toEqual([1, 2]);
  });

  test.each([
    ['gone', () => db.tables.get('vaults')!.delete(VID)],
    ['replaced by another member\'s row', () => db.seed('vaults', change({ user_guid: 'g2', name_change: { seq: 7, first_name: 'X', last_name: 'Y', at: NOW } }))],
  ])('a name change applied but not queued, its row then %s: a late record of it queues the email from its image', async (_n, happens) => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    sqsError = () => null;
    happens();
    expect(await names.processRecord(record(change()))).toBe('claimed_elsewhere');
    expect(queue.map((b) => JSON.parse(b))).toEqual([expect.objectContaining({ type: 'name_change', user_guid: 'g1', seq: 1 })]);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
    await deliver();
    expect(accepted).toBe(1);
  });

  test.each([
    ['the account is suspended', () => db.seed('members', { ...db.item('members', 'g1'), account_status: 'suspended' })],
    ['the vault is no longer the current one', () => db.seed('vaults', { vault_id: 'user#g1', current_vault_id: 'b'.repeat(32) })],
    ['the vault is deleted', () => db.seed('vaults', change({ state: 'deleted' }))],
  ])('%s before the retry: still applied, audited and queued', async (_n, happens) => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    happens();
    sqsError = () => null;
    now = NOW + 11 * 60;
    expect(await check('name')).toEqual({ found: 2, settled: 2, waiting: 0 }); // the row, and the member's notice
    expect(vault()!.name_change_result).toEqual({ seq: 1, status: 'applied' });
    expect(audits().map((a) => a.action)).toEqual(['member.name_change']);
    expect(queue).toHaveLength(1);
  });

  test('a stream record old enough to be left to the check still queues the member\'s pending notice, before it is left', async () => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    sqsError = () => null;
    now = NOW + 11 * 60;
    expect(await names.processRecord(record(change({ lease: now })))).toBe('left_to_check');
    expect(queue.map((b) => JSON.parse(b).seq).slice(-1)).toEqual([1]);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
    expect(db.item('members', 'g1')).not.toHaveProperty('name_notice_pending');
    expect(vault()!.name_change_pending).toBe(true); // the request itself is the check's
  });

  test('the sweep finds a pending notice by the member, with no vault row left at all; the waiting metric and the oldest age carry it', async () => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    db.tables.get('vaults')!.delete(VID); // the row is gone: nothing else leads to the member
    db.tables.get('vaults')!.delete('user#g1');
    // A member held by another run: not settled, counted once it has waited half an hour, its age reported.
    now = NOW + 40 * 60;
    db.seed('rl', { key: 'vault-name-lock#g1', owner: 'other', expires_at: now + 100 });
    expect(await check('name')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(logged('VaultNameChangesWaiting')).toEqual([1]);
    expect(logged('VaultNameNoticeOldestAge')).toEqual([40 * 60]);
    // Free: queued, and the member leaves the index.
    sqsError = () => null;
    db.tables.get('rl')!.delete('vault-name-lock#g1');
    expect(await check('name')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(logged('VaultNameNoticeOldestAge')).toEqual([40 * 60, 40 * 60]); // as read: every notice in the index
    expect(await check('name')).toEqual({ found: 0, settled: 0, waiting: 0 });
    expect(logged('VaultNameNoticeOldestAge')).toEqual([40 * 60, 40 * 60, 0]);
    expect(db.item('members', 'g1')).not.toHaveProperty('name_notice_at');
    await deliver();
    expect(accepted).toBe(1);
  });

  test('the oldest age skips a malformed time and covers a notice younger than the check\'s 10 minutes', async () => {
    db.seed('members', { user_guid: 'g8', name_notice_pending: 'y', name_notice_at: 'oops' });
    db.seed('members', { user_guid: 'g9', name_notice_pending: 'y', name_notice_at: NOW - 100 });
    await check('name');
    expect(logged('VaultNameNoticeOldestAge')).toEqual([100]);
  });

  test('a notice younger than 10 minutes is left to the stream; the audit entry is one per change however often a run repeats it', async () => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    sqsError = () => null;
    now = NOW + 5 * 60;
    expect(await check('name')).toEqual({ found: 0, settled: 0, waiting: 0 });
    const entry = audits('member.name_change');
    expect(entry.map((a) => a.ts_id)).toEqual([`${new Date(NOW * 1000).toISOString()}#name_change#g1#${VID}#1`]);
  });

  test('a later request from another vault of the member queues it too', async () => {
    db.write('vaults', change());
    sqsError = () => named('ServiceUnavailable');
    await ok('name');
    db.tables.get('vaults')!.delete(VID);
    sqsError = () => null;
    const V2 = 'b'.repeat(32);
    db.seed('vaults', { vault_id: 'user#g1', current_vault_id: V2 });
    db.seed('vaults', change({ vault_id: V2 }));
    expect(await names.processRecord(record(change({ vault_id: V2 })))).toBe('refused');
    await deliver();
    expect(accepted).toBe(1);
  });

  test('a change applied before there was a marker owes nothing', async () => {
    db.seed('members', { ...db.item('members', 'g1'), name_changed_at: new Date((NOW - 86_400) * 1000).toISOString(), name_change_applied: { vault_id: VID, seq: 1, first_name: 'Old', last_name: 'Name' } });
    db.write('vaults', second());
    await ok('name');
    expect(queue).toEqual([]);
    expect(audits('member.name_change')).toHaveLength(0);
  });

  test('a marker kept by an older release as given up (notice_pending "given_up") is queued by the member\'s next run', async () => {
    db.seed('members', { ...db.item('members', 'g1'), first_name: 'Grace', last_name: 'Hopper', name_changed_at: new Date((NOW - 86_400) * 1000).toISOString(),
      name_change_applied: { vault_id: VID, seq: 1, first_name: 'Ada', last_name: 'Lovelace', audited_at: 'x', notice_pending: 'given_up', given_up: { reason: 'rejected' } } });
    db.write('vaults', second());
    await ok('name');
    expect(queue.map((b) => JSON.parse(b).seq)).toEqual([1]);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('given_up');
    expect(audits('member.name_change')).toHaveLength(0); // audited already
  });
});

describe('duplicates: many messages, one email', () => {
  test('every stream record of a pending alarm (the host renews its lease about every minute) queues it; one email', async () => {
    db.write('vaults', clone());
    db.fail = at('update', 'vaults'); // the mark cannot be cleared for a while
    for (now = NOW; now < NOW + 600; now += 60) db.write('vaults', clone({ lease: now }));
    await ok('alarm');
    expect(queue.length).toBeGreaterThan(10);
    db.fail = () => false;
    await ok('alarm');
    await deliver();
    expect(accepted).toBe(1);
  });

  test('a name marker whose removal fails fails the run: every try queues again, the sweep finishes it; one email, one audit entry', async () => {
    db.write('vaults', change());
    db.fail = at('update', 'members', 'REMOVE name_change_applied.notice_pending');
    expect(await ok('name')).toEqual({ runs: 4, gaveUp: 1 });
    expect(db.item('members', 'g1')!.name_change_applied.notice_pending).toBe(true);
    expect(db.item('members', 'g1')).toMatchObject({ name_notice_pending: 'y', name_notice_at: NOW });
    expect(queue.map((b) => JSON.parse(b).seq)).toEqual([1, 1, 1, 1]);
    db.fail = () => false;
    now = NOW + 11 * 60;
    expect(await check('name')).toMatchObject({ settled: 2 });
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
    expect(vault()!.name_change_result).toEqual({ seq: 1, status: 'applied' });
    await deliver();
    expect(queue).toEqual([]);
    expect(accepted).toBe(1);
    expect(audits('member.name_change')).toHaveLength(1);
  });
});

describe('the lock of a member\'s name changes', () => {
  const key = 'vault-name-lock#g1';

  test('a second run while the first is queueing does nothing and leaves the row', async () => {
    db.seed('vaults', change());
    let inner: unknown;
    let go!: () => void;
    sqs.on(SendMessageCommand).callsFake(async (i) => { await new Promise<void>((r) => { go = r; }); queue.push(i.MessageBody); return {}; });
    const first = names.processRecord(record(change()));
    for (let k = 0; !go && k < 1000; k++) await new Promise((r) => setImmediate(r));
    // The member has a notice to queue, is busy, and is in the notice index: the sweep will find it, so nothing to retry.
    inner = await names.processRecord(record(change())).catch((e: Error) => e.name);
    expect(inner).toBe('busy');
    expect(vault()).toEqual(change());
    go();
    await first;
    expect(queue).toHaveLength(1);
    expect(JOB.name.ended()).toBe(true);
  });

  test('a busy member whose notice the sweep cannot find (it is not in the index) is a retry: the stream run fails', async () => {
    db.seed('members', { ...db.item('members', 'g1'), name_change_applied: { vault_id: VID, seq: 1, first_name: 'Old', last_name: 'Name', notice_pending: true } }); // a marker from before the index
    db.seed('vaults', change());
    db.seed('rl', { key, owner: 'other', expires_at: NOW + 100 });
    await expect(names.processRecord(record(change()))).rejects.toMatchObject({ name: 'MemberBusy' });
    // In the index: quiet.
    db.seed('members', { ...db.item('members', 'g1'), name_notice_pending: 'y', name_notice_at: NOW });
    expect(await names.processRecord(record(change()))).toBe('busy');
  });

  test('a run that was killed holds the lock only until it expires (the TTL delete may be days late)', async () => {
    db.seed('vaults', change());
    db.seed('rl', { key, owner: 'dead', expires_at: NOW + pending.LOCK_SECONDS });
    expect(await names.processRecord(record(change()))).toBe('busy');
    expect(db.item('rl', key)!.owner).toBe('dead'); // not released by the run that found it held
    now = NOW + pending.LOCK_SECONDS;
    expect(await names.processRecord(record(change()))).toBe('applied');
  });

  test('a run that outlived its lock does not release the next one\'s', async () => {
    db.seed('vaults', change());
    sqs.on(SendMessageCommand).callsFake(() => { db.seed('rl', { key, owner: 'next', expires_at: NOW + 999 }); return {}; });
    await names.processRecord(record(change()));
    expect(db.item('rl', key)!.owner).toBe('next');
  });

  test('a failed release is logged, not thrown', async () => {
    db.seed('vaults', change());
    db.fail = at('delete', 'rl');
    expect(await names.processRecord(record(change()))).toBe('applied');
    expect(error).toHaveBeenCalledWith('job lock not released', expect.any(String));
  });

  test('it is put with an expiry of 150 s, longer than the function runs', async () => {
    db.seed('vaults', change());
    await names.processRecord(record(change()));
    const put = db.calls.find((c) => c.op === 'put' && c.table === 'rl' && c.input.Item.key === key)!;
    expect(put.input.Item.expires_at).toBe(NOW + 150);
    expect(150).toBeGreaterThan(pending.PENDING_JOB_TIMEOUT_S);
  });

  test('our own lock does not refuse us: the SDK repeats a Put whose answer was lost', async () => {
    db.seed('vaults', change());
    db.before = (c) => { if (c.op === 'put' && c.table === 'rl' && c.input.Item.key === key) db.seed('rl', c.input.Item); };
    expect(await names.processRecord(record(change()))).toBe('applied');
  });

  test('two vaults of one member: one at a time, as both queue what the member\'s last change owes', async () => {
    const other = change({ vault_id: 'b'.repeat(32) });
    db.seed('vaults', change());
    db.seed('vaults', other);
    let second: unknown;
    let sent = 0;
    sqs.on(SendMessageCommand).callsFake(async (i) => { queue.push(i.MessageBody); if (++sent === 1) second = await names.processRecord(record(other)).catch((e: Error) => e.name); return {}; });
    expect(await names.processRecord(record(change()))).toBe('applied');
    expect(second).toBe('busy');
    expect(queue).toHaveLength(1);
  });

  test('a row the sweep finds locked is not settled, and waits', async () => {
    db.seed('vaults', change());
    now = NOW + 31 * 60;
    db.seed('rl', { key, owner: 'other', expires_at: now + 100 });
    expect(await check('name')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(logged('VaultNameChangesWaiting')).toEqual([1]);
  });
});

describe('a newer request', () => {
  test('a newer name request that arrives while the email is queued keeps its mark, and is answered by its own run', async () => {
    db.write('vaults', change());
    let once = true;
    sqs.on(SendMessageCommand).callsFake((i) => {
      queue.push(i.MessageBody);
      if (once) db.write('vaults', second());
      once = false;
      return {};
    });
    expect(await ok('name')).toEqual({ runs: 2, gaveUp: 0 });
    expect(queue).toHaveLength(1);
    expect(vault()).toMatchObject({ name_change_result: { seq: 2, status: 'refused', reason: 'too_soon' } });
    expect(vault()!.name_change_pending).toBeUndefined();
  });

  test('a stored result for a later request stays; the mark goes, so nothing waits', async () => {
    db.write('vaults', change({ name_change_result: { seq: 5, status: 'applied' } }));
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()).toMatchObject({ name_change_result: { seq: 5, status: 'applied' } });
    expect(vault()!.name_change_pending).toBeUndefined();
    expect(queue).toEqual([]);
  });
});

describe('the host\'s lease renewals of a pending row', () => {
  test('name: from 10 minutes on they start no work; the sweep does it', async () => {
    db.write('vaults', change());
    db.fail = at('get', 'vaults', VID);
    await ok('name');
    const tried = db.calls.length;
    for (now = NOW + 600; now < NOW + 1500; now += 60) {
      db.write('vaults', change({ lease: now }));
      expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    }
    // Nothing but one read of the member row each (a notice it may owe), and no write.
    expect(db.calls.slice(tried).every((c) => c.op === 'get' && c.table === 'members')).toBe(true);
    expect(await names.processRecord(record(change()))).toBe('left_to_check');
    db.fail = () => false;
    expect(await check('name')).toMatchObject({ settled: 1 });
    await deliver();
    expect(accepted).toBe(1);
  });

  test.each(['alarm', 'deletion'] as const)('%s: an old record is still handed off (the alarm it names may be replaced on the row by then)', async (k) => {
    db.seed('vaults', ROW[k]());
    now = NOW + 3600;
    expect(await alarms.processRecord(record(ROW[k]()))).toBe('queued');
    expect(JOB[k].ended()).toBe(true);
  });
});

describe('a row without its member', () => {
  test.each([
    ['an alarm', 'alarm', clone({ user_guid: undefined })],
    ['a deletion', 'deletion', deletion({ user_guid: undefined })],
  ] as const)('%s: handed off; the worker audits it as not mailed, with no empty `subject` in the audit index', async (_n, k, row) => {
    db.write('vaults', row);
    expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()?.[JOB[k].mark]).toBeUndefined();
    await deliver();
    const [a] = audits();
    expect(a).not.toHaveProperty('subject');
    expect(a.detail).toMatchObject({ vault_id: VID, mailed: false, reason: 'no_member' });
  });

  test('a name change: refused (account), audited with no `subject`', async () => {
    db.write('vaults', change({ user_guid: undefined }));
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    const [a] = audits();
    expect(a).not.toHaveProperty('subject');
    expect(a.detail).toMatchObject({ vault_id: VID, reason: 'account' });
  });
});

describe('the deletion notice', () => {
  test('queued first; then the pointer goes before the row, so a failed pointer delete is retried', async () => {
    db.write('vaults', deletion());
    await ok('deletion');
    expect(queue).toHaveLength(1);
    expect(db.calls.filter((c) => c.op === 'delete' && c.table === 'vaults').map((c) => c.input.Key.vault_id)).toEqual(['user#g1', VID]);
    expect(db.item('requests', `vdeleted#${VID}`)).toBeDefined();
    await deliver();
    expect(accepted).toBe(1);
    expect(texts()[0]).toContain('cannot be restored');
  });

  test.each([
    ['a setup code issued 5 minutes ago may be live: the pointer stays', 5 * 60, true],
    ['a setup code issued 11 minutes ago is over: the pointer goes', 11 * 60, false],
  ])('%s', async (_n, age, stays) => {
    const ptr = { vault_id: 'user#g1', current_vault_id: VID, enroll_live: 'enroll#x', updated_at: new Date((NOW - age) * 1000).toISOString() };
    db.seed('vaults', ptr);
    db.write('vaults', deletion());
    expect(await ok('deletion')).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()).toBeUndefined();
    expect(db.item('vaults', 'user#g1')).toEqual(stays ? ptr : undefined);
  });

  test('a follow-up that fails past the stream\'s retries: the sweep removes the row, and counts it while it cannot', async () => {
    const swept = deletion({ alarm_pending: undefined, alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW, handled_at: NOW } });
    db.write('vaults', swept);
    db.fail = at('put', 'requests');
    expect(await ok('deletion')).toEqual({ runs: 4, gaveUp: 1 });
    now = NOW + 31 * 60;
    expect(await check('deletion')).toEqual({ found: 1, settled: 0, waiting: 1 });
    db.fail = () => false;
    expect(await check('deletion')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(vault()).toBeUndefined();
    expect(db.item('requests', `vdeleted#${VID}`)).toBeDefined();
    expect(queue).toEqual([]);
  });

  test('a handled row the job cannot remove (an odd handled_at) is not called settled', async () => {
    db.seed('vaults', deletion({ alarm_pending: undefined, alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW, handled_at: 'x' } }));
    expect(await check('deletion')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(vault()).toBeDefined();
  });

  test('the sweep leaves alone a deleted row whose sweep is pending, or whose notice is of another kind', async () => {
    db.seed('vaults', deletion({ alarm_pending: undefined, att_sweep_pending: true, alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW - 9999, handled_at: NOW - 9000 } }));
    db.seed('vaults', deletion({ vault_id: 'b'.repeat(32), alarm_pending: undefined, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 9999, handled_at: NOW - 9000 } }));
    expect(await check('deletion')).toEqual({ found: 0, settled: 0, waiting: 0 });
  });

  test('while the attachment sweep is pending the row stays, stamped; the sweep\'s end removes it, without a second email', async () => {
    db.write('vaults', deletion({ att_sweep_pending: true }));
    expect(await ok('deletion')).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()).toMatchObject({ state: 'deleted', alarm: { handled_at: NOW } });
    expect(vault()!.alarm_pending).toBeUndefined();
    const { att_sweep_pending: _gone, ...swept } = vault()!;
    db.write('vaults', swept);
    await ok('deletion');
    expect(vault()).toBeUndefined();
    await deliver();
    expect(accepted).toBe(1);
  });
});

describe('the 15-minute sweep', () => {
  const other = (k: number) => String(k).repeat(32);

  test('only rows older than 10 minutes; every page; one that fails does not stop the others', async () => {
    db.pageSize = 2;
    const bad = other(1);
    db.seed('vaults', clone({ vault_id: bad, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    for (let k = 2; k <= 5; k++) db.seed('vaults', clone({ vault_id: other(k), alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 9 * 60 } }));
    db.fail = at('update', 'vaults', bad);
    expect(await check('alarm')).toEqual({ found: 5, settled: 4, waiting: 0 }); // pending, not yet for 30 minutes
    expect(queue).toHaveLength(5); // the one whose mark could not go is queued all the same
    expect(vault()!.alarm_pending).toBe(true);
    expect(error).toHaveBeenCalledWith('vault alarm check: row failed', JSON.stringify({ vault_id: bad, error: 'ProvisionedThroughputExceededException' }));
    expect(logged('JobDone')).toEqual([1]);
  });

  /** The rows in the order the sweep reads them: the scan's segments, from `first` on. */
  const order = (ids: string[], first: number) => {
    const parts = Array.from({ length: 8 }, (_, k) => ids.filter((id) => segmentOf(id, 8) === k));
    return [...parts.slice(first), ...parts.slice(0, first)].flat();
  };
  const ten = Array.from({ length: 10 }, (_, k) => other(k));
  const seedTen = () => { for (const id of ten) db.seed('vaults', clone({ vault_id: id, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 31 * 60 } })); };
  const settled = () => ten.filter((id) => !db.item('vaults', id)!.alarm_pending);

  test.each([0, 0.5, 0.99])('it starts at a random part (Math.random %s), and starts nothing after 75 seconds; the run still reports', async (r) => {
    seedTen();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Math, 'random').mockReturnValue(r);
    sqs.on(SendMessageCommand).callsFake((i) => { queue.push(i.MessageBody); now += 30; return {}; });
    const c = await check('alarm');
    // 0, 30, 60 s: three started; at 90 s no more.
    expect(c.settled).toBe(3);
    expect(settled().sort()).toEqual(order(ten, Math.floor(r * 8)).slice(0, 3).sort());
    expect(c.waiting).toBeGreaterThan(0);
    expect(logged('VaultAlarmsWaiting')).toEqual([c.waiting]);
    expect(logged('JobDone')).toEqual([1]);
  });

  test('a slow scan counts against the time, and its rows are worked page by page: two slow runs in a row still settle rows', async () => {
    seedTen();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    db.before = (c) => { if (c.op === 'scan') now += 30; };
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const first = await check('alarm');
    const inParts = (k: number) => ten.filter((id) => segmentOf(id, 8) < k);
    // Parts read at 30 and 60 s and their rows worked; the third read ends at 90 s, past the time: its rows are not started.
    expect(first.settled).toBe(inParts(2).length);
    expect(db.calls.filter((c) => c.op === 'scan')).toHaveLength(3);
    expect(first.waiting).toBe(5 + inParts(3).length - inParts(2).length);
    expect(logged('JobDone')).toEqual([1]);
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const again = await check('alarm');
    expect(again.settled).toBeGreaterThan(0);
  });

  test('a part whose time runs out after its first page: the second page is never read, and the part counts as waiting', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reads: number[] = [];
    const row = (k: number) => ({ vault_id: String(k), at: NOW - 3600 });
    const part = async function* () {
      reads.push(1);
      now += 80;
      yield { rows: [row(1)], more: true };
      reads.push(2);
      yield { rows: [row(2)], more: false };
    };
    const c = await pending.checkWaiting('t', [part], (r: any) => r.at, (r: any) => r.vault_id, async () => true);
    expect(reads).toEqual([1]);
    expect(c).toEqual({ found: 1, settled: 0, waiting: 2 }); // the row not started, and the part not read
  });

  test.each([['missing', undefined], ['a string', '2026'], ['NaN', null], ['in the far future', NOW + 86_400]])('a time that is %s counts as old', async (_n, t) => {
    db.seed('vaults', change({ name_change: { seq: 1, first_name: 'Grace', last_name: 'Hopper', at: t } }));
    expect(await check('name')).toEqual({ found: 1, settled: 1, waiting: 0 });
  });

  test('a marked row the job cannot read (no valid id) is counted as waiting, not lost', async () => {
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: 'odd' } }));
    db.seed('vaults', change({ vault_id: other(2), name_change: { seq: 'x' } }));
    expect(await check('alarm')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(await check('name')).toEqual({ found: 1, settled: 0, waiting: 1 });
  });

  test('a row it finds settled by a stream run meanwhile is counted settled, and not queued again', async () => {
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 31 * 60 } }));
    db.before = (c) => { if (c.op === 'get' && c.table === 'vaults') { db.before = () => undefined; db.seed('vaults', clone({ alarm_pending: undefined, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 31 * 60, handled_at: NOW } })); } };
    expect(await check('alarm')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(queue).toEqual([]);
  });

  test.each(['alarm', 'name'] as const)('%s: the scan names its attributes and only those; a failed scan writes no count and no finished line', async (k) => {
    await check(k);
    const scan = db.calls.find((c) => c.op === 'scan')!.input;
    expect(scan).toMatchObject({ Select: 'SPECIFIC_ATTRIBUTES', ProjectionExpression: k === 'alarm' ? 'vault_id, alarm, alarm_pending' : 'vault_id, name_change, name_change_pending' });
    // Every attribute the request names, its filter included, is one the role may name.
    const attrs = `${scan.ProjectionExpression} ${scan.FilterExpression}`.replace(/attribute_(not_)?exists|\b(AND|OR)\b|:\w+/g, ' ')
      .match(/#?\w+(\.\w+)*/g)!.map((a) => a.split('.')[0]).map((a) => scan.ExpressionAttributeNames?.[a] ?? a);
    const grant = VAULT_API_ACCESS[k === 'alarm' ? 'vault-alarms' : 'vault-names'].tables.find((t) => t.actions.includes('Scan'))!;
    expect([...new Set(attrs)].sort()).toEqual([...grant.attributes!].sort());
    expect(logged(JOB[k].metric)).toEqual([0]);
    expect(log.mock.calls.filter(([l]) => String(l).includes(JOB[k].done))).toHaveLength(1);
    log.mockClear();
    db.fail = (c) => c.op === 'scan';
    await expect(check(k)).rejects.toThrow('boom');
    expect(log).not.toHaveBeenCalled();
  });
});
