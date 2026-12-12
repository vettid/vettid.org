/**
 * Run by test/lambda/mail-sent-phase.test.ts in a plain Node process (jest's
 * module realm makes the SDK replace a network error with a wrapper that
 * drops its fields): real local servers, the real SES client and
 * SentPhaseAgent, sendMail's verdict per case, as JSON on stdout.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as net from 'node:net';
import * as tls from 'node:tls';
import { SESv2Client } from '@aws-sdk/client-sesv2';

process.env.SENDER_EMAIL = 'no-reply@vettid.org';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { SentPhaseAgent, sendMail } = require('../../lambda/shared/mail');

const dir = mkdtempSync(join(tmpdir(), 'sent-phase-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1',
  '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
const key = readFileSync(join(dir, 'key.pem'));
const cert = readFileSync(join(dir, 'cert.pem'));
rmSync(dir, { recursive: true, force: true });

/** A TCP server; `onConn` gets each raw connection. */
async function serve(onConn: (raw: net.Socket) => void): Promise<net.Server> {
  const s = net.createServer((raw) => { raw.on('error', () => undefined); onConn(raw); });
  await new Promise<void>((res) => s.listen(0, '127.0.0.1', res));
  return s;
}

/** TLS over `raw`; `onRequest` runs once the request's first bytes arrived. */
const tlsThen = (onRequest: (raw: net.Socket) => void) => (raw: net.Socket) => {
  const t = new tls.TLSSocket(raw, { isServer: true, key, cert });
  t.on('error', () => undefined);
  t.once('data', () => onRequest(raw));
};

async function verdict(port: number): Promise<{ notSent?: boolean; code?: string } | null> {
  const client = new SESv2Client({
    endpoint: `https://127.0.0.1:${port}`, region: 'us-east-1', credentials: { accessKeyId: 'a', secretAccessKey: 'b' }, maxAttempts: 1,
    requestHandler: { connectionTimeout: 2000, requestTimeout: 3000, throwOnRequestTimeout: true, httpsAgent: new SentPhaseAgent({ keepAlive: true, rejectUnauthorized: false }) },
  });
  try {
    await sendMail('m@x.org', 's', 't', { client });
    return null;
  } catch (e) {
    return { notSent: (e as { notSent?: boolean }).notSent, code: (e as Error).name };
  } finally {
    client.destroy();
  }
}

const CASES: Record<string, (raw: net.Socket) => void> = {
  // Not TLS at all: the handshake fails on the first record (EPROTO, wrong version number).
  not_tls: (raw) => raw.end('HTTP/1.1 400 Bad Request\r\n\r\n'),
  // The server drops the connection during the handshake.
  handshake_dropped: (raw) => raw.once('data', () => raw.destroy()),
  // After the request was written: a record the client cannot decrypt, under the TLS layer (a TLS error while the answer is read).
  corrupt_answer: tlsThen((raw) => raw.write(Buffer.from([0x17, 0x03, 0x03, 0x00, 0x20, ...Array(32).fill(7)]))),
  // After the request was written: a reset.
  reset_after_write: tlsThen((raw) => raw.resetAndDestroy()),
};

(async () => {
  const out: Record<string, unknown> = {};
  for (const [name, onConn] of Object.entries(CASES)) {
    const s = await serve(onConn);
    out[name] = await verdict((s.address() as net.AddressInfo).port);
    s.close();
  }
  const closed = await serve(() => undefined);
  const port = (closed.address() as net.AddressInfo).port;
  await new Promise((r) => closed.close(r));
  out.refused = await verdict(port);
  process.stdout.write(JSON.stringify(out));
})();
