/**
 * The queue of the vault warning emails (docs/MAIL-JOBS-QUEUE.md): what the
 * stack sets and what the worker and the hand-offs share.
 */

/** The worker's timeout: the longest path's calls at their deadline, with a margin (MAIL_JOBS_CALLS_PER_MESSAGE). */
export const MAIL_JOBS_TIMEOUT_S = 90;
/** The queue's visibility timeout: six times the worker's timeout. The claim's lease is as long. */
export const MAIL_JOBS_VISIBILITY_S = 6 * MAIL_JOBS_TIMEOUT_S;
/** Messages per worker run: one, so that no message waits behind another and a run fits its timeout. */
export const MAIL_JOBS_BATCH = 1;
/** Receives before the DLQ: with the backoff below, about 3 days of attempts. */
export const MAIL_JOBS_MAX_RECEIVES = 300;
/** The visibility after a failed attempt, by the attempt's ApproximateReceiveCount (1, 2, 3, 4, 5 and more). */
export const MAIL_JOBS_BACKOFF_S = [60, 120, 240, 480, 900] as const;
/** Worker runs at once (the event source's maximum concurrency): under the SES send rate. */
export const MAIL_JOBS_CONCURRENCY = 5;
/** Each AWS call of the worker ends by this, the response body included (MAIL_CALL_DEADLINE_MS overrides it in tests). */
export const MAIL_JOBS_CALL_DEADLINE_MS = 4_000;
/**
 * The calls of one message at most, each by its deadline (the longest
 * path): the claim, the read after a refused claim or a repeated count, the
 * count of an earlier attempt (or the claim of an expired record), the
 * member, the vault's daily count, the attempt marker, the send, the record
 * of the accept (3 tries), the daily count's increment, the audit, the
 * record's 3 tries, and the visibility after the last of them fails: 16.
 * 16 × 4 s = 64 s, 26 s inside the timeout.
 */
export const MAIL_JOBS_CALLS_PER_MESSAGE = 16;
/**
 * Sends of one email whose outcome is unknown (an attempt that may have
 * reached SES) after which no further send is made: the message goes on
 * failing, to the DLQ. The second waits MAIL_JOBS_LATE_TRY_S after the
 * first was counted.
 */
export const MAIL_JOBS_UNKNOWN_MAX = 2;
/** The wait before the one send after an unknown outcome: long enough for a short SES outage to end. */
export const MAIL_JOBS_LATE_TRY_S = 3 * 3600;
export const callDeadlineMs = (): number => {
  const ms = Number(process.env.MAIL_CALL_DEADLINE_MS);
  return Number.isFinite(ms) && ms > 0 ? ms : MAIL_JOBS_CALL_DEADLINE_MS;
};

/** What the worker reads of the member row (its role may read no more). */
export const MEMBER_FIELDS = 'email, first_name, last_name, name_change_applied';

/**
 * Alarm emails a vault gets per UTC day (vault_deleted notices are not
 * counted): the sends SES accepted, plus what an older release kept under
 * the same key that day. Warnings sent at once for one vault may pass it by
 * one per warning in flight (up to 8 that day with the worker's concurrency
 * of 5). The late try after an unknown outcome is not held by it (the same
 * email).
 */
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
export const GUID_RE = /^[A-Za-z0-9-]{1,64}$/;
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

/**
 * What one email is: an alarm of a vault, or a change of a member in a
 * vault (`seq` counts per vault, so a member's new vault starts at 1 again).
 */
export const mailIdentity = (m: MailMessage): string =>
  m.type === 'vault_alarm' ? `vault_alarm#${m.vault_id}#${m.alarm_id}` : `name_change#${m.user_guid}#${m.vault_id}#${m.seq}`;

/** The key of a message's record in the ratelimits table: one per email. */
export const sentKey = (m: MailMessage): string => `mail-sent#${mailIdentity(m)}`;

/** The key of the email's audit entry when it was not mailed: its identity, never a time of the queue. */
export const auditKey = (m: MailMessage): string => `mail#${mailIdentity(m)}`;
/** The key of the entry that says it was mailed, written once, with the send time as its time: a correction of a not-mailed entry, which stays. */
export const mailedAuditKey = (m: MailMessage): string => `${auditKey(m)}#mailed`;
/**
 * The key of the entry that says its delivery is uncertain (finished
 * without a send of its own after an unknown outcome), written once, at the
 * email's own time: never the same entry as an earlier not-mailed one (a
 * `rate_limited` written before the send whose outcome was unknown).
 */
export const uncertainAuditKey = (m: MailMessage): string => `${auditKey(m)}#uncertain`;
/**
 * The key of the entry of a suppression by hand (RUNBOOK), written once, at
 * the email's own time: never the same entry as an earlier not-mailed one
 * (a `rate_limited` whose record could not be finished).
 */
export const suppressedAuditKey = (m: MailMessage): string => `${auditKey(m)}#suppressed`;

/** What an audit entry says of an email: the fields that choose its key. */
export interface AuditOutcome { mailed: boolean; reason?: string; uncertain?: number }
/**
 * The audit key of an outcome, one per decision: mailed (`#mailed`), a
 * suppression (`#suppressed`), uncertain (`#uncertain`), else not mailed
 * (the email's identity). The worker and the migration both use it.
 */
export const outcomeAuditKey = (m: MailMessage, o: AuditOutcome): string =>
  o.mailed ? mailedAuditKey(m) : o.reason === 'suppressed' ? suppressedAuditKey(m) : o.uncertain ? uncertainAuditKey(m) : auditKey(m);

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** The time a ULID carries (its first 10 characters, milliseconds), as an ISO string. */
export function ulidTime(id: string): string {
  let ms = 0;
  for (const ch of id.slice(0, 10)) ms = ms * 32 + CROCKFORD.indexOf(ch);
  return new Date(ms).toISOString();
}

/**
 * The time of the email's audit entry: the same for every message and retry
 * of one email (the alarm's own ULID time; the change's time).
 */
export const auditAt = (m: MailMessage): string =>
  m.type === 'vault_alarm' ? ulidTime(m.alarm_id) : m.changed_at ?? m.enqueued_at;
