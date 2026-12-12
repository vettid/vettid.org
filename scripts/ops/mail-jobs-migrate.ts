/**
 * Staging, once, right after the first deploy of the mail-jobs queue
 * (docs/MAIL-JOBS-QUEUE.md §11; RUNBOOK "Background jobs"): what the vault
 * jobs before it kept owed is queued for the mail-jobs worker.
 *
 *   npx ts-node --transpile-only --prefer-ts-exts scripts/ops/mail-jobs-migrate.ts [--profile P]
 *       DRY RUN (the default): counts only. Queues nothing, writes nothing.
 *   ... --apply
 *       1. every alarm the item `vault-alarm-owed` (ratelimits table) still
 *          holds is queued, except one whose `vault-alarm-sent#` record says
 *          audited (settled); then the item is removed, only if every
 *          queueing succeeded;
 *       2. every member whose `name_change_applied.notice_pending` is set
 *          (also "given_up") gets its change audited if it was not, and its
 *          email queued, by the vault-names job's own code (under its lock);
 *          the marker then goes.
 *       The worker sends each email once, so a second run queues nothing
 *       that is sent twice.
 *
 * Staging only: production has no vaults. Prints counts and vault ids,
 * never an address or a name. Refuses to run against an account that is not
 * staging's.
 */
import { execFileSync } from 'node:child_process';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import type { MailMessage } from '../../lambda/shared/mail-queue';

const REGION = 'us-east-1';
const STAGING = { account: '347272280361', profile: 'vault-staging', prefix: 'vettid-org-staging' } as const;
export const OWED_KEY = 'vault-alarm-owed';

interface Owed { vault_id?: unknown; user_guid?: unknown; alarm?: { kind?: unknown; alarm_id?: unknown; at?: unknown } }
export interface Result { alarms: { found: number; settled: number; queued: number; failed: number; removed: boolean }; names: { found: number; queued: number; busy: number; failed: number } }

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const ALARM_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** The work, with the environment set (TABLE_*, MAIL_QUEUE_URL). Exported for tests. */
export async function migrate(apply: boolean, ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }))): Promise<Result> {
  // Required here: they read the environment when loaded.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { enqueueMail } = require('../../lambda/shared/mail-enqueue') as typeof import('../../lambda/shared/mail-enqueue');
  const { queuePending } = require('../../lambda/jobs/vault-names') as typeof import('../../lambda/jobs/vault-names');
  /* eslint-enable */
  const rl = process.env.TABLE_RATELIMITS!;
  const r: Result = { alarms: { found: 0, settled: 0, queued: 0, failed: 0, removed: false }, names: { found: 0, queued: 0, busy: 0, failed: 0 } };

  // 1. The owed alarms.
  const owed = (await ddb.send(new GetCommand({ TableName: rl, Key: { key: OWED_KEY }, ConsistentRead: true }))).Item;
  const entries = Object.entries(owed ?? {}).filter(([k]) => k !== 'key') as [string, Owed][];
  r.alarms.found = entries.length;
  for (const [entry, o] of entries) {
    const vaultId = o.vault_id;
    const alarmId = o.alarm?.alarm_id;
    if (typeof vaultId !== 'string' || !VAULT_ID_RE.test(vaultId) || typeof alarmId !== 'string' || !ALARM_ID_RE.test(alarmId)) {
      console.error('owed entry not readable', JSON.stringify({ entry: entry.slice(0, 80) }));
      r.alarms.failed++;
      continue;
    }
    const sent = (await ddb.send(new GetCommand({ TableName: rl, Key: { key: `vault-alarm-sent#${vaultId}#${alarmId}` }, ConsistentRead: true }))).Item;
    if (sent?.audited === true) {
      r.alarms.settled++;
      continue;
    }
    if (!apply) { r.alarms.queued++; continue; }
    const m: MailMessage = {
      v: 1,
      type: 'vault_alarm',
      vault_id: vaultId,
      ...(typeof o.user_guid === 'string' ? { user_guid: o.user_guid } : {}),
      kind: typeof o.alarm?.kind === 'string' ? o.alarm.kind : 'unknown',
      alarm_id: alarmId,
      at: typeof o.alarm?.at === 'number' ? o.alarm.at : null,
      enqueued_at: new Date().toISOString(),
    };
    try {
      await enqueueMail(m);
      r.alarms.queued++;
    } catch {
      r.alarms.failed++; // logged with its ids by enqueueMail
    }
  }
  if (apply && owed && r.alarms.failed === 0) {
    await ddb.send(new DeleteCommand({ TableName: rl, Key: { key: OWED_KEY } }));
    r.alarms.removed = true;
  }

  // 2. The applied name changes whose email was never queued.
  let start: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(new ScanCommand({
      TableName: process.env.TABLE_MEMBERS,
      ProjectionExpression: 'user_guid',
      FilterExpression: 'attribute_exists(name_change_applied.notice_pending)',
      ExclusiveStartKey: start,
    }));
    for (const { user_guid: guid } of page.Items ?? []) {
      r.names.found++;
      if (!apply) { r.names.queued++; continue; }
      try {
        if ((await queuePending(String(guid))) === 'busy') r.names.busy++;
        else r.names.queued++;
      } catch (e) {
        console.error('name change not queued', JSON.stringify({ error: (e as Error).name }));
        r.names.failed++;
      }
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return r;
}

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
}

async function main(): Promise<void> {
  const profile = flag('profile') ?? STAGING.profile;
  const apply = process.argv.includes('--apply');
  const account = execFileSync('aws', ['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text', '--profile', profile], { encoding: 'utf8' }).trim();
  if (account !== STAGING.account) throw new Error(`profile ${profile} is account ${account}, not staging's (${STAGING.account}): refusing`);
  Object.assign(process.env, {
    AWS_PROFILE: profile,
    AWS_REGION: REGION,
    TABLE_MEMBERS: `${STAGING.prefix}-members`,
    TABLE_AUDIT: `${STAGING.prefix}-audit`,
    TABLE_RATELIMITS: `${STAGING.prefix}-ratelimits`,
    MAIL_QUEUE_URL: `https://sqs.${REGION}.amazonaws.com/${STAGING.account}/${STAGING.prefix}-mail-jobs`,
  });
  const r = await migrate(apply);
  const verb = apply ? 'queued' : 'to queue';
  console.log(`owed alarms: ${r.alarms.found}; settled before (skipped): ${r.alarms.settled}; ${verb}: ${r.alarms.queued}; failed: ${r.alarms.failed}; item removed: ${r.alarms.removed}`);
  console.log(`name changes not queued: ${r.names.found}; ${verb}: ${r.names.queued}; busy (run again): ${r.names.busy}; failed: ${r.names.failed}`);
  if (!apply) console.log('dry run: nothing queued, nothing written. Pass --apply.');
  if (r.alarms.failed || r.names.failed || r.names.busy) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((e: Error) => {
    console.error(`error: ${e.name}: ${e.message}`);
    process.exit(1);
  });
}
