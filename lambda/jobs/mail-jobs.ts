/**
 * The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md): sends the vault warning
 * emails that the stream jobs queue, one message per email.
 *
 * Per message: claim its record in the ratelimits table (a lease, by a
 * token of this attempt), reserve the vault's daily slot (alarm emails),
 * send, audit, and mark the record done. A record found done ends the
 * message (a suppression by hand is audited here, once). A message that
 * fails is retried with a backoff from its receive count, for about 3
 * days; then it is in the DLQ, for an operator's redrive.
 *
 * Once only, but for one window: an SES call that times out after SES may
 * already have accepted the email (or a run that ends between the send and
 * the record) is sent again after the claim's lease. Nothing else sends
 * twice: two deliveries of one message, or two messages of one event, meet
 * at the claim.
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
  MAIL_JOBS_BUDGET_MS,
  MAIL_JOBS_NOT_STARTED_S,
  MAIL_JOBS_VISIBILITY_S,
  MAX_MAILS_PER_DAY,
  type MailMessage,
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

/** The message's one audit entry: written once, however often it is retried. */
async function auditDone(m: MailMessage, d: Done, at: string): Promise<void> {
  const once = { at, key: `mail#${m.type}#${m.type === 'vault_alarm' ? `${m.vault_id}#${m.alarm_id}` : `${m.user_guid}#${m.seq}`}` };
  const extra = { ...(d.reason ? { reason: d.reason } : {}), ...(d.error ? { error: d.error } : {}) };
  if (m.type === 'vault_alarm') {
    await within(() => audit('system', 'vault.alarm_email', m.user_guid ?? '', { vault_id: m.vault_id, kind: m.kind, alarm_id: m.alarm_id, mailed: d.mailed, ...extra }, once));
  } else if (!d.mailed) {
    await within(() => audit('system', 'member.name_change_not_mailed', m.user_guid, { vault_id: m.vault_id, seq: m.seq, ...extra }, once));
  }
}

type Step = { done: true } | { retry: number | 'backoff' };

/** One attempt at one message. */
async function work(m: MailMessage, enqueuedAt: string): Promise<Step> {
  const key = sentKey(m);
  const me = randomUUID();
  const now = nowS();
  // 1. Claim.
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key },
      UpdateExpression: 'SET #s = :sending, lease_until = :lease, #by = :me, expires_at = :exp',
      ConditionExpression: 'attribute_not_exists(#k) OR (#s = :sending AND (lease_until <= :now OR #by = :me))',
      ExpressionAttributeNames: { '#k': 'key', '#s': 'state', '#by': 'by' },
      ExpressionAttributeValues: { ':sending': 'sending', ':lease': now + MAIL_JOBS_VISIBILITY_S, ':me': me, ':now': now, ':exp': now + DONE_TTL_S },
    }));
  } catch (e) {
    if (!isCcf(e)) throw e;
    const rec = (await db<{ Item?: Record<string, unknown> }>(new GetCommand({ TableName: table.ratelimits(), Key: { key }, ConsistentRead: true }))).Item;
    if (rec?.state === 'done') {
      if (rec.reason === 'suppressed' && rec.audited !== true) {
        // Suppressed by hand (RUNBOOK): its one audit entry.
        await auditDone(m, { mailed: false, reason: 'suppressed' }, typeof rec.done_at === 'string' ? rec.done_at : enqueuedAt);
        await markAudited(key);
      }
      return { done: true };
    }
    if (rec?.state === 'sending' && typeof rec.lease_until === 'number' && rec.lease_until > now) return { retry: Math.max(1, rec.lease_until - now) };
    return { retry: 'backoff' };
  }

  const finish = async (d: Done) => {
    await auditDone(m, d, enqueuedAt);
    await recordDone(key, me, d);
    return { done: true } as const;
  };

  // 2. The daily slot (alarm emails of a vault).
  const mail = m.type === 'vault_alarm' ? MAILS[m.kind] : undefined;
  if (m.type === 'vault_alarm' && !mail) throw Object.assign(new Error('unknown kind'), { name: 'UnknownKind' }); // a version gap: to the DLQ, then redriven
  const day = dayOf(now);
  const slot = m.type === 'vault_alarm' && mail!.limited;
  if (slot && !(await reserve(m.vault_id, m.alarm_id, day))) return finish({ mailed: false, reason: 'rate_limited' });
  const release = async () => {
    if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
    await releaseClaim(key, me);
  };

  // The address, and for a name change the names, as they are now.
  const guid = m.user_guid;
  const member = guid
    ? ((await db<{ Item?: MemberItem }>(new GetCommand({ TableName: table.members(), Key: { user_guid: guid }, ConsistentRead: true }))).Item)
    : undefined;
  if (!member) {
    if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
    return finish({ mailed: false, reason: 'no_member' });
  }
  if (!member.email) {
    if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
    return finish({ mailed: false, reason: m.type === 'vault_alarm' ? 'no_member' : 'no_address' });
  }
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
      : changedOnMail(isoOf(m.changed_at ?? enqueuedAt));
  }

  // 3. Send.
  try {
    await within((abortSignal) => sendMail(member.email, subject, text, { client: sesOnce, abortSignal }));
  } catch (e) {
    const name = (e as Error).name;
    const status = (e as { status?: number }).status;
    console.error('mail job send failed', JSON.stringify({ type: m.type, ...ids(m), error: name }));
    if (name === 'MessageRejected') {
      count(m.type === 'vault_alarm' ? 'VaultAlarmMailsRefused' : 'NameChangeMailsRefused', 1);
      if (process.env.MAIL_REFUSED_GIVE_UP === '1') {
        // Staging: the sandbox refuses every address it has not verified.
        if (slot) await releaseSlot(m.vault_id, m.alarm_id, day);
        return finish({ mailed: false, reason: 'rejected', error: name });
      }
    }
    // SES answered: not sent. Without an answer it may have been: the slot and the claim stay until the lease ends.
    if (typeof status === 'number') await release();
    return { retry: 'backoff' };
  }
  // 4, 5. Audit, then the record.
  return finish({ mailed: true });
}

/** The record says it was done; only by this attempt's claim. Tried RECORD_TRIES times; a failure leaves the message to be retried. */
async function recordDone(key: string, me: string, d: Done): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await db(new UpdateCommand({
        TableName: table.ratelimits(),
        Key: { key },
        UpdateExpression: `SET #s = :done, mailed = :mailed, done_at = :at${d.reason ? ', reason = :reason' : ''}${d.error ? ', #err = :error' : ''}, expires_at = :exp REMOVE lease_until`,
        ConditionExpression: '#by = :me',
        ExpressionAttributeNames: { '#s': 'state', '#by': 'by', ...(d.error ? { '#err': 'error' } : {}) },
        ExpressionAttributeValues: {
          ':done': 'done', ':mailed': d.mailed, ':at': new Date(Date.now()).toISOString(), ':me': me, ':exp': nowS() + DONE_TTL_S,
          ...(d.reason ? { ':reason': d.reason } : {}), ...(d.error ? { ':error': d.error } : {}),
        },
      }));
      return;
    } catch (e) {
      if (isCcf(e)) {
        // The lease ended before this record (a run longer than the visibility timeout): another attempt holds the claim.
        console.error('mail job record lost its claim', JSON.stringify({ error: 'LeaseLost' }));
        return;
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

async function releaseSlot(vaultId: string, alarmId: string, day: number): Promise<void> {
  try {
    await db(new UpdateCommand({
      TableName: table.ratelimits(),
      Key: { key: countKey(vaultId, day) },
      UpdateExpression: 'DELETE ids :id',
      ExpressionAttributeValues: { ':id': new Set([alarmId]) },
    }));
  } catch (e) {
    console.error('mail job slot not released', JSON.stringify({ vault_id: vaultId, alarm_id: alarmId, error: (e as Error).name })); // one email fewer that day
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
  const started = Date.now();
  const failures: SQSBatchItemFailure[] = [];
  for (const r of event.Records) {
    if (Date.now() - started >= MAIL_JOBS_BUDGET_MS) {
      // Not started: no backoff, it did not fail.
      await setVisibility(r, MAIL_JOBS_NOT_STARTED_S);
      failures.push({ itemIdentifier: r.messageId });
      continue;
    }
    const m = parseMessage(r.body);
    let step: Step;
    try {
      if (!m) throw Object.assign(new Error('malformed message'), { name: 'MalformedMessage' });
      step = await work(m, m.enqueued_at);
    } catch (e) {
      console.error('mail job failed', JSON.stringify({ message_id: r.messageId, ...(m ? { type: m.type, ...ids(m) } : {}), error: (e as Error).name }));
      step = { retry: 'backoff' };
    }
    if ('done' in step) continue;
    const receives = Number(r.attributes.ApproximateReceiveCount) || 1;
    await setVisibility(r, step.retry === 'backoff' ? backoffS(receives) : step.retry);
    // The age since it was queued, at every failed attempt (the queue's own age metric leaves out messages received 3 times or more).
    count('MailJobsRetrying', Math.max(0, Math.floor((Date.now() - Number(r.attributes.SentTimestamp)) / 1000)));
    failures.push({ itemIdentifier: r.messageId });
  }
  return { batchItemFailures: failures };
};
