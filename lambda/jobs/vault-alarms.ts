/**
 * Vaults table stream → the hand-off of a vault alarm's email
 * (VAULT-MESSAGING 0.9.0 §3.5.9, §11.5, §12.5; docs/MEMBER-API.md "Vault
 * alarms"; docs/MAIL-JOBS-QUEUE.md).
 *
 * A vault has no email egress. When it sees its Protean Credential presented
 * by another device, or a stale copy, it freezes credential use, alerts the
 * member's app and reports a content-free lifecycle event
 * (`alarm.credential_clone`) to its host. On the lifecycle event `deleted`
 * it reports `vault_deleted`. The parent records either on the vault row:
 *
 *   alarm = { kind, alarm_id: <ULID>, at: <epoch s> }, alarm_pending = true
 *
 * This function (behind an event-source filter on `alarm_pending = true`)
 * queues the alarm's email as its own message (lambda/shared/mail-enqueue.ts)
 * from the stream record's own image: the alarm that record names, with no
 * check against the live row, so a newer alarm that has replaced it on the
 * row cannot make it lost. The mail-jobs worker sends it, once
 * (lambda/jobs/mail-jobs.ts). Then, if the row still names the alarm and it
 * is pending, the mark goes (conditional on `alarm_id`, so a newer alarm
 * keeps its own), with `alarm.handled_at`. A failed queueing throws and
 * leaves the mark: the stream retries the record, then the 15-minute sweep
 * hands off every row whose mark is more than 10 minutes old.
 *
 * A deleted vault (§12.5): after its message is queued, the member's pointer
 * row goes (if it still names this vault and no setup code that could be
 * live, POINTER_KEEP_S), then the vault row (still `deleted`), in this
 * order: the vault row is what a retry starts from. Before the row goes,
 * its record is put (MEMBER-API 2.11.0, `vdeleted#<vault_id>` in the
 * vault-requests table: the app public keys, `deleted_at`, the cause,
 * `expires_at` 90 days), so that the vault's own app is still told `410
 * vault_deleted`; a row whose record could not be written stays, and the run
 * throws. While the parent's attachment sweep is pending (release A,
 * VAULT-HOST-PROTOCOL P15: `att_sweep_pending`) the row is kept, stamped
 * `alarm.handled_at` as the mark goes, and removed when a later record (the
 * parent's removal of `att_sweep_pending`), or the sweep, shows it
 * `deleted`, handled and swept (a second event-source filter).
 *
 * The alarm carries no secrets and neither does the message. Nothing here is
 * a security decision: the vault has already frozen and alerted the app.
 */
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { ENROLL_CODE_TTL_S } from '../shared/enroll-code';
import { enqueueMail } from '../shared/mail-enqueue';
import { vaultPointerKey } from '../shared/members';
import { type CheckSource, checkWaiting, scanParts } from '../shared/pending-jobs';
import { VAULT_TOMBSTONE_TTL_S, type VaultTombstone, tombstoneCause, tombstoneKey, vaultAppKeys } from '../shared/vault-tombstone';

export { MAX_MAILS_PER_DAY } from '../shared/mail-queue';

/** A pointer naming a setup code is kept this long after it was last written: twice a code's life. */
export const POINTER_KEEP_S = 2 * ENROLL_CODE_TTL_S;

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const ALARM_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;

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
 * The mark goes, once the alarm's email is queued: `alarm_pending` is
 * removed and the alarm stamped `handled_at` (for a deletion notice it tells
 * the follow-up that the row may go). Only while the row names this alarm.
 */
async function finish(vaultId: string, alarmId: string): Promise<void> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.vaults(),
        Key: { vault_id: vaultId },
        UpdateExpression: 'SET alarm.handled_at = :now REMOVE alarm_pending',
        ConditionExpression: 'alarm.alarm_id = :id',
        ExpressionAttributeValues: { ':now': Math.floor(Date.now() / 1000), ':id': alarmId },
      }),
    );
  } catch (e) {
    if (!isCcf(e)) throw e; // the row is gone, or a newer alarm replaced this one
  }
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
  if (!(await removeVaultRow(row))) await finish(vaultId, alarmId);
}

/** A deleted vault's row whose notice was handled and whose sweep is done: the follow-up removes it. */
const sweptAndHandled = (row: AlarmRow) =>
  row.alarm_pending === undefined &&
  row.att_sweep_pending === undefined &&
  row.state === 'deleted' &&
  row.alarm?.kind === 'vault_deleted' &&
  typeof row.alarm.handled_at === 'number';

/** `queued`: its email is in the queue (the row's mark gone, or the row no longer naming it). */
export type Outcome = 'ignored' | 'queued' | 'removed';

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
  return handOff(image, alarmId);
}

const pendingAlarm = (row: Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>): string | null => {
  const id = row.alarm?.alarm_id;
  return row.alarm_pending === true && typeof id === 'string' && ALARM_ID_RE.test(id) && typeof row.vault_id === 'string' && VAULT_ID_RE.test(row.vault_id) ? id : null;
};

/**
 * Queue the email of the alarm `row` names (the stream's image, or the row
 * the sweep read), then the row's own work: only while the live row still
 * names the alarm and it is pending.
 */
async function handOff(row: AlarmRow, alarmId: string): Promise<'queued'> {
  const a = row.alarm!;
  await enqueueMail({
    v: 1,
    type: 'vault_alarm',
    vault_id: row.vault_id,
    ...(typeof row.user_guid === 'string' && GUID_RE.test(row.user_guid) ? { user_guid: row.user_guid } : {}),
    kind: typeof a.kind === 'string' ? a.kind : 'unknown',
    alarm_id: alarmId,
    at: typeof a.at === 'number' && Number.isFinite(a.at) ? a.at : null,
    enqueued_at: new Date(Date.now()).toISOString(),
  });
  const live = await readRow(row.vault_id);
  if (!names(live, alarmId) || live.alarm_pending !== true) return 'queued';
  if (live.alarm?.kind === 'vault_deleted') await removeRows(live, alarmId);
  else await finish(row.vault_id, alarmId);
  return 'queued';
}

type Waiting = Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending'>;

/** One row of the sweep; whether it is settled. */
async function workWaiting(row: Waiting): Promise<boolean> {
  if (row.alarm_pending === true) {
    const id = pendingAlarm(row);
    if (!id) return false;
    // The scan does not show whose the row is: hand off from the row as it is now.
    const live = await readRow(row.vault_id);
    if (names(live, id) && live.alarm_pending === true) await handOff(live, id);
    return true;
  }
  const live = await readRow(row.vault_id);
  return !live || (sweptAndHandled(live) && (await removeVaultRow(live)));
}

/**
 * Every 15 minutes: the alarms whose mark the stream did not take away (the
 * hand-off failed past its retries, or the record expired unread), and the
 * deleted rows the follow-up should have removed. Writes VaultAlarmsWaiting
 * (EMF) at every run. A row that only waits to be removed counts from when
 * its notice was handled.
 */
export async function checkAlarms(): Promise<{ found: number; settled: number; waiting: number }> {
  // Names only the attributes this job's Scan may name (lib/vault/access.ts).
  const rows: CheckSource<Waiting>[] = scanParts<Waiting>({
    TableName: table.vaults(),
    ProjectionExpression: 'vault_id, alarm, alarm_pending',
    FilterExpression: 'alarm_pending = :t OR (#s = :deleted AND alarm.kind = :kind AND attribute_exists(alarm.handled_at) AND attribute_not_exists(att_sweep_pending))',
    ExpressionAttributeNames: { '#s': 'state' },
    ExpressionAttributeValues: { ':t': true, ':deleted': 'deleted', ':kind': 'vault_deleted' },
    Select: 'SPECIFIC_ATTRIBUTES',
  });
  const r = await checkWaiting(
    'vault alarm',
    rows,
    (row) => (row.alarm_pending === true ? row.alarm?.at : row.alarm?.handled_at),
    (row) => (row.alarm_pending === true ? `${row.vault_id}#${String(row.alarm?.alarm_id)}` : `removal#${row.vault_id}`),
    workWaiting,
  );
  count('VaultAlarmsWaiting', r.waiting);
  jobDone(JOBS.vaultAlarmsWaiting);
  return r;
}

export const handler = async (event: DynamoDBStreamEvent | { task: 'waiting' }): Promise<unknown> => {
  if ('task' in event && event.task === 'waiting') return checkAlarms();
  for (const rec of (event as DynamoDBStreamEvent).Records) await processRecord(rec);
  return undefined;
};
