import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { VAULT_API_ACCESS } from '../../lib/vault/access';
import { Call, FakeDdb, boom, drive, record, segmentOf } from './ddb-fake';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_VAULTS: 'vaults', TABLE_RATELIMITS: 'rl', TABLE_VAULT_REQUESTS: 'requests',
  TABLE_SUBSCRIPTIONS: 'subs', TABLE_TERMS: 'terms',
  SENDER_EMAIL: 'no-reply@vettid.org', ACCOUNT_HOST: 'account.vettid.org', ACCOUNT_PUSH_FN: 'push',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const alarms = require('../../lambda/jobs/vault-alarms');
const names = require('../../lambda/jobs/vault-names');
const pending = require('../../lambda/shared/pending-jobs');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ses = mockClient(SESv2Client);
const lambda = mockClient(LambdaClient);

const VID = 'a'.repeat(32);
const AID = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const AID2 = '01JABCDEFGHJKMNPQRSTVWXYZ1';
const NOW = Date.parse('2026-12-10T12:00:00.000Z') / 1000;

let db: FakeDdb;
let now: number;
/** SES: the error each send gets, or null. */
let sesError: () => Error | null;
let log: jest.SpyInstance;
let error: jest.SpyInstance;
const mails = () => ses.commandCalls(SendEmailCommand).length;
/** The emails SES accepted. */
let accepted: number;
const named = (name: string) => Object.assign(new Error('x'), { name });
const logged = (metric: string) => log.mock.calls.map(([l]) => JSON.parse(String(l))).filter((l) => metric in l).map((l) => l[metric]);

beforeEach(() => {
  ddb.reset(); ses.reset(); lambda.reset();
  now = NOW;
  jest.spyOn(Date, 'now').mockImplementation(() => now * 1000);
  log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  db = new FakeDdb({ vaults: 'vault_id', members: 'user_guid', audit: 'ts_id', rl: 'key', requests: 'request_id' }, 'vaults');
  db.install(ddb);
  sesError = () => null;
  accepted = 0;
  ses.on(SendEmailCommand).callsFake(() => { const e = sesError(); if (e) throw e; accepted++; return {}; });
  lambda.on(InvokeCommand).resolves({});
  db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Ada', last_name: 'Lovelace', state: 'member', account_status: 'active' });
  db.seed('vaults', { vault_id: 'user#g1', current_vault_id: VID });
});
afterEach(() => {
  expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toContain('m@x.org');
  jest.restoreAllMocks();
});

const clone = (extra: Record<string, unknown> = {}) => ({ vault_id: VID, user_guid: 'g1', state: 'unlocked', alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW }, alarm_pending: true, ...extra });
const deletion = (extra: Record<string, unknown> = {}) => clone({ state: 'deleted', alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW }, app_key: { key: 'k', kid: 'i' }, ...extra });
const change = (extra: Record<string, unknown> = {}) => ({ vault_id: VID, user_guid: 'g1', state: 'unlocked', name_change: { seq: 1, first_name: 'Grace', last_name: 'Hopper', at: NOW }, name_change_pending: true, ...extra });

const vault = () => db.item('vaults', VID);
const alarmFilter = (i: any) => i.alarm_pending === true || (i.state === 'deleted' && !('att_sweep_pending' in i) && i.alarm?.kind === 'vault_deleted' && 'handled_at' in i.alarm);
const nameFilter = (i: any) => i.name_change_pending === true;

const JOB = {
  alarm: { mark: 'alarm_pending', job: alarms, filter: alarmFilter, metric: 'VaultAlarmsWaiting', done: 'vault-alarms-waiting', ended: () => vault()!.alarm.emailed_at === now },
  deletion: { mark: 'alarm_pending', job: alarms, filter: alarmFilter, metric: 'VaultAlarmsWaiting', done: 'vault-alarms-waiting', ended: () => vault() === undefined },
  name: { mark: 'name_change_pending', job: names, filter: nameFilter, metric: 'VaultNameChangesWaiting', done: 'vault-names-waiting', ended: () => vault()!.name_change_result.status === 'applied' },
} as const;
const ROW = { alarm: clone, deletion, name: change };
const at = (op: Call['op'], table: string, what = '') => (c: Call) => c.op === op && c.table === table && JSON.stringify(c.input).includes(what);
const ok = (k: keyof typeof JOB) => drive(db, JOB[k].filter, (r) => JOB[k].job.processRecord(r));
const check = (k: keyof typeof JOB) => JOB[k].job.handler({ task: 'waiting' });

/** Every step that can fail, and the emails SES accepts over the whole of it: the stream's tries, then the check. */
const STEPS: [string, keyof typeof JOB, (c: Call) => boolean, number][] = [
  ['the lock', 'alarm', at('put', 'rl', 'vault-alarm-lock#'), 1],
  ['the row read', 'alarm', at('get', 'vaults'), 1],
  ['the sent record read', 'alarm', at('get', 'rl', 'vault-alarm-sent#'), 1],
  ['the count read', 'alarm', at('get', 'rl', 'vault-alarm-mail#'), 1],
  ['the member read', 'alarm', at('get', 'members'), 1],
  ['the audit entry', 'alarm', at('put', 'audit'), 1],
  ['the last write', 'alarm', at('update', 'vaults'), 1],
  ['the pointer delete', 'deletion', at('delete', 'vaults', 'user#g1'), 1],
  ['the row delete', 'deletion', at('delete', 'vaults', `"vault_id":"${VID}"`), 1],
  ['the record kept of the vault', 'deletion', at('put', 'requests'), 1],
  ['the audit entry', 'deletion', at('put', 'audit'), 1],
  ['the lock', 'name', at('put', 'rl', 'vault-name-lock#'), 1],
  ['the row read', 'name', at('get', 'vaults', VID), 1],
  ['the pointer read', 'name', at('get', 'vaults', 'user#g1'), 1],
  ['the member read', 'name', at('get', 'members'), 1],
  ['the member write', 'name', at('update', 'members', 'SET first_name'), 1],
  ['the audit entry', 'name', at('put', 'audit'), 1],
  ['the last write', 'name', at('update', 'vaults'), 1],
];

describe('a failure that lasts, then clears', () => {
  test.each(STEPS)('%s (%s): 4 runs, the row as it was and still pending; the check finishes it; emails counted', async (_n, k, fails, emails) => {
    db.write('vaults', ROW[k]());
    db.fail = fails;
    expect(await ok(k)).toEqual({ runs: 4, gaveUp: 1 });
    expect(vault()).toEqual(ROW[k]()); // not one write to it: each would be another run
    // The check while it lasts: the row waits, counted once it is old.
    now = NOW + 31 * 60;
    expect(await check(k)).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(db.stream).toHaveLength(0);
    db.fail = () => false;
    now += 15 * 60;
    expect(await check(k)).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(JOB[k].ended()).toBe(true);
    expect(vault()?.[JOB[k].mark]).toBeUndefined();
    expect(accepted).toBe(emails);
    expect(logged(JOB[k].metric)).toEqual([1, 0]);
    // What the last write started is nothing.
    expect(await ok(k)).toEqual({ runs: 0, gaveUp: 0 });
    expect([...db.tables.get('rl')!.keys()].filter((x) => x.includes('-lock#'))).toEqual([]);
  });

  test.each(['alarm', 'deletion', 'name'] as const)('SES (%s): no email while it lasts, one after', async (k) => {
    db.write('vaults', ROW[k]());
    sesError = () => named('ThrottlingException');
    expect(await ok(k)).toEqual({ runs: 4, gaveUp: 1 });
    expect(vault()).toEqual(ROW[k]());
    expect(mails()).toBe(4);
    expect(db.item('audit', 'x')).toBeUndefined();
    sesError = () => null;
    now = NOW + 11 * 60;
    expect(await check(k)).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(JOB[k].ended()).toBe(true);
    expect(accepted).toBe(1);
  });

  test.each([
    // 3: the daily limit holds here too (one went out already).
    // One, not one per run: the alarm's owed entry keeps that it was mailed.
    ['alarm', at('put', 'rl', 'vault-alarm-sent#'), at('update', 'vaults'), 1],
    ['deletion', at('put', 'rl', 'vault-alarm-sent#'), at('delete', 'vaults'), 1],
    ['name', at('update', 'members', 'mailed_at'), at('update', 'vaults'), 4],
  ] as const)('the record that the email went (%s): alone it costs nothing; with the last write too, one email', async (k, rec, last, emails) => {
    db.write('vaults', ROW[k]());
    db.fail = rec;
    expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
    expect(JOB[k].ended()).toBe(true);
    expect(accepted).toBe(1);

    accepted = 0;
    db.seed('members', { ...db.item('members', 'g1'), first_name: 'Ada', last_name: 'Lovelace', name_changed_at: undefined, name_change_applied: undefined });
    db.seed('vaults', { vault_id: 'user#g1', current_vault_id: VID });
    db.tables.get('requests')!.clear(); // another deletion
    db.tables.get('rl')!.clear(); // and another alarm
    db.write('vaults', ROW[k]());
    db.fail = (c) => rec(c) || last(c);
    expect(await ok(k)).toEqual({ runs: 4, gaveUp: 1 });
    expect(accepted).toBe(emails);
  });

  test('the deletion notice: once the record of the deleted vault is written, a retry does not mail again', async () => {
    db.write('vaults', deletion());
    db.fail = (c) => at('put', 'rl', 'vault-alarm-sent#')(c) || at('delete', 'vaults', `"vault_id":"${VID}"`)(c);
    expect(await ok('deletion')).toEqual({ runs: 4, gaveUp: 1 });
    expect(accepted).toBe(1);
    expect([...db.tables.get('audit')!.values()]).toHaveLength(1);
    db.fail = () => false;
    now = NOW + 11 * 60;
    await check('deletion');
    expect(vault()).toBeUndefined();
    expect(accepted).toBe(1);
  });

  test('the record of an earlier deletion of the same vault id does not count', async () => {
    db.seed('requests', { request_id: `vdeleted#${VID}`, vault_id: VID, keys: [], deleted_at: NOW - 86_400, cause: 'vault', expires_at: NOW + 1000 });
    db.write('vaults', deletion());
    await ok('deletion');
    expect(accepted).toBe(1);
  });

  test('the daily count: a failed write does not fail the run or send again', async () => {
    db.write('vaults', clone());
    db.fail = at('update', 'rl', 'vault-alarm-mail#');
    expect(await ok('alarm')).toEqual({ runs: 1, gaveUp: 0 });
    expect(accepted).toBe(1);
    expect(JOB.alarm.ended()).toBe(true);
  });

  test('the push of the new snapshot fails: the request is settled all the same', async () => {
    db.write('vaults', change());
    lambda.on(InvokeCommand).rejects(boom());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(JOB.name.ended()).toBe(true);
  });
});

describe('the lock', () => {
  const key = { alarm: `vault-alarm-lock#${VID}`, deletion: `vault-alarm-lock#${VID}`, name: 'vault-name-lock#g1' };

  test.each(['alarm', 'deletion', 'name'] as const)('%s: a second run while the first is sending sends nothing and leaves the row', async (k) => {
    db.seed('vaults', ROW[k]());
    let inner: unknown;
    let go!: () => void;
    ses.on(SendEmailCommand).callsFake(async () => { accepted++; await new Promise<void>((r) => { go = r; }); return {}; });
    const first = JOB[k].job.processRecord(record(ROW[k]()));
    for (let n = 0; !go && n < 1000; n++) await new Promise((r) => setImmediate(r));
    inner = await JOB[k].job.processRecord(record(ROW[k]()));
    expect(inner).toBe('busy');
    expect(vault()).toEqual(ROW[k]());
    go();
    await first;
    expect(accepted).toBe(1);
    expect(JOB[k].ended()).toBe(true);
  });

  test('a run that was killed holds the lock only until it expires (the TTL delete may be days late)', async () => {
    db.seed('vaults', clone());
    db.seed('rl', { key: key.alarm, owner: 'dead', expires_at: NOW + pending.LOCK_SECONDS });
    expect(await alarms.processRecord(record(clone()))).toBe('busy');
    expect(db.item('rl', key.alarm)!.owner).toBe('dead'); // not released by the run that found it held
    now = NOW + pending.LOCK_SECONDS;
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
  });

  test('a run that outlived its lock does not release the next one\'s', async () => {
    db.seed('vaults', clone());
    ses.on(SendEmailCommand).callsFake(() => { db.seed('rl', { key: key.alarm, owner: 'next', expires_at: NOW + 999 }); return {}; });
    await alarms.processRecord(record(clone()));
    expect(db.item('rl', key.alarm)!.owner).toBe('next');
  });

  test('a failed release is logged, not thrown', async () => {
    db.seed('vaults', clone());
    db.fail = at('delete', 'rl');
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
    expect(error).toHaveBeenCalledWith('job lock not released', expect.any(String));
  });

  test.each(['alarm', 'name'] as const)('%s: it is put with an expiry of 150 s, longer than the function runs', async (k) => {
    db.seed('vaults', ROW[k]());
    await JOB[k].job.processRecord(record(ROW[k]()));
    const put = db.calls.find((c) => c.op === 'put' && c.table === 'rl' && c.input.Item.key === key[k])!;
    expect(put.input.Item.expires_at).toBe(NOW + 150);
    expect(150).toBeGreaterThan(pending.PENDING_JOB_TIMEOUT_S);
    expect(pending.NOTICES_LOCK_S).toBeGreaterThan(pending.NOTICES_TIMEOUT_S);
  });

  test('our own lock does not refuse us: the SDK repeats a Put whose answer was lost', async () => {
    db.seed('vaults', clone());
    db.before = (c) => { if (c.op === 'put' && c.table === 'rl' && c.input.Item.key === key.alarm) db.seed('rl', c.input.Item); };
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
  });

  test('two alarms of one vault: one at a time, so they cannot both take the last free email of the day', async () => {
    db.seed('rl', { key: `vault-alarm-mail#${VID}#${NOW - (NOW % 86_400)}`, count: 3 });
    db.seed('vaults', clone());
    const B = clone({ alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW } });
    let second: unknown;
    ses.on(SendEmailCommand).callsFake(async () => {
      accepted++;
      db.seed('vaults', B);
      if (accepted === 1) second = await alarms.processRecord(record(B));
      return {};
    });
    await alarms.processRecord(record(clone()));
    expect(second).toBe('busy');
    expect(await alarms.processRecord(record(B))).toBe('not_mailed');
    expect(accepted).toBe(1);
  });

  test('two vaults of one member: one at a time, as both settle what the member\'s last change owes', async () => {
    const other = change({ vault_id: 'b'.repeat(32) });
    db.seed('vaults', change());
    db.seed('vaults', other);
    let second: unknown;
    ses.on(SendEmailCommand).callsFake(async () => { accepted++; if (accepted === 1) second = await names.processRecord(record(other)); return {}; });
    expect(await names.processRecord(record(change()))).toBe('applied');
    expect(second).toBe('busy');
    expect(accepted).toBe(1);
  });

  test.each(['alarm', 'name'] as const)('%s: a row the check finds locked is not settled, and waits', async (k) => {
    db.seed('vaults', ROW[k]());
    now = NOW + 31 * 60;
    db.seed('rl', { key: key[k], owner: 'other', expires_at: now + 100 });
    expect(await check(k)).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(logged(JOB[k].metric)).toEqual([1]);
  });
});

describe('a newer alarm or request', () => {
  test('one that arrives while an email goes out keeps its mark, and gets its own run', async () => {
    db.write('vaults', clone());
    let once = true;
    ses.on(SendEmailCommand).callsFake(() => {
      accepted++;
      if (once) db.write('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW } }));
      once = false;
      return {};
    });
    expect(await ok('alarm')).toEqual({ runs: 2, gaveUp: 0 });
    expect(accepted).toBe(2);
    expect(vault()).toMatchObject({ alarm: { alarm_id: AID2, emailed_at: NOW } });
    expect(vault()!.alarm_pending).toBeUndefined();
  });

  test('a newer name request that arrives while an email goes out keeps its mark, and is answered by its own run', async () => {
    db.write('vaults', change());
    let once = true;
    ses.on(SendEmailCommand).callsFake(() => {
      accepted++;
      if (once) db.write('vaults', change({ name_change: { seq: 2, first_name: 'Joan', last_name: 'Clarke', at: NOW } }));
      once = false;
      return {};
    });
    expect(await ok('name')).toEqual({ runs: 2, gaveUp: 0 });
    expect(accepted).toBe(1);
    expect(vault()).toMatchObject({ name_change_result: { seq: 2, status: 'refused', reason: 'too_soon' } });
    expect(vault()!.name_change_pending).toBeUndefined();
  });

  test('a stored result for a later request stays; the mark goes, so nothing waits', async () => {
    db.write('vaults', change({ name_change_result: { seq: 5, status: 'applied' } }));
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()).toMatchObject({ name_change_result: { seq: 5, status: 'applied' } });
    expect(vault()!.name_change_pending).toBeUndefined();
    expect(accepted).toBe(0);
  });
});

const audits = (action?: string) => [...db.tables.get('audit')!.values()].filter((a) => !action || a.action === action);

describe('what an applied name change still owes', () => {
  const second = () => change({ name_change: { seq: 2, first_name: 'Joan', last_name: 'Clarke', at: NOW } });
  const told = () => ses.commandCalls(SendEmailCommand).map((c) => c.args[0].input.Content!.Simple!.Body!.Text!.Data!);

  test.each(['audit', 'SES'])('a newer request arrives after the first failed at %s: the first is audited and emailed, then the second answered', async (where) => {
    db.write('vaults', change());
    if (where === 'SES') sesError = () => named('ThrottlingException');
    else db.fail = at('put', 'audit');
    expect(await ok('name')).toEqual({ runs: 4, gaveUp: 1 });
    expect(db.item('members', 'g1')).toMatchObject({ first_name: 'Grace', name_change_applied: { seq: 1, notice_pending: true } });
    db.fail = () => false;
    sesError = () => null;
    db.write('vaults', second());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(accepted).toBe(1);
    expect(told().at(-1)).toContain('from Ada Lovelace to Grace Hopper');
    expect(audits('member.name_change').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, from: { first_name: 'Ada', last_name: 'Lovelace' }, to: { first_name: 'Grace', last_name: 'Hopper' } }]);
    expect(vault()!.name_change_result).toEqual({ seq: 2, status: 'refused', reason: 'too_soon' });
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  });

  test.each([
    ['the account is suspended', () => db.seed('members', { ...db.item('members', 'g1'), account_status: 'suspended' })],
    ['the vault is no longer the current one', () => db.seed('vaults', { vault_id: 'user#g1', current_vault_id: 'b'.repeat(32) })],
    ['the vault is deleted', () => db.seed('vaults', change({ state: 'deleted' }))],
  ])('%s before the retry: still applied, audited and emailed', async (_n, happens) => {
    db.write('vaults', change());
    sesError = () => named('ThrottlingException');
    await ok('name');
    happens();
    sesError = () => null;
    now = NOW + 11 * 60;
    expect(await check('name')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(vault()!.name_change_result).toEqual({ seq: 1, status: 'applied' });
    expect(accepted).toBe(1);
    expect(audits().map((a) => a.action)).toEqual(['member.name_change']);
  });

  test('a later request from another vault of the member settles it too', async () => {
    db.write('vaults', change());
    sesError = () => named('ThrottlingException');
    await ok('name');
    db.tables.get('vaults')!.delete(VID);
    sesError = () => null;
    const V2 = 'b'.repeat(32);
    db.seed('vaults', { vault_id: 'user#g1', current_vault_id: V2 });
    db.seed('vaults', change({ vault_id: V2 }));
    expect(await names.processRecord(record(change({ vault_id: V2 })))).toBe('refused');
    expect(accepted).toBe(1);
  });

  test('a change applied before there was a marker owes nothing: no email from its missing `mailed_at`', async () => {
    db.seed('members', { ...db.item('members', 'g1'), name_changed_at: new Date((NOW - 86_400) * 1000).toISOString(), name_change_applied: { vault_id: VID, seq: 1, first_name: 'Old', last_name: 'Name' } });
    db.write('vaults', second());
    await ok('name');
    expect(accepted).toBe(0);
    expect(audits('member.name_change')).toHaveLength(0);
  });

  test('a refused email holds the member\'s next request, which is answered once it goes out', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    db.write('vaults', second());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()).toEqual(second());
    expect(logged('NameChangeMailsRefused')).toEqual([1, 1]);
    expect(audits()).toHaveLength(1);
    sesError = () => null;
    now = NOW + 11 * 60;
    expect(await check('name')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(accepted).toBe(1);
    expect(vault()!.name_change_result).toMatchObject({ seq: 2, status: 'refused' });
  });

  test('an email that keeps failing (not a refusal) is tried for a day, then given up with its error, and stops holding the member', async () => {
    db.write('vaults', change());
    sesError = () => named('ThrottlingException');
    expect(await ok('name')).toEqual({ runs: 4, gaveUp: 1 });
    now = NOW + 86_399;
    expect(await check('name')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(db.item('members', 'g1')!.name_change_applied.notice_pending).toBe(true);
    now = NOW + 86_400;
    expect(await check('name')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(audits('member.name_change_not_mailed').map((a) => a.detail)).toEqual([{ vault_id: VID, seq: 1, reason: 'send_failed', error: 'ThrottlingException' }]);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
    db.write('vaults', second());
    await check('name');
    expect(vault()!.name_change_result).toMatchObject({ seq: 2, status: 'refused' });
  });

  test('giving up: the audit entry before the marker goes, so a failed audit keeps it owed', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    await ok('name');
    now = NOW + 86_400;
    db.fail = at('put', 'audit', 'name_change_not_mailed');
    expect(await check('name')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(db.item('members', 'g1')!.name_change_applied.notice_pending).toBe('given_up');
    db.fail = () => false;
    expect(await check('name')).toMatchObject({ settled: 1 });
    expect(audits('member.name_change_not_mailed')).toHaveLength(1);
  });

  test('a give-up is final: if only the marker\'s removal fails, no later run mails the change', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    await ok('name');
    now = NOW + 86_400;
    db.fail = at('update', 'members', 'REMOVE name_change_applied.notice_pending');
    await check('name');
    expect(db.item('members', 'g1')!.name_change_applied).toMatchObject({ notice_pending: 'given_up', given_up: { reason: 'rejected', error: 'MessageRejected' } });
    db.fail = () => false;
    sesError = () => null;
    db.write('vaults', second());
    await check('name');
    expect(accepted).toBe(0);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
    expect(audits('member.name_change_not_mailed').length).toBeGreaterThanOrEqual(1);
    expect(vault()!.name_change_result).toMatchObject({ seq: 2 });
  });

  test('a give-up whose marker cannot be removed is audited once, however many checks retry it', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    await ok('name');
    now = NOW + 86_400;
    db.fail = at('update', 'members', 'REMOVE name_change_applied.notice_pending');
    for (let i = 0; i < 3; i++) { await check('name'); now += 900; }
    expect(audits('member.name_change_not_mailed')).toHaveLength(1);
    db.fail = () => false;
    await check('name');
    expect(audits('member.name_change_not_mailed')).toHaveLength(1);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  });

  test('a give-up kept without its time (an older run\'s) gets one once, and is audited once however many checks retry it', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    await ok('name');
    now = NOW + 86_400;
    db.fail = (c) => at('update', 'members', 'REMOVE name_change_applied.notice_pending')(c) || at('put', 'audit')(c);
    await check('name');
    const m = db.item('members', 'g1')!;
    expect(m.name_change_applied).toMatchObject({ notice_pending: 'given_up', given_up: { reason: 'rejected', at: expect.any(String) } });
    db.seed('members', { ...m, name_change_applied: { ...m.name_change_applied, given_up: { reason: 'rejected', error: 'MessageRejected' } } });
    db.fail = at('update', 'members', 'REMOVE name_change_applied.notice_pending');
    for (let i = 0; i < 3; i++) { now += 900; await check('name'); }
    const kept = db.item('members', 'g1')!.name_change_applied.given_up.at;
    expect(kept).toEqual(expect.any(String));
    db.fail = () => false;
    now += 900;
    await check('name');
    const given = audits('member.name_change_not_mailed');
    expect(given).toHaveLength(1);
    expect(given[0].ts_id).toBe(`${kept}#name_change_not_mailed#g1#1`);
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  });

  test('race: two runs give a time to a give-up kept without one; the one written first counts', async () => {
    db.write('vaults', change());
    sesError = () => named('MessageRejected');
    await ok('name');
    now = NOW + 86_400;
    db.fail = (c) => at('update', 'members', 'REMOVE name_change_applied.notice_pending')(c) || at('put', 'audit')(c);
    await check('name');
    const m = db.item('members', 'g1')!;
    db.seed('members', { ...m, name_change_applied: { ...m.name_change_applied, given_up: { reason: 'rejected' } } });
    db.fail = () => false;
    const first = '2026-01-01T00:00:00.000Z';
    let raced = false;
    db.before = (c) => {
      if (!raced && c.op === 'update' && c.table === 'members' && JSON.stringify(c.input).includes('given_up.#at')) {
        raced = true; // the other run's write lands first
        const now2 = db.item('members', 'g1')!;
        db.seed('members', { ...now2, name_change_applied: { ...now2.name_change_applied, given_up: { reason: 'rejected', at: first } } });
      }
    };
    now += 900;
    await check('name');
    expect(raced).toBe(true);
    const given = audits('member.name_change_not_mailed');
    expect(given.map((x) => x.ts_id)).toEqual([`${first}#name_change_not_mailed#g1#1`]);
  });

  test('the record that the email went is tried twice', async () => {
    db.write('vaults', change());
    let n = 0;
    db.fail = (c) => at('update', 'members', 'mailed_at')(c) && ++n === 1;
    await ok('name');
    expect(n).toBe(2);
    expect(db.item('members', 'g1')!.name_change_applied).toMatchObject({ mailed_at: expect.any(String) });
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  });

  test('nobody to email: audited as not mailed, and no longer owed', async () => {
    db.seed('members', { ...db.item('members', 'g1'), email: undefined });
    db.write('vaults', change());
    expect(await ok('name')).toEqual({ runs: 1, gaveUp: 0 });
    expect(audits('member.name_change_not_mailed')[0].detail).toEqual({ vault_id: VID, seq: 1, reason: 'no_address' });
    expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  });

  test('the record of an email is not written to another change that took its place', async () => {
    const other = { vault_id: 'b'.repeat(32), seq: 9, first_name: 'X', last_name: 'Y', notice_pending: true };
    db.write('vaults', change());
    ses.on(SendEmailCommand).callsFake(() => { db.seed('members', { ...db.item('members', 'g1'), name_change_applied: other }); return {}; });
    await ok('name');
    expect(db.item('members', 'g1')!.name_change_applied).toEqual(other);
  });

  test('a result stored for the same request (its mark set again) does not count as a later one', async () => {
    db.write('vaults', change({ name_change_result: { seq: 1, status: 'refused', reason: 'account' } }));
    expect(await names.processRecord(record(change()))).toBe('applied');
    expect(vault()!.name_change_result).toEqual({ seq: 1, status: 'applied' });
  });
});

describe('an alarm replaced before it was mailed', () => {
  const B = () => clone({ alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW } });
  const gone = () => { db.tables.get('vaults')!.delete(VID); };

  test.each([
    ['another clone alarm', () => db.seed('vaults', B())],
    ['the deletion', () => db.seed('vaults', deletion({ alarm: { kind: 'vault_deleted', alarm_id: AID2, at: NOW } }))],
    ['the row gone', gone],
  ])('%s: its own record mails it, and touches no row', async (_n, replace) => {
    replace();
    const before = structuredClone(vault());
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
    expect(accepted).toBe(1);
    expect(vault()).toEqual(before);
    expect(db.item('vaults', 'user#g1')).toBeDefined();
    expect(audits()[0].detail).toEqual({ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: true });
    // The same record again, or a later image with it: nothing.
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(accepted).toBe(1);
    expect(audits()).toHaveLength(1);
  });

  test('a deletion notice from its record removes no rows', async () => {
    db.seed('vaults', deletion({ alarm: { kind: 'vault_deleted', alarm_id: AID2, at: NOW } }));
    expect(await alarms.processRecord(record(deletion()))).toBe('mailed');
    expect(vault()).toBeDefined();
    expect(db.calls.filter((c) => c.op === 'delete' && c.table === 'vaults')).toHaveLength(0);
  });

  test('SES down while it is replaced: both alarms are mailed by the stream\'s retries', async () => {
    db.write('vaults', clone());
    let n = 0;
    sesError = () => { if (++n === 1) db.write('vaults', B()); return n <= 2 ? named('ThrottlingException') : null; };
    expect(await ok('alarm')).toEqual({ runs: 4, gaveUp: 0 }); // the first 3 times, the second once
    expect(accepted).toBe(2);
    expect(vault()!.alarm).toMatchObject({ alarm_id: AID2, emailed_at: NOW });
  });

  const owed = () => Object.keys(db.item('rl', 'vault-alarm-owed') ?? {}).filter((k) => k !== 'key');

  test.each([
    ['refused by SES', () => { sesError = () => named('MessageRejected'); }, 'held'],
    ['the lock held', () => db.seed('rl', { key: `vault-alarm-lock#${VID}`, owner: 'other', expires_at: NOW + 100 }), 'busy'],
    ['left to the check', () => { now = NOW + 11 * 60; }, 'left_to_check'],
  ])('%s while current, then replaced: owed, and the check mails it from there', async (_n, cause, out) => {
    db.write('vaults', clone());
    cause();
    expect(await ok('alarm')).toEqual({ runs: 1, gaveUp: 0 }); // the record is done with
    expect(await alarms.processRecord(record(clone()))).toBe(out);
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.write('vaults', B());
    await ok('alarm'); // B, mailed or held as A
    db.tables.get('rl')!.delete(`vault-alarm-lock#${VID}`);
    sesError = () => null;
    now = Math.max(now, NOW + 11 * 60);
    await check('alarm');
    const mailedA = audits().filter((a) => a.detail.alarm_id === AID);
    expect(mailedA.map((a) => a.detail)).toEqual([{ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: true }]);
    expect(owed()).toEqual([]);
    expect(vault()!.alarm.alarm_id).toBe(AID2);
  });

  test('any failed send a day after the alarm gives it up, with the error', async () => {
    db.write('vaults', clone());
    sesError = () => named('ThrottlingException');
    expect(await ok('alarm')).toEqual({ runs: 4, gaveUp: 1 });
    now = NOW + 86_399;
    expect(await check('alarm')).toMatchObject({ settled: 0 });
    now = NOW + 86_400;
    expect(await check('alarm')).toMatchObject({ settled: 1 });
    expect(audits().map((a) => a.detail)).toEqual([{ vault_id: VID, kind: 'credential_clone', alarm_id: AID, mailed: false, reason: 'send_failed', error: 'ThrottlingException' }]);
    expect(owed()).toEqual([]);
  });

  test('replaced before its first record was handled, then refused: owed, and the check mails it', async () => {
    db.seed('vaults', B());
    sesError = () => named('MessageRejected');
    expect(await alarms.processRecord(record(clone()))).toBe('held');
    expect(owed()).toEqual([`${VID}#${AID}`]);
    sesError = () => null;
    now = NOW + 11 * 60;
    await check('alarm');
    expect(audits().map((a) => [a.detail.alarm_id, a.detail.mailed])).toEqual(expect.arrayContaining([[AID, true]]));
    expect(owed()).toEqual([]);
  });

  test('an alarm whose stream records never ran: the check owes it before it tries, so a refusal then a replacement does not lose it', async () => {
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    sesError = () => named('MessageRejected');
    expect(await check('alarm')).toMatchObject({ settled: 0 });
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.seed('vaults', B());
    sesError = () => null;
    now = NOW + 11 * 60;
    await check('alarm');
    expect(audits().filter((a) => a.detail.alarm_id === AID).map((a) => a.detail.mailed)).toEqual([true]);
    expect(accepted).toBe(2); // A from what was owed, and B
  });

  test('the check finds the vault busy: the alarm is owed from the row as it is', async () => {
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    db.seed('rl', { key: `vault-alarm-lock#${VID}`, owner: 'other', expires_at: NOW + 100 });
    expect(await check('alarm')).toMatchObject({ settled: 0 });
    expect(db.item('rl', 'vault-alarm-owed')![`${VID}#${AID}`]).toMatchObject({ user_guid: 'g1', alarm: { alarm_id: AID } });
  });

  test('the record of the email cannot be written: owed, with the evidence; replaced, then an old image after recovery: one email', async () => {
    db.write('vaults', clone());
    db.fail = at('put', 'rl', 'vault-alarm-sent#');
    expect(await ok('alarm')).toEqual({ runs: 1, gaveUp: 0 });
    expect(accepted).toBe(1);
    expect(db.item('rl', 'vault-alarm-owed')![`${VID}#${AID}`].done).toEqual({ mailed: true, audited: true });
    db.seed('vaults', B());
    db.fail = () => false;
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    now = NOW + 11 * 60;
    await check('alarm');
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    expect(owed()).toEqual([]);
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(audits().filter((a) => a.detail.alarm_id === AID)).toHaveLength(1);
    expect(ses.commandCalls(SendEmailCommand).filter((c) => !JSON.stringify(c.args[0].input).includes('xx'))).toHaveLength(2); // A once, B once
  });

  test('race: a check holding an old copy of the owed entry while a stream run keeps the outcome there does not remove it', async () => {
    db.seed('vaults', B());
    db.seed('rl', { key: 'vault-alarm-owed', [`${VID}#${AID}`]: { vault_id: VID, user_guid: 'g1', alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } } });
    now = NOW + 11 * 60;
    jest.spyOn(Math, 'random').mockReturnValue(0); // the owed item first
    db.fail = at('put', 'rl', 'vault-alarm-sent#');
    let streamRun: unknown;
    db.before = (c) => {
      // The check has read the owed item (no outcome in it) and is about to take the lock: the stream run goes first.
      if (c.op === 'put' && c.table === 'rl' && c.input.Item.key === `vault-alarm-lock#${VID}` && streamRun === undefined) {
        streamRun = null;
        return alarms.processRecord(record(clone())).then((o: unknown) => { streamRun = o; });
      }
    };
    await check('alarm');
    expect(streamRun).toBe('mailed');
    expect(db.item('rl', 'vault-alarm-owed')![`${VID}#${AID}`].done).toEqual({ mailed: true, audited: true });
    db.before = () => undefined;
    db.fail = () => false;
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    await check('alarm');
    expect(owed()).toEqual([]);
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(audits().filter((x) => x.detail.alarm_id === AID)).toHaveLength(1);
    expect(ses.commandCalls(SendEmailCommand)).toHaveLength(2); // A once; B by the second check
  });

  test('race: a partial record (mailed) and an audited outcome in the owed entry: the further one counts, one audit', async () => {
    db.write('vaults', clone());
    db.fail = (c) => at('put', 'rl', 'vault-alarm-sent#')(c) && c.input.Item.audited === true;
    expect(await ok('alarm')).toEqual({ runs: 1, gaveUp: 0 });
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true });
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.seed('vaults', B());
    db.fail = () => false;
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    now = NOW + 11 * 60;
    await check('alarm');
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    expect(owed()).toEqual([]);
    expect(audits().filter((x) => x.detail.alarm_id === AID)).toHaveLength(1);
    expect(ses.commandCalls(SendEmailCommand).filter((c) => c.args[0].input.Content!.Simple!.Subject!.Data!.includes('Security alert'))).toHaveLength(2); // A, and B
  });

  const settledA = () => ({ ...clone(), alarm_pending: undefined, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60, emailed_at: NOW - 600 } });
  const owedA = (done?: Record<string, unknown>) =>
    db.seed('rl', { key: 'vault-alarm-owed', [`${VID}#${AID}`]: { vault_id: VID, user_guid: 'g1', alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 }, ...(done ? { done } : {}) } });

  test('an owed entry with an outcome, whose row is settled: the check writes the record before it unowes, and a late image sends nothing', async () => {
    db.seed('vaults', settledA());
    owedA({ mailed: true, audited: true });
    now = NOW + 11 * 60;
    await check('alarm');
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    expect(owed()).toEqual([]);
    db.seed('vaults', { ...B(), alarm_pending: undefined });
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(mails()).toBe(0);
  });

  test('an owed entry without any outcome, whose row names it unstamped: kept, and counted as waiting', async () => {
    db.seed('vaults', { ...settledA(), alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } });
    owedA();
    now = NOW + 40 * 60;
    expect(await check('alarm')).toMatchObject({ settled: 0, waiting: 1 });
    expect(owed()).toEqual([`${VID}#${AID}`]);
  });

  test('the check releases an owed entry under the vault\'s lock', async () => {
    db.seed('vaults', settledA());
    owedA({ mailed: true, audited: true });
    now = NOW + 11 * 60;
    const locked: boolean[] = [];
    db.before = (c) => { if (c.op === 'get' && c.table === 'rl' && c.input.Key.key === `vault-alarm-sent#${VID}#${AID}`) locked.push(!!db.item('rl', `vault-alarm-lock#${VID}`)); };
    await check('alarm');
    expect(locked.length).toBeGreaterThan(0);
    expect(locked.every(Boolean)).toBe(true);
  });

  test('settled off its row while the record cannot be written; the check promotes it, and a late image sends nothing', async () => {
    db.seed('vaults', B());
    db.fail = at('put', 'rl', 'vault-alarm-sent#');
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
    expect(owed()).toContain(`${VID}#${AID}`);
    db.fail = () => false;
    now = NOW + 11 * 60;
    await check('alarm');
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    expect(owed()).not.toContain(`${VID}#${AID}`);
    const mailsOfA = () => audits().filter((x) => x.detail.alarm_id === AID).length;
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(mailsOfA()).toBe(1);
    expect(ses.commandCalls(SendEmailCommand)).toHaveLength(2); // A once, B by the check
  });

  test('mailed and settled on its row, but no outcome kept anywhere: the check takes it from the row, and a replacement does not mail it again', async () => {
    db.seed('vaults', clone());
    db.fail = (c) => at('put', 'rl', 'vault-alarm-sent#')(c) || at('update', 'rl', 'SET #e.done')(c);
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
    expect(vault()!.alarm).toMatchObject({ alarm_id: AID, emailed_at: NOW });
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.fail = () => false;
    now = NOW + 11 * 60;
    expect(await check('alarm')).toMatchObject({ found: 1, settled: 1 });
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    expect(owed()).toEqual([]);
    db.seed('vaults', B());
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    await check('alarm');
    expect(audits('vault.alarm_email').filter((x) => x.detail.alarm_id === AID)).toHaveLength(1);
    expect(audits('vault.alarm_email').filter((x) => x.detail.alarm_id === AID2)).toHaveLength(1);
    expect(mails()).toBe(2); // A once, B once
  });

  test('an owed entry whose removal fails stays waiting; once its record has expired it is never mailed from again', async () => {
    db.seed('vaults', clone());
    db.fail = at('update', 'rl', 'REMOVE #e');
    expect(await alarms.processRecord(record(clone()))).toBe('mailed');
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toMatchObject({ mailed: true, audited: true });
    now = NOW + 11 * 60;
    expect(await check('alarm')).toMatchObject({ found: 1, settled: 0 });
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.seed('vaults', { ...B(), alarm_pending: undefined, alarm: { kind: 'credential_clone', alarm_id: AID2, at: NOW, emailed_at: NOW } });
    now = NOW + 31 * 86_400;
    db.tables.get('rl')!.delete(`vault-alarm-sent#${VID}#${AID}`); // its TTL
    db.fail = () => false;
    expect(await check('alarm')).toMatchObject({ waiting: 1 });
    expect(mails()).toBe(1);
    expect(audits('vault.alarm_email')).toHaveLength(1);
    expect(owed()).toEqual([`${VID}#${AID}`]);
  });

  test('an alarm settled from its owed entry whose audit fails stays owed', async () => {
    db.write('vaults', clone());
    sesError = () => named('MessageRejected');
    await ok('alarm');
    db.seed('vaults', B());
    sesError = () => null;
    now = NOW + 11 * 60;
    db.fail = (c) => at('put', 'audit')(c) && JSON.stringify(c.input).includes(AID + '"');
    await check('alarm');
    expect(owed()).toContain(`${VID}#${AID}`);
    db.fail = () => false;
    await check('alarm');
    expect(owed()).not.toContain(`${VID}#${AID}`);
    expect(accepted).toBe(2);
  });

  test('owed and replaced, then refused for a day: given up and audited, no longer owed', async () => {
    db.write('vaults', clone());
    sesError = () => named('MessageRejected');
    await ok('alarm');
    db.write('vaults', B());
    await ok('alarm');
    now = NOW + 86_400;
    await check('alarm');
    expect(audits().map((a) => [a.detail.alarm_id, a.detail.reason])).toEqual(expect.arrayContaining([[AID, 'rejected']]));
    expect(owed()).toEqual([]);
  });

  test('a record whose owed entry cannot be written fails, and sends nothing (the stream retries)', async () => {
    db.write('vaults', clone());
    db.fail = at('update', 'rl', 'vault-alarm-owed');
    expect(await ok('alarm')).toEqual({ runs: 4, gaveUp: 1 });
    expect(mails()).toBe(0);
  });

  test('suppressed by hand before the deploy (RUNBOOK): its done record keeps every old image of it from mailing', async () => {
    db.seed('rl', { key: `vault-alarm-sent#${VID}#${AID}`, mailed: false, reason: 'suppressed', audited: true, expires_at: NOW + 30 * 86_400 });
    db.seed('vaults', { ...clone(), alarm_pending: undefined, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW, handled_at: NOW } });
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    db.seed('vaults', B());
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(mails()).toBe(0);
    expect(owed()).toEqual([]);
  });

  test('a settled alarm is no longer owed; a late image of it owes nothing again', async () => {
    db.write('vaults', clone());
    await ok('alarm');
    expect(owed()).toEqual([]);
    db.seed('vaults', { ...B(), alarm_pending: undefined });
    expect(await alarms.processRecord(record(clone()))).toBe('claimed_elsewhere');
    expect(owed()).toEqual([]);
  });

  test('an owed entry left behind (its removal failed) is removed by the check', async () => {
    db.write('vaults', clone());
    db.fail = (c) => c.op === 'update' && c.table === 'rl' && String(c.input.UpdateExpression).startsWith('REMOVE');
    await ok('alarm');
    expect(owed()).toEqual([`${VID}#${AID}`]);
    db.fail = () => false;
    now = NOW + 11 * 60;
    expect(await check('alarm')).toMatchObject({ settled: 1 });
    expect(owed()).toEqual([]);
    expect(accepted).toBe(1);
  });

  test('mailed, and replaced before its audit entry: the retry audits and does not mail', async () => {
    db.seed('vaults', clone());
    db.fail = at('put', 'audit');
    await expect(alarms.processRecord(record(clone()))).rejects.toThrow('boom');
    db.fail = () => false;
    db.seed('vaults', B());
    await alarms.processRecord(record(clone()));
    expect(accepted).toBe(1);
    expect(audits().map((a) => a.detail.alarm_id)).toEqual([AID]);
  });
});

describe('what became of an alarm', () => {
  test('is kept for 30 days, and audited once however often the rest is tried', async () => {
    db.write('vaults', clone());
    db.fail = at('update', 'vaults');
    expect(await ok('alarm')).toEqual({ runs: 4, gaveUp: 1 });
    expect(db.item('rl', `vault-alarm-sent#${VID}#${AID}`)).toEqual({ key: expect.any(String), expires_at: NOW + 30 * 86_400, mailed: true, audited: true });
    expect(audits()).toHaveLength(1);
  });

  test('the fourth email of the day: its own retry finds it sent, not the limit reached', async () => {
    db.seed('rl', { key: `vault-alarm-mail#${VID}#${NOW - (NOW % 86_400)}`, count: 3 });
    db.write('vaults', clone());
    let failed = false;
    db.fail = (c) => { const f = !failed && at('put', 'audit')(c); failed ||= f; return f; };
    expect(await ok('alarm')).toEqual({ runs: 2, gaveUp: 0 });
    expect(accepted).toBe(1);
    expect(audits()[0].detail).toMatchObject({ mailed: true });
    expect(JOB.alarm.ended()).toBe(true);
  });
});

describe('an email SES refuses (the address, or our own sender)', () => {
  test.each([['alarm', 'VaultAlarmMailsRefused'], ['deletion', 'VaultAlarmMailsRefused'], ['name', 'NameChangeMailsRefused']] as const)(
    '%s: pending without an error, counted, tried by every check; it goes out when SES takes it again', async (k, metric) => {
      db.write('vaults', ROW[k]());
      sesError = () => named('MessageRejected');
      expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
      now = NOW + 31 * 60;
      expect(await check(k)).toEqual({ found: 1, settled: 0, waiting: 1 });
      expect(vault()).toEqual(ROW[k]());
      expect(db.item('vaults', 'user#g1')).toBeDefined();
      expect(logged(metric)).toEqual([1, 1]);
      sesError = () => null;
      now = NOW + 23 * 3600;
      expect(await check(k)).toEqual({ found: 1, settled: 1, waiting: 0 });
      expect(JOB[k].ended()).toBe(true);
      expect(accepted).toBe(1);
    });

  test('a deletion whose notice is refused for a day: given up and audited, and the rows go', async () => {
    db.write('vaults', deletion());
    sesError = () => named('MessageRejected');
    await ok('deletion');
    now = NOW + 86_399;
    await check('deletion');
    expect(vault()).toEqual(deletion());
    now = NOW + 86_400;
    expect(await check('deletion')).toEqual({ found: 1, settled: 1, waiting: 0 });
    expect(vault()).toBeUndefined();
    expect(db.item('vaults', 'user#g1')).toBeUndefined();
    expect(audits().map((a) => a.detail)).toEqual([expect.objectContaining({ mailed: false, reason: 'rejected' })]);
  });
});

describe('the host\'s lease renewals of a pending row', () => {
  test.each(['alarm', 'deletion', 'name'] as const)('%s: from 10 minutes on they start no work; the check does it', async (k) => {
    db.write('vaults', ROW[k]());
    sesError = () => named('ThrottlingException');
    await ok(k);
    const tried = mails();
    for (now = NOW + 600; now < NOW + 1500; now += 60) {
      db.write('vaults', ROW[k]({ lease: now }));
      expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
    }
    expect(mails()).toBe(tried);
    db.calls.length = 0;
    expect(await JOB[k].job.processRecord(record(ROW[k]()))).toBe('left_to_check');
    // An alarm is owed again (no change if it is): nothing else is written.
    expect(db.calls.filter((c) => c.op !== 'get').map((c) => c.input.UpdateExpression)).toEqual(k === 'name' ? [] : ['SET #e = if_not_exists(#e, :v)']);
    sesError = () => null;
    expect(await check(k)).toMatchObject({ settled: 1 });
    expect(accepted).toBe(1);
  });
});

describe('the daily limit counts sent emails', () => {
  const dayKey = (d = NOW) => `vault-alarm-mail#${VID}#${d - (d % 86_400)}`;

  test('an alarm counts once, also when its count is written twice (the SDK repeats a write whose answer was lost)', async () => {
    db.before = (c) => {
      if (c.op === 'update' && c.table === 'rl' && c.input.Key.key === dayKey()) {
        db.before = () => undefined;
        db.seed('rl', { key: dayKey(), ids: new Set([AID]) }); // the first try, applied
      }
    };
    db.write('vaults', clone());
    await ok('alarm');
    expect(db.item('rl', dayKey())!.ids.size).toBe(1);
  });

  test('the day is chosen once: an email sent across midnight counts on the day it was checked against', async () => {
    const late = NOW - (NOW % 86_400) + 86_399;
    now = late;
    db.write('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: late } }));
    ses.on(SendEmailCommand).callsFake(() => { accepted++; now = late + 2; return {}; });
    await ok('alarm');
    expect(db.item('rl', dayKey(late))!.ids.size).toBe(1);
    expect(db.item('rl', dayKey(late + 2))).toBeUndefined();
  });


  const send = async (n: number) => {
    const id = AID.slice(0, 25) + 'ABCDEFGH'[n];
    db.write('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: id, at: NOW } }));
    return ok('alarm');
  };
  test('failed tries do not use it up', async () => {
    sesError = () => named('ThrottlingException');
    await send(0);
    await send(1);
    expect(mails()).toBe(8);
    sesError = () => null;
    for (let i = 2; i < 8; i++) await send(i);
    expect(accepted).toBe(alarms.MAX_MAILS_PER_DAY);
    expect(vault()!.alarm).toMatchObject({ handled_at: NOW });
    expect(vault()!.alarm.emailed_at).toBeUndefined();
    expect([...db.tables.get('audit')!.values()].filter((a) => a.detail.reason === 'rate_limited')).toHaveLength(2);
  });
});

describe('a row without its member finishes (no empty `subject` in the audit index)', () => {
  test.each([
    ['an alarm', 'alarm', clone({ user_guid: undefined }), 'no_member'],
    ['a deletion', 'deletion', deletion({ user_guid: undefined }), 'no_member'],
    ['a name change', 'name', change({ user_guid: undefined }), 'account'],
  ] as const)('%s', async (_n, k, row, reason) => {
    db.write('vaults', row);
    expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
    expect(vault()?.[JOB[k].mark]).toBeUndefined();
    const [a] = [...db.tables.get('audit')!.values()];
    expect(a).not.toHaveProperty('subject');
    expect(a.detail).toMatchObject({ vault_id: VID, reason });
  });
});

describe('the deletion notice', () => {
  test('the pointer goes before the row, so a failed pointer delete is retried', async () => {
    db.write('vaults', deletion());
    await ok('deletion');
    expect(db.calls.filter((c) => c.op === 'delete' && c.table === 'vaults').map((c) => c.input.Key.vault_id)).toEqual(['user#g1', VID]);
    expect(db.item('requests', `vdeleted#${VID}`)).toBeDefined();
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

  test('a follow-up that fails past the stream\'s retries: the check removes the row, and counts it while it cannot', async () => {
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
    expect(accepted).toBe(0);
  });

  test('a deletion notice recorded before, still owed: the check settles it in one pass, without mailing it', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0); // the owed item first
    db.seed('vaults', deletion());
    db.seed('requests', { request_id: `vdeleted#${VID}`, vault_id: VID, keys: [], deleted_at: NOW, cause: 'vault', expires_at: NOW + 1000 });
    db.seed('rl', { key: 'vault-alarm-owed', [`${VID}#${AID}`]: { vault_id: VID, user_guid: 'g1', alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW } } });
    now = NOW + 11 * 60;
    expect(await check('deletion')).toMatchObject({ found: 1, settled: 1 });
    expect(vault()).toBeUndefined();
    expect(db.item('rl', 'vault-alarm-owed')).not.toHaveProperty(`${VID}#${AID}`);
    expect(accepted).toBe(0);
  });

  test('a handled row the job cannot remove (an odd handled_at) is not called settled', async () => {
    db.seed('vaults', deletion({ alarm_pending: undefined, alarm: { kind: 'vault_deleted', alarm_id: AID, at: NOW, handled_at: 'x' } }));
    expect(await check('deletion')).toEqual({ found: 1, settled: 0, waiting: 1 });
    expect(vault()).toBeDefined();
  });

  test('the check leaves alone a deleted row whose sweep is pending, or whose notice is of another kind', async () => {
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
    expect(accepted).toBe(1);
  });
});

describe('the 15-minute check', () => {
  const other = (n: number) => String(n).repeat(32);

  test('only rows older than 10 minutes; every page; one that fails does not stop the others', async () => {
    db.pageSize = 2;
    const bad = other(1);
    db.seed('vaults', clone({ vault_id: bad, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    for (let n = 2; n <= 5; n++) db.seed('vaults', clone({ vault_id: other(n), alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 11 * 60 } }));
    db.seed('vaults', clone({ alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 9 * 60 } }));
    db.fail = at('update', 'vaults', bad);
    expect(await check('alarm')).toEqual({ found: 5, settled: 4, waiting: 0 }); // pending, not yet for 30 minutes
    expect(accepted).toBe(5);
    expect(vault()!.alarm_pending).toBe(true);
    expect(error).toHaveBeenCalledWith('vault alarm check: row failed', JSON.stringify({ vault_id: bad, error: 'ProvisionedThroughputExceededException' }));
    expect(logged('JobDone')).toEqual([1]);
  });

  /** The rows in the order the check reads them: the owed alarms, then the scan's segments, from `first` on. */
  const order = (ids: string[], first: number) => {
    const parts = [[], ...Array.from({ length: 8 }, (_, n) => ids.filter((id) => segmentOf(id, 8) === n))] as string[][];
    return [...parts.slice(first), ...parts.slice(0, first)].flat();
  };
  const ten = Array.from({ length: 10 }, (_, n) => other(n));
  const seedTen = () => { for (const id of ten) db.seed('vaults', clone({ vault_id: id, alarm: { kind: 'credential_clone', alarm_id: AID, at: NOW - 31 * 60 } })); };
  const settled = () => ten.filter((id) => !db.item('vaults', id)!.alarm_pending);

  test.each([0, 0.5, 0.99])('it starts at a random part (Math.random %s), and starts nothing after 75 seconds; the run still reports', async (r) => {
    seedTen();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Math, 'random').mockReturnValue(r);
    ses.on(SendEmailCommand).callsFake(() => { accepted++; now += 30; return {}; });
    const c = await check('alarm');
    // 0, 30, 60 s: three started; at 90 s no more.
    expect(c.settled).toBe(3);
    expect(settled().sort()).toEqual(order(ten, Math.floor(r * 9)).slice(0, 3).sort());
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
    // Parts read at 30 and 60 s and their rows worked; the third read ends at 90 s, past the time: its rows are not started.
    const read = order(ten, 0);
    const inParts = (n: number) => ten.filter((id) => segmentOf(id, 8) < n);
    expect(first.settled).toBe(inParts(2).length);
    // No part is read after the time: 3 reads, and the 5 parts left count as waiting.
    expect(db.calls.filter((c) => c.op === 'scan')).toHaveLength(3);
    expect(first.waiting).toBe(5 + inParts(3).length - inParts(2).length);
    expect(logged('JobDone')).toEqual([1]);
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const second = await check('alarm');
    expect(second.settled).toBeGreaterThan(0);
    expect(read.length).toBe(10);
  });

  test('a part whose time runs out after its first page: the second page is never read, and the part counts as waiting', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reads: number[] = [];
    const row = (n: number) => ({ vault_id: String(n), at: NOW - 3600 });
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

  test.each(['alarm', 'name'] as const)('%s: the scan names its attributes and only those; a failed scan writes no count and no finished line', async (k) => {
    await check(k);
    const scan = db.calls.find((c) => c.op === 'scan')!.input;
    expect(scan).toMatchObject({ Select: 'SPECIFIC_ATTRIBUTES', ProjectionExpression: k === 'alarm' ? 'vault_id, alarm, alarm_pending' : 'vault_id, name_change, name_change_pending' });
    // Every attribute the request names, its filter included, is one the role may name.
    const named = `${scan.ProjectionExpression} ${scan.FilterExpression}`.replace(/attribute_(not_)?exists|\b(AND|OR)\b|:\w+/g, ' ')
      .match(/#?\w+(\.\w+)*/g)!.map((a) => a.split('.')[0]).map((a) => scan.ExpressionAttributeNames?.[a] ?? a);
    const grant = VAULT_API_ACCESS[k === 'alarm' ? 'vault-alarms' : 'vault-names'].tables.find((t) => t.actions.includes('Scan'))!;
    expect([...new Set(named)].sort()).toEqual([...grant.attributes!].sort());
    expect(logged(JOB[k].metric)).toEqual([0]);
    expect(log.mock.calls.filter(([l]) => String(l).includes(JOB[k].done))).toHaveLength(1);
    log.mockClear();
    db.fail = (c) => c.op === 'scan';
    await expect(check(k)).rejects.toThrow('boom');
    expect(log).not.toHaveBeenCalled();
  });
});
