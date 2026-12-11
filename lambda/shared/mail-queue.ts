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
/** Each AWS call of the worker ends by this, the response body included (MAIL_CALL_DEADLINE_MS overrides it in tests). */
export const MAIL_JOBS_CALL_DEADLINE_MS = 4_000;
/** The calls of one message at most: claim, slot, member, send, audit, the record's 3 tries, visibility. */
export const MAIL_JOBS_CALLS_PER_MESSAGE = 9;
export const callDeadlineMs = (): number => {
  const ms = Number(process.env.MAIL_CALL_DEADLINE_MS);
  return Number.isFinite(ms) && ms > 0 ? ms : MAIL_JOBS_CALL_DEADLINE_MS;
};

/** Alarm emails a vault gets per UTC day (vault_deleted notices are not counted). */
export const MAX_MAILS_PER_DAY = 4;

/**
 * A message: what the email needs that a row may lose, and no more. No
 * address and no names: the worker reads them from the member row.
 * `enqueued_at` (ISO): when the hand-off queued it; the audit entry's time.
 */
export type MailMessage =
  | { v: 1; type: 'vault_alarm'; vault_id: string; user_guid?: string; kind: string; alarm_id: string; at: number | null; enqueued_at: string }
  | { v: 1; type: 'name_change'; vault_id: string; user_guid: string; seq: number; changed_at?: string; enqueued_at: string };

const VAULT_ID_RE = /^[0-9a-f]{32}$/;
const ALARM_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;
const KIND_RE = /^[a-z_]{1,40}$/;
const isIso = (s: unknown) => typeof s === 'string' && s.length <= 40 && Number.isFinite(Date.parse(s));

/** The message in a body, or null when it is not one this release reads. */
export function parseMessage(body: string): MailMessage | null {
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(body);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object' || m.v !== 1 || !isIso(m.enqueued_at) || typeof m.vault_id !== 'string' || !VAULT_ID_RE.test(m.vault_id)) return null;
  if (m.type === 'vault_alarm') {
    if (typeof m.alarm_id !== 'string' || !ALARM_ID_RE.test(m.alarm_id) || typeof m.kind !== 'string' || !KIND_RE.test(m.kind)) return null;
    if (m.user_guid !== undefined && (typeof m.user_guid !== 'string' || !GUID_RE.test(m.user_guid))) return null;
    const at = typeof m.at === 'number' && Number.isFinite(m.at) ? m.at : null;
    return { v: 1, type: 'vault_alarm', vault_id: m.vault_id, ...(m.user_guid ? { user_guid: m.user_guid as string } : {}), kind: m.kind, alarm_id: m.alarm_id, at, enqueued_at: m.enqueued_at as string };
  }
  if (m.type === 'name_change') {
    if (typeof m.user_guid !== 'string' || !GUID_RE.test(m.user_guid) || typeof m.seq !== 'number' || !Number.isSafeInteger(m.seq) || m.seq < 1) return null;
    if (m.changed_at !== undefined && !isIso(m.changed_at)) return null;
    return { v: 1, type: 'name_change', vault_id: m.vault_id, user_guid: m.user_guid, seq: m.seq, ...(m.changed_at ? { changed_at: m.changed_at as string } : {}), enqueued_at: m.enqueued_at as string };
  }
  return null;
}

/** The key of a message's record in the ratelimits table: one per email. */
export const sentKey = (m: MailMessage): string =>
  m.type === 'vault_alarm' ? `mail-sent#vault_alarm#${m.vault_id}#${m.alarm_id}` : `mail-sent#name_change#${m.user_guid}#${m.seq}`;
