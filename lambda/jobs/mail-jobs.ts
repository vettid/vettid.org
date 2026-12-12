/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): sends the vault warning
 * emails that the stream jobs queue, one message per email.
 *
 * Per message: claim its record in the ratelimits table (a lease, by a
 * token of this attempt), read the member and build the email, reserve the
 * vault's daily slot (alarm emails), send, audit, and mark the record done. A record found done ends the
 * message (a suppression by hand is audited here, once). A message that
 * fails is retried with a backoff from its receive count, for about 3
 * days; then it is in the DLQ, for an operator's redrive.
 *
 * Once only, but for one window: an SES call that times out after SES may
 * already have accepted the email (or a run that ends between the send and
 * the record) is sent again after the claim's lease, at most
 * MAIL_JOBS_UNKNOWN_MAX times; then the email is finished unsent
 * (`unknown_outcome`, audited, counted, with an alarm). Nothing else sends
 * twice: two deliveries of one message, or two messages of one event, meet
 * at the claim. An email is one alarm of a vault, or one change of a member
 * in a vault (`seq` counts per vault).
 *
 * Never logged: a message's body, an address, a name. Logs carry the
 * message's type and ids and an error's name.
 */
import type { SQSBatchItemFailure, SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { audit } from '../shared/audit';
import { ddb, env, requestTimeout, table } from '../shared/aws';
import { within as withinMs } from '../shared/deadline';
import { count } from '../shared/emf';
import { sendMail } from '../shared/mail';
import {
  MAIL_JOBS_BACKOFF_S,
  MAIL_JOBS_UNKNOWN_MAX,
  MAIL_JOBS_VISIBILITY_S,
  MAX_MAILS_PER_DAY,
  MEMBER_FIELDS,
  type MailMessage,
  auditAt,
  auditKey,
  callDeadlineMs,
  parseMessage,
  sentKey,
} from '../shared/mail-queue';
import type { MemberItem } from '../shared/model';

/** One try per send: the SDK must not send an email again by itself. */
const sesOnce = new SESv2Client({ ...requestTimeout(), maxAttempts: 1 });
const sqs = new SQSClient(requestTimeout());

const DAY_S = 86_400;
/** How long a record of a done email is kept: far past any retry. */
const DONE_TTL_S = 30 * DAY_S;
const RECORD_TRIES = 3;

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

/** What became of a message's email (the record's fields). */
interface Done {
  mailed: boolean;
  reason?: string;
  error?: string;
}

/** The ids a log line and the audit carry. */
const ids = (m: MailMessage) => (m.type === 'vault_alarm' ? { vault_id: m.vault_id, alarm_id: m.alarm_id } : { vault_id: m.vault_id, seq: m.seq });

/** The message's one audit entry: written once, however often it is retried or queued; a first "not mailed" is replaced when the email is sent later. */
async function auditDone(m: MailMessage, d: Done): Promise<void> {
  const once = { at: auditAt(m), key: auditKey(m) };
  const extra = { ...(d.reason ? { reason: d.reason } : {}), ...(d.error ? { error: d.error } : {}) };
  if (m.type === 'vault_alarm') {
    await within((s) => audit('system', 'vault.alarm_email', m.user_guid ?? '', { vault_id: m.vault_id, kind: m.kind, alarm_id: m.alarm_id, mailed: d.mailed, ...extra }, { ...once, mailed: d.mailed }, s));
  } else if (!d.mailed) {
    await within((s) => audit('system', 'member.name_change_not_mailed', m.user_guid, { vault_id: m.vault_id, seq: m.seq, mailed: false, ...extra }, once, s));
  } else {
    // The change itself was audited by the hand-off; only an entry that said "not mailed" is corrected.
    await within((s) => audit('system', 'member.name_change_mailed', m.user_guid, { vault_id: m.vault_id, seq: m.seq, mailed: true }, { ...once, onlyIfNotMailed: true }, s));
  }
}

type Step = { done: true } | { retry: number | 'backoff' };

/** The attempt's claim: the unknown outcomes the email has had so far. */
interface Claimed { unknown: number }

/** The fields of a finished email's record, which a new claim over an expired record clears. */
const RECORD_FIELDS = 'mailed, done_at, reason, #err, audited, unknown_count';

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
      ReturnValues: 'ALL_NEW',
    }));
    const u = r.Attributes?.unknown_count;
    return { unknown: typeof u === 'number' ? u : 0 };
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
          ExpressionAttributeNames: { '#s': 'state', '#by': 'by', '#err': 'error' },
          ExpressionAttributeValues: { ...lease, ':done': 'done' },
        }));
        return { unknown: 0 };
      } catch (e) {
        if (!isCcf(e)) throw e;
        return { retry: 'backoff' };
      }
    }
    if (rec.reason === 'suppressed' && rec.audited !== true) {
      // Suppressed by hand (RUNBOOK): its one audit entry.
      await auditDone(m, { mailed: false, reason: 'suppressed' });
      await markAudited(key);
    }
    return { done: true };
  }
  if (rec?.state === 'sending' && typeof rec.lease_until === 'number' && rec.lease_until > now) return { retry: Math.max(1, rec.lease_until - now) };
  return { retry: 'backoff' };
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
  const finish = async (d: Done): Promise<Step> => {
    await auditDone(m, d);
    return (await recordDone(key, me, d)) ? { done: true } : { retry: 'backoff' };
  };
  const mail = m.type === 'vault_alarm' ? MAILS[m.kind] : undefined;
  if (m.type === 'vault_alarm' && !mail) throw Object.assign(new Error('unknown kind'), { name: 'UnknownKind' }); // a version gap: to the DLQ, then redriven
  if (claimed.unknown >= MAIL_JOBS_UNKNOWN_MAX) {
    // Sent twice without an answer: not a third time. The operator looks (RUNBOOK).
    count('MailJobsUnknownOutcome', 1);
    console.error('mail job outcome unknown, not sent again', JSON.stringify({ type: m.type, ...ids(m) }));
    return finish({ mailed: false, reason: 'unknown_outcome' });
  }

  // 2. The address, and for a name change the names, as they are now; the email.
  const guid = m.user_guid;
  const member = guid
    ? ((await db<{ Item?: MemberItem }>(new GetCommand({ TableName: table.members(), Key: { user_guid: guid }, ProjectionExpression: MEMBER_FIELDS, ConsistentRead: true }))).Item)
    : undefined;
  if (!member) return finish({ mailed: false, reason: 'no_member' });
  if (!member.email) return finish({ mailed: false, reason: m.type === 'vault_alarm' ? 'no_member' : 'no_address' });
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

  // 3. The daily slot (alarm emails of a vault), of the UTC day of this attempt: last, so that nothing before it can spend one.
  const day = dayOf(now);
  const slot = m.type === 'vault_alarm' && mail!.limited;
  if (slot && !(await reserve(m.vault_id, m.alarm_id, day))) return finish({ mailed: false, reason: 'rate_limited' });
  // Nothing was sent: the slot goes back and the claim is ended, so that a retry need not wait for the lease. A slot that cannot go back fails the message.
  const release = async () => {
    try {
      if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
    } finally {
      await releaseClaim(key, me);
    }
  };

  // 4. Send.
  try {
    await within((abortSignal) => sendMail(member.email, subject, text, { client: sesOnce, abortSignal }));
  } catch (e) {
    const name = (e as Error).name;
    const status = (e as { status?: number }).status;
    console.error('mail job send failed', JSON.stringify({ type: m.type, ...ids(m), error: name }));
    // SES answered with a client error (4xx): nothing was accepted. Any other answer or none (a 2xx that could not be read, a 5xx, a timeout) may have been accepted.
    const refused = typeof status === 'number' && status >= 400 && status < 500;
    if (name === 'MessageRejected') count(m.type === 'vault_alarm' ? 'VaultAlarmMailsRefused' : 'NameChangeMailsRefused', 1);
    if (name === 'MessageRejected' && refused && process.env.MAIL_REFUSED_GIVE_UP === '1') {
      // Staging: the sandbox refuses every address it has not verified.
      if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
      return finish({ mailed: false, reason: 'rejected', error: name });
    }
    if (refused) await release();
    else await noteUnknown(key, me); // the claim and the slot stay until the lease ends
    return { retry: 'backoff' };
  }
  // 5, 6. Audit, then the record.
  return finish({ mailed: true });
}

/** An outcome nobody knows: counted on the record, so that it is not sent without end. A failure is logged: the count is one short. */
async function noteUnknown(key: string, me: string): Promise<void> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'ADD unknown_count :one',
      ConditionExpression: '#by = :me',
      ExpressionAttributeNames: { '#by': 'by' },
      ExpressionAttributeValues: { ':one': 1, ':me': me },
    }));
  } catch (e) {
    console.error('mail job unknown outcome not counted', JSON.stringify({ error: (e as Error).name }));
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
      await db(new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key },
        UpdateExpression: `SET #s = :done, mailed = :mailed, done_at = :at${d.reason ? ', reason = :reason' : ''}${d.error ? ', #err = :error' : ''}, expires_at = :exp REMOVE lease_until`,
        ConditionExpression: '#by = :me AND #s = :sending',
        ExpressionAttributeNames: { '#s': 'state', '#by': 'by', ...(d.error ? { '#err': 'error' } : {}) },
        ExpressionAttributeValues: {
          ':done': 'done', ':sending': 'sending', ':mailed': d.mailed, ':at': new Date(Date.now()).toISOString(), ':me': me, ':exp': nowS() + DONE_TTL_S,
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

/** The claim goes, so that a retry need not wait for the lease: only after an answer that says nothing was sent. */
async function releaseClaim(key: string, me: string): Promise<void> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET lease_until = :zero',
      ConditionExpression: '#by = :me AND #s = :sending',
      ExpressionAttributeNames: { '#by': 'by', '#s': 'state' },
      ExpressionAttributeValues: { ':zero': 0, ':me': me, ':sending': 'sending' },
    }));
  } catch (e) {
    console.error('mail job claim not released', JSON.stringify({ error: (e as Error).name })); // it expires
  }
}

/** A slot of the vault's daily alarm emails, for this alarm; false when the day's are taken. */
async function reserve(vaultId: string, alarmId: string, day: number): Promise<boolean> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key: countKey(vaultId, day) },
      UpdateExpression: 'ADD ids :id SET expires_at = if_not_exists(expires_at, :exp)',
      ConditionExpression: 'attribute_not_exists(ids) OR size(ids) < :max OR contains(ids, :one)',
      ExpressionAttributeValues: { ':id': new Set([alarmId]), ':one': alarmId, ':max': MAX_MAILS_PER_DAY, ':exp': day + DAY_S + 60 },
    }));
    return true;
  } catch (e) {
    if (isCcf(e)) return false;
    throw e;
  }
}

/** The slot goes back. A failure throws: the message is retried, not left with a slot nobody uses. */
async function releaseSlot(vaultId: string, alarmId: string, day: number): Promise<void> {
  await db(new UpdateCommand({
    TableName: table.ratelimits(),
    Key: { key: countKey(vaultId, day) },
    UpdateExpression: 'DELETE ids :id',
    ExpressionAttributeValues: { ':id': new Set([alarmId]) },
  }));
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
