/**
 * What the two jobs fed by a mark on the vault row share (lambda/jobs/
 * vault-alarms.ts, `alarm_pending`; vault-names.ts, `name_change_pending`).
 *
 * The mark stays on the row until the work is finished: the last write
 * removes it together with the result. A failed run therefore leaves the
 * row as it was and throws. Nothing here may write to a row whose mark is
 * still set, not even to put the mark back: that write is a stream record
 * that starts the job again, at once and for as long as the failure lasts.
 * The stream tries a record 3 more times, then reports it (the alarm
 * stream-failures), and from then on the scheduled check takes the row up
 * every 15 minutes (`checkWaiting`).
 *
 * As the mark no longer says that somebody is at work, a lock in the
 * ratelimits table does: one run at a time per vault and request.
 */
import { randomUUID } from 'node:crypto';
import { DeleteCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, table } from './aws';

/** Longer than a run of either function can last (their timeout, PENDING_JOB_TIMEOUT_S, plus a margin). */
export const PENDING_JOB_TIMEOUT_S = 120;
export const LOCK_SECONDS = PENDING_JOB_TIMEOUT_S + 30;

/** The scheduled check leaves a row to the stream for this long. */
export const CHECK_AFTER_S = 10 * 60;
/** A row still waiting this long after a check is counted for the alarm. */
export const WAITING_TOO_LONG_S = 30 * 60;

const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';

/**
 * Run `work` unless another run holds `key` ('busy'). The lock ends with
 * the run, also a failed one, so that the stream's retries find it free; a
 * run that was killed leaves it to expire.
 */
export async function withLock<T>(key: string, work: () => Promise<T>): Promise<T | 'busy'> {
  const now = Math.floor(Date.now() / 1000);
  const owner = randomUUID();
  try {
    await ddb.send(
      new PutCommand({
        TableName: table.ratelimits(),
        Item: { key, owner, expires_at: now + LOCK_SECONDS },
        // The table's TTL deletes late, so the expiry is compared here.
        ConditionExpression: 'attribute_not_exists(#k) OR expires_at <= :now',
        ExpressionAttributeNames: { '#k': 'key' },
        ExpressionAttributeValues: { ':now': now },
      }),
    );
  } catch (e) {
    if (isCcf(e)) return 'busy';
    throw e;
  }
  try {
    return await work();
  } finally {
    try {
      await ddb.send(
        new DeleteCommand({
          TableName: table.ratelimits(),
          Key: { key },
          ConditionExpression: '#o = :me',
          ExpressionAttributeNames: { '#o': 'owner' },
          ExpressionAttributeValues: { ':me': owner },
        }),
      );
    } catch (e) {
      if (!isCcf(e)) console.error('job lock not released', JSON.stringify({ error: (e as Error).name })); // it expires
    }
  }
}

/** Seconds a mark has waited since `at` (epoch seconds, the host's). Missing, malformed or well in the future: old. */
export function waitedSeconds(at: unknown, nowS: number): number {
  if (typeof at !== 'number' || !Number.isFinite(at) || at > nowS + CHECK_AFTER_S) return Infinity;
  return nowS - at;
}

/**
 * The scheduled check over the rows a scan found with their mark set:
 * `work` on each that the stream has had its time with, one after the
 * other, a failure logged and not in the way of the next. `work` answers
 * whether the row is settled. Returns the counts; `waiting` is for the
 * alarm: rows not settled, WAITING_TOO_LONG_S after their request.
 */
export async function checkWaiting<R extends { vault_id: string }>(
  name: string,
  rows: AsyncIterable<R>,
  at: (row: R) => unknown,
  work: (row: R) => Promise<boolean>,
): Promise<{ found: number; settled: number; waiting: number }> {
  const c = { found: 0, settled: 0, waiting: 0 };
  for await (const row of rows) {
    if (waitedSeconds(at(row), Math.floor(Date.now() / 1000)) < CHECK_AFTER_S) continue;
    c.found++;
    try {
      if (await work(row)) {
        c.settled++;
        continue;
      }
    } catch (e) {
      console.error(`${name} check: row failed`, JSON.stringify({ vault_id: row.vault_id, error: (e as Error).name }));
    }
    if (waitedSeconds(at(row), Math.floor(Date.now() / 1000)) >= WAITING_TOO_LONG_S) c.waiting++;
  }
  return c;
}
