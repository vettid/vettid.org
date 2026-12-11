import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { env, ses } from './aws';

/**
 * Plain-text system email from `VettID <no-reply@vettid.org>`.
 * SES is in the sandbox: the recipient must be a verified identity, or SES
 * rejects the send (MessageRejected). Callers decide whether that matters.
 *
 * A failure is thrown as a new error with the name only: the message (and
 * the stack, which starts with it) of an SES error can contain the address,
 * and the Lambda runtime logs an error that nobody catches.
 */
export async function sendMail(to: string, subject: string, text: string, opts: { client?: SESv2Client; abortSignal?: AbortSignal } = {}): Promise<void> {
  const from = `VettID <${env('SENDER_EMAIL')}>`;
  try {
    await (opts.client ?? ses).send(
      new SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [to] },
        Content: { Simple: { Subject: { Data: subject, Charset: 'UTF-8' }, Body: { Text: { Data: text, Charset: 'UTF-8' } } } },
      }),
      opts.abortSignal ? { abortSignal: opts.abortSignal } : {},
    );
  } catch (e) {
    // `status`: SES answered (HTTP status), so the email was not sent. Without one (a timeout, a lost connection) it may have been.
    const status = (e as { $metadata?: { httpStatusCode?: unknown } }).$metadata?.httpStatusCode;
    throw Object.assign(new Error('email not sent'), { name: (e as Error).name, ...(typeof status === 'number' ? { status } : {}) });
  }
}
