/**
 * The queue of the vault warning emails (docs/MAIL-JOBS-QUEUE.md): what the
 * stack sets and what the worker and the hand-offs share.
 */

/** The worker's timeout. */
export const MAIL_JOBS_TIMEOUT_S = 60;
/** The queue's visibility timeout: six times the worker's timeout. The claim's lease is as long. */
export const MAIL_JOBS_VISIBILITY_S = 6 * MAIL_JOBS_TIMEOUT_S;
/** Messages per worker run. */
export const MAIL_JOBS_BATCH = 3;
/** A run starts no new message this long after it started. */
export const MAIL_JOBS_BUDGET_MS = 20_000;
/** Receives before the DLQ: with the backoff below, about 3 days of attempts. */
export const MAIL_JOBS_MAX_RECEIVES = 300;
/** The visibility after a failed attempt, by the attempt's ApproximateReceiveCount (1, 2, 3, 4, 5 and more). */
export const MAIL_JOBS_BACKOFF_S = [60, 120, 240, 480, 900] as const;
/** The visibility of a message a run did not start (its budget was spent). */
export const MAIL_JOBS_NOT_STARTED_S = 30;
/** Worker runs at once (the event source's maximum concurrency): under the SES send rate. */
export const MAIL_JOBS_CONCURRENCY = 5;
