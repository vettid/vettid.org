/**
 * Members table stream → lifecycle email.
 *
 *  - "Your account is ready, sign in": once a person is `registered` AND
 *    their address has passed SES verification (whichever happens last:
 *    admin approval, invite registration, or the verification click).
 *    `welcome_sent` makes it once-only. It is written after SES accepted the
 *    email, so a run that fails before that sends it at the stream's retry;
 *    if only that write fails, the retry sends it again. The records of one
 *    row come one after the other, so no second run can get in between.
 *  - "We have your request" (MEMBER-API 2.6.0): once, at the moment a
 *    request (`requested`) becomes verified, with the link that withdraws
 *    it. Amazon's verification mail cannot carry our link, and before
 *    verification we may not mail the address at all (SES sandbox), so this
 *    is the first moment the person can be given one. Only the transition
 *    sends: a request that was already verified before this change (no
 *    token, no mail) is never mailed from here, whatever is written to its
 *    row later (scripts/ops/request-mail-backfill.ts is the operator's
 *    choice for those). A failed send is not tried again; it is counted
 *    (RequestMailFailures), and an alarm watches the count. A run killed
 *    between the claim and the send leaves the token's hash on the row:
 *    that request got no email, nothing counts it, and the script does not
 *    list it (it looks for rows without a hash).
 *  - "Your VettID account will be deleted" (MEMBER-API 2.14.0,
 *    ACCOUNT-ADMIN-PLAN §5.4.3): once per account deletion, with the
 *    cancel link, whose token is minted here (sendDeletionConfirmation).
 */
import type { DynamoDBStreamHandler } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, env, table } from '../shared/aws';
import { count } from '../shared/emf';
import { nowIso } from '../shared/ids';
import { sendMail } from '../shared/mail';
import type { MemberItem } from '../shared/model';
import { adminNotice, newWithdrawToken, requestReceivedMail, withdrawLink } from '../shared/requests';
import { DELETION_MAIL_MAX_FAILURES, deletionCancelLink, deletionConfirmationMail, deletionEmf, deletionWhen } from '../shared/account-deletion';

type Image = Parameters<typeof unmarshall>[0];

const verifiedRequest = (m: Partial<MemberItem> | null): boolean =>
  !!m && m.state === 'requested' && m.email_verified === true && m.account_status === 'active';

/**
 * Claim first (a retry or a concurrent record cannot send twice), then
 * send. Only the token's hash is stored; the token exists in the email
 * alone. A failed send gives the claim's token back (the link was never
 * delivered) but keeps `request_mail_at`, so nothing here loops; the
 * backfill script counts and can send such rows.
 */
export async function sendRequestReceived(m: Pick<MemberItem, 'user_guid' | 'email'>): Promise<'sent' | 'skipped' | 'failed'> {
  const { token, hash } = newWithdrawToken(m.user_guid);
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.members(),
        Key: { user_guid: m.user_guid },
        UpdateExpression: 'SET withdraw_token_hash = :h, request_mail_at = :n',
        ConditionExpression:
          'attribute_exists(user_guid) AND attribute_not_exists(withdraw_token_hash) AND #s = :req AND account_status = :active AND email_verified = :t',
        ExpressionAttributeNames: { '#s': 'state' },
        ExpressionAttributeValues: { ':h': hash, ':n': nowIso(), ':req': 'requested', ':active': 'active', ':t': true },
      }),
    );
  } catch (e) {
    if ((e as Error).name === 'ConditionalCheckFailedException') return 'skipped';
    throw e;
  }
  const mail = requestReceivedMail(withdrawLink(env('ACCOUNT_HOST'), token));
  try {
    await sendMail(m.email, mail.subject, mail.text);
    return 'sent';
  } catch (e) {
    console.error('request mail failed', (e as Error).name); // never the address or the link
    await ddb
      .send(
        new UpdateCommand({
          TableName: table.members(),
          Key: { user_guid: m.user_guid },
          UpdateExpression: 'REMOVE withdraw_token_hash',
          ConditionExpression: 'withdraw_token_hash = :h',
          ExpressionAttributeValues: { ':h': hash },
        }),
      )
      .catch((err: Error) => console.error('request mail un-claim failed', err.name));
    return 'failed';
  }
}

/**
 * A canceled row whose deletion's confirmation has not been claimed yet and
 * has not failed DELETION_MAIL_MAX_FAILURES times. A failed send's own
 * take-off write is a new record of the row: the counter is what ends that.
 */
const deletionToMail = (m: MemberItem): boolean =>
  m.account_status === 'canceled' &&
  typeof m.account_deletion?.deletion_id === 'string' &&
  !m.account_deletion.mail_claimed_at &&
  !(Number(m.account_deletion.mail_failures ?? 0) >= DELETION_MAIL_MAX_FAILURES);

/**
 * The account deletion's confirmation (ACCOUNT-ADMIN-PLAN §5.4.3). The
 * cancel link's token is minted here, and the send is claimed in one
 * conditional write with the token's hash (still canceled, the same
 * deletion, no claim yet), so a retry or a second record cannot send twice
 * and the token exists in the email alone. `mailed_at` is written only after
 * SES accepted the message: without it the cleanup job deletes nothing. A
 * failed send takes the claim and the hash off again and counts the failure
 * on the row (`mail_failures`, in the same write), is logged by error name
 * and counted (AccountDeletionMailFailures), and throws, so that the stream
 * retries the record. After DELETION_MAIL_MAX_FAILURES failures (counted on
 * the row, so the take-off's own record and the stream's retries share
 * them) nothing tries again, and the cleanup job holds the account (reason
 * `mail`). If the `mailed_at` write fails after SES accepted, the claim
 * stays: nothing sends again, and the job holds the account all the same. A function that stops between the claim and
 * the send leaves the claim without `mailed_at`: nothing sends again by
 * itself, and the job holds the account (reason `mail`).
 */
export async function sendDeletionConfirmation(m: MemberItem): Promise<'sent' | 'skipped'> {
  const d = m.account_deletion!;
  // The wording says what the mailing list does; read before the claim, so
  // that a failed read leaves nothing to undo.
  const listed = !!(await ddb.send(new GetCommand({ TableName: env('TABLE_MAILING_LIST'), Key: { email: m.email } }))).Item;
  const { token, hash } = newWithdrawToken(m.user_guid);
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: table.members(),
        Key: { user_guid: m.user_guid },
        UpdateExpression: 'SET account_deletion.cancel_hash = :h, account_deletion.mail_claimed_at = :n',
        ConditionExpression:
          'account_status = :c AND account_deletion.deletion_id = :id AND attribute_not_exists(account_deletion.mail_claimed_at) AND ' +
          '(attribute_not_exists(account_deletion.mail_failures) OR account_deletion.mail_failures < :max)',
        ExpressionAttributeValues: { ':h': hash, ':n': nowIso(), ':c': 'canceled', ':id': d.deletion_id, ':max': DELETION_MAIL_MAX_FAILURES },
      }),
    );
  } catch (e) {
    if ((e as Error).name === 'ConditionalCheckFailedException') return 'skipped';
    throw e;
  }
  const mail = deletionConfirmationMail(deletionWhen(d.deletes_at), listed ? d.mailing_list : 'none', deletionCancelLink(env('ACCOUNT_HOST'), token));
  try {
    await sendMail(m.email, mail.subject, mail.text);
  } catch (e) {
    console.error('account deletion mail failed', JSON.stringify({ user_guid: m.user_guid, error: (e as Error).name })); // never the address or the link
    console.log(deletionEmf('AccountDeletionMailFailures', 1, Date.now()));
    await ddb
      .send(
        new UpdateCommand({
          TableName: table.members(),
          Key: { user_guid: m.user_guid },
          UpdateExpression:
            'SET account_deletion.mail_failures = if_not_exists(account_deletion.mail_failures, :zero) + :one ' +
            'REMOVE account_deletion.cancel_hash, account_deletion.mail_claimed_at',
          ConditionExpression: 'account_deletion.deletion_id = :id AND account_deletion.cancel_hash = :h',
          ExpressionAttributeValues: { ':id': d.deletion_id, ':h': hash, ':zero': 0, ':one': 1 },
        }),
      )
      .catch((err: Error) => console.error('account deletion mail un-claim failed', JSON.stringify({ user_guid: m.user_guid, error: err.name })));
    throw e;
  }
  await ddb.send(
    new UpdateCommand({
      TableName: table.members(),
      Key: { user_guid: m.user_guid },
      UpdateExpression: 'SET account_deletion.mailed_at = :n',
      ConditionExpression: 'account_deletion.deletion_id = :id AND account_deletion.cancel_hash = :h',
      ExpressionAttributeValues: { ':n': nowIso(), ':id': d.deletion_id, ':h': hash },
    }),
  ).catch((e: Error) => {
    // Sent, not recorded: the cleanup job holds the account (reason `mail`). A cancel meanwhile fails the condition.
    if (e.name !== 'ConditionalCheckFailedException') console.error('account deletion mail not recorded', JSON.stringify({ user_guid: m.user_guid, error: e.name }));
  });
  return 'sent';
}

export const handler: DynamoDBStreamHandler = async (event) => {
  for (const rec of event.Records) {
    if (rec.eventName === 'REMOVE' || !rec.dynamodb?.NewImage) continue;
    const m = unmarshall(rec.dynamodb.NewImage as Image) as MemberItem;
    const old = rec.dynamodb.OldImage ? (unmarshall(rec.dynamodb.OldImage as Image) as Partial<MemberItem>) : null;

    if (deletionToMail(m)) {
      await sendDeletionConfirmation(m);
      continue;
    }

    // A request that has just become verified (or arrived verified).
    if (verifiedRequest(m) && !verifiedRequest(old) && !m.request_mail_at && !m.withdraw_token_hash) {
      const outcome = await sendRequestReceived(m);
      if (outcome === 'failed') count('RequestMailFailures', 1);
      // The request's own notice already said "already verified" when it arrived so.
      if (outcome !== 'skipped' && old) {
        try {
          const notice = adminNotice('verified');
          await sendMail(env('ADMIN_EMAIL'), notice.subject, notice.text);
        } catch (e) {
          console.error('admin notify failed', (e as Error).name);
        }
      }
      continue;
    }

    if (m.state !== 'registered' || !m.email_verified || m.welcome_sent || m.account_status !== 'active') continue;

    // The record may be old: never email someone who has since been
    // suspended or canceled, or who has the email already.
    const live = (await ddb.send(new GetCommand({ TableName: table.members(), Key: { user_guid: m.user_guid }, ConsistentRead: true }))).Item as MemberItem | undefined;
    if (!live || live.state !== 'registered' || live.email_verified !== true || live.welcome_sent || live.account_status !== 'active') continue;
    await sendMail(
      live.email,
      'Your VettID account is ready',
      `Your VettID account is ready. Sign in here — we'll email you a one-time link:\n\n` +
        `https://${env('ACCOUNT_HOST')}/signin/\n\n` +
        'Once you are in, review and accept the membership terms to become a member.\n\n— VettID\n',
    );
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: table.members(),
          Key: { user_guid: m.user_guid },
          UpdateExpression: 'SET welcome_sent = :t',
          // Never recreate a deleted member (an UpdateItem on a missing key would).
          ConditionExpression:
            'attribute_exists(user_guid) AND attribute_not_exists(welcome_sent) AND #s = :reg AND account_status = :active AND email_verified = :t',
          ExpressionAttributeNames: { '#s': 'state' },
          ExpressionAttributeValues: { ':t': true, ':reg': 'registered', ':active': 'active' },
        }),
      );
    } catch (e) {
      if ((e as Error).name !== 'ConditionalCheckFailedException') throw e; // else deleted or changed while the email went out
    }
  }
};
