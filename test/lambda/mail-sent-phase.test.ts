/**
 * lambda/shared/mail.ts: when is a failed send "not sent"? Against real
 * local servers, through the real SES client and SentPhaseAgent: a TLS or
 * protocol error raised before the request was written is not sent; the
 * same kind of error raised while the answer is read is unknown.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

process.env.SENDER_EMAIL = 'no-reply@vettid.org';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notSent } = require('../../lambda/shared/mail');

/** The cases of test/lambda/sent-phase-probe.ts, run in a plain Node process. */
let seen: Record<string, { notSent?: boolean; code?: string } | null>;
beforeAll(() => {
  const root = join(__dirname, '../..');
  seen = JSON.parse(execFileSync(process.execPath, ['-r', 'ts-node/register/transpile-only', join(__dirname, 'sent-phase-probe.ts')], { cwd: root, encoding: 'utf8', timeout: 60_000 }));
}, 70_000);

test.each([
  ['not_tls', 'a protocol error before the TLS handshake ended (the server is not TLS)', true],
  ['handshake_dropped', 'a handshake the server breaks off', true],
  ['refused', 'a refused connection', true],
  ['corrupt_answer', 'a TLS error while the answer is read (a corrupt record after the request was written)', false],
  ['reset_after_write', 'a reset after the request was written', false],
  ['reused_then_hung_up', 'a kept-alive socket reused from the free list, the request read and then hung up on', false],
  ['queued_then_hung_up', 'a request queued behind another (maxSockets 1) that got the freed socket, read and hung up on', false],
])('%s: %s; not sent: %s', (name, _what, want) => {
  expect(seen[name]).not.toBeNull();
  expect(seen[name]!.notSent).toBe(want);
});

describe('notSent, by the error alone', () => {
  test.each([
    [{ code: 'EPROTO', requestWritten: false }, undefined, true],
    [{ code: 'EPROTO', requestWritten: true }, undefined, false],
    [{ code: 'EPROTO' }, undefined, false], // no mark: when is not known
    [{ code: 'ERR_SSL_WRONG_VERSION_NUMBER' }, undefined, false],
    [{ code: 'ECONNRESET', syscall: 'connect' }, undefined, true],
    [{ code: 'ECONNRESET', syscall: 'read' }, undefined, false],
    [{ code: 'ENOTFOUND' }, undefined, true],
    [{ code: 'ECONNREFUSED', requestWritten: true }, undefined, false], // the mark wins
    [{ name: 'TimeoutError', message: '@smithy/node-http-handler - the request socket did not establish a connection with the server within the configured timeout of 3000 ms.' }, undefined, true],
    [{ name: 'TimeoutError', code: 'ETIMEDOUT', message: 'a request has exceeded the configured 10000 ms requestTimeout.' }, undefined, false],
    [{ name: 'TimeoutError', code: 'ETIMEDOUT', requestWritten: false }, undefined, true],
    [{}, 400, true],
    [{ requestWritten: true }, 429, true],
    [{}, 500, false],
    [{}, 200, false],
  ])('%j, status %s: %s', (e, status, want) => {
    expect(notSent(e, status)).toBe(want);
  });
});
