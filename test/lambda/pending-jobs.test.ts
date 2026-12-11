import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { Call, FakeDdb, boom, drive, record } from './ddb-fake';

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
    ['alarm', at('put', 'rl', 'vault-alarm-sent#'), at('update', 'vaults'), 3],
    ['deletion', at('put', 'rl', 'vault-alarm-sent#'), at('delete', 'vaults'), 4],
    ['name', at('update', 'members', 'mailed_at'), at('update', 'vaults'), 4],
  ] as const)('the record that the email went (%s): alone it costs nothing; with the last write it costs one email per run', async (k, rec, last, emails) => {
    db.write('vaults', ROW[k]());
    db.fail = rec;
    expect(await ok(k)).toEqual({ runs: 1, gaveUp: 0 });
    expect(JOB[k].ended()).toBe(true);
    expect(accepted).toBe(1);

    accepted = 0;
    db.seed('members', { ...db.item('members', 'g1'), first_name: 'Ada', last_name: 'Lovelace', name_changed_at: undefined, name_change_applied: undefined });
    db.seed('vaults', { vault_id: 'user#g1', current_vault_id: VID });
    db.write('vaults', ROW[k]());
    db.fail = (c) => rec(c) || last(c);
    expect(await ok(k)).toEqual({ runs: 4, gaveUp: 1 });
    expect(accepted).toBe(emails); // at least once, on purpose; bounded by the stream's retries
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
  const key = { alarm: `vault-alarm-lock#${VID}#${AID}`, deletion: `vault-alarm-lock#${VID}#${AID}`, name: `vault-name-lock#${VID}#1` };

  test.each(['alarm', 'deletion', 'name'] as const)('%s: a second run while the first is sending sends nothing and leaves the row', async (k) => {
    db.seed('vaults', ROW[k]());
    let inner: unknown;
    let go!: () => void;
    ses.on(SendEmailCommand).callsFake(async () => { accepted++; await new Promise<void>((r) => { go = r; }); return {}; });
    const first = JOB[k].job.processRecord(record(ROW[k]()));
    while (!go) await new Promise((r) => setImmediate(r));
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

  test('it outlasts the functions', () => expect(pending.LOCK_SECONDS).toBeGreaterThan(pending.PENDING_JOB_TIMEOUT_S));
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

describe('the daily limit counts sent emails', () => {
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
    expect(logged(JOB[k].metric)).toEqual([0]);
    expect(log.mock.calls.filter(([l]) => String(l).includes(JOB[k].done))).toHaveLength(1);
    log.mockClear();
    db.fail = (c) => c.op === 'scan';
    await expect(check(k)).rejects.toThrow('boom');
    expect(log).not.toHaveBeenCalled();
  });
});
