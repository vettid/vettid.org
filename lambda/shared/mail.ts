import { Agent as HttpsAgent } from 'node:https';
import type { ClientRequest } from 'node:http';
import type { Socket } from 'node:net';
import type { TLSSocket } from 'node:tls';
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

/** Failures that can only happen before a connection exists: nothing was written to SES, whenever they are seen. */
const NEVER_CONNECTED = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH']);

/**
 * The SDK's connection timeout (`connectionTimeout`): the TCP connection was
 * not made in time, so no byte of the request was written.
 */
const connectTimedOut = (e: { name?: unknown; message?: unknown }) =>
  e.name === 'TimeoutError' && /did not establish a connection/.test(String(e.message ?? ''));

/**
 * True only when nothing can have reached SES: a client error answer (HTTP
 * 400 to 499), or a failure before the request was written. A request is
 * written only over an established TLS connection, so a failure is "before"
 * when the connection never existed (name resolution, a refused or
 * unreachable host, the SDK's connection timeout) or when the client's
 * agent (`SentPhaseAgent`) marked it as raised before the TLS handshake
 * finished (`requestWritten: false`: a TLS or protocol error, a reset, a
 * timeout while connecting). The same errors raised after the handshake
 * (`requestWritten: true`), or with no mark, are unknown, as are an
 * unreadable 2xx and a 5xx: SES may have accepted the email.
 */
export function notSent(e: unknown, status: unknown): boolean {
  if (typeof status === 'number' && status >= 400 && status < 500) return true;
  const err = (e ?? {}) as { code?: unknown; cause?: { code?: unknown; syscall?: unknown; requestWritten?: unknown }; syscall?: unknown; name?: unknown; message?: unknown; requestWritten?: unknown };
  const written = err.requestWritten ?? err.cause?.requestWritten;
  if (written === true) return false;
  const code = String(err.code ?? err.cause?.code ?? '');
  if (NEVER_CONNECTED.has(code) || connectTimedOut(err)) return true;
  if (written === false) return true;
  // No mark: only a reset while connecting is known to be before the request.
  return code === 'ECONNRESET' && (err.syscall ?? err.cause?.syscall) === 'connect';
}

/**
 * An https agent that marks each request's error with whether the request
 * may have been written (`requestWritten`): false while the TLS connection
 * is not yet established (no request byte can leave before the handshake
 * ends), true from then on, and for a connection that was already
 * established when the request got it (a kept-alive one). Its
 * listener is the request's first, so the mark is on the error before the
 * SDK sees it.
 */
export class SentPhaseAgent extends HttpsAgent {
  addRequest(req: ClientRequest, options: unknown): void {
    let established = false;
    req.on('socket', (s: Socket) => {
      // A socket from the agent's free list (also one a queued request gets when another request frees it) has finished its handshake already.
      if (req.reusedSocket || (s as TLSSocket & { secureConnecting?: boolean }).secureConnecting === false) established = true;
      else s.once('secureConnect', () => { established = true; });
    });
    req.on('error', (err: unknown) => {
      if (err && typeof err === 'object') (err as { requestWritten?: boolean }).requestWritten = established;
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (HttpsAgent.prototype as any).addRequest.call(this, req, options);
  }
}
