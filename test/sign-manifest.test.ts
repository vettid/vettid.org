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
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { KeyObject, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { LABEL, keyId } from '../lambda/shared/manifest';
import { Channel, RELEASE_ROOT_DIRS, RELEASE_TLOG_URLS, ReleaseFile, SERVED_PATHS, SignedRow, manifestEntries, releaseLogUrl, renderManifest, renderPatched, sha256Hex, validateReleaseFile } from '../lib/vault/release-list';
import { MAX_TIMESTAMP, entryFile, evidenceGood, readEntryFile, rekorEntry, spends, whoseEntry } from '../lib/vault/sign-step';
import { HttpLog, LogRefused, NoAnswer, NoIndex, PublicLog, SwitchedOff, TSA_URLS, openLog } from '../scripts/vault/public-log';
import { runGo } from '../scripts/vault/release-record';
import { SignContext, SigningKey, abandon, addIntent, checkCanary, publishManifest, signManifest, onThisMachine, standing, unlogged, unserve, vaultctl } from '../scripts/vault/sign-manifest';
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
const PEM = createPublicKey(key).export({ format: 'pem', type: 'spki' }) as string;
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
/** A certificate for the test key, by itself (PEM). */
const certificate = () => execFileSync('openssl', ['req', '-x509', '-new', '-key', KEY_FILE, '-subj', '/CN=x', '-days', '1'], { stdio: ['ignore', 'pipe', 'pipe'] });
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
      backup: this.backup, tools: ['tool.ts'], now: () => this.now, say: (l) => this.said.push(l), origin: ['../origin.git'], onThisMachine: () => null, go, ...o,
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
  copies = () => fs.readdirSync(this.backup).map((f) => f.replace(`vettid-${this.channel}-`, '')).filter((f) => !f.startsWith('start-')).sort();
  /** The serial's start on the medium. */
  start = () => path.join(this.backup, fs.readdirSync(this.backup).find((f) => /-start-/.test(f))!);
  /** The backup medium has lost all but the serial's start. */
  noCopies(): void {
    for (const f of fs.readdirSync(this.backup).filter((x) => !/-start-/.test(x))) fs.rmSync(path.join(this.backup, f));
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
/** The world's log, with another upload. */
function wrapped(w: World, submit: (e: Buffer, k: string, l: PublicLog) => ReturnType<PublicLog['submit']>, more: Partial<PublicLog> = {}): PublicLog {
  const l = new HttpLog(w.log.url, `${w.log.url}/api/v1/timestamp`);
  return Object.assign(Object.create(l), { submit: (e: Buffer, k: string) => submit(e, k, l), ...more });
}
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

    expect(await signManifest(w.c)).toEqual({ serial: S, outcome: 'served' });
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
    expect(await w.sign()).toEqual({ serial: 1, outcome: 'served' });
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
    // vaultctl's word is not enough for what the owner signs.
    process.env.FAKE_VAULTCTL_FAULT = 'digest:wrong';
    await expect(run({})).rejects.toThrow(/vaultctl's digest 0+ is not that of manifest-4.bin: do not sign it/);
    delete process.env.FAKE_VAULTCTL_FAULT;
    await expect(run({ servedSig: files.envelope })).rejects.toThrow();
    await expect(run({ servedSig: files.served })).rejects.toThrow(new RegExp(digest(messages.envelope)));
    await expect(run({ envelopeSig: files.envelope })).resolves.toEqual({ serial: S, outcome: 'served' });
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

  test('origin is another repository, whatever names it', async () => {
    const w = await ready();
    execFileSync('git', ['clone', '-q', '--bare', path.join(w.home, 'origin.git'), path.join(w.home, 'other.git')]);
    w.git('remote', 'set-url', 'origin', '../other.git');
    await expect(w.sign()).rejects.toThrow(/origin is \.\.\/other.git: only \.\.\/origin.git approves/);
    w.git('remote', 'set-url', 'origin', 'gh:origin.git');
    w.git('config', 'url.../other.git.insteadOf', 'gh:origin.git');
    await expect(w.sign()).rejects.toThrow(/origin is \.\.\/other.git/);
    // Written as it should be, and led elsewhere.
    w.git('remote', 'set-url', 'origin', '../origin.git');
    w.git('config', 'url.../other.git.insteadOf', '../origin.git');
    await expect(w.sign()).rejects.toThrow(/origin is \.\.\/other.git/);
    // Led there by a second rule, which works on the URL that the first one gives.
    w.git('remote', 'set-url', 'origin', 'gh:x');
    w.git('config', 'url.../origin.git.insteadOf', 'gh:x');
    await expect(w.sign()).rejects.toThrow(/origin is \.\.\/origin.git, which git rewrites to \.\.\/other.git/);
    w.git('config', '--unset-all', 'url.../origin.git.insteadOf');
    w.git('remote', 'set-url', 'origin', '../origin.git');
    w.git('config', '--unset-all', 'url.../other.git.insteadOf');
    // By default, only GitHub's.
    await expect(w.sign({ origin: undefined })).rejects.toThrow(/only https:\/\/github.com\/vettid\/vettid.org.git approves/);
    w.untouched();
    await w.sign();
    expect(w.said[0]).toMatch(/^master of \.\.\/origin.git is at [0-9a-f]{12}$/);
  });
  test('the environment cannot lead git elsewhere', async () => {
    const w = await ready();
    execFileSync('git', ['clone', '-q', '--bare', path.join(w.home, 'origin.git'), path.join(w.home, 'other.git')]);
    const set = { GIT_DIR: path.join(w.home, 'other.git'), GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'remote.origin.url', GIT_CONFIG_VALUE_0: '../other.git' };
    Object.assign(process.env, set);
    try {
      expect(await w.sign({ log: null })).toEqual({ serial: S, outcome: 'checked' });
    } finally {
      for (const k of Object.keys(set)) delete process.env[k];
    }
  });

  test('nor Go to other code', () => {
    const set = { GOFLAGS: '-overlay=/nowhere.json', GOWORK: '/nowhere/go.work' };
    Object.assign(process.env, set);
    try {
      expect(JSON.parse(go_query(Buffer.from('x')))).toHaveProperty('query');
    } finally {
      for (const k of Object.keys(set)) delete process.env[k];
    }
  });

  test('origin cannot be reached; the tools are not master\'s', async () => {
    const w = await ready();
    w.write('tool.ts', 'another check');
    await expect(w.sign()).rejects.toThrow(/not as on origin\/master .*tool.ts/);
    w.git('checkout', '-q', '--', 'tool.ts');
    w.write('tools/extra.go', 'package main');
    await expect(w.sign({ tools: ['tool.ts', 'tools'] })).rejects.toThrow(/not as on origin\/master .*tools\/extra.go/);
    fs.rmSync(path.join(w.root, 'tools'), { recursive: true });
    // What git is told not to look at.
    for (const flag of ['--assume-unchanged', '--skip-worktree']) {
      w.git('update-index', flag, 'tool.ts');
      w.write('tool.ts', 'another check');
      expect(w.git('status', '--porcelain')).toBe('');
      await expect(w.sign()).rejects.toThrow(/not as on origin\/master .*tool.ts/);
      w.write('tool.ts', 'the check');
      w.git('update-index', flag.replace('--', '--no-'), 'tool.ts');
    }
    fs.writeFileSync(path.join(w.root, '.git/info/exclude'), '*.js\nlib/\n');
    w.write('tool.js', 'loaded instead');
    await expect(w.sign()).rejects.toThrow(/not as on origin\/master .*tool.js[^]*npm run build/);
    fs.rmSync(path.join(w.root, 'tool.js'));
    w.write('lib/a/ignored.go', 'package a');
    await expect(w.sign({ tools: ['tool.ts', 'lib'] })).rejects.toThrow(/not as on origin\/master .*lib\/a\/ignored.go/);
    fs.rmSync(path.join(w.root, 'tool.ts'));
    fs.writeFileSync(path.join(w.home, 'elsewhere.ts'), 'the check'); // the same bytes, for now
    fs.symlinkSync('../elsewhere.ts', path.join(w.root, 'tool.ts'));
    await expect(w.sign()).rejects.toThrow(/not as on origin\/master .*tool.ts/);
    fs.rmSync(path.join(w.root, 'tool.ts'));
    w.git('checkout', '-q', '--', 'tool.ts');
    const nowhere = path.join(w.home, 'nowhere');
    w.git('remote', 'set-url', 'origin', nowhere);
    await expect(w.sign({ origin: [nowhere] })).rejects.toThrow(/could not be fetched/);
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
  test('and right before the upload: after the last answer the upload waits for', async () => {
    const w = await ready();
    const log = () => wrapped(w, (e, k, l) => l.submit(e, k), { shard: async () => {
      takenBack(w)();
      return '0'.repeat(16);
    } });
    await expect(w.sign({ log })).rejects.toThrow(/no pending row/);
    expect([w.log.uploads, w.has('submitted-4'), w.copies().includes('submitted-4')]).toEqual([0, false, false]);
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
    expect(await w.sign({ log: null })).toEqual({ serial: S, outcome: 'checked' });
    expect(w.said.join('\n')).toMatch(/every check before the signing passes. Nothing was signed.*--log-for-real/);
    w.untouched();
  });
  test('the backup folder: none, inside the repository, on the same disk', async () => {
    const w = await ready();
    await expect(w.sign({ backup: undefined })).rejects.toThrow(/no backup folder/);
    await expect(w.sign({ backup: path.join(w.home, 'gone') })).rejects.toThrow(/ENOENT/);
    await expect(w.sign({ backup: path.join(w.root, 'vault') })).rejects.toThrow(/inside this repository/);
    const ext4 = () => 0xef53;
    await expect(w.sign({ onThisMachine: (b, d) => onThisMachine(b, d, ext4) })).rejects.toThrow(/on the same disk/);
    for (const memory of [0x01021994, 0x858458f6, 0x858458f6 | 0]) expect(onThisMachine(w.backup, '/', () => memory)).toMatch(/in this machine's memory/);
    expect(onThisMachine('/proc', w.work, ext4)).toBeNull();
    await expect(w.sign({ onThisMachine: undefined })).rejects.toThrow(/on the same disk|in this machine's memory/);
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
    const lock = (pid: number, host = os.hostname()) => JSON.stringify({ host, pid });
    fs.writeFileSync(w.file('sign.lock'), lock(process.pid));
    await expect(w.sign()).rejects.toThrow(/another run is at work/);
    w.untouched();
    const dead = execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' }).trim();
    for (const at of [w.file('sign.lock'), w.copy('sign.lock')]) {
      // On the medium, another checkout or machine; there no process can be looked up.
      for (const held of [lock(process.pid), lock(Number(dead), 'elsewhere'), '']) {
        fs.writeFileSync(at, held);
        await expect(w.sign()).rejects.toThrow(/another run is at work/);
        expect(fs.readFileSync(at, 'utf8')).toBe(held);
      }
      // Two runs find a dead one's lock: only one of them replaces it.
      fs.writeFileSync(at, lock(Number(dead)));
      fs.writeFileSync(`${at}.stale`, lock(process.pid));
      await expect(w.sign()).rejects.toThrow(/another run is at work.*sign.lock.stale/);
      fs.rmSync(`${at}.stale`);
      w.untouched();
    }
    fs.writeFileSync(w.file('sign.lock'), lock(Number(dead)));
    await w.sign();
    expect([w.has('sign.lock'), fs.existsSync(w.copy('sign.lock')), fs.readdirSync(w.work).filter((f) => /stale/.test(f))]).toEqual([false, false, []]);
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
    // Nor does KMS, which holds the first, get asked at all.
    await expect(signManifest(w.context({ manifestKeys: c.manifestKeys }, { kind: 'kms', keyArg: 'alias/x', env: {}, spki: SPKI }))).rejects.toThrow(/KMS holds .*key B signs with --offline/);
    w.untouched();
  });
});

describe('the timestamp', () => {
  test.each<[string, StandIn['faults']['timestamp'], RegExp]>([
    ['over another signature', { query: Buffer.from(JSON.parse(go_query(Buffer.from('other'))).query, 'base64') }, /timestamp_signature/],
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

  test('too large to fit the served document: not kept, nothing uploaded', async () => {
    const w = await ready();
    const say: typeof go = (mode, q) => (mode === 'check-timestamp' ? JSON.stringify({ time: NOW.toISOString(), results: JSON.parse(q).roots.map((r: any) => ({ root: r.name, reasons: [] })) }) : go(mode, q));
    w.log.faults.timestamp = { body: Buffer.alloc(MAX_TIMESTAMP + 1) };
    await expect(w.sign({ go: say })).rejects.toThrow(/the timestamp is 4097 bytes, over 4096/);
    expect([w.has('timestamp-4.tsr'), w.log.uploads]).toEqual([false, 0]);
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
    await expect(v.sign()).rejects.toThrow(/not uploaded again.*timestamp_signature/);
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
    w.log.faults = { blind: true, hidden: true, location: 'http://127.0.0.1:1' };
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
  /** Refused in Rekor's own words, or in someone else's. */
  test.each<[number, string, boolean]>([
    [400, '{"code":400,"message":"no"}', true], [422, '{"code":602,"message":"spec in body is required"}', true], [403, '{"code":403,"message":"no"}', true],
    [400, '<html>a proxy</html>', false], [400, '{"message":"no code"}', false], [400, '{"code":500,"message":"no"}', false], [403, 'no', false], [404, '', false],
    [408, '{"code":408,"message":"x"}', false], [409, '{"code":409,"message":"x"}', false], [429, '{"code":429,"message":"x"}', false], [499, '{"code":499,"message":"x"}', false],
    [200, '{"code":200,"message":"x"}', false], [202, '', false], [302, '{"code":302,"message":"x"}', false], [500, '{"code":500,"message":"x"}', false],
  ])('HTTP %i %s: refused is %s, and only then the marker goes', async (status, body, refused) => {
    const w = await ready();
    w.log.faults.submit = { status, body };
    await expect(w.sign()).rejects.toThrow(refused ? LogRefused : NoAnswer);
    expect([w.has('submitted-4'), w.copies().includes('submitted-4')]).toEqual([!refused, !refused]);
  });
  test('others\' entries for the same manifest are passed over, however many', async () => {
    const w = await ready();
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    for (let i = 0; i < 25; i++) w.log.logUnder(other, w.manifest()); // each signature is another one
    await w.sign();
    w.once();
    expect(w.row().log_index).toBe(1025);
  });
  test('what the index holds of our key: other serials\' entries and copies of ours do not count, others\' are not asked for', async () => {
    const w = await ready();
    for (let i = 0; i < 25; i++) w.log.logUnder(key, Buffer.from(`another serial ${i}`));
    w.log.faults.submit = 'down';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const envelope = fs.readFileSync(w.file('envelope-4.json'), 'utf8');
    for (let i = 1; i < 26; i++) w.log.log(StandIn.body(envelope + ' '.repeat(i), Buffer.from(PEM).toString('base64')));
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    for (let i = 0; i < 5; i++) w.log.logUnder(other, w.manifest());
    w.log.faults = {};
    w.log.gets = 0;
    await w.sign();
    expect(w.log.gets).toBe(25);
    w.once();
  });
  test('a real entry under a plain key, as Sigstore\'s staging log and its index gave it', async () => {
    const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/rekor-dsse-plain-key.json'), 'utf8'));
    const { spec } = JSON.parse(Buffer.from(real.entry.body, 'base64').toString());
    const spki = createPublicKey(Buffer.from(spec.signatures[0].verifier, 'base64')).export({ format: 'der', type: 'spki' }).toString('base64');
    const { createServer } = await import('node:http');
    const s = createServer((q, r) => {
      let body = '';
      q.on('data', (d) => (body += d)).on('end', () => {
        const asked = body && JSON.parse(body);
        // The payload's list as it was is not kept: thousands of IDs, this one among them.
        const known = asked?.hash === `sha256:${spec.payloadHash.value}` ? { answer: ['1'.repeat(80), real.id] } : real.index.find((x: any) => JSON.stringify(x.query) === JSON.stringify(asked));
        const answer = q.url === '/api/v1/index/retrieve' ? known?.answer : q.url === `/api/v1/log/entries/${real.id}` ? { [real.id]: real.entry } : undefined;
        r.writeHead(answer ? 200 : 404).end(JSON.stringify(answer ?? {}));
      });
    });
    await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
    try {
      const u = `http://127.0.0.1:${(s.address() as { port: number }).port}`;
      const found = await new HttpLog(u, u).find(spec.payloadHash.value, spki);
      expect(found.map((e) => e.id)).toEqual([real.id]);
      expect(whoseEntry(found[0], spec.payloadHash.value, spki, { sig: spec.signatures[0].signature, sha256: spec.envelopeHash.value })).toBe('ours');
      expect(await new HttpLog(u, u).find('0'.repeat(64), spki)).toEqual([]);
    } finally {
      s.closeAllConnections();
      s.close();
    }
    // The stand-in's index names it as the real one does: by this hash, and not by the key itself.
    const [byHash, byKey] = real.index;
    expect([byHash.answer, byKey.answer]).toEqual([[real.id], []]);
    expect(StandIn.indexKeys(real.entry.body)).toContain(byHash.query.hash);
  });
  test('a second signature after our upload: on the owner\'s word the serial is spent, and its row names both', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = {};
    const [ours] = [...w.log.entries.keys()];
    const [second] = w.log.logUnder(key, w.manifest());
    // The first run always stops, whatever it was given; without the word every other does, too.
    for (const spend of [true, false]) await expect(w.sign({}, { spend })).rejects.toThrow(new RegExp(`STOP: .*${second}.*sign --spend`));
    // Once it was found, the index has to answer.
    w.log.faults = { index: { status: 503, body: {} } };
    await expect(w.sign({}, { spend: true, indexDown: true })).rejects.toThrow(/cannot be seen in the log's index/);
    // Nor is it forgotten when the index answers without it: no run serves the serial.
    w.log.faults = { blind: true };
    for (let i = 0; i < 2; i++) await expect(w.sign()).rejects.toThrow(new RegExp(`STOP: .*${second}`));
    expect(JSON.parse(fs.readFileSync(w.copy('submitted-4'), 'utf8')).second).toBe(second);
    expect([w.has('entry-4.json'), w.has('row-4.json')]).toEqual([false, false]); // or the next run would go on
    await expect(abandon(w.c, S, undefined, { submitted: true, spend: true })).rejects.toThrow(/not before/);
    expect(await w.sign({}, { spend: true })).toEqual({ serial: S, outcome: 'spent' });
    expect(w.row()).toMatchObject({ state: 'logged', unserved: true, entry_id: ours, second_entry_id: second });
    expect([w.has('served-4.json'), w.has('unlogged-4.json'), w.copies().includes('unlogged-4.json')]).toEqual([false, false, false]);
    w.once();
    // And from the medium alone.
    const row = w.row();
    w.noFiles();
    w.git('checkout', '-q', '--', LIST);
    expect((await w.sign()).outcome).toBe('spent');
    expect(w.row()).toEqual(row);
    w.merge();
    expect((await addIntent(w.c, { patch: PATCH })).serial).toBe(S + 1);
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
  test('a copy of our signature that someone else logged is shown, and is not ours', async () => {
    const w = await ready();
    w.log.faults.submit = 'down';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const envelope = fs.readFileSync(w.file('envelope-4.json'), 'utf8');
    const [id] = w.log.log(StandIn.body(`${envelope} `, Buffer.from(PEM).toString('base64')));
    w.log.log(StandIn.body(envelope, certificate().toString('base64')));
    w.log.faults = {};
    await w.sign();
    w.once();
    // The one under a certificate is indexed by the certificate, so the index does not name it.
    expect(w.said.filter((l) => /a copy of our signature/.test(l))).toHaveLength(1);
    expect(w.said.join('\n')).toContain(id);
    expect(w.row().log_index).toBe(1002);
  });
  const KEYS = `sha256:${sha256Hex(Buffer.from(PEM))}`;
  const payloads = (w: World) => `sha256:${sha256Hex(w.manifest())}`;
  const many = (n: number) => ({ status: 200, body: Array.from({ length: n }, (_, i) => sha256Hex(Buffer.from(`${i}`))) });
  const off = (status: number) => ({ status, body: {} });
  test('the index without an answer, whatever its status: nothing is signed or uploaded, but on the owner\'s word, and the row says so', async () => {
    const w = await ready();
    for (const index of [off(404), off(405), off(410), off(501), off(503), { status: 200, body: ['x'] }, many(201)]) {
      w.log.faults.index = index;
      await expect(w.sign()).rejects.toThrow(/cannot be seen in the log's index/);
      w.untouched();
    }
    // An entry that it names and the log does not return is no missing answer.
    w.log.faults.index = many(200);
    await expect(w.sign({}, { indexDown: true })).rejects.toThrow(/but does not return it/);
    w.untouched();
    // Off between the signing and the upload.
    const log = () => wrapped(w, (e, k, l) => l.submit(e, k), { timestamp: (q) => {
      w.log.faults.index = off(501);
      return new HttpLog(w.log.url, `${w.log.url}/api/v1/timestamp`).timestamp(q);
    } });
    w.log.faults = {};
    await expect(w.sign({ log })).rejects.toThrow(/cannot be seen in the log's index/);
    expect(w.log.uploads).toBe(0);
    w.log.faults = { index: off(503), submit: 'lost' };
    await expect(w.sign({}, { indexDown: true })).rejects.toThrow(NoAnswer);
    w.log.faults = { index: off(503) };
    await expect(w.sign()).rejects.toThrow(/cannot be seen in the log's index/);
    expect((await w.sign({}, { indexDown: true })).outcome).toBe('served');
    w.once();
    expect(w.row()).toMatchObject({ state: 'logged', index_down: true });
    expect(w.row().unserved).toBeUndefined();
    w.merge();
    expect(() => validateReleaseFile(w.list(), 'staging', ACCOUNT, w.now)).not.toThrow();
  });
  test('the word for the index counts only while it does not answer', async () => {
    const w = await ready();
    w.log.faults = { index: off(503), submit: 'lost' };
    await expect(w.sign({}, { indexDown: true })).rejects.toThrow(NoAnswer);
    expect(JSON.parse(fs.readFileSync(w.copy('submitted-4'), 'utf8')).index_down).toBe(true);
    // The medium is written first: what only it says counts.
    const { index_down, ...plain } = JSON.parse(fs.readFileSync(w.file('submitted-4'), 'utf8'));
    fs.writeFileSync(w.file('submitted-4'), JSON.stringify(plain));
    w.log.faults = { lookup: 503, blind: true };
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    expect(JSON.parse(fs.readFileSync(w.file('submitted-4'), 'utf8')).index_down).toBe(true);
    w.log.faults = {};
    await w.sign({}, { indexDown: true });
    w.once();
    expect('index_down' in w.row()).toBe(false);
  });
  test('either list may be filled by others: the two together tell, or a short one alone', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const manifest = sha256Hex(w.manifest());
    const [ours] = [...w.log.entries.keys()];
    const l = new HttpLog(w.log.url, w.log.url);
    const flood = { status: 200, body: [...many(3000).body, ours] };
    const find = async (key: any, payload: any) => {
      w.log.faults = { index: { ...(key ? { [KEYS]: key } : {}), ...(payload ? { [payloads(w)]: payload } : {}) } };
      w.log.gets = 0;
      return (await l.find(manifest, SPKI)).map((e) => e.id);
    };
    for (const [k, p] of [[flood, null], [null, flood], [off(502), null], [null, off(502)], [null, off(404)]]) {
      expect(await find(k, p)).toEqual([ours]);
      expect(w.log.gets).toBe(1);
    }
    for (const [k, p] of [[flood, off(502)], [off(502), flood], [off(502), off(502)]]) {
      await expect(find(k, p)).rejects.toThrow(NoIndex);
      expect(w.log.gets).toBe(0);
    }
    // Named without its shard in one of them.
    expect(await find({ status: 200, body: [ours.slice(16)] }, null)).toHaveLength(1);
    expect(await find(null, { status: 200, body: [ours.slice(16)] })).toEqual([ours]);
    // The flood does not stop the run.
    w.log.faults = { index: { [KEYS]: flood } };
    expect((await w.sign()).outcome).toBe('served');
    w.once();
  });
  test('more than 200 entries in both lists: the first 200 are read, and a second signature among them stops the run', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const others = Array.from({ length: 205 }, (_, i) => w.log.logUnder(key, Buffer.from(`another serial ${i}`))[0]);
    const [second] = w.log.logUnder(key, w.manifest());
    const at = (n: number) => ({ index: { status: 200, body: [...others.slice(0, n), second, ...others.slice(n)] } });
    w.log.faults = at(200);
    w.log.gets = 0;
    await expect(w.sign()).rejects.toThrow(/cannot be seen in the log's index: the log's index names 206 entries, over 200/);
    expect(w.log.gets).toBe(200);
    w.log.faults = at(199);
    await expect(w.sign({}, { indexDown: true })).rejects.toThrow(new RegExp(`STOP: .*${second}`));
    expect(w.row().state).toBe('pending');
  });
  test('a second signature that the index shows while the lookup is down is kept, and never forgotten', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    const ours = [...w.log.entries.keys()];
    const [second] = w.log.logUnder(key, w.manifest());
    // The index has only the other one yet.
    w.log.faults = { lookup: 503, index: { status: 200, body: [second] } };
    await expect(w.sign()).rejects.toThrow(/503/);
    for (const f of [w.file('submitted-4'), w.copy('submitted-4')]) expect(JSON.parse(fs.readFileSync(f, 'utf8')).second).toBe(second);
    w.log.faults = { blind: true };
    await expect(w.sign()).rejects.toThrow(new RegExp(`STOP: .*${second}`));
    expect(ours).toHaveLength(1);
    expect(await w.sign({}, { spend: true })).toEqual({ serial: S, outcome: 'spent' });
    expect(w.row()).toMatchObject({ entry_id: ours[0], second_entry_id: second });
  });
  test('the lookup is down: the index\'s entry is taken, and without one nothing is uploaded again', async () => {
    const w = await ready();
    w.log.faults = { lookup: 501 };
    await expect(w.sign()).rejects.toThrow(SwitchedOff); // before the first upload it has to answer
    expect(w.log.uploads).toBe(0);
    w.log.faults = { submit: 'lost' };
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = { lookup: 503, blind: true };
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = { lookup: 503 };
    await w.sign();
    w.once();
  });
  test('an entry that only the index finds', async () => {
    const w = await ready();
    w.log.faults.submit = 'lost';
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = { hidden: true };
    await w.sign();
    w.once();
  });
  test('IDs without a tree ID, or in capitals', async () => {
    for (const id of [(x: string) => x.slice(16), (x: string) => x.toUpperCase()]) {
      const w = await ready();
      w.log.faults = { submit: 'lost', id };
      await expect(w.sign()).rejects.toThrow(NoAnswer);
      w.log.faults = { id };
      await w.sign();
      w.once();
      expect(w.row().entry_id).toBe([...w.log.entries.keys()][0]);
    }
  });
  test('the log changed its shard after an upload without an answer: not uploaded to the new one', async () => {
    const w = await ready();
    const first = w.log.tree;
    w.log.faults = { submit: 'lost' };
    await expect(w.sign()).rejects.toThrow(NoAnswer);
    w.log.faults = { hidden: true, blind: true };
    w.log.tree += 1n;
    for (let i = 0; i < 2; i++) await expect(w.sign()).rejects.toThrow(/has changed its shard/);
    w.once();
    // The same envelope in both shards: all are shown, and ours is the one of our upload, whichever is older.
    w.log.log(StandIn.body(fs.readFileSync(w.file('envelope-4.json'), 'utf8'), Buffer.from(PEM).toString('base64')));
    w.log.faults = {};
    const ids = [...w.log.entries.keys()];
    expect(ids).toHaveLength(2);
    const marker = JSON.parse(fs.readFileSync(w.file('submitted-4'), 'utf8'));
    expect(marker.shard).toBe(first.toString(16).padStart(16, '0'));
    const other = JSON.stringify({ ...marker, shard: ids[1].slice(0, 16) });
    for (const p of [w.file('submitted-4'), w.copy('submitted-4')]) fs.renameSync(p, `${p}.kept`);
    await expect(w.sign()).rejects.toThrow(/which of the 2 entries is ours cannot be told/);
    for (const p of [w.file('submitted-4'), w.copy('submitted-4')]) fs.writeFileSync(p, other);
    await w.sign();
    expect(w.row().entry_id).toBe(ids[1]);
    expect(w.said.join('\n')).toMatch(new RegExp(`holds this envelope 2 times: ${ids[0]} .*${ids[1]} `));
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
    const c = { ...w.c, signer: { ...w.c.signer, signEnvelope: (...a: [string, string, string]) => w.c.signer.signEnvelope(...a) }, log: () => wrapped(w, async (e, k, l) => {
      w.log.now = new Date(NOW.getTime() - 120_000);
      return l.submit(e, k);
    }) };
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
    expect(await w.sign()).toEqual({ serial: S, outcome: 'spent' });
    w.once();
    expect(w.row()).toMatchObject({ state: 'logged', unserved: true, entry_id: [...w.log.entries.keys()][0] });
    expect([w.has('served-4.json'), w.has('unlogged-4.json')]).toEqual([false, false]);
    expect(w.copies()).toEqual(PUBLIC.slice(1)); // the entry is in the row
    expect(w.said.join('\n')).toMatch(/destroyed here and in .*unlogged-4.json, vettid-staging-served-4.json/);
    expect(await w.sign()).toEqual({ serial: S, outcome: 'spent' }); // again: nothing new
    w.once();
    w.merge();
    await expect(w.sign()).rejects.toThrow(/no pending row/);
    // The next attempt is the next serial.
    expect((await addIntent(w.c, { patch: PATCH })).serial).toBe(S + 1);
  });
  test('one answer with a bad logID spends nothing', async () => {
    const w = await ready();
    let n = 0;
    w.log.faults.entry = (e) => (n++ ? undefined : (e.logID = '0'.repeat(64)));
    await expect(w.sign()).rejects.toThrow(/log_unknown[^]*Nothing was recorded/);
    expect([w.row().state, w.has('row-4.json')]).toEqual(['pending', false]);
    await w.sign();
    w.once();
  });
  test('a root that no longer takes the timestamp of an entry that was logged: the serial is spent, and not stuck', async () => {
    for (const lost of [false, true]) {
      const w = await ready();
      w.log.faults.submit = 'lost';
      await expect(w.sign()).rejects.toThrow(NoAnswer);
      const tsa = JSON.parse(execFileSync(tsaBin, { input: '{"op":"init"}', encoding: 'utf8' }));
      w.write(`${RELEASE_ROOT_DIRS.staging}/new.json`, w.log.trustedRoot({ tsa }));
      w.merge();
      if (lost) w.noFiles();
      w.log.faults = { hidden: true, blind: true };
      await expect(w.sign()).rejects.toThrow(/not uploaded again, because the timestamp is no longer accepted/);
      w.log.faults = {};
      expect(await w.sign()).toEqual({ serial: S, outcome: 'spent' });
      expect(w.said.join('\n')).toMatch(/would refuse this document \(timestamp_invalid/);
      w.once();
    }
  });
  test('the timestamp lost here and on the medium after the upload: spent on the owner\'s word', async () => {
    for (const submit of ['lost', 'down'] as const) {
      const w = await ready();
      w.log.faults.submit = submit;
      await expect(w.sign()).rejects.toThrow(NoAnswer);
      w.log.faults = {};
      for (const f of [w.file('timestamp-4.tsr'), w.copy('timestamp-4.tsr')]) fs.rmSync(f);
      await expect(w.sign()).rejects.toThrow(/timestamp-4.tsr is missing here and on the medium.*sign --spend/);
      if (submit === 'down') {
        // Nothing was logged: not uploaded without one either.
        await expect(w.sign({}, { spend: true })).rejects.toThrow(/not uploaded again.*it is lost.*abandon --submitted/);
        expect(w.log.uploads).toBe(0);
        w.now = new Date(NOW.getTime() + 25 * 3_600_000);
        await abandon(w.c, S, undefined, { submitted: true });
        expect(w.row().state).toBe('abandoned');
        continue;
      }
      expect(await w.sign({}, { spend: true })).toEqual({ serial: S, outcome: 'spent' });
      expect(w.said.join('\n')).toMatch(/its timestamp is lost, so no document is written/);
      expect(w.row()).toMatchObject({ state: 'logged', unserved: true, entry_id: [...w.log.entries.keys()][0] });
      expect([w.has('served-4.json'), w.copies().includes('unlogged-4.json')]).toEqual([false, false]);
      w.once();
    }
  });
  test('the timestamp lost, and a served document still holds it: taken from there, and served', async () => {
    for (const where of ['here', 'medium', 'other'] as const) {
      const w = await ready();
      await w.sign();
      const stamp = fs.readFileSync(w.file('timestamp-4.tsr'));
      const row = w.row();
      const doc = [w.file('served-4.json'), w.copy('served-4.json')];
      for (const f of [w.file('timestamp-4.tsr'), w.copy('timestamp-4.tsr'), w.file('row-4.json'), w.copy('row-4.json'), w.file('entry-4.json'), w.copy('entry-4.json')]) fs.rmSync(f, { force: true });
      if (where === 'medium') fs.rmSync(doc[0]);
      if (where === 'here') fs.rmSync(doc[1]);
      w.git('checkout', '-q', '--', LIST);
      if (where === 'other') {
        // Another signature's timestamp in it is not taken.
        const served = JSON.parse(fs.readFileSync(doc[0], 'utf8'));
        const bundle = JSON.parse(Buffer.from(served.tlog, 'base64').toString());
        const u = await ready();
        await u.sign();
        bundle.verificationMaterial.timestampVerificationData.rfc3161Timestamps[0].signedTimestamp = fs.readFileSync(u.file('timestamp-4.tsr')).toString('base64');
        served.tlog = Buffer.from(JSON.stringify(bundle)).toString('base64');
        for (const f of doc) fs.writeFileSync(f, JSON.stringify(served));
        await expect(w.sign()).rejects.toThrow(/timestamp-4.tsr is missing|served-4.json/);
        expect(w.has('timestamp-4.tsr')).toBe(false);
        continue;
      }
      expect((await w.sign({}, { spend: true })).outcome).toBe('served'); // the word spends nothing that can be served
      expect(fs.readFileSync(w.file('timestamp-4.tsr'))).toEqual(stamp);
      expect(w.said.join('\n')).toMatch(/timestamp-4.tsr was missing: taken from /);
      expect(w.row()).toEqual(row);
      expect(w.log.timestamps).toBe(1);
      w.once();
    }
  });
  test('a timestamp from the served document that cannot be written stops the run, and the document stays', async () => {
    const w = await ready();
    await w.sign();
    for (const n of ['timestamp-4.tsr', 'row-4.json', 'entry-4.json']) for (const f of [w.file(n), w.copy(n)]) fs.rmSync(f, { force: true });
    w.git('checkout', '-q', '--', LIST);
    fs.symlinkSync('nowhere', w.file('timestamp-4.tsr')); // not there, and not to be made
    await expect(w.sign({}, { spend: true })).rejects.toThrow(/EEXIST/);
    expect([w.row().state, w.has('served-4.json'), w.copies().includes('served-4.json')]).toEqual(['pending', true, true]);
    fs.rmSync(w.file('timestamp-4.tsr'));
    expect((await w.sign()).outcome).toBe('served');
    w.once();
  });
  test('evidence that stays bad is spent only when told to', async () => {
    const w = await ready();
    w.log.faults.entry = (e) => (e.integratedTime += 60);
    await expect(w.sign()).rejects.toThrow(/set_invalid/);
    expect(await w.sign({}, { spend: true })).toEqual({ serial: S, outcome: 'spent' });
    expect(w.row().unserved).toBe(true);
    w.once();
  });
  test('whether a root found the evidence good', () => {
    expect([[], ['log_not_accepted', 'tlog_too_large'], ['log_key_not_valid']].map(evidenceGood)).toEqual([true, true, true]);
    expect([['log_unknown'], ['root_unusable: x'], ['log_not_accepted', 'set_invalid']].map(evidenceGood)).toEqual([false, false, false]);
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
    expect(await w.sign()).toEqual({ serial: S, outcome: 'served' });
    const more = [w.made().length - before[0], w.log.uploads - before[1], w.log.timestamps - before[2]];
    expect(more).toEqual([i < 1 ? 1 : 0, i < 1 ? 1 : 0, i < 2 ? 1 : 0]);
    if (i >= 2) expect(fs.readFileSync(w.file('served-4.json'))).toEqual(doc);
    expect(w.row().state).toBe('logged');
    if (i < STEPS.length - 1) expect(w.copies()).toEqual(COPIES);
    else expect(w.copies()).toEqual(['row-4.json', 'served-4.json']); // all the others were made for the upload
  });

  test.each(['manifest-4.bin', 'unlogged-4.json', 'envelope-4.json', 'timestamp-4.tsr', 'submitted-4'])('a missing %s is not made again once a later file exists', async (gone) => {
    const w = await ready();
    await w.sign();
    for (const f of [gone, 'served-4.json', 'row-4.json']) fs.rmSync(w.file(f));
    w.noCopies();
    await expect(w.sign()).rejects.toThrow(gone === 'timestamp-4.tsr' ? /timestamp-4.tsr is missing here and on the medium/ : new RegExp(`${gone} is missing, but \\S+ exists`));
    w.once();
  });

  test('vaultctl fails or is killed: before it wrote, half way, and right after', async () => {
    const w = await ready();
    w.c = w.context({}, undefined, FAKE);
    for (const [fault, made] of [['sign:fail', 0], ['sign:killed', 1], ['sign:late', 2]] as const) {
      process.env.FAKE_VAULTCTL_FAULT = fault;
      await expect(w.sign()).rejects.toThrow(/Command failed/);
      expect(w.made()).toHaveLength(made);
      // Whatever it left holds sig, or may.
      if (made) expect(fs.statSync(w.file('unlogged-4.json.part')).mode & 0o077).toBe(0);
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
const COPIES = ['entry-4.json', 'envelope-4.json', 'manifest-4.bin', 'row-4.json', 'served-4.json', 'submitted-4', 'timestamp-4.tsr', 'unlogged-4.json'];
const PUBLIC = ['entry-4.json', 'envelope-4.json', 'manifest-4.bin', 'row-4.json', 'submitted-4', 'timestamp-4.tsr'];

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
    const log = () => wrapped(w, async (e, k, l) => {
      held = w.copies().filter((f) => f !== 'sign.lock');
      for (const f of held) expect(fs.readFileSync(w.copy(f))).toEqual(fs.readFileSync(w.file(f)));
      return l.submit(e, k);
    });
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
    await expect(w.sign(spoiled(w, () => fs.writeFileSync(w.copy(f), 'x')))).rejects.toThrow(f === 'submitted-4' ? /marker cannot be read/ : new RegExp(`the backup .*${f} is not`));
    expect(w.log.uploads).toBe(0);
    const v = await ready();
    await expect(v.sign(spoiled(v, () => fs.mkdirSync(`${v.copy(f)}.part`)))).rejects.toThrow(/EISDIR/);
    expect(v.log.uploads).toBe(0);
  });

  test('all of this machine\'s files lost after the upload: brought back, nothing made twice', async () => {
    const w = await uploaded();
    w.noFiles();
    w.now = new Date(NOW.getTime() + 30 * 86_400_000);
    expect(await w.sign()).toEqual({ serial: S, outcome: 'served' });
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
    expect(w.copies()).toEqual(['abandoned-4', 'manifest-4.bin']);
    expect(w.said.join('\n')).toMatch(/destroyed here and in/);
  });
  test('without it nothing is abandoned, and unserve says what the owner has to destroy', async () => {
    const w = await ready();
    w.log.faults.submit = 'refuse';
    await expect(w.sign()).rejects.toThrow(/HTTP 400/);
    await expect(abandon({ ...w.c, backup: undefined }, S)).rejects.toThrow(/no backup folder.*abandon needs the medium/);
    expect([w.has('envelope-4.json'), w.row().state]).toEqual([true, 'pending']);
    const v = await ready();
    await v.sign();
    v.merge();
    await unserve({ ...v.c, backup: undefined }, S);
    expect(v.said.join('\n')).toMatch(/THE OWNER HAS TO DO THIS.*vettid-staging-unlogged-4.json, vettid-staging-served-4.json/);
  });
  test('a spent serial\'s row is there before its sig is destroyed, and is restored from there alone', async () => {
    const w = await ready();
    w.log.logKey = testKey('unpinned-log');
    fs.mkdirSync(`${w.copy('row-4.json')}.part`); // it can't be written
    await expect(w.sign()).rejects.toThrow(/EISDIR/);
    expect([w.has('unlogged-4.json'), w.copies().includes('unlogged-4.json')]).toEqual([true, true]);
    fs.rmdirSync(`${w.copy('row-4.json')}.part`);
    expect((await w.sign()).outcome).toBe('spent');
    expect([w.has('unlogged-4.json'), w.copies().includes('unlogged-4.json')]).toEqual([false, false]);
    const row = w.row();
    w.noFiles();
    w.git('checkout', '-q', '--', LIST);
    expect((await w.sign()).outcome).toBe('spent');
    expect(w.row()).toEqual(row);
    w.once();
    // A row that is not this manifest's is not taken.
    w.noFiles();
    let other: Buffer; // of the right form: a low s
    do other = sign('sha256', Buffer.from('x'), key); while (other.length !== 70 || other.at(-32)! > 0x7e);
    fs.writeFileSync(w.copy('row-4.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(w.copy('row-4.json'), 'utf8')), dsse_sig: other.toString('base64') }));
    await expect(w.sign()).rejects.toThrow(/row-4.json is missing, and its backup .* is not taken: its dsse_sig is not the row's key's signature over this manifest/);
  });
  test('an abandoned serial is known there: no other machine signs it', async () => {
    const w = await ready();
    await abandon(w.c, S);
    w.noFiles();
    w.git('checkout', '-q', '--', LIST);
    await expect(w.sign()).rejects.toThrow(/was abandoned/);
    await abandon(w.c, S); // again, on the other machine
    expect(w.row().state).toBe('abandoned');
    w.untouched();
  });
  test('two uploads\' markers: the later time counts, another shard stops', async () => {
    const w = await uploaded();
    const m = JSON.parse(fs.readFileSync(w.file('submitted-4'), 'utf8'));
    fs.writeFileSync(w.copy('submitted-4'), JSON.stringify({ ...m, last: '2027-03-02T10:00:00Z' }));
    w.now = new Date('2027-03-03T09:00:00Z');
    w.log.entries.clear();
    await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/last upload was at 2027-03-02T10:00:00Z: it can be given up from 2027-03-03T10:00:00Z/);
    fs.writeFileSync(w.copy('submitted-4'), JSON.stringify({ ...m, shard: '0'.repeat(16) }));
    await expect(w.sign()).rejects.toThrow(/markers are of different uploads/);
  });
  test('a serial has one medium: another, an empty one, or another intent\'s is refused by every command', async () => {
    const w = await ready();
    const other = path.join(w.home, 'other');
    const c = { ...w.c, backup: other };
    fs.mkdirSync(other);
    const all = async (re: RegExp) => {
      await expect(signManifest(c)).rejects.toThrow(re);
      await expect(abandon(c, S)).rejects.toThrow(re);
      expect(fs.readdirSync(other).filter((f) => !/-start-/.test(f))).toEqual([]);
    };
    await all(/the medium .*other is not the one that serial 4 was started on \(it has no vettid-staging-start-4-[0-9a-f]{16}.json\).*never gets a second medium/);
    const there = path.join(other, path.basename(w.start()));
    const start = JSON.parse(fs.readFileSync(w.start(), 'utf8'));
    fs.writeFileSync(there, JSON.stringify({ ...start, medium: '0'.repeat(32) }));
    await all(/its start is not this machine's/);
    // Without this machine's files, it is still held to the approved bytes; and the right one is known again.
    w.noFiles();
    fs.writeFileSync(there, JSON.stringify({ ...start, manifest_sha256: '0'.repeat(64) }));
    await all(/its start is of another manifest/);
    w.untouched();
    await w.sign();
    fs.writeFileSync(there, JSON.stringify({ ...start, medium: '0'.repeat(32) }));
    await all(/its start is not this machine's/);
    const doc = fs.readFileSync(w.file('served-4.json'));
    await expect(publishManifest(c, doc, () => undefined)).rejects.toThrow(/its start is not/);
    w.merge();
    expect(() => checkCanary(c, doc)).toThrow(/its start is not/);
    await expect(unserve(c, S)).rejects.toThrow(/its start is not/);
    expect(w.copies()).toContain('served-4.json');
  });
  test('the intent needs it, and one that already holds the serial\'s signatures is not started again', async () => {
    const w = await World.make();
    await expect(addIntent({ ...w.c, backup: undefined }, { patch: PATCH })).rejects.toThrow(/no backup folder.*The serial is started on it/);
    expect(w.list().signed).toBeUndefined();
    fs.writeFileSync(w.copy('envelope-4.json'), 'x');
    await expect(addIntent(w.c, { patch: PATCH })).rejects.toThrow(/a serial is used once/);
    w.noCopies();
    // Two pull requests for the serial: whichever is merged, its start is there.
    await addIntent(w.c, { patch: PATCH, issuedAt: '2027-03-01T00:00:00Z' });
    const first = w.list();
    w.git('checkout', '-q', '--', '.');
    await addIntent(w.c, { patch: PATCH, issuedAt: '2027-03-01T01:00:00Z' });
    w.write(LIST, text(first));
    w.merge();
    fs.rmSync(w.file('manifest-4.bin'));
    expect((await w.sign({ log: null })).outcome).toBe('checked');
  });
  test('it knows of an upload that this machine has forgotten: not abandoned', async () => {
    const w = await uploaded();
    w.noFiles();
    await expect(abandon(w.c, S)).rejects.toThrow(/can no longer be abandoned/);
    await expect(abandon({ ...w.c, backup: undefined }, S)).rejects.toThrow(/abandon needs the medium/);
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
  test('a timestamp that is missing, another signature\'s, or from after the entry', async () => {
    const { w, doc } = await signed();
    const stamped = (t: Buffer | null) => {
      const d = JSON.parse(doc.toString());
      const b = JSON.parse(Buffer.from(d.tlog, 'base64').toString());
      b.verificationMaterial.timestampVerificationData.rfc3161Timestamps = t ? [{ signedTimestamp: t.toString('base64') }] : [];
      return Buffer.from(JSON.stringify({ ...d, tlog: Buffer.from(JSON.stringify(b)).toString('base64') }));
    };
    const l = new HttpLog(w.log.url, `${w.log.url}/api/v1/timestamp`);
    const over = (sig: Buffer) => l.timestamp(Buffer.from(JSON.parse(go_query(sig)).query, 'base64'));
    await refused(w, stamped(null), /timestamp_missing/);
    await refused(w, stamped(await over(Buffer.from('other'))), /timestamp_signature/);
    w.log.now = new Date(NOW.getTime() + 61_000);
    await refused(w, stamped(await over(Buffer.from(w.row().dsse_sig, 'base64'))), /entry_before_timestamp/);
    w.log.now = new Date(NOW.getTime() + 59_000);
    await publishManifest(w.c, stamped(await over(Buffer.from(w.row().dsse_sig, 'base64'))), () => undefined);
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
    await unserve({ ...w.c, bucket: 'the-bucket' }, S, 3);
    expect(w.list()).toMatchObject({ failed_releases: [{ release: 3, pcr0: pcr(3), serial: S }], releases: [{ release: 2 }] });
    expect(w.row()).toMatchObject({ state: 'logged', unserved: true });
    expect(w.row().sig).toBeUndefined();
    expect([w.has('served-4.json'), w.has('unlogged-4.json')]).toEqual([false, false]);
    expect(w.copies()).toEqual(PUBLIC);
    expect(w.said.at(-1)).toMatch(new RegExp(`Remove the canary phone's copy[^]*versioned bucket the-bucket, as manifests/${w.row().manifest_sha256}.json, and no role can delete it today`));
  });
  test('an abandon with its failed release is the same from the medium alone, whatever is asked the second time', async () => {
    const w = await ready();
    await abandon(w.c, S, 3);
    const list = w.list();
    expect(list.failed_releases).toEqual([{ release: 3, pcr0: pcr(3), serial: S }]);
    w.noFiles();
    w.git('checkout', '-q', '--', LIST);
    await expect(abandon(w.c, S, 2)).rejects.toThrow(/was abandoned with release 3 as failed, and that stays/);
    await abandon(w.c, S);
    expect(w.list()).toEqual(list);
    const v = await ready();
    await abandon(v.c, S);
    await expect(abandon(v.c, S, 3)).rejects.toThrow(/without a failed release, and that stays/);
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
    await expect(w.sign()).rejects.toThrow(/was abandoned \(this machine or the medium/);
    expect(w.made()).toEqual(['sign', 'sign-envelope']);
    w.merge();
    expect((await addIntent(w.c, { patch: PATCH })).serial).toBe(S + 1);
  });
  describe('--submitted: an upload that got no answer and left no entry', () => {
    /** Nothing in the log; `hours` after the last upload. */
    const stuck = async (hours = 24) => {
      const w = await ready();
      w.log.faults.submit = 'down';
      await expect(w.sign()).rejects.toThrow(NoAnswer);
      w.now = w.log.now = new Date(NOW.getTime() + 3_600_000);
      w.log.faults.submit = 'refuse';
      await expect(w.sign()).rejects.toThrow(/told to refuse[^]*entry may exist all the same.*abandon --submitted/);
      w.log.faults = {};
      w.now = new Date(NOW.getTime() + 3_600_000 + hours * 3_600_000);
      return w;
    };
    test('its row says that an entry may exist, and which; sig is destroyed; the next serial goes on', async () => {
      const w = await stuck();
      const envelope = JSON.parse(fs.readFileSync(w.file('envelope-4.json'), 'utf8'));
      const { sig } = JSON.parse(fs.readFileSync(w.file('unlogged-4.json'), 'utf8'));
      w.noFiles(); // the medium knows it all
      await abandon(w.c, S, 3, { submitted: true });
      const { serial, state, submitted, sig_sha256, dsse_sig } = w.row();
      expect({ serial, state, submitted, sig_sha256, dsse_sig }).toEqual({ serial: S, state: 'abandoned', submitted: '2027-03-01T11:00:00Z', sig_sha256: sha256Hex(Buffer.from(sig, 'base64')), dsse_sig: envelope.signatures[0].sig });
      expect(w.list().failed_releases).toHaveLength(1);
      expect(w.copies()).toEqual(['abandoned-4', 'manifest-4.bin', 'submitted-4']);
      expect([w.has('unlogged-4.json'), w.has('envelope-4.json')]).toEqual([false, false]);
      // Again, with everything destroyed: the same row.
      const row = w.row();
      w.git('checkout', '-q', '--', LIST);
      await abandon({ ...w.c, log: null }, S, 3, { submitted: true });
      expect(w.row()).toEqual(row);
      await expect(w.sign()).rejects.toThrow(/was abandoned/);
      w.merge();
      expect(() => validateReleaseFile(w.list(), 'staging', ACCOUNT, w.now)).not.toThrow();
      expect(w.log.uploads).toBe(0);
    });
    test('not before 24 hours, not without asking the log, not while it has the entry, not without an upload', async () => {
      const early = await stuck(23.999);
      await expect(abandon(early.c, S, undefined, { submitted: true })).rejects.toThrow(/it can be given up from 2027-03-02T11:00:00Z on, not before/);
      const w = await stuck();
      await expect(abandon(w.c, S)).rejects.toThrow(/can no longer be abandoned.*24 hours after the last upload: abandon --submitted/);
      await expect(abandon({ ...w.c, log: null }, S, undefined, { submitted: true })).rejects.toThrow(/needs --log-for-real/);
      const body = StandIn.body(fs.readFileSync(w.file('envelope-4.json'), 'utf8'), Buffer.from(PEM).toString('base64'));
      w.log.log(body);
      w.log.faults = { blind: true };
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/the log holds entry .*run sign/);
      w.log.faults = { hidden: true };
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/index holds entry/);
      w.log.faults = { hidden: true, index: { status: 503, body: {} } };
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/cannot be seen in the log's index/);
      expect([w.row().state, w.has('envelope-4.json'), w.has('abandoned-4')]).toEqual(['pending', true, false]);
      w.log.entries.clear();
      w.log.logUnder(key, w.manifest());
      w.log.faults = {};
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/STOP/);
      w.log.entries.clear();
      w.log.faults = { index: { status: 501, body: {} } };
      // A search without a whole answer proves nothing, though the lookup has answered.
      for (const index of [404, 405, 410, 501, 503].map((status) => ({ status, body: {} })).concat({ status: 200, body: Array.from({ length: 201 }, (_, i) => sha256Hex(Buffer.from([i]))) } as any)) {
        w.log.faults = { index };
        await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(/cannot be seen in the log's index/);
        expect(w.row().state).toBe('pending');
      }
      // The STOP above was for an entry of our key: no word passes over it.
      await expect(abandon(w.c, S, undefined, { submitted: true, indexDown: true })).rejects.toThrow(/cannot be seen in the log's index/);
      const u = await stuck();
      u.log.faults = { index: { status: 501, body: {} } };
      await abandon(u.c, S, undefined, { submitted: true, indexDown: true });
      expect(u.row()).toMatchObject({ state: 'abandoned', submitted: '2027-03-01T11:00:00Z', index_down: true });
      const v = await ready();
      await expect(abandon(v.c, S, undefined, { submitted: true })).rejects.toThrow(/no upload has started/);
    });
  });
  describe('--submitted, when more is wrong', () => {
    const stuck = async () => {
      const w = await ready();
      w.log.faults.submit = 'down';
      await expect(w.sign()).rejects.toThrow(NoAnswer);
      w.log.faults = {};
      return w;
    };
    const later = (w: World) => (w.now = new Date(NOW.getTime() + 24 * 3_600_000));
    test('the lookup is down for good: --lookup-down, after the same 24 hours, and only then', async () => {
      const w = await stuck();
      const give = (o = {}) => abandon(w.c, S, undefined, { submitted: true, ...o });
      w.log.faults = { lookup: 501 };
      await expect(give({ lookupDown: true })).rejects.toThrow(/not before/);
      later(w);
      const error = await give().catch((e: Error) => e.message);
      expect(error).toMatch(/cannot be asked for the entry \(first failed try: 2027-03-02T10:00:00Z\)/);
      expect(error).not.toMatch(/lookup-down/); // not for a short outage
      w.log.faults = { lookup: 400 }; // an answer: something is wrong with the question
      await expect(give({ lookupDown: true })).rejects.toThrow(/HTTP 400/);
      // The index still knows the entry: then it is recorded.
      const envelope = fs.readFileSync(w.file('envelope-4.json'), 'utf8');
      w.log.log(StandIn.body(envelope, Buffer.from(PEM).toString('base64')));
      w.log.faults = { lookup: 503 };
      const minutes = (n: number) => (w.now = new Date(w.now.getTime() + n * 60_000));
      minutes(29);
      await expect(give({ lookupDown: true })).rejects.toThrow(/cannot be asked for the entry/);
      minutes(1);
      await expect(give()).rejects.toThrow(/cannot be asked for the entry/);
      await expect(give({ lookupDown: true })).rejects.toThrow(/run sign/);
      // The word does not count while the lookup answers.
      w.log.faults = { blind: true };
      await expect(give({ lookupDown: true })).rejects.toThrow(/the log holds entry/);
      expect(w.row().state).toBe('pending');
      // An answer in between: the next outage counts from its own first failed try, which the medium knows.
      w.log.faults = { lookup: 503, index: { status: 503, body: {} } }; // the whole log
      await expect(give({ lookupDown: true, indexDown: true })).rejects.toThrow(/cannot be asked for the entry/);
      minutes(30);
      w.noFiles();
      await expect(give({ lookupDown: true })).rejects.toThrow(/cannot be seen in the log's index/);
      await give({ lookupDown: true, indexDown: true });
      expect(w.row()).toMatchObject({ state: 'abandoned', index_down: true, submitted: '2027-03-01T10:00:00Z', dsse_sig: JSON.parse(envelope).signatures[0].sig });
    });
    test('another signature of our key, and none of ours: only with --spend, and the row names it', async () => {
      const w = await stuck();
      const [second] = w.log.logUnder(key, w.manifest());
      later(w);
      await expect(w.sign({}, { spend: true })).rejects.toThrow(/STOP: .*abandon --submitted --spend/);
      // The one that was named counts, though the index now shows only another one.
      expect(w.log.entries.delete(second)).toBe(true);
      w.log.logUnder(key, w.manifest());
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(new RegExp(`STOP: .*${second}.*abandon --submitted --spend`));
      for (const o of [{ spend: true }, { indexDown: true }]) await expect(abandon(w.c, S, undefined, o)).rejects.toThrow(/go with abandon --submitted/);
      await abandon(w.c, S, undefined, { submitted: true, spend: true });
      expect(w.row()).toMatchObject({ state: 'abandoned', submitted: '2027-03-01T10:00:00Z', second_entry_id: second });
    });
    test('another signature that abandon found first: named before the word counts, and never forgotten', async () => {
      const w = await stuck();
      const [second] = w.log.logUnder(key, w.manifest());
      later(w);
      await expect(abandon(w.c, S, undefined, { submitted: true, spend: true })).rejects.toThrow(new RegExp(`STOP: .*${second}`));
      w.log.faults = { blind: true };
      await expect(abandon(w.c, S, undefined, { submitted: true })).rejects.toThrow(new RegExp(`STOP: .*${second}`));
      await abandon(w.c, S, undefined, { submitted: true, spend: true });
      expect(w.row()).toMatchObject({ state: 'abandoned', second_entry_id: second });
    });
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
    expect(() => openLog('prod', { state: 'pending' } as SignedRow)).toThrow(/a test never reaches the real log/);
  });
  test('no script, workflow or test gives the flag: only manifest.ts reads it', () => {
    const files = execFileSync('git', ['-C', ROOT, 'grep', '-l', '--untracked', '-e', '--log-for-real', '-e', "'log-for-real'", '--', ':!*.md'], { encoding: 'utf8' }).trim().split('\n').sort();
    expect(files).toEqual(['scripts/vault/manifest.ts', 'scripts/vault/public-log.ts', 'scripts/vault/sign-manifest.ts', 'test/sign-manifest.test.ts']);
    const uses = execFileSync('git', ['-C', ROOT, 'grep', '-h', '--untracked', 'openLog(', '--', 'scripts', 'lib'], { encoding: 'utf8' }).trim().split('\n').map((l) => l.trim());
    expect(uses).toEqual(["log: flags['log-for-real'] === true ? (row) => openLog(c.channel, row) : null,", 'export function openLog(channel: Channel, row: SignedRow | null): PublicLog {']);
  });
  test('staging\'s flow without the log: only when asked for, and only before the first row', () => {
    const none = { channel: 'staging' } as ReleaseFile;
    const row = { channel: 'staging', signed: [{}] } as unknown as ReleaseFile;
    const never = () => { throw new Error('asked'); };
    expect(unlogged('staging', { unlogged: true }, none, () => none)).toBe(true);
    // Without the word: the record's way, which finds no approval.
    for (const f of [{}, { backup: '/x' }]) expect(unlogged('staging', f, none, never)).toBe(false);
    expect(() => unlogged('staging', { unlogged: true }, row, never)).toThrow(/has an intent row/);
    expect(() => unlogged('staging', { unlogged: true }, none, () => row)).toThrow(/has an intent row/);
    expect(() => unlogged('staging', { unlogged: 'x' }, none, never)).toThrow(/takes no value/);
    expect(() => unlogged('prod', { unlogged: true }, { channel: 'prod' } as ReleaseFile, never)).toThrow(/only for staging/);
    for (const f of ['backup', 'log-for-real', 'spend', 'offline', 'served-sig', 'envelope-sig', 'serial', 'submitted', 'lookup-down', 'index-down', 'failed-release']) {
      expect(() => unlogged('staging', { unlogged: true, [f]: true }, none, never)).toThrow(/do not go together/);
    }
  });
  test('the command itself: in a repository that is not GitHub\'s, nothing starts a tool', async () => {
    const w = await World.make();
    for (const p of ['lib', 'scripts/vault', 'scripts/release-log', 'lambda/shared', 'package.json', 'tsconfig.json']) fs.cpSync(path.join(ROOT, p), path.join(w.root, p), { recursive: true, filter: (f) => !/\.(js|d\.ts)$/.test(f) });
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(w.root, 'node_modules'));
    const tool = path.join(w.home, 'bin');
    fs.mkdirSync(tool);
    for (const n of ['vaultctl', 'aws']) fs.writeFileSync(path.join(tool, n), `#!/bin/sh\necho ${n} >> '${w.calls}'\nexit 1\n`, { mode: 0o755 });
    const cli = (...args: string[]) => {
      const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/ts-node/dist/bin.js'), '--transpile-only', '--prefer-ts-exts', 'scripts/vault/manifest.ts', ...args], {
        cwd: w.root, encoding: 'utf8', env: { ...process.env, PATH: `${tool}:${process.env.PATH}`, VAULTCTL: path.join(tool, 'vaultctl') } });
      return `${r.status} ${r.stderr}`;
    };
    const elsewhere = /^1 error: origin is \.\.\/origin.git: only https:\/\/github.com/;
    expect(cli('sign', '--channel', 'staging')).toMatch(elsewhere);
    expect(cli('sign', '--channel', 'staging', '--backup', w.backup, '--log-for-real')).toMatch(elsewhere);
    expect(cli('sign', '--channel', 'staging', '--unlogged')).toMatch(elsewhere);
    expect(cli('sign', '--channel', 'staging', '--unlogged', '--backup', w.backup)).toMatch(/do not go together/);
    expect(cli('status', '--channel', 'staging')).toMatch(/^0 /);
    expect(w.made()).toEqual([]);
  });
  test('a redirect is not followed', async () => {
    const { createServer } = await import('node:http');
    let followed = false;
    const connection: unknown[] = [];
    const s = createServer((q, r) => {
      if (q.url === '/there') followed = true;
      connection.push(q.headers.connection);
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
    expect(connection).toEqual(['close', 'close']); // no connection is kept, to be found closed later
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
    // The ID's two forms, in either case; without a tree ID, the checkpoint names the shard.
    for (const x of [id.slice(16), id.toUpperCase(), id.slice(16).toUpperCase()]) expect(rekorEntry(x, e).id).toBe(id);
    for (const x of [id.slice(1), `0${id}`, `${id.slice(0, -1)}x`]) expect(() => rekorEntry(x, e)).toThrow(/64 or 80 hex/);
    expect(() => rekorEntry(id.slice(16), { ...e, verification: { ...e.verification, inclusionProof: { ...e.verification.inclusionProof, checkpoint: 'x\n' } } })).toThrow(/names the shard/);
    // The last second that RFC 3339 can say; and the file reads back.
    expect(edited((x) => (x.integratedTime = 253_402_300_800))).toThrow(/after the year 9999/);
    expect(edited((x) => (x.integratedTime = 253_402_300_799))).not.toThrow();
    expect(readEntryFile(entryFile(rekorEntry(id, e)))).toEqual(rekorEntry(id, e));
  });

  test('whose an entry is: ours exactly; (r, n − s) of ours is a repeat, another signature of our key is a second one', async () => {
    const w = await World.make();
    const m = Buffer.from('m');
    const [, e] = w.log.logUnder(key, m);
    const body = JSON.parse(Buffer.from(e.body, 'base64').toString());
    const mine = body.spec.signatures[0].signature as string;
    const ours = { sig: mine, sha256: body.spec.envelopeHash.value as string };
    const whose = (f: (b: any) => void, of: typeof ours | null = ours) => {
      const b = structuredClone(body);
      f(b);
      return whoseEntry({ body: Buffer.from(JSON.stringify(b)).toString('base64') }, sha256Hex(m), SPKI, of);
    };
    expect(whose(() => undefined)).toBe('ours');
    expect(whose(() => undefined, null)).toBe('second');
    expect(whose((b) => (b.spec.signatures[0].signature = sign('sha256', pae(m), key).toString('base64')))).toBe('second');
    const der = Buffer.from(mine, 'base64');
    der[der.length - 1] ^= 1; // the same r
    expect(whose((b) => (b.spec.signatures[0].signature = der.toString('base64')))).toBe('copy');
    // Our signature in another envelope file, or under a certificate for our key.
    expect(whose((b) => (b.spec.envelopeHash.value = '0'.repeat(64)))).toBe('copy');
    expect(whose((b) => (b.spec.signatures[0].verifier = Buffer.from(certificate()).toString('base64')))).toBe('copy');
    expect(whose((b) => (b.spec.signatures[0].verifier = Buffer.from(certificate()).toString('base64')), null)).toBe('second');
    expect(whose((b) => b.spec.signatures.push(b.spec.signatures[0]))).toBe('copy');
    expect(whose((b) => (b.apiVersion = '0.0.2'))).toBe('copy');
    expect(whose((b) => (b.kind = 'intoto'))).toBe('other');
    expect(whose((b) => (b.spec.payloadHash.value = '0'.repeat(64)))).toBe('other');
    expect(whose((b) => (b.spec.signatures[0].verifier = 'x'))).toBe('other');
  });
});

