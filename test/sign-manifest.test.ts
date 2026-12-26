/**
 * The sign step (VAULT-RELEASES §7.1 "Signing"): scripts/vault/sign-manifest.ts
 * on a real repository with an origin, with a stand-in for the public log and
 * its timestamp authority on this machine (release-log-standin.ts), TEST-ONLY
 * keys, and a stand-in for vaultctl. With VAULTCTL_TEST=<binary> the
 * run that has no fault also uses the real vaultctl (vettid-vault).
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { KeyObject, generateKeyPairSync, sign } from 'node:crypto';
import { LABEL, keyId } from '../lambda/shared/manifest';
import { Channel, RELEASE_ROOT_DIRS, RELEASE_TLOG_URLS, ReleaseFile, SERVED_PATHS, SignedRow, manifestEntries, releaseLogUrl, renderManifest, renderPatched, sha256Hex } from '../lib/vault/release-list';
import { rekorEntry, spends, whoseEntry } from '../lib/vault/sign-step';
import { HttpLog, NoAnswer, TSA_URLS, openLog } from '../scripts/vault/public-log';
import { runGo } from '../scripts/vault/release-record';
import { SignContext, SigningKey, abandon, addIntent, checkCanary, publishManifest, signManifest, standing, unserve, vaultctl } from '../scripts/vault/sign-manifest';
import { StandIn, pae, spkiOf, testKey } from './release-log-standin';

jest.setTimeout(120_000);

const ROOT = path.join(__dirname, '..');
const GO_DIR = path.join(ROOT, 'scripts/release-log');
const FAKE = path.join(ROOT, 'test/fixtures/fake-vaultctl.cjs');
/** The same, in this process. The run without a fault and key B's start it as the program it plays. */
const INLINE = 'inline';
const fake = createRequire(__filename)(FAKE) as { run: (args: string[], env: NodeJS.ProcessEnv) => string };
const ACCOUNT = '347272280361';
const LIST = 'vault/releases/staging.json';
const SERVED = SERVED_PATHS.staging;
const NOW = new Date('2027-03-01T10:00:00Z');
const key = testKey('test-manifest');
const SPKI = spkiOf(key).toString('base64');
const KEY_FILE = path.join(ROOT, 'testdata/release-log/synthetic/keys/test-manifest.key.pem');

let dir: string;
let goBin: string;
let tsaBin: string;
/** scripts/release-log, built once; one test runs it as the scripts do. */
const go: typeof runGo = (mode, request) => execFileSync(goBin, [`-${mode}`], { input: request, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 ** 26 });

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sign-manifest-'));
  goBin = path.join(dir, 'release-log');
  tsaBin = path.join(dir, 'standin');
  execFileSync('go', ['build', '-o', goBin, '.'], { cwd: GO_DIR });
  execFileSync('go', ['build', '-o', tsaBin, './standin'], { cwd: GO_DIR });
}, 300_000);

// ---- a repository, its origin, and what is around it ----------------------------------

const pcr = (n: number) => String(n % 10).repeat(95) + 'a';
const entry = (n: number, status: string, extra: Record<string, unknown> = {}) => ({
  release: n, status, pcr0: pcr(n), pcr1: 'b'.repeat(96), pcr2: 'c'.repeat(96),
  seal_key: `arn:aws:kms:us-east-1:${ACCOUNT}:key/${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`, admitted_pcr0s: [],
  ...(status === 'candidate' ? {} : { published_at: '2027-01-01T00:00:00Z' }),
  notes: releaseLogUrl('staging', n), log: { summary: 'A release.', changes: ['A change.'], security: 'none' }, ...extra,
});
const base = (): any => ({ channel: 'staging', signed_serial: 3, releases: [entry(2, 'active'), entry(3, 'candidate', { admitted_pcr0s: [pcr(2)] })] });
const PATCH = { 3: { status: 'active', published_at: '2027-03-01T00:00:00Z' }, 2: { status: 'deprecated' } } as const;
const S = 4;
const text = (l: unknown) => `${JSON.stringify(l, null, 2)}\n`;
const sigOver = (k: KeyObject, message: Buffer) => sign('sha256', message, { key: k, dsaEncoding: 'ieee-p1363' });

class World {
  readonly listPath: string;
  constructor(readonly channel: Channel = 'staging') {
    this.listPath = `vault/releases/${channel}.json`;
  }
  readonly home = fs.mkdtempSync(path.join(dir, 'w-'));
  readonly root = path.join(this.home, 'repo');
  readonly work = path.join(this.home, 'work');
  readonly backup = path.join(this.home, 'backup');
  readonly calls = path.join(this.home, 'calls');
  readonly said: string[] = [];
  now = NOW;
  log!: StandIn;
  c!: SignContext;

  /** Its folder is empty; its log is running. */
  static async empty(channel?: Channel): Promise<World> {
    const w = new World(channel);
    w.log = await StandIn.start(tsaBin, w.channel);
    w.log.now = NOW;
    worlds.push(w);
    return w;
  }
  static async make(o: { roots?: (l: StandIn) => Record<string, string>; list?: any; channel?: Channel } = {}): Promise<World> {
    const w = await World.empty(o.channel);
    for (const d of [w.root, w.work, w.backup]) fs.mkdirSync(d);
    fs.writeFileSync(w.calls, '');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'master', path.join(w.home, 'origin.git')]);
    w.git('init', '-q', '-b', 'master');
    w.git('remote', 'add', 'origin', '../origin.git'); // relative: a world is copied whole
    const list = o.list ?? base();
    w.write(w.listPath, text(list));
    if (w.channel === 'staging') {
      const m = renderManifest(3, '2027-02-01T00:00:00Z', manifestEntries(list));
      w.write(SERVED, JSON.stringify({ manifest: m.toString('base64'), sig: sigOver(key, Buffer.concat([Buffer.from(`${LABEL}\0`), m])).toString('base64'), key_id: keyId(SPKI) }));
    }
    for (const [name, b] of Object.entries(o.roots?.(w.log) ?? { 'trusted_root.json': w.log.trustedRoot() })) w.write(`${RELEASE_ROOT_DIRS[w.channel]}/${name}`, b);
    w.write('tool.ts', 'the check');
    w.merge();
    w.c = w.context();
    return w;
  }
  context(o: Partial<SignContext> = {}, signing: SigningKey = { kind: 'test', file: KEY_FILE }, bin = INLINE): SignContext {
    return {
      root: this.root, channel: this.channel, account: ACCOUNT, manifestKeys: [SPKI], retiredKeys: [], work: this.work,
      signer: vaultctl(bin, signing, this.work, bin === INLINE ? (_, args, env) => fake.run(args, env) : undefined), log: () => new HttpLog(this.log.url, `${this.log.url}/api/v1/timestamp`, 5_000),
      backup: this.backup, tools: ['tool.ts'], now: () => this.now, say: (l) => this.said.push(l), sameDisk: () => false, go, ...o,
    };
  }
  git(...args: string[]): string {
    return execFileSync('git', ['-C', this.root, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' },
    }).trim();
  }
  write(p: string, b: string | Buffer): void {
    fs.mkdirSync(path.dirname(path.join(this.root, p)), { recursive: true });
    fs.writeFileSync(path.join(this.root, p), b);
  }
  /** Commits the working tree, as the owner merges it. */
  merge(): void {
    this.git('add', '-A');
    this.git('commit', '-q', '--allow-empty', '-m', 'a merge');
    this.git('push', '-q', 'origin', 'HEAD:master');
  }
  list = (): any => JSON.parse(fs.readFileSync(path.join(this.root, this.listPath), 'utf8'));
  row = (): any => this.list().signed.at(-1);
  file = (name: string) => path.join(this.work, name);
  has = (name: string) => fs.existsSync(this.file(name));
  made = () => fs.readFileSync(this.calls, 'utf8').split('\n').filter(Boolean);
  /** The intent, merged. */
  async approve(): Promise<this> {
    await addIntent(this.c, { patch: PATCH, issuedAt: '2027-03-01T00:00:00Z' });
    this.merge();
    return this;
  }
  /** The approved bytes. */
  manifest(): Buffer {
    const l = JSON.parse(this.git('show', `origin/master:${LIST}`)) as ReleaseFile;
    return renderPatched(l, l.signed!.at(-1)!);
  }
  sign = (o: Partial<SignContext> = {}, opts = {}) => signManifest({ ...this.c, ...o }, opts);
  copy = (name: string) => path.join(this.backup, `vettid-${this.channel}-${name}`);
  /** What the backup medium holds, by the names used here. */
  copies = () => fs.readdirSync(this.backup).map((f) => f.replace(`vettid-${this.channel}-`, '')).sort();
  /** The backup medium is lost. */
  noCopies(): void {
    for (const f of fs.readdirSync(this.backup)) fs.rmSync(path.join(this.backup, f));
  }
  /** This machine's files are lost. */
  noFiles(): void {
    for (const f of fs.readdirSync(this.work)) fs.rmSync(this.file(f));
  }
  /** Nothing was signed, stamped or uploaded. */
  untouched(): void {
    expect(this.made()).toEqual([]);
    expect([this.log.uploads, this.log.timestamps]).toEqual([0, 0]);
  }
  /** Everything was made exactly once. */
  once(): void {
    expect(this.made()).toEqual(['sign', 'sign-envelope']);
    expect([this.log.uploads, this.log.timestamps]).toEqual([1, 1]);
  }
}
let worlds: World[] = [];
beforeEach(() => delete process.env.FAKE_VAULTCTL_FAULT);
afterEach(async () => {
  await Promise.all(worlds.map((w) => w.log.stop()));
  worlds = [];
});
/** A world whose intent is merged; its vaultctl calls are counted. */
let approvedWorld: string | undefined;
async function ready(o?: Parameters<typeof World.make>[0]): Promise<World> {
  if (!o) {
    // Made once, by the real steps; each test gets a copy.
    if (!approvedWorld) {
      approvedWorld = path.join(dir, 'approved');
      fs.cpSync((await ready({})).home, approvedWorld, { recursive: true });
    }
    const w = await World.empty();
    process.env.FAKE_VAULTCTL_LOG = w.calls;
    fs.cpSync(approvedWorld, w.home, { recursive: true });
    w.c = w.context();
    return w;
  }
  const w = await World.make(o);
  process.env.FAKE_VAULTCTL_LOG = w.calls;
  return w.approve();
}

// ---- the whole way --------------------------------------------------------------------

describe('from the intent to the published proof', () => {
  const whole = (bin: string) => async () => {
    const w = await World.make();
    process.env.FAKE_VAULTCTL_LOG = w.calls;
    w.c = w.context({ go: undefined }, undefined, bin); // Go as the scripts run it
    const row = await addIntent(w.c, { patch: PATCH, issuedAt: '2027-03-01T00:00:00Z' });
    expect(row).toEqual({ serial: S, state: 'pending', key_id: keyId(SPKI), manifest_sha256: sha256Hex(fs.readFileSync(w.file('manifest-4.bin'))), issued_at: '2027-03-01T00:00:00Z', release_patch: PATCH });
    expect(w.list()).toEqual({ ...base(), signed_serial: S, signed: [row] }); // releases as they were
    w.merge();

    expect(await signManifest(w.c)).toEqual({ serial: S, served: true });
    if (bin === FAKE) w.once();
    const doc = fs.readFileSync(w.file('served-4.json'));
    const served = JSON.parse(doc.toString());
    const bundle = JSON.parse(Buffer.from(served.tlog, 'base64').toString());
    expect(Object.keys(served)).toEqual(['manifest', 'sig', 'key_id', 'tlog']);
    expect(bundle.dsseEnvelope.payload).toBe('');
    expect(bundle.verificationMaterial.tlogEntries).toHaveLength(1);
    expect(bundle.verificationMaterial.timestampVerificationData.rfc3161Timestamps).toHaveLength(1);
    const [id, e] = [...w.log.entries][0];
    expect(w.row()).toEqual({ ...row, state: 'logged', sig_sha256: sha256Hex(Buffer.from(served.sig, 'base64')), dsse_sig: bundle.dsseEnvelope.signatures[0].sig,
      log: RELEASE_TLOG_URLS.staging, entry_id: id, log_index: e.logIndex, integrated_time: '2027-03-01T10:00:00Z' });
    expect(fs.readFileSync(path.join(w.backup, 'vettid-staging-served-4.json'))).toEqual(doc);
    expect(fs.statSync(w.file('served-4.json')).mode & 0o077).toBe(0);
    // sig is not public before the publication.
    expect(fs.readFileSync(path.join(w.root, LIST), 'utf8')).not.toContain(served.sig);

    // A canary: only once the completed row is merged.
    expect(() => checkCanary(w.c, doc)).toThrow(/not `logged` on origin\/master/);
    w.merge();
    expect(() => checkCanary(w.c, doc)).not.toThrow();
    await expect(signManifest(w.c)).rejects.toThrow(/serial 4 is recorded as logged on origin\/master: nothing is left to sign/);
    let uploads = 0;
    await publishManifest(w.c, doc, () => uploads++);
    expect(uploads).toBe(1);
    expect(fs.readFileSync(path.join(w.root, SERVED))).toEqual(doc);
    expect(w.row().sig).toBe(served.sig);
    expect(w.list().releases.map((r: any) => r.status)).toEqual(['deprecated', 'active']);
    w.merge();
    await expect(signManifest(w.c)).rejects.toThrow(/has approved nothing to sign/);
  };
  test('with the stand-in vaultctl', whole(FAKE));
  (process.env.VAULTCTL_TEST ? test : test.skip)('with the real vaultctl (VAULTCTL_TEST)', whole(process.env.VAULTCTL_TEST ?? ''));

  test('production\'s first manifest: nothing is served before it, serial 1 is the cutover', async () => {
    const w = await World.make({ channel: 'prod', list: { channel: 'prod', signed_serial: 0, releases: [{ ...entry(1, 'candidate', { ends_after_days: 90 }), notes: releaseLogUrl('prod', 1) }] } });
    process.env.FAKE_VAULTCTL_LOG = w.calls;
    await addIntent(w.c, { patch: { 1: { status: 'active', published_at: '2027-03-01T00:00:00Z' } }, issuedAt: '2027-03-01T00:00:00Z' });
    w.merge();
    expect(await w.sign()).toEqual({ serial: 1, served: true });
    w.once();
    const doc = fs.readFileSync(w.file('served-1.json'));
    await publishManifest(w.c, doc, () => undefined);
    expect(w.row()).toMatchObject({ serial: 1, state: 'logged', log: 'https://rekor.sigstore.dev', sig: expect.any(String) });
    expect(fs.readFileSync(path.join(w.root, SERVED_PATHS.prod))).toEqual(doc);
  });

  test('without a canary, the publication completes the row too', async () => {
    const w = await ready();
    await w.sign();
    await publishManifest(w.c, fs.readFileSync(w.file('served-4.json')), () => undefined);
    expect(w.row()).toMatchObject({ state: 'logged', sig: expect.any(String) });
  });

  test('key B: each digest is signed elsewhere and imported, once', async () => {
    const w = await ready();
    const m = w.manifest();
    const digest = (b: Buffer) => sha256Hex(b);
    const messages = { served: Buffer.concat([Buffer.from(`${LABEL}\0`), m]), envelope: pae(m) };
    const files = { served: path.join(w.home, 'a.sig'), envelope: path.join(w.home, 'b.sig') };
    for (const k of ['served', 'envelope'] as const) fs.writeFileSync(files[k], sigOver(key, messages[k]));
    const run = (k: Omit<SigningKey & { kind: 'offline' }, 'kind'>) => signManifest(w.context({}, { kind: 'offline', ...k }, FAKE));
    await expect(run({})).rejects.toThrow(new RegExp(digest(messages.served)));
    await expect(run({ servedSig: files.envelope })).rejects.toThrow();
    await expect(run({ servedSig: files.served })).rejects.toThrow(new RegExp(digest(messages.envelope)));
    await expect(run({ envelopeSig: files.envelope })).resolves.toEqual({ serial: S, served: true });
  });
});

// ---- the intent -----------------------------------------------------------------------

describe('intent: refused before anyone is asked to approve it', () => {
  const refused = async (w: World, i: Parameters<typeof addIntent>[1], re: RegExp, c = w.c) => {
    const before = fs.readFileSync(path.join(w.root, LIST));
    await expect(addIntent(c, i)).rejects.toThrow(re);
    expect(fs.readFileSync(path.join(w.root, LIST))).toEqual(before);
  };

  test('bytes the served manifest\'s rules refuse', async () => {
    const w = await World.make();
    await refused(w, { patch: { 3: PATCH[3] } }, /exactly one active release/);
    await refused(w, { patch: { ...PATCH, 2: { status: 'deprecated', published_at: '2027-01-02T00:00:00Z' } } }, /published_at changed/);
    await refused(w, { patch: { ...PATCH, 7: { status: 'removed' } } }, /not in the list/);
    await refused(w, { patch: PATCH, issuedAt: '2027-02-01T00:00:00Z' }, /published_at is after the manifest's issued_at/);
    await refused(w, { patch: PATCH, serial: 3 }, /serial 3 is used/);
    await refused(w, { patch: PATCH, keyId: '0123456789abcdef' }, /no pinned manifest key/);
  });

  test('a rule that only issued_at breaks: a removed release that ends after issued_at', async () => {
    const list = base();
    list.releases.unshift(entry(1, 'removed', { ends_at: '2027-02-20T00:00:00Z', removed_at: undefined }));
    const w = await World.make({ list });
    await refused(w, { patch: { ...PATCH, 3: { status: 'active', published_at: '2027-02-05T00:00:00Z' } }, issuedAt: '2027-02-10T00:00:00Z' }, /could not be signed[^]*is after the manifest's issued_at/);
  });

  test('what vaultctl renders otherwise, or would not log', async () => {
    const w = await World.make();
    process.env.FAKE_VAULTCTL_FAULT = 'render:other';
    await refused(w, { patch: PATCH }, /another manifest|different manifest bytes/);
    process.env.FAKE_VAULTCTL_FAULT = 'digest:other';
    await refused(w, { patch: PATCH }, /envelope digest is of another manifest/);
    process.env.FAKE_VAULTCTL_FAULT = 'digest:fail';
    await refused(w, { patch: PATCH }, /Command failed/);
  });

  test('a branch behind origin/master, a second unpublished row, a used serial', async () => {
    const w = await World.make();
    w.git('commit', '-q', '--allow-empty', '-m', 'elsewhere');
    w.git('push', '-q', 'origin', 'HEAD:master');
    w.git('reset', '-q', '--hard', 'HEAD~1');
    await refused(w, { patch: PATCH }, /does not contain origin\/master/);
    const v = await ready();
    await refused(v, { patch: PATCH }, /serial 4 is unpublished/);
  });

  test('an intent that was not merged is made again with other bytes', async () => {
    const w = await World.make();
    const a = await addIntent(w.c, { patch: PATCH, issuedAt: '2027-03-01T00:00:00Z' });
    w.git('checkout', '-q', '--', '.');
    const b = await addIntent(w.c, { patch: PATCH, issuedAt: '2027-03-01T01:00:00Z' });
    expect(b.manifest_sha256).not.toBe(a.manifest_sha256);
    expect(sha256Hex(fs.readFileSync(w.file('manifest-4.bin')))).toBe(b.manifest_sha256);
  });
});

// ---- the approval ---------------------------------------------------------------------

describe('nothing is signed without the approval on origin/master', () => {
  test('no row; a row on the branch only', async () => {
    const w = await World.make();
    process.env.FAKE_VAULTCTL_LOG = w.calls;
    await expect(w.sign()).rejects.toThrow(/no pending row/);
    await addIntent(w.c, { patch: PATCH });
    await expect(w.sign()).rejects.toThrow(/no pending row/);
    w.git('add', '-A');
    w.git('commit', '-q', '-m', 'not merged');
    await expect(w.sign()).rejects.toThrow(/no pending row/);
    w.untouched();
  });

  /** origin/master with the row changed, the branch as well. */
  const changed = async (edit: (l: any) => void) => {
    const w = await ready();
    const l = w.list();
    edit(l);
    w.write(LIST, text(l));
    w.merge();
    return w;
  };
  test.each<[string, (l: any) => void, RegExp]>([
    ['a hash of other bytes', (l) => (l.signed[0].manifest_sha256 = '0'.repeat(64)), /is not that of the bytes origin\/master renders/],
    ['a list that renders to other bytes', (l) => (l.releases[1].pcr1 = 'd'.repeat(96)), /is not that of the bytes origin\/master renders/],
    ['a key that is not pinned', (l) => (l.signed[0].key_id = '0123456789abcdef'), /no pinned manifest key/],
    ['an abandoned row', (l) => (l.signed[0].state = 'abandoned'), /no pending row/],
  ])('%s', async (_n, edit, re) => {
    const w = await changed(edit);
    await expect(w.sign()).rejects.toThrow(re);
    w.untouched();
  });

  test('an approval for other bytes than were rendered here', async () => {
    const w = await ready();
    fs.writeFileSync(w.file('manifest-4.bin'), Buffer.concat([w.manifest(), Buffer.from(' ')]));
    await expect(w.sign()).rejects.toThrow(/other bytes than those approved/);
    w.untouched();
  });

  test('origin cannot be reached; the tools are not master\'s', async () => {
    const w = await ready();
    w.write('tool.ts', 'another check');
    await expect(w.sign()).rejects.toThrow(/not as on origin\/master .*tool.ts/);
    w.git('checkout', '-q', '--', 'tool.ts');
    w.write('tools/extra.go', 'package main');
    await expect(w.sign({ tools: ['tool.ts', 'tools'] })).rejects.toThrow(/not as on origin\/master .*tools\/extra.go/);
    w.git('remote', 'set-url', 'origin', path.join(w.home, 'nowhere'));
    await expect(w.sign()).rejects.toThrow(/could not be fetched/);
    w.untouched();
  });

  /** Runs `then` right after the signer's `cmd`: the approval is taken back in the middle. */
  const during = (w: World, cmd: 'sign' | 'signEnvelope', then: () => void): SignContext => ({
    ...w.c, signer: { ...w.c.signer, [cmd]: (...a: [string, string, string]) => {
      w.c.signer[cmd](...a);
      then();
    } },
  });
  const takenBack = (w: World) => () => {
    const l = w.list();
    l.signed[0].state = 'abandoned';
    w.write(LIST, text(l));
    w.merge();
  };
  test('it is looked at again before the envelope is signed', async () => {
    const w = await ready();
    await expect(signManifest(during(w, 'sign', takenBack(w)))).rejects.toThrow(/no pending row/);
    expect(w.made()).toEqual(['sign']);
  });
  test('and before the upload', async () => {
    const w = await ready();
    await expect(signManifest(during(w, 'signEnvelope', takenBack(w)))).rejects.toThrow(/no pending row/);
    expect(w.log.uploads).toBe(0);
    expect(w.has('submitted-4')).toBe(false);
  });
  test('and before the served signature', async () => {
    const w = await ready();
    const render: SignContext['signer']['render'] = (...a) => {
      w.c.signer.render(...a);
      takenBack(w)();
    };
    await expect(signManifest({ ...w.c, signer: { ...w.c.signer, render } })).rejects.toThrow(/no pending row/);
    w.untouched();
  });
});

describe('nothing is signed when a later step could not pass', () => {
  test('without --log-for-real every check runs, and nothing is signed', async () => {
    const w = await ready();
    await expect(w.sign({ log: null })).rejects.toThrow(/every check before the signing passes. Nothing was signed.*--log-for-real/);
    w.untouched();
  });
  test('the backup folder: none, inside the repository, on the same disk', async () => {
    const w = await ready();
    await expect(w.sign({ backup: undefined })).rejects.toThrow(/no backup folder/);
    await expect(w.sign({ backup: path.join(w.home, 'gone') })).rejects.toThrow(/ENOENT/);
    await expect(w.sign({ backup: path.join(w.root, 'vault') })).rejects.toThrow(/inside this repository/);
    await expect(w.sign({ sameDisk: undefined })).rejects.toThrow(/on the same disk/);
    w.untouched();
  });
  test('roots that lack the log, or whose key has ended', async () => {
    const w = await ready({ roots: (l) => ({ 'a.json': l.trustedRoot(), 'b.json': l.trustedRoot({ end: '2027-01-01T00:00:00Z' }), 'c.json': '{}', 'd.json': '{' }) });
    const e = w.sign();
    await expect(e).rejects.toThrow(/b.json lists no key[^]*c.json lists no key[^]*d.json is not JSON/);
    await expect(e).rejects.not.toThrow(/a.json/);
    w.untouched();
    const v = await ready({ roots: () => ({}) });
    await expect(v.sign()).rejects.toThrow(/holds no TrustedRoot/);
    v.untouched();
  });
  test('the bytes may not be logged', async () => {
    const w = await ready();
    process.env.FAKE_VAULTCTL_FAULT = 'digest:fail';
    await expect(w.sign()).rejects.toThrow(/Command failed/);
    w.untouched();
  });
  test('the log already has our key\'s entry for this manifest, and its envelope is not here', async () => {
    const w = await ready();
    w.log.logUnder(key, w.manifest());
    await expect(w.sign()).rejects.toThrow(/do not sign a second one/);
    w.untouched();
  });
  test('another run is at work; one that died leaves no lock behind', async () => {
    const w = await ready();
    fs.writeFileSync(w.file('sign.lock'), String(process.pid));
    await expect(w.sign()).rejects.toThrow(/another run is at work/);
    w.untouched();
    const dead = execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' }).trim();
    fs.writeFileSync(w.file('sign.lock'), dead);
    await w.sign();
    expect(w.has('sign.lock')).toBe(false);
  });
});

// ---- the signatures and the timestamp -------------------------------------------------

describe('a signature that is not the approved one is not used', () => {
  const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
  test.each([
    ['sign:key', /not pinned/], ['sign:manifest', /other manifest bytes/], ['sign:high', /low s/],
    ['sign-envelope:key', /does not verify under the row's key/], ['sign-envelope:manifest', /envelope of another manifest/],
    ['sign-envelope:high', /strict DER with a low s/], ['sign-envelope:keyid', /keyid is not empty/],
  ])('%s', async (fault, re) => {
    const w = await ready();
    process.env.FAKE_VAULTCTL_OTHER_KEY = path.join(w.home, 'other.pem');
    fs.writeFileSync(process.env.FAKE_VAULTCTL_OTHER_KEY, other.export({ format: 'pem', type: 'pkcs8' }));
    process.env.FAKE_VAULTCTL_FAULT = fault;
    await expect(w.sign()).rejects.toThrow(re);
    expect([w.log.uploads, w.log.timestamps]).toEqual([0, 0]);
    expect(w.has('unlogged-4.json')).toBe(fault.startsWith('sign-envelope'));
    // A bad envelope stays where it is: the next run refuses it too, and signs no second one.
    if (fault.startsWith('sign-envelope')) {
      delete process.env.FAKE_VAULTCTL_FAULT;
      await expect(w.sign()).rejects.toThrow(re);
      expect(w.made()).toEqual(['sign', 'sign-envelope']);
    }
  });

  test('vaultctl is given the row\'s key alone: the other pinned key does not sign', async () => {
    const w = await World.make();
    process.env.FAKE_VAULTCTL_LOG = w.calls;
    const c = { ...w.c, manifestKeys: [SPKI, spkiOf(other).toString('base64')] };
    await addIntent(c, { patch: PATCH, keyId: keyId(c.manifestKeys[1]) });
    w.merge();
    await expect(signManifest(c)).rejects.toThrow(/Command failed/); // the key at hand is the first
    w.untouched();
  });
});

describe('the timestamp', () => {
  test.each<[string, StandIn['faults']['timestamp'], RegExp]>([
    ['over another signature', { query: Buffer.from(JSON.parse(go_query(Buffer.from('other'))).query, 'base64') }, /timestamp_invalid/],
    // A request for a SHA-512 imprint.
    ['whose imprint is not SHA-256', { query: Buffer.concat([Buffer.from('3056020101' + '3051300d060960864801650304020305000440', 'hex'), Buffer.alloc(64, 7)]) }, /timestamp_hash/],
    ['with a certificate in it', { embed: true }, /timestamp_certificates/],
    ['that is none', { body: Buffer.from('no') }, /timestamp_malformed/],
    ['an hour ahead', { shiftMs: 3_600_000 }, /more than 5 minutes from this machine's clock/],
    ['an hour behind', { shiftMs: -3_600_000 }, /more than 5 minutes from this machine's clock/],
    ['before its authority\'s time', { shiftMs: Date.parse('2024-06-01T00:00:00Z') - NOW.getTime() }, /timestamp_invalid/],
  ])('%s: not kept, nothing uploaded, and asked for again', async (_n, fault, re) => {
    const w = await ready();
    w.log.faults.timestamp = fault;
    await expect(w.sign()).rejects.toThrow(re);
    expect(w.has('timestamp-4.tsr')).toBe(false);
    expect(w.log.uploads).toBe(0);
    w.log.faults = {};
    await w.sign();
    expect(w.made()).toEqual(['sign', 'sign-envelope']);
  });

  test('from an authority that one of the roots does not list', async () => {
    const tsa = JSON.parse(execFileSync(tsaBin, { input: '{"op":"init"}', encoding: 'utf8' }));
    const w = await ready({ roots: (l) => ({ 'a.json': l.trustedRoot(), 'b.json': l.trustedRoot({ tsa }) }) });
    await expect(w.sign()).rejects.toThrow(/does not verify under vault\/release-log\/staging\/b.json/);
    expect(w.log.uploads).toBe(0);
  });

  test('one kept earlier is used days later, and checked again', async () => {
    const w = await ready();
    w.log.faults.submit = 'down';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.now = w.log.now = new Date(NOW.getTime() + 3 * 86_400_000);
    w.log.faults = {};
    await w.sign();
    w.once();
    const v = await ready();
    v.log.faults.submit = 'down';
    await expect(v.sign()).rejects.toThrow(NoAnswer);
    for (const f of [v.file('timestamp-4.tsr'), v.copy('timestamp-4.tsr')]) fs.copyFileSync(w.file('timestamp-4.tsr'), f);
    v.log.faults = {};
    await expect(v.sign()).rejects.toThrow(/timestamp_invalid/);
    expect(v.log.uploads).toBe(0);
  });
});
/** Used while the tests are listed, before anything is built. */
function go_query(signature: Buffer): string {
  return runGo('timestamp-query', JSON.stringify({ signature: signature.toString('base64') }));
}

// ---- the log --------------------------------------------------------------------------

describe('the upload', () => {
  test('a lost answer: the next run finds the entry and uploads nothing', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    expect(w.said.at(-1)).toMatch(/upload started$/);
    w.log.faults = {};
    await w.sign();
    w.once();
  });
  test('a lost answer and an index that lags: the same envelope again, which the log has (409)', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    // The Location's host is not followed.
    w.log.faults = { blind: true, location: 'http://127.0.0.1:1' };
    await w.sign();
    expect(w.made()).toEqual(['sign', 'sign-envelope']);
    expect(w.log.entries.size).toBe(1);
  });
  test('an answer that is no entry is looked up', async () => {
    const w = await ready();
    w.log.faults.submit = 'unclear';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = {};
    await w.sign();
    w.once();
  });
  test('refused by the log: not logged, so the serial may still be abandoned; not after an earlier try without an answer', async () => {
    const w = await ready();
    w.log.faults.submit = 'refuse';
    await expect(w.sign()).rejects.toThrow(/HTTP 400/);
    expect(w.has('submitted-4')).toBe(false);
    w.log.faults.submit = 'down';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults.submit = 'refuse';
    await expect(w.sign()).rejects.toThrow(/HTTP 400/);
    expect(w.has('submitted-4')).toBe(true);
    await expect(abandon(w.c, S)).rejects.toThrow(/can no longer be abandoned/);
  });
  test('others\' entries for the same manifest are passed over', async () => {
    const w = await ready();
    w.log.logUnder(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, w.manifest());
    await w.sign();
    w.once();
    expect(w.row().log_index).toBe(1001);
  });
  test('a second signature of our key stops it', async () => {
    const w = await ready();
    w.log.faults.submit = 'down';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = {};
    w.log.logUnder(key, w.manifest());
    await expect(w.sign()).rejects.toThrow(/STOP: .*Only the key can make one/);
    expect(w.log.uploads).toBe(0);
  });
  test('an answer that is the entry of another envelope is not recorded', async () => {
    const w = await ready();
    w.log.faults.answer = () => Object.fromEntries([w.log.logUnder(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, w.manifest())]);
    await expect(w.sign()).rejects.toThrow(/not this envelope's/);
    expect(w.has('entry-4.json')).toBe(false);
    w.log.faults = {};
    await w.sign();
    w.once();
  });
  test('an entry file of another envelope', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const [id, e] = w.log.logUnder(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, w.manifest());
    fs.writeFileSync(w.file('entry-4.json'), JSON.stringify({ [id]: e }));
    await expect(w.sign()).rejects.toThrow(/entry of another envelope/);
  });
});

describe('the offline check', () => {
  const flip = (b: string) => {
    const x = Buffer.from(b, 'base64');
    x[x.length - 1] ^= 1;
    return x.toString('base64');
  };
  test.each<[string, (e: any) => void, RegExp]>([
    ['an inclusion proof that does not verify', (e) => (e.verification.inclusionProof.hashes[0] = '0'.repeat(64)), /inclusion_proof/],
    ['a checkpoint of another root', (e) => (e.verification.inclusionProof.checkpoint = e.verification.inclusionProof.checkpoint.replace(/\n2\n.{4}/, '\n2\nAAAA')), /checkpoint/],
    ['a checkpoint whose signature fails', (e) => (e.verification.inclusionProof.checkpoint = e.verification.inclusionProof.checkpoint.replace(/ (\S+)\n$/, (_: string, s: string) => ` ${flip(s)}\n`)), /checkpoint_no_signature/],
    ['a time that the log did not sign', (e) => (e.integratedTime += 60), /set_invalid/],
    ['an index that the log did not sign', (e) => (e.logIndex += 1), /set_invalid/],
  ])('%s: nothing recorded; the entry is looked up again', async (_n, edit, re) => {
    const w = await ready();
    w.log.faults.entry = edit;
    await expect(w.sign()).rejects.toThrow(re);
    expect(w.row().state).toBe('pending');
    expect([w.has('served-4.json'), w.has('row-4.json'), w.has('refused-entry-4.json')]).toEqual([false, false, true]);
    w.log.faults = {};
    await w.sign();
    w.once();
  });

  test('an entry logged before its timestamp', async () => {
    const w = await ready();
    const c = { ...w.c, signer: { ...w.c.signer, signEnvelope: (...a: [string, string, string]) => w.c.signer.signEnvelope(...a) }, log: () => {
      const l = new HttpLog(w.log.url, `${w.log.url}/api/v1/timestamp`);
      return { timestamp: (q: Buffer) => l.timestamp(q), find: (s: string) => l.find(s), submit: (e: Buffer, k: string) => {
        w.log.now = new Date(NOW.getTime() - 120_000);
        return l.submit(e, k);
      } };
    } };
    await expect(signManifest(c)).rejects.toThrow(/entry_before_timestamp/);
    expect(w.row().state).toBe('pending');
  });

  /** The log's key changed after the roots were pinned: its entry is good, but no pinned root accepts it. */
  const rotated = async () => {
    const w = await ready();
    w.log.logKey = testKey('unpinned-log');
    return w;
  };
  test('a log key that a pinned root lacks: the serial is spent, recorded, and its sig destroyed', async () => {
    const w = await rotated();
    expect(await w.sign()).toEqual({ serial: S, served: false });
    w.once();
    expect(w.row()).toMatchObject({ state: 'logged', unserved: true, entry_id: [...w.log.entries.keys()][0] });
    expect([w.has('served-4.json'), w.has('unlogged-4.json')]).toEqual([false, false]);
    expect(w.copies()).toEqual(PUBLIC.slice(1));
    expect(w.said.join('\n')).toMatch(/destroyed here and in .*unlogged-4.json, vettid-staging-served-4.json/);
    expect(await w.sign()).toEqual({ serial: S, served: false }); // again: nothing new
    w.once();
    w.merge();
    await expect(w.sign()).rejects.toThrow(/no pending row/);
    // The next attempt is the next serial.
    expect((await addIntent(w.c, { patch: PATCH })).serial).toBe(S + 1);
  });
  test('evidence that stays bad is spent only when told to', async () => {
    const w = await ready();
    w.log.faults.entry = (e) => (e.integratedTime += 60);
    await expect(w.sign()).rejects.toThrow(/set_invalid/);
    expect(await w.sign({}, { spend: true })).toEqual({ serial: S, served: false });
    expect(w.row().unserved).toBe(true);
    w.once();
  });
  test('which reasons spend a serial', () => {
    expect(spends(['log_unknown', 'log_key_not_valid', 'root_unusable: x\ny'])).toBe(true);
    expect(spends([])).toBe(false);
    for (const r of ['inclusion_proof', 'checkpoint_no_signature', 'set_invalid', 'entry_before_timestamp: x', 'served serial 4: x']) expect(spends(['log_unknown', r])).toBe(false);
  });
});

// ---- a run after each step ------------------------------------------------------------

describe('a run that stops goes on where it stopped', () => {
  const STEPS = ['unlogged-4.json', 'envelope-4.json', 'timestamp-4.tsr', 'submitted-4', 'entry-4.json', 'served-4.json', 'row-4.json'];

  test.each(STEPS.map((s, i) => [s, i] as const))('after %s', async (_n, i) => {
    const w = await ready();
    await w.sign();
    const doc = fs.readFileSync(w.file('served-4.json'));
    // As if it had been killed right after this step.
    for (const later of STEPS.slice(i + 1)) fs.rmSync(w.file(later));
    w.git('checkout', '-q', '--', LIST);
    w.noCopies(); // what the medium brings back is tested below
    const before = [w.made().length, w.log.uploads, w.log.timestamps];
    if (i < 1) w.log.entries.clear(); // no envelope yet, so nothing was logged
    expect(await w.sign()).toEqual({ serial: S, served: true });
    const more = [w.made().length - before[0], w.log.uploads - before[1], w.log.timestamps - before[2]];
    expect(more).toEqual([i < 1 ? 1 : 0, i < 1 ? 1 : 0, i < 2 ? 1 : 0]);
    if (i >= 2) expect(fs.readFileSync(w.file('served-4.json'))).toEqual(doc);
    expect(w.row().state).toBe('logged');
    if (i < STEPS.length - 1) expect(w.copies()).toEqual(COPIES);
    else expect(w.copies()).toEqual(['served-4.json']); // all the others were made for the upload
  });

  test.each(['manifest-4.bin', 'unlogged-4.json', 'envelope-4.json', 'timestamp-4.tsr', 'submitted-4'])('a missing %s is not made again once a later file exists', async (gone) => {
    const w = await ready();
    await w.sign();
    for (const f of [gone, 'served-4.json', 'row-4.json']) fs.rmSync(w.file(f));
    w.noCopies();
    await expect(w.sign()).rejects.toThrow(new RegExp(`${gone} is missing, but \\S+ exists`));
    w.once();
  });

  test('vaultctl fails or is killed: before it wrote, half way, and right after', async () => {
    const w = await ready();
    w.c = w.context({}, undefined, FAKE);
    for (const [fault, made] of [['sign:fail', 0], ['sign:killed', 1], ['sign:late', 2]] as const) {
      process.env.FAKE_VAULTCTL_FAULT = fault;
      await expect(w.sign()).rejects.toThrow(/Command failed/);
      expect(w.made()).toHaveLength(made);
    }
    // The last one was whole: it is taken, not made again.
    process.env.FAKE_VAULTCTL_FAULT = 'sign-envelope:killed';
    await expect(w.sign()).rejects.toThrow(/Command failed/);
    expect(fs.readdirSync(w.work)).toContain('.envelope-4.json.tmp-123');
    process.env.FAKE_VAULTCTL_FAULT = 'sign-envelope:late';
    await expect(w.sign()).rejects.toThrow(/Command failed/);
    delete process.env.FAKE_VAULTCTL_FAULT;
    await w.sign();
    expect(w.made()).toEqual(['sign', 'sign', 'sign-envelope', 'sign-envelope']);
    expect(fs.readdirSync(w.work).filter((f) => /tmp|part/.test(f))).toEqual([]);
  });

  test('the working tree\'s list is another one: not overwritten', async () => {
    const w = await ready();
    const l = w.list();
    l.releases[0].log.summary = 'Edited.';
    w.write(LIST, text(l));
    await expect(w.sign()).rejects.toThrow(/is not origin\/master's/);
    expect(w.list().releases[0].log.summary).toBe('Edited.');
    w.git('checkout', '-q', '--', LIST);
    await w.sign();
    w.once();
  });

  test('the served document is lost: made again, checked and the same; not when sig is lost too', async () => {
    const w = await ready();
    await w.sign();
    const doc = fs.readFileSync(w.file('served-4.json'));
    fs.rmSync(w.file('served-4.json'));
    await w.sign({ log: null }); // nothing is asked of the log
    expect(fs.readFileSync(w.file('served-4.json'))).toEqual(doc);
    w.once();
    fs.writeFileSync(w.copy('served-4.json'), 'x');
    await expect(w.sign()).rejects.toThrow(/the backup .* is not/);
    w.noCopies();
    for (const f of ['unlogged-4.json', 'served-4.json']) fs.rmSync(w.file(f));
    w.git('checkout', '-q', '--', LIST);
    await expect(w.sign()).rejects.toThrow(/served-4.json is missing, and what it was made from is not here.*Give the backup medium/);
    expect(w.row().state).toBe('logged'); // so that it can be unserved
    w.once();
  });

  test('the served document is lost, and a root pinned since refuses it: not written', async () => {
    const w = await ready();
    await w.sign();
    fs.rmSync(w.file('served-4.json'));
    const before = fs.readFileSync(w.file('row-4.json'));
    w.git('checkout', '-q', '--', LIST);
    w.write(`${RELEASE_ROOT_DIRS.staging}/new.json`, w.log.trustedRoot({ log: testKey('unpinned-log') }));
    w.merge();
    await expect(w.sign()).rejects.toThrow(/its document no longer passes the offline check: .*log_/);
    expect(w.has('served-4.json')).toBe(false);
    expect(fs.readFileSync(w.file('row-4.json'))).toEqual(before);
    w.once();
  });

  test('says where it stands', async () => {
    const w = await ready();
    expect(standing(w.c, S)).toBe('serial 4: rendered');
    expect(standing(w.c, 9)).toBe('serial 9: nothing done here yet');
    await w.sign();
    expect(w.said.at(-1)).toBe('where it stands: serial 4: rendered, served signature made, envelope signed, time stamped, upload started, entry in the log, checked offline, served document written, row completed');
  });
});

// ---- the backup medium ----------------------------------------------------------------

/** What the medium holds once a serial is signed; without what holds sig. */
const COPIES = ['entry-4.json', 'envelope-4.json', 'manifest-4.bin', 'served-4.json', 'submitted-4', 'timestamp-4.tsr', 'unlogged-4.json'];
const PUBLIC = ['entry-4.json', 'envelope-4.json', 'manifest-4.bin', 'submitted-4', 'timestamp-4.tsr'];

describe('the backup medium', () => {
  /** Signed and uploaded; the answer was lost. */
  const uploaded = async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = {};
    return w;
  };

  test('holds the signatures, the timestamp and the marker before the upload', async () => {
    const w = await ready();
    let held: string[] = [];
    const real = w.c.log!;
    const log: SignContext['log'] = (row) => {
      const l = real(row);
      return { timestamp: (q) => l.timestamp(q), find: (h) => l.find(h), submit: (e, k) => {
        held = w.copies();
        for (const f of held) expect(fs.readFileSync(w.copy(f))).toEqual(fs.readFileSync(w.file(f)));
        return l.submit(e, k);
      } };
    };
    await w.sign({ log });
    expect(held).toEqual(['envelope-4.json', 'manifest-4.bin', 'submitted-4', 'timestamp-4.tsr', 'unlogged-4.json']);
    expect(fs.statSync(w.copy('unlogged-4.json')).mode & 0o077).toBe(0);
    expect(w.copies()).toEqual(COPIES);
  });

  /** `then` runs once the envelope is signed: after the medium was first looked at. */
  const spoiled = (w: World, then: () => void) => ({ signer: { ...w.c.signer, signEnvelope: (...a: [string, string, string]) => {
    w.c.signer.signEnvelope(...a);
    then();
  } } });
  test.each(['manifest-4.bin', 'unlogged-4.json', 'envelope-4.json', 'timestamp-4.tsr', 'submitted-4'])('no upload when %s can not be copied, or reads back as something else', async (f) => {
    const w = await ready();
    await expect(w.sign(spoiled(w, () => fs.writeFileSync(w.copy(f), 'x')))).rejects.toThrow(new RegExp(`the backup .*${f} is not`));
    expect(w.log.uploads).toBe(0);
    const v = await ready();
    await expect(v.sign(spoiled(v, () => fs.mkdirSync(`${v.copy(f)}.part`)))).rejects.toThrow(/EISDIR/);
    expect(v.log.uploads).toBe(0);
  });

  test('all of this machine\'s files lost after the upload: brought back, nothing made twice', async () => {
    const w = await uploaded();
    w.noFiles();
    w.now = new Date(NOW.getTime() + 30 * 86_400_000);
    expect(await w.sign()).toEqual({ serial: S, served: true });
    w.once();
    expect(w.said.filter((l) => /brought back/.test(l))).toHaveLength(5);
    expect(w.row().sig_sha256).toBe(sha256Hex(Buffer.from(JSON.parse(fs.readFileSync(w.copy('unlogged-4.json'), 'utf8')).sig, 'base64')));
  });
  test('lost after the whole of it: the same document again', async () => {
    const w = await ready();
    await w.sign();
    const doc = fs.readFileSync(w.file('served-4.json'));
    w.noFiles();
    await w.sign();
    w.once();
    expect(fs.readFileSync(w.file('served-4.json'))).toEqual(doc);
  });

  const others = () => generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
  test.each<[string, (w: World) => Buffer | string, RegExp]>([
    ['manifest-4.bin', () => 'x', /other bytes than those approved/],
    ['unlogged-4.json', (w) => {
      const d = JSON.parse(fs.readFileSync(w.copy('unlogged-4.json'), 'utf8'));
      return JSON.stringify({ ...d, sig: sigOver(others(), Buffer.from('x')).toString('base64') });
    }, /not taken/],
    ['envelope-4.json', (w) => {
      const e = JSON.parse(fs.readFileSync(w.copy('envelope-4.json'), 'utf8'));
      return JSON.stringify({ ...e, payload: Buffer.from('x').toString('base64') });
    }, /envelope of another manifest/],
    ['timestamp-4.tsr', () => 'x', /timestamp_malformed/],
  ])('a copy of %s that is not the approved one is not taken, and nothing is made in its place', async (f, bad, re) => {
    const w = await uploaded();
    fs.writeFileSync(w.copy(f), bad(w));
    w.noFiles();
    const e = w.sign();
    await expect(e).rejects.toThrow(/is missing, and its backup .* is not taken/);
    await expect(e).rejects.toThrow(re);
    expect(w.has(f)).toBe(false);
    w.once();
  });
  test('the entry of another envelope is not taken', async () => {
    const w = await ready();
    await w.sign();
    const [id, e] = w.log.logUnder(others(), w.manifest());
    fs.writeFileSync(w.copy('entry-4.json'), JSON.stringify({ [id]: e }));
    w.noFiles();
    await expect(w.sign()).rejects.toThrow(/not taken: it is the entry of another envelope/);
    expect(w.has('entry-4.json')).toBe(false);
  });
  test('it holds another file than this machine: stop, before anything is signed', async () => {
    const w = await ready();
    fs.writeFileSync(w.copy('manifest-4.bin'), 'x');
    await expect(w.sign()).rejects.toThrow(/find out which was used/);
    w.untouched();
  });

  test('a refused upload takes the marker back there too', async () => {
    const w = await ready();
    w.log.faults.submit = 'refuse';
    await expect(w.sign()).rejects.toThrow(/HTTP 400/);
    expect(w.copies()).toEqual(['envelope-4.json', 'manifest-4.bin', 'timestamp-4.tsr', 'unlogged-4.json']);
    await abandon(w.c, S);
    expect(w.copies()).toEqual(['manifest-4.bin']);
    expect(w.said.join('\n')).toMatch(/destroyed here and in/);
  });
  test('without it, abandon and unserve say what the owner has to destroy', async () => {
    const w = await ready();
    w.log.faults.submit = 'refuse';
    await expect(w.sign()).rejects.toThrow(/HTTP 400/);
    await abandon({ ...w.c, backup: undefined }, S);
    expect(w.said.join('\n')).toMatch(/THE OWNER HAS TO DO THIS.*vettid-staging-unlogged-4.json, vettid-staging-envelope-4.json, vettid-staging-timestamp-4.tsr/);
    const v = await ready();
    await v.sign();
    v.merge();
    await unserve({ ...v.c, backup: undefined }, S);
    expect(v.said.join('\n')).toMatch(/THE OWNER HAS TO DO THIS.*vettid-staging-unlogged-4.json, vettid-staging-served-4.json/);
  });
  test('it knows of an upload that this machine has forgotten: not abandoned', async () => {
    const w = await uploaded();
    w.noFiles();
    await expect(abandon(w.c, S)).rejects.toThrow(/can no longer be abandoned/);
    await expect(abandon({ ...w.c, backup: undefined }, S)).rejects.toThrow(/nothing is known here of serial 4: give the backup medium/);
    await expect(abandon({ ...w.c, backup: path.join(w.home, 'gone') }, S)).rejects.toThrow(/ENOENT/);
    expect(w.row().state).toBe('pending');
  });
});

// ---- publish, unserve, abandon --------------------------------------------------------

describe('publish', () => {
  const signed = async () => {
    const w = await ready();
    await w.sign();
    return { w, doc: fs.readFileSync(w.file('served-4.json')) };
  };
  const refused = async (w: World, doc: Buffer, re: RegExp, upload = () => { throw new Error('uploaded'); }) => {
    const before = [LIST, SERVED].map((p) => fs.readFileSync(path.join(w.root, p)));
    await expect(publishManifest(w.c, doc, upload)).rejects.toThrow(re);
    expect([LIST, SERVED].map((p) => fs.readFileSync(path.join(w.root, p)))).toEqual(before);
  };
  test('an unlogged document, another signature, a broken bundle', async () => {
    const { w, doc } = await signed();
    const edit = (f: (d: any) => void) => {
      const d = JSON.parse(doc.toString());
      f(d);
      return Buffer.from(JSON.stringify(d));
    };
    await refused(w, fs.readFileSync(w.file('unlogged-4.json')), /.+/);
    await refused(w, edit((d) => (d.sig = sigOver(key, Buffer.from('x')).toString('base64'))), /not the one its row records/);
    await refused(w, edit((d) => {
      const b = JSON.parse(Buffer.from(d.tlog, 'base64').toString());
      b.verificationMaterial.tlogEntries[0].inclusionProof.hashes = [Buffer.alloc(32).toString('base64')];
      d.tlog = Buffer.from(JSON.stringify(b)).toString('base64');
    }), /inclusion_proof/);
    await refused(w, edit((d) => {
      const b = JSON.parse(Buffer.from(d.tlog, 'base64').toString());
      b.dsseEnvelope.payload = d.manifest;
      d.tlog = Buffer.from(JSON.stringify(b)).toString('base64');
    }), /payload_not_empty/);
  });
  test('a canary is held to the same checks', async () => {
    const { w, doc } = await signed();
    w.merge();
    const d = JSON.parse(doc.toString());
    const b = JSON.parse(Buffer.from(d.tlog, 'base64').toString());
    b.verificationMaterial.tlogEntries[0].inclusionProof.hashes = [Buffer.alloc(32).toString('base64')];
    expect(() => checkCanary(w.c, Buffer.from(JSON.stringify({ ...d, tlog: Buffer.from(JSON.stringify(b)).toString('base64') })))).toThrow(/inclusion_proof/);
    expect(() => checkCanary(w.c, doc)).not.toThrow();
  });
  test('an upload that fails leaves the tree as it was', async () => {
    const { w, doc } = await signed();
    await refused(w, doc, /no bucket/, () => { throw new Error('no bucket'); });
  });
  test('a serial that is not the unpublished row, one not completed, one unserved', async () => {
    const { w, doc } = await signed();
    await refused(w, fs.readFileSync(path.join(w.root, SERVED)), /serial 3 is not the unpublished row/);
    fs.renameSync(w.file('row-4.json'), w.file('x'));
    await refused(w, doc, /run sign/);
    fs.renameSync(w.file('x'), w.file('row-4.json'));
    w.merge();
    await unserve(w.c, S);
    w.merge();
    await refused(w, doc, /there is none/);
    expect(() => checkCanary(w.c, doc)).toThrow(/not `logged`/);
  });
});

describe('a serial that is spent', () => {
  test('a failed canary: unserved, its release deleted and recorded, the document destroyed', async () => {
    const w = await ready();
    await w.sign();
    await expect(unserve(w.c, S)).rejects.toThrow(/not a logged/); // not on master yet
    w.merge();
    await expect(unserve(w.c, S, 2)).rejects.toThrow(/not a candidate/);
    await unserve(w.c, S, 3);
    expect(w.list()).toMatchObject({ failed_releases: [{ release: 3, pcr0: pcr(3), serial: S }], releases: [{ release: 2 }] });
    expect(w.row()).toMatchObject({ state: 'logged', unserved: true });
    expect(w.row().sig).toBeUndefined();
    expect([w.has('served-4.json'), w.has('unlogged-4.json')]).toEqual([false, false]);
    expect(w.copies()).toEqual(PUBLIC);
    expect(w.said.at(-1)).toMatch(/Remove the canary phone's copy/);
  });
  test('abandoned before the upload: what was signed is destroyed, and never signed here again', async () => {
    const w = await ready();
    w.log.faults.timestamp = { body: Buffer.from('no') };
    await expect(w.sign()).rejects.toThrow(/timestamp_malformed/);
    expect([w.has('unlogged-4.json'), w.has('envelope-4.json')]).toEqual([true, true]);
    await abandon(w.c, S);
    expect(w.row().state).toBe('abandoned');
    expect([w.has('unlogged-4.json'), w.has('envelope-4.json')]).toEqual([false, false]);
    w.log.faults = {};
    // Its row is still pending on origin/master.
    await expect(w.sign()).rejects.toThrow(/was abandoned on this machine/);
    expect(w.made()).toEqual(['sign', 'sign-envelope']);
    w.merge();
    expect((await addIntent(w.c, { patch: PATCH })).serial).toBe(S + 1);
  });
  test('not once it is logged', async () => {
    const w = await ready();
    await w.sign();
    await expect(abandon(w.c, S)).rejects.toThrow(/can no longer be abandoned/);
    w.merge();
    await expect(abandon(w.c, S)).rejects.toThrow(/not a pending row/);
  });
});

// ---- the network's guard, and the log's answers ----------------------------------------

describe('Sigstore\'s real hosts', () => {
  test('are refused without the flag, whatever names them', () => {
    const at = 'http://127.0.0.1:1';
    for (const u of [...Object.values(RELEASE_TLOG_URLS), ...Object.values(TSA_URLS), 'http://localhost.evil.test', 'http://127.0.0.1.evil.test', 'http://user@10.0.0.1']) {
      expect(() => new HttpLog(u, at)).toThrow(/reached only with --log-for-real/);
      expect(() => new HttpLog(at, u)).toThrow(/reached only with --log-for-real/);
    }
    expect(() => new HttpLog(at, 'http://[::1]:1')).not.toThrow();
  });
  test('need a pending row of the channel', () => {
    expect(() => openLog('staging', null)).toThrow(/no pending row on master/);
    expect(() => openLog('prod', { state: 'logged' } as SignedRow)).toThrow(/no pending row on master/);
  });
  test('no script, workflow or test gives the flag: only manifest.ts reads it', () => {
    const files = execFileSync('git', ['-C', ROOT, 'grep', '-l', '--untracked', '-e', '--log-for-real', '-e', "'log-for-real'", '--', '*.ts', '*.json', '*.sh', '*.mjs', '*.cjs', '*.yml', '*.go'], { encoding: 'utf8' }).trim().split('\n').sort();
    expect(files).toEqual(['scripts/vault/manifest.ts', 'scripts/vault/public-log.ts', 'scripts/vault/sign-manifest.ts', 'test/sign-manifest.test.ts']);
    const uses = execFileSync('git', ['-C', ROOT, 'grep', '-h', '--untracked', 'openLog(', '--', 'scripts', 'lib'], { encoding: 'utf8' }).trim().split('\n').map((l) => l.trim());
    expect(uses).toEqual(["log: flags['log-for-real'] === true ? (row) => openLog(c.channel, row) : null,", 'export function openLog(channel: Channel, row: SignedRow | null): PublicLog {']);
  });
  test('a redirect is not followed', async () => {
    const { createServer } = await import('node:http');
    let followed = false;
    const s = createServer((q, r) => {
      if (q.url === '/there') followed = true;
      r.writeHead(307, { location: '/there' }).end();
    });
    await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
    const u = `http://127.0.0.1:${(s.address() as { port: number }).port}`;
    const l = new HttpLog(u, u);
    try {
      await expect(l.timestamp(Buffer.from('x'))).rejects.toThrow(/HTTP 307/);
      await expect(l.submit(Buffer.from('{}'), SPKI)).rejects.toThrow(/HTTP 307/);
    } finally {
      s.closeAllConnections();
      s.close();
    }
    expect(followed).toBe(false);
  });
});

describe('the log\'s entries', () => {
  test('one whose body is not its ID\'s, or that lacks a member, is no entry', async () => {
    const w = await World.make();
    const [id, e] = w.log.logUnder(key, Buffer.from('m'));
    expect(rekorEntry(id, e).logIndex).toBe(1000);
    const edited = (f: (x: any) => void) => {
      const x = structuredClone(e);
      f(x);
      return () => rekorEntry(id, x);
    };
    expect(edited((x) => (x.body = 'AAAA'))).toThrow(/not the one its ID names/);
    expect(edited((x) => delete x.verification.inclusionProof)).toThrow(/checkpoint/);
    expect(edited((x) => delete x.verification.signedEntryTimestamp)).toThrow(/signedEntryTimestamp/);
    expect(edited((x) => (x.logIndex = '7'))).toThrow(/logIndex/);
    expect(edited((x) => (x.logID = 'x'))).toThrow(/logID/);
    expect(() => rekorEntry(id.slice(16), e)).toThrow(/80 lowercase hex/);
  });

  test('whose an entry is: ours exactly; (r, n − s) of ours is a repeat, another signature of our key is a second one', async () => {
    const w = await World.make();
    const m = Buffer.from('m');
    const [, e] = w.log.logUnder(key, m);
    const body = JSON.parse(Buffer.from(e.body, 'base64').toString());
    const mine = body.spec.signatures[0].signature as string;
    const whose = (f: (b: any) => void, sig: string | null = mine) => {
      const b = structuredClone(body);
      f(b);
      return whoseEntry({ body: Buffer.from(JSON.stringify(b)).toString('base64') }, sha256Hex(m), SPKI, sig);
    };
    expect(whose(() => undefined)).toBe('ours');
    expect(whose(() => undefined, null)).toBe('second');
    expect(whose((b) => (b.spec.signatures[0].signature = sign('sha256', pae(m), key).toString('base64')))).toBe('second');
    const der = Buffer.from(mine, 'base64');
    der[der.length - 1] ^= 1; // the same r
    expect(whose((b) => (b.spec.signatures[0].signature = der.toString('base64')))).toBe('other');
    expect(whose((b) => (b.apiVersion = '0.0.2'))).toBe('other');
    expect(whose((b) => (b.kind = 'intoto'))).toBe('other');
    expect(whose((b) => (b.spec.payloadHash.value = '0'.repeat(64)))).toBe('other');
    expect(whose((b) => (b.spec.signatures[0].verifier = 'x'))).toBe('other');
  });
});

