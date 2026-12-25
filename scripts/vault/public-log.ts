/**
 * The public log and its timestamp authority, as the sign step uses them
 * (VAULT-RELEASES §7.1 "Signing", steps 5 and 6): Rekor v1's REST API and
 * RFC 3161 over HTTP. One interface, `PublicLog`; the tests give it a
 * stand-in on this machine (test/release-log-standin.ts).
 *
 * An upload is public and can never be taken back. `openLog` alone reaches
 * Sigstore's hosts: only for a channel with a pending row, and only
 * manifest.ts calls it, with `--log-for-real`. Any other host must be a
 * loopback address. No redirect is followed.
 */
import { createPublicKey } from 'node:crypto';
import { Channel, RELEASE_TLOG_URLS, SignedRow } from '../../lib/vault/release-list';
import { RekorEntry, rekorEntry } from '../../lib/vault/sign-step';

/** No answer came, or one that does not say whether the request was carried out (a network error, 408, 429, 5xx). */
export class NoAnswer extends Error {}

export interface PublicLog {
  /** The RFC 3161 response to a DER request. */
  timestamp(query: Buffer): Promise<Buffer>;
  /** Every entry the log's index holds for a payload's SHA-256 (hex). */
  find(payloadSha256: string): Promise<RekorEntry[]>;
  /** Uploads the envelope with the key as its verifier; the entry, new or already there (409). Throws NoAnswer when it cannot be known whether it was logged. */
  submit(envelope: Buffer, spki: string): Promise<RekorEntry>;
}

export const TSA_URLS: Record<Channel, string> = {
  prod: 'https://timestamp.sigstore.dev/api/v1/timestamp',
  staging: 'https://timestamp.sigstage.dev/api/v1/timestamp',
};

const LOOPBACK = ['127.0.0.1', '[::1]'];
const MAX_ANSWER = 16 << 20;
const BATCH = 10;
/** More entries than this for one manifest hash is not searched: someone is flooding the index. */
const MAX_FOUND = 500;

const REAL = Symbol('the channel\'s real hosts');

export class HttpLog implements PublicLog {
  constructor(private readonly rekor: string, private readonly tsa: string, private readonly timeoutMs = 60_000, real?: typeof REAL) {
    for (const u of [rekor, tsa]) {
      if (real !== REAL && !LOOPBACK.includes(new URL(u).hostname)) throw new Error(`${u} is not on this machine: a public log is reached only with --log-for-real`);
    }
  }

  private async send(url: string, init: RequestInit): Promise<{ status: number; bytes: Buffer; location: string | null }> {
    try {
      const r = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(this.timeoutMs) });
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const c of r.body ?? []) {
        size += c.length;
        if (size > MAX_ANSWER) throw new Error(`an answer over ${MAX_ANSWER} bytes`);
        chunks.push(c);
      }
      if (r.status === 408 || r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
      return { status: r.status, bytes: Buffer.concat(chunks), location: r.headers.get('location') };
    } catch (e) {
      const cause = (e as { cause?: { message?: string } }).cause?.message;
      throw new NoAnswer(`${url}: no answer (${(e as Error).message}${cause ? `: ${cause}` : ''})`);
    }
  }

  private json(path: string, body: unknown) {
    return this.send(`${this.rekor}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  }

  private static parse(bytes: Buffer): unknown {
    try {
      return JSON.parse(bytes.toString('utf8'));
    } catch {
      throw new Error("the log's answer is not JSON");
    }
  }

  private static refused(what: string, r: { status: number; bytes: Buffer }): Error {
    return new Error(`${what} answered HTTP ${r.status}: ${JSON.stringify(r.bytes.toString('utf8').slice(0, 300))}`);
  }

  async timestamp(query: Buffer): Promise<Buffer> {
    const r = await this.send(this.tsa, { method: 'POST', headers: { 'content-type': 'application/timestamp-query', accept: 'application/timestamp-reply' }, body: new Uint8Array(query) });
    if (r.status !== 200 && r.status !== 201) throw HttpLog.refused('the timestamp authority', r);
    return r.bytes;
  }

  private async entries(ids: readonly string[]): Promise<RekorEntry[]> {
    const out: RekorEntry[] = [];
    for (let i = 0; i < ids.length; i += BATCH) {
      const asked = ids.slice(i, i + BATCH);
      const r = await this.json('/api/v1/log/entries/retrieve', { entryUUIDs: asked });
      if (r.status !== 200) throw HttpLog.refused('the log (entries)', r);
      const answer = HttpLog.parse(r.bytes);
      if (!Array.isArray(answer)) throw new Error("the log's answer is not a list of entries");
      const got = answer.flatMap((m: object) => Object.entries(m ?? {}).map(([id, e]) => rekorEntry(id, e)));
      // An ID may be asked for by its leaf hash alone. What is missing is not "not logged".
      for (const id of asked) if (!got.some((e) => e.id === id || e.id.slice(16) === id)) throw new Error(`the log's index names entry ${id}, but the log does not return it`);
      out.push(...got);
    }
    return out;
  }

  async find(payloadSha256: string): Promise<RekorEntry[]> {
    const r = await this.json('/api/v1/index/retrieve', { hash: `sha256:${payloadSha256}` });
    if (r.status !== 200) throw HttpLog.refused('the log (search)', r);
    const ids = HttpLog.parse(r.bytes);
    if (!Array.isArray(ids) || !ids.every((x) => typeof x === 'string' && /^([0-9a-f]{16})?[0-9a-f]{64}$/.test(x))) throw new Error("the log's search did not answer with entry IDs");
    if (ids.length > MAX_FOUND) throw new Error(`the log's index holds ${ids.length} entries for this manifest, over ${MAX_FOUND}: look into it by hand`);
    return this.entries([...new Set(ids as string[])]);
  }

  async submit(envelope: Buffer, spki: string): Promise<RekorEntry> {
    const pem = createPublicKey({ key: Buffer.from(spki, 'base64'), format: 'der', type: 'spki' }).export({ format: 'pem', type: 'spki' }) as string;
    const r = await this.json('/api/v1/log/entries', {
      apiVersion: '0.0.1', kind: 'dsse',
      spec: { proposedContent: { envelope: envelope.toString('utf8'), verifiers: [Buffer.from(pem).toString('base64')] } },
    });
    if (r.status === 409) {
      // Only the ID is taken from the Location, never its host.
      const id = /\/api\/v1\/log\/entries\/((?:[0-9a-f]{16})?[0-9a-f]{64})$/.exec(r.location ?? '')?.[1];
      if (!id) throw new NoAnswer('the log answered that the entry exists, but not which it is');
      return (await this.entries([id]))[0];
    }
    if (r.status !== 201) throw new LogRefused(HttpLog.refused('the log', r).message);
    try {
      const answer = Object.entries((HttpLog.parse(r.bytes) ?? {}) as object);
      if (answer.length !== 1) throw new Error("the log's answer is not one entry");
      return rekorEntry(answer[0][0], answer[0][1]);
    } catch (e) {
      // It was logged; what came back cannot be used. The next run looks it up.
      throw new NoAnswer((e as Error).message);
    }
  }
}

/** The log answered that it did not take the upload. */
export class LogRefused extends Error {}

/** Sigstore's real log and timestamp authority for the channel: uploads are public and permanent. */
export function openLog(channel: Channel, row: SignedRow | null): PublicLog {
  if (row?.state !== 'pending') throw new Error(`${channel} has no pending row on master: nothing is logged for real without one (VAULT-RELEASES §7.1)`);
  return new HttpLog(RELEASE_TLOG_URLS[channel], TSA_URLS[channel], undefined, REAL);
}
