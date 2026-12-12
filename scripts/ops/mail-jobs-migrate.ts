/**
 * Staging, once, right after the first deploy of the mail-jobs queue
 * (docs/MAIL-JOBS-QUEUE.md §11; RUNBOOK "Background jobs"): what the vault
 * jobs before it did and kept owed is carried over to the mail-jobs worker.
 * The worker is NOT yet running: deploy with `-c mailWorkerDisabled=true`,
 * run this, then deploy again without it (RUNBOOK). The order is the point:
 * the worker's records exist before it reads any message.
 *
 *   npx ts-node --transpile-only --prefer-ts-exts scripts/ops/mail-jobs-migrate.ts [--profile P]
 *       DRY RUN (the default): counts only. Queues nothing, writes nothing.
 *   ... --apply
 *       1. every outcome the old writer knew becomes the worker's record
 *          (`mail-sent#vault_alarm#<vault_id>#<alarm_id>`, state `done`,
 *          written only where none is): the old `vault-alarm-sent#` records
 *          (mailed, not mailed, suppressed) and an owed entry's own `done`.
 *          An email that went out, or was suppressed, is not sent or queued
 *          again; each gets the full 30 days from now, and an outcome with
 *          no audit entry gets one (an idempotent key, no email). An
 *          outcome whose carry or audit failed is counted failed; its owed
 *          entry stays as it is (member, kind) and is not queued, so a
 *          rerun finishes it. A worker's record already there in its own
 *          format (its outcome, a suppression by hand) is left to the
 *          worker, which audits it by its own rules;
 *       2. every alarm the item `vault-alarm-owed` still holds, that no
 *          outcome covers, is queued; each entry that was carried over
 *          (recorded or queued) is removed from the item, only if it is
 *          still the same alarm; an entry that failed stays;
 *       3. every member whose `name_change_applied.notice_pending` is set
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
import { DynamoDBDocumentClient, GetCommand, ScanCommand, type ScanCommandOutput, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { GUID_RE, auditAt, outcomeAuditKey, type MailMessage } from '../../lambda/shared/mail-queue';

const REGION = 'us-east-1';
const STAGING = { account: '347272280361', profile: 'vault-staging', prefix: 'vettid-org-staging' } as const;
export const OWED_KEY = 'vault-alarm-owed';
const DONE_TTL_S = 30 * 86_400;

interface Outcome { mailed?: unknown; reason?: unknown; error?: unknown; audited?: unknown }
interface Owed { vault_id?: unknown; user_guid?: unknown; alarm?: { kind?: unknown; alarm_id?: unknown; at?: unknown }; done?: Outcome }
export interface Result {
  alarms: { found: number; settled: number; queued: number; failed: number; removed: number };
  records: { found: number; written: number; failed: number };
  names: { found: number; queued: number; busy: number; failed: number };
}

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const KIND_RE = /^[a-z_]{1,40}$/;
/** What an owed entry says of its alarm. */
interface Known { guid?: string; kind?: string }
const ALARM_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';
const recordKey = (v: string, a: string) => `mail-sent#vault_alarm#${v}#${a}`;

/** The work, with the environment set (TABLE_*, MAIL_QUEUE_URL). Exported for tests. */
export async function migrate(apply: boolean, ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }))): Promise<Result> {
  // Required here: they read the environment when loaded.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { enqueueMail } = require('../../lambda/shared/mail-enqueue') as typeof import('../../lambda/shared/mail-enqueue');
  const { queuePending } = require('../../lambda/jobs/vault-names') as typeof import('../../lambda/jobs/vault-names');
  /* eslint-enable */
  const rl = process.env.TABLE_RATELIMITS!;
  const r: Result = { alarms: { found: 0, settled: 0, queued: 0, failed: 0, removed: 0 }, records: { found: 0, written: 0, failed: 0 }, names: { found: 0, queued: 0, busy: 0, failed: 0 } };

  /**
   * The audit entry of an old outcome that has none: the worker's own keys
   * and times, so a second write is a no-op. No email. The member and the
   * kind are the owed entry's, when one names the alarm. A dry run writes
   * nothing.
   */
  const auditCarried = async (vaultId: string, alarmId: string, known: Known): Promise<boolean> => {
    if (!apply) return true;
    const { audit } = require('../../lambda/shared/audit') as typeof import('../../lambda/shared/audit'); // eslint-disable-line @typescript-eslint/no-require-imports
    const key = recordKey(vaultId, alarmId);
    const guid = known.guid;
    try {
      const rec = (await ddb.send(new GetCommand({ TableName: rl, Key: { key }, ConsistentRead: true }))).Item;
      if (!rec || rec.state !== 'done' || rec.audited === true) return true;
      // Only a record this migration wrote (`migrated`): one in the worker's own format (its own outcome, a suppression by hand
      // with `suppressed: true`) is the worker's to audit, by its rules (`#suppressed`, with the delivery as it stands).
      if (rec.migrated !== true) return true;
      const m: MailMessage = { v: 1, type: 'vault_alarm', vault_id: vaultId, ...(guid ? { user_guid: guid } : {}), kind: known.kind ?? 'unknown', alarm_id: alarmId, at: null, enqueued_at: new Date().toISOString() };
      const mailed = rec.mailed === true;
      await audit('system', 'vault.alarm_email', guid ?? '', {
        vault_id: vaultId, kind: m.kind, alarm_id: alarmId, mailed,
        ...(typeof rec.reason === 'string' ? { reason: rec.reason } : {}), ...(typeof rec.error === 'string' ? { error: rec.error } : {}),
      }, { at: auditAt(m), key: outcomeAuditKey(m, { mailed, ...(typeof rec.reason === 'string' ? { reason: rec.reason } : {}) }) }); // the worker's choice: a suppression under `#suppressed`
      await ddb.send(new UpdateCommand({ TableName: rl, Key: { key }, UpdateExpression: 'SET audited = :t', ConditionExpression: '#s = :done', ExpressionAttributeNames: { '#s': 'state' }, ExpressionAttributeValues: { ':t': true, ':done': 'done' } }));
      return true;
    } catch (e) {
      console.error('outcome not audited', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
      return false;
    }
  };

  /** The worker's `done` record from an old outcome; only where there is no record. Whether one is there after it. */
  const carry = async (vaultId: string, alarmId: string, o: Outcome, known: Known): Promise<boolean> => {
    if (!apply) return true;
    try {
      await ddb.send(new UpdateCommand({
        TableName: rl,
        Key: { key: recordKey(vaultId, alarmId) },
        UpdateExpression: 'SET #s = :done, mailed = :mailed, done_at = :at, expires_at = :exp, migrated = :t'
          + `${typeof o.reason === 'string' ? ', reason = :reason' : ''}${typeof o.error === 'string' ? ', #err = :error' : ''}${o.audited === true ? ', audited = :t' : ''}`,
        ConditionExpression: 'attribute_not_exists(#k)',
        ExpressionAttributeNames: { '#k': 'key', '#s': 'state', ...(typeof o.error === 'string' ? { '#err': 'error' } : {}) },
        ExpressionAttributeValues: {
          ':done': 'done', ':mailed': o.mailed === true, ':at': new Date().toISOString(), ':t': true,
          ':exp': Math.floor(Date.now() / 1000) + DONE_TTL_S, // the full 30 days from now, whatever the old record's expiry was
          ...(typeof o.reason === 'string' ? { ':reason': o.reason } : {}), ...(typeof o.error === 'string' ? { ':error': o.error } : {}),
        },
      }));
    } catch (e) {
      if (!isCcf(e)) {
        console.error('outcome not carried over', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
        return false;
      }
    }
    return o.audited === true ? true : auditCarried(vaultId, alarmId, known);
  };

  // The owed item first: what its entries know of an alarm (its member, its kind) goes into the audit entry of an old outcome of that alarm.
  const owed = (await ddb.send(new GetCommand({ TableName: rl, Key: { key: OWED_KEY }, ConsistentRead: true }))).Item;
  const entries = Object.entries(owed ?? {}).filter(([k]) => k !== 'key') as [string, Owed][];
  const knownOf = new Map<string, Known>();
  for (const [, o] of entries) {
    if (typeof o?.vault_id !== 'string' || typeof o.alarm?.alarm_id !== 'string') continue;
    knownOf.set(`${o.vault_id}#${o.alarm.alarm_id}`, {
      ...(typeof o.user_guid === 'string' && GUID_RE.test(o.user_guid) ? { guid: o.user_guid } : {}),
      ...(typeof o.alarm.kind === 'string' && KIND_RE.test(o.alarm.kind) ? { kind: o.alarm.kind } : {}),
    });
  }

  // 1. The old outcomes: every `vault-alarm-sent#` record, whether or not an alarm is still owed.
  const covered = new Set<string>();
  /** Old outcomes whose carry or audit failed: their owed entries stay, whole, and are not queued (a rerun finishes them). */
  const notCarried = new Set<string>();
  let start: Record<string, unknown> | undefined;
  do {
    const page: ScanCommandOutput = await ddb.send(new ScanCommand({
      TableName: rl,
      ProjectionExpression: '#k, mailed, reason, #err, audited',
      FilterExpression: 'begins_with(#k, :p)',
      ExpressionAttributeNames: { '#k': 'key', '#err': 'error' },
      ExpressionAttributeValues: { ':p': 'vault-alarm-sent#' },
      ExclusiveStartKey: start,
    }));
    for (const old of page.Items ?? []) {
      const [, vaultId, alarmId] = String(old.key).split('#');
      if (!VAULT_ID_RE.test(vaultId ?? '') || !ALARM_ID_RE.test(alarmId ?? '')) continue;
      r.records.found++;
      if (await carry(vaultId, alarmId, old, knownOf.get(`${vaultId}#${alarmId}`) ?? {})) {
        covered.add(`${vaultId}#${alarmId}`);
        if (apply) r.records.written++;
      } else {
        notCarried.add(`${vaultId}#${alarmId}`);
        r.records.failed++;
      }
    }
    start = page.LastEvaluatedKey;
  } while (start);

  // 2. The owed alarms.
  r.alarms.found = entries.length;
  const migrated: [string, string][] = [];
  for (const [entry, o] of entries) {
    const vaultId = o.vault_id;
    const alarmId = o.alarm?.alarm_id;
    const guid = o.user_guid;
    if (typeof vaultId !== 'string' || !VAULT_ID_RE.test(vaultId) || typeof alarmId !== 'string' || !ALARM_ID_RE.test(alarmId)
      || (guid !== undefined && (typeof guid !== 'string' || !GUID_RE.test(guid)))) {
      console.error('owed entry not readable', JSON.stringify({ entry: entry.slice(0, 80) }));
      r.alarms.failed++;
      continue;
    }
    if (notCarried.has(`${vaultId}#${alarmId}`)) {
      r.alarms.failed++; // its old outcome is not carried over yet: never queued (it may have gone out), not removed
      continue;
    }
    // An outcome the old writer knew: the old record's (above, audited there with this entry's member and kind), or the entry's own.
    const info = knownOf.get(`${vaultId}#${alarmId}`) ?? {};
    const known = covered.has(`${vaultId}#${alarmId}`)
      ? await auditCarried(vaultId, alarmId, info)
      : (o.done && typeof o.done === 'object' ? await carry(vaultId, alarmId, o.done, info) : null);
    if (known === false) {
      r.alarms.failed++; // its outcome could not be written: not queued, not removed
      continue;
    }
    if (known) {
      r.alarms.settled++;
      migrated.push([entry, alarmId]);
      continue;
    }
    if (!apply) { r.alarms.queued++; continue; }
    const m: MailMessage = {
      v: 1,
      type: 'vault_alarm',
      vault_id: vaultId,
      ...(typeof guid === 'string' ? { user_guid: guid } : {}),
      kind: typeof o.alarm?.kind === 'string' ? o.alarm.kind : 'unknown',
      alarm_id: alarmId,
      at: typeof o.alarm?.at === 'number' ? o.alarm.at : null,
      enqueued_at: new Date().toISOString(),
    };
    try {
      await enqueueMail(m);
      r.alarms.queued++;
      migrated.push([entry, alarmId]);
    } catch {
      r.alarms.failed++; // logged with its ids by enqueueMail
    }
  }
  // Only the entries carried over go, and each only while it is still that alarm.
  if (apply) {
    for (const [entry, alarmId] of migrated) {
      try {
        await ddb.send(new UpdateCommand({
          TableName: rl,
          Key: { key: OWED_KEY },
          UpdateExpression: 'REMOVE #e',
          ConditionExpression: '#e.alarm.alarm_id = :id',
          ExpressionAttributeNames: { '#e': entry },
          ExpressionAttributeValues: { ':id': alarmId },
        }));
        r.alarms.removed++;
      } catch (e) {
        if (!isCcf(e)) throw e; // already gone, or another alarm: left alone
      }
    }
  }

  // 3. The applied name changes whose email was never queued.
  start = undefined;
  do {
    const page: ScanCommandOutput = await ddb.send(new ScanCommand({
      TableName: process.env.TABLE_MEMBERS,
      ProjectionExpression: 'user_guid',
      FilterExpression: 'attribute_exists(name_change_applied.notice_pending)',
      ExclusiveStartKey: start,
    }));
    for (const { user_guid: guid } of page.Items ?? []) {
      r.names.found++;
      if (!apply) { r.names.queued++; continue; }
      try {
        if (await queuePending(String(guid))) r.names.busy++;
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
  console.log(`old outcomes: ${r.records.found}; ${apply ? 'carried over' : 'to carry over'}: ${apply ? r.records.written : r.records.found}; failed: ${r.records.failed}`);
  console.log(`owed alarms: ${r.alarms.found}; settled before (not queued): ${r.alarms.settled}; ${verb}: ${r.alarms.queued}; failed: ${r.alarms.failed}; entries removed: ${r.alarms.removed}`);
  console.log(`name changes not queued: ${r.names.found}; ${verb}: ${r.names.queued}; busy (run again): ${r.names.busy}; failed: ${r.names.failed}`);
  if (!apply) console.log('dry run: nothing queued, nothing written. Pass --apply.');
  if (r.alarms.failed || r.records.failed || r.names.failed || r.names.busy) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((e: Error) => {
    console.error(`error: ${e.name}: ${e.message}`);
    process.exit(1);
  });
}
