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
 * so two racing requests cannot both pass the 30 days), audits, emails the
 * member after an applied change, and with its last write puts
 * `name_change_result = {seq, status, reason?}` on the vault row and removes
 * `name_change_pending`. It then asks vettid-org-member-account-push to send
 * the running vault its new snapshot, whose `name_change.last` settles the
 * request.
 *
 * A failed run throws and leaves the vault row as it is: the stream
 * retries, then the 15-minute check takes it up (task `waiting`;
 * lambda/shared/pending-jobs.ts, which also says why nothing is written to
 * the row before the end). A retried run recognizes a change it already
 * applied (the member row's `name_change_applied`), so a retry never turns
 * an applied change into a refusal, and does not email again once SES has
 * accepted the email (`name_change_applied.mailed_at`). Only if that write
 * fails and the last one too does the member get the email a second time.
 * The audit entry is written again by a retry.
 */
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { GetCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { NAME_CHANGE_INTERVAL_MS, NameChangeReason, pushAccountSnapshot } from '../shared/account-snapshot';
import { audit } from '../shared/audit';
import { ddb, table } from '../shared/aws';
import { count } from '../shared/emf';
import { JOBS, jobDone } from '../shared/job-done';
import { sendMail } from '../shared/mail';
import { vaultPointerKey } from '../shared/members';
import { normalizeName } from '../shared/names';
import { checkWaiting, withLock } from '../shared/pending-jobs';
import type { MemberItem } from '../shared/model';

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;
/** Member-row update attempts when a concurrent change moves name_changed_at. */
const APPLY_ATTEMPTS = 3;

/** Key in the ratelimits table (the role may name no other, member-api-stack). */
const lockKey = (vaultId: string, seq: number) => `vault-name-lock#${vaultId}#${seq}`;

export type Outcome = 'ignored' | 'claimed_elsewhere' | 'busy' | 'applied' | 'refused' | 'superseded';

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

/** SES accepted the email: record it on the member row's change. May not fail the run: a retry would send again. */
async function recordMailed(guid: string, vaultId: string, seq: number): Promise<void> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.members(),
        Key: { user_guid: guid },
        UpdateExpression: 'SET name_change_applied.mailed_at = :now',
        ConditionExpression: 'name_change_applied.vault_id = :v AND name_change_applied.seq = :seq',
        ExpressionAttributeValues: { ':now': new Date(Date.now()).toISOString(), ':v': vaultId, ':seq': seq },
      }),
    );
  } catch (e) {
    console.error('name change mail not recorded', JSON.stringify({ vault_id: vaultId, seq, error: (e as Error).name }));
  }
}

const getMember = async (guid: string) =>
  (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: guid }, ConsistentRead: true }))).Item as MemberItem | undefined;

async function isCurrentVault(guid: string, vaultId: string): Promise<boolean> {
  const p = await ddb.send(new GetCommand({ TableName: table.vaults(), Key: { vault_id: vaultPointerKey(guid) }, ConsistentRead: true }));
  return p.Item?.current_vault_id === vaultId;
}

type Decision = { status: 'applied'; first: string; last: string; prev: { first_name: string; last_name: string }; done: boolean } | { status: 'refused'; reason: NameChangeReason };

function decide(m: MemberItem | undefined, current: boolean, vaultId: string, seq: number, first: string | null, last: string | null, now: number): Decision {
  if (!m || !current || m.account_status !== 'active' || (m.state !== 'registered' && m.state !== 'member')) return { status: 'refused', reason: 'account' };
  // A retried run after this very change was applied.
  const done = m.name_change_applied;
  if (done && done.vault_id === vaultId && done.seq === seq) {
    return { status: 'applied', first: m.first_name, last: m.last_name, prev: { first_name: done.first_name, last_name: done.last_name }, done: true };
  }
  if (first === null || last === null || (first === m.first_name && last === m.last_name)) return { status: 'refused', reason: 'invalid' };
  const changed = m.name_changed_at ? Date.parse(m.name_changed_at) : NaN;
  if (Number.isFinite(changed) && now < changed + NAME_CHANGE_INTERVAL_MS) return { status: 'refused', reason: 'too_soon' };
  return { status: 'applied', first, last, prev: { first_name: m.first_name, last_name: m.last_name }, done: false };
}

/** The member-row write; false when name_changed_at moved (a concurrent change won) or the member is gone. */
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
          ':a': { vault_id: vaultId, seq, first_name: m.first_name, last_name: m.last_name },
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

const changedMail = (from: string, to: string) => `The name on your VettID account was changed from ${from} to ${to} in your VettID app. Your connections now see it.

You can change your name again in 30 days.

If this wasn't you, contact support@vettid.org right away.

— VettID
`;

/** Handle one stream record. Exported for tests. */
export async function processRecord(rec: DynamoDBRecord): Promise<Outcome> {
  if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) return 'ignored';
  return processPending(unmarshall(rec.dynamodb.NewImage as Parameters<typeof unmarshall>[0]) as NameRow);
}

/**
 * Handle the request pending on a row (as a stream record or the scheduled
 * check shows it). 'claimed_elsewhere': no longer pending, or replaced by a
 * newer request, which has a record of its own. 'busy': another run is at
 * it, and the row stays pending until that run or a later check finishes it.
 */
async function processPending(seen: NameRow): Promise<Outcome> {
  const seq = seen.name_change?.seq;
  if (seen.name_change_pending !== true || typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 1) return 'ignored';
  if (typeof seen.vault_id !== 'string' || !VAULT_ID_RE.test(seen.vault_id)) return 'ignored';
  const vaultId = seen.vault_id;
  const out = await withLock(lockKey(vaultId, seq), async () => {
    // Read under the lock: the run that held it before may just have finished.
    const row = await pendingRow(vaultId, seq);
    if (!row) return 'claimed_elsewhere' as const;
    const stored = row.name_change_result?.seq;
    if (typeof stored === 'number' && stored > seq) {
      await finish(vaultId, seq, null);
      return 'superseded' as const;
    }
    return settle(row, vaultId, seq);
  });
  if (typeof out === 'string') return out;
  // Best effort: with no live lease, or on a failure, the next unlock carries the snapshot.
  if (out.guid) await pushAccountSnapshot(out.guid);
  return out.status;
}

async function settle(row: NameRow, vaultId: string, seq: number): Promise<'superseded' | { status: 'applied' | 'refused'; guid: string | null }> {
  const guid = typeof row.user_guid === 'string' && GUID_RE.test(row.user_guid) ? row.user_guid : null;
  const first = normalizeName(row.name_change!.first_name);
  const last = normalizeName(row.name_change!.last_name);
  let decision: Decision = { status: 'refused', reason: 'account' };
  if (guid && row.state !== 'deleted') {
    const current = await isCurrentVault(guid, vaultId);
    for (let i = 0; ; i++) {
      const m = await getMember(guid);
      const now = Date.now();
      decision = decide(m, current, vaultId, seq, first, last, now);
      if (decision.status !== 'applied' || decision.done) break;
      if (await apply(m!, vaultId, seq, decision.first, decision.last, new Date(now).toISOString())) break;
      // name_changed_at moved under us: re-read and decide again (now too_soon, or the member is gone).
      if (i + 1 >= APPLY_ATTEMPTS) throw new Error('name change: member row kept changing');
    }
  }
  let result: { seq: number; status: 'applied' } | { seq: number; status: 'refused'; reason: NameChangeReason };
  if (decision.status === 'applied') {
    await audit('system', 'member.name_change', guid!, {
      vault_id: vaultId,
      seq,
      from: decision.prev,
      to: { first_name: decision.first, last_name: decision.last },
    });
    const m = await getMember(guid!);
    const done = m?.name_change_applied;
    const mailed = !!done?.mailed_at && done.vault_id === vaultId && done.seq === seq;
    if (m?.email && !mailed) {
      try {
        await sendMail(m.email, 'The name on your VettID account was changed', changedMail(`${decision.prev.first_name} ${decision.prev.last_name}`, `${decision.first} ${decision.last}`));
        await recordMailed(guid!, vaultId, seq);
      } catch (e) {
        const name = (e as Error).name;
        // Never log the address or the error object.
        console.error('name change mail failed', JSON.stringify({ vault_id: vaultId, seq, error: name }));
        if (name !== 'MessageRejected') throw e; // transient: retried (permanent, e.g. SES sandbox: not)
      }
    }
    result = { seq, status: 'applied' };
  } else {
    await audit('system', 'member.name_change_refused', guid ?? '', { vault_id: vaultId, seq, reason: decision.reason });
    result = { seq, status: 'refused', reason: decision.reason };
  }
  return (await finish(vaultId, seq, result)) ? { status: result.status, guid } : 'superseded';
}

/** The rows with a request pending; only the attributes this job's Scan may name (lib/vault/access.ts). */
async function* pendingRows(): AsyncGenerator<NameRow & { vault_id: string }> {
  let start: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: table.vaults(),
        ProjectionExpression: 'vault_id, name_change, name_change_pending',
        FilterExpression: 'name_change_pending = :t',
        ExpressionAttributeValues: { ':t': true },
        Select: 'SPECIFIC_ATTRIBUTES',
        ExclusiveStartKey: start,
      }),
    );
    yield* (page.Items ?? []) as (NameRow & { vault_id: string })[];
    start = page.LastEvaluatedKey;
  } while (start);
}

/** Every 15 minutes: the requests the stream did not bring, or gave up on. Writes VaultNameChangesWaiting (EMF) at every run. */
export async function checkNames(): Promise<{ found: number; settled: number; waiting: number }> {
  const r = await checkWaiting('name change', pendingRows(), (row) => row.name_change?.at, async (row) => {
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
