/** scripts/ops/mail-jobs-migrate.ts: staging's owed alarms and unqueued name changes, onto the mail-jobs queue. */
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { FakeDdb } from './lambda/ddb-fake';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_RATELIMITS: 'rl', TABLE_VAULTS: 'vaults',
  MAIL_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/vettid-org-staging-mail-jobs',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { migrate, OWED_KEY } = require('../scripts/ops/mail-jobs-migrate');
const { auditAt, auditKey } = require('../lambda/shared/mail-queue');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const sqs = mockClient(SQSClient);
const V1 = 'a'.repeat(32);
const V2 = 'b'.repeat(32);
const A1 = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const A2 = '01JABCDEFGHJKMNPQRSTVWXYZ1';
const A3 = '01JABCDEFGHJKMNPQRSTVWXYZ2';
const A4 = '01JABCDEFGHJKMNPQRSTVWXYZ3';
const A5 = '01JABCDEFGHJKMNPQRSTVWXYZ4';
let db: FakeDdb;
let queued: any[];
let error: jest.SpyInstance;

beforeEach(() => {
  ddb.reset(); sqs.reset();
  db = new FakeDdb({ members: 'user_guid', audit: 'ts_id', rl: 'key', vaults: 'vault_id' }, 'vaults');
  db.install(ddb);
  queued = [];
  sqs.on(SendMessageCommand).callsFake((i) => { queued.push(JSON.parse(i.MessageBody)); return {}; });
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  db.seed('rl', {
    key: OWED_KEY,
    [`${V1}#${A1}`]: { vault_id: V1, user_guid: 'g1', alarm: { kind: 'credential_clone', alarm_id: A1, at: 1_790_000_000 } },
    [`${V2}#${A2}`]: { vault_id: V2, user_guid: 'g2', alarm: { kind: 'vault_deleted', alarm_id: A2, at: 1_790_000_100 } },
    [`${V2}#${A1}`]: { vault_id: V2, user_guid: 'g2', alarm: { kind: 'credential_clone', alarm_id: A1, at: 1_789_000_000 } },
    // The old writer kept an outcome it could not record elsewhere on the entry itself.
    [`${V1}#${A3}`]: { vault_id: V1, user_guid: 'g1', alarm: { kind: 'credential_clone', alarm_id: A3, at: 1_790_000_200 }, done: { mailed: false, reason: 'rate_limited' } },
  });
  // Mailed and audited before the deploy.
  db.seed('rl', { key: `vault-alarm-sent#${V2}#${A1}`, mailed: true, audited: true, expires_at: 4_000_000_000 });
  // Mailed but not yet audited: still mailed, so not mailed again.
  db.seed('rl', { key: `vault-alarm-sent#${V1}#${A1}`, mailed: true });
  // Suppressed by hand (the old RUNBOOK), with no owed entry any more.
  db.seed('rl', { key: `vault-alarm-sent#${V1}#${A4}`, mailed: false, reason: 'suppressed', audited: true });
  db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Grace', last_name: 'Hopper', name_changed_at: '2026-12-01T00:00:00.000Z',
    name_change_applied: { vault_id: V1, seq: 3, first_name: 'Ada', last_name: 'Lovelace', notice_pending: true }, name_notice_pending: 'y', name_notice_at: 5 });
  db.seed('members', { user_guid: 'g2', email: 'n@x.org', first_name: 'Joan', last_name: 'Clarke',
    name_change_applied: { vault_id: V2, seq: 1, first_name: 'J', last_name: 'C', audited_at: 'x' } });
});
afterEach(() => jest.restoreAllMocks());

/** One delivery of a message to the mail-jobs worker (its DynamoDB calls go to the same fake). */
const deliver = async (m: Record<string, unknown>) => {
  const { handler } = require('../lambda/jobs/mail-jobs'); // eslint-disable-line @typescript-eslint/no-require-imports
  return handler({ Records: [{ messageId: 'm1', receiptHandle: 'r1', body: JSON.stringify(m), attributes: { ApproximateReceiveCount: '1', SentTimestamp: String(Date.now()) } }] });
};
const record = (v: string, a: string) => db.item('rl', `mail-sent#vault_alarm#${v}#${a}`);

test('a dry run counts and writes nothing', async () => {
  const r = await migrate(false);
  expect(r).toEqual({
    records: { found: 3, written: 0, failed: 0 },
    alarms: { found: 4, settled: 3, queued: 1, failed: 0, removed: 0 },
    names: { found: 1, queued: 1, busy: 0, failed: 0 },
  });
  expect(queued).toEqual([]);
  expect(db.calls.filter((c) => c.op !== 'get' && c.op !== 'scan')).toEqual([]);
});

test('a dry run writes nothing, however often it runs: not even the audit entry an old outcome lacks', async () => {
  // The worker's record of an outcome, done and not audited: an applied run would audit it.
  db.seed('rl', { key: `mail-sent#vault_alarm#${V2}#${A1}`, state: 'done', mailed: true });
  for (let k = 0; k < 2; k++) await migrate(false);
  expect(queued).toEqual([]);
  expect(db.calls.filter((c) => c.op !== 'get' && c.op !== 'scan')).toEqual([]);
  expect(db.tables.get('audit')!.size).toBe(0);
});

test('an old outcome is audited with what the owed entry knows of its alarm: the member and the kind', async () => {
  await migrate(true);
  const entry = [...db.tables.get('audit')!.values()].find((a) => a.action === 'vault.alarm_email' && a.detail.alarm_id === A1 && a.detail.vault_id === V1)!;
  expect(entry).toMatchObject({ subject: 'g1', detail: { kind: 'credential_clone', mailed: true } });
  // With no owed entry for it, the kind is unknown and there is no member.
  db.seed('rl', { key: `vault-alarm-sent#${V2}#${A3}`, mailed: false, reason: 'rate_limited' });
  await migrate(true);
  const lone = [...db.tables.get('audit')!.values()].find((a) => a.detail.alarm_id === A3 && a.detail.vault_id === V2)!;
  expect(lone.subject).toBeUndefined();
  expect(lone.detail.kind).toBe('unknown');
});

test('--apply: every old outcome becomes the worker\'s record first; only an alarm with none is queued; the carried entries are removed one by one', async () => {
  const r = await migrate(true);
  expect(r).toEqual({
    records: { found: 3, written: 3, failed: 0 },
    alarms: { found: 4, settled: 3, queued: 1, failed: 0, removed: 4 },
    names: { found: 1, queued: 1, busy: 0, failed: 0 },
  });
  const full = Math.floor(Date.now() / 1000) + 30 * 86_400;
  for (const [v, a] of [[V2, A1], [V1, A1], [V1, A4], [V1, A3]]) expect(Math.abs(record(v, a)!.expires_at - full)).toBeLessThan(120); // the full 30 days from now, not the old expiry
  expect(record(V2, A1)).toMatchObject({ state: 'done', mailed: true, audited: true });
  expect(record(V1, A1)).toMatchObject({ state: 'done', mailed: true, audited: true }); // mailed with no audit: audited now
  expect(record(V1, A4)).toMatchObject({ state: 'done', mailed: false, reason: 'suppressed', audited: true });
  expect(record(V1, A3)).toMatchObject({ state: 'done', mailed: false, reason: 'rate_limited' }); // the entry's own outcome
  expect(queued.filter((m) => m.type === 'vault_alarm').map((m) => [m.vault_id, m.alarm_id, m.kind, m.at, m.user_guid])).toEqual([
    [V2, A2, 'vault_deleted', 1_790_000_100, 'g2'],
  ]);
  expect(queued.filter((m) => m.type === 'name_change')).toEqual([expect.objectContaining({ vault_id: V1, user_guid: 'g1', seq: 3, changed_at: '2026-12-01T00:00:00.000Z' })]);
  expect(Object.keys(db.item('rl', OWED_KEY)!)).toEqual(['key']); // every entry carried over is gone
  expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  expect(db.item('members', 'g1')).not.toHaveProperty('name_notice_pending');
  // The outcomes that had no audit entry get one (no email): the mailed one under its `#mailed` key, the not-mailed one under its own.
  const entries = [...db.tables.get('audit')!.values()];
  expect(entries.filter((a) => a.action === 'member.name_change').map((a) => a.subject)).toEqual(['g1']);
  expect(entries.filter((a) => a.action === 'vault.alarm_email').map((a) => [a.ts_id.split('#').slice(1).join('#'), a.detail.mailed, a.detail.reason]).sort()).toEqual([
    [`mail#vault_alarm#${V1}#${A1}#mailed`, true, undefined],
    [`mail#vault_alarm#${V1}#${A3}`, false, 'rate_limited'],
  ]);
  expect(db.item('rl', 'vault-name-lock#g1')).toBeUndefined(); // released
  // Messages carry no address and no name.
  expect(JSON.stringify(queued)).not.toMatch(/@|Grace|Hopper|Ada|Lovelace/);
});

test('a second run changes nothing: no record is overwritten, nothing is queued twice', async () => {
  await migrate(true);
  const before = JSON.stringify([...db.tables.get('rl')!.entries()]);
  queued.length = 0;
  const r = await migrate(true);
  expect(r).toMatchObject({ alarms: { found: 0, queued: 0 }, records: { found: 3, written: 3 } });
  expect(queued).toEqual([]);
  expect(JSON.stringify([...db.tables.get('rl')!.entries()])).toBe(before);
});

test('the audit entries of a second run are not written again', async () => {
  await migrate(true);
  const n = db.tables.get('audit')!.size;
  await migrate(true);
  expect(db.tables.get('audit')!.size).toBe(n);
});

test('an outcome whose audit cannot be written is not removed from the owed item', async () => {
  db.fail = (c) => c.op === 'put' && c.table === 'audit' && JSON.stringify(c.input).includes(A3);
  const r = await migrate(true);
  expect(r.alarms.failed).toBe(1);
  expect(db.item('rl', OWED_KEY)![`${V1}#${A3}`]).toBeDefined();
});

test('an old outcome whose audit failed is tracked as failed: its owed entry stays whole and is not queued; a rerun finishes it with the known member and kind', async () => {
  const seeded = structuredClone(db.item('rl', OWED_KEY)![`${V1}#${A1}`]);
  let fails = 1;
  db.fail = (c) => c.op === 'put' && c.table === 'audit' && JSON.stringify(c.input).includes(V1) && JSON.stringify(c.input).includes(A1) && fails-- > 0;
  const r = await migrate(true);
  expect(r.records.failed).toBe(1);
  expect(r.alarms.failed).toBe(1);
  // Mailed before the deploy: never queued, even with its audit missing.
  expect(queued.filter((m) => m.vault_id === V1 && m.alarm_id === A1)).toEqual([]);
  expect(db.item('rl', OWED_KEY)![`${V1}#${A1}`]).toEqual(seeded);
  expect(error).toHaveBeenCalledWith('outcome not audited', expect.stringContaining(A1));
  const again = await migrate(true);
  expect(again.records.failed).toBe(0);
  expect(again.alarms.failed).toBe(0);
  expect(queued.filter((m) => m.vault_id === V1 && m.alarm_id === A1)).toEqual([]);
  expect(db.item('rl', OWED_KEY)![`${V1}#${A1}`]).toBeUndefined();
  const entry = [...db.tables.get('audit')!.values()].find((a) => a.action === 'vault.alarm_email' && a.detail.alarm_id === A1 && a.detail.vault_id === V1)!;
  expect(entry).toMatchObject({ subject: 'g1', detail: { kind: 'credential_clone', mailed: true } });
  expect(record(V1, A1)).toMatchObject({ state: 'done', mailed: true, audited: true });
});

test('a carried suppression gets its own audit entry (the worker\'s key choice): an occupied not-mailed key does not swallow it, and a rerun writes nothing twice', async () => {
  const m = { v: 1, type: 'vault_alarm', vault_id: V2, kind: 'unknown', alarm_id: A3, at: null, enqueued_at: '' } as const;
  const plain = `${auditAt(m)}#${auditKey(m)}`;
  db.seed('audit', { ts_id: plain, action: 'vault.alarm_email', detail: { vault_id: V2, alarm_id: A3, mailed: false, reason: 'rate_limited' } });
  db.seed('rl', { key: `vault-alarm-sent#${V2}#${A3}`, mailed: false, reason: 'suppressed' });
  for (let k = 0; k < 2; k++) await migrate(true);
  const entries = [...db.tables.get('audit')!.values()].filter((a) => a.detail.vault_id === V2 && a.detail.alarm_id === A3);
  expect(entries.map((a) => [a.ts_id, a.detail.reason]).sort()).toEqual([[plain, 'rate_limited'], [`${plain}#suppressed`, 'suppressed']].sort());
  expect(record(V2, A3)).toMatchObject({ state: 'done', reason: 'suppressed', audited: true });
});

test('a destination already in the worker\'s format (a suppression by hand) is left to the worker: no migration audit, not marked audited; the worker writes one #suppressed entry', async () => {
  // An old outcome not audited, and the worker's record of the same alarm: suppressed by hand (the RUNBOOK's update), no reason.
  db.seed('rl', { key: `vault-alarm-sent#${V2}#${A3}`, mailed: false, reason: 'rate_limited' });
  db.seed('rl', { key: `mail-sent#vault_alarm#${V2}#${A3}`, state: 'done', suppressed: true, done_at: 'x', expires_at: 4_000_000_000 });
  for (let k = 0; k < 2; k++) {
    const r = await migrate(true);
    expect(r.records.failed).toBe(0);
  }
  const mine = () => [...db.tables.get('audit')!.values()].filter((a) => a.detail.vault_id === V2 && a.detail.alarm_id === A3);
  expect(mine()).toEqual([]);
  expect(record(V2, A3)).not.toHaveProperty('audited');
  expect(record(V2, A3)).not.toHaveProperty('mailed');
  // One worker delivery: its own audit entry.
  await deliver({ v: 1, type: 'vault_alarm', vault_id: V2, user_guid: 'g2', kind: 'credential_clone', alarm_id: A3, at: null, enqueued_at: new Date().toISOString() });
  const entries = mine();
  expect(entries.map((a) => [a.ts_id.endsWith('#suppressed'), a.detail.reason, 'mailed' in a.detail])).toEqual([[true, 'suppressed', true]]);
  expect(record(V2, A3)).toMatchObject({ audited: true });
});

test('a record the worker has already written is not touched', async () => {
  db.seed('rl', { key: `mail-sent#vault_alarm#${V1}#${A1}`, state: 'done', mailed: false, reason: 'suppressed', audited: true });
  await migrate(true);
  expect(record(V1, A1)).toMatchObject({ mailed: false, reason: 'suppressed' });
});

test('a failed queueing keeps its entry, and only that one (a second run queues what is left; the worker sends each once)', async () => {
  let n = 0;
  sqs.on(SendMessageCommand).callsFake((i) => { if (++n === 1) throw Object.assign(new Error('x'), { name: 'ServiceUnavailable' }); queued.push(JSON.parse(i.MessageBody)); return {}; });
  const r = await migrate(true);
  expect(r.alarms).toMatchObject({ queued: 0, failed: 1, removed: 3 });
  expect(Object.keys(db.item('rl', OWED_KEY)!).sort()).toEqual(['key', `${V2}#${A2}`].sort());
  expect(error).toHaveBeenCalledWith('mail not queued', expect.stringContaining('ServiceUnavailable'));
  const again = await migrate(true);
  expect(again.alarms).toMatchObject({ queued: 1, failed: 0, removed: 1 });
  expect(Object.keys(db.item('rl', OWED_KEY)!)).toEqual(['key']);
});

test('an entry is removed only while it is still that alarm', async () => {
  db.before = (c) => {
    if (c.op === 'update' && c.table === 'rl' && c.input.Key.key === OWED_KEY) {
      const item = db.item('rl', OWED_KEY)!;
      // A newer alarm took the entry's place (same name, another alarm id).
      item[`${V2}#${A2}`] = { ...item[`${V2}#${A2}`], alarm: { kind: 'credential_clone', alarm_id: A5, at: 1 } };
    }
  };
  await migrate(true);
  expect(db.item('rl', OWED_KEY)![`${V2}#${A2}`].alarm.alarm_id).toBe(A5);
});

test('an outcome that cannot be written is not queued over and its entry stays', async () => {
  db.fail = (c) => c.op === 'update' && JSON.stringify(c.input).includes(`mail-sent#vault_alarm#${V1}#${A3}`);
  const r = await migrate(true);
  expect(r.alarms).toMatchObject({ failed: 1 });
  expect(queued.filter((m) => m.alarm_id === A3)).toEqual([]);
  expect(db.item('rl', OWED_KEY)![`${V1}#${A3}`]).toBeDefined();
});

test('an entry whose ids are not ids (a vault id, an alarm id, a user guid) is left alone and counted', async () => {
  db.seed('rl', { ...db.item('rl', OWED_KEY)!, bad1: { vault_id: 'x', alarm: { alarm_id: A2 } }, bad2: { vault_id: V1, user_guid: 'a b\n', alarm: { alarm_id: A2, kind: 'credential_clone' } } });
  const r = await migrate(true);
  expect(r.alarms.failed).toBe(2);
  expect(Object.keys(db.item('rl', OWED_KEY)!).sort()).toEqual(['bad1', 'bad2', 'key']);
  expect(queued.filter((m) => m.user_guid === 'a b\n')).toEqual([]);
});

test('a member held by a running names job is counted busy, not queued, and its marker stays', async () => {
  db.seed('rl', { key: 'vault-name-lock#g1', owner: 'other', expires_at: Math.floor(Date.now() / 1000) + 100 });
  const r = await migrate(true);
  expect(r.names).toEqual({ found: 1, queued: 0, busy: 1, failed: 0 });
  expect(db.item('members', 'g1')!.name_change_applied.notice_pending).toBe(true);
});
