import { SendEmailCommand } from '@aws-sdk/client-sesv2';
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
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const from = `VettID <${env('SENDER_EMAIL')}>`;
  try {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: from,
        Destination: { ToAddresses: [to] },
        Content: { Simple: { Subject: { Data: subject, Charset: 'UTF-8' }, Body: { Text: { Data: text, Charset: 'UTF-8' } } } },
      }),
    );
  } catch (e) {
    throw Object.assign(new Error('email not sent'), { name: (e as Error).name });
  }
}
