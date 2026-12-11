/**
 * Each scheduled task writes its finished-run line (lambda/shared/job-done.ts)
 * after a run that did its work, and not after one that failed: the alarms on
 * a missing line (lib/constructs/job-alarms.ts) see nothing else.
 */
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, GetCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_SUBSCRIPTIONS: 'subs', TABLE_AUDIT: 'audit', TABLE_MAILING_LIST: 'list', TABLE_VAULTS: 'vaults', TABLE_RATELIMITS: 'rl',
  TABLE_VAULT_INSTANCES: 'instances', TABLE_VAULT_RELEASES: 'releases', TABLE_VAULT_REQUESTS: 'requests',
  VAULT_QUEUE_URL_PREFIX: 'https://sqs.us-east-1.amazonaws.com/123456789012/vettid-org-vault-control-',
  MEMBER_POOL_ID: 'pool', SENDER_EMAIL: 'no-reply@vettid.org', ADMIN_EMAIL: 'admin@vettid.org', ACCOUNT_HOST: 'account.vettid.org',
  VAULT_SERVICE_PARAM: '/vettid-org/prod/switch/vault-service', RELEASE_LOG_URL: 'https://vettid.org/security/releases/',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const cleanup = require('../../lambda/jobs/cleanup').handler;
const verifications = require('../../lambda/jobs/verifications').handler;
const attempts = require('../../lambda/jobs/vault-attempts').handler;
const notices = require('../../lambda/jobs/vault-notices').handler;
const vaultAlarms = require('../../lambda/jobs/vault-alarms').handler;
const vaultNames = require('../../lambda/jobs/vault-names').handler;
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ssm = mockClient(SSMClient);
let logged: string[];
const done = () => logged.flatMap((l) => { try { const j = JSON.parse(l); return j.JobDone === 1 ? [j.Job] : []; } catch { return []; } });
const denied = () => Object.assign(new Error('x'), { name: 'AccessDeniedException' });

beforeEach(() => {
  ddb.reset(); ssm.reset();
  ddb.on(QueryCommand).resolves({ Items: [] });
  ddb.on(ScanCommand).resolves({ Items: [] });
  ddb.on(GetCommand).resolves({});
  ssm.on(GetParameterCommand).rejects(Object.assign(new Error('nf'), { name: 'ParameterNotFound' }));
  logged = [];
  jest.spyOn(console, 'log').mockImplementation((l) => { logged.push(String(l)); });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({ releases: [] }), { status: 200 }));
});
afterEach(() => jest.restoreAllMocks());

const tasks: [string, () => Promise<unknown>][] = [
  ['verifications', () => verifications()],
  ['cleanup-daily', () => cleanup()],
  ['cleanup-requests', () => cleanup({ task: 'requests' })],
  ['cleanup-start-over', () => cleanup({ task: 'start_over' })],
  ['vault-attempts', () => attempts()],
  ['vault-notices', () => notices()],
  ['vault-alarms-waiting', () => vaultAlarms({ task: 'waiting' })],
  ['vault-names-waiting', () => vaultNames({ task: 'waiting' })],
];

test.each(tasks)('%s: one line, last, and only its own name', async (job, run) => {
  await run();
  expect(done()).toEqual([job]);
  expect(logged.at(-1)).toContain('"JobDone":1');
});

test.each(tasks)('%s: a run refused by DynamoDB writes no line', async (_job, run) => {
  ddb.on(QueryCommand).rejects(denied());
  ddb.on(ScanCommand).rejects(denied());
  ddb.on(GetCommand).rejects(denied());
  await run().catch(() => undefined);
  expect(done()).toEqual([]);
});

test('vault-attempts: no line when only the sweep of cancels fails', async () => {
  ddb.on(ScanCommand).callsFake((i) => {
    if (String(i.FilterExpression).includes('cancelled_recovery_id')) throw denied();
    return { Items: [] };
  });
  await expect(attempts()).rejects.toThrow();
  expect(done()).toEqual([]);
});

test('cleanup-start-over: no line when only the sweep of stopped deletions fails', async () => {
  ddb.on(ScanCommand).callsFake((i) => {
    if (i.FilterExpression === 'attribute_exists(deleting_at) AND #s <> :d') throw denied();
    return { Items: [] };
  });
  await cleanup({ task: 'start_over' });
  expect(done()).toEqual([]);
});

test('vault-notices: no line when the release log cannot be read; a log not published yet is fine', async () => {
  jest.mocked(global.fetch).mockResolvedValue(new Response('', { status: 503 }));
  await notices();
  expect(done()).toEqual([]);
  jest.mocked(global.fetch).mockResolvedValue(new Response('', { status: 404 }));
  await notices();
  expect(done()).toEqual(['vault-notices']);
});

test('vault-attempts: writes how many cancel notices failed', async () => {
  await attempts();
  const m = logged.map((l) => JSON.parse(l)).find((l) => 'RecoveryCancelNoticeFailures' in l);
  expect(m.RecoveryCancelNoticeFailures).toBe(0);
  expect(m._aws.CloudWatchMetrics[0].Metrics.map((x: { Name: string }) => x.Name)).toContain('RecoveryCancelNoticeFailures');
});
