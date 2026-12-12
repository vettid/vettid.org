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
    // `status`: the HTTP status the SDK saw, also on an answer it could not read (a 2xx).
    const status = (e as { $metadata?: { httpStatusCode?: unknown } }).$metadata?.httpStatusCode;
    throw Object.assign(new Error('email not sent'), {
      name: (e as Error).name,
      ...(typeof status === 'number' ? { status } : {}),
      notSent: notSent(e, status),
    });
  }
}

/** Failures of the connection itself: nothing was written to SES. */
const NOT_REACHED = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EPROTO', 'ERR_SSL_WRONG_VERSION_NUMBER', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'CERT_HAS_EXPIRED', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN']);

/**
 * True only when nothing can have reached SES: a client error answer (HTTP
 * 400 to 499), or a failure to establish the connection (name resolution, a
 * refused connection, a failed TLS handshake; a reset is one only while
 * connecting). A timeout after the request was written, an unreadable 2xx
 * and a 5xx are unknown: SES may have accepted the email.
 */
export function notSent(e: unknown, status: unknown): boolean {
  if (typeof status === 'number' && status >= 400 && status < 500) return true;
  const err = e as { code?: unknown; cause?: { code?: unknown; syscall?: unknown }; syscall?: unknown; name?: unknown };
  const code = String(err.code ?? err.cause?.code ?? '');
  if (NOT_REACHED.has(code) || /^ERR_TLS_|^ERR_SSL_/.test(code)) return true;
  return code === 'ECONNRESET' && (err.syscall ?? err.cause?.syscall) === 'connect';
}
