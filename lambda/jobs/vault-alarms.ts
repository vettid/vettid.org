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
 * MAX_MAILS_PER_DAY alarm emails go out per vault per UTC day, counted when
 * SES accepted them, each alarm once (its id in a set); further alarms are
 * audited, not mailed. An email that went out but could not be counted
 * does not count: the limit then lets one more through (fail-open, on
 * purpose).
 *
 * Once only: what became of an alarm (its email accepted by SES, or not to
 * be mailed and why, and that this was audited) is recorded in the
 * ratelimits table, and a run that finds the record does not do it again.
 * Where writing the record fails and a later step of the same run too, the
 * member gets the email a second time: for these two emails twice is better
 * than never.
 *
 * A newer alarm replaces the one on the row, also one that is not mailed
 * yet (another clone alarm, or `vault_deleted`). So before anything else a
 * run writes the alarm to what is owed (one item in the ratelimits table,
 * `vault-alarm-owed`, an attribute per alarm), and the run that settles it
 * removes it from there last. The check reads that item as well as the
 * rows: an owed alarm that no row names any more is mailed from what is
 * owed (or from its stream record), and no row is touched. The check owes
 * an alarm too, before it tries it or leaves it pending. A record of what
 * became of it that cannot be written is kept in its owed entry instead,
 * and the alarm stays owed until the record exists. Lost is only an alarm
 * that a newer one replaced before any run owed it: every stream record of
 * it failed first (the ratelimits table refusing writes for the stream's
 * tries) or expired unread (the stream more than 24 hours behind), and
 * the check had not come round to it. The item holds a few thousand alarms
 * (400 KB); past that a run fails, and the stream retries.
 *
 * An email SES refuses (`MessageRejected`) leaves the alarm pending: every
 * check tries again. Once the alarm is a day old, any failed send gives it
 * up (audit: reason `rejected` or `send_failed`, and the error's name). A
 * deleted vault's rows wait for that too: until then the vault row answers
 * as a deleted vault does, and a new enrollment is not held up by it.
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
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { audit } from '../shared/audit';
import { ddb, env, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { sendMail } from '../shared/mail';
import { ENROLL_CODE_TTL_S } from '../shared/enroll-code';
import { vaultPointerKey } from '../shared/members';
import { CHECK_AFTER_S, type CheckSource, REFUSED_FOR_S, checkWaiting, scanParts, waitedSeconds, withLock } from '../shared/pending-jobs';
import type { MemberItem } from '../shared/model';
import { VAULT_TOMBSTONE_TTL_S, type VaultTombstone, tombstoneCause, tombstoneKey, vaultAppKeys } from '../shared/vault-tombstone';

export const MAX_MAILS_PER_DAY = 4;
const DAY_S = 86_400;
/** How long the record of what became of an alarm is kept: far past any retry. */
const SENT_TTL_S = 30 * DAY_S;
/**
 * An owed entry is never mailed from once its alarm is this old: well
 * inside SENT_TTL_S, so an entry whose removal failed cannot outlive the
 * record that says it was settled and be mailed again. The check keeps
 * such an entry as waiting (and logs it) until it can be released.
 */
export const OWED_FOR_S = 7 * DAY_S;

/** Keys in the ratelimits table (the role may name no others, member-api-stack). */
const countKey = (vaultId: string, day: number) => `vault-alarm-mail#${vaultId}#${day}`;
const sentKey = (vaultId: string, alarmId: string) => `vault-alarm-sent#${vaultId}#${alarmId}`;
const lockKey = (vaultId: string) => `vault-alarm-lock#${vaultId}`;
const OWED_KEY = 'vault-alarm-owed';
const owedName = (vaultId: string, alarmId: string) => `${vaultId}#${alarmId}`;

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
  alarm?: { kind?: unknown; alarm_id?: unknown; at?: unknown; emailed_at?: unknown; handled_at?: unknown };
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
  /** SES accepted the email; else `reason` (and for a failed send `error`, its name). */
  mailed: boolean;
  reason?: string;
  error?: string;
  audited?: boolean;
}

/** An alarm that is not settled yet, as the item of what is owed keeps it: what mailing it needs. */
interface Owed {
  vault_id: string;
  user_guid?: string;
  alarm: { kind?: unknown; alarm_id: string; at?: unknown };
  /** What became of it, where its record could not be written (recordDone). */
  done?: Done;
}

/** Before a run does anything else for an alarm (or leaves it to the check): kept apart from the row, which a newer alarm overwrites. */
async function owe(row: AlarmRow, alarmId: string): Promise<void> {
  const entry: Owed = {
    vault_id: row.vault_id,
    ...(typeof row.user_guid === 'string' ? { user_guid: row.user_guid } : {}),
    alarm: { kind: row.alarm?.kind, alarm_id: alarmId, at: row.alarm?.at },
  };
  await ddb.send(
    new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key: OWED_KEY },
      UpdateExpression: 'SET #e = if_not_exists(#e, :v)',
      ExpressionAttributeNames: { '#e': owedName(row.vault_id, alarmId) },
      ExpressionAttributeValues: { ':v': entry },
    }),
  );
}

/** Settled: no longer owed; whether the entry went. A failure leaves it to the check, which finds it settled. */
async function unowe(vaultId: string, alarmId: string): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key: OWED_KEY },
        UpdateExpression: 'REMOVE #e',
        ExpressionAttributeNames: { '#e': owedName(vaultId, alarmId) },
      }),
    );
    return true;
  } catch (e) {
    console.error('vault alarm still owed', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
    return false;
  }
}

const dayOf = (s: number) => s - (s % DAY_S);

/** The vault's alarm emails of a UTC day: the ids of the alarms (and a count an older release kept). */
async function mailedOn(vaultId: string, day: number): Promise<number> {
  const item = (await ddb.send(new GetCommand({ TableName: table.ratelimits(), Key: { key: countKey(vaultId, day) }, ConsistentRead: true }))).Item;
  const ids = item?.ids;
  return (typeof ids?.size === 'number' ? ids.size : 0) + (Number(item?.count) || 0);
}

/** Counts an alarm's email once: a repeat of the same write (the SDK's, or a retry) adds nothing. */
const countMailed = (vaultId: string, alarmId: string, day: number) =>
  ddb.send(
    new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key: countKey(vaultId, day) },
      UpdateExpression: 'ADD ids :id SET expires_at = if_not_exists(expires_at, :exp)',
      ExpressionAttributeValues: { ':id': new Set([alarmId]), ':exp': day + DAY_S + 60 },
    }),
  );

/**
 * Whether the deletion this notice is about has its record (2.11.0) already:
 * that is written only after the notice was handled and audited.
 */
async function deletionRecorded(row: AlarmRow): Promise<boolean> {
  const at = row.alarm?.at;
  const item = (await ddb.send(new GetCommand({ TableName: table.vaultRequests(), Key: { request_id: tombstoneKey(row.vault_id) }, ConsistentRead: true }))).Item as VaultTombstone | undefined;
  return !!item && item.deleted_at === (typeof at === 'number' && Number.isFinite(at) ? at : null);
}

const fields = (d: Done): Done => ({
  mailed: d.mailed === true,
  ...(typeof d.reason === 'string' ? { reason: d.reason } : {}),
  ...(typeof d.error === 'string' ? { error: d.error } : {}),
  ...(d.audited === true ? { audited: true } : {}),
});

/** The further of two outcomes of one alarm: an audited one over one that is not. */
const further = (a: Done | undefined, b: Done | undefined): Done | undefined => (a?.audited ? a : b?.audited ? b : (a ?? b));

/**
 * What became of an alarm, as far as it got: its record, merged with what
 * its owed entry keeps where writing the record failed. `kept`: the record
 * covers that (else it is still to be written, and until then the alarm
 * stays owed).
 */
async function doneBefore(vaultId: string, alarmId: string): Promise<(Done & { kept: boolean }) | undefined> {
  const sentItem = (await ddb.send(new GetCommand({ TableName: table.ratelimits(), Key: { key: sentKey(vaultId, alarmId) }, ConsistentRead: true }))).Item as Done | undefined;
  const sent = sentItem ? fields(sentItem) : undefined;
  if (sent?.audited) return { ...sent, kept: true };
  const owed = (
    await ddb.send(
      new GetCommand({
        TableName: table.ratelimits(),
        Key: { key: OWED_KEY },
        ProjectionExpression: '#e',
        ExpressionAttributeNames: { '#e': owedName(vaultId, alarmId) },
        ConsistentRead: true,
      }),
    )
  ).Item?.[owedName(vaultId, alarmId)] as Owed | undefined;
  const done = further(sent, owed?.done ? fields(owed.done) : undefined);
  return done ? { ...done, kept: done === sent } : undefined;
}

/** A write after something that cannot be taken back: logged when it fails, as a retry would do that again. */
async function note(what: string, vaultId: string, alarmId: string, write: () => Promise<unknown>): Promise<void> {
  try {
    await write();
  } catch (e) {
    console.error(`vault alarm ${what}`, JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
  }
}

/**
 * Records what became of an alarm; whether the record was written. When it
 * was not, the alarm's owed entry keeps it (if that write works), so that
 * no run mails it again, and the alarm stays owed until the record exists.
 */
async function recordDone(vaultId: string, alarmId: string, done: Done): Promise<boolean> {
  try {
    await ddb.send(new PutCommand({ TableName: table.ratelimits(), Item: { key: sentKey(vaultId, alarmId), expires_at: Math.floor(Date.now() / 1000) + SENT_TTL_S, ...fields(done) } }));
    return true;
  } catch (e) {
    console.error('vault alarm not recorded', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name }));
  }
  await note('not kept as owed', vaultId, alarmId, () =>
    ddb.send(
      new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key: OWED_KEY },
        UpdateExpression: 'SET #e.done = :d',
        ConditionExpression: 'attribute_exists(#e)',
        ExpressionAttributeNames: { '#e': owedName(vaultId, alarmId) },
        ExpressionAttributeValues: { ':d': fields(done) },
      }),
    ));
  return false;
}

/**
 * No longer owed, once its record covers what became of it. Only under the
 * vault's lock, from a fresh read (never from what a scan saw: a run may
 * have kept an outcome in the entry since). Writes the record from what the
 * entry keeps if need be. Where neither keeps an audited outcome, a row
 * that still names the alarm and is settled (`emailed_at` or `handled_at`)
 * is the outcome: a run settles the row only after the audit. With no
 * outcome at all, a record that cannot be written, or an entry that cannot
 * be removed, the alarm stays owed. Whether it is no longer owed.
 */
async function release(vaultId: string, alarmId: string): Promise<boolean> {
  let done = await doneBefore(vaultId, alarmId);
  if (!done?.audited) {
    const row = await readRow(vaultId);
    const a = row?.alarm;
    if (names(row, alarmId) && row.alarm_pending !== true && (typeof a?.emailed_at === 'number' || typeof a?.handled_at === 'number')) {
      done = { ...(done ? fields(done) : {}), mailed: typeof a?.emailed_at === 'number', audited: true, kept: false };
    }
  }
  if (!done) return false;
  if (!done.kept && !(await recordDone(vaultId, alarmId, fields(done)))) return false;
  return unowe(vaultId, alarmId);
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
  if (!(await removeVaultRow(row))) await finish(vaultId, alarmId, 'handled_at');
}

/** A deleted vault's row whose notice was handled and whose sweep is done: the follow-up removes it. */
const sweptAndHandled = (row: AlarmRow) =>
  row.alarm_pending === undefined &&
  row.att_sweep_pending === undefined &&
  row.state === 'deleted' &&
  row.alarm?.kind === 'vault_deleted' &&
  typeof row.alarm.handled_at === 'number';

/**
 * `held`: SES refuses the email; the row stays pending. `left_to_check`: an old record, the scheduled check's.
 * `handled_before`: a deletion notice recorded by an earlier run; its entry is no longer owed.
 */
export type Outcome = 'ignored' | 'left_to_check' | 'claimed_elsewhere' | 'handled_before' | 'busy' | 'held' | 'mailed' | 'not_mailed' | 'removed';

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
    // Owed before the record can be done with: a newer alarm may replace this one before it is settled.
    await owe(image, alarmId);
    if (waitedSeconds(live.alarm?.at, Math.floor(Date.now() / 1000)) >= CHECK_AFTER_S) return 'left_to_check';
  } else {
    // Replaced, or the row gone: a late image of an alarm that is settled does nothing.
    if ((await doneBefore(image.vault_id, alarmId))?.audited) return 'claimed_elsewhere';
    await owe(image, alarmId);
  }
  // Busy or refused, it is owed: the check takes it up.
  return handleAlarm(image.vault_id, alarmId, image, true);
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
async function handleAlarm(vaultId: string, alarmId: string, image?: AlarmRow, owed = false): Promise<Outcome> {
  return withLock(lockKey(vaultId), async () => {
    // Read under the lock: the run that held it before may just have finished.
    const row = await readRow(vaultId);
    if (names(row, alarmId)) {
      if (row.alarm_pending !== true) return 'claimed_elsewhere';
      // The check's run: owed before it is tried or left pending (its stream records may never have run).
      if (!owed) await owe(row, alarmId);
      return notice(row, alarmId, true);
    }
    return image ? notice(image, alarmId, false) : 'claimed_elsewhere';
  });
}

/** `onRow`: the alarm is the one pending on its row, which the end of the work is written to. */
async function notice(row: AlarmRow, alarmId: string, onRow: boolean): Promise<'claimed_elsewhere' | 'handled_before' | 'held' | 'mailed' | 'not_mailed'> {
  const vaultId = row.vault_id;
  const a = row.alarm!;
  const kind = typeof a.kind === 'string' ? a.kind : '';
  const limited = !UNLIMITED.has(kind);
  // The day is chosen once, for the count read and the count written.
  const day = dayOf(Math.floor(Date.now() / 1000));
  const before = await doneBefore(vaultId, alarmId);
  if (before?.audited && !onRow) {
    await release(vaultId, alarmId);
    return 'claimed_elsewhere';
  }

  /** `kept`: a record of it exists already. Owed until one does. */
  const end = async (done: Done, kept = false) => {
    const { mailed, reason, error } = done;
    if (!done.audited) {
      await audit('system', 'vault.alarm_email', row.user_guid ?? '', { vault_id: vaultId, kind, alarm_id: alarmId, mailed, ...(reason ? { reason } : {}), ...(error ? { error } : {}) });
      // A record without the audit does not cover this.
      kept = await recordDone(vaultId, alarmId, { ...fields(done), audited: true });
    } else if (!kept) {
      kept = await recordDone(vaultId, alarmId, fields(done));
    }
    if (onRow) {
      if (kind === 'vault_deleted') await removeRows(row, alarmId);
      else await finish(vaultId, alarmId, mailed ? 'emailed_at' : 'handled_at');
    }
    if (kept) await unowe(vaultId, alarmId);
    return mailed ? ('mailed' as const) : ('not_mailed' as const);
  };

  if (before) return end(fields(before), before.kept);
  if (kind === 'vault_deleted' && (await deletionRecorded(row))) {
    // Handled and audited before; only what records that failed. Not mailed again.
    if (onRow) await removeRows(row, alarmId);
    // Settled here: the check counts it so, unless the entry stays (it then tries to release it).
    return (await unowe(vaultId, alarmId)) ? 'handled_before' : 'claimed_elsewhere';
  }
  const mail = MAILS[kind];
  if (!mail) return end({ mailed: false, reason: 'unknown_kind' });
  if (!row.user_guid) return end({ mailed: false, reason: 'no_member' });
  if (limited && (await mailedOn(vaultId, day)) >= MAX_MAILS_PER_DAY) return end({ mailed: false, reason: 'rate_limited' });
  const m = (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: row.user_guid } }))).Item as MemberItem | undefined;
  if (!m?.email) return end({ mailed: false, reason: 'no_member' });

  const at = typeof a.at === 'number' && Number.isFinite(a.at) ? new Date(a.at * 1000).toISOString() : 'an unknown time';
  try {
    await sendMail(m.email, mail.subject, mail.text(at));
  } catch (e) {
    const name = (e as Error).name;
    // Never log the address or the error object.
    console.error('vault alarm mail failed', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: name }));
    const refused = name === 'MessageRejected';
    if (refused) count('VaultAlarmMailsRefused', 1);
    // A day after the alarm, whatever the failure: given up, and audited.
    if (waitedSeconds(a.at, Math.floor(Date.now() / 1000)) >= REFUSED_FOR_S) return end({ mailed: false, reason: refused ? 'rejected' : 'send_failed', error: name });
    if (!refused) throw e;
    return 'held';
  }
  const kept = await recordDone(vaultId, alarmId, { mailed: true });
  if (limited) await note('mail not counted', vaultId, alarmId, () => countMailed(vaultId, alarmId, day));
  return end({ mailed: true }, kept);
}

type Waiting = Pick<AlarmRow, 'vault_id' | 'alarm' | 'alarm_pending' | 'user_guid'> & { owed?: true; done?: Done };

/** The alarms owed: one page, the item of what is owed. */
const owedAlarms: CheckSource<Waiting> = async function* () {
  const item = (await ddb.send(new GetCommand({ TableName: table.ratelimits(), Key: { key: OWED_KEY }, ConsistentRead: true }))).Item ?? {};
  const rows = Object.entries(item)
    .filter(([k]) => k !== 'key')
    .map(([, v]) => ({ ...(v as Owed), alarm_pending: true, owed: true as const }));
  yield { rows, more: false };
};

/** One row of the check; whether it is settled. */
async function workWaiting(row: Waiting): Promise<boolean> {
  if (row.alarm_pending === true) {
    const id = pendingAlarm(row);
    if (!id) return false;
    if (row.owed && waitedSeconds(row.alarm?.at, Math.floor(Date.now() / 1000)) >= OWED_FOR_S) {
      // Too old to mail from: its record may have expired. Released if it can be, else kept waiting.
      if ((await withLock(lockKey(row.vault_id), () => release(row.vault_id, id))) === true) return true;
      console.error('vault alarm owed too long', JSON.stringify({ vault_id: row.vault_id, alarm_id: id }));
      return false;
    }
    // An owed alarm is mailed from what was owed when no row names it any more.
    const out = await handleAlarm(row.vault_id, id, row.owed ? (row as AlarmRow) : undefined, row.owed === true);
    if (row.owed && out === 'claimed_elsewhere') {
      // Under the lock, from a fresh read: not from the scan's copy of the entry.
      return (await withLock(lockKey(row.vault_id), () => release(row.vault_id, id))) === true;
    }
    if (out === 'busy' && !row.owed) {
      // Left pending: owed, from the row as it is (the scan does not show whose it is).
      const live = await readRow(row.vault_id);
      if (names(live, id) && live.alarm_pending === true) await owe(live, id);
    }
    return out !== 'busy' && out !== 'held';
  }
  const live = await readRow(row.vault_id);
  return !live || (sweptAndHandled(live) && (await removeVaultRow(live)));
}

/**
 * Every 15 minutes: the alarms and follow-ups the stream did not bring, or
 * gave up on, and the alarms owed. Writes VaultAlarmsWaiting (EMF) at every
 * run. A row that only waits to be removed counts from when its notice was
 * handled.
 */
export async function checkAlarms(): Promise<{ found: number; settled: number; waiting: number }> {
  // The rows with an alarm pending, and those the follow-up should have removed (deleted, handled, no sweep
  // pending). Names only the attributes this job's Scan may name (lib/vault/access.ts).
  const rows = scanParts<Waiting>({
    TableName: table.vaults(),
    ProjectionExpression: 'vault_id, alarm, alarm_pending',
    FilterExpression: 'alarm_pending = :t OR (#s = :deleted AND alarm.kind = :kind AND attribute_exists(alarm.handled_at) AND attribute_not_exists(att_sweep_pending))',
    ExpressionAttributeNames: { '#s': 'state' },
    ExpressionAttributeValues: { ':t': true, ':deleted': 'deleted', ':kind': 'vault_deleted' },
    Select: 'SPECIFIC_ATTRIBUTES',
  });
  const r = await checkWaiting(
    'vault alarm',
    [owedAlarms, ...rows],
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
