/**
 * A stand-in for Rekor v1 and its timestamp authority, on this machine
 * only, for the sign step's tests. Its log key is TEST-ONLY
 * (testdata/release-log/), its timestamp key is made afresh
 * (scripts/release-log/standin, Go). It signs as the channel's host, so its
 * entries verify under `trustedRoot()` and under no real root.
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'node:child_process';
import { KeyObject, createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { IncomingMessage, Server, createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { Channel, RELEASE_TLOG_URLS } from '../lib/vault/release-list';
import { DSSE_TYPE } from '../lib/vault/release-record';

const ROOT = path.join(__dirname, '..');
export const testKey = (name: string) => createPrivateKey(fs.readFileSync(path.join(ROOT, `testdata/release-log/synthetic/keys/${name}.key.pem`)));
export const spkiOf = (k: KeyObject) => createPublicKey(k).export({ format: 'der', type: 'spki' });
const sha = (...b: Buffer[]) => createHash('sha256').update(Buffer.concat(b)).digest();
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64');
const TREE = 1234567890123456789n;
const treeHex = (t: bigint) => t.toString(16).padStart(16, '0');

export const pae = (payload: Buffer, type = DSSE_TYPE) => Buffer.concat([Buffer.from(`DSSEv1 ${type.length} ${type} ${payload.length} `), payload]);

export class StandIn {
  /** The clock both servers stamp with. */
  now = new Date();
  /** Uploads that the log took or already had, timestamps given, and searches. */
  uploads = 0;
  timestamps = 0;
  searches = 0;
  /** Entries fetched by their ID. */
  gets = 0;
  readonly entries = new Map<string, any>();
  /** The shard that takes uploads; entries of earlier ones stay. */
  tree = TREE;
  /** What goes wrong: each is given the request's outcome and changes it. */
  faults: {
    /** `lost`: logged, but the answer never comes. `refuse`: HTTP 400 with Rekor's own error. `down`: HTTP 503, not logged. `unclear`: logged, and the answer is no entry. Or an answer of one's own, to an upload that was not logged. */
    submit?: 'lost' | 'refuse' | 'down' | 'unclear' | { status: number; body: string; headers?: Record<string, string> };
    /** The search finds nothing (the index lags). */
    blind?: boolean;
    /** The index answers so, to every hash or to those of its keys (`sha256:<hex>`). */
    index?: { status: number; body: unknown } | { [hash: string]: { status: number; body: unknown } };
    /** The lookup by an envelope answers with this status. */
    lookup?: number;
    /** The log finds no entry of an envelope (it was taken, and is not there yet). */
    hidden?: boolean;
    /** The IDs in the answers: changed. */
    id?: (id: string) => string;
    entry?: (e: any) => void;
    /** The answer to an upload is this entry instead. */
    answer?: () => Record<string, any>;
    timestamp?: { shiftMs?: number; embed?: boolean; query?: Buffer; body?: Buffer };
    /** The host a 409's Location names. */
    location?: string;
  } = {};
  logKey = testKey('test-log');
  private server!: Server;
  url = '';

  private constructor(private readonly tsaBin: string, private readonly channel: Channel, readonly tsa: { key: string; leaf: string; root: string }) {}

  /** One timestamp authority for all the stand-ins of a test file: a root pinned for one holds for the next. */
  private static tsa?: { key: string; leaf: string; root: string };

  static async start(tsaBin: string, channel: Channel = 'staging'): Promise<StandIn> {
    const s = new StandIn(tsaBin, channel, StandIn.tsa ??= JSON.parse(execFileSync(tsaBin, { input: '{"op":"init"}', encoding: 'utf8' })) as { key: string; leaf: string; root: string });
    s.server = createServer((req, res) => {
      s.answer(req).then(({ status, body, headers }) => {
        if (status === 0) return void req.socket.destroy();
        res.writeHead(status, headers).end(body);
      }, (e) => res.writeHead(500).end(String(e)));
    });
    await new Promise<void>((ok) => s.server.listen(0, '127.0.0.1', ok));
    s.url = `http://127.0.0.1:${(s.server.address() as AddressInfo).port}`;
    return s;
  }
  stop = () => new Promise<void>((ok) => {
    this.server.closeAllConnections();
    this.server.close(() => ok());
  });

  /** The TrustedRoot an app would pin to accept this log. */
  trustedRoot(o: { log?: KeyObject; tsa?: { leaf: string; root: string }; end?: string } = {}): string {
    const spki = spkiOf(o.log ?? this.logKey);
    const tsa = o.tsa ?? this.tsa;
    return JSON.stringify({
      mediaType: 'application/vnd.dev.sigstore.trustedroot+json;version=0.1',
      tlogs: [{ baseUrl: RELEASE_TLOG_URLS[this.channel], hashAlgorithm: 'SHA2_256', logId: { keyId: b64(sha(spki)) },
        publicKey: { rawBytes: b64(spki), keyDetails: 'PKIX_ECDSA_P256_SHA_256', validFor: { start: '2025-01-01T00:00:00Z', ...(o.end ? { end: o.end } : {}) } } }],
      timestampAuthorities: [{ subject: { organization: 'test', commonName: 'test' }, uri: 'https://timestamp.test',
        certChain: { certificates: [{ rawBytes: tsa.leaf }, { rawBytes: tsa.root }] }, validFor: { start: '2025-01-01T00:00:00Z' } }],
    });
  }

  /** Logs a body as leaf 1 of a tree of two, as Rekor's API returns it. */
  log(body: Buffer): [string, any] {
    const leaf = sha(Buffer.from([0]), body);
    const id = treeHex(this.tree) + leaf.toString('hex');
    if (!this.entries.has(id)) {
      const other = sha(Buffer.from([0]), Buffer.from('a filler leaf'));
      const root = sha(Buffer.from([1]), other, leaf);
      const host = RELEASE_TLOG_URLS[this.channel].slice('https://'.length);
      const logID = sha(spkiOf(this.logKey));
      const e = { body: b64(body), integratedTime: Math.floor(this.now.getTime() / 1000), logID: logID.toString('hex'), logIndex: 1000 + this.entries.size };
      const set = sign('sha256', Buffer.from(JSON.stringify(e)), this.logKey);
      const note = `${host} - ${this.tree}\n2\n${b64(root)}\n`;
      const checkpoint = `${note}\n\u2014 ${host} ${b64(Buffer.concat([logID.subarray(0, 4), sign('sha256', Buffer.from(note), this.logKey)]))}\n`;
      this.entries.set(id, { ...e, verification: {
        inclusionProof: { checkpoint, hashes: [other.toString('hex')], logIndex: 1, rootHash: root.toString('hex'), treeSize: 2 }, signedEntryTimestamp: b64(set) } });
    }
    return [id, this.entries.get(id)];
  }

  /** Rekor's canonical `dsse` 0.0.1 body for an envelope and its verifier (base64 PEM). */
  static body(envelope: string, verifier: string): Buffer {
    const env = JSON.parse(envelope);
    return Buffer.from(JSON.stringify({ apiVersion: '0.0.1', kind: 'dsse', spec: {
      envelopeHash: { algorithm: 'sha256', value: sha(Buffer.from(envelope)).toString('hex') },
      payloadHash: { algorithm: 'sha256', value: sha(Buffer.from(env.payload, 'base64')).toString('hex') },
      signatures: [{ signature: env.signatures[0].sig, verifier }] } }));
  }

  /** What Rekor's index names a `dsse` entry by (v1.5.3 pkg/types/dsse/v0.0.1/entry.go, IndexKeys), from its body (base64). */
  static indexKeys(body: string): string[] {
    const { spec } = JSON.parse(Buffer.from(body, 'base64').toString());
    return [...spec.signatures.map((s: any) => sha(Buffer.from(s.verifier, 'base64')).toString('hex')), spec.payloadHash.value, spec.envelopeHash.value].map((h) => `sha256:${h}`);
  }

  /** Someone logs an envelope over these bytes under `key`. */
  logUnder(key: KeyObject, manifest: Buffer): [string, any] {
    const envelope = JSON.stringify({ payload: b64(manifest), payloadType: DSSE_TYPE, signatures: [{ keyid: '', sig: b64(sign('sha256', pae(manifest), key)) }] });
    return this.log(StandIn.body(envelope, b64(createPublicKey(key).export({ format: 'pem', type: 'spki' }) as string)));
  }

  /** The IDs, in any shard, of an entry's leaf. */
  private leaves = (leaf: string) => [...this.entries.keys()].filter((k) => k.slice(16) === leaf);

  private out(id: string): Record<string, any> {
    const e = JSON.parse(JSON.stringify(this.entries.get(id)));
    this.faults.entry?.(e);
    return { [this.faults.id?.(id) ?? id]: e };
  }

  private async answer(req: IncomingMessage): Promise<{ status: number; body?: string | Buffer; headers?: Record<string, string> }> {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks);
    const json = (status: number, v: unknown, headers = {}) => ({ status, body: JSON.stringify(v), headers: { 'content-type': 'application/json', ...headers } });
    if (req.method === 'GET') {
      if (req.url === '/api/v1/log') return json(200, { treeID: String(this.tree) });
      const id = /^\/api\/v1\/log\/entries\/([0-9a-f]{64}|[0-9a-f]{80})$/.exec(req.url!)?.[1];
      if (id) this.gets++;
      const [at] = id ? (id.length === 80 ? [id] : this.leaves(id)) : [];
      return at && this.entries.has(at) ? json(200, this.out(at)) : { status: 404 };
    }
    if (req.method !== 'POST') return json(405, {});
    switch (req.url) {
      case '/api/v1/timestamp': {
        this.timestamps++;
        const f = this.faults.timestamp ?? {};
        if (f.body) return { status: 201, body: f.body };
        const { response } = JSON.parse(execFileSync(this.tsaBin, { encoding: 'utf8', input: JSON.stringify({
          op: 'reply', query: b64(f.query ?? raw), time: new Date(this.now.getTime() + (f.shiftMs ?? 0)).toISOString(), key: this.tsa.key, leaf: this.tsa.leaf, embed: !!f.embed }) }));
        return { status: 201, body: Buffer.from(response, 'base64'), headers: { 'content-type': 'application/timestamp-reply' } };
      }
      case '/api/v1/index/retrieve': {
        this.searches++;
        const f = this.faults.index as any;
        const told = typeof f?.status === 'number' ? f : f?.[JSON.parse(raw.toString()).hash];
        if (told) return json(told.status, told.body);
        // As Rekor: a `publicKey` is looked up by the bare hash of its PEM, which no `dsse` entry is indexed under.
        const { hash, publicKey, operator } = JSON.parse(raw.toString());
        const asked = [...(hash ? [hash] : []), ...(publicKey ? [sha(Buffer.from(publicKey.content, 'base64')).toString('hex')] : [])];
        return json(200, this.faults.blind ? [] : [...this.entries].filter(([, e]) => {
          const names = StandIn.indexKeys(e.body);
          return operator === 'and' ? asked.every((q) => names.includes(q)) : asked.some((q) => names.includes(q));
        }).map(([id]) => this.faults.id?.(id) ?? id));
      }
      case '/api/v1/log/entries/retrieve':
        if (this.faults.lookup) return json(this.faults.lookup, {});
        return json(200, this.faults.hidden ? [] : (JSON.parse(raw.toString()).entries as any[]).flatMap((e) => {
          const { envelope, verifiers } = e.spec.proposedContent;
          return this.leaves(sha(Buffer.from([0]), StandIn.body(envelope, verifiers[0])).toString('hex')).map((id) => this.out(id));
        }));
      case '/api/v1/log/entries': {
        const { envelope, verifiers } = JSON.parse(raw.toString()).spec.proposedContent;
        const env = JSON.parse(envelope);
        if (this.faults.submit === 'refuse') return json(400, { code: 400, message: 'told to refuse' });
        if (this.faults.submit === 'down') return json(503, {});
        if (typeof this.faults.submit === 'object') return this.faults.submit;
        // As Rekor: the signature must verify over PAE of the payload it was given.
        if (!verify('sha256', pae(Buffer.from(env.payload, 'base64'), env.payloadType), createPublicKey(Buffer.from(verifiers[0], 'base64')), Buffer.from(env.signatures[0].sig, 'base64'))) return json(400, { code: 400, message: 'signature' });
        this.uploads++;
        const known = this.entries.size;
        const [id] = this.log(StandIn.body(envelope, verifiers[0]));
        if (this.faults.submit === 'lost') return { status: 0 };
        if (this.faults.submit === 'unclear') return json(201, { [id]: {} });
        if (this.entries.size === known) return json(409, { code: 409, message: 'exists' }, { location: `${this.faults.location ?? ''}/api/v1/log/entries/${id}` });
        return json(201, this.faults.answer?.() ?? this.out(id));
      }
      default:
        return json(404, {});
    }
  }
}
