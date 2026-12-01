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

/** At most this many redirects (GitHub's release downloads take one). */
export const MAX_REDIRECTS = 5;
/** Each request's time limit, body included. */
export const FETCH_TIMEOUT_MS = 120_000;

/**
 * Whether a download may go to `u`: https only, github.com (the pin's host)
 * or GitHub's asset hosts, *.githubusercontent.com, where a release download
 * redirects.
 */
export function allowedArchiveHost(u: URL): boolean {
  return u.protocol === 'https:' && (u.hostname === 'github.com' || u.hostname.endsWith('.githubusercontent.com'));
}

/**
 * The global fetch, following redirects by hand: each hop must be an
 * allowed host (allowedArchiveHost), at most MAX_REDIRECTS of them, and
 * the whole exchange ends after `timeoutMs`.
 */
export function makeHttpFetch(timeoutMs = FETCH_TIMEOUT_MS): Fetcher {
  return async (start) => {
    const signal = AbortSignal.timeout(timeoutMs);
    let url = new URL(start);
    let res: Response;
    for (let hop = 0; ; hop++) {
      if (!allowedArchiveHost(url)) throw new Error(`${url.href}: not an https URL on github.com or *.githubusercontent.com`);
      res = await fetch(url, { redirect: 'manual', signal });
      if (res.status < 300 || res.status > 399) break;
      const loc = res.headers.get('location');
      await res.body?.cancel();
      if (!loc) throw new Error(`${url.href}: HTTP ${res.status} without a location`);
      if (hop >= MAX_REDIRECTS) throw new Error(`${start}: more than ${MAX_REDIRECTS} redirects`);
      url = new URL(loc, url);
    }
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
}

export const httpFetch: Fetcher = makeHttpFetch();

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
  if (!m) throw new Error(`expected <https://github.com/… URL>@sha256:<64 hex>, got ${JSON.stringify(pin)}`);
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
