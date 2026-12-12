import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, table } from './aws';
import { nowIso, tsId } from './ids';

/**
 * How long a requester's or member's email address stays in the audit log
 * (MEMBER-API 2.6.0 "Retention", owner decision of 2026-10-12). The event
 * itself is kept; only the address goes.
 */
export const AUDIT_ADDRESS_DAYS = 90;

/**
 * Partition of the address records: `addr#<YYYY-MM>`, sort key the event's
 * own `ts_id`. Outside the month partitions, and without `actor` or
 * `subject`, so no listing or index of events ever returns one.
 */
export const addressMonth = (month: string): string => `addr#${month}`;

/**
 * The actor of something a member did themselves: their account id, never
 * their address (the subject index and the member row give the person while
 * the account exists).
 */
export const memberActor = (userGuid: string): string => `member:${userGuid}`;

/** See `audit`'s `once`. */
export interface Once { at: string; key: string; mailed?: boolean; onlyIfNotMailed?: boolean }

/**
 * Append an audit event. Writers hold PutItem only (append-only by IAM).
 * Called after the action succeeds; if the write fails the error propagates
 * so the caller sees a 500 rather than a silently unaudited change
 * (vettid-dev swallowed these).
 *
 * A person's address is never stored in the event. A caller that passes
 * `detail.email` (an admin acting on a request or an account, a new
 * request) gets it written to a separate address record under the same
 * `ts_id`, which carries `expires_at` and is deleted by the table's TTL
 * AUDIT_ADDRESS_DAYS after the event. The event stays, naming the person by
 * `subject` (their account id) only.
 *
 * An event about nobody known (`subject` empty: a vault row without its
 * member) is stored without the attribute: DynamoDB refuses an empty string
 * as the key of `subject-index`, and an item without it is just not in the
 * index.
 *
 * `once`: an event that a retry may write again is written once: its time
 * and key are the caller's, fixed when the event was decided, and a second
 * write of it is a no-op. `mailed` (an email's entry): an entry written as
 * not mailed (`detail.mailed` false) is replaced by one that says mailed
 * when the email is sent later; `onlyIfNotMailed`: nothing is written unless
 * such an entry is there (no entry is wanted for a mailed email, only the
 * correction of a wrong one). `abortSignal` ends the writes with the
 * caller's deadline.
 */
export async function audit(actor: string, action: string, subject: string, detail: Record<string, unknown> = {}, once?: Once, abortSignal?: AbortSignal): Promise<void> {
  const ts = once?.at ?? nowIso();
  const ts_id = once ? `${once.at}#${once.key}` : tsId(ts);
  const month = ts.slice(0, 7);
  const { email, ...rest } = detail;
  const notMailed = once?.mailed === true || once?.onlyIfNotMailed === true;
  try {
    await ddb.send(
      new PutCommand({
        TableName: table.audit(),
        Item: { month, ts_id, ts, actor, action, ...(subject ? { subject } : {}), detail: rest },
        ConditionExpression: once?.onlyIfNotMailed ? '#d.mailed = :no' : notMailed ? 'attribute_not_exists(ts_id) OR #d.mailed = :no' : 'attribute_not_exists(ts_id)',
        ...(notMailed ? { ExpressionAttributeNames: { '#d': 'detail' }, ExpressionAttributeValues: { ':no': false } } : {}),
      }),
      abortSignal ? { abortSignal } : undefined,
    );
  } catch (e) {
    if (!(once && (e as Error).name === 'ConditionalCheckFailedException')) throw e; // with `once`: written before
  }
  if (typeof email === 'string' && email) {
    await ddb.send(
      new PutCommand({
        TableName: table.audit(),
        Item: { month: addressMonth(month), ts_id, email, expires_at: Math.floor(Date.parse(ts) / 1000) + AUDIT_ADDRESS_DAYS * 86_400 },
        ConditionExpression: 'attribute_not_exists(ts_id)',
      }),
      abortSignal ? { abortSignal } : undefined,
    );
  }
}
