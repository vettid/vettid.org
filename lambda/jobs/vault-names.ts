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
 * `seq` (`queueNotice`). A failed queueing, or a failed removal of the
 * marker after it, throws and leaves the marker: the run is tried again,
 * and queueing again is harmless (the worker sends each email once).
 *
 * A pending notice is found by every path, not only through the vault row:
 * the stream record's image (before its age and live-row exits), the
 * 15-minute sweep's own source (members whose top-level `name_notice_pending`
 * is set, the sparse index `notice-index` of the members table, which the
 * apply write sets and the marker's removal clears with the marker), and
 * the member's next run. A notice whose member is busy is a retry, not
 * success.
 */
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { GetCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { NAME_CHANGE_INTERVAL_MS, NameChangeReason, pushAccountSnapshot } from '../shared/account-snapshot';
import { audit } from '../shared/audit';
import { ddb, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { enqueueMail } from '../shared/mail-enqueue';
import { vaultPointerKey } from '../shared/members';
import { normalizeName } from '../shared/names';
import { CHECK_AFTER_S, type CheckSource, checkWaiting, scanParts, waitedSeconds, withLock } from '../shared/pending-jobs';
import type { MemberItem } from '../shared/model';

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;
/** Member-row update attempts when a concurrent change moves name_changed_at. */
const APPLY_ATTEMPTS = 3;

/**
 * The sparse index of the members table (`notice-index`: partition key
 * `name_notice_pending`, sort key `name_notice_at` in epoch seconds): a
 * member row is in it exactly while its change's notice is pending. Set by
 * the write that applies the change, cleared with the marker.
 */
export const NOTICE_INDEX = 'notice-index';
const NOTICE_INDEX_SET = 'name_notice_pending = :y, name_notice_at = :at';
const NOTICE_INDEX_REMOVE = 'name_notice_pending, name_notice_at';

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
        UpdateExpression: `SET first_name = :f, last_name = :l, name_changed_at = :now, name_change_applied = :a, updated_at = :now, ${NOTICE_INDEX_SET}`,
        ConditionExpression: m.name_changed_at ? 'attribute_exists(user_guid) AND name_changed_at = :prev' : 'attribute_exists(user_guid) AND attribute_not_exists(name_changed_at)',
        ExpressionAttributeValues: {
          ':f': first,
          ':l': last,
          ':now': nowIso,
          ':a': { vault_id: vaultId, seq, first_name: m.first_name, last_name: m.last_name, notice_pending: true },
          ':y': 'y',
          ':at': Math.floor(Date.parse(nowIso) / 1000),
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
  if (!of.audited_at) {
    // Once, by the change's identity and time: the entry is not written again when a run repeats this step.
    await audit(
      'system',
      'member.name_change',
      guid,
      { ...ids, from: { first_name: of.first_name, last_name: of.last_name }, to: { first_name: m.first_name, last_name: m.last_name } },
      { at: m.name_changed_at ?? now(), key: `name_change#${guid}#${of.vault_id}#${of.seq}` },
    );
    // Done already, so a failed stamp may not fail the run: the audit is written once, whoever repeats it.
    try {
      await noteApplied(guid, of, 'SET name_change_applied.audited_at = :now', { ':now': now() });
    } catch (e) {
      console.error('name change audit not recorded', JSON.stringify({ ...ids, error: (e as Error).name }));
    }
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
  // Queued: the marker goes. A failure here fails the run, which queues again (the worker sends each email once).
  await noteApplied(guid, of, `REMOVE name_change_applied.notice_pending, name_change_applied.given_up, ${NOTICE_INDEX_REMOVE}`);
}

/**
 * Before anything else for a member: the email of a change applied but not
 * queued yet, under the member's lock. 'busy' when another run holds it
 * (and the member is not in the notice index), 'sweep' when it does and the
 * member is in it.
 * Exported for scripts/ops/mail-jobs-migrate.ts.
 */
export async function queuePending(guid: string): Promise<'busy' | 'sweep' | void> {
  const m = await getMember(guid);
  if (!m?.name_change_applied?.notice_pending) return;
  const out = await withLock(lockKey(guid), async () => {
    const again = await getMember(guid);
    if (again) await queueNotice(again);
  });
  // 'sweep': busy, but the member is in the notice index, which the 15-minute check reads: it will be found.
  if (out === 'busy') return (m as { name_notice_pending?: unknown }).name_notice_pending === 'y' ? 'sweep' : 'busy';
}

/** Handle one stream record. Exported for tests. */
export async function processRecord(rec: DynamoDBRecord): Promise<Outcome> {
  if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) return 'ignored';
  const row = unmarshall(rec.dynamodb.NewImage as Parameters<typeof unmarshall>[0]) as NameRow;
  // First what the member's last change still owes, found from the image (the live row may be gone or replaced, and the request old enough to be left to the check).
  const seenGuid = guidOf(row);
  const pending = seenGuid ? await queuePending(seenGuid) : undefined;
  // In the notice index the check will find it: nothing to retry here, and nothing else this run may do before it is queued.
  if (pending === 'sweep') return 'busy';
  if (pending === 'busy') throw Object.assign(new Error('name change: the member has a notice to queue and is busy'), { name: 'MemberBusy' });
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

/** What the sweep reads: a vault row with its pending request, or a member with a notice pending (`name_notice_at`). */
type Swept = Partial<NameRow> & { vault_id?: string; user_guid?: string; name_notice_at?: number };
const isNotice = (row: Swept) => row.name_notice_at !== undefined;

/**
 * The members whose change's notice is pending, from the sparse index (a
 * Query of what is pending, oldest first; not a scan of the table, whose
 * cost would grow with the members). It does not depend on the vault row.
 */
const noticeSource = (seen: { oldest: number }): CheckSource<Swept> => async function* () {
  let start: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(new QueryCommand({
      TableName: table.members(),
      IndexName: NOTICE_INDEX,
      KeyConditionExpression: '#p = :y',
      ExpressionAttributeNames: { '#p': 'name_notice_pending' },
      ExpressionAttributeValues: { ':y': 'y' },
      ProjectionExpression: 'user_guid, name_notice_at',
      ExclusiveStartKey: start,
    }));
    start = page.LastEvaluatedKey;
    for (const row of (page.Items ?? []) as Swept[]) {
      // Every notice in the index counts; a malformed time is skipped, not reported as 0.
      const w = waitedSeconds(row.name_notice_at, Math.floor(Date.now() / 1000));
      if (Number.isFinite(w)) seen.oldest = Math.max(seen.oldest, w);
    }
    yield { rows: (page.Items ?? []) as Swept[], more: start !== undefined };
  } while (start);
};

/**
 * Every 15 minutes: the requests the stream did not bring, or gave up on,
 * and the notices of applied changes whose email was not queued (found by
 * the member, whatever has become of the vault row). Writes
 * VaultNameChangesWaiting (EMF) at every run, the notices that are still
 * waiting after half an hour included, and VaultNameNoticeOldestAge (the
 * seconds the oldest notice in the index had waited when the check read it;
 * a malformed time is skipped).
 */
export async function checkNames(): Promise<{ found: number; settled: number; waiting: number }> {
  // Only the attributes this job's Scan may name (lib/vault/access.ts).
  const parts = scanParts<Swept>({
    TableName: table.vaults(),
    ProjectionExpression: 'vault_id, name_change, name_change_pending',
    FilterExpression: 'name_change_pending = :t',
    ExpressionAttributeValues: { ':t': true },
    Select: 'SPECIFIC_ATTRIBUTES',
  });
  const seen = { oldest: 0 };
  const r = await checkWaiting<Swept>(
    'name change',
    [noticeSource(seen), ...parts],
    (row) => (isNotice(row) ? row.name_notice_at : row.name_change?.at),
    (row) => (isNotice(row) ? `notice#${row.user_guid}` : `${row.vault_id}#${row.name_change?.seq}`),
    async (row) => {
      if (isNotice(row)) {
        // 'busy': another run is at work for the member; the next check tries again.
        return (await queuePending(String(row.user_guid))) === undefined;
      }
      const out = await processPending(row as NameRow);
      return out !== 'busy' && out !== 'ignored';
    },
  );
  count('VaultNameChangesWaiting', r.waiting);
  count('VaultNameNoticeOldestAge', seen.oldest);
  jobDone(JOBS.vaultNamesWaiting);
  return r;
}

export const handler = async (event: DynamoDBStreamEvent | { task: 'waiting' }): Promise<unknown> => {
  if ('task' in event && event.task === 'waiting') return checkNames();
  for (const rec of (event as DynamoDBStreamEvent).Records) await processRecord(rec);
  return undefined;
};
