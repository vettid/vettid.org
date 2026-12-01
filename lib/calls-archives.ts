/**
 * The calling service's function archives on this computer (CALLING-SERVICE
 * §11 item 10): `npm run calls:fetch` downloads the issuer's and the
 * renewer's archives that cdk.json pins, checks each one's SHA-256 against
 * its pin, and keeps it in callsArchiveDir() under that SHA-256, where
 * loadCalls finds it. An archive whose SHA-256 is not its pin's is never
 * written, and a kept file is checked again before it is reused. The stacks
 * check the file's SHA-256 against the pin once more when they read it.
 */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CALLS_ARCHIVE_PIN, callsArchivePath } from './config';

/** The cdk.json keys of the archives fetched. */
export const CALLS_ARCHIVE_KEYS = ['stagingCallsIssuer', 'stagingCallsRenewer'] as const;

/** An archive is a few MB; anything larger is refused unread. */
export const MAX_ARCHIVE_BYTES = 64 << 20;

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; bytes(): Promise<Uint8Array> }>;

/** The global fetch, following redirects (GitHub's release downloads redirect). */
export const httpFetch: Fetcher = async (url) => {
  const res = await fetch(url, { redirect: 'follow' });
  return {
    ok: res.ok,
    status: res.status,
    bytes: async () => {
      const len = Number(res.headers.get('content-length') ?? '0');
      if (len > MAX_ARCHIVE_BYTES) throw new Error(`${len} bytes, more than ${MAX_ARCHIVE_BYTES}`);
      // Read in chunks and stop past the limit, whether or not the server
      // said how long the body is.
      const chunks: Uint8Array[] = [];
      let total = 0;
      if (res.body) {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.length;
          if (total > MAX_ARCHIVE_BYTES) {
            await reader.cancel();
            throw new Error(`more than ${MAX_ARCHIVE_BYTES} bytes`);
          }
          chunks.push(value);
        }
      }
      return new Uint8Array(Buffer.concat(chunks));
    },
  };
};

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

export type FetchOutcome = { path: string; state: 'kept' | 'downloaded' };

/**
 * Makes the archive of `pin` present and checked in callsArchiveDir(). A
 * file already there under the pin's SHA-256 is read and checked first: kept
 * if it matches, removed and downloaded again if not. A download whose
 * SHA-256 is not the pin's throws and writes nothing.
 */
export async function fetchArchive(pin: string, get: Fetcher = httpFetch): Promise<FetchOutcome> {
  const m = CALLS_ARCHIVE_PIN.exec(pin);
  if (!m) throw new Error(`expected <https URL>@sha256:<64 hex>, got ${JSON.stringify(pin)}`);
  const [, url, want] = m;
  const path = callsArchivePath(want);
  if (existsSync(path)) {
    if (sha256(readFileSync(path)) === want) return { path, state: 'kept' };
    rmSync(path);
  }
  const res = await get(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const body = await res.bytes();
  if (body.length > MAX_ARCHIVE_BYTES) throw new Error(`${url}: ${body.length} bytes, more than ${MAX_ARCHIVE_BYTES}`);
  const got = sha256(body);
  if (got !== want) throw new Error(`${url}: SHA-256 is ${got}, the pin is ${want}; nothing written`);
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${randomBytes(8).toString('hex')}.tmp`;
  try {
    writeFileSync(tmp, body, { flag: 'wx' });
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
  return { path, state: 'downloaded' };
}
