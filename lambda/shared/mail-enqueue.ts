/**
 * The hand-off's side of the mail-jobs queue (docs/MAIL-JOBS-QUEUE.md): one
 * message per email. A failure is counted (MailEnqueueFailures, with an
 * alarm) and thrown: the caller's mark stays, and the stream or the sweep
 * tries again.
 */
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { env, requestTimeout } from './aws';
import { withDeadline } from './deadline';
import { count } from './emf';
import type { MailMessage } from './mail-queue';

const sqs = withDeadline(new SQSClient(requestTimeout()));

export async function enqueueMail(m: MailMessage): Promise<void> {
  try {
    await sqs.send(new SendMessageCommand({ QueueUrl: env('MAIL_QUEUE_URL'), MessageBody: JSON.stringify(m) }));
  } catch (e) {
    count('MailEnqueueFailures', 1);
    // Never the body.
    console.error('mail not queued', JSON.stringify({ type: m.type, vault_id: m.vault_id, error: (e as Error).name }));
    throw e;
  }
}
