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
 * row as it is (lambda/shared/pending-jobs.ts says who tries again, and why
 * nothing is written to the row before the end). One run at a time per
 * vault (a lock), as the alarms of a vault share its daily limit: at most
 * MAX_MAILS_PER_DAY alarm emails go out per vault per day, counted when SES
 * accepted them; further alarms are audited, not mailed. An email that went
 * out but could not be counted does not count: the limit then lets one more
 * through (fail-open, on purpose).
 *
 * Once only: what became of an alarm (its email accepted by SES, or not to
 * be mailed and why, and that this was audited) is recorded in the
 * ratelimits table, and a run that finds the record does not do it again.
 * Where writing the record fails and a later step of the same run too, the
 * member gets the email a second time: for these two emails twice is better
 * than never.
 *
 * A newer alarm replaces the one on the row, also one that is not mailed
 * yet (another clone alarm, or `vault_deleted`). The stream record of the
 * old one still carries it, so a run that finds its alarm replaced, or the
 * row gone, without such a record, mails it from the stream record and
 * touches no row. Nothing else knows that alarm: the run throws when it
 * cannot finish it, also when the lock is held or SES refuses the email.
 * Lost is an alarm that the stream was done with (4 failed tries, the lock
 * held, or older than CHECK_AFTER_S) and that is replaced before the check
 * has come round to it.
 *
 * An email SES refuses (`MessageRejected`) leaves the alarm pending: every
 * check tries again until the alarm is a day old, and then gives it up
 * (audit: reason `rejected`). A deleted vault's rows wait for that too:
 * until then the vault row answers as a deleted vault does, and a new
 * enrollment is not held up by it.
 *
 * The alarm carries no secrets and neither does the email. Nothing here is
 * a security decision: the vault has already frozen and alerted the app.
 *
 * The same path carries the deletion notice (VAULT-MESSAGING 0.9.0 §12.5):
 * on the lifecycle event `deleted` the parent records
 * `alarm = {kind: 'vault_deleted', ...}`. The vault's own audit log is gone,
 * so the member is emailed (no rate limit: one notice per deletion), then
 * the member's pointer row (if it still names this vault) and the vault
 * row (still `deleted`) are removed, in this order: the vault row is what a
 * retry starts from. The pointer row also names the member's latest setup
 * code (`enroll_live`), and without it a live code is void; so a pointer
 * with a code stays if it was written while that code could still be live
 * (POINTER_KEEP_S). It then names a vault that is gone: its readers take
 * that as "no vault", and the next enrollment replaces the name
 * (lambda/member/vault.ts vaultForEnrollment).
 *
 * Release A (VAULT-HOST-PROTOCOL 0.1.11, P15; MEMBER-API 2.7.1): the
 * parent's update that marks the row `deleted` also sets
 * `att_sweep_pending`, and removes it once it has deleted every object under
 * `vaults/<vault_id>/att/`. A restarted parent resumes the sweeps that rows
 * still record, so the vault row is kept while `att_sweep_pending` is set:
 * the notice is handled as before (mail, audit, pointer row), the alarm is
 * stamped `alarm.handled_at` as `alarm_pending` is removed, and the row goes
 * when a later stream record (or the check) shows it `deleted`, handled and no longer pending (a second filter on the
 * event source; the parent's removal of `att_sweep_pending` is that record).
 * The stamp is what tells the follow-up that the notice was handled, so a
 * row is never removed while its notice could still need a retry.
 *
 * The record kept (MEMBER-API 2.11.0, "Vault deletion"): before the row
 * goes, `vdeleted#<vault_id>` is put in the vault-requests table with the
 * vault's app public keys, `deleted_at`, the cause and `expires_at` (90
 * days, lambda/shared/vault-tombstone.ts), so that the vault's own app is
 * still told `410 vault_deleted` after the row is gone. A row whose record
 * could not be written stays as it is (still `deleted`, which answers the
 * same), and the run throws: pending, or in the follow-up stamped handled,
 * it is taken up again by the check.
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
import { ENROLL_CODE_TTL_S } from '../shared/enroll-code';
import { vaultPointerKey } from '../shared/members';
import { CHECK_AFTER_S, REFUSED_FOR_S, checkWaiting, waitedSeconds, withLock } from '../shared/pending-jobs';
import { hit, peek } from '../shared/ratelimit';
import type { MemberItem } from '../shared/model';
import { VAULT_TOMBSTONE_TTL_S, type VaultTombstone, tombstoneCause, tombstoneKey, vaultAppKeys } from '../shared/vault-tombstone';

export const MAX_MAILS_PER_DAY = 4;
const DAY_S = 86_400;
/** How long the record of what became of an alarm is kept: far past any retry. */
const SENT_TTL_S = 30 * DAY_S;

/** Keys in the ratelimits table (the role may name no others, member-api-stack). */
const countKey = (vaultId: string) => `vault-alarm-mail#${vaultId}`;
const sentKey = (vaultId: string, alarmId: string) => `vault-alarm-sent#${vaultId}#${alarmId}`;
const lockKey = (vaultId: string) => `vault-alarm-lock#${vaultId}`;

/** A pointer naming a setup code is kept this long after it was last written: twice a code's life. */
export const POINTER_KEEP_S = 2 * ENROLL_CODE_TTL_S;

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

async function readRow(vaultId: string): Promise<AlarmRow | undefined> {
  return (await ddb.send(new GetCommand({ TableName: table.vaults(), Key: { vault_id: vaultId }, ConsistentRead: true }))).Item as AlarmRow | undefined;
}
/** Whether the alarm is still the one on the row (pending or done). */
const names = (row: AlarmRow | undefined, alarmId: string): row is AlarmRow => row?.alarm?.alarm_id === alarmId;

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

/** What became of an alarm (ratelimits table, SENT_TTL_S). */
interface Done {
  /** SES accepted the email; else `reason`. */
  mailed: boolean;
  reason?: string;
  audited?: boolean;
}

async function doneBefore(vaultId: string, alarmId: string): Promise<Done | undefined> {
  return (await ddb.send(new GetCommand({ TableName: table.ratelimits(), Key: { key: sentKey(vaultId, alarmId) }, ConsistentRead: true }))).Item as Done | undefined;
}

/** A write after something that cannot be taken back: logged when it fails, as a retry would do that again. */
async function note(what: string, vaultId: string, alarmId: string, write: () => Promise<unknown>): Promise<void> {
  try {
    await write();
  } catch (e) {
    console.error(`vault alarm ${what}`, JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
  }
}

const recordDone = (vaultId: string, alarmId: string, done: Done) =>
  note('not recorded', vaultId, alarmId, () =>
    ddb.send(new PutCommand({ TableName: table.ratelimits(), Item: { key: sentKey(vaultId, alarmId), expires_at: Math.floor(Date.now() / 1000) + SENT_TTL_S, ...done } })));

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
 * it is gone already or no longer `deleted`. (2.11.0) Its record is written
 * first; when that fails the row is kept and the failure thrown.
 */
async function removeVaultRow(row: AlarmRow): Promise<boolean> {
  const vaultId = row.vault_id;
  // As last read: a row still sweeping fails the delete below anyway.
  if (row.state !== 'deleted' || row.att_sweep_pending !== undefined) return false;
  try {
    await putTombstone(row, Math.floor(Date.now() / 1000));
  } catch (e) {
    console.error('vault tombstone not written', JSON.stringify({ vault_id: vaultId, error: (e as Error).name }));
    throw e;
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
 * still names the vault and no setup code that could be live, then the
 * vault row, or, while the attachment sweep is pending, it is stamped
 * handled and kept for the follow-up. The vault row is last: until it goes
 * or is stamped it is pending, and a failure before that is retried.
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
          // Issuing a code writes updated_at too.
          ConditionExpression: 'current_vault_id = :id AND (attribute_not_exists(enroll_live) OR updated_at < :before)',
          ExpressionAttributeValues: { ':id': vaultId, ':before': new Date(Date.now() - POINTER_KEEP_S * 1000).toISOString() },
        }),
      );
    } catch (e) {
      if (!isCcf(e)) throw e; // the pointer names another vault or a setup code that may be live, or is gone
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

/** `held`: SES refuses the email; the row stays pending. `left_to_check`: an old record, the scheduled check's. */
export type Outcome = 'ignored' | 'left_to_check' | 'claimed_elsewhere' | 'busy' | 'held' | 'mailed' | 'not_mailed' | 'removed';

/** Handle one stream record. Exported for tests. */
export async function processRecord(rec: DynamoDBRecord): Promise<Outcome> {
  if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) return 'ignored';
  const image = unmarshall(rec.dynamodb.NewImage as Parameters<typeof unmarshall>[0]) as AlarmRow;
  if (sweptAndHandled(image)) {
    if (typeof image.vault_id !== 'string' || !VAULT_ID_RE.test(image.vault_id)) return 'ignored';
    return (await removeVaultRow(image)) ? 'removed' : 'ignored';
  }
  const alarmId = pendingAlarm(image);
  if (!alarmId) return 'ignored';
  const live = await readRow(image.vault_id);
  if (names(live, alarmId)) {
    if (live.alarm_pending !== true) return 'claimed_elsewhere';
    if (waitedSeconds(live.alarm?.at, Math.floor(Date.now() / 1000)) >= CHECK_AFTER_S) return 'left_to_check';
  }
  const out = await handleAlarm(image.vault_id, alarmId, image);
  // Busy or refused, the check will find it, if it is still on the row.
  if ((out === 'busy' || out === 'held') && !names(await readRow(image.vault_id), alarmId)) throw new Error('vault alarm: replaced, and not mailed yet');
  return out;
}

const pendingAlarm = (row: Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>): string | null => {
  const id = row.alarm?.alarm_id;
  return row.alarm_pending === true && typeof id === 'string' && ALARM_ID_RE.test(id) && typeof row.vault_id === 'string' && VAULT_ID_RE.test(row.vault_id) ? id : null;
};

/**
 * Handle one alarm of a vault. 'claimed_elsewhere': done already, or
 * (without an `image`: the check) replaced by a newer one. 'busy': another
 * run is at work for the vault. `image`: the row as the alarm's stream
 * record has it, to mail from when the row no longer names the alarm.
 */
async function handleAlarm(vaultId: string, alarmId: string, image?: AlarmRow): Promise<Outcome> {
  return withLock(lockKey(vaultId), async () => {
    // Read under the lock: the run that held it before may just have finished.
    const row = await readRow(vaultId);
    if (names(row, alarmId)) return row.alarm_pending === true ? notice(row, alarmId, true) : 'claimed_elsewhere';
    return image ? notice(image, alarmId, false) : 'claimed_elsewhere';
  });
}

/** `onRow`: the alarm is the one pending on its row, which the end of the work is written to. */
async function notice(row: AlarmRow, alarmId: string, onRow: boolean): Promise<'claimed_elsewhere' | 'held' | 'mailed' | 'not_mailed'> {
  const vaultId = row.vault_id;
  const a = row.alarm!;
  const kind = typeof a.kind === 'string' ? a.kind : '';
  const limited = !UNLIMITED.has(kind);
  const before = await doneBefore(vaultId, alarmId);
  if (before?.audited && !onRow) return 'claimed_elsewhere';

  const end = async (done: Done) => {
    const { mailed, reason } = done;
    if (!done.audited) {
      await audit('system', 'vault.alarm_email', row.user_guid ?? '', { vault_id: vaultId, kind, alarm_id: alarmId, mailed, ...(reason ? { reason } : {}) });
      await recordDone(vaultId, alarmId, { ...done, audited: true });
    }
    if (onRow) {
      if (kind === 'vault_deleted') await removeRows(row, alarmId);
      else await finish(vaultId, alarmId, mailed ? 'emailed_at' : 'handled_at');
    }
    return mailed ? ('mailed' as const) : ('not_mailed' as const);
  };

  if (before) return end({ mailed: before.mailed, ...(before.reason ? { reason: before.reason } : {}), ...(before.audited ? { audited: true } : {}) });
  const mail = MAILS[kind];
  if (!mail) return end({ mailed: false, reason: 'unknown_kind' });
  if (!row.user_guid) return end({ mailed: false, reason: 'no_member' });
  if (limited && (await peek(countKey(vaultId), DAY_S)) >= MAX_MAILS_PER_DAY) return end({ mailed: false, reason: 'rate_limited' });
  const m = (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: row.user_guid } }))).Item as MemberItem | undefined;
  if (!m?.email) return end({ mailed: false, reason: 'no_member' });

  const at = typeof a.at === 'number' && Number.isFinite(a.at) ? new Date(a.at * 1000).toISOString() : 'an unknown time';
  try {
    await sendMail(m.email, mail.subject, mail.text(at));
  } catch (e) {
    const name = (e as Error).name;
    // Never log the address or the error object.
    console.error('vault alarm mail failed', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: name }));
    if (name !== 'MessageRejected') throw e;
    count('VaultAlarmMailsRefused', 1);
    return waitedSeconds(a.at, Math.floor(Date.now() / 1000)) >= REFUSED_FOR_S ? end({ mailed: false, reason: 'rejected' }) : 'held';
  }
  await recordDone(vaultId, alarmId, { mailed: true });
  if (limited) await note('mail not counted', vaultId, alarmId, () => hit(countKey(vaultId), MAX_MAILS_PER_DAY, DAY_S));
  return end({ mailed: true });
}

type Waiting = Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>;

/**
 * The rows with an alarm pending, and those the follow-up should have
 * removed (deleted, handled, no sweep pending). Names only the attributes
 * this job's Scan may name (lib/vault/access.ts).
 */
async function* waitingRows(): AsyncGenerator<Waiting> {
  let start: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: table.vaults(),
        ProjectionExpression: 'vault_id, alarm, alarm_pending',
        FilterExpression: 'alarm_pending = :t OR (#s = :deleted AND alarm.kind = :kind AND attribute_exists(alarm.handled_at) AND attribute_not_exists(att_sweep_pending))',
        ExpressionAttributeNames: { '#s': 'state' },
        ExpressionAttributeValues: { ':t': true, ':deleted': 'deleted', ':kind': 'vault_deleted' },
        Select: 'SPECIFIC_ATTRIBUTES',
        ExclusiveStartKey: start,
      }),
    );
    yield* (page.Items ?? []) as Waiting[];
    start = page.LastEvaluatedKey;
  } while (start);
}

/** One row of the check; whether it is settled. */
async function workWaiting(row: Waiting): Promise<boolean> {
  if (row.alarm_pending === true) {
    const id = pendingAlarm(row);
    const out = id ? await handleAlarm(row.vault_id, id) : 'ignored';
    return out !== 'busy' && out !== 'held' && out !== 'ignored';
  }
  const live = await readRow(row.vault_id);
  return !live || (sweptAndHandled(live) && (await removeVaultRow(live)));
}

/**
 * Every 15 minutes: the alarms and follow-ups the stream did not bring, or
 * gave up on. Writes VaultAlarmsWaiting (EMF) at every run. A row that only
 * waits to be removed counts from when its notice was handled.
 */
export async function checkAlarms(): Promise<{ found: number; settled: number; waiting: number }> {
  const r = await checkWaiting('vault alarm', waitingRows(), (row) => (row.alarm_pending === true ? row.alarm?.at : row.alarm?.handled_at), workWaiting);
  count('VaultAlarmsWaiting', r.waiting);
  jobDone(JOBS.vaultAlarmsWaiting);
  return r;
}

export const handler = async (event: DynamoDBStreamEvent | { task: 'waiting' }): Promise<unknown> => {
  if ('task' in event && event.task === 'waiting') return checkAlarms();
  for (const rec of (event as DynamoDBStreamEvent).Records) await processRecord(rec);
  return undefined;
};
