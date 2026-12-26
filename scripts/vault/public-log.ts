/**
 * The public log and its timestamp authority, as the sign step uses them
 * (VAULT-RELEASES §7.1 "Signing", steps 5 and 6): Rekor v1's REST API (its
 * openapi.yaml) and RFC 3161 over HTTP. One interface, `PublicLog`; the
 * tests give it a stand-in on this machine (test/release-log-standin.ts).
 *
 * An upload is public and can never be taken back. `openLog` alone reaches
 * Sigstore's hosts: only for a channel with a pending row, and only
 * manifest.ts calls it, with `--log-for-real`. Any other host must be a
 * loopback address. No redirect is followed.
 */
import { createHash, createPublicKey } from 'node:crypto';
import { Channel, RELEASE_TLOG_URLS, SignedRow } from '../../lib/vault/release-list';
import { RekorEntry, rekorEntry, whoseEntry } from '../../lib/vault/sign-step';

/** No answer came, or one that does not say whether the request was carried out. */
export class NoAnswer extends Error {}
/** The log's index gave no whole answer: whatever its status, that proves nothing. */
export class NoIndex extends NoAnswer {
  /** What was read of our key's entries all the same. */
  constructor(message: string, readonly read: readonly RekorEntry[] = []) {
    super(message);
  }
}
/** The log answered, with its own error, that it did not take the upload. */
export class LogRefused extends Error {}
/** This log has the request switched off, or no longer has it: asking again does not help. */
export class SwitchedOff extends Error {}

export interface PublicLog {
  /** The RFC 3161 response to a DER request. */
  timestamp(query: Buffer): Promise<Buffer>;
  /** The entries of the key for a payload's SHA-256 (hex), as the log's index knows them: all of them, or it throws. The index may lag, or miss one. */
  find(payloadSha256: string, spki: string): Promise<RekorEntry[]>;
  /** The entries of exactly this envelope with the key as its verifier, in any of the log's shards. The log itself is asked, not its index. */
  lookup(envelope: Buffer, spki: string): Promise<RekorEntry[]>;
  /** One entry by its ID. */
  get(id: string): Promise<RekorEntry>;
  /** The tree ID (16 hex) of the shard that takes uploads now. */
  shard(): Promise<string>;
  /** Uploads the envelope; the entry, new or already there (409). Throws LogRefused only if the log says that it did not take it. */
  submit(envelope: Buffer, spki: string): Promise<RekorEntry>;
}

export const TSA_URLS: Record<Channel, string> = {
  prod: 'https://timestamp.sigstore.dev/api/v1/timestamp',
  staging: 'https://timestamp.sigstage.dev/api/v1/timestamp',
};

const LOOPBACK = ['127.0.0.1', '[::1]'];
const MAX_ANSWER = 16 << 20;
/** Of more entries than this only the first are fetched, and the search has no answer. */
const MAX_FOUND = 200;
const ENTRIES = '/api/v1/log/entries';
/** An entry's ID as Rekor takes and gives it: the leaf hash, with or without the shard's tree ID, in either case. */
const ID = /^([0-9a-f]{16})?[0-9a-f]{64}$/i;
/** Statuses below 500 that do not say that an upload was refused: a timeout, "exists already", too many requests, and Rekor's "client disconnected" (499), which it may give after it took the entry. */
const NOT_A_REFUSAL = [408, 409, 429, 499];

/** Statuses of a request that this log does not offer, or no longer. */
const GONE = [404, 405, 410, 501];

const REAL = Symbol('the channel\'s real hosts');

interface Answer {
  readonly status: number;
  readonly bytes: Buffer;
  readonly location: string | null;
}

export class HttpLog implements PublicLog {
  constructor(private readonly rekor: string, private readonly tsa: string, private readonly timeoutMs = 60_000, real?: typeof REAL) {
    for (const u of [rekor, tsa]) {
      if (real !== REAL && !LOOPBACK.includes(new URL(u).hostname)) throw new Error(`${u} is not on this machine: a public log is reached only with --log-for-real`);
    }
  }

  private async send(url: string, init: RequestInit): Promise<Answer> {
    try {
      const r = await fetch(url, { ...init, redirect: 'manual', // One connection each: a kept one may be closed by the server while a check blocks this process, and the next request would be lost.
        headers: { ...init.headers, connection: 'close' }, signal: AbortSignal.timeout(this.timeoutMs) });
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const c of r.body ?? []) {
        size += c.length;
        if (size > MAX_ANSWER) throw new Error(`an answer over ${MAX_ANSWER} bytes`);
        chunks.push(c);
      }
      return { status: r.status, bytes: Buffer.concat(chunks), location: r.headers.get('location') };
    } catch (e) {
      const cause = (e as { cause?: { message?: string } }).cause?.message;
      throw new NoAnswer(`${url}: no answer (${(e as Error).message}${cause ? `: ${cause}` : ''})`);
    }
  }

  private json(path: string, body?: unknown): Promise<Answer> {
    return this.send(`${this.rekor}${path}`, body === undefined
      ? { headers: { accept: 'application/json' } }
      : { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  }

  private static parse(bytes: Buffer): unknown {
    try {
      return JSON.parse(bytes.toString('utf8'));
    } catch {
      throw new Error("the log's answer is not JSON");
    }
  }

  /** Throws unless the status is one of `ok`. */
  private static need(what: string, r: Answer, ...ok: number[]): void {
    if (ok.includes(r.status)) return;
    const text = `${what} answered HTTP ${r.status}: ${JSON.stringify(r.bytes.toString('utf8').slice(0, 300))}`;
    if (GONE.includes(r.status)) throw new SwitchedOff(`${text}: this log does not offer it`);
    if (r.status >= 500 || NOT_A_REFUSAL.includes(r.status)) throw new NoAnswer(text);
    throw new Error(text);
  }

  async timestamp(query: Buffer): Promise<Buffer> {
    const r = await this.send(this.tsa, { method: 'POST', headers: { 'content-type': 'application/timestamp-query', accept: 'application/timestamp-reply' }, body: new Uint8Array(query) });
    HttpLog.need('the timestamp authority', r, 200, 201);
    return r.bytes;
  }

  /** The entries of an answer `{"<ID>": {...}, ...}`. */
  private static entries(v: unknown): RekorEntry[] {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error("the log's answer is not an entry");
    return Object.entries(v).map(([id, e]) => rekorEntry(id, e));
  }

  async get(id: string): Promise<RekorEntry> {
    const want = id.toLowerCase();
    if (!ID.test(want)) throw new Error(`${JSON.stringify(id.slice(0, 100))} is not an entry ID`);
    const r = await this.json(`${ENTRIES}/${want}`);
    if (r.status === 404) throw new Error(`the log names entry ${want}, but does not return it`);
    HttpLog.need('the log (entry)', r, 200);
    const got = HttpLog.entries(HttpLog.parse(r.bytes));
    if (got.length !== 1 || !(got[0].id === want || got[0].id.slice(16) === want)) throw new Error(`the log answered with another entry than ${want}`);
    return got[0];
  }

  /** The IDs that the index has for a hash. */
  private async indexed(hash: string): Promise<string[]> {
    const r = await this.json('/api/v1/index/retrieve', { hash: `sha256:${hash}` });
    HttpLog.need('the log (search)', r, 200);
    const ids = HttpLog.parse(r.bytes);
    if (!Array.isArray(ids) || !ids.every((x) => typeof x === 'string' && ID.test(x))) throw new Error("the log's search did not answer with entry IDs");
    return [...new Set((ids as string[]).map((x) => x.toLowerCase()))];
  }

  async find(payloadSha256: string, spki: string): Promise<RekorEntry[]> {
    // Rekor names the key of a `dsse` entry sha256:<hash of its PEM>, which its search by `publicKey` never asks for.
    // Anyone can fill either list, the key's too: with entries about the PEM as a file. So only what both name is fetched.
    const lists: string[][] = [];
    const errors: string[] = [];
    for (const hash of [createHash('sha256').update(pemOf(spki)).digest('hex'), payloadSha256]) {
      try {
        lists.push(await this.indexed(hash));
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    if (!lists.length) throw new NoIndex(errors.join('; '));
    // An ID may come without its shard.
    const both = new Set(lists.at(-1)!.map((x) => x.slice(-64)));
    const ids = lists[0].filter((x) => both.has(x.slice(-64)));
    const many = ids.length > MAX_FOUND ? [`the log's index names ${ids.length} entries, over ${MAX_FOUND}`, ...errors].join('; ') : null;
    // One list alone may be anybody's: nothing of it is read.
    if (many && lists.length < 2) throw new NoIndex(many);
    const out: RekorEntry[] = [];
    for (const id of ids.slice(0, MAX_FOUND)) {
      const e = await this.get(id);
      if (whoseEntry(e, payloadSha256, spki, null) !== 'other') out.push(e);
    }
    if (many) throw new NoIndex(many, out);
    return out;
  }

  async lookup(envelope: Buffer, spki: string): Promise<RekorEntry[]> {
    const r = await this.json(`${ENTRIES}/retrieve`, { entries: [proposed(envelope, spki)] });
    HttpLog.need('the log (lookup)', r, 200);
    const answer = HttpLog.parse(r.bytes);
    if (!Array.isArray(answer)) throw new Error("the log's answer is not a list of entries");
    return answer.flatMap((m) => HttpLog.entries(m));
  }

  async shard(): Promise<string> {
    const r = await this.json('/api/v1/log');
    HttpLog.need('the log (state)', r, 200);
    const tree = (HttpLog.parse(r.bytes) as { treeID?: unknown } | null)?.treeID;
    if (typeof tree !== 'string' || !/^[0-9]{1,19}$/.test(tree)) throw new Error('the log does not say which shard takes uploads');
    return BigInt(tree).toString(16).padStart(16, '0');
  }

  async submit(envelope: Buffer, spki: string): Promise<RekorEntry> {
    const r = await this.json(ENTRIES, proposed(envelope, spki));
    if (r.status === 201) {
      try {
        const got = HttpLog.entries(HttpLog.parse(r.bytes));
        if (got.length !== 1) throw new Error("the log's answer is not one entry");
        return got[0];
      } catch (e) {
        // It was logged; what came back cannot be used. The next run looks it up.
        throw new NoAnswer((e as Error).message);
      }
    }
    if (r.status === 409) {
      // Only the ID is taken from the Location, never its host.
      const id = /\/api\/v1\/log\/entries\/([0-9a-f]+)$/i.exec(r.location ?? '')?.[1];
      if (!id || !ID.test(id)) throw new NoAnswer('the log answered that the entry exists, but not which it is');
      return this.get(id);
    }
    const text = `the log answered HTTP ${r.status}: ${JSON.stringify(r.bytes.toString('utf8').slice(0, 300))}`;
    if (r.status >= 400 && r.status < 500 && !NOT_A_REFUSAL.includes(r.status) && isRekorError(r)) throw new LogRefused(text);
    throw new NoAnswer(`${text}: this does not say that the entry was not logged`);
  }
}

/** Rekor's own error body, `{"code", "message"}`; its request validation gives codes from 600 on. Something in front of the log does not answer so. */
function isRekorError(r: Answer): boolean {
  try {
    const e = JSON.parse(r.bytes.toString('utf8')) as { code?: unknown; message?: unknown } | null;
    return typeof e?.message === 'string' && Number.isSafeInteger(e.code) && (e.code === r.status || (e.code as number) >= 600);
  } catch {
    return false;
  }
}

const pemOf = (spki: string): Buffer => Buffer.from(createPublicKey({ key: Buffer.from(spki, 'base64'), format: 'der', type: 'spki' }).export({ format: 'pem', type: 'spki' }) as string);

/** The `dsse` 0.0.1 entry as it is uploaded, and looked up. */
const proposed = (envelope: Buffer, spki: string) => ({
  apiVersion: '0.0.1', kind: 'dsse',
  spec: { proposedContent: { envelope: envelope.toString('utf8'), verifiers: [pemOf(spki).toString('base64')] } },
});

/** Sigstore's real log and timestamp authority for the channel: uploads are public and permanent. */
export function openLog(channel: Channel, row: SignedRow | null): PublicLog {
  if (row?.state !== 'pending') throw new Error(`${channel} has no pending row on master: nothing is logged for real without one (VAULT-RELEASES §7.1)`);
  if (process.env.JEST_WORKER_ID !== undefined) throw new Error('a test never reaches the real log');
  return new HttpLog(RELEASE_TLOG_URLS[channel], TSA_URLS[channel], undefined, REAL);
}
