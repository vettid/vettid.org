/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): sends the vault warning
 * emails that the stream jobs queue, one message per email.
 *
 * Per message: claim its record in the ratelimits table (a lease, by a
 * token of this attempt), read the member and build the email, check the
 * vault's daily count (alarm emails), send, count the send once SES has
 * accepted it, audit, and mark the record done. A record found done ends
 * the message (a suppression by hand is audited here, once). A message
 * that fails is retried with a backoff from its receive count, for about 3
 * days; then it is in the DLQ, for an operator's redrive.
 *
 * Once only, but for one window: an SES call that times out after SES may
 * already have accepted the email (or a run that ends between the send and
 * the record) is an unknown outcome. The email is sent once more, no
 * sooner than MAIL_JOBS_LATE_TRY_S after it, and never after a second one
 * (MAIL_JOBS_UNKNOWN_MAX): then the message fails on to the DLQ (not
 * finished, not audited, not deleted; counted, with an alarm). Nothing
 * else sends twice: two deliveries of one message, or two messages of one
 * event, meet at the claim. An email is one alarm of a vault, or one change
 * of a member in a vault (`seq` counts per vault).
 *
 * Never logged: a message's body, an address, a name. Logs carry the
 * message's type and ids and an error's name.
 */
import type { SQSBatchItemFailure, SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { audit } from '../shared/audit';
import { ddb, env, requestTimeout, table } from '../shared/aws';
import { within as withinMs } from '../shared/deadline';
import { count } from '../shared/emf';
import { SentPhaseAgent, sendMail } from '../shared/mail';
import {
  MAIL_JOBS_BACKOFF_S,
  MAIL_JOBS_LATE_TRY_S,
  MAIL_JOBS_UNKNOWN_MAX,
  MAIL_JOBS_VISIBILITY_S,
  MAX_MAILS_PER_DAY,
  MEMBER_FIELDS,
  type MailMessage,
  auditAt,
  auditKey,
  mailedAuditKey,
  uncertainAuditKey,
  suppressedAuditKey,
  callDeadlineMs,
  parseMessage,
  sentKey,
} from '../shared/mail-queue';
import type { MemberItem } from '../shared/model';

/**
 * One try per send: the SDK must not send an email again by itself. Its
 * agent marks an error raised before the request was written
 * (lambda/shared/mail.ts), and keeps no connection alive: every send makes
 * its own TLS connection, so a failure before its handshake ended is
 * provably not sent (a stale kept-alive socket would make it unknown).
 */
export const sesOnce = new SESv2Client({ requestHandler: { ...requestTimeout().requestHandler, httpsAgent: new SentPhaseAgent({ keepAlive: false, maxSockets: 50 }) }, maxAttempts: 1 });
/** One try per write, for the daily count's ADD: an SDK retry of an increment that had been applied would count it twice. */
export const ddbOnce = DynamoDBDocumentClient.from(new DynamoDBClient({ ...requestTimeout(), maxAttempts: 1 }), { marshallOptions: { removeUndefinedValues: true } });
const sqs = new SQSClient(requestTimeout());

const DAY_S = 86_400;
/** How long a record of a done email is kept: far past any retry. */
const DONE_TTL_S = 30 * DAY_S;
const RECORD_TRIES = 3;
/** SQS's longest visibility timeout. */
const MAX_VISIBILITY_S = 43_200;

const countKey = (vaultId: string, day: number) => `vault-alarm-mail#${vaultId}#${day}`;
const dayOf = (s: number) => s - (s % DAY_S);
const nowS = () => Math.floor(Date.now() / 1000);
const isCcf = (e: unknown) => (e as Error).name === 'ConditionalCheckFailedException';

/** Every AWS call of the worker ends by its deadline, the response body included. */
const within = <T>(call: (abortSignal: AbortSignal) => Promise<T>) => withinMs(callDeadlineMs(), call);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = <T = unknown>(cmd: any): Promise<T> => within((abortSignal) => ddb.send(cmd, { abortSignal }) as Promise<T>);

/** Alarm kinds the host may record, with their email. */
const MAILS: Record<string, { subject: string; text: (at: string) => string; limited: boolean }> = {
  vault_deleted: {
    subject: 'Your VettID vault was deleted',
    limited: false, // one notice per deletion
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
    limited: true,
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

const NAME_SUBJECT = 'The name on your VettID account was changed';
const changedMail = (from: string, to: string) => `The name on your VettID account was changed from ${from} to ${to} in your VettID app. Your connections now see it.

You can change your name again in 30 days.

If this wasn't you, contact support@vettid.org right away.

— VettID
`;
/** When the change's old names are gone (a newer change was applied since). */
const changedOnMail = (on: string) => `The name on your VettID account was changed in your VettID app on ${on}. Your connections now see it.

If this wasn't you, contact support@vettid.org right away.

— VettID
`;

const isoOf = (s: unknown) => (typeof s === 'number' && Number.isFinite(s) ? new Date(s * 1000).toISOString() : typeof s === 'string' && s ? s : 'an unknown time');

/**
 * What became of a message's email (the record's fields). `uncertain`: the
 * number of earlier sends with an unknown outcome, when the email is
 * finished without a send of its own after one: its delivery is uncertain
 * (`delivery: "uncertain"`, `unknown_outcomes`), never a plain "not mailed".
 */
interface Done {
  mailed: boolean;
  reason?: string;
  error?: string;
  uncertain?: number;
}

/** The ids a log line and the audit carry. */
const ids = (m: MailMessage) => (m.type === 'vault_alarm' ? { vault_id: m.vault_id, alarm_id: m.alarm_id } : { vault_id: m.vault_id, seq: m.seq });

/**
 * The email's audit entries: one per decision, each under its own key,
 * written once, never rewritten (at most three: not mailed, uncertain, then
 * mailed or suppressed). One for "not
 * mailed" (under the email's identity, at the email's own time) and one for
 * "mailed" (under its own key, at the time SES accepted it): when an email
 * was first audited as not mailed and then sent, the second corrects the
 * first, which stays. An uncertain one (after an unknown outcome) has its
 * own key, so an earlier not-mailed entry (a `rate_limited` before the send
 * whose outcome was unknown) never stands in for it; so has a suppression
 * by hand. Written once however often it is retried or queued.
 */
async function auditDone(m: MailMessage, d: Done, acceptedAt?: string): Promise<void> {
  // One key per decision, each written once: not mailed, uncertain, suppressed, mailed.
  const once = d.mailed ? { at: acceptedAt ?? new Date(Date.now()).toISOString(), key: mailedAuditKey(m) }
    : d.reason === 'suppressed' ? { at: auditAt(m), key: suppressedAuditKey(m) }
    : d.uncertain ? { at: auditAt(m), key: uncertainAuditKey(m) } : { at: auditAt(m), key: auditKey(m) };
  const outcome = d.uncertain ? { delivery: 'uncertain', unknown_outcomes: d.uncertain } : { mailed: d.mailed };
  const extra = { ...outcome, ...(d.reason ? { reason: d.reason } : {}), ...(d.error ? { error: d.error } : {}) };
  if (m.type === 'vault_alarm') {
    await within((s) => audit('system', 'vault.alarm_email', m.user_guid ?? '', { vault_id: m.vault_id, kind: m.kind, alarm_id: m.alarm_id, ...extra }, once, s));
  } else {
    // The change itself was audited by the hand-off.
    const action = d.mailed ? 'member.name_change_mailed' : d.uncertain ? 'member.name_change_mail_uncertain' : 'member.name_change_not_mailed';
    await within((s) => audit('system', action, m.user_guid, { vault_id: m.vault_id, seq: m.seq, ...extra }, once, s));
  }
}

type Step = { done: true } | { retry: number | 'backoff' };

/** What the attempt's claim found: earlier attempts' unknown outcomes (and when the last was counted), and an outcome an earlier attempt already got from SES. */
interface Claimed { unknown: number; unknownAt?: number; acceptedAt?: string; refused?: string }

/** The fields of a finished email's record, which a new claim over an expired record clears. */
const RECORD_FIELDS = 'mailed, done_at, #reason, #err, audited, unknown_count, unknown_at, attempt_by, accepted_at, refused, #dl, unknown_outcomes, suppressed';

/** Claim the email's record; or the step that ends this attempt. */
async function claim(m: MailMessage, key: string, me: string, now: number): Promise<Claimed | Step> {
  const lease = { ':sending': 'sending', ':lease': now + MAIL_JOBS_VISIBILITY_S, ':me': me, ':now': now, ':exp': now + DONE_TTL_S };
  try {
    const r = await db<{ Attributes?: Record<string, unknown> }>(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET #s = :sending, lease_until = :lease, #by = :me, expires_at = :exp',
      ConditionExpression: 'attribute_not_exists(#k) OR (#s = :sending AND (lease_until <= :now OR #by = :me))',
      ExpressionAttributeNames: { '#k': 'key', '#s': 'state', '#by': 'by' },
      ExpressionAttributeValues: lease,
      ReturnValues: 'ALL_OLD',
    }));
    const old = r.Attributes ?? {};
    let unknown = typeof old.unknown_count === 'number' ? old.unknown_count : 0;
    let unknownAt = typeof old.unknown_at === 'number' ? old.unknown_at : undefined;
    const marker = old.attempt_by;
    // An earlier attempt wrote its marker before calling SES and never resolved it: it may have reached SES. Counted once per attempt id.
    if (typeof marker === 'string' && marker !== me) ({ unknown, unknownAt } = await countUnknown(key, me, marker, now));
    return {
      unknown,
      ...(unknownAt !== undefined ? { unknownAt } : {}),
      ...(typeof old.accepted_at === 'string' ? { acceptedAt: old.accepted_at } : {}),
      ...(typeof old.refused === 'string' ? { refused: old.refused } : {}),
    };
  } catch (e) {
    if (!isCcf(e)) throw e;
  }
  const rec = (await db<{ Item?: Record<string, unknown> }>(new GetCommand({ TableName: table.ratelimits(), Key: { key }, ConsistentRead: true }))).Item;
  if (rec?.state === 'done') {
    if (typeof rec.expires_at === 'number' && rec.expires_at <= now) {
      // The table's TTL deletes late: a record past its expiry is no record. A new claim starts it afresh.
      try {
        await db(new UpdateCommand({
          TableName: table.ratelimits(),
          Key: { key },
          UpdateExpression: `SET #s = :sending, lease_until = :lease, #by = :me, expires_at = :exp REMOVE ${RECORD_FIELDS}`,
          ConditionExpression: '#s = :done AND expires_at <= :now',
          ExpressionAttributeNames: { '#s': 'state', '#by': 'by', '#reason': 'reason', '#err': 'error', '#dl': 'delivery' },
          ExpressionAttributeValues: { ...lease, ':done': 'done' },
        }));
        return { unknown: 0 };
      } catch (e) {
        if (!isCcf(e)) throw e;
        return { retry: 'backoff' };
      }
    }
    if ((rec.suppressed === true || rec.reason === 'suppressed') && rec.audited !== true) {
      // Suppressed by hand (RUNBOOK; `reason` from a migrated record): its own audit entry (`#suppressed`), with the delivery as it
      // stands, then marked audited (only once that entry is written: a failed write throws first). The
      // record keeps its history: counted unknown outcomes, and a marker of an attempt that never resolved it (one more).
      const unknown = (typeof rec.unknown_count === 'number' ? rec.unknown_count : 0) + (typeof rec.attempt_by === 'string' ? 1 : 0);
      await auditDone(m, { mailed: false, reason: 'suppressed', ...(unknown > 0 ? { uncertain: unknown } : {}) });
      await markAudited(key);
    }
    return { done: true };
  }
  if (rec?.state === 'sending' && typeof rec.lease_until === 'number' && rec.lease_until > now) return { retry: Math.max(1, rec.lease_until - now) };
  return { retry: 'backoff' };
}

/**
 * One more unknown outcome, for the earlier attempt `marker`: the count goes
 * up, its time is set and the marker goes, in one write that holds only
 * while that marker is there, so a repeated write (a lost response) cannot
 * count it twice. Returns the count and its time.
 */
async function countUnknown(key: string, me: string, marker: string, now: number): Promise<{ unknown: number; unknownAt?: number }> {
  try {
    const r = await db<{ Attributes?: Record<string, unknown> }>(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'ADD unknown_count :one SET unknown_at = :now REMOVE attempt_by',
      ConditionExpression: '#by = :me AND attempt_by = :marker',
      ExpressionAttributeNames: { '#by': 'by' },
      ExpressionAttributeValues: { ':one': 1, ':me': me, ':marker': marker, ':now': now },
      ReturnValues: 'ALL_NEW',
    }));
    return { unknown: Number(r.Attributes?.unknown_count ?? 1), unknownAt: now };
  } catch (e) {
    if (!isCcf(e)) throw e;
  }
  // Counted already (a repeated write): what the record says.
  const rec = (await db<{ Item?: Record<string, unknown> }>(new GetCommand({ TableName: table.ratelimits(), Key: { key }, ConsistentRead: true }))).Item;
  return { unknown: Number(rec?.unknown_count ?? 0), ...(typeof rec?.unknown_at === 'number' ? { unknownAt: rec.unknown_at } : {}) };
}

/** One attempt at one message. */
async function work(m: MailMessage): Promise<Step> {
  const key = sentKey(m);
  const me = randomUUID();
  const now = nowS();
  // 1. Claim.
  const claimed = await claim(m, key, me, now);
  if ('done' in claimed || 'retry' in claimed) return claimed;

  // Finished: audit, then the record, only by this attempt's claim. A claim lost by then is another attempt's: this message is retried and meets its outcome.
  const finish = async (d: Done, acceptedAt?: string): Promise<Step> => {
    await auditDone(m, d, acceptedAt);
    return (await recordDone(key, me, d)) ? { done: true } : { retry: 'backoff' };
  };
  const mail = m.type === 'vault_alarm' ? MAILS[m.kind] : undefined;
  if (m.type === 'vault_alarm' && !mail) throw Object.assign(new Error('unknown kind'), { name: 'UnknownKind' }); // a version gap: to the DLQ, then redriven
  const limited = m.type === 'vault_alarm' && mail!.limited;

  // An earlier attempt already has the outcome: SES accepted the email (never sent again), or refused it for good (staging). Only the audit and the record are left.
  if (claimed.acceptedAt) return finish({ mailed: true }, claimed.acceptedAt);
  // After an unknown outcome, the email may have gone out: whatever ends it without a send of its own says so.
  const uncertain = claimed.unknown > 0 ? { uncertain: claimed.unknown } : {};
  if (claimed.refused) return finish({ mailed: false, reason: 'rejected', error: claimed.refused, ...uncertain });
  if (claimed.unknown >= MAIL_JOBS_UNKNOWN_MAX) {
    // SES may have the email already, twice over: no third send, no give-up, nothing deleted. The message keeps failing until it is in the DLQ, for the operator (RUNBOOK).
    count('MailJobsUnknownOutcome', 1);
    console.error('mail job outcome unknown, not sent again', JSON.stringify({ type: m.type, ...ids(m) }));
    await releaseClaim(key, me);
    return { retry: 'backoff' };
  }
  if (claimed.unknown > 0) {
    // One unknown outcome: one more send, once a short SES outage is likely over.
    const wait = claimed.unknownAt === undefined ? 0 : claimed.unknownAt + MAIL_JOBS_LATE_TRY_S - now; // no time (set by hand): at once
    if (wait > 0) {
      // Decided here, whatever path counted the outcome (also a lost answer or a repeated count write): an alarm, so the wait is
      // never silent. Each delivery that meets the wait emits it again (a failed visibility change brings one back early): fine.
      count('MailJobsLateTryPending', 1);
      console.error('mail job outcome unknown, sent once more later', JSON.stringify({ type: m.type, ...ids(m), wait_s: wait }));
      await releaseClaim(key, me);
      return { retry: Math.min(wait, MAX_VISIBILITY_S) };
    }
  }

  // 2. The address, and for a name change the names, as they are now; the email.
  const guid = m.user_guid;
  const member = guid
    ? ((await db<{ Item?: MemberItem }>(new GetCommand({ TableName: table.members(), Key: { user_guid: guid }, ProjectionExpression: MEMBER_FIELDS, ConsistentRead: true }))).Item)
    : undefined;
  if (!member) return finish({ mailed: false, reason: 'no_member', ...uncertain });
  if (!member.email) return finish({ mailed: false, reason: m.type === 'vault_alarm' ? 'no_member' : 'no_address', ...uncertain });
  let subject: string;
  let text: string;
  if (m.type === 'vault_alarm') {
    subject = mail!.subject;
    text = mail!.text(isoOf(m.at));
  } else {
    const applied = member.name_change_applied;
    subject = NAME_SUBJECT;
    text = applied && applied.vault_id === m.vault_id && applied.seq === m.seq
      ? changedMail(`${applied.first_name} ${applied.last_name}`, `${member.first_name} ${member.last_name}`)
      : changedOnMail(isoOf(m.changed_at ?? m.enqueued_at));
  }

  // 3. The vault's daily count (alarm emails), of the UTC day of this attempt: the sends SES accepted that day. Read only; nothing is reserved.
  // The late try after an unknown outcome is not held by it: it is the same email, not a new one.
  const day = dayOf(now);
  if (limited && claimed.unknown === 0 && (await sentToday(m.vault_id, day)) >= MAX_MAILS_PER_DAY) return finish({ mailed: false, reason: 'rate_limited' });

  // 4. The attempt's marker, before SES is called: an attempt that dies, times out or loses its answer is counted by the next claim, once.
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET attempt_by = :me',
      ConditionExpression: '#by = :me AND #s = :sending',
      ExpressionAttributeNames: { '#by': 'by', '#s': 'state' },
      ExpressionAttributeValues: { ':me': me, ':sending': 'sending' },
    }));
  } catch (e) {
    if (isCcf(e)) return { retry: 'backoff' }; // the claim is another attempt's
    throw e;
  }

  // 5. Send.
  try {
    await within((abortSignal) => sendMail(member.email, subject, text, { client: sesOnce, abortSignal }));
  } catch (e) {
    const name = (e as Error).name;
    const status = (e as { status?: number }).status;
    console.error('mail job send failed', JSON.stringify({ type: m.type, ...ids(m), error: name }));
    // Nothing can have reached SES (a client error answer, or nothing written): the claim and the marker go. Any other failure is an unknown outcome: the marker and the claim stay.
    const clientError = typeof status === 'number' && status >= 400 && status < 500;
    if (name === 'MessageRejected') count(m.type === 'vault_alarm' ? 'VaultAlarmMailsRefused' : 'NameChangeMailsRefused', 1);
    if (name === 'MessageRejected' && clientError && process.env.MAIL_REFUSED_GIVE_UP === '1') {
      // Staging: the sandbox refuses every address it has not verified (an answer: 4xx only). The refusal is on the record before its audit, so a retry only finishes the audit.
      let recorded: boolean;
      try {
        recorded = await recordRefused(key, me, name);
      } catch (w) {
        await releaseClaim(key, me); // nothing was sent: the marker goes, so the retry is not an unknown outcome
        throw w;
      }
      if (!recorded) return { retry: 'backoff' };
      return finish({ mailed: false, reason: 'rejected', error: name, ...uncertain });
    }
    if ((e as { notSent?: boolean }).notSent === true) await releaseClaim(key, me);
    return { retry: 'backoff' };
  }
  // 6. SES accepted it: the record says so before anything else (a retry never sends again); the vault's daily count goes up by one, also when the record could not be written; then the audit and the record.
  const acceptedAt = new Date(Date.now()).toISOString();
  let recorded = false;
  try {
    recorded = await recordAccepted(key, me, acceptedAt);
  } finally {
    if (limited) await countSent(m.vault_id, day);
  }
  if (!recorded) return { retry: 'backoff' };
  return finish({ mailed: true }, acceptedAt);
}

/** SES has it: `mailed` and the send time on the record, the attempt's marker resolved. Tried RECORD_TRIES times. False: the claim was lost. */
async function recordAccepted(key: string, me: string, at: string): Promise<boolean> {
  return settle(key, me, 'SET mailed = :t, accepted_at = :at REMOVE attempt_by', { ':t': true, ':at': at });
}

/** SES refused it for good (staging): the refusal on the record, the attempt's marker resolved. False: the claim was lost. */
async function recordRefused(key: string, me: string, error: string): Promise<boolean> {
  return settle(key, me, 'SET refused = :err REMOVE attempt_by', { ':err': error });
}

/** An outcome SES gave, written by this attempt's live claim; tried RECORD_TRIES times. False: the claim was lost. */
async function settle(key: string, me: string, update: string, values: Record<string, unknown>): Promise<boolean> {
  for (let i = 1; ; i++) {
    try {
      await db(new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key },
        UpdateExpression: update,
        ConditionExpression: '#by = :me AND #s = :sending',
        ExpressionAttributeNames: { '#by': 'by', '#s': 'state' },
        ExpressionAttributeValues: { ...values, ':me': me, ':sending': 'sending' },
      }));
      return true;
    } catch (e) {
      if (isCcf(e)) {
        console.error('mail job record lost its claim', JSON.stringify({ error: 'LeaseLost' }));
        return false;
      }
      if (i >= RECORD_TRIES) throw e;
    }
  }
}

/**
 * The record says it was done; only by this attempt's claim, which must be
 * a live `sending` one. Tried RECORD_TRIES times; a failure leaves the
 * message to be retried. False: the claim was lost.
 */
async function recordDone(key: string, me: string, d: Done): Promise<boolean> {
  for (let i = 1; ; i++) {
    try {
      // An uncertain delivery has no `mailed`: it says `delivery: "uncertain"` and how many unknown outcomes there were.
      const outcome = d.uncertain ? '#dl = :uncertain, unknown_outcomes = :n' : 'mailed = :mailed';
      await db(new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key },
        UpdateExpression: `SET #s = :done, ${outcome}, done_at = :at${d.reason ? ', #reason = :reason' : ''}${d.error ? ', #err = :error' : ''}, expires_at = :exp REMOVE lease_until, attempt_by`,
        ConditionExpression: '#by = :me AND #s = :sending',
        ExpressionAttributeNames: { '#s': 'state', '#by': 'by', ...(d.uncertain ? { '#dl': 'delivery' } : {}), ...(d.reason ? { '#reason': 'reason' } : {}), ...(d.error ? { '#err': 'error' } : {}) },
        ExpressionAttributeValues: {
          ':done': 'done', ':sending': 'sending', ':at': new Date(Date.now()).toISOString(), ':me': me, ':exp': nowS() + DONE_TTL_S,
          ...(d.uncertain ? { ':uncertain': 'uncertain', ':n': d.uncertain } : { ':mailed': d.mailed }),
          ...(d.reason ? { ':reason': d.reason } : {}), ...(d.error ? { ':error': d.error } : {}),
        },
      }));
      return true;
    } catch (e) {
      if (isCcf(e)) {
        // The lease ended before this record (a run longer than the visibility timeout): another attempt holds the claim.
        console.error('mail job record lost its claim', JSON.stringify({ error: 'LeaseLost' }));
        return false;
      }
      if (i >= RECORD_TRIES) throw e;
    }
  }
}

async function markAudited(key: string): Promise<void> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET audited = :t',
      ConditionExpression: '#s = :done',
      ExpressionAttributeNames: { '#s': 'state' },
      ExpressionAttributeValues: { ':t': true, ':done': 'done' },
    }));
  } catch (e) {
    if (!isCcf(e)) throw e;
  }
}

/** The claim goes, so that a retry need not wait for the lease, and so does the attempt's marker: only after an answer that says nothing was sent (or when no send was made). */
async function releaseClaim(key: string, me: string): Promise<void> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET lease_until = :zero REMOVE attempt_by',
      ConditionExpression: '#by = :me AND #s = :sending',
      ExpressionAttributeNames: { '#by': 'by', '#s': 'state' },
      ExpressionAttributeValues: { ':zero': 0, ':me': me, ':sending': 'sending' },
    }));
  } catch (e) {
    console.error('mail job claim not released', JSON.stringify({ error: (e as Error).name })); // it expires
  }
}

/**
 * The alarm emails sent for the vault on `day`: the worker's `sent_count`,
 * plus what an older release kept under the same key until the day rolls
 * over (the alarm ids `ids`, and a count `count`). A failed read fails the
 * message (retried).
 */
async function sentToday(vaultId: string, day: number): Promise<number> {
  const item = (await db<{ Item?: Record<string, unknown> }>(new GetCommand({
    TableName: table.ratelimits(),
    Key: { key: countKey(vaultId, day) },
    ProjectionExpression: '#n, #ids, #c',
    ExpressionAttributeNames: { '#n': 'sent_count', '#ids': 'ids', '#c': 'count' },
    ConsistentRead: true,
  }))).Item;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const ids = item?.ids as { size?: unknown } | undefined;
  return n(item?.sent_count) + n(ids?.size) + n(item?.count);
}

/**
 * One more accepted alarm email for the vault on `day`: one ADD, never
 * undone, through a client that tries once (an SDK retry of an ADD that
 * was applied and whose answer was lost would count it twice). A failure
 * is logged and counted (`MailJobsDailyCountMissed`); the count then stays
 * one short (the email is not held back for it; a retry never counts it
 * again).
 */
async function countSent(vaultId: string, day: number): Promise<void> {
  try {
    await within((abortSignal) => ddbOnce.send(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key: countKey(vaultId, day) },
      UpdateExpression: 'ADD #n :one SET #exp = if_not_exists(#exp, :exp)',
      ExpressionAttributeNames: { '#n': 'sent_count', '#exp': 'expires_at' },
      ExpressionAttributeValues: { ':one': 1, ':exp': day + DAY_S + 60 },
    }), { abortSignal }));
  } catch (e) {
    count('MailJobsDailyCountMissed', 1);
    console.error('mail job daily count not raised', JSON.stringify({ vault_id: vaultId, error: (e as Error).name }));
  }
}

async function setVisibility(r: SQSRecord, seconds: number): Promise<void> {
  try {
    await within((abortSignal) => sqs.send(new ChangeMessageVisibilityCommand({ QueueUrl: env('MAIL_QUEUE_URL'), ReceiptHandle: r.receiptHandle, VisibilityTimeout: seconds }), { abortSignal }));
  } catch (e) {
    console.error('mail job visibility not set', JSON.stringify({ message_id: r.messageId, error: (e as Error).name })); // the queue's timeout applies
  }
}

/** The visibility after a failed attempt: from the attempt's receive count. */
export const backoffS = (receiveCount: number) => MAIL_JOBS_BACKOFF_S[Math.min(Math.max(receiveCount, 1), MAIL_JOBS_BACKOFF_S.length) - 1];

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const failures: SQSBatchItemFailure[] = [];
  for (const r of event.Records) {
    const m = parseMessage(r.body);
    let step: Step;
    try {
      if (!m) throw Object.assign(new Error('malformed message'), { name: 'MalformedMessage' });
      step = await work(m);
    } catch (e) {
      console.error('mail job failed', JSON.stringify({ message_id: r.messageId, ...(m ? { type: m.type, ...ids(m) } : {}), error: (e as Error).name }));
      step = { retry: 'backoff' };
    }
    if ('done' in step) continue;
    const receives = Number(r.attributes.ApproximateReceiveCount) || 1;
    await setVisibility(r, step.retry === 'backoff' ? backoffS(receives) : step.retry);
    // The age since the email was queued, at every failed attempt: from the message's own `enqueued_at` (a redrive gives the queue a new enqueue time; the queue's own age metric also leaves out messages received 3 times or more).
    const since = m ? Date.parse(m.enqueued_at) : Number(r.attributes.SentTimestamp);
    count('MailJobsRetrying', Math.max(0, Math.floor((Date.now() - since) / 1000)));
    failures.push({ itemIdentifier: r.messageId });
  }
  return { batchItemFailures: failures };
};
