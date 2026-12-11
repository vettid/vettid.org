/**
 * Vaults table stream → credential-clone alarm email (VAULT-MESSAGING 0.9.0
 * §3.5.9, §11.5; docs/MEMBER-API.md "Vault alarms").
 *
 * A vault has no email egress. When it sees its Protean Credential presented
 * by another device, or a stale copy, it freezes credential use, alerts the
 * member's app and reports a content-free lifecycle event
 * (`alarm.credential_clone`) to its host. The parent records it on the vault
 * row:
 *
 *   alarm = { kind: 'credential_clone', alarm_id: <ULID>, at: <epoch s> },
 *   alarm_pending = true
 *
 * This function (behind an event-source filter on `alarm_pending = true`)
 * reads the row, looks the member up and emails them, and removes
 * `alarm_pending` with its last write, together with `alarm.emailed_at` or
 * (nothing mailed) `alarm.handled_at`. A failed run throws and leaves the
 * row as it is: the stream retries, then the 15-minute check takes it up
 * (task `waiting`; lambda/shared/pending-jobs.ts, which also says why
 * nothing is written to the row before the end). At most MAX_MAILS_PER_DAY
 * alarm emails go out per vault per day, counted when SES accepted them;
 * further alarms are audited, not mailed.
 *
 * Once only: that SES accepted an alarm's email is recorded in the
 * ratelimits table before anything else, and a run that finds the record
 * does not send again. Only if that write fails and a later step of the
 * same run too, does the member get the email a second time: for these two
 * emails twice is better than never. The audit entry is written again by a
 * retry.
 *
 * The alarm carries no secrets and neither does the email. Nothing here is
 * a security decision: the vault has already frozen and alerted the app.
 *
 * The same path carries the deletion notice (VAULT-MESSAGING 0.9.0 §12.5):
 * on the lifecycle event `deleted` the parent records
 * `alarm = {kind: 'vault_deleted', ...}`. The vault's own audit log is gone,
 * so the member is emailed (no rate limit: one notice per deletion), then
 * the member's pointer row (if it still names this vault) and the vault row
 * (still `deleted`) are removed, in this order (the vault row is what a
 * retry starts from), so the next enrollment is a fresh one.
 *
 * Release A (VAULT-HOST-PROTOCOL 0.1.11, P15; MEMBER-API 2.7.1): the
 * parent's update that marks the row `deleted` also sets
 * `att_sweep_pending`, and removes it once it has deleted every object under
 * `vaults/<vault_id>/att/`. A restarted parent resumes the sweeps that rows
 * still record, so the vault row is kept while `att_sweep_pending` is set:
 * the notice is handled as before (mail, audit, pointer row), the alarm is
 * stamped `alarm.handled_at` as `alarm_pending` is removed, and the row goes when a later stream record
 * shows it `deleted`, handled and no longer pending (a second filter on the
 * event source; the parent's removal of `att_sweep_pending` is that record).
 * The stamp is what tells the follow-up that the notice was handled, so a
 * row is never removed while its notice could still need a retry.
 *
 * The record kept (MEMBER-API 2.11.0, "Vault deletion"): before the row
 * goes, `vdeleted#<vault_id>` is put in the vault-requests table with the
 * vault's app public keys, `deleted_at`, the cause and `expires_at` (90
 * days, lambda/shared/vault-tombstone.ts), so that the vault's own app is
 * still told `410 vault_deleted` after the row is gone. A row whose record
 * could not be written is kept (still `deleted`, which answers the same)
 * and stamped handled, so the follow-up tries again; a follow-up whose
 * record fails throws, so the stream retries it (retryAttempts 3).
 * `user_guid` is not kept: nothing reads it.
 */
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { audit } from '../shared/audit';
import { ddb, env, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { sendMail } from '../shared/mail';
import { vaultPointerKey } from '../shared/members';
import { checkWaiting, withLock } from '../shared/pending-jobs';
import { hit, peek } from '../shared/ratelimit';
import type { MemberItem } from '../shared/model';
import { VAULT_TOMBSTONE_TTL_S, type VaultTombstone, tombstoneCause, tombstoneKey, vaultAppKeys } from '../shared/vault-tombstone';

export const MAX_MAILS_PER_DAY = 4;
const DAY_S = 86_400;
/** How long the record that an alarm's email was accepted is kept: far past any retry. */
const SENT_TTL_S = 30 * DAY_S;

/** Keys in the ratelimits table (the role may name no others, member-api-stack). */
const countKey = (vaultId: string) => `vault-alarm-mail#${vaultId}`;
const sentKey = (vaultId: string, alarmId: string) => `vault-alarm-sent#${vaultId}#${alarmId}`;
const lockKey = (vaultId: string, alarmId: string) => `vault-alarm-lock#${vaultId}#${alarmId}`;

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const ALARM_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** Kinds that are never rate-limited (one notice per event). */
const UNLIMITED = new Set(['vault_deleted']);

/** Alarm kinds the host may record, with their email. */
const MAILS: Record<string, { subject: string; text: (at: string) => string }> = {
  vault_deleted: {
    subject: 'Your VettID vault was deleted',
    text: (at) => `At ${at} your VettID vault was deleted, together with everything stored in it: your items, your Protean Credential and its critical items, your connections and your devices' access.

A deleted vault cannot be restored.

If you did not delete it, secure your VettID account now (sign in and review it) and contact VettID support:
https://${env('ACCOUNT_HOST')}/

VettID never asks for your PIN or password by email.

— VettID
`,
  },
  credential_clone: {
    subject: 'Security alert: your VettID credential was presented by another device',
    text: (at) => `At ${at} your VettID vault saw your Protean Credential presented by a device other than your app, or an old copy of it.

Your vault refused it. Use of your credential is frozen until your VettID app confirms the alert; your app then rotates the credential, which makes every other copy useless. Messages and connections keep working.

Open your VettID app now and answer the alert.

If it was not you: after the rotation, change your vault PIN and your credential password. If you no longer have your phone, start a recovery from your account page:
https://${env('ACCOUNT_HOST')}/

VettID never asks for your PIN or password by email.

— VettID
`,
  },
};

interface AlarmRow {
  vault_id: string;
  user_guid?: string;
  state?: unknown;
  alarm?: { kind?: unknown; alarm_id?: unknown; at?: unknown; handled_at?: unknown };
  alarm_pending?: unknown;
  att_sweep_pending?: unknown;
  /** 2.11.0: what the record kept after the row is removed is made of. */
  app_key?: { key: string; kid: string; seq?: number };
  app_key_next?: { key: string; kid: string; seq?: number };
  account_deleted_at?: unknown;
  deletion_requested_at?: unknown;
  deletion?: { state?: unknown } | null;
}

const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';

/** The row as it is now, if this alarm is still the one pending on it. */
async function pendingRow(vaultId: string, alarmId: string): Promise<AlarmRow | null> {
  const row = (await ddb.send(new GetCommand({ TableName: table.vaults(), Key: { vault_id: vaultId }, ConsistentRead: true }))).Item as AlarmRow | undefined;
  return row && row.alarm_pending === true && row.alarm?.alarm_id === alarmId ? row : null;
}

/**
 * The last write for an alarm whose row stays: `alarm_pending` goes, and
 * the alarm map gets `emailed_at` (mailed) or `handled_at` (not mailed; a
 * deletion notice, for which it tells the follow-up that the row may go).
 */
async function finish(vaultId: string, alarmId: string, stamp: 'emailed_at' | 'handled_at'): Promise<void> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.vaults(),
        Key: { vault_id: vaultId },
        UpdateExpression: `SET alarm.${stamp} = :now REMOVE alarm_pending`,
        ConditionExpression: 'alarm.alarm_id = :id',
        ExpressionAttributeValues: { ':now': Math.floor(Date.now() / 1000), ':id': alarmId },
      }),
    );
  } catch (e) {
    if (!isCcf(e)) throw e; // the row is gone, or a newer alarm replaced this one
  }
}

async function wasSent(vaultId: string, alarmId: string): Promise<boolean> {
  return !!(await ddb.send(new GetCommand({ TableName: table.ratelimits(), Key: { key: sentKey(vaultId, alarmId) }, ConsistentRead: true }))).Item;
}

/** SES accepted the email: record it, then count it. Neither may fail the run: a retry would send again. */
async function recordSent(vaultId: string, alarmId: string, limited: boolean): Promise<void> {
  const attempt = async (what: string, write: () => Promise<unknown>) => {
    try {
      await write();
    } catch (e) {
      console.error(`vault alarm mail not ${what}`, JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
    }
  };
  const item = { key: sentKey(vaultId, alarmId), expires_at: Math.floor(Date.now() / 1000) + SENT_TTL_S };
  await attempt('recorded', () => ddb.send(new PutCommand({ TableName: table.ratelimits(), Item: item })));
  if (limited) await attempt('counted', () => hit(countKey(vaultId), MAX_MAILS_PER_DAY, DAY_S));
}

/**
 * 2.11.0: the record of the deleted vault, put before its row is removed
 * (an earlier record of the same vault is replaced, which only moves its
 * expiry). Public keys, times and the cause only.
 */
async function putTombstone(row: AlarmRow, nowS: number): Promise<void> {
  const a = row.alarm;
  const item: VaultTombstone = {
    request_id: tombstoneKey(row.vault_id),
    vault_id: row.vault_id,
    keys: vaultAppKeys(row).map((k) => ({ key: k.key, kid: k.kid })),
    deleted_at: a && a.kind === 'vault_deleted' && typeof a.at === 'number' && Number.isFinite(a.at) ? a.at : null,
    cause: tombstoneCause(row),
    expires_at: nowS + VAULT_TOMBSTONE_TTL_S,
  };
  await ddb.send(new PutCommand({ TableName: table.vaultRequests(), Item: item }));
}

/**
 * Remove a deleted vault's row, unless the parent's attachment sweep is
 * still pending on it (P15). Returns whether the row went; false also when
 * it is gone already or no longer `deleted`, and (2.11.0) when its record
 * could not be written first (the row is kept). With `rethrow` (the
 * follow-up, which has no later record of its own to retry from) that
 * failure is thrown instead, so the stream retries the record.
 */
async function removeVaultRow(row: AlarmRow, rethrow = false): Promise<boolean> {
  const vaultId = row.vault_id;
  // As last read: a row still sweeping fails the delete below anyway.
  if (row.state !== 'deleted' || row.att_sweep_pending !== undefined) return false;
  try {
    await putTombstone(row, Math.floor(Date.now() / 1000));
  } catch (e) {
    console.error('vault tombstone not written', JSON.stringify({ vault_id: vaultId, error: (e as Error).name }));
    if (rethrow) throw e;
    return false;
  }
  try {
    await ddb.send(
      new DeleteCommand({
        TableName: table.vaults(),
        Key: { vault_id: vaultId },
        ConditionExpression: '#s = :deleted AND attribute_not_exists(att_sweep_pending)',
        ExpressionAttributeNames: { '#s': 'state' },
        ExpressionAttributeValues: { ':deleted': 'deleted' },
      }),
    );
    return true;
  } catch (e) {
    if (!isCcf(e)) throw e;
    return false;
  }
}

/**
 * After the deletion notice (§12.5): the member's pointer row goes if it
 * still names the vault, then the vault row, or, while the attachment sweep
 * is pending, it is stamped handled and kept for the follow-up. The vault
 * row is last: until it goes or is stamped it is pending, and a failure
 * before that is retried.
 */
async function removeRows(row: AlarmRow, alarmId: string): Promise<void> {
  const vaultId = row.vault_id;
  const guid = row.user_guid;
  if (guid) {
    try {
      await ddb.send(
        new DeleteCommand({
          TableName: table.vaults(),
          Key: { vault_id: vaultPointerKey(guid) },
          ConditionExpression: 'current_vault_id = :id',
          ExpressionAttributeValues: { ':id': vaultId },
        }),
      );
    } catch (e) {
      if (!isCcf(e)) throw e; // the pointer names another vault, or is gone
    }
  }
  if (!(await removeVaultRow(row))) await finish(vaultId, alarmId, 'handled_at');
}

/** A deleted vault's row whose notice was handled and whose sweep is done: the follow-up removes it. */
const sweptAndHandled = (row: AlarmRow) =>
  row.alarm_pending === undefined &&
  row.att_sweep_pending === undefined &&
  row.state === 'deleted' &&
  row.alarm?.kind === 'vault_deleted' &&
  typeof row.alarm.handled_at === 'number';

export type Outcome = 'ignored' | 'claimed_elsewhere' | 'busy' | 'mailed' | 'not_mailed' | 'removed';

/** Handle one stream record. Exported for tests. */
export async function processRecord(rec: DynamoDBRecord): Promise<Outcome> {
  if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) return 'ignored';
  const row = unmarshall(rec.dynamodb.NewImage as Parameters<typeof unmarshall>[0]) as AlarmRow;
  if (sweptAndHandled(row)) {
    if (typeof row.vault_id !== 'string' || !VAULT_ID_RE.test(row.vault_id)) return 'ignored';
    return (await removeVaultRow(row, true)) ? 'removed' : 'ignored';
  }
  return processPending(row);
}

/**
 * Handle the alarm pending on a row (as a stream record or the scheduled
 * check shows it). 'claimed_elsewhere': no longer pending, or replaced by a
 * newer alarm, which has a record of its own. 'busy': another run is at it,
 * and the row stays pending until that run or a later check finishes it.
 */
async function processPending(seen: Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>): Promise<Outcome> {
  const alarmId = seen.alarm?.alarm_id;
  if (seen.alarm_pending !== true || typeof alarmId !== 'string' || !ALARM_ID_RE.test(alarmId)) return 'ignored';
  const vaultId = seen.vault_id;
  if (typeof vaultId !== 'string' || !VAULT_ID_RE.test(vaultId)) return 'ignored';
  return withLock(lockKey(vaultId, alarmId), async () => {
    // Read under the lock: the run that held it before may just have finished.
    const row = await pendingRow(vaultId, alarmId);
    return row ? notice(row, alarmId) : 'claimed_elsewhere';
  });
}

async function notice(row: AlarmRow, alarmId: string): Promise<'mailed' | 'not_mailed'> {
  const vaultId = row.vault_id;
  const a = row.alarm!;
  const kind = typeof a.kind === 'string' ? a.kind : '';
  const deletion = kind === 'vault_deleted';
  const limited = !UNLIMITED.has(kind);
  const end = async (mailed: boolean, reason?: string) => {
    await audit('system', 'vault.alarm_email', row.user_guid ?? '', { vault_id: vaultId, kind, alarm_id: alarmId, mailed, ...(reason ? { reason } : {}) });
    if (deletion) await removeRows(row, alarmId);
    else await finish(vaultId, alarmId, mailed ? 'emailed_at' : 'handled_at');
    return mailed ? ('mailed' as const) : ('not_mailed' as const);
  };

  const mail = MAILS[kind];
  if (!mail) return end(false, 'unknown_kind');
  if (!row.user_guid) return end(false, 'no_member');
  if (await wasSent(vaultId, alarmId)) return end(true);
  if (limited && (await peek(countKey(vaultId), DAY_S)) >= MAX_MAILS_PER_DAY) return end(false, 'rate_limited');
  const m = (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: row.user_guid } }))).Item as MemberItem | undefined;
  if (!m?.email) return end(false, 'no_member');

  const at = typeof a.at === 'number' && Number.isFinite(a.at) ? new Date(a.at * 1000).toISOString() : 'an unknown time';
  try {
    await sendMail(m.email, mail.subject, mail.text(at));
  } catch (e) {
    const name = (e as Error).name;
    // Never log the address or the error object.
    console.error('vault alarm mail failed', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: name }));
    if (name === 'MessageRejected') return end(false, 'rejected'); // permanent (e.g. SES sandbox)
    throw e;
  }
  await recordSent(vaultId, alarmId, limited);
  return end(true);
}

/** The rows with an alarm pending; only the attributes this job's Scan may name (lib/vault/access.ts). */
async function* pendingRows(): AsyncGenerator<Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>> {
  let start: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: table.vaults(),
        ProjectionExpression: 'vault_id, alarm, alarm_pending',
        FilterExpression: 'alarm_pending = :t',
        ExpressionAttributeValues: { ':t': true },
        Select: 'SPECIFIC_ATTRIBUTES',
        ExclusiveStartKey: start,
      }),
    );
    yield* (page.Items ?? []) as AlarmRow[];
    start = page.LastEvaluatedKey;
  } while (start);
}

/** Every 15 minutes: the alarms the stream did not bring, or gave up on. Writes VaultAlarmsWaiting (EMF) at every run. */
export async function checkAlarms(): Promise<{ found: number; settled: number; waiting: number }> {
  const r = await checkWaiting('vault alarm', pendingRows(), (row) => row.alarm?.at, async (row) => {
    const out = await processPending(row);
    return out !== 'busy' && out !== 'ignored';
  });
  count('VaultAlarmsWaiting', r.waiting);
  jobDone(JOBS.vaultAlarmsWaiting);
  return r;
}

export const handler = async (event: DynamoDBStreamEvent | { task: 'waiting' }): Promise<unknown> => {
  if ('task' in event && event.task === 'waiting') return checkAlarms();
  for (const rec of (event as DynamoDBStreamEvent).Records) await processRecord(rec);
  return undefined;
};
