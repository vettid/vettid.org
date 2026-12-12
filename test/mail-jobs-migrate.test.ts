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
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const sqs = mockClient(SQSClient);
const V1 = 'a'.repeat(32);
const V2 = 'b'.repeat(32);
const A1 = '01JABCDEFGHJKMNPQRSTVWXYZ0';
const A2 = '01JABCDEFGHJKMNPQRSTVWXYZ1';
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
  });
  // Settled: mailed and audited before the deploy.
  db.seed('rl', { key: `vault-alarm-sent#${V2}#${A1}`, mailed: true, audited: true });
  // Mailed but not yet audited: queued again (the new worker records and audits it; one more email at most).
  db.seed('rl', { key: `vault-alarm-sent#${V1}#${A1}`, mailed: true });
  db.seed('members', { user_guid: 'g1', email: 'm@x.org', first_name: 'Grace', last_name: 'Hopper', name_changed_at: '2026-12-01T00:00:00.000Z',
    name_change_applied: { vault_id: V1, seq: 3, first_name: 'Ada', last_name: 'Lovelace', notice_pending: true } });
  db.seed('members', { user_guid: 'g2', email: 'n@x.org', first_name: 'Joan', last_name: 'Clarke',
    name_change_applied: { vault_id: V2, seq: 1, first_name: 'J', last_name: 'C', audited_at: 'x' } });
});
afterEach(() => jest.restoreAllMocks());

test('a dry run counts and writes nothing', async () => {
  const r = await migrate(false);
  expect(r).toEqual({ alarms: { found: 3, settled: 1, queued: 2, failed: 0, removed: false }, names: { found: 1, queued: 1, busy: 0, failed: 0 } });
  expect(queued).toEqual([]);
  expect(db.calls.filter((c) => c.op !== 'get' && c.op !== 'scan')).toEqual([]);
});

test('--apply: the unsettled alarms queued, the item removed; the name change audited, queued, its marker gone', async () => {
  const r = await migrate(true);
  expect(r).toEqual({ alarms: { found: 3, settled: 1, queued: 2, failed: 0, removed: true }, names: { found: 1, queued: 1, busy: 0, failed: 0 } });
  expect(queued.filter((m) => m.type === 'vault_alarm').map((m) => [m.vault_id, m.alarm_id, m.kind, m.at, m.user_guid]).sort()).toEqual([
    [V1, A1, 'credential_clone', 1_790_000_000, 'g1'],
    [V2, A2, 'vault_deleted', 1_790_000_100, 'g2'],
  ]);
  expect(queued.filter((m) => m.type === 'name_change')).toEqual([expect.objectContaining({ vault_id: V1, user_guid: 'g1', seq: 3, changed_at: '2026-12-01T00:00:00.000Z' })]);
  expect(db.item('rl', OWED_KEY)).toBeUndefined();
  expect(db.item('members', 'g1')!.name_change_applied).not.toHaveProperty('notice_pending');
  expect([...db.tables.get('audit')!.values()].map((a) => [a.action, a.subject])).toEqual([['member.name_change', 'g1']]);
  expect(db.item('rl', 'vault-name-lock#g1')).toBeUndefined(); // released
  // Messages carry no address and no name.
  expect(JSON.stringify(queued)).not.toMatch(/@|Grace|Hopper|Ada|Lovelace/);
});

test('a failed queueing keeps the owed item (a second run queues what is left; the worker sends each once)', async () => {
  let n = 0;
  sqs.on(SendMessageCommand).callsFake((i) => { if (++n === 1) throw Object.assign(new Error('x'), { name: 'ServiceUnavailable' }); queued.push(JSON.parse(i.MessageBody)); return {}; });
  const r = await migrate(true);
  expect(r.alarms).toMatchObject({ queued: 1, failed: 1, removed: false });
  expect(db.item('rl', OWED_KEY)).toBeDefined();
  expect(error).toHaveBeenCalledWith('mail not queued', expect.stringContaining('ServiceUnavailable'));
});

test('a member held by a running names job is counted busy, not queued, and its marker stays', async () => {
  db.seed('rl', { key: 'vault-name-lock#g1', owner: 'other', expires_at: Math.floor(Date.now() / 1000) + 100 });
  const r = await migrate(true);
  expect(r.names).toEqual({ found: 1, queued: 0, busy: 1, failed: 0 });
  expect(db.item('members', 'g1')!.name_change_applied.notice_pending).toBe(true);
});
