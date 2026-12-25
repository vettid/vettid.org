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
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { LABEL, MAX_SERVED, keyId } from '../lambda/shared/manifest';
import { checkChannel, recordNotSupported, signProblems } from '../lib/vault/manifest-check';
import {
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
  renderRow,
  validateRecord,
  validateReleaseFile,
} from '../lib/vault/release-list';
import { ListVersion, cutoverSerial, loggedDocuments, recordHistoryProblems, rowMoveProblem, servedRowProblems } from '../lib/vault/release-record';
import { checkRecord, listVersions, requireFullHistory, verifyTlogs } from '../scripts/vault/release-record';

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
const HOST = 'rekor.sigstage.dev';
const TREE = 1234567890123456789n;
const INTEGRATED = '2027-03-02T00:00:00Z';

/** A served document with its tlog (one entry, in a tree of one leaf) and the members its row gains. */
function logged(manifest: Buffer, edit: (bundle: any) => void = () => {}, extraNote = '') {
  const sig = rs(manifestKey, Buffer.concat([Buffer.from(LABEL), Buffer.from([0]), manifest]));
  const dsse = b64(der(rs(manifestKey, Buffer.concat([Buffer.from(`DSSEv1 ${TYPE.length} ${TYPE} ${manifest.length} `), manifest]))));
  const pem = createPublicKey(manifestKey).export({ format: 'pem', type: 'spki' }) as string;
  const body = Buffer.from(JSON.stringify({ apiVersion: '0.0.1', kind: 'dsse', spec: {
    envelopeHash: { algorithm: 'sha256', value: '0'.repeat(64) }, payloadHash: { algorithm: 'sha256', value: sha(manifest).toString('hex') },
    signatures: [{ signature: dsse, verifier: b64(pem) }] } }));
  const leaf = sha(Buffer.concat([Buffer.from([0]), body]));
  const logId = sha(spkiOf(logKey));
  const note = `${HOST} - ${TREE}\n1\n${b64(leaf)}\n${extraNote}`;
  const integratedTime = Date.parse(INTEGRATED) / 1000;
  const set = der(rs(logKey, Buffer.from(JSON.stringify({ body: b64(body), integratedTime, logID: logId.toString('hex'), logIndex: 77 }))));
  const bundle = {
    mediaType: 'application/vnd.dev.sigstore.bundle.v0.3+json',
    verificationMaterial: { publicKey: {}, tlogEntries: [{
      logIndex: '77', logId: { keyId: b64(logId) }, kindVersion: { kind: 'dsse', version: '0.0.1' }, integratedTime: String(integratedTime),
      inclusionPromise: { signedEntryTimestamp: b64(set) },
      inclusionProof: { logIndex: '0', rootHash: b64(leaf), treeSize: '1', hashes: [], checkpoint: {
        envelope: `${note}\n\u2014 ${HOST} ${b64(Buffer.concat([logId.subarray(0, 4), der(rs(logKey, Buffer.from(note)))]))}\n` } },
      canonicalizedBody: b64(body) }] },
    dsseEnvelope: { payload: '', payloadType: TYPE, signatures: [{ sig: dsse, keyid: '' }] },
  };
  edit(bundle);
  return {
    served: Buffer.from(JSON.stringify({ manifest: b64(manifest), sig: b64(sig), key_id: keyId(SPKI), tlog: b64(JSON.stringify(bundle)) })),
    sig: b64(sig),
    row: { sig_sha256: sha(sig).toString('hex'), dsse_sig: dsse, log: RELEASE_TLOG_URLS.staging,
      entry_id: TREE.toString(16).padStart(16, '0') + leaf.toString('hex'), log_index: 77, integrated_time: INTEGRATED },
  };
}

const TRUSTED_ROOT = JSON.stringify({
  mediaType: 'application/vnd.dev.sigstore.trustedroot+json;version=0.1',
  tlogs: [{ baseUrl: `https://${HOST}`, hashAlgorithm: 'SHA2_256', logId: { keyId: b64(sha(spkiOf(logKey))) },
    publicKey: { rawBytes: b64(spkiOf(logKey)), keyDetails: 'PKIX_ECDSA_P256_SHA_256', validFor: { start: '2025-01-01T00:00:00Z' } } }],
});

// ---- release lists -----------------------------------------------------------------

const pcr = (n: number) => String(n % 10).repeat(95) + 'a';
const entry = (n: number, status: string, extra: Record<string, unknown> = {}) => ({
  release: n, status, pcr0: pcr(n), pcr1: 'b'.repeat(96), pcr2: 'c'.repeat(96),
  seal_key: `arn:aws:kms:us-east-1:${ACCOUNT}:key/${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`, admitted_pcr0s: [],
  ...(status === 'candidate' ? {} : { published_at: '2027-01-01T00:00:00Z' }),
  notes: releaseLogUrl('staging', n), log: { summary: 'A release.', changes: ['A change.'], security: 'none' }, ...extra,
});

/** Before the cutover: 1 removed, 2 active, 3 a candidate with its key; serial 3 is served. */
const base = (): any => ({
  channel: 'staging', signed_serial: 3,
  releases: [entry(1, 'removed', { ends_at: '2027-01-10T00:00:00Z' }), entry(2, 'active'), entry(3, 'candidate', { admitted_pcr0s: [pcr(2)] })],
});
const PATCH = { 3: { status: 'active', published_at: '2027-03-01T00:00:00Z' }, 2: { status: 'deprecated' } };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** The list with a pending row for its next serial. */
function intent(list: any, patch: any = PATCH, issued_at = '2027-03-01T00:00:00Z'): any {
  const f = clone(list);
  const serial = f.signed_serial + 1;
  const manifest = renderRow(f, { serial, issued_at, release_patch: patch }, ACCOUNT, NOW);
  f.signed_serial = serial;
  f.signed = [...(f.signed ?? []), { serial, state: 'pending', key_id: keyId(SPKI), manifest_sha256: sha(manifest).toString('hex'), issued_at, release_patch: patch }];
  return f;
}
const lastRow = (f: any) => f.signed[f.signed.length - 1];
/** The list with its last row completed, and the served document. */
function complete(list: any, opts: Parameters<typeof logged> extends [any, ...infer R] ? R : never = [] as any) {
  const f = clone(list);
  const l = logged(renderRow(f, lastRow(f), ACCOUNT, NOW), ...opts);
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

type V = { list: any; served: Buffer | null; otherParents?: { commit: string; list: any }[] };
const text = (l: any) => (l === null || typeof l === 'string' ? l : JSON.stringify(l, null, 2));
const versions = (vs: V[]): ListVersion[] => vs.map((v, i) => ({
  commit: `v${i}`, list: text(v.list), served: v.served, otherParents: v.otherParents?.map((o) => ({ commit: o.commit, list: text(o.list) })),
}));
const problems = (vs: V[]) => recordHistoryProblems('staging', ACCOUNT, versions(vs), NOW);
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
    ['a serial above signed_serial', L1, (_r, f) => (f.signed_serial = 3), /above signed_serial/],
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
    expectOnly(problems(merge(base(), L1)), /against its merged parent other: signed serial 4: its row was removed/);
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

  test('the published document passes', () => expect(servedRowProblems(DONE.served, L3)).toEqual([]));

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
    expect(loggedDocuments(versions([...cutover(), cutover()[3]])).map((d) => d.name)).toEqual(['the served document at v3']);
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
  expect(recordNotSupported(L1).join()).toMatch(/cutover serial is 4/);
});

describe('from git', () => {
  const LIST = 'vault/releases/staging.json';
  const SERVED = SERVED_PATHS.staging;
  let n = 0;
  class Repo {
    readonly dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-record-'));
    constructor() {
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
      this.write(LIST, text(v.list));
      this.write(SERVED, v.served);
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
    history = () => recordHistoryProblems('staging', ACCOUNT, listVersions(this.dir, 'staging'), NOW);
  }
  const run = (r: Repo, verify?: (q: string) => string) => checkRecord({ root: r.dir, channel: 'staging', account: ACCOUNT, manifestKeys: [SPKI], now: NOW }, verify);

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
      const forged = complete(L1, [(b: any) => {
        const set = b.verificationMaterial.tlogEntries[0].inclusionPromise;
        const raw = Buffer.from(set.signedEntryTimestamp, 'base64');
        raw[raw.length - 1] ^= 1;
        set.signedEntryTimestamp = b64(raw);
      }]);
      const vs = [...cutover().slice(0, 2), { list: forged.list, served: S3 }, { list: published(forged.list, forged.sig), served: forged.served }];
      expect(problems(vs)).toEqual([]); // the comparison alone does not see it
      expectOnly(run(repo(vs)), /set_invalid/);
    }, 300_000);

    test('nothing with a tlog: the check is not run', () => {
      expect(run(repo(cutover().slice(0, 3)), () => { throw new Error('ran'); })).toEqual([]);
    });

    test('fails closed: no root, no Go, no answer, an answer for another document, no cutover serial', () => {
      expect(run(repo(cutover(), {})).join()).toMatch(/no TrustedRoot/);
      const c = { baseUrl: 'https://x', fromSerial: 4, manifestKeys: [SPKI], documents: [{ name: 'd', bytes: DONE.served }], roots: [{ name: 'r', bytes: Buffer.from(TRUSTED_ROOT) }] };
      expectOnly(verifyTlogs(c, () => { throw new Error('spawn go ENOENT'); }), /did not run: spawn go ENOENT/);
      expectOnly(verifyTlogs(c, () => ''), /did not run/);
      expectOnly(verifyTlogs(c, () => '{}'), /gave no result under r/);
      expectOnly(verifyTlogs(c, () => JSON.stringify({ results: [{ document: 'e', root: 'r', reasons: [] }] })), /gave no result/);
      expectOnly(verifyTlogs(c, () => JSON.stringify({ results: [{ document: 'd', root: 'r' }] })), /gave no result/);
      const one = JSON.stringify({ results: [{ document: 'd', root: 'r', reasons: [] }] });
      expect(verifyTlogs(c, () => one)).toEqual([]);
      expectOnly(verifyTlogs({ ...c, roots: [...c.roots, { name: 's', bytes: Buffer.from('') }] }, () => one), /gave no result under s/);
      expect(run(repo([cutover()[0], { list: { ...base(), signed_serial: 4 }, served: DONE.served }])).join()).toMatch(/no cutover serial/);
    });

    test('a symlink among the roots is refused', () => {
      const r = repo(cutover());
      fs.symlinkSync('trusted_root.json', path.join(r.dir, RELEASE_ROOT_DIRS.staging, 'link.json'));
      const ok = (q: string) => JSON.stringify({ results: JSON.parse(q).documents.map((d: any) => ({ document: d.name, root: JSON.parse(q).roots[0].name, reasons: [] })) });
      expectOnly(run(r, ok), /link.json is a symlink/);
    });
  });
});

describe('the committed lists', () => {
  test.each([['prod', '369484479783'], ['staging', ACCOUNT]] as const)('%s has no problem over its whole history', (channel, account) => {
    expect(checkRecord({ root: ROOT, channel, account, manifestKeys: [] })).toEqual([]);
  });
});
