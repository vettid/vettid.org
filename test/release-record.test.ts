/**
 * The record of signed manifests (VAULT-RELEASES §7.1): the form of its
 * rows, the rules over the release list's history, the served file against
 * its row, and check:manifest's git reading and offline check. The log
 * entries are made here with the TEST-ONLY keys of testdata/release-log/.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { LABEL, MAX_SERVED, keyId } from '../lambda/shared/manifest';
import { RETIRED_MANIFEST_KEYS, channelVault } from '../lib/config';
import { Acknowledged, acknowledgedPath } from '../lib/vault/acknowledged-commits';
import { checkChannel, recordNotSupported, signProblems } from '../lib/vault/manifest-check';
import {
  CHANNELS,
  Channel,
  RECORD_LIMITS,
  RELEASE_ROOT_DIRS,
  RELEASE_TLOG_URLS,
  ReleaseFile,
  SERVED_PATHS,
  applyReleasePatch,
  isDsseSig,
  isServedSig,
  isUnpublished,
  manifestEntries,
  parseReleaseList,
  releaseLogUrl,
  renderManifest,
  renderPatched,
  renderRow,
  validateRecord,
  validateReleaseFile,
} from '../lib/vault/release-list';
import { ListVersion, RecordRules, cutoverSerial, loggedDocuments, recordHistoryProblems, rowMoveProblem, servedRowProblems } from '../lib/vault/release-record';
import { checkRecord, listVersions, recordConfig, requireFullHistory, runGoVerify, verifyTlogs } from '../scripts/vault/release-record';

const ROOT = path.join(__dirname, '..');
const ACCOUNT = '347272280361';
const NOW = new Date('2027-03-10T00:00:00Z');
const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

// ---- signatures and log entries ----------------------------------------------------

const testKey = (name: string) => createPrivateKey(fs.readFileSync(path.join(ROOT, `testdata/release-log/synthetic/keys/${name}.key.pem`)));
const manifestKey = testKey('test-manifest');
const logKey = testKey('test-log');
const spkiOf = (k: typeof logKey) => createPublicKey(k).export({ format: 'der', type: 'spki' });
const SPKI = spkiOf(manifestKey).toString('base64');
const sha = (b: Buffer) => createHash('sha256').update(b).digest();
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64');
const b32 = (n: bigint) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex');

function rs(k: typeof logKey, msg: Buffer, high = false): Buffer {
  const p = sign('sha256', msg, { key: k, dsaEncoding: 'ieee-p1363' });
  let s = BigInt(`0x${p.subarray(32).toString('hex')}`);
  if (s > N / 2n !== high) s = N - s;
  return Buffer.concat([p.subarray(0, 32), b32(s)]);
}
function der(p: Buffer): Buffer {
  const int = (b: Buffer) => {
    let x = b;
    while (x.length > 1 && x[0] === 0 && !(x[1] & 0x80)) x = x.subarray(1);
    if (x[0] & 0x80) x = Buffer.concat([Buffer.from([0]), x]);
    return Buffer.concat([Buffer.from([2, x.length]), x]);
  };
  const body = Buffer.concat([int(p.subarray(0, 32)), int(p.subarray(32))]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

const TYPE = 'application/vnd.vettid.pcr-manifest+json';
const TREE = 1234567890123456789n;
const INTEGRATED = '2027-03-02T00:00:00Z';

/** A served document with its tlog (one entry, in a tree of one leaf) and the members its row gains. */
function logged(manifest: Buffer, edit: (bundle: any) => void = () => {}, extraNote = '', channel: Channel = 'staging', signer = manifestKey, log = logKey) {
  const HOST = RELEASE_TLOG_URLS[channel].slice('https://'.length);
  const sig = rs(signer, Buffer.concat([Buffer.from(LABEL), Buffer.from([0]), manifest]));
  const dsse = b64(der(rs(signer, Buffer.concat([Buffer.from(`DSSEv1 ${TYPE.length} ${TYPE} ${manifest.length} `), manifest]))));
  const pem = createPublicKey(signer).export({ format: 'pem', type: 'spki' }) as string;
  const body = Buffer.from(JSON.stringify({ apiVersion: '0.0.1', kind: 'dsse', spec: {
    envelopeHash: { algorithm: 'sha256', value: '0'.repeat(64) }, payloadHash: { algorithm: 'sha256', value: sha(manifest).toString('hex') },
    signatures: [{ signature: dsse, verifier: b64(pem) }] } }));
  const leaf = sha(Buffer.concat([Buffer.from([0]), body]));
  const logId = sha(spkiOf(log));
  const note = `${HOST} - ${TREE}\n1\n${b64(leaf)}\n${extraNote}`;
  const integratedTime = Date.parse(INTEGRATED) / 1000;
  const set = der(rs(log, Buffer.from(JSON.stringify({ body: b64(body), integratedTime, logID: logId.toString('hex'), logIndex: 77 }))));
  const bundle = {
    mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json',
    verificationMaterial: { publicKey: {}, tlogEntries: [{
      logIndex: '77', logId: { keyId: b64(logId) }, kindVersion: { kind: 'dsse', version: '0.0.1' }, integratedTime: String(integratedTime),
      inclusionPromise: { signedEntryTimestamp: b64(set) },
      inclusionProof: { logIndex: '0', rootHash: b64(leaf), treeSize: '1', hashes: [], checkpoint: {
        envelope: `${note}\n\u2014 ${HOST} ${b64(Buffer.concat([logId.subarray(0, 4), der(rs(log, Buffer.from(note)))]))}\n` } },
      canonicalizedBody: b64(body) }] },
    dsseEnvelope: { payload: '', payloadType: TYPE, signatures: [{ sig: dsse, keyid: '' }] },
  };
  edit(bundle);
  return {
    served: Buffer.from(JSON.stringify({ manifest: b64(manifest), sig: b64(sig), key_id: keyId(spkiOf(signer).toString('base64')), tlog: b64(JSON.stringify(bundle)) })),
    sig: b64(sig),
    row: { sig_sha256: sha(sig).toString('hex'), dsse_sig: dsse, log: RELEASE_TLOG_URLS[channel],
      entry_id: TREE.toString(16).padStart(16, '0') + leaf.toString('hex'), log_index: 77, integrated_time: INTEGRATED },
  };
}

const trustedRoot = (channel: Channel, ...logs: (typeof logKey)[]) => JSON.stringify({
  mediaType: 'application/vnd.dev.sigstore.trustedroot+json;version=0.1',
  tlogs: logs.map((k) => ({ baseUrl: RELEASE_TLOG_URLS[channel], hashAlgorithm: 'SHA2_256', logId: { keyId: b64(sha(spkiOf(k))) },
    publicKey: { rawBytes: b64(spkiOf(k)), keyDetails: 'PKIX_ECDSA_P256_SHA_256', validFor: { start: '2025-01-01T00:00:00Z' } } })),
});
const TRUSTED_ROOT = trustedRoot('staging', logKey);

// ---- release lists -----------------------------------------------------------------

const pcr = (n: number) => String(n % 10).repeat(95) + 'a';
const entry = (n: number, status: string, extra: Record<string, unknown> = {}, channel: Channel = 'staging') => ({
  release: n, status, pcr0: pcr(n), pcr1: 'b'.repeat(96), pcr2: 'c'.repeat(96),
  seal_key: `arn:aws:kms:us-east-1:${ACCOUNT}:key/${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`, admitted_pcr0s: [],
  ...(status === 'candidate' ? {} : { published_at: '2027-01-01T00:00:00Z' }),
  notes: releaseLogUrl(channel, n), log: { summary: 'A release.', changes: ['A change.'], security: 'none' }, ...extra,
});

/** Before the cutover: 1 removed, 2 active, 3 a candidate with its key; serial 3 is served. */
const base = (): any => ({
  channel: 'staging', signed_serial: 3,
  releases: [entry(1, 'removed', { ends_at: '2027-01-10T00:00:00Z' }), entry(2, 'active'), entry(3, 'candidate', { admitted_pcr0s: [pcr(2)] })],
});
const PATCH = { 3: { status: 'active', published_at: '2027-03-01T00:00:00Z' }, 2: { status: 'deprecated' } };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** The list with a pending row for its next serial. */
function intent(list: any, patch: any = PATCH, issued_at = '2027-03-01T00:00:00Z', spki = SPKI, render = (f: any, r: any) => renderRow(f, r, ACCOUNT, NOW)): any {
  const f = clone(list);
  const serial = f.signed_serial + 1;
  const manifest = render(f, { serial, issued_at, release_patch: patch });
  f.signed_serial = serial;
  f.signed = [...(f.signed ?? []), { serial, state: 'pending', key_id: keyId(spki), manifest_sha256: sha(manifest).toString('hex'), issued_at, release_patch: patch }];
  return f;
}
const lastRow = (f: any) => f.signed[f.signed.length - 1];
/** The list with its last row completed, and the served document. */
function complete(list: any, edit: (bundle: any) => void = () => {}, signer = manifestKey, log = logKey) {
  const f = clone(list);
  const l = logged(renderPatched(f, lastRow(f)), edit, '', f.channel, signer, log);
  Object.assign(lastRow(f), { state: 'logged' }, l.row);
  return { list: f, sig: l.sig, served: l.served };
}
/** The publication: the patch applied, the row's sig added. */
function published(list: any, sig: string): any {
  const f = clone(applyReleasePatch(list, lastRow(list).release_patch)) as any;
  lastRow(f).sig = sig;
  return f;
}
/** Release `n` fails: its entry deleted and recorded, its row (when it has one) spent. */
function fail(list: any, n: number, serial?: number, spend: any = { unserved: true }): any {
  const f = clone(list);
  const e = f.releases.find((r: any) => r.release === n);
  f.releases = f.releases.filter((r: any) => r.release !== n);
  f.failed_releases = [...(f.failed_releases ?? []), { release: n, pcr0: e.pcr0, ...(serial ? { serial } : {}) }];
  if (serial) Object.assign(f.signed.find((r: any) => r.serial === serial), spend);
  return f;
}

const unlogged = (list: any, serial: number) => {
  const manifest = renderManifest(serial, '2027-02-01T00:00:00Z', manifestEntries(list));
  return Buffer.from(JSON.stringify({ manifest: b64(manifest), sig: b64(rs(manifestKey, Buffer.concat([Buffer.from(LABEL), Buffer.from([0]), manifest]))), key_id: keyId(SPKI) }));
};

type V = { list: any; served: Buffer | null; merge?: boolean; pastMerge?: boolean; otherParents?: { commit: string; list: any }[] };
const text = (l: any) => (l === null || typeof l === 'string' ? l : JSON.stringify(l, null, 2));
const versions = (vs: V[]): ListVersion[] => vs.map((v, i) => ({
  commit: `v${i}`, list: text(v.list), served: v.served, merge: v.merge, pastMerge: v.pastMerge, otherParents: v.otherParents?.map((o) => ({ commit: o.commit, list: text(o.list) })),
}));
const RULES: RecordRules = { account: ACCOUNT, manifestKeys: [SPKI], retiredKeys: [], now: NOW };
const problems = (vs: V[], rules: Partial<RecordRules> = {}, channel: Channel = 'staging') => recordHistoryProblems(channel, versions(vs), { ...RULES, ...rules });
const expectOnly = (got: string[], re: RegExp) => {
  expect(got.join('\n')).toMatch(re);
  expect(got).toHaveLength(1);
};

// The cutover, step by step: before it, the intent, the completion, the publication.
const S3 = unlogged(base(), 3);
const L0 = base();
const L1 = intent(L0);
const DONE = complete(L1);
const L2 = DONE.list;
const L3 = published(L2, DONE.sig);
const cutover = (): V[] => [{ list: L0, served: S3 }, { list: L1, served: S3 }, { list: L2, served: S3 }, { list: L3, served: DONE.served }];
/** `list` as a commit after the first `n` steps of the cutover. */
const after = (n: number, list: any, served: Buffer | null = cutover()[n - 1].served): V[] => [...cutover().slice(0, n), { list, served }];
/** Production before its first release: release 1 a candidate with its key, nothing signed or served. */
const P0: any = { channel: 'prod', signed_serial: 0, releases: [entry(1, 'candidate', { ends_after_days: 90 }, 'prod')] };
const edited = (l: any, f: (x: any) => void) => {
  const c = clone(l);
  f(c);
  return c;
};

describe('the form of the record (VAULT-RELEASES §7.1)', () => {
  const valid = (f: any) => validateReleaseFile(clone(f), 'staging', ACCOUNT, NOW);

  test('a list with neither array is valid, and so is every step of a cutover', () => {
    for (const l of [L0, L1, L2, L3]) expect(() => valid(l)).not.toThrow();
    expect(() => valid({ ...base(), signed: [], failed_releases: [] })).not.toThrow();
    const abandoned = edited(L1, (f) => (lastRow(f).state = 'abandoned'));
    expect(() => valid(abandoned)).not.toThrow();
    expect(() => valid(edited(L2, (f) => (lastRow(f).unserved = true)))).not.toThrow();
  });

  const highS = b64(rs(manifestKey, Buffer.from('x'), true));
  const shaOfB64 = (s: string) => sha(Buffer.from(s, 'base64')).toString('hex');
  test.each<[string, any, (r: any, f: any) => void, RegExp]>([
    ['an unknown list member', L1, (_r, f) => (f.note = 1), /unknown member "note"/],
    ['signed not an array', L1, (_r, f) => (f.signed = {}), /signed must be an array/],
    ['failed_releases not an array', L1, (_r, f) => (f.failed_releases = {}), /failed_releases must be an array/],
    ['a row that is no object', L1, (_r, f) => (f.signed = [1]), /row is not an object/],
    ['serial 0', L1, (r) => (r.serial = 0), /serial must be/],
    ['a serial as text', L1, (r) => (r.serial = '4'), /serial must be/],
    ['an unknown state', L1, (r) => (r.state = 'signed'), /unknown state/],
    ['a row without a state', L1, (r) => delete r.state, /unknown state/],
    ['an unknown row member', L1, (r) => (r.note = 'x'), /a pending row has no member "note"/],
    ['a pending row without its patch', L1, (r) => delete r.release_patch, /needs release_patch/],
    ['a pending row with sig_sha256', L1, (r) => (r.sig_sha256 = '0'.repeat(64)), /a pending row has no member "sig_sha256"/],
    ['an unserved pending row', L1, (r) => (r.unserved = true), /a pending row has no member "unserved"/],
    ['an abandoned row with an entry', L2, (r) => (r.state = 'abandoned'), /an? abandoned row has no member/],
    ['a logged row without entry_id', L2, (r) => delete r.entry_id, /needs entry_id/],
    ['a logged row without sig_sha256', L2, (r) => delete r.sig_sha256, /needs sig_sha256/],
    ['key_id', L1, (r) => (r.key_id = r.key_id.toUpperCase() + 'A'), /key_id must be 16/],
    ['manifest_sha256', L1, (r) => (r.manifest_sha256 = 'ab'), /manifest_sha256 must be 64/],
    ['issued_at with milliseconds', L1, (r) => (r.issued_at = '2027-03-01T00:00:00.000Z'), /issued_at/],
    ['a patch that is an array', L1, (r) => (r.release_patch = []), /release_patch must be an object/],
    ['a patch keyed by 03', L1, (r) => (r.release_patch = { '03': { status: 'active' } }), /"03" is not a release number/],
    ['a patch with an empty value', L1, (r) => (r.release_patch = { 3: {} }), /release_patch 3: must be an object of new values/],
    ...['pcr0', 'seal_key', 'admitted_pcr0s', 'host', 'log', 'notes', 'signed_serial', 'signed'].map((k): [string, any, (r: any) => void, RegExp] =>
      [`a patch of ${k}`, L1, (r) => (r.release_patch[3][k] = 'x'), new RegExp(`may not change "${k}"`)]),
    ['a patch to candidate', L1, (r) => (r.release_patch[3].status = 'candidate'), /must be a manifest status/],
    ['a patch to an unknown status', L1, (r) => (r.release_patch[3].status = 'live'), /must be a manifest status/],
    ['a patch with a bad time', L1, (r) => (r.release_patch[3].published_at = 'today'), /published_at must be RFC 3339/],
    ['a patch with ends_at null', L1, (r) => (r.release_patch[3].ends_at = null), /ends_at must be RFC 3339/],
    ['sig_sha256', L2, (r) => (r.sig_sha256 = 'x'), /sig_sha256 must be 64/],
    ['dsse_sig', L2, (r) => (r.dsse_sig = b64('x')), /dsse_sig must be/],
    ['the other channel\'s log', L2, (r) => (r.log = RELEASE_TLOG_URLS.prod), /log must be https:\/\/rekor.sigstage.dev/],
    ['an entry_id without its tree ID', L2, (r) => (r.entry_id = r.entry_id.slice(16)), /entry_id must be/],
    ['a negative log_index', L2, (r) => (r.log_index = -1), /log_index/],
    ['a log_index as text', L2, (r) => (r.log_index = '77'), /log_index/],
    ['integrated_time as a number', L2, (r) => (r.integrated_time = 1), /integrated_time/],
    ['unserved: false', L2, (r) => (r.unserved = false), /unserved must be true/],
    ['both sig and unserved', L3, (r) => (r.unserved = true), /never has both/],
    ['a high-s sig', L3, (r) => { r.sig = highS; r.sig_sha256 = shaOfB64(highS); }, /sig must be base64 of 64 bytes/],
    ['a sig that is not sig_sha256\'s', L3, (r) => (r.sig = b64(rs(manifestKey, Buffer.from('y')))), /does not hash to sig_sha256/],
    ['a serial above signed_serial', L1, (_r, f) => (f.signed_serial = 3), /signed_serial is 3, but the last row's serial is 4/],
    ['a signed_serial above the last row\'s', L3, (_r, f) => (f.signed_serial = 5), /signed_serial is 5, but the last row's serial is 4/],
    ['signed_serial as text', L1, (_r, f) => (f.signed_serial = '9'), /signed_serial must be/],
    ['a repeated serial', L3, (r, f) => f.signed.push(clone(r)), /serial 4 does not increase from 4/],
    ['two unpublished rows', L1, (r, f) => { f.signed.push({ ...clone(r), serial: 5 }); f.signed_serial = 5; }, /serials 4 and 5 are both unpublished/],
  ])('refuses %s', (_n, list, mutate, re) => {
    expect(() => valid(edited(list, (f) => mutate(lastRow(f), f)))).toThrow(re);
  });

  test('a version of the list is refused by its record alone (validateRecord, as the history reads it)', () => {
    expect(() => validateRecord(L1, 'staging')).not.toThrow();
    expect(() => validateRecord({ signed_serial: -1, releases: [], signed: [] }, 'staging')).toThrow(/signed_serial must be/);
    expect(() => validateRecord({ signed_serial: 1, releases: [1], signed: [] }, 'staging')).toThrow(/releases must be an array of entries/);
    expect(() => validateRecord({ releases: 1 }, 'staging')).not.toThrow(); // no record: validateReleaseFile's
  });

  test('one unpublished row counts a logged one too', () => {
    const two = edited(L2, (f) => { f.signed.push({ ...clone(lastRow(L1)), serial: 5 }); f.signed_serial = 5; });
    expect(() => valid(two)).toThrow(/both unpublished/);
    expect([L1, L2, L3].map((l) => isUnpublished(lastRow(l)))).toEqual([true, true, false]);
  });

  test('a member name repeated in one object is refused in a list with the record', () => {
    expect(() => parseReleaseList(JSON.stringify(L1).replace('"signed":', '"signed":[],"signed":'), 'staging')).toThrow(/repeats the member "signed"/);
    expect(parseReleaseList(JSON.stringify(L1), 'staging')).toEqual(L1);
  });

  const F = fail(L2, 3, 4);
  test('a failed release', () => expect(() => valid(F)).not.toThrow());
  test.each<[string, (x: any, f: any) => void, RegExp]>([
    ['a record that is no object', (_x, f) => (f.failed_releases = [7]), /record is not an object/],
    ['an unknown member', (x) => (x.why = 'x'), /unknown member "why"/],
    ['release 0', (x) => (x.release = 0), /release must be/],
    ['a bad pcr0', (x) => (x.pcr0 = 'x'), /pcr0 must be/],
    ['the same release twice', (x, f) => f.failed_releases.push({ ...x, pcr0: pcr(8) }), /recorded twice/],
    ['the same PCR0 twice', (x, f) => f.failed_releases.push({ release: 8, pcr0: x.pcr0 }), /recorded twice/],
    ['a listed number', (_x, f) => f.releases.push(entry(3, 'candidate', { pcr0: pcr(9) })), /has its number/],
    ['a listed PCR0', (_x, f) => f.releases.push(entry(4, 'candidate', { pcr0: pcr(3) })), /has its PCR0/],
    ['a serial without a row', (x) => (x.serial = 3), /not an unserved or abandoned row/],
    ['a serial whose row is not spent', (_x, f) => delete lastRow(f).unserved, /not an unserved or abandoned row/],
    ['a serial whose patch did not make it active', (x) => (x.release = 5), /did not make it active/],
    ['no serial, though a row made it active', (x) => delete x.serial, /needs the serial/],
  ])('refuses in failed_releases %s', (_n, mutate, re) => {
    expect(() => valid(edited(F, (f) => mutate(f.failed_releases[0], f)))).toThrow(re);
  });

  test('a release that failed before any row has no serial; an abandoned row may be named', () => {
    expect(() => valid(fail(base(), 3))).not.toThrow();
    expect(() => valid(fail(L1, 3, 4, { state: 'abandoned' }))).not.toThrow();
  });

  test('signature forms: strict base64, strict DER, low s', () => {
    const p = rs(manifestKey, Buffer.from('m'));
    expect(isServedSig(b64(p))).toBe(true);
    expect(isServedSig(b64(p).replace(/=+$/, ''))).toBe(false);
    expect(isServedSig(b64(p.subarray(1)))).toBe(false);
    expect(isServedSig(b64(Buffer.concat([Buffer.alloc(32), p.subarray(32)])))).toBe(false);
    const d = der(p);
    expect(isDsseSig(b64(d))).toBe(true);
    expect(isDsseSig(b64(der(rs(manifestKey, Buffer.from('m'), true))))).toBe(false);
    expect(isDsseSig(b64(Buffer.concat([d, Buffer.from([0])])))).toBe(false);
    // r with a needless leading zero, and one read as negative.
    const small = Buffer.from([0x30, 6, 2, 1, 1, 2, 1, 1]);
    expect(isDsseSig(b64(small))).toBe(true);
    expect(isDsseSig(b64(Buffer.from([0x30, 7, 2, 1, 1, 2, 1, 1])))).toBe(false);
    expect(isDsseSig(b64(Buffer.from([0x30, 7, 2, 2, 0, 1, 2, 1, 1])))).toBe(false);
    expect(isDsseSig(b64(Buffer.from([0x30, 6, 2, 1, 0x81, 2, 1, 1])))).toBe(false);
    expect(isDsseSig(b64(Buffer.from([0x30, 9, 2, 1, 1, 2, 1, 1, 2, 1, 1])))).toBe(false);
  });
});

describe('the patched render (§7.1 "Signing", step 2)', () => {
  test('is the render of the list the publication leaves', () => {
    const row = lastRow(L1);
    expect(renderRow(L1, row, ACCOUNT, NOW).equals(renderManifest(4, row.issued_at, manifestEntries(L3)))).toBe(true);
    expect(manifestEntries(L1)).toEqual(manifestEntries(base())); // the intent changes nothing rendered
  });
  const row = (release_patch: any) => ({ serial: 4, issued_at: '2027-03-01T00:00:00Z', release_patch });
  test('null drops a removed release that no key admits, and no other', () => {
    const m = JSON.parse(renderRow(L0, row({ 1: null }), ACCOUNT, NOW).toString());
    expect(m.releases.map((r: any) => r.release)).toEqual([2]);
    expect(() => renderRow(L0, row({ 3: null }), ACCOUNT, NOW)).toThrow(/release 3, which is candidate/);
    const admits = edited(L0, (f) => f.releases[2].admitted_pcr0s.unshift(pcr(1)));
    expect(() => renderRow(admits, row({ 1: null }), ACCOUNT, NOW)).toThrow(/admitted_pcr0s may only name/);
  });
  test('refuses a release the list lacks, a patched list that is not valid, and one over the size limit', () => {
    expect(() => renderRow(L0, row({ 9: { status: 'removed' } }), ACCOUNT, NOW)).toThrow(/release 9, which is not in the list/);
    const host = edited(L0, (f) => (f.releases[1].host = { tag: 'release/staging/2', source_commit: 'c'.repeat(40), measurements_sha256: '1'.repeat(64), host_files_sha256: '2'.repeat(64), nitro_cli_version: '1.5.0', base_ami: 'ami-0123456789abcdef0', ami_revision: 0, min_instances: 0, max_instances: 1 }));
    expect(() => renderRow(host, row({ 2: { status: 'removed', ends_at: '2027-03-01T00:00:00Z' }, 3: PATCH[3] }), ACCOUNT, NOW)).toThrow(/removed release has no release stack/);
    const many = { ...base(), releases: Array.from({ length: 95 }, (_, i) => entry(i + 1, i < 94 ? 'deprecated' : 'active', { pcr0: String(i + 1).padStart(96, 'a') })) };
    expect(() => renderRow(many as any, row({}), ACCOUNT, NOW)).toThrow(/over 49152/);
    expect(RECORD_LIMITS).toEqual({ manifest: 49152, tlog: 16384 });
  });
});

describe('the record over the list\'s history', () => {
  test('a cutover passes at every step', () => {
    for (let n = 1; n <= 4; n++) expect(problems(cutover().slice(0, n))).toEqual([]);
    expect(cutoverSerial(versions(cutover()), 'staging')).toBe(4);
    expect(cutoverSerial(versions(cutover().slice(0, 1)), 'staging')).toBeNull();
  });

  test('a completion in the publication itself, and the next release, pass', () => {
    const next = edited(L3, (f) => f.releases.push(entry(4, 'candidate', { admitted_pcr0s: [pcr(2), pcr(3)] })));
    const p5 = intent(next, { 1: null, 4: { status: 'active', published_at: '2027-03-05T00:00:00Z' }, 3: { status: 'deprecated' } }, '2027-03-05T00:00:00Z');
    const d5 = complete(p5);
    expect(problems([...cutover().slice(0, 2), cutover()[3], { list: next, served: DONE.served }, { list: p5, served: DONE.served }, { list: published(d5.list, d5.sig), served: d5.served }])).toEqual([]);
  });

  test('a failed canary: unserved, its entry deleted and recorded; then the fix as a higher release', () => {
    const failed = fail(L2, 3, 4);
    const fix = edited(failed, (f) => f.releases.push(entry(4, 'candidate', { admitted_pcr0s: [pcr(2)] })));
    const next = intent(fix, { 4: PATCH[3], 2: PATCH[2] });
    expect(next.signed.map((r: any) => r.serial)).toEqual([4, 5]);
    expect(problems([...after(3, failed), { list: fix, served: S3 }, { list: next, served: S3 }])).toEqual([]);
  });

  test('the replacement candidate may come in the commit that deletes the failed one; its intent may not', () => {
    const fix = edited(fail(L2, 3, 4), (f) => f.releases.push(entry(4, 'candidate', { admitted_pcr0s: [pcr(2)] })));
    const next = intent(fix, { 4: PATCH[3], 2: PATCH[2] });
    expect(problems([...after(3, fix), { list: next, served: S3 }])).toEqual([]);
    expect(problems(after(3, next)).join('\n')).toMatch(/a row is spent in a commit of its own/);
  });

  test('members that are not rendered may change while a row is unpublished', () => {
    expect(problems(after(3, edited(L2, (f) => (f.releases[1].log.summary = 'Better words.'))))).toEqual([]);
  });

  test.each<[string, V[], RegExp]>([
    // Rows only added or moved forward.
    ['a row removed', after(3, edited(L2, (f) => (f.signed = []))), /serial 4: its row was removed/],
    ['the record removed', after(2, { ...base(), signed_serial: 4 }), /serial 4: its row was removed/],
    ['a filled member changed', after(3, edited(L2, (f) => (lastRow(f).log_index = 78))), /its log_index changed/],
    ['logged back to pending', after(3, L1), /goes from logged to pending/],
    ['abandoned to logged', [...after(2, edited(L1, (f) => (lastRow(f).state = 'abandoned'))), { list: L2, served: S3 }], /goes from abandoned to logged/],
    ['unserved taken back', [...after(3, edited(L2, (f) => (lastRow(f).unserved = true))), { list: L2, served: S3 }], /its unserved changed/],
    ['a row added as logged', [cutover()[0], cutover()[2]], /added as logged/],
    ['signed_serial lowered', [cutover()[0], { list: { ...base(), signed_serial: 2 }, served: S3 }], /signed_serial goes back from 3 to 2/],
    ['a serial signed before, reused', [{ list: { ...base(), signed_serial: 4 }, served: S3 }, { list: L1, served: S3 }], /not above the signed_serial 4/],
    // The render at the commit that adds the row, and at every commit after.
    ['a hash that is not the render\'s', [cutover()[0], { list: edited(L1, (f) => (lastRow(f).manifest_sha256 = '0'.repeat(64))), served: S3 }], /renders to [0-9a-f]{64}, not to its manifest_sha256/],
    ['another issued_at than the render\'s', [cutover()[0], { list: edited(L1, (f) => (lastRow(f).issued_at = '2027-03-01T00:00:01Z')), served: S3 }], /not to its manifest_sha256/],
    ['the candidate\'s PCR1 edited under a row', after(2, edited(L1, (f) => (f.releases[2].pcr1 = 'd'.repeat(96)))), /not to its manifest_sha256/],
    ['the patched candidate deleted under a row', after(2, { ...fail(L1, 3), failed_releases: undefined }), /serial 4: with its release_patch applied: release_patch names release 3/],
    // The freeze.
    ['the intent changing releases', [cutover()[0], { list: edited(intent(edited(L0, (f) => (f.releases[0].ends_at = '2027-01-11T00:00:00Z'))), () => {}), served: S3 }], /changed outside a publication/],
    ['a rendered change once nothing is unpublished', after(4, edited(L3, (f) => (f.releases[0].ends_at = '2027-01-11T00:00:00Z'))), /changed outside a publication:/],
    ['a rendered change in the commit that spends the row', after(3, edited(L2, (f) => { lastRow(f).unserved = true; f.releases[0].ends_at = '2027-01-11T00:00:00Z'; })), /changed outside a publication while serial 4 is unpublished/],
    ['a publication that changes more than its patch', after(3, edited(L3, (f) => (f.releases[0].ends_at = '2027-01-11T00:00:00Z')), DONE.served), /by exactly its release_patch/],
    ['a publication that does not apply its patch', after(3, edited(L2, (f) => (lastRow(f).sig = DONE.sig)), DONE.served), /by exactly its release_patch/],
    ['a publication whose patch no longer applies to its parent', [...after(3, { ...fail(L2, 3), failed_releases: undefined }), { list: L3, served: DONE.served }], /the publication of serial 4: release_patch names release 3/],
    ['a new row in the commit that spends one', after(3, intent(edited(L2, (f) => (lastRow(f).unserved = true)))), /spends serial 4: a row is spent in a commit of its own/],
    // sig and the served file.
    ['sig without its served file', after(3, L3, S3), /serial 4: its sig is added without its served file/],
    ['a served file added after its row\'s sig', [...after(3, L3, S3), { list: L3, served: DONE.served }], /at v4: served serial 4: its row had its sig before the served file/],
    ['a served file while its row has no sig', after(3, L2, DONE.served), /served serial 4: its row is logged without its sig, not published/],
    ['a served file for an unserved row', after(3, edited(L2, (f) => (lastRow(f).unserved = true)), DONE.served), /its row is unserved/],
    ['a served file for a pending row', after(2, L1, DONE.served), /its row is pending/],
    ['a served file without a row', after(2, L1, unlogged(base(), 9)), /served serial 9: no row in signed/],
    ['a tlog before the cutover', [cutover()[0], { list: { ...base(), signed_serial: 4 }, served: DONE.served }], /has a tlog, but signed has no row/],
    // Failed releases.
    ['a record removed', [...after(3, fail(L2, 3, 4)), { list: edited(fail(L2, 3, 4), (f) => (f.failed_releases = [])), served: S3 }], /failed release 3: its record was removed or changed/],
    ['a record changed', [...after(1, fail(base(), 3)), { list: edited(fail(base(), 3), (f) => (f.failed_releases[0].pcr0 = pcr(7))), served: S3 }], /its record was removed or changed/],
    ['a record of an entry that was not there', after(1, { ...base(), failed_releases: [{ release: 5, pcr0: pcr(5) }] }), /does not delete an entry with its number and PCR0/],
    ['a record with another PCR0 than the entry\'s', after(1, edited(fail(base(), 3), (f) => (f.failed_releases[0].pcr0 = pcr(7)))), /does not delete an entry with its number and PCR0/],
    ['a record made after its entry was deleted', [cutover()[0], { list: { ...fail(base(), 3), failed_releases: [] }, served: S3 }, { list: fail(base(), 3), served: S3 }], /does not delete an entry/],
    ['a candidate deleted without a record', after(4, edited(L3, (f) => f.releases.push(entry(4, 'candidate')))).concat({ list: L3, served: DONE.served }), /candidate 4 was deleted without a record/],
    ['an entry renumbered', after(1, edited(base(), (f) => (f.releases[2].release = 4))), /release 3 became release 4/],
    ['a lower number added after a record', [
      { list: edited(base(), (f) => (f.releases[2] = entry(5, 'candidate'))), served: S3 },
      { list: fail(edited(base(), (f) => (f.releases[2] = entry(5, 'candidate'))), 5), served: S3 },
      { list: edited(fail(edited(base(), (f) => (f.releases[2] = entry(5, 'candidate'))), 5), (f) => f.releases.push(entry(4, 'candidate'))), served: S3 }], /release 4 was added after the record of failed release 5/],
    ['a lower number added in the record\'s commit', [
      { list: edited(base(), (f) => (f.releases[2] = entry(5, 'candidate'))), served: S3 },
      { list: edited(fail(edited(base(), (f) => (f.releases[2] = entry(5, 'candidate'))), 5), (f) => f.releases.push(entry(4, 'candidate'))), served: S3 }], /release 4 was added after the record of failed release 5/],
    // The file itself.
    ['the list deleted', after(3, null), /serial 4: its row was removed/],
    ['a version that is not JSON', [...after(1, '{'), cutover()[1]], /JSON/],
    ['a version without entries', [{ list: { channel: 'staging', signed_serial: 0 }, served: null }], /releases must be an array of entries/],
    ['a version with a malformed row', after(2, edited(L1, (f) => (lastRow(f).note = 1))), /has no member "note"/],
  ])('refuses %s', (_n, vs, re) => {
    expect(problems(vs).join('\n')).toMatch(re);
  });

  test('a failed release that was not a candidate', () => {
    expect(problems(after(1, edited(fail(base(), 2), (f) => (f.releases[1].admitted_pcr0s = [])))).join()).toMatch(/its entry was active, not a candidate/);
  });

  test('an entry already listed when the record is added may have a lower number', () => {
    const l = edited(base(), (f) => f.releases.push(entry(5, 'candidate')));
    expect(problems([{ list: l, served: S3 }, { list: fail(l, 5), served: S3 }])).toEqual([]);
  });

  test('a merge may not lose what its other parent recorded, and may move it forward', () => {
    const merge = (list: any, other: any): V[] => [cutover()[0], { list, served: S3, otherParents: [{ commit: 'other', list: other }] }];
    expect(problems(merge(L1, L1))).toEqual([]);
    expect(problems([...cutover().slice(0, 2), { list: L2, served: S3, otherParents: [{ commit: 'other', list: L1 }] }])).toEqual([]);
    expect(problems(merge(base(), L1))).toEqual([
      expect.stringMatching(/against its merged parent other: signed_serial goes back from 4 to 3/),
      expect.stringMatching(/against its merged parent other: signed serial 4: its row was removed/)]);
    // Before the cutover too.
    expectOnly(problems(merge(base(), { ...base(), signed_serial: 6 })), /merged parent other: signed_serial goes back from 6 to 3/);
    expectOnly(problems(merge(base(), { ...fail(base(), 3) })), /merged parent other: failed release 3/);
    expect(problems(merge(L1, '{')).join()).toMatch(/its merged parent other/);
  });

  test('rowMoveProblem: abandoned is final too', () => {
    const p = lastRow(L1);
    expect(rowMoveProblem(p, { ...p, state: 'abandoned' })).toBeNull();
    expect(rowMoveProblem({ ...p, state: 'abandoned' }, p)).toMatch(/abandoned is final/);
    expect(rowMoveProblem(lastRow(L2), { ...lastRow(L2), state: 'abandoned' })).toMatch(/logged is final/);
  });
});

/** An intent whose patch no validation has seen. */
const rawIntent = (list: any, patch: any, issued_at?: string, spki?: string) => intent(list, patch, issued_at, spki, renderPatched);

describe('erratum 0.1.44: what is judged for ever, and what now', () => {
  test('the full validation of the patched list is for the last version only', () => {
    // An unrendered member that a stricter validation refuses: `log` without its summary.
    const loose = edited(L1, (f) => (f.releases[2].log.summary = ''));
    expect(problems(after(2, loose)).join()).toMatch(/now: signed serial 4: with its release_patch applied: .*summary/);
    expect(problems([...after(2, loose), { list: L1, served: S3 }])).toEqual([]);
  });

  test.each<[string, any, RegExp]>([
    ['two active', rawIntent(L0, { 3: PATCH[3] }), /active/],
    ['none active', rawIntent(L0, { 2: PATCH[2] }), /active/],
    ['a removed release back', rawIntent(L0, { ...PATCH, 1: { status: 'deprecated' } }), /release 1/],
    ['a published published_at changed', rawIntent(L0, { ...PATCH, 2: { status: 'deprecated', published_at: '2027-01-02T00:00:00Z' } }), /release 2.*published_at/],
    ['published_at after issued_at', rawIntent(L0, { ...PATCH, 3: { status: 'active', published_at: '2027-03-02T00:00:00Z' } }), /published_at/],
  ])('an intent that could not be signed is refused before it is approved: %s', (_n, list, re) => {
    const got = problems([cutover()[0], { list, served: S3 }]);
    expect(got.join('\n')).toMatch(re);
    for (const g of got) expect(g).toMatch(/^staging, now: signed serial 4: with its release_patch applied: /);
  });

  test('the row names a pinned key; a retired one completes a past row only', () => {
    const other = rawIntent(L0, PATCH, undefined, spkiOf(logKey).toString('base64'));
    expectOnly(problems([cutover()[0], { list: other, served: S3 }]), /now: signed serial 4: its key_id [0-9a-f]{16} is no pinned manifest key/);
    const retired = { manifestKeys: [spkiOf(logKey).toString('base64')], retiredKeys: [SPKI] };
    expect(problems(cutover(), retired)).toEqual([]);
    expectOnly(problems(cutover().slice(0, 3), retired), /now: .* is no pinned manifest key/);
    expectOnly(problems(cutover(), { ...retired, retiredKeys: [] }), /at v2: signed serial 4: its key_id [0-9a-f]{16} is no pinned or retired manifest key/);
  });

  test('the commit that adds a row does not change the candidate it activates', () => {
    const swapped = edited(L0, (f) => (f.releases[2].pcr1 = 'd'.repeat(96)));
    expect(problems([cutover()[0], { list: intent(swapped), served: S3 }]).join('\n')).toMatch(/at v1: signed serial 4: the release list before this commit, .* does not render to its manifest_sha256/);
  });

  test('a completion whose envelope signature is not its key\'s over the manifest', () => {
    for (const [k, msg] of [[manifestKey, 'x'], [logKey, null]] as const) {
      const payload = msg === null ? renderPatched(L1, lastRow(L1)) : Buffer.from(msg);
      const pae = Buffer.concat([Buffer.from(`DSSEv1 ${TYPE.length} ${TYPE} ${payload.length} `), payload]);
      const list = edited(L2, (f) => (lastRow(f).dsse_sig = b64(der(rs(k, pae)))));
      expectOnly(problems(after(2, list)), /at v2: signed serial 4: its dsse_sig is not its key's signature/);
    }
  });

  test('a row is added in a commit that publishes none', () => {
    const list = edited(L3, (f) => {
      f.signed_serial = 5;
      f.signed.push({ ...lastRow(L1), serial: 5, issued_at: '2027-03-02T00:00:00Z', release_patch: { 1: null } });
    });
    lastRow(list).manifest_sha256 = sha(renderPatched(list, lastRow(list))).toString('hex');
    expect(problems(after(3, list, DONE.served)).join('\n')).toMatch(/serial 5: added in the commit that publishes serial 4/);
  });

  test('a row is added in a commit that abandons none', () => {
    const list = intent(edited(L1, (f) => (lastRow(f).state = 'abandoned')));
    expectOnly(problems(after(2, list)), /serial 5: added in the commit that spends serial 4/);
  });

  test('a candidate a row named keeps its image and key, or is deleted with its record', () => {
    const unserved = edited(L2, (f) => (lastRow(f).unserved = true));
    const spent = after(3, unserved);
    for (const [k, v] of [['pcr0', pcr(7)], ['pcr1', 'd'.repeat(96)], ['pcr2', 'e'.repeat(96)], ['seal_key', entry(9, 'candidate').seal_key]] as const) {
      expectOnly(problems([...spent, { list: edited(unserved, (f) => (f.releases[2][k] = v)), served: S3 }]), new RegExp(`candidate 3: its ${k} changed, but serial 4 names it`));
      // Before any row named it, it may.
      expect(problems(after(1, edited(L0, (f) => (f.releases[2][k] = v))))).toEqual([]);
    }
    // Unchanged, the next row may name it again (a lost sig).
    expect(problems([...spent, { list: intent(unserved), served: S3 }])).toEqual([]);
  });

  test('a finished row keeps its release_patch', () => {
    expectOnly(problems(after(4, edited(L3, (f) => (lastRow(f).release_patch[2].status = 'retired')))), /serial 4: its release_patch changed/);
  });

  test('a version that does not parse is compared with the last good one', () => {
    expect(problems([...after(3, '{'), { list: L0, served: S3 }]).join('\n')).toMatch(/at v4: signed serial 4: its row was removed/);
  });

  test('a served file that disappears, before the cutover too; put back as it was, it is no new document', () => {
    expectOnly(problems(after(1, L0, null)), /at v1: the served document was deleted/);
    expectOnly(problems([...after(4, L3, null), { list: L3, served: null }, { list: L3, served: DONE.served }]), /at v4: the served document was deleted/);
  });

  test('a past merge is refused from the cutover on; a merge at HEAD is not', () => {
    const merged = (v: Partial<V>): V[] => [...cutover().slice(0, 2), { ...cutover()[2], merge: true, ...v }, cutover()[3]];
    expect(problems(merged({}))).toEqual([]);
    expect(problems(merged({ pastMerge: true }))).toEqual([expect.stringMatching(/at v2: a merge commit: from the cutover on/), expect.stringMatching(/rebase the branch/)]);
  });
});

describe('production, from its first commit on (cutover serial 1)', () => {
  const p1 = intent(P0, { 1: { status: 'active', published_at: '2027-03-01T00:00:00Z' } });
  const d1 = complete(p1);
  const flow: V[] = [{ list: P0, served: null }, { list: p1, served: null }, { list: d1.list, served: null }, { list: published(d1.list, d1.sig), served: d1.served }];
  const prod = (vs: V[]) => problems(vs, {}, 'prod');

  test('its first manifest passes at every step', () => {
    for (let n = 1; n <= flow.length; n++) expect(prod(flow.slice(0, n))).toEqual([]);
  });

  test.each<[string, V[], RegExp]>([
    ['a first row that is not serial 1', [flow[0], { list: intent({ ...P0, signed_serial: 1 }, lastRow(p1).release_patch), served: null }], /first row is serial 2: production's cutover serial is 1/],
    ['a signed_serial without a row', [{ list: { ...P0, signed_serial: 1 }, served: null }], /signed_serial is 1, but signed has no row/],
    ['a published entry without a row', [flow[0], { list: edited(P0, (f) => (f.releases = [entry(1, 'active', {}, 'prod')])), served: null }], /changed outside a publication/],
    ['a served document without a row', [flow[0], { list: P0, served: d1.served }, flow[0]], /at v1: served serial 1: no row in signed/],
    ['a candidate deleted without a record', [flow[0], { list: { ...P0, releases: [] }, served: null }], /candidate 1 was deleted without a record/],
  ])('refuses %s', (_n, vs, re) => {
    expect(prod(vs).join('\n')).toMatch(re);
  });

  test('on staging a candidate deleted before the first row needs no record', () => {
    expect(problems(after(1, edited(L0, (f) => f.releases.pop())))).toEqual([]);
  });
});

describe('acknowledged commits (erratum 0.1.44)', () => {
  const ended0 = edited(L3, (f) => (f.releases[0].ends_at = '2027-01-11T00:00:00Z'));
  const id = (c: string) => c.repeat(40);
  const ack = (...commits: string[]) => Acknowledged.parse(JSON.stringify(commits.map((commit) => ({ commit, reason: 'an accident' }))), 'staging');
  const judged = (vs: V[], acknowledged: Acknowledged) =>
    recordHistoryProblems('staging', versions(vs).map((v, i) => ({ ...v, commit: id('abcdef'[i]) })), { ...RULES, acknowledged });

  test('silences the problems at its commit, and not the state that follows', () => {
    const spoiled = edited(L2, (f) => (lastRow(f).log_index = 78));
    const vs: V[] = [...after(3, spoiled), { list: { ...base(), signed_serial: 4 }, served: S3 }];
    const a = ack(id('d'));
    const got = judged(vs, a);
    expect(got.join('\n')).toMatch(/at eeeeeeeeeeee: signed serial 4: its row was removed/); // against the version before the acknowledged one
    expect(got.join('\n')).not.toMatch(/dddddddddddd/);
    expect(a.unusedProblems()).toEqual([]);
    expect(judged([...vs.slice(0, 4), cutover()[2]], ack(id('d')))).toEqual([]);
    expect(judged(vs.slice(0, 4), ack(id('d'))).join()).toMatch(/at dddddddddddd: .*log_index changed/); // still what is checked in
  });

  test('never the last version\'s state', () => {
    const bad = rawIntent(L0, { 3: PATCH[3] });
    const lost = edited(bad, (f) => (lastRow(f).manifest_sha256 = '0'.repeat(64)));
    expect(judged([cutover()[0], { list: lost, served: S3 }], ack(id('b'))).join('\n')).toMatch(/not to its manifest_sha256/);
    expect(judged([cutover()[0], { list: '{', served: S3 }], ack(id('b'))).join('\n')).toMatch(/JSON/);
    expect(judged([...cutover(), { list: L3, served: S3 }], ack(id('e'))).join('\n')).toMatch(/now: the served document is serial 3, but the newest published row is serial 4/);
  });

  test('a served document that is not its row\'s stays refused', () => {
    const odd = complete(L1, (b: any) => (b.dsseEnvelope.payload = 'eA=='));
    const vs: V[] = [...cutover().slice(0, 2), { list: odd.list, served: S3 }, { list: published(odd.list, odd.sig), served: odd.served }];
    expect(judged(vs, ack(id('d'))).join('\n')).toMatch(/served serial 4: tlog: the envelope's payload must be left empty/);
  });

  test('after an acknowledged merge the next version loses nothing of either parent, even where neither has it all', () => {
    const v = (list: any, commit: string): ListVersion => ({ commit: id(commit), list: text(list), served: S3 });
    const five = edited(L0, (f) => f.releases.push(entry(5, 'candidate')));
    const mine = fail(five, 5); // this side recorded a failed release, the other one the row
    const judge = (next: any) => recordHistoryProblems('staging', [v(five, 'a'), v(mine, 'b'),
      { ...v(mine, 'c'), merge: true, pastMerge: true, parentHistories: [[v(five, 'a'), v(intent(five), 'd')]] }, v(next, 'e')], { ...RULES, acknowledged: ack(id('c')) }).join('\n');
    expect(judge(mine)).toMatch(/at eeeeeeeeeeee: against a parent of the acknowledged merge before it: signed serial 4: its row was removed/);
    expect(judge(intent(five))).toMatch(/at eeeeeeeeeeee: failed release 5: its record was removed/);
    expect(judge(intent(mine))).toBe('');
  });

  test('a candidate that only the first parent\'s side has is not lost either', () => {
    const v = (list: any, commit: string): ListVersion => ({ commit: id(commit), list: text(list), served: S3 });
    const five = (l: any) => edited(l, (f) => f.releases.push(entry(5, 'candidate')));
    const judge = (next: any) => recordHistoryProblems('staging', [v(L0, 'a'), v(five(L0), 'b'),
      { ...v(L1, 'c'), merge: true, pastMerge: true, parentHistories: [[v(L0, 'a'), v(L1, 'd'), v(L2, 'e')]] }, v(next, 'f')], { ...RULES, acknowledged: ack(id('c')) }).join('\n');
    expect(judge(L2)).toMatch(/against a parent of the acknowledged merge before it: candidate 5 was deleted without a record/);
    expect(judge(five(L2))).toBe('');
  });

  test('a merge that joins two sides is judged against its first parent, and what the other side acknowledged stays held', () => {
    const v = (list: any, commit: string, served = S3): ListVersion => ({ commit: id(commit), list: text(list), served });
    const five = edited(L0, (f) => f.releases.push(entry(5, 'candidate')));
    const signed = complete(intent(five)).list;
    const join = (other: ListVersion[], ...next: any[]) => recordHistoryProblems('staging', [v(five, 'a'), v(intent(five), 'b'), v(signed, 'c'),
      { ...v(signed, 'd'), merge: true, pastMerge: true, parentHistories: [[v(five, 'a'), ...other]] }, ...next.map((n_, i) => v(n_, '789'[i]))],
    { ...RULES, acknowledged: ack(id('d'), id('f')) }).join('\n');
    expect(join([v(fail(five, 5), 'e')], fail(signed, 5))).toBe('');
    // On the other side an acknowledged commit held serial 6.
    const six = { ...v(intent({ ...five, signed_serial: 5 }), 'f'), served: null };
    const spent = edited(signed, (f) => (lastRow(f).unserved = true));
    expect(join([six, v(five, 'e')], signed, spent, intent(spent))).toMatch(/at 9{12}: signed serial 5: an acknowledged commit held serial 6/);
  });

  test('a commit after an acknowledged one that breaks something else, or is a merge, needs its own entry', () => {
    const bad = { list: '{', served: DONE.served };
    expect(judged([...cutover(), bad, { list: ended0, served: DONE.served }, cutover()[3]].slice(1), ack(id('d'))).join('\n')).toMatch(/at e{12}: the rendered members/);
    const got = recordHistoryProblems('staging', [...versions([...cutover(), bad]), { ...versions([bad])[0], commit: id('f'), merge: true, pastMerge: true }, { ...versions([cutover()[3]])[0], commit: id('9') }]
      .map((v, i) => (i === 4 ? { ...v, commit: id('e') } : v)), { ...RULES, acknowledged: ack(id('e')) });
    expect(got.join('\n')).toMatch(/at f{12}: a merge commit/);
  });

  test('what the offline check is given: an acknowledged commit\'s document stands for itself, and the other parents\' are there', () => {
    const vs = versions([...cutover(), cutover()[2], cutover()[3]]).map((v, i) => ({ ...v, commit: id('abcdef'[i]) }));
    const names = (d: ReturnType<typeof loggedDocuments>) => [d.current?.commit[0], d.older.map((x) => x.commit[0])];
    expect(names(loggedDocuments(vs, ack(id('d'))))).toEqual(['f', ['d']]);
    expect(names(loggedDocuments(vs))).toEqual(['d', []]);
    const merged = [vs[0], { ...vs[0], commit: id('9'), merge: true, parentHistories: [vs.slice(0, 4)] }];
    expect(names(loggedDocuments(merged))).toEqual([undefined, ['d']]);
    // The cutover serial is no acknowledged commit's.
    const odd = versions([cutover()[0], { list: intent({ ...L0, signed_serial: 1 }), served: S3 }, ...cutover()]).map((v, i) => ({ ...v, commit: id('abcdef'[i]) }));
    expect(cutoverSerial(odd, 'staging', ack(id('b')))).toBe(4);
  });

  test('an entry for a commit without a problem is a problem', () => {
    const a = ack(id('b'), id('9'));
    expect(judged(cutover(), a)).toEqual([]);
    expect(a.unusedProblems()).toEqual([expect.stringMatching(/b{40} has no problem/), expect.stringMatching(/9{40} has no problem/)]);
  });

  describe('a serial an acknowledged commit held', () => {
    // Accident: the whole of serial 4 in one commit, then taken back.
    const back = (bad: V, ...then: V[]) => judged([cutover()[0], bad, cutover()[0], ...then], ack(id('b')));
    const all = { list: L3, served: DONE.served };
    const other = complete(L1); // another signature over the same manifest

    test('comes back step by step with the same members', () => {
      expect(back(all, ...cutover().slice(1, 3))).toEqual([]);
      expect(judged([cutover()[0], all, ...cutover().slice(1)], ack(id('b')))).toEqual([]);
    });
    test('not with another manifest, signature or fate', () => {
      expect(back(all, { list: intent(L0, PATCH, '2027-03-02T00:00:00Z'), served: S3 }).join('\n')).toMatch(/serial 4: an acknowledged commit held it with another manifest_sha256/);
      expect(back(all, cutover()[1], { list: other.list, served: S3 }).join('\n')).toMatch(/serial 4: an acknowledged commit held it with another sig_sha256/);
      expect(back(all, cutover()[1], { list: edited(L1, (f) => (lastRow(f).state = 'abandoned')), served: S3 }).join('\n')).toMatch(/serial 4: an acknowledged commit held its signature: it is completed, not abandoned/);
      expect(back(all, ...cutover().slice(1, 3), { list: edited(L2, (f) => (lastRow(f).unserved = true)), served: S3 }).join('\n')).toMatch(/held it as published/);
      const unserved = { list: edited(L2, (f) => (lastRow(f).unserved = true)), served: S3 };
      expect(back(unserved, ...cutover().slice(1)).join('\n')).toMatch(/held it as unserved/);
    });
    test('where two held it differently, one of them comes back, and no third', () => {
      const third = complete(L1);
      const two = (list: any) => judged([...cutover().slice(0, 2), { list: edited(L2, (f) => (f.note = 1)), served: S3 }, { list: edited(other.list, (f) => (f.note = 1)), served: S3 }, cutover()[1], { list, served: S3 }], ack(id('c'), id('d')));
      expect(two(L2)).toEqual([]);
      expect(two(other.list)).toEqual([]);
      expect(two(third.list).join('\n')).toMatch(/held it with another sig_sha256/);
    });
    test('its served document alone holds it too', () => {
      const doc = { list: L0, served: DONE.served };
      expect(back(doc, ...cutover().slice(1, 3))).toEqual([]);
      expect(back(doc, cutover()[1], { list: other.list, served: S3 }).join('\n')).toMatch(/held it with another sig_sha256/);
    });
    test('its row alone holds it too, by either of its signatures', () => {
      const abandoned = { list: edited(L1, (f) => (lastRow(f).state = 'abandoned')), served: S3 };
      expect(back({ list: L2, served: S3 }, cutover()[1], abandoned).join('\n')).toMatch(/completed, not abandoned/);
      const half = edited(L3, (f) => (lastRow(f).dsse_sig = b64(der(rs(manifestKey, Buffer.from('x'))))));
      expect(back({ list: half, served: S3 }, cutover()[1], abandoned).join('\n')).toMatch(/completed, not abandoned/);
    });
    test('a document that its key did not sign holds nothing', () => {
      const forged = Buffer.from(JSON.stringify({ ...JSON.parse(DONE.served.toString()), sig: b64(rs(manifestKey, Buffer.from('x'))) }));
      expect(back({ list: L0, served: forged }, ...cutover().slice(1, 3))).toEqual([]);
    });
    test('a completion that also spoiled what the row said is corrected to what was signed', () => {
      const spoiled = edited(L2, (f) => Object.assign(lastRow(f), { issued_at: '2027-03-01T00:00:01Z', manifest_sha256: '0'.repeat(64) }));
      expect(judged([...cutover().slice(0, 2), { list: spoiled, served: S3 }, ...cutover().slice(1)], ack(id('c')))).toEqual([]);
      expect(judged([...cutover().slice(0, 2), { list: spoiled, served: S3 }, cutover()[1], { list: other.list, served: S3 }], ack(id('c'))).join('\n')).toMatch(/held it with another/);
      expect(judged([...cutover().slice(0, 2), { list: spoiled, served: S3 }, cutover()[1], { list: edited(L1, (f) => (lastRow(f).state = 'abandoned')), served: S3 }], ack(id('c'))).join('\n')).toMatch(/completed, not abandoned/);
    });
    test('also in a list that does not hold its form', () => {
      const odd = { list: edited(L3, (f) => (f.note = 1)), served: DONE.served };
      expect(back(odd, cutover()[1], { list: other.list, served: S3 }).join('\n')).toMatch(/held it with another sig_sha256/);
    });
    test('or a later one is used, never a lower one', () => {
      const five = (signed_serial: number) => ({ list: intent({ ...L0, signed_serial }), served: S3 });
      expect(back(all, five(4))).toEqual([]);
      expect(back({ list: edited(five(4).list, (f) => (lastRow(f).state = 'abandoned')), served: S3 }, five(3)).join('\n')).toMatch(/serial 4: an acknowledged commit held serial 5: a new serial is above it/);
    });
    test('what its key never signed may be corrected', () => {
      const wrong = edited(L2, (f) => (lastRow(f).dsse_sig = b64(der(rs(manifestKey, Buffer.from('x'))))));
      const vs = [...cutover().slice(0, 2), { list: wrong, served: S3 }, ...cutover().slice(1)];
      expect(judged(vs, ack(id('c')))).toEqual([]);
    });
    test('before the cutover, its served document says it', () => {
      const four = { ...base(), signed_serial: 4 };
      const vs = (last: Buffer): V[] => [cutover()[0], { list: edited(four, (f) => (f.signed_serial = 2)), served: unlogged(base(), 4) }, cutover()[0], { list: four, served: last }];
      expect(judged(vs(unlogged(base(), 4)), ack(id('b'))).join('\n')).toMatch(/served serial 4: an acknowledged commit held it with another sig/);
      expect(judged(vs(unlogged(base(), 5)), ack(id('b')))).toEqual([]);
    });
  });

  test.each<[string, string, RegExp]>([
    ['no JSON', '[', /not JSON/],
    ['no array', '{}', /must be an array/],
    ['a short commit', JSON.stringify([{ commit: 'abcdef123456', reason: 'x' }]), /full commit ID/],
    ['no reason', JSON.stringify([{ commit: id('a'), reason: ' ' }]), /needs its reason/],
    ['another member', JSON.stringify([{ commit: id('a'), reason: 'x', until: 1 }]), /unknown member "until"/],
    ['a commit twice', JSON.stringify([{ commit: id('a'), reason: 'x' }, { commit: id('a'), reason: 'y' }]), /listed twice/],
    ['a member twice', `[{"commit":"${id('a')}","reason":"x","reason":"y"}]`, /repeated/],
  ])('its form: refuses %s', (_n, t, re) => expect(() => Acknowledged.parse(t, 'staging')).toThrow(re));

  test('read from the folder: absent is empty, a symlink is refused', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-record-ack-'));
    expect(Acknowledged.read(dir, 'staging').unusedProblems()).toEqual([]);
    fs.mkdirSync(path.join(dir, 'vault/releases'), { recursive: true });
    fs.symlinkSync('nowhere', path.join(dir, acknowledgedPath('staging')));
    expect(() => Acknowledged.read(dir, 'staging')).toThrow(/not a regular file/);
  });
});

test('the retired manifest keys: P-256 public keys, none still pinned, and read by check:manifest alone', () => {
  for (const c of CHANNELS) {
    for (const k of RETIRED_MANIFEST_KEYS[c]) {
      expect(createPublicKey({ key: Buffer.from(k, 'base64'), format: 'der', type: 'spki' }).asymmetricKeyDetails?.namedCurve).toBe('prime256v1');
      expect(JSON.stringify(channelVault(c))).not.toContain(k);
    }
  }
  const files = execFileSync('git', ['-C', ROOT, 'grep', '-l', '--untracked', 'RETIRED_MANIFEST_KEYS'], { encoding: 'utf8' }).trim().split('\n');
  expect(files.filter((f) => !f.startsWith('docs/')).sort()).toEqual(['lib/config.ts', 'scripts/vault/check-manifest.ts', 'scripts/vault/release-record.ts', 'test/release-record.test.ts']);
});

describe('the served file against its row', () => {
  const manifest = Buffer.from(JSON.parse(DONE.served.toString()).manifest, 'base64');
  const doc = (f: (d: any) => void) => {
    const d = JSON.parse(DONE.served.toString());
    f(d);
    return Buffer.from(JSON.stringify(d));
  };
  const bundle = (f: (b: any) => void) => doc((d) => {
    const b = JSON.parse(Buffer.from(d.tlog, 'base64').toString());
    f(b);
    d.tlog = b64(JSON.stringify(b));
  });
  const tentry = (b: any) => b.verificationMaterial.tlogEntries[0];
  const body = (f: (x: any) => void) => bundle((b) => {
    const x = JSON.parse(Buffer.from(tentry(b).canonicalizedBody, 'base64').toString());
    f(x);
    tentry(b).canonicalizedBody = b64(JSON.stringify(x));
  });
  const withRow = (f: (r: any) => void) => edited(L3, (l) => f(lastRow(l)));

  test('the published document passes, its envelope payload empty or absent', () => {
    expect(servedRowProblems(DONE.served, L3)).toEqual([]);
    expect(servedRowProblems(bundle((b) => delete b.dsseEnvelope.payload), L3)).toEqual([]);
  });

  test.each<[string, Buffer, any, RegExp]>([
    ['a document over 90,112 bytes', Buffer.concat([DONE.served, Buffer.alloc(MAX_SERVED, 0x20)]), L3, /over 90112/],
    ['another member', doc((d) => (d.note = 1)), L3, /members must be exactly/],
    ['a repeated member', Buffer.from(DONE.served.toString().replace('{"manifest"', '{"tlog":"","manifest"')), L3, /repeats the member "tlog"/],
    ['no tlog', doc((d) => delete d.tlog), L3, /tlog is missing/],
    ['a tlog in loose base64', doc((d) => (d.tlog = `${d.tlog}\n`)), L3, /tlog is missing or not strict base64/],
    ['a tlog over 16,384 bytes', bundle((b) => (tentry(b).inclusionProof.checkpoint.envelope += 'x'.repeat(16384))), L3, /decoded tlog is \d+ bytes, over 16384/],
    ['another manifest hash', DONE.served, withRow((r) => (r.manifest_sha256 = '0'.repeat(64))), /do not hash to the row's/],
    ['another key_id', DONE.served, withRow((r) => (r.key_id = '0'.repeat(16))), /key_id is not the row's/],
    ['another sig', DONE.served, withRow((r) => (r.sig = b64('x'))), /: sig is not the row's/],
    ['a payload that is no string', bundle((b) => (b.dsseEnvelope.payload = 0)), L3, /payload must be left empty/],
    ['a payload in the envelope', bundle((b) => (b.dsseEnvelope.payload = b64(manifest))), L3, /payload must be left empty/],
    ['another payloadType', bundle((b) => (b.dsseEnvelope.payloadType = 'application/json')), L3, /payloadType is not/],
    ['another envelope signature', bundle((b) => (b.dsseEnvelope.signatures[0].sig = b64('x'))), L3, /envelope's one signature is not the row's/],
    ['two envelope signatures', bundle((b) => b.dsseEnvelope.signatures.push(b.dsseEnvelope.signatures[0])), L3, /envelope's one signature/],
    ['two entries', bundle((b) => b.verificationMaterial.tlogEntries.push(tentry(b))), L3, /not exactly one log entry/],
    ['another logIndex', bundle((b) => (tentry(b).logIndex = '78')), L3, /logIndex is not the row's/],
    ['another integratedTime', bundle((b) => (tentry(b).integratedTime = '1')), L3, /integratedTime is not the row's/],
    ['no body', bundle((b) => delete tentry(b).canonicalizedBody), L3, /no canonicalizedBody/],
    ['another entry ID', DONE.served, withRow((r) => (r.entry_id = `${r.entry_id.slice(0, 79)}${r.entry_id.endsWith('0') ? 1 : 0}`)), /is not the row's entry_id/],
    ['another tree', bundle((b) => (tentry(b).inclusionProof.checkpoint.envelope = tentry(b).inclusionProof.checkpoint.envelope.replace(String(TREE), '7'))), L3, /is not the row's entry_id/],
    ['another kind of entry', body((x) => (x.kind = 'hashedrekord')), L3, /not a dsse 0.0.1 entry/],
    ['another apiVersion', body((x) => (x.apiVersion = '0.0.2')), L3, /not a dsse 0.0.1 entry/],
    ['another payloadHash algorithm', body((x) => (x.spec.payloadHash.algorithm = 'sha512')), L3, /payloadHash is not the row's/],
    ['two logged signatures', body((x) => x.spec.signatures.push(x.spec.signatures[0])), L3, /entry's one signature is not the row's/],
    ['another payloadHash', body((x) => (x.spec.payloadHash.value = '0'.repeat(64))), L3, /payloadHash is not the row's/],
    ['another logged signature', body((x) => (x.spec.signatures[0].signature = b64('x'))), L3, /entry's one signature is not the row's/],
    ['a tlog that is not JSON', doc((d) => (d.tlog = b64('x'))), L3, /tlog is not JSON/],
    ['a release that is not listed', DONE.served, edited(L3, (f) => f.releases.pop()), /release 3's PCR0 and sealing key are not in the release list/],
    ['another PCR0 than the list\'s', DONE.served, edited(L3, (f) => (f.releases[2].pcr0 = pcr(9))), /release 3's PCR0 and sealing key/],
    ['another sealing key than the list\'s', DONE.served, edited(L3, (f) => (f.releases[2].seal_key = f.releases[1].seal_key)), /release 3's PCR0 and sealing key/],
  ])('refuses %s', (_n, served, list, re) => {
    expect(servedRowProblems(served, list).join('\n')).toMatch(re);
  });

  test('a manifest over 49,152 bytes', () => {
    const many = { ...base(), releases: Array.from({ length: 95 }, (_, i) => entry(i + 1, 'active', { pcr0: String(i + 1).padStart(96, 'a') })) } as any;
    const big = logged(renderManifest(4, '2027-03-01T00:00:00Z', manifestEntries(many)));
    const row = { ...lastRow(L1), state: 'logged', ...big.row, sig: big.sig };
    expect(servedRowProblems(big.served, { ...many, signed: [row] }).join()).toMatch(/the manifest is \d+ bytes, over 49152/);
  });

  test('every committed document with a tlog is given to the offline check, once', () => {
    const names = (vs: V[]) => {
      const { current, older } = loggedDocuments(versions(vs));
      return [current?.name ?? null, older.map((d) => d.name)];
    };
    expect(names([...cutover(), cutover()[3]])).toEqual(['the served document at v3', []]);
    expect(names([...cutover(), cutover()[0]])).toEqual([null, ['the served document at v3']]);
  });
});

describe('at most one candidate per channel', () => {
  test('check:manifest and sign refuse a second one, with or without the record', () => {
    const f = validateReleaseFile(edited(base(), (l) => l.releases.push(entry(4, 'candidate'))), 'staging', ACCOUNT, NOW);
    expect(checkChannel({ channel: 'staging', file: f, served: S3, pinnedKeys: [SPKI], history: [], now: NOW }).join()).toMatch(/releases 3 and 4 are both candidates/);
    expect(signProblems(f, 5, '2027-03-01T00:00:00Z', null, NOW).join()).toMatch(/both candidates/);
    expect(checkChannel({ channel: 'staging', file: base() as ReleaseFile, served: S3, pinnedKeys: [SPKI], history: [], now: NOW }).join()).not.toMatch(/candidates/);
  });
});

test('vault:manifest sign and publish refuse a list that has a row, until they work through one (W12)', () => {
  expect(recordNotSupported(L0)).toEqual([]);
  expect(recordNotSupported(fail(base(), 3))).toEqual([]);
  expect(recordNotSupported(L1).join()).toMatch(/every staging manifest from serial 4 on/);
  expect(recordNotSupported(P0).join()).toMatch(/every prod manifest from serial 1 on/); // production's cutover serial is 1
});

let n = 0;
class Repo {
  readonly dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-record-'));
  constructor(readonly channel: Channel = 'staging') {
    this.git('init', '-q', '-b', 'master');
  }
  git(...args: string[]): string {
    return execFileSync('git', ['-C', this.dir, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' },
    }).trim();
  }
  write(p: string, b: string | Buffer | null): void {
    const f = path.join(this.dir, p);
    if (b === null) return fs.rmSync(f, { force: true });
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, b);
  }
  put(v: V): this {
    this.write(`vault/releases/${this.channel}.json`, text(v.list));
    this.write(SERVED_PATHS[this.channel], v.served);
    return this;
  }
  commit(v?: V): string {
    if (v) this.put(v);
    this.git('add', '-A');
    this.git('commit', '-q', '--allow-empty', '-m', `c${n++}`);
    return this.git('rev-parse', 'HEAD');
  }
  /** Merges `branch` with a merge commit whose tree is `v`. */
  merge(branch: string, v: V): string {
    this.git('merge', '-q', '--no-ff', '--no-commit', '-s', 'ours', branch);
    return this.commit(v);
  }
  history = () => recordHistoryProblems('staging', listVersions(this.dir, 'staging'), RULES);
}

describe('from git', () => {
  const LIST = 'vault/releases/staging.json';
  const SERVED = SERVED_PATHS.staging;
  const run = (r: Repo, verify?: (q: string) => string, more: Partial<Parameters<typeof checkRecord>[0]> = {}) => checkRecord({ root: r.dir, channel: 'staging', ...RULES, ...more }, verify).problems;

  test('the versions along master, and the working tree when it differs', () => {
    const r = new Repo();
    r.write('README', 'x');
    r.commit();
    const c = cutover().map((v) => r.commit(v));
    r.write('README', 'y');
    r.commit();
    expect(listVersions(r.dir, 'staging').map((v) => v.commit)).toEqual(c);
    expect(r.history()).toEqual([]);
    r.write(LIST, text(edited(L3, (f) => (f.signed = []))));
    expect(listVersions(r.dir, 'staging').map((v) => v.commit)).toEqual([...c, 'working tree']);
    expect(r.history().join()).toMatch(/at working tree: signed serial 4: its row was removed/);
    r.write(LIST, text(L3));
    r.write(SERVED, S3);
    expect(r.history().join()).toMatch(/at working tree: served serial 3: no row/);
  });

  test('a folder in the place of the list is refused', () => {
    const r = new Repo();
    r.write(`${LIST}/x`, 'x');
    r.commit();
    expect(() => listVersions(r.dir, 'staging')).toThrow(/staging.json is not a file/);
  });

  test('a row removed and put back in a later commit is still refused', () => {
    const r = new Repo();
    for (const v of [...cutover().slice(0, 3), cutover()[0], cutover()[2]]) r.commit(v);
    expect(r.history().join()).toMatch(/its row was removed/);
  });

  test('the commit that adds a row is the merge commit: a branch\'s own commits are not judged', () => {
    const r = new Repo();
    r.commit(cutover()[0]);
    r.git('checkout', '-q', '-b', 'pr');
    r.commit({ list: edited(L1, (f) => (lastRow(f).manifest_sha256 = '0'.repeat(64))), served: S3 });
    expect(r.history().join()).toMatch(/not to its manifest_sha256/); // on the branch itself, it is
    r.commit(cutover()[1]);
    r.git('checkout', '-q', 'master');
    r.write('other', 'x');
    r.commit();
    // The branch's first hash is another value of a filled member, but never one on master.
    const m = r.merge('pr', cutover()[1]);
    expect(listVersions(r.dir, 'staging').map((v) => v.commit).at(-1)).toBe(m);
    expect(r.history()).toEqual([]);
  });

  test('added after a record: judged against the first parent of the merge that adds it, not of the branch\'s commit', () => {
    const five = edited(base(), (f) => (f.releases[2] = entry(5, 'candidate')));
    const four = edited(five, (f) => f.releases.splice(2, 0, entry(4, 'candidate')));
    const setUp = () => {
      const r = new Repo();
      r.commit({ list: five, served: S3 });
      r.git('checkout', '-q', '-b', 'pr');
      r.commit({ list: fail(five, 5), served: S3 });
      r.git('checkout', '-q', 'master');
      return r;
    };
    // 4 is on master before the record's merge: fine, though the branch's commit does not have it.
    const before = setUp();
    before.commit({ list: four, served: S3 });
    before.merge('pr', { list: fail(four, 5), served: S3 });
    expect(before.history()).toEqual([]);
    // 4 comes in the merge itself: added in the same commit.
    const inIt = setUp();
    inIt.write('other', 'x');
    inIt.commit();
    inIt.merge('pr', { list: fail(four, 5), served: S3 });
    expect(inIt.history().join()).toMatch(/release 4 was added after the record of failed release 5/);
  });

  test('a merge that takes master as its second parent and drops its row is refused', () => {
    const r = new Repo();
    r.commit(cutover()[0]);
    r.git('branch', 'side');
    r.commit(cutover()[1]);
    r.git('checkout', '-q', 'side');
    r.write('other', 'x');
    r.commit();
    r.merge('master', cutover()[0]); // the list is side's: unchanged against the first parent
    expect(r.history().join()).toMatch(/against its merged parent [0-9a-f]{12}: signed serial 4: its row was removed/);
  });

  describe('a past merge that hides what master held (erratum 0.1.44)', () => {
    const setUp = (first: V, onMaster: V[]) => {
      const r = new Repo();
      r.commit(first);
      r.git('branch', 'side');
      for (const v of onMaster) r.commit(v);
      r.git('checkout', '-q', 'side');
      r.write('other', 'x');
      r.commit();
      r.merge('master', first);
      return r;
    };
    const next = (r: Repo) => {
      r.write('other', 'y');
      r.commit();
      return r.history().join('\n');
    };
    test('a row that master had removed again: neither parent holds it', () => {
      expect(next(setUp(cutover()[0], [cutover()[1], cutover()[0]]))).toMatch(/a merge commit: from the cutover on/);
    });
    test('a served file that master had deleted', () => {
      expect(next(setUp(cutover()[3], [{ list: L3, served: null }]))).toMatch(/a merge commit: from the cutover on/);
    });
    test('a signed_serial that master had raised, before the cutover', () => {
      expect(setUp(cutover()[0], [{ list: { ...base(), signed_serial: 6 }, served: S3 }]).history().join()).toMatch(/signed_serial goes back from 6 to 3/);
    });
    test('before the cutover a merge that hides nothing is fine', () => {
      const r = setUp(cutover()[0], [{ list: base(), served: S3 }]);
      expect(next(r)).toBe('');
    });
  });

  test('a pull request\'s merge commit at HEAD is judged as one step; the branch that merged master in is told what to do', () => {
    const r = new Repo();
    r.commit(cutover()[0]);
    r.git('checkout', '-q', '-b', 'pr');
    r.write('mine', 'x');
    r.commit();
    r.git('checkout', '-q', 'master');
    for (const v of cutover().slice(1, 3)) r.commit(v);
    r.git('checkout', '-q', 'pr');
    r.merge('master', cutover()[2]);
    expect(r.history().join('\n')).toMatch(/added as logged[^]*rebase the branch, or rely on the pull request's CI run/);
    r.git('checkout', '-q', 'master');
    r.merge('pr', cutover()[2]);
    expect(r.history()).toEqual([]);
  });

  test('a commit that changes only the served file is a version', () => {
    const r = new Repo();
    for (const v of [...cutover(), { list: L3, served: S3 }]) r.commit(v);
    expect(listVersions(r.dir, 'staging').map((v) => v.commit).at(-1)).toBe(r.git('rev-parse', 'HEAD'));
    expect(r.history().join()).toMatch(/at [0-9a-f]{12}: served serial 3: no row/);
  });

  test('production refuses a past merge from its list\'s first commit on', () => {
    const r = new Repo('prod');
    const prod = () => recordHistoryProblems('prod', listVersions(r.dir, 'prod'), RULES).join('\n');
    const merge = () => {
      r.git('checkout', '-q', '-B', 'side', 'HEAD~1');
      r.write('other', `${n}`);
      r.commit();
      r.git('checkout', '-q', 'master');
      r.git('merge', '-q', '--no-ff', '-m', 'm', 'side');
      r.write('later', `${n}`);
      r.commit();
    };
    r.write('a', 'x');
    r.commit();
    r.write('a', 'y');
    r.commit();
    merge();
    expect(prod()).toBe('');
    r.commit({ list: { ...P0, releases: [] }, served: null });
    r.commit({ list: P0, served: null });
    expect(prod()).toBe('');
    merge();
    expect(prod()).toMatch(/a merge commit/);
  });

  test('git replace does not change what is judged', () => {
    const r = new Repo();
    const [good, bad] = [r.commit(cutover()[1]), r.commit(cutover()[0])];
    expect(r.history().join()).toMatch(/its row was removed/);
    r.git('replace', bad, r.git('commit-tree', '-p', good, '-m', 'x', `${good}^{tree}`));
    r.git('checkout', '-q', '-f', bad);
    expect(listVersions(r.dir, 'staging')[1].list).toBe(text(cutover()[0].list));
  });

  test('a symlinked list or served file in the working tree is refused', () => {
    for (const p of [LIST, SERVED]) {
      const r = new Repo();
      r.commit(cutover()[0]);
      fs.renameSync(path.join(r.dir, p), path.join(r.dir, 'real'));
      fs.symlinkSync(path.join(r.dir, 'real'), path.join(r.dir, p));
      expect(() => listVersions(r.dir, 'staging')).toThrow(/is not a regular file in the working tree/);
      fs.rmSync(path.join(r.dir, p));
      fs.symlinkSync('nowhere', path.join(r.dir, p));
      expect(() => listVersions(r.dir, 'staging')).toThrow(/is not a regular file in the working tree/);
    }
  });

  test('a symlinked folder on the way to the list is refused', () => {
    const r = new Repo();
    r.commit(cutover()[0]);
    fs.renameSync(path.join(r.dir, 'vault/releases'), path.join(r.dir, 'real'));
    fs.symlinkSync('../real', path.join(r.dir, 'vault/releases'));
    expect(() => listVersions(r.dir, 'staging')).toThrow(/is not a regular file in the working tree/);
  });

  test('a shallow clone fails with a clear message', () => {
    const r = new Repo();
    for (const v of cutover()) r.commit(v);
    const to = fs.mkdtempSync(path.join(os.tmpdir(), 'release-record-shallow-'));
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${r.dir}`, to], { stdio: 'pipe' });
    expect(() => requireFullHistory(to)).toThrow(/needs the full git history .*fetch-depth: 0/);
    expect(() => listVersions(to, 'staging')).toThrow(/needs the full git history/);
    expect(() => requireFullHistory(r.dir)).not.toThrow();
  });

  test('CI checks out the full history, and has Go, before check:manifest', () => {
    const ci = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    const step = (s: string) => ci.indexOf(s);
    expect(ci).toMatch(/uses: actions\/checkout@\S+\n\s+with:\n(\s+#.*\n)*\s+fetch-depth: 0\n/);
    expect(step('actions/setup-go')).toBeGreaterThan(0);
    expect(step('actions/setup-go')).toBeLessThan(step('npm test'));
    expect(step('npm test')).toBeLessThan(step('npm run check:manifest'));
  });

  describe('the offline check of the served tlog', () => {
    const repo = (vs: V[], roots: Record<string, string | Buffer> = { 'trusted_root.json': TRUSTED_ROOT }) => {
      const r = new Repo();
      for (const [name, b] of Object.entries(roots)) r.write(`${RELEASE_ROOT_DIRS.staging}/${name}`, b);
      for (const v of vs) r.commit(v);
      return r;
    };
    const stagingRoot = fs.readFileSync(path.join(ROOT, RELEASE_ROOT_DIRS.staging, 'trusted_root.json'));

    test('a cutover verifies under every root of the channel (scripts/release-log, Go)', () => {
      expect(run(repo(cutover(), { 'trusted_root.json': TRUSTED_ROOT, 'next/trusted_root.json': `${TRUSTED_ROOT}\n` }))).toEqual([]);
    }, 300_000);

    test('one root that would refuse it fails: the real staging root does not list the test log', () => {
      const got = run(repo(cutover(), { 'trusted_root.json': TRUSTED_ROOT, 'real.json': stagingRoot }));
      expectOnly(got, /does not verify under vault\/release-log\/staging\/real.json: log_unknown/);
    }, 300_000);

    test('an entry that agrees with its row in every field but is not in the log fails', () => {
      const forged = complete(L1, (b: any) => {
        const set = b.verificationMaterial.tlogEntries[0].inclusionPromise;
        const raw = Buffer.from(set.signedEntryTimestamp, 'base64');
        raw[raw.length - 1] ^= 1;
        set.signedEntryTimestamp = b64(raw);
      });
      const vs = [...cutover().slice(0, 2), { list: forged.list, served: S3 }, { list: published(forged.list, forged.sig), served: forged.served }];
      expect(problems(vs)).toEqual([]); // the comparison alone does not see it
      expectOnly(run(repo(vs)), /set_invalid/);
    }, 300_000);

    test('nothing with a tlog: the check is not run', () => {
      expect(run(repo(cutover().slice(0, 3)), () => { throw new Error('ran'); })).toEqual([]);
    });

    test('fails closed: no root, no Go, no answer, an answer for other pairs, no cutover serial', () => {
      expectOnly(run(repo(cutover(), {})), /there is no TrustedRoot/);
      const c = { baseUrl: 'https://x', fromSerial: 4, manifestKeys: [SPKI], documents: [{ name: 'd', bytes: DONE.served }], roots: [{ name: 'r', bytes: Buffer.from(TRUSTED_ROOT) }] };
      const answer = (...results: unknown[]) => () => JSON.stringify({ results });
      const ok = { document: 'd', root: 'r', reasons: [] };
      expect(() => verifyTlogs(c, () => { throw new Error('spawn go ENOENT'); })).toThrow(/did not run: spawn go ENOENT/);
      expect(() => verifyTlogs(c, () => '')).toThrow(/did not run/);
      expect(() => verifyTlogs(c, () => '{}')).toThrow(/no single result for d under r/);
      expect(() => verifyTlogs(c, answer({ ...ok, document: 'e' }))).toThrow(/no single result/);
      expect(() => verifyTlogs(c, answer({ document: 'd', root: 'r' }))).toThrow(/no single result/);
      expect(() => verifyTlogs(c, answer(ok, { ...ok, reasons: ['x'] }))).toThrow(/no single result/); // two for one pair
      expect(() => verifyTlogs(c, answer(ok, { ...ok, root: 's' }))).toThrow(/not asked for/);
      expect(() => verifyTlogs({ ...c, roots: [...c.roots, { name: 's', bytes: Buffer.from('') }] }, answer(ok))).toThrow(/no single result for d under s/);
      expect(verifyTlogs(c, answer(ok)).get('d')!.get('r')).toEqual([]);
      expect(run(repo([cutover()[0], { list: { ...base(), signed_serial: 4 }, served: DONE.served }])).join()).toMatch(/no cutover serial/);
    });

    test('a symlink among the roots is refused', () => {
      const r = repo(cutover());
      fs.symlinkSync('trusted_root.json', path.join(r.dir, RELEASE_ROOT_DIRS.staging, 'link.json'));
      const ok = (q: string) => JSON.stringify({ results: JSON.parse(q).documents.map((d: any) => ({ document: d.name, root: JSON.parse(q).roots[0].name, reasons: [] })) });
      expectOnly(run(r, ok), /link.json is a symlink/);
    });

    // Test A, A+B, B: a second release, signed by another key or logged in another log.
    describe('an older document (erratum 0.1.44)', () => {
      const keyB = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
      const SPKI_B = spkiOf(keyB).toString('base64');
      const logB = testKey('other-host-log');
      const second = (signer: typeof manifestKey, log: typeof logKey) => {
        const next = edited(L3, (f) => f.releases.push(entry(4, 'candidate', { admitted_pcr0s: [pcr(2), pcr(3)] })));
        const p = intent(next, { 4: { status: 'active', published_at: '2027-03-05T00:00:00Z' }, 3: { status: 'deprecated' } }, '2027-03-05T00:00:00Z', spkiOf(signer).toString('base64'));
        const d = complete(p, undefined, signer, log);
        return [{ list: next, served: DONE.served }, { list: p, served: DONE.served }, { list: published(d.list, d.sig), served: d.served }];
      };
      const keys = (manifestKeys: string[], retiredKeys: string[] = []) => ({ manifestKeys, retiredKeys });

      test('a key change: pinned A; A and B; B with A retired; B alone fails', () => {
        const r = repo(cutover());
        expect(run(r, undefined, keys([SPKI]))).toEqual([]);
        for (const v of second(keyB, logKey)) r.commit(v);
        expect(run(r, undefined, keys([SPKI, SPKI_B]))).toEqual([]);
        expect(run(r, undefined, keys([SPKI_B], [SPKI]))).toEqual([]);
        const got = run(r, undefined, keys([SPKI_B])).join('\n');
        expect(got).toMatch(/the served document at [0-9a-f]{12}: its tlog does not verify under its commit's .*line1/);
        expect(got).toMatch(/no pinned or retired manifest key/);
        // The document served now needs a pinned key: a retired one does not do.
        expect(run(r, undefined, keys([SPKI], [SPKI_B])).join('\n')).toMatch(/now: the served document at [0-9a-f]{12}: its tlog does not verify .*line1/);
      }, 300_000);

      test('a new root that lacks the old log: refused while the old document is served, fine after', () => {
        const onlyB = trustedRoot('staging', logB);
        const r = repo(cutover(), { 'trusted_root.json': trustedRoot('staging', logKey, logB) });
        r.write(`${RELEASE_ROOT_DIRS.staging}/new.json`, onlyB);
        expectOnly(run(r), /now: the served document .* does not verify under vault\/release-log\/staging\/new.json: log_unknown/);
        r.write(`${RELEASE_ROOT_DIRS.staging}/new.json`, null);
        for (const v of second(manifestKey, logB)) r.commit(v);
        r.write(`${RELEASE_ROOT_DIRS.staging}/new.json`, onlyB);
        r.commit();
        expect(run(r)).toEqual([]);
        r.write(`${RELEASE_ROOT_DIRS.staging}/trusted_root.json`, null); // the old root dropped
        r.commit();
        expect(run(r)).toEqual([]);
      }, 300_000);

      test('it verifies under every root of its own commit, whatever is dropped later', () => {
        const r = repo(cutover().slice(0, 3), { 'trusted_root.json': TRUSTED_ROOT, 'other.json': trustedRoot('staging', logB), 'broken.json': '{' });
        const dir = path.join(r.dir, RELEASE_ROOT_DIRS.staging);
        fs.symlinkSync('trusted_root.json', path.join(dir, 'link.json'));
        r.commit();
        r.commit(cutover()[3]);
        for (const f of ['link.json', 'other.json', 'broken.json']) fs.rmSync(path.join(dir, f));
        r.commit();
        for (const v of second(manifestKey, logKey)) r.commit(v);
        expect(run(r)).toEqual([
          expect.stringMatching(/link.json is not a regular file in its commit/),
          expect.stringMatching(/does not verify under its commit's \S*broken.json: root_unusable/),
          expect.stringMatching(/does not verify under its commit's \S*other.json: log_unknown/)]);
      }, 300_000);

      test('no root file in its commit', () => {
        const r = repo(cutover(), {});
        r.write(`${RELEASE_ROOT_DIRS.staging}/trusted_root.json`, TRUSTED_ROOT);
        r.commit();
        for (const v of second(manifestKey, logKey)) r.commit(v);
        expectOnly(run(r), /its commit has no TrustedRoot/);
      }, 300_000);

      test('a commit that changes the served file leaves the root files alone', () => {
        const r = repo(cutover().slice(0, 3));
        r.write(`${RELEASE_ROOT_DIRS.staging}/more.json`, `${TRUSTED_ROOT}\n`);
        r.commit(cutover()[3]);
        expectOnly(run(r), /it changes the served document and the channel's root files/);
        // In the working tree too; and in commits of their own, both are fine.
        r.git('reset', '-q', '--hard', 'HEAD~1');
        r.write(`${RELEASE_ROOT_DIRS.staging}/more.json`, `${TRUSTED_ROOT}\n`);
        expect(run(r)).toEqual([]);
        r.put(cutover()[3]);
        expectOnly(run(r), /at working tree: it changes the served document and the channel's root files/);
        r.put(cutover()[2]).commit();
        r.commit(cutover()[3]);
        expect(run(r)).toEqual([]);
      }, 300_000);

      test('a publication before its root file: acknowledged, taken back, and made again', () => {
        const r = repo(cutover(), { 'trusted_root.json': trustedRoot('staging', logB) });
        const ack = Acknowledged.parse(JSON.stringify([{ commit: r.git('rev-parse', 'HEAD'), reason: 'a test' }]), 'staging');
        r.write(`${RELEASE_ROOT_DIRS.staging}/trusted_root.json`, trustedRoot('staging', logKey, logB));
        r.commit(cutover()[2]);
        expect(run(r, undefined, { acknowledged: ack })).toEqual([]);
        for (const v of [cutover()[3], ...second(manifestKey, logKey)]) r.commit(v);
        expect(run(r, undefined, { acknowledged: ack })).toEqual([]);
        expect(ack.unusedProblems()).toEqual([]);
        expect(run(r)[0]).toMatch(/does not verify under its commit's .*log_unknown/);
      }, 300_000);

      test('a publication that brought a root file along: acknowledged, and the root file taken out', () => {
        const r = repo(cutover().slice(0, 3));
        r.write(`${RELEASE_ROOT_DIRS.staging}/more.json`, `${TRUSTED_ROOT}\n`);
        const ack = Acknowledged.parse(JSON.stringify([{ commit: r.commit(cutover()[3]), reason: 'a test' }]), 'staging');
        r.write(`${RELEASE_ROOT_DIRS.staging}/more.json`, null);
        r.commit();
        expect(run(r, undefined, { acknowledged: ack })).toEqual([]);
      }, 300_000);

      test('a check that cannot run is reported once, and no acknowledgment silences it', () => {
        const r = repo([...cutover(), ...second(manifestKey, logKey)]);
        const ack = Acknowledged.parse(JSON.stringify([{ commit: r.git('rev-parse', 'HEAD~3'), reason: 'a test' }]), 'staging');
        for (const verify of [() => { throw new Error('ENOENT'); }, () => '{}']) {
          const got = run(r, verify, { acknowledged: ack });
          expect(got.filter((x) => /offline check/.test(x))).toEqual([expect.stringMatching(/^staging: the offline check /)]);
        }
        // Without a result nothing was found at that commit.
        expect(ack.unusedProblems()).toHaveLength(1);
      }, 300_000);
    });
  });
});

/** The real check, run once for each request: the walks below ask the same again and again. */
const answers = new Map<string, string>();
const verifyOnce = (q: string) => {
  if (!answers.has(q)) answers.set(q, runGoVerify(q));
  return answers.get(q)!;
};

/** Everything check:manifest asks of a channel's record and served file in a checkout. */
function channelProblems(c: Parameters<typeof checkRecord>[0]): string[] {
  const acknowledged = Acknowledged.read(c.root, c.channel);
  const record = checkRecord({ ...c, acknowledged }, verifyOnce);
  const read = (p: string) => (fs.existsSync(path.join(c.root, p)) ? fs.readFileSync(path.join(c.root, p)) : null);
  const out = [...record.problems, ...acknowledged.unusedProblems()];
  try {
    const file = validateReleaseFile(JSON.parse(read(`vault/releases/${c.channel}.json`)!.toString()), c.channel, c.account, c.now);
    out.push(...checkChannel({ channel: c.channel, file, served: read(SERVED_PATHS[c.channel]), now: c.now, pinnedKeys: c.manifestKeys, history: record.history }));
  } catch (e) {
    out.push((e as Error).message);
  }
  return out;
}

describe('an acknowledged commit is passed over, on a real repository (erratum 0.1.44)', () => {
  const at = (r: Repo) => channelProblems({ root: r.dir, channel: 'staging', ...RULES });
  const start = (vs: V[]) => {
    const r = new Repo();
    r.write(`${RELEASE_ROOT_DIRS.staging}/trusted_root.json`, TRUSTED_ROOT);
    for (const v of vs) r.commit(v);
    return r;
  };
  const acknowledge = (r: Repo, commits: string[]) => r.write(acknowledgedPath('staging'), JSON.stringify(commits.map((commit) => ({ commit, reason: 'an accident' }))));
  /** The pull request `change`, as its own CI run (GitHub's merge), as the squash on master, and one commit later. */
  const stages = (r: Repo, change: () => void): string[][] => {
    r.git('checkout', '-q', '-b', 'pr');
    change();
    r.commit();
    r.git('checkout', '-q', 'master');
    r.git('merge', '-q', '--no-ff', '-m', 'pr', 'pr');
    const run = at(r);
    r.git('reset', '-q', '--hard', 'HEAD~1');
    r.git('merge', '-q', '--squash', 'pr');
    r.commit();
    const squash = at(r);
    r.write('later', 'x');
    r.commit();
    r.git('branch', '-q', '-D', 'pr');
    return [run, squash, at(r)];
  };
  const GOOD = cutover()[3];
  const ended = edited(L3, (f) => (f.releases[0].ends_at = '2027-01-11T00:00:00Z'));

  test.each<[string, V[], V]>([
    ['the served file deleted', cutover(), { list: L3, served: null }],
    ['the served file garbage', cutover(), { list: L3, served: Buffer.from('{') }],
    ['an older served file', cutover(), { list: L3, served: S3 }],
    ['a rendered member edited', cutover(), { list: ended, served: DONE.served }],
    ['the list and the served file from before the cutover', cutover(), { list: L0, served: S3 }],
    ['a filled member changed', cutover(), { list: edited(L3, (f) => (lastRow(f).log_index = 78)), served: DONE.served }],
    ['a list that does not parse', cutover(), { list: '{', served: DONE.served }],
    ['a pending row dropped', cutover().slice(0, 2), cutover()[0]],
    ['an older served file before the cutover', cutover().slice(0, 1), { list: L0, served: unlogged(base(), 2) }],
    ['the served file deleted before the cutover', cutover().slice(0, 1), { list: L0, served: null }],
  ])('%s: acknowledging alone is refused; with the restoration it passes, now and later', (_n, vs, bad) => {
    const good = vs.at(-1)!;
    for (const unrelated of [false, true]) {
      const alone = start(vs);
      const id = alone.commit(bad);
      expect(at(alone)).not.toEqual([]);
      if (unrelated) {
        // Unrelated commits on top hold the same accident, and need no entry of their own.
        for (const x of ['1', '2']) {
          alone.write('other', x);
          alone.commit();
        }
      }
      for (const got of stages(alone, () => acknowledge(alone, [id]))) expect(got).not.toEqual([]);
      // Also when the restoration only comes after that.
      expect(stages(alone, () => alone.put(good))).toEqual([[], [], []]);
      const both = start(vs);
      const same = both.commit(bad);
      expect(stages(both, () => {
        acknowledge(both, [same]);
        both.put(good);
      })).toEqual([[], [], []]);
    }
  }, 600_000);

  test('two in a row, each with its entry; and the next release after them', () => {
    const r = start(cutover());
    const ids = [{ list: '{', served: DONE.served }, { list: L0, served: null }].map((v) => r.commit(v));
    for (const some of [[ids[0]], [ids[1]]]) {
      const one = start(cutover());
      one.commit({ list: '{', served: DONE.served });
      one.commit({ list: L0, served: null });
      const own = [one.git('rev-parse', 'HEAD~1'), one.git('rev-parse', 'HEAD')].filter((_x, i) => some.includes(ids[i]));
      for (const got of stages(one, () => { acknowledge(one, own); one.put(GOOD); })) expect(got).not.toEqual([]);
    }
    expect(stages(r, () => { acknowledge(r, ids); r.put(GOOD); })).toEqual([[], [], []]);
    const next = edited(L3, (f) => f.releases.push(entry(4, 'candidate', { admitted_pcr0s: [pcr(2), pcr(3)] })));
    const p5 = intent(next, { 4: { status: 'active', published_at: '2027-03-05T00:00:00Z' }, 3: { status: 'deprecated' } }, '2027-03-05T00:00:00Z');
    const d5 = complete(p5);
    for (const v of [{ list: next, served: DONE.served }, { list: p5, served: DONE.served }, { list: published(d5.list, d5.sig), served: d5.served }]) {
      r.commit(v);
      expect(at(r)).toEqual([]);
    }
  }, 600_000);

  test('a pull pushed to master: its other parent\'s history, judged in full, goes on', () => {
    const pulled = (onMaster: V[], result: V) => {
      const r = start(cutover().slice(0, 1));
      r.git('branch', 'side');
      for (const v of onMaster) r.commit(v);
      const old = r.git('rev-parse', 'HEAD');
      r.git('checkout', '-q', 'side');
      r.write('mine', 'x');
      r.commit();
      const id = r.merge('master', result);
      r.git('checkout', '-q', '-B', 'master', 'side');
      return { r, id, old };
    };
    // Three steps at once against its first parent; nothing needs restoring.
    const fine = pulled(cutover().slice(1), GOOD);
    expect(at(fine.r).join('\n')).toMatch(/added as logged/);
    expect(stages(fine.r, () => acknowledge(fine.r, [fine.id]))).toEqual([[], [], []]);
    // It took the old list: what master held must be back.
    const lost = pulled(cutover().slice(1), cutover()[0]);
    for (const got of stages(lost.r, () => acknowledge(lost.r, [lost.id]))) expect(got.join('\n')).toMatch(/signed serial 4: its row was removed/);
    expect(stages(lost.r, () => lost.r.put(GOOD))).toEqual([[], [], []]);
    // What was wrong on that parent stays wrong, until it is acknowledged itself.
    const wrong = pulled([cutover()[1], cutover()[0]], cutover()[0]);
    for (const got of stages(wrong.r, () => acknowledge(wrong.r, [wrong.id]))) expect(got.join('\n')).toMatch(new RegExp(`at ${wrong.old.slice(0, 12)}: signed serial 4: its row was removed`));
    expect(stages(wrong.r, () => { acknowledge(wrong.r, [wrong.id, wrong.old]); wrong.r.put(cutover()[1]); })).toEqual([[], [], []]);
  }, 600_000);

  test('a merged pull request, acknowledged: nothing needs restoring, and the next step follows it', () => {
    const r = start(cutover().slice(0, 1));
    r.git('checkout', '-q', '-b', 'x');
    r.commit(cutover()[1]);
    r.git('checkout', '-q', 'master');
    r.write('other', 'x');
    r.commit();
    const id = r.merge('x', cutover()[1]);
    acknowledge(r, [id]);
    expect(at(r)).toEqual([]); // before the commit too
    r.write(acknowledgedPath('staging'), null);
    expect(stages(r, () => acknowledge(r, [id]))).toEqual([[], [], []]);
    r.commit(cutover()[2]);
    expect(at(r)).toEqual([]);
  }, 600_000);

  test('a pull request cut from the acknowledged commit is not held to its list', () => {
    const r = start(cutover());
    const id = r.commit({ list: '{', served: DONE.served });
    r.git('checkout', '-q', '-b', 'old');
    r.write('feature', 'x');
    r.commit();
    r.git('checkout', '-q', 'master');
    acknowledge(r, [id]);
    r.commit(GOOD);
    r.git('merge', '-q', '--no-ff', '-m', 'old', 'old');
    expect(at(r)).toEqual([]);
  }, 600_000);

  test('the maintainer sees the same before the commit', () => {
    const r = start(cutover());
    acknowledge(r, [r.commit({ list: ended, served: DONE.served })]);
    expect(at(r).join('\n')).toMatch(/at working tree: the rendered members of releases changed/);
    r.put(GOOD);
    expect(at(r)).toEqual([]);
  }, 600_000);
});

describe('the committed lists', () => {
  test.each(CHANNELS.map((c) => [c]))('%s has no problem over its whole history, with the real config', (channel) => {
    const c = recordConfig(channel);
    const acknowledged = Acknowledged.read(ROOT, channel);
    expect(checkRecord({ root: ROOT, ...c, acknowledged }).problems).toEqual([]);
    expect(acknowledged.unusedProblems()).toEqual([]);
  }, 300_000);

  test('the real config has manifest keys', () => {
    for (const c of CHANNELS) {
      expect(recordConfig(c).manifestKeys).toEqual(channelVault(c).vault.manifestKeys);
      expect(recordConfig(c).manifestKeys.length).toBeGreaterThan(0);
    }
  });

  /** Fixed starting data, never the checkout's: the walk must not depend on what is published by then. */
  const START: Record<Channel, V> = {
    prod: { list: { channel: 'prod', signed_serial: 0, releases: [] }, served: null },
    staging: { list: edited(base(), (f) => f.releases.pop()), served: unlogged(edited(base(), (f) => f.releases.pop()), 3) },
  };

  test.each(CHANNELS.map((c) => [c]))('%s: the first publication under the record, and the next one from that checkout, pass with the real config and the test key', (channel) => {
    const config = recordConfig(channel);
    const r = new Repo(channel);
    r.write(`${RELEASE_ROOT_DIRS[channel]}/trusted_root.json`, trustedRoot(channel, logKey));
    let { list, served } = START[channel];
    for (const e of list.releases) e.seal_key = e.seal_key.replace(ACCOUNT, config.account);
    if (served) served = unlogged(list, 3);
    r.commit({ list, served });
    for (const at of ['2027-03-01T00:00:00Z', '2027-03-05T00:00:00Z']) {
      const now = new Date(at);
      const c = { ...config, root: r.dir, now, manifestKeys: [...config.manifestKeys, SPKI] };
      expect(channelProblems(c)).toEqual([]); // the second time, a checkout after a publication
      const active = list.releases.filter((x: any) => x.status === 'active').at(-1);
      const number = Math.max(0, ...list.releases.map((x: any) => x.release)) + 1;
      const candidate = entry(number, 'candidate', { admitted_pcr0s: active ? [...active.admitted_pcr0s, active.pcr0] : [],
        seal_key: `arn:aws:kms:us-east-1:${config.account}:key/${String(number).padStart(8, '0')}-0000-4000-8000-000000000000`, ...(channel === 'prod' && number === 1 ? { ends_after_days: 90 } : {}) }, channel);
      const L = edited(list, (f) => f.releases.push(candidate));
      const patch = { [number]: { status: 'active', published_at: at }, ...(active ? { [active.release]: { status: 'deprecated' } } : {}) };
      const p = intent(L, patch, at, SPKI, (f, x) => renderRow(f, x, config.account, now));
      const d = complete(p);
      const done = { list: published(d.list, d.sig), served: d.served };
      for (const v of [{ list: L, served }, { list: p, served }, { list: d.list, served }, done]) {
        r.commit(v);
        expect(channelProblems(c)).toEqual([]);
      }
      ({ list, served } = done);
      // The real keys did not sign it.
      expect(channelProblems({ ...c, manifestKeys: config.manifestKeys }).join('\n')).toMatch(/its tlog does not verify under .*line1/);
    }
  }, 300_000);
});
