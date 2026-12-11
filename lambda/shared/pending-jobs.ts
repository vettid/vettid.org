/**
 * What the two jobs fed by a mark on the vault row share (lambda/jobs/
 * vault-alarms.ts, `alarm_pending`; vault-names.ts, `name_change_pending`).
 *
 * The mark stays on the row until the work is finished: the last write
 * removes it together with the result. A failed run therefore leaves the
 * row as it was and throws. Nothing here may write to a row whose mark is
 * still set, not even to put the mark back: that write is a stream record
 * that starts the job again, at once and for as long as the failure lasts.
 *
 * Who tries when. Every write of the host to a marked row is a record too
 * (it renews a running vault's lease about every minute), and each record
 * is tried up to 4 times before it goes to the failure queue. So for the
 * first CHECK_AFTER_S a request may be tried many times, not just 4; after
 * that the jobs leave a stream record of it alone and only the scheduled
 * check takes it up, every 15 minutes (`checkWaiting`).
 *
 * As the mark no longer says that somebody is at work, a lock in the
 * ratelimits table does (`withLock`).
 */
import { randomUUID } from 'node:crypto';
import { DeleteCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, table } from './aws';

/** Longer than a run of either function can last (their timeout, PENDING_JOB_TIMEOUT_S, plus a margin). */
export const PENDING_JOB_TIMEOUT_S = 120;
export const LOCK_SECONDS = PENDING_JOB_TIMEOUT_S + 30;

/** The same for the daily release notices (lambda/jobs/vault-notices.ts). */
export const NOTICES_TIMEOUT_S = 5 * 60;
export const NOTICES_LOCK_S = NOTICES_TIMEOUT_S + 60;

/** The scheduled check leaves a row to the stream for this long. */
export const CHECK_AFTER_S = 10 * 60;
/** A row still waiting this long after a check is counted for the alarm. */
export const WAITING_TOO_LONG_S = 30 * 60;
/** The check starts no more rows after this long, so that it ends (and reports) within PENDING_JOB_TIMEOUT_S. */
export const CHECK_BUDGET_MS = 90_000;
/**
 * SES `MessageRejected` can mean the member's address or our own sender
 * identity. An email refused so is tried again at every check until what it
 * is about is this old; only then is it given up.
 */
export const REFUSED_FOR_S = 24 * 3600;

const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';

/**
 * Run `work` unless another run holds `key` ('busy'). The lock ends with
 * the run, also a failed one, so that the stream's retries find it free; a
 * run that was killed leaves it to expire after `seconds`, which must be
 * longer than the function may run.
 */
export async function withLock<T>(key: string, work: () => Promise<T>, seconds = LOCK_SECONDS): Promise<T | 'busy'> {
  const now = Math.floor(Date.now() / 1000);
  const owner = randomUUID();
  try {
    await ddb.send(
      new PutCommand({
        TableName: table.ratelimits(),
        Item: { key, owner, expires_at: now + seconds },
        // The table's TTL deletes late, so the expiry is compared here. Our own
        // lock is there when the SDK repeats a Put whose answer was lost.
        ConditionExpression: 'attribute_not_exists(#k) OR expires_at <= :now OR #o = :me',
        ExpressionAttributeNames: { '#k': 'key', '#o': 'owner' },
        ExpressionAttributeValues: { ':now': now, ':me': owner },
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
 * The scheduled check over the rows a scan found: `work` on each that the
 * stream has had its time with, one after the other, a failure logged and
 * not in the way of the next. `work` answers whether the row is settled.
 * It starts at a random row and starts no more after CHECK_BUDGET_MS, so
 * that a few slow rows can neither hold up the same others every time nor
 * keep the run from its report. Returns the counts; `waiting` is for the
 * alarm: rows not settled (or not reached), WAITING_TOO_LONG_S after their
 * request. Only a failed scan throws.
 */
export async function checkWaiting<R extends { vault_id: string }>(
  name: string,
  scan: AsyncIterable<R>,
  at: (row: R) => unknown,
  work: (row: R) => Promise<boolean>,
): Promise<{ found: number; settled: number; waiting: number }> {
  const started = Date.now();
  const waited = (row: R) => waitedSeconds(at(row), Math.floor(Date.now() / 1000));
  const rows: R[] = [];
  for await (const row of scan) if (waited(row) >= CHECK_AFTER_S) rows.push(row);
  const first = Math.floor(Math.random() * rows.length);
  const c = { found: rows.length, settled: 0, waiting: 0 };
  let skipped = 0;
  for (const row of [...rows.slice(first), ...rows.slice(0, first)]) {
    if (Date.now() - started >= CHECK_BUDGET_MS) {
      skipped++;
    } else {
      try {
        if (await work(row)) {
          c.settled++;
          continue;
        }
      } catch (e) {
        console.error(`${name} check: row failed`, JSON.stringify({ vault_id: row.vault_id, error: (e as Error).name }));
      }
    }
    if (waited(row) >= WAITING_TOO_LONG_S) c.waiting++;
  }
  if (skipped) console.warn(`${name} check: out of time`, JSON.stringify({ found: rows.length, not_reached: skipped }));
  return c;
}
