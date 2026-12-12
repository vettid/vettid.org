/**
 * Vaults table stream → name changes from the vault (MEMBER-API 2.2.0 "Name
 * changes from the vault", VAULT-MESSAGING 0.18.0 §10.8, §11.5).
 *
 * Members change their names only in the app: the vault checks the PIN and
 * the credential password and reports the host event `account_name`; the
 * parent records it on the vault row:
 *
 *   name_change = { seq, first_name, last_name, at: <epoch s> },
 *   name_change_pending = true
 *
 * This job (behind an event-source filter on `name_change_pending = true`)
 * reads the row, refuses the request (`account`, `invalid`, `too_soon`) or
 * applies it to the member row (conditional on `name_changed_at` unchanged,
 * so two racing requests cannot both pass the 30 days), audits, queues the
 * member's email after an applied change, and with its last write puts
 * `name_change_result = {seq, status, reason?}` on the vault row and removes
 * `name_change_pending`. It then asks vettid-org-member-account-push to send
 * the running vault its new snapshot, whose `name_change.last` settles the
 * request. One run at a time per member (a lock).
 *
 * A failed run throws and leaves the vault row as it is
 * (lambda/shared/pending-jobs.ts says who tries again, and why nothing is
 * written to the row before the end). A retried run recognizes a change it
 * already applied (the member row's `name_change_applied`), whatever the
 * account's state is by then.
 *
 * The audit entry and the email of an applied change: the write that
 * applies the change also sets `name_change_applied.notice_pending`, which
 * means "applied, its email not queued yet". Every run for the member, also
 * one for a newer request, for another vault, or one whose row is gone or
 * replaced (found from the stream image's `user_guid`), first writes the
 * change's audit entry (once: `audited_at`) and queues its email
 * (lambda/shared/mail-enqueue.ts; the mail-jobs worker sends it, once), and
 * only then removes the marker, conditional on the change's `vault_id` and
 * `seq` (`queueNotice`). A failed queueing throws and leaves the marker.
 * Accepted gap: a sweep run that ends between applying a change and
 * queueing its email, after which the vault row is deleted before any later
 * run for the member: the marker waits for the member's next run.
 */
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { NAME_CHANGE_INTERVAL_MS, NameChangeReason, pushAccountSnapshot } from '../shared/account-snapshot';
import { audit } from '../shared/audit';
import { ddb, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { enqueueMail } from '../shared/mail-enqueue';
import { vaultPointerKey } from '../shared/members';
import { normalizeName } from '../shared/names';
import { CHECK_AFTER_S, checkWaiting, scanParts, waitedSeconds, withLock } from '../shared/pending-jobs';
import type { MemberItem } from '../shared/model';

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;
/** Member-row update attempts when a concurrent change moves name_changed_at. */
const APPLY_ATTEMPTS = 3;

/** Key in the ratelimits table (the role may name no other, member-api-stack). */
const lockKey = (of: string) => `vault-name-lock#${of}`;

/** `left_to_check`: an old record, the scheduled check's. */
export type Outcome = 'ignored' | 'left_to_check' | 'claimed_elsewhere' | 'busy' | 'applied' | 'refused' | 'superseded';

interface NameRow {
  vault_id?: unknown;
  user_guid?: unknown;
  state?: unknown;
  name_change?: { seq?: unknown; first_name?: unknown; last_name?: unknown; at?: unknown };
  name_change_pending?: unknown;
  name_change_result?: { seq?: unknown };
}

const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';

/** The registration rule (lambda/shared/names.ts); re-exported for tests. */
export { normalizeName };

/** The row as it is now, if this request is still the one pending on it. */
async function pendingRow(vaultId: string, seq: number): Promise<NameRow | null> {
  const row = (await ddb.send(new GetCommand({ TableName: table.vaults(), Key: { vault_id: vaultId }, ConsistentRead: true }))).Item as NameRow | undefined;
  return row && row.name_change_pending === true && row.name_change?.seq === seq ? row : null;
}

/**
 * The last write: the outcome, and the request no longer pending. Without a
 * result only the latter (a result for a later request is stored already).
 * False when a newer request took the row's place, or the row is gone.
 */
async function finish(vaultId: string, seq: number, result: Record<string, unknown> | null): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.vaults(),
        Key: { vault_id: vaultId },
        UpdateExpression: `${result ? 'SET name_change_result = :r ' : ''}REMOVE name_change_pending`,
        ConditionExpression: 'attribute_exists(vault_id) AND name_change.seq = :seq',
        ExpressionAttributeValues: { ':seq': seq, ...(result ? { ':r': result } : {}) },
      }),
    );
    return true;
  } catch (e) {
    if (isCcf(e)) return false;
    throw e;
  }
}

const getMember = async (guid: string) =>
  (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: guid }, ConsistentRead: true }))).Item as MemberItem | undefined;

async function isCurrentVault(guid: string, vaultId: string): Promise<boolean> {
  const p = await ddb.send(new GetCommand({ TableName: table.vaults(), Key: { vault_id: vaultPointerKey(guid) }, ConsistentRead: true }));
  return p.Item?.current_vault_id === vaultId;
}

type Decision = { status: 'applied'; first: string; last: string; done: boolean } | { status: 'refused'; reason: NameChangeReason };

function decide(m: MemberItem | undefined, current: boolean, vaultId: string, seq: number, first: string | null, last: string | null, now: number): Decision {
  if (!m) return { status: 'refused', reason: 'account' };
  // A retried run after this very change was applied: whatever has become of the account or the vault since.
  const done = m.name_change_applied;
  if (done && done.vault_id === vaultId && done.seq === seq) return { status: 'applied', first: m.first_name, last: m.last_name, done: true };
  if (!current || m.account_status !== 'active' || (m.state !== 'registered' && m.state !== 'member')) return { status: 'refused', reason: 'account' };
  if (first === null || last === null || (first === m.first_name && last === m.last_name)) return { status: 'refused', reason: 'invalid' };
  const changed = m.name_changed_at ? Date.parse(m.name_changed_at) : NaN;
  if (Number.isFinite(changed) && now < changed + NAME_CHANGE_INTERVAL_MS) return { status: 'refused', reason: 'too_soon' };
  return { status: 'applied', first, last, done: false };
}

/** The member-row write, which also says that the change's audit entry and email are owed; false when name_changed_at moved (a concurrent change won) or the member is gone. */
async function apply(m: MemberItem, vaultId: string, seq: number, first: string, last: string, nowIso: string): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.members(),
        Key: { user_guid: m.user_guid },
        UpdateExpression: 'SET first_name = :f, last_name = :l, name_changed_at = :now, name_change_applied = :a, updated_at = :now',
        ConditionExpression: m.name_changed_at ? 'attribute_exists(user_guid) AND name_changed_at = :prev' : 'attribute_exists(user_guid) AND attribute_not_exists(name_changed_at)',
        ExpressionAttributeValues: {
          ':f': first,
          ':l': last,
          ':now': nowIso,
          ':a': { vault_id: vaultId, seq, first_name: m.first_name, last_name: m.last_name, notice_pending: true },
          ...(m.name_changed_at ? { ':prev': m.name_changed_at } : {}),
        },
      }),
    );
    return true;
  } catch (e) {
    if (isCcf(e)) return false;
    throw e;
  }
}

/** A write to the record of one applied change; nothing when another change has replaced it, or the member is gone. */
async function noteApplied(guid: string, of: { vault_id: string; seq: number }, expression: string, values: Record<string, unknown> = {}): Promise<void> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.members(),
        Key: { user_guid: guid },
        UpdateExpression: expression,
        ConditionExpression: 'name_change_applied.vault_id = :v AND name_change_applied.seq = :seq',
        ExpressionAttributeValues: { ...values, ':v': of.vault_id, ':seq': of.seq },
      }),
    );
  } catch (e) {
    if (!isCcf(e)) throw e;
  }
}

/**
 * What the member's last applied change still owes: its audit entry, then
 * its email queued; then the marker goes. Reads the names now on the row as
 * the change's new names: only this job changes them.
 */
async function queueNotice(m: MemberItem): Promise<void> {
  const guid = m.user_guid;
  const of = m.name_change_applied;
  if (!of?.notice_pending) return;
  const ids = { vault_id: of.vault_id, seq: of.seq };
  const now = () => new Date(Date.now()).toISOString();
  /**
   * Done already, so a failed record may not fail the run. Tried twice: if
   * it is not recorded, the step is done again by the member's next run (a
   * second message is harmless: the worker sends each change's email once).
   */
  const note = async (what: string, expression: string) => {
    for (let i = 0; i < 2; i++) {
      try {
        return await noteApplied(guid, of, expression, { ':now': now() });
      } catch (e) {
        console.error(`name change ${what} not recorded`, JSON.stringify({ ...ids, error: (e as Error).name }));
      }
    }
  };
  if (!of.audited_at) {
    await audit('system', 'member.name_change', guid, {
      ...ids,
      from: { first_name: of.first_name, last_name: of.last_name },
      to: { first_name: m.first_name, last_name: m.last_name },
    });
    await note('audit', 'SET name_change_applied.audited_at = :now');
  }
  await enqueueMail({
    v: 1,
    type: 'name_change',
    vault_id: of.vault_id,
    user_guid: guid,
    seq: of.seq,
    // This change is the member row's last (only a newer one replaces `name_change_applied`).
    ...(m.name_changed_at ? { changed_at: m.name_changed_at } : {}),
    enqueued_at: now(),
  });
  await note('queueing', 'REMOVE name_change_applied.notice_pending, name_change_applied.given_up');
}

/**
 * Before anything else for a member: the email of a change applied but not
 * queued yet, under the member's lock. 'busy' when another run holds it.
 * Exported for scripts/ops/mail-jobs-migrate.ts.
 */
export async function queuePending(guid: string): Promise<'busy' | void> {
  const m = await getMember(guid);
  if (!m?.name_change_applied?.notice_pending) return;
  const out = await withLock(lockKey(guid), async () => {
    const again = await getMember(guid);
    if (again) await queueNotice(again);
  });
  if (out === 'busy') return 'busy';
}

/** Handle one stream record. Exported for tests. */
export async function processRecord(rec: DynamoDBRecord): Promise<Outcome> {
  if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) return 'ignored';
  const row = unmarshall(rec.dynamodb.NewImage as Parameters<typeof unmarshall>[0]) as NameRow;
  if (pendingIds(row) && waitedSeconds(row.name_change?.at, Math.floor(Date.now() / 1000)) >= CHECK_AFTER_S) return 'left_to_check';
  return processPending(row);
}

function pendingIds(row: NameRow): { vaultId: string; seq: number } | null {
  const seq = row.name_change?.seq;
  if (row.name_change_pending !== true || typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 1) return null;
  return typeof row.vault_id === 'string' && VAULT_ID_RE.test(row.vault_id) ? { vaultId: row.vault_id, seq } : null;
}
const guidOf = (row: NameRow) => (typeof row.user_guid === 'string' && GUID_RE.test(row.user_guid) ? row.user_guid : null);

/**
 * Handle the request pending on a row (as a stream record or the scheduled
 * check shows it). 'claimed_elsewhere': no longer pending, or replaced by a
 * newer request, which has a record of its own and settles what this one
 * still owes. 'busy': another run is at work for the member, and the row
 * stays pending until a later check.
 */
async function processPending(seen: NameRow): Promise<Outcome> {
  const ids = pendingIds(seen);
  if (!ids) return 'ignored';
  const { vaultId, seq } = ids;
  // First what the member's last change still owes, found from the image (the live row may be gone or replaced).
  const seenGuid = guidOf(seen);
  if (seenGuid && (await queuePending(seenGuid)) === 'busy') return 'busy';
  // The lock is per member (what an applied change owes is on the member row); the scan does not show whose the row is.
  const found = await pendingRow(vaultId, seq);
  if (!found) return 'claimed_elsewhere';
  const out = await withLock(lockKey(guidOf(found) ?? vaultId), async () => {
    // Read again under the lock: the run that held it before may just have finished.
    const row = await pendingRow(vaultId, seq);
    return row ? settle(row, vaultId, seq) : ('claimed_elsewhere' as const);
  });
  if (typeof out === 'string') return out;
  // Best effort: with no live lease, or on a failure, the next unlock carries the snapshot.
  if (out.guid) await pushAccountSnapshot(out.guid);
  return out.status;
}

async function settle(row: NameRow, vaultId: string, seq: number): Promise<'superseded' | { status: 'applied' | 'refused'; guid: string | null }> {
  const guid = guidOf(row);
  const before = guid ? await getMember(guid) : undefined;
  if (before) await queueNotice(before);
  const stored = row.name_change_result?.seq;
  if (typeof stored === 'number' && stored > seq) {
    await finish(vaultId, seq, null);
    return 'superseded';
  }
  const first = normalizeName(row.name_change!.first_name);
  const last = normalizeName(row.name_change!.last_name);
  let decision: Decision = { status: 'refused', reason: 'account' };
  if (guid) {
    const current = row.state !== 'deleted' && (await isCurrentVault(guid, vaultId));
    for (let i = 0; ; i++) {
      const m = await getMember(guid);
      const now = Date.now();
      decision = decide(m, current, vaultId, seq, first, last, now);
      if (decision.status !== 'applied' || decision.done) break;
      if (await apply(m!, vaultId, seq, decision.first, decision.last, new Date(now).toISOString())) {
        const changed = await getMember(guid);
        if (changed) await queueNotice(changed);
        break;
      }
      // name_changed_at moved under us: re-read and decide again (now too_soon, or the member is gone).
      if (i + 1 >= APPLY_ATTEMPTS) throw new Error('name change: member row kept changing');
    }
  }
  let result: { seq: number; status: 'applied' } | { seq: number; status: 'refused'; reason: NameChangeReason };
  if (decision.status === 'applied') {
    result = { seq, status: 'applied' };
  } else {
    await audit('system', 'member.name_change_refused', guid ?? '', { vault_id: vaultId, seq, reason: decision.reason });
    result = { seq, status: 'refused', reason: decision.reason };
  }
  return (await finish(vaultId, seq, result)) ? { status: result.status, guid } : 'superseded';
}

/** Every 15 minutes: the requests the stream did not bring, or gave up on. Writes VaultNameChangesWaiting (EMF) at every run. */
export async function checkNames(): Promise<{ found: number; settled: number; waiting: number }> {
  // Only the attributes this job's Scan may name (lib/vault/access.ts).
  const parts = scanParts<NameRow & { vault_id: string }>({
    TableName: table.vaults(),
    ProjectionExpression: 'vault_id, name_change, name_change_pending',
    FilterExpression: 'name_change_pending = :t',
    ExpressionAttributeValues: { ':t': true },
    Select: 'SPECIFIC_ATTRIBUTES',
  });
  const r = await checkWaiting('name change', parts, (row) => row.name_change?.at, (row) => `${row.vault_id}#${row.name_change?.seq}`, async (row) => {
    const out = await processPending(row);
    return out !== 'busy' && out !== 'ignored';
  });
  count('VaultNameChangesWaiting', r.waiting);
  jobDone(JOBS.vaultNamesWaiting);
  return r;
}

export const handler = async (event: DynamoDBStreamEvent | { task: 'waiting' }): Promise<unknown> => {
  if ('task' in event && event.task === 'waiting') return checkNames();
  for (const rec of (event as DynamoDBStreamEvent).Records) await processRecord(rec);
  return undefined;
};
