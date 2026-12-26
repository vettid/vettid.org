/**
 * The sign step's documents (VAULT-RELEASES §7.1 "Signing"): the signed but
 * unlogged served document, the DSSE envelope, the log's entry, the bundle
 * and the row they complete. Pure functions; the steps and their files are
 * scripts/vault/sign-manifest.ts, the network scripts/vault/public-log.ts.
 *
 * Nothing here decides that a bundle is good: that is the offline check an
 * app makes (scripts/release-log `-verify`). What is checked here is that
 * each file is the one this serial needs.
 */
import { createPublicKey } from 'node:crypto';
import { MAX_SERVED, keyId, verifyServed } from '../../lambda/shared/manifest';
import { RELEASE_TLOG_URLS, ReleaseFile, SignedRow, isDsseSig, isServedSig, sha256Hex, strictBase64 } from './release-list';
import { DSSE_TYPE, at, envelopeVerifies, parseStrict } from './release-record';
import { canonical } from './release-log-synthetic';

const sameMembers = (v: unknown, names: string[]) => !!v && typeof v === 'object' && canonical(Object.keys(v).sort()) === canonical([...names].sort());

/** The served `sig` (64 bytes) of an unlogged document: exactly these manifest bytes, under this key, low s, and no `tlog`. Throws otherwise. */
export function unloggedSig(doc: Buffer, manifest: Buffer, spki: string): Buffer {
  const o = parseStrict(doc.toString('utf8'), 'the unlogged served document');
  if (!sameMembers(o, ['manifest', 'sig', 'key_id'])) throw new Error('the unlogged served document: its members must be exactly manifest, sig and key_id');
  verifyServed(doc, [spki]);
  if (at(o, 'manifest') !== manifest.toString('base64')) throw new Error('the unlogged served document holds other manifest bytes than the approved ones');
  if (!isServedSig(at(o, 'sig'))) throw new Error('the unlogged served document: sig is not r || s with a low s');
  return Buffer.from(at(o, 'sig') as string, 'base64');
}

/** The signature (base64 DER) of an envelope: these manifest bytes, our payload type, one signature under this key, strict DER, low s, an empty keyid. Throws otherwise. */
export function envelopeSig(envelope: Buffer, manifest: Buffer, spki: string): string {
  const bad = (what: string): never => {
    throw new Error(`the envelope: ${what}`);
  };
  const o = parseStrict(envelope.toString('utf8'), 'the envelope');
  const sigs = at(o, 'signatures');
  if (!sameMembers(o, ['payload', 'payloadType', 'signatures']) || !Array.isArray(sigs) || sigs.length !== 1 || !sameMembers(sigs[0], ['keyid', 'sig'])) return bad('not payload, payloadType and one signature with keyid and sig');
  if (at(o, 'payloadType') !== DSSE_TYPE) bad(`its payloadType is not ${DSSE_TYPE}`);
  if (at(o, 'payload') !== manifest.toString('base64')) bad('it is the envelope of another manifest');
  const sig = at(sigs, 0, 'sig');
  if (at(sigs, 0, 'keyid') !== '') bad('its keyid is not empty');
  if (!isDsseSig(sig)) return bad('its signature is not strict DER with a low s');
  if (!envelopeVerifies(manifest, sig, spki)) bad("its signature does not verify under the row's key");
  return sig;
}

/** One entry as Rekor v1's API gives it (hex hashes). */
export interface RekorEntry {
  readonly id: string;
  /** The canonicalized body, base64. */
  readonly body: string;
  readonly integratedTime: number;
  readonly logID: string;
  /** The index in the whole log, all shards counted; the proof's is the shard's own. */
  readonly logIndex: number;
  readonly set: string;
  readonly proof: { readonly logIndex: number; readonly treeSize: number; readonly rootHash: string; readonly hashes: readonly string[]; readonly checkpoint: string };
}

/** 9999-12-31T23:59:59Z: the last time RFC 3339 can say. */
const MAX_TIME = 253_402_300_799;

/** The tree ID (16 hex) that a checkpoint's origin line names (`<host> - <tree ID>`), or null. */
export function checkpointTree(checkpoint: string): string | null {
  const n = / - ([0-9]{1,19})$/.exec(checkpoint.split('\n', 1)[0])?.[1];
  return n === undefined ? null : BigInt(n).toString(16).padStart(16, '0');
}

/** Reads an entry from the API's answer `{"<entry ID>": {...}}`; throws if a member is missing or has another form. */
export function rekorEntry(id: string, raw: unknown): RekorEntry {
  const bad = (what: string): never => {
    throw new Error(`the log's answer for entry ${id.slice(0, 80)}: ${what}`);
  };
  const hex = (v: unknown, what: string) => (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v) ? v : bad(`${what} is not 64 lowercase hex`));
  const int = (v: unknown, what: string) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : bad(`${what} is not a non-negative integer`));
  const time = (v: unknown) => (int(v, 'integratedTime') <= MAX_TIME ? (v as number) : bad('integratedTime is after the year 9999'));
  const b64 = (v: unknown, what: string) => (strictBase64(v) ? (v as string) : bad(`${what} is not strict base64`));
  if (!/^([0-9a-f]{16})?[0-9a-f]{64}$/i.test(id)) bad('its ID is not a leaf hash, with or without a tree ID (64 or 80 hex)');
  const proof = at(raw, 'verification', 'inclusionProof');
  const hashes = at(proof, 'hashes') ?? [];
  if (!Array.isArray(hashes)) return bad('its proof has no hashes');
  const checkpoint = at(proof, 'checkpoint');
  if (typeof checkpoint !== 'string') return bad('it has no checkpoint');
  // The row needs the shard: an ID without one takes the tree ID of its checkpoint.
  const tree = checkpointTree(checkpoint);
  if (id.length === 64 && tree === null) bad('neither its ID nor its checkpoint names the shard');
  const e: RekorEntry = {
    id: (id.length === 64 ? tree! + id : id).toLowerCase(),
    body: b64(at(raw, 'body'), 'body'),
    integratedTime: time(at(raw, 'integratedTime')),
    logID: hex(at(raw, 'logID'), 'logID'),
    logIndex: int(at(raw, 'logIndex'), 'logIndex'),
    set: b64(at(raw, 'verification', 'signedEntryTimestamp'), 'signedEntryTimestamp'),
    proof: {
      logIndex: int(at(proof, 'logIndex'), "the proof's logIndex"),
      treeSize: int(at(proof, 'treeSize'), "the proof's treeSize"),
      rootHash: hex(at(proof, 'rootHash'), "the proof's rootHash"),
      hashes: hashes.map((h) => hex(h, 'a proof hash')),
      checkpoint,
    },
  };
  if (sha256Hex(Buffer.concat([Buffer.from([0]), Buffer.from(e.body, 'base64')])) !== e.id.slice(16)) bad('its body is not the one its ID names');
  return e;
}

/** An entry in the form rekorEntry reads (the file the sign step keeps). */
export const entryFile = (e: RekorEntry): string => `${JSON.stringify({
  [e.id]: {
    body: e.body, integratedTime: e.integratedTime, logID: e.logID, logIndex: e.logIndex,
    verification: { inclusionProof: e.proof, signedEntryTimestamp: e.set },
  },
}, null, 2)}\n`;

export function readEntryFile(text: string): RekorEntry {
  const all = Object.entries(parseStrict(text, 'the entry file') as object);
  if (all.length !== 1) throw new Error('the entry file does not hold one entry');
  return rekorEntry(all[0][0], all[0][1]);
}

/** r of a strict DER signature, which (r, s) and (r, n − s) share. */
const rOf = (sig: string) => {
  const b = Buffer.from(sig, 'base64');
  return b.subarray(4, 4 + b[3]).toString('hex');
};

/** Our envelope: its signature, and the SHA-256 (hex) of its file, which the log keeps. */
export interface Ours {
  readonly sig: string;
  readonly sha256: string;
}
export const oursOf = (envelope: Buffer, sig: string): Ours => ({ sig, sha256: sha256Hex(envelope) });

/**
 * Whose entry this is, for a manifest hash:
 *  - `ours`: a `dsse` 0.0.1 entry of exactly this envelope file, whose one
 *    verifier is the plain key and whose one signature is ours;
 *  - `second`: the key's, with another signature: only the key can make one;
 *  - `copy`: our signature again, in another envelope file, as (r, n − s),
 *    or under a certificate for the key: anyone can log that once ours is public;
 *  - `other`: anything else. Anyone may log the same manifest under a key of theirs.
 */
export function whoseEntry(e: Pick<RekorEntry, 'body'>, manifestSha256: string, spki: string, ours: Ours | null): 'ours' | 'second' | 'copy' | 'other' {
  let body: unknown;
  try {
    body = parseStrict(Buffer.from(e.body, 'base64').toString('utf8'), "the entry's body");
  } catch {
    return 'other';
  }
  const sigs = at(body, 'spec', 'signatures');
  if (at(body, 'kind') !== 'dsse' || at(body, 'spec', 'payloadHash', 'value') !== manifestSha256 || !Array.isArray(sigs)) return 'other';
  const verifier = (s: unknown) => Buffer.from(String(at(s, 'verifier')), 'base64').toString('utf8');
  // A certificate for the key counts as the key here, and is never ours.
  const keyOf = (s: unknown): string | null => {
    try {
      return createPublicKey(verifier(s)).export({ format: 'der', type: 'spki' }).toString('base64');
    } catch {
      return null;
    }
  };
  const mine = sigs.filter((s) => keyOf(s) === spki);
  if (!mine.length) return 'other';
  if (ours === null) return 'second';
  if (mine.some((s) => typeof at(s, 'signature') !== 'string' || rOf(at(s, 'signature') as string) !== rOf(ours.sig))) return 'second';
  const exact = sigs.length === 1 && at(sigs, 0, 'signature') === ours.sig && verifier(sigs[0]).startsWith('-----BEGIN PUBLIC KEY-----\n') && at(body, 'apiVersion') === '0.0.1'
    && at(body, 'spec', 'payloadHash', 'algorithm') === 'sha256' && at(body, 'spec', 'envelopeHash', 'algorithm') === 'sha256' && at(body, 'spec', 'envelopeHash', 'value') === ours.sha256;
  return exact ? 'ours' : 'copy';
}

/** The Sigstore bundle (v0.3) of the entry: the envelope with its payload left empty, the one entry, the one timestamp, no certificate (§7.1 "Profile and instances", "`tlog` and size"). */
export function bundleOf(sig: string, e: RekorEntry, timestamp: Buffer): Buffer {
  const b64 = (hex: string) => Buffer.from(hex, 'hex').toString('base64');
  return Buffer.from(JSON.stringify({
    mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json',
    verificationMaterial: {
      publicKey: {},
      tlogEntries: [{
        logIndex: String(e.logIndex),
        logId: { keyId: b64(e.logID) },
        kindVersion: { kind: 'dsse', version: '0.0.1' },
        integratedTime: String(e.integratedTime),
        inclusionPromise: { signedEntryTimestamp: e.set },
        inclusionProof: {
          logIndex: String(e.proof.logIndex), rootHash: b64(e.proof.rootHash), treeSize: String(e.proof.treeSize),
          hashes: e.proof.hashes.map(b64), checkpoint: { envelope: e.proof.checkpoint },
        },
        canonicalizedBody: e.body,
      }],
      timestampVerificationData: { rfc3161Timestamps: [{ signedTimestamp: timestamp.toString('base64') }] },
    },
    dsseEnvelope: { payload: '', payloadType: DSSE_TYPE, signatures: [{ sig, keyid: '' }] },
  }), 'utf8');
}

/** The served document with its `tlog` (VAULT-MESSAGING §11.10.1). */
export function withTlog(unlogged: Buffer, bundle: Buffer): Buffer {
  const { manifest, sig, key_id } = JSON.parse(unlogged.toString('utf8')) as Record<string, string>;
  return Buffer.from(JSON.stringify({ manifest, sig, key_id, tlog: bundle.toString('base64') }), 'utf8');
}

/** What a `logged` row adds to its `pending` one, without `sig`. */
export type Completion = Required<Pick<SignedRow, 'sig_sha256' | 'dsse_sig' | 'log' | 'entry_id' | 'log_index' | 'integrated_time'>> & { readonly unserved?: true; readonly second_entry_id?: string; readonly index_down?: true };

export const completionOf = (channel: ReleaseFile['channel'], sig: Buffer, dsseSig: string, e: RekorEntry, unserved: boolean): Completion => ({
  sig_sha256: sha256Hex(sig),
  dsse_sig: dsseSig,
  log: RELEASE_TLOG_URLS[channel],
  entry_id: e.id,
  log_index: e.logIndex,
  integrated_time: seconds(e.integratedTime * 1000),
  ...(unserved ? { unserved: true as const } : {}),
});

/** RFC 3339 in whole seconds. */
export const seconds = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/** The list with serial `serial`'s row changed by `change`, as the file's text. */
export function listWithRow(file: ReleaseFile, serial: number, change: Partial<SignedRow>): string {
  return listText({ ...file, signed: (file.signed ?? []).map((r) => (r.serial === serial ? { ...r, ...change } : r)) });
}
export const listText = (file: unknown) => `${JSON.stringify(file, null, 2)}\n`;

/**
 * The offline check's reasons that are about a root or a size, and not about
 * the entry's own evidence: the entry is in the log, but an app would refuse
 * the document, so the serial is spent (§7.1 "Signing", step 7). With any
 * other reason the log's answer itself is bad, and is not recorded.
 */
const SPENT = /^(log_unknown|log_not_accepted|log_key_not_valid|tlog_too_large|document_too_large|root_unusable: .*|timestamp_invalid: .*)$/s;
export const spends = (reasons: readonly string[]) => reasons.length > 0 && reasons.every((r) => SPENT.test(r));
/** True if a root that knows the log's key found the entry's evidence good: proof, checkpoint and signed time were all checked, whatever else it refuses. */
export const evidenceGood = (reasons: readonly string[]) => reasons.every((r) => /^(log_not_accepted|log_key_not_valid|tlog_too_large)$/.test(r));

/** A timestamp larger than this is not used: with it, a proof and checkpoint of the largest log would no longer be sure to fit a `tlog` (chosen; real ones are under 2 KiB). */
export const MAX_TIMESTAMP = 4_096;

export const documentTooLarge = (served: Buffer) => served.length > MAX_SERVED;

/** The pinned key a row names. */
export function rowKey(row: Pick<SignedRow, 'serial' | 'key_id'>, pinned: readonly string[]): string {
  const k = pinned.find((x) => keyId(x) === row.key_id);
  if (!k) throw new Error(`serial ${row.serial}: its key_id ${row.key_id} is no pinned manifest key`);
  return k;
}
