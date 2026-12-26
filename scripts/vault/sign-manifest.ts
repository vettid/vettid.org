/**
 * From a manifest's intent to its recorded proof (VAULT-RELEASES §7.1
 * "Signing"), for a channel whose record has begun: production always,
 * staging from its first row on. manifest.ts is the command line.
 *
 *   intent    steps 1–2: render, check, and add the serial's `pending` row
 *   sign      steps 3–8: the approval on origin/master, the two signatures,
 *             the timestamp, the log entry, the offline check, the row and
 *             the served document
 *   publish   the publication's list and served file (§10.1 step 10)
 *   unserve, abandon   a serial that is spent
 *
 * Each step's output is a file under local/vault/<channel>/, written whole
 * or not at all and before the next step starts. A step whose file exists is
 * checked again, never made again: nothing that was kept is signed, stamped
 * or uploaded twice. (A signer killed before its file is whole, or a
 * timestamp whose answer is lost, is asked again: neither result was used
 * or published.) A file missing before one that exists stops the run.
 *
 * Before the upload the same files are copied to the backup medium: once the
 * log has the entry, the row needs a `sig` that must not be lost. A run that
 * finds a file missing here takes it back from there, checked. What is
 * destroyed here (`sig`) is destroyed there too, or the owner is told to.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { accessSync, closeSync, constants, existsSync, fsyncSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, statfsSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { basename, dirname, extname, join, sep } from 'node:path';
import { LABEL, keyId } from '../../lambda/shared/manifest';
import type { Acknowledged } from '../../lib/vault/acknowledged-commits';
import { checkChannel, servedManifest, signProblems } from '../../lib/vault/manifest-check';
import {
  Channel,
  RECORD_LIMITS,
  RELEASE_ROOT_DIRS,
  RELEASE_TLOG_URLS,
  ReleaseFile,
  ReleasePatch,
  SERVED_PATHS,
  SignedRow,
  applyReleasePatch,
  isUnpublished,
  notesToSwitch,
  parseReleaseList,
  releaseFilePath,
  renderRow,
  sha256Hex,
  validateReleaseFile,
} from '../../lib/vault/release-list';
import { at, envelopeVerifies, paeOf, parseStrict, servedRowProblems } from '../../lib/vault/release-record';
import {
  Completion,
  MAX_TIMESTAMP,
  Ours,
  RekorEntry,
  bundleOf,
  checkpointTree,
  completionOf,
  documentTooLarge,
  entryFile,
  envelopeSig,
  evidenceGood,
  listText,
  listWithRow,
  oursOf,
  readEntryFile,
  rowKey,
  seconds,
  spends,
  unloggedSig,
  whoseEntry,
  withTlog,
} from '../../lib/vault/sign-step';
import { LogRefused, NoAnswer, NoIndex, PublicLog, SwitchedOff } from './public-log';
import { NamedBytes, blob, blobId, checkRecord, git, isBlob, rootFiles, runGo, verifyTlogs } from './release-record';

/** `vaultctl manifest` (vettid-vault), the one place that signs. */
export interface Signer {
  /** Renders the list's manifest, checks it after `previous`, and checks that it may be logged (`digest -envelope`): its canonical bytes. */
  render(listFile: string, serial: number, issuedAt: string, previous: string | null, out: string): void;
  /** Writes the served document without `tlog`, signed under `spki`. */
  sign(manifest: string, spki: string, out: string): void;
  /** Writes the DSSE envelope, signed under `spki`. */
  signEnvelope(manifest: string, spki: string, out: string): void;
}

export interface SignContext {
  readonly root: string;
  readonly channel: Channel;
  readonly account: string;
  /** The pinned manifest keys (SPKI, base64), and those that left the pins. */
  readonly manifestKeys: readonly string[];
  readonly retiredKeys: readonly string[];
  readonly acknowledged?: Acknowledged;
  /** local/vault/<channel>. */
  readonly work: string;
  readonly signer: Signer;
  /** The public log for the approved row, or null: then nothing is signed either. */
  readonly log: ((row: SignedRow) => PublicLog) | null;
  /** The backup medium's folder (steps 6 and 8), off this machine's disk. */
  readonly backup?: string;
  /** Paths that must be as on origin/master: what decides, and what it is decided with. */
  readonly tools: readonly string[];
  readonly now: () => Date;
  readonly say: (line: string) => void;
  /** The vault data bucket, for the messages. */
  readonly bucket?: string;
  /** The repository whose `master` approves; the tests have one of their own. */
  readonly origin?: readonly string[];
  /** Why the backup folder does not outlast this machine's disk, or null. The tests' folders are all on one disk. */
  readonly onThisMachine?: (backup: string, work: string) => string | null;
  readonly go?: typeof runGo;
}

// ---- files -------------------------------------------------------------------------

type Step = 'manifest' | 'unlogged' | 'envelope' | 'timestamp' | 'submitted' | 'entry' | 'served' | 'row' | 'abandoned';
const NAMES: Record<Step, (serial: number) => string> = {
  manifest: (s) => `manifest-${s}.bin`,
  unlogged: (s) => `unlogged-${s}.json`,
  envelope: (s) => `envelope-${s}.json`,
  timestamp: (s) => `timestamp-${s}.tsr`,
  submitted: (s) => `submitted-${s}`,
  entry: (s) => `entry-${s}.json`,
  served: (s) => `served-${s}.json`,
  row: (s) => `row-${s}.json`,
  abandoned: (s) => `abandoned-${s}`,
};
const ORDER = ['manifest', 'unlogged', 'envelope', 'timestamp', 'submitted', 'entry'] as const;
const DONE: Record<(typeof ORDER)[number] | 'served' | 'row', string> = {
  manifest: 'rendered', unlogged: 'served signature made', envelope: 'envelope signed', timestamp: 'time stamped',
  submitted: 'upload started', entry: 'entry in the log', served: 'checked offline, served document written', row: 'row completed',
};
const file = (c: SignContext, step: Step, serial: number) => join(c.work, NAMES[step](serial));
const has = (c: SignContext, step: Step, serial: number) => existsSync(file(c, step, serial));
/** The step's file on the backup medium. */
const copyName = (c: SignContext, step: Step, serial: number) => `vettid-${c.channel}-${NAMES[step](serial)}`;
const copy = (c: SignContext, step: Step, serial: number) => join(c.backup!, copyName(c, step, serial));
const hasCopy = (c: SignContext, step: Step, serial: number) => !!c.backup && existsSync(copy(c, step, serial));
/** Here or on the medium. */
const either = (c: SignContext, step: Step, serial: number): Buffer | null =>
  (has(c, step, serial) ? readFileSync(file(c, step, serial)) : hasCopy(c, step, serial) ? readFileSync(copy(c, step, serial)) : null);
/** True once an upload may have been made, as this machine or the medium knows. */
const started = (c: SignContext, serial: number) => has(c, 'submitted', serial) || hasCopy(c, 'submitted', serial);

/** What has been done for a serial on this machine. */
export function standing(c: Pick<SignContext, 'work'>, serial: number): string {
  if (has(c as SignContext, 'abandoned', serial)) return `serial ${serial}: abandoned here`;
  const done = (Object.keys(DONE) as (keyof typeof DONE)[]).filter((s) => has(c as SignContext, s, serial)).map((s) => DONE[s]);
  return `serial ${serial}: ${done.length ? done.join(', ') : 'nothing done here yet'}`;
}

function sync(path: string): void {
  const fd = openSync(path, 'r');
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** Writes a new file, whole and synced, readable by its owner alone; an existing one is refused. */
function writeNew(path: string, bytes: Buffer | string): void {
  const tmp = `${path}.part`;
  rmSync(tmp, { force: true });
  writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' });
  sync(tmp);
  linkSync(tmp, path);
  rmSync(tmp);
  sync(dirname(path));
}

/** Replaces a file of the working tree. */
function replace(path: string, bytes: Buffer | string): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, bytes);
  sync(tmp);
  renameSync(tmp, path);
}

/**
 * One run at a time in a channel's folder and on the backup medium, which
 * two checkouts may share: two would sign twice.
 */
async function locked<T>(c: SignContext, run: () => T | Promise<T>): Promise<T> {
  mkdirSync(c.work, { recursive: true, mode: 0o700 });
  const held: string[] = [];
  try {
    for (const path of [join(c.work, 'sign.lock'), ...(backupProblem(c) ? [] : [join(c.backup!, `vettid-${c.channel}-sign.lock`)])]) {
      take(path);
      held.push(path);
    }
    return await run();
  } finally {
    for (const path of held) rmSync(path, { force: true });
  }
}
const ME = () => JSON.stringify({ host: hostname(), pid: process.pid });

/** Takes a lock file. One whose process has ended on this machine is replaced, by one run only: under a lock of its own, and after a second look. */
function take(path: string): void {
  const mine = () => {
    try {
      writeFileSync(path, ME(), { flag: 'wx', mode: 0o600 });
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      return false;
    }
  };
  if (mine()) return;
  const guard = `${path}.stale`;
  const busy = () => new Error(`another run is at work (${path}: ${existsSync(path) ? readFileSync(path, 'utf8') : 'just ended'}); if there is none, delete that file${existsSync(guard) ? ` and ${guard}` : ''}`);
  if (!ended(path)) throw busy();
  try {
    writeFileSync(guard, ME(), { flag: 'wx', mode: 0o600 });
  } catch {
    throw busy();
  }
  try {
    if (!ended(path)) throw busy();
    rmSync(path);
    if (!mine()) throw busy();
  } finally {
    rmSync(guard, { force: true });
  }
}
/** True if a lock's process ran on this machine and is gone. */
function ended(path: string): boolean {
  try {
    const { host, pid } = JSON.parse(readFileSync(path, 'utf8')) as { host?: unknown; pid?: unknown };
    if (host !== hostname() || !Number.isSafeInteger(pid) || (pid as number) < 1) return false;
    process.kill(pid as number, 0);
    return false;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ESRCH';
  }
}

// ---- origin/master -----------------------------------------------------------------

interface Master {
  commit: string;
  listBytes: Buffer;
  list: ReleaseFile;
  served: Buffer | null;
  roots: NamedBytes[];
}

/** Where the owner approves. */
export const ORIGINS = ['https://github.com/vettid/vettid.org.git', 'https://github.com/vettid/vettid.org', 'git@github.com:vettid/vettid.org.git', 'ssh://git@github.com/vettid/vettid.org.git'];

const MASTER = 'refs/remotes/origin/master';
/** Fetches `master` of the repository that approves, whatever git's configuration makes of `origin`; its commit. */
export function fetchMaster(c: Pick<SignContext, 'root' | 'origin' | 'say'>): string {
  const effective = (name: string) => git(c.root, ['ls-remote', '--get-url', name]).toString().trim();
  const url = effective('origin');
  // The URL is given to the fetch, and rewritten (`insteadOf`) once more there.
  if (!(c.origin ?? ORIGINS).includes(url) || effective(url) !== url) throw new Error(`origin is ${url}${effective(url) === url ? '' : `, which git rewrites to ${effective(url)}`}: only ${(c.origin ?? ORIGINS)[0]} approves a manifest`);
  try {
    git(c.root, ['fetch', '--quiet', '--no-tags', url, `+refs/heads/master:${MASTER}`]);
  } catch (e) {
    throw new Error(`origin/master could not be fetched from ${url}: ${String((e as { stderr?: Buffer }).stderr ?? (e as Error).message).trim()}`);
  }
  const commit = git(c.root, ['rev-parse', '--verify', `${MASTER}^{commit}`]).toString().trim();
  c.say(`master of ${url} is at ${commit.slice(0, 12)}`);
  return commit;
}

/** The tools' files that are not, byte for byte, the commit's. git's index is not asked: it can be told to look away, and it leaves out ignored files, which node and Go load all the same. */
function changedTools(c: SignContext, commit: string): string[] {
  if (!c.tools.length) return [];
  const tree = new Map(git(c.root, ['ls-tree', '-r', '-z', commit, '--', ...c.tools]).toString('utf8').split('\0').filter(Boolean).map((l) => {
    const [meta, path] = l.split('\t');
    return [path, meta.split(' ')[2]] as const;
  }));
  const out = [...tree].filter(([path, id]) => {
    const full = join(c.root, path);
    return !lstatSync(full, { throwIfNoEntry: false })?.isFile() || blobId(readFileSync(full)) !== id;
  }).map(([path]) => path);
  const walk = (path: string): void => {
    const is = lstatSync(join(c.root, path), { throwIfNoEntry: false });
    if (is?.isDirectory()) for (const f of readdirSync(join(c.root, path))) walk(`${path}/${f}`);
    else if (is && !tree.has(path)) out.push(path);
  };
  for (const t of c.tools) {
    walk(t);
    // Beside a single file, what node could load in its place.
    if (tree.has(t)) for (const x of ['.js', '.json', '.node']) walk(`${t.slice(0, -extname(t).length)}${x}`);
  }
  return out;
}

/** Fetches origin/master and reads the record from it, never from the working tree. */
function master(c: SignContext): Master {
  const commit = fetchMaster(c);
  const changed = changedTools(c, commit);
  if (changed.length) {
    throw new Error(`these files are not as on origin/master (${commit.slice(0, 12)}), so what they check is not what was approved: ${changed.join(', ')}`
      + (changed.some((f) => /\.(js|d\.ts)$/.test(f)) ? '\n  (.js and .d.ts files are what `npm run build` leaves: sign from a checkout that was not built)' : ''));
  }
  const fileAt = (path: string) => {
    const [mode, , id] = git(c.root, ['ls-tree', commit, '--', path]).toString().split(/\s/);
    return mode && isBlob(mode) ? blob(c.root, id) : null;
  };
  const listBytes = fileAt(listPath(c));
  if (!listBytes) throw new Error(`origin/master has no ${listPath(c)}`);
  const list = validateReleaseFile(parseReleaseList(listBytes.toString('utf8'), c.channel), c.channel, c.account, c.now());
  const roots = rootFiles(c.root, commit, c.channel).map((f) => {
    if (!isBlob(f.mode)) throw new Error(`${f.path} on origin/master is not a regular file`);
    return { name: f.path, bytes: blob(c.root, f.id) };
  });
  return { commit, listBytes, list, served: fileAt(SERVED_PATHS[c.channel]), roots };
}

const listPath = (c: Pick<SignContext, 'channel'>) => releaseFilePath('', c.channel).replace(/^\//, '');
const listFile = (c: SignContext) => join(c.root, listPath(c));
const openRow = (list: ReleaseFile) => (list.signed ?? []).find(isUnpublished);

/** True if this channel's manifests go through the record: production's always (its cutover serial is 1), staging's from the first row on. */
export const throughRecord = (list: Pick<ReleaseFile, 'channel' | 'signed'>) => list.channel === 'prod' || !!list.signed?.length;

/** The options that only the record's steps have. */
const RECORD_FLAGS = ['backup', 'log-for-real', 'spend', 'offline', 'served-sig', 'envelope-sig', 'serial', 'submitted', 'lookup-down', 'index-down', 'failed-release'];
/**
 * True for staging's flow without the log, which has to be asked for
 * (`--unlogged`) and ends with the first intent row, here or on
 * origin/master. Anything else goes through the record, or stops here,
 * before a tool or a key is used.
 */
export function unlogged(channel: Channel, flags: Readonly<Record<string, unknown>>, here: ReleaseFile, there: () => ReleaseFile): boolean {
  if (flags.unlogged === undefined) return false;
  if (flags.unlogged !== true) throw new Error('--unlogged takes no value');
  if (channel !== 'staging') throw new Error('--unlogged is only for staging: every production manifest goes through the log');
  const mixed = RECORD_FLAGS.filter((f) => flags[f] !== undefined);
  if (mixed.length) throw new Error(`--unlogged and --${mixed[0]} do not go together: one is for the flow without the log, the other for the one through it`);
  if (throughRecord(here) || throughRecord(there())) throw new Error('staging has an intent row: from the first one on, nothing is signed, uploaded or published without the log (VAULT-RELEASES §7.1 "Cutover, per channel")');
  return true;
}

interface Approved extends Master {
  row: SignedRow;
  manifest: Buffer;
  spki: string;
}

/** Step 3: the row on origin/master, `pending`, and the bytes it approves. */
function approved(c: SignContext): Approved {
  const m = master(c);
  const row = openRow(m.list);
  if (row?.state !== 'pending') {
    throw new Error(row
      ? `serial ${row.serial} is recorded as logged on origin/master: nothing is left to sign (next: publish it, or unserve it)`
      : `origin/master has no pending row: the owner has approved nothing to sign (add one with \`intent\`, and have it merged${throughRecord(m.list) ? '' : '; staging before its cutover: --unlogged'})`);
  }
  if (either(c, 'abandoned', row.serial)) throw new Error(`serial ${row.serial} was abandoned (this machine or the medium says so) and is spent: merge the pull request that marks its row`);
  const manifest = renderRow(m.list, row, c.account, c.now());
  if (sha256Hex(manifest) !== row.manifest_sha256) throw new Error(`serial ${row.serial}: the approved manifest_sha256 ${row.manifest_sha256} is not that of the bytes origin/master renders (${sha256Hex(manifest)})`);
  // These may turn with time alone, so once the upload has started they no longer hold up the record of it.
  if (!started(c, row.serial)) {
    const prev = m.served ? servedManifest(m.served) : null;
    const problems = signProblems(applyReleasePatch(m.list, row.release_patch), row.serial, row.issued_at, prev, c.now());
    if (problems.length) throw new Error(`refusing to sign:\n  ${problems.join('\n  ')}`);
  }
  return { ...m, row, manifest, spki: rowKey(row, c.manifestKeys) };
}

/** Step 3 again, right before a signature or the upload: still the same row. */
function stillApproved(c: SignContext, a: Approved): void {
  const b = approved(c);
  if (b.row.serial !== a.row.serial || b.row.key_id !== a.row.key_id || b.row.manifest_sha256 !== a.row.manifest_sha256) throw new Error('the pending row on origin/master is no longer the one this run began with: run it again');
}

// ---- checks before anything is signed ----------------------------------------------

/** Each root must list the channel's log with a key valid now: a root that would refuse the entry is found before the serial is spent. */
function rootProblems(c: SignContext, roots: readonly NamedBytes[]): string[] {
  if (!roots.length) return [`${RELEASE_ROOT_DIRS[c.channel]} on origin/master holds no TrustedRoot`];
  const now = c.now().getTime();
  return roots.flatMap((r) => {
    let logs: { baseUrl?: string; publicKey?: { validFor?: { start?: string; end?: string } } }[];
    try {
      logs = (JSON.parse(r.bytes.toString('utf8')) as { tlogs?: typeof logs }).tlogs ?? [];
    } catch {
      return [`${r.name} is not JSON`];
    }
    const valid = logs.some(({ baseUrl, publicKey }) => baseUrl === RELEASE_TLOG_URLS[c.channel]
      && Date.parse(publicKey?.validFor?.start ?? '') <= now && (publicKey?.validFor?.end === undefined || Date.parse(publicKey.validFor.end) > now));
    return valid ? [] : [`${r.name} lists no key of ${RELEASE_TLOG_URLS[c.channel]} that is valid now`];
  });
}

/** tmpfs and ramfs (Linux): gone when the machine stops. */
const MEMORY = [0x01021994, 0x858458f6];
export function onThisMachine(backup: string, work: string, fsType = (path: string) => statfsSync(path).type): string | null {
  if (MEMORY.includes(fsType(backup) >>> 0)) return `the backup folder ${backup} is in this machine's memory: it must be on a medium of its own`;
  return statSync(backup).dev === statSync(work).dev ? `the backup folder ${backup} is on the same disk as ${work}: it must be off this machine's disk` : null;
}

function backupProblem(c: SignContext): string | null {
  if (!c.backup) return 'no backup folder is given (--backup, or VAULT_MANIFEST_BACKUP): sig must have a second copy before the upload, and until it is published';
  try {
    if (!statSync(c.backup).isDirectory()) return `${c.backup} is not a folder`;
    accessSync(c.backup, constants.W_OK);
  } catch (e) {
    return `the backup folder: ${(e as Error).message}`;
  }
  const inside = (dir: string) => `${realpathSync(c.backup!)}${sep}`.startsWith(`${realpathSync(dir)}${sep}`);
  if (inside(c.root) || inside(c.work)) return `the backup folder ${c.backup} is inside this repository`;
  return (c.onThisMachine ?? onThisMachine)(c.backup, c.work);
}

/** An intent's start, on the machine and on the medium. Two intents of a serial may be open at once until one is merged, so it is named by the bytes too. */
const startNames = (c: SignContext, row: Pick<SignedRow, 'serial' | 'manifest_sha256'>) => {
  const name = `start-${row.serial}-${row.manifest_sha256.slice(0, 16)}.json`;
  return { here: join(c.work, name), there: join(c.backup!, `vettid-${c.channel}-${name}`) };
};

/**
 * A serial has one medium: `intent` leaves the serial's start there and
 * here, with a number of its own. Any other medium knows nothing of what was
 * signed or uploaded, so it is refused, not started. Returns the start; null
 * where no medium is at hand, which each command judges by itself.
 */
function ownMedium(c: SignContext, row: SignedRow): Buffer | null {
  if (backupProblem(c)) return null;
  const { here, there } = startNames(c, row);
  const other = (why: string) => new Error(`the medium ${c.backup} is not the one that serial ${row.serial} was started on (${why}). Give that one (--backup); a serial never gets a second medium`);
  if (!existsSync(there)) throw other(`it has no ${basename(there)}`);
  const bytes = readFileSync(there);
  if (existsSync(here) && !readFileSync(here).equals(bytes)) throw other("its start is not this machine's");
  if (!bytes.toString('utf8').includes(`"manifest_sha256":"${row.manifest_sha256}"`)) throw other('its start is of another manifest');
  return bytes;
}

// ---- the backup medium -------------------------------------------------------------

/** Writes a file on the medium, synced and read back. Not by a hard link: a removable medium may have none. */
function writeCopy(path: string, bytes: Buffer): void {
  const tmp = `${path}.part`;
  rmSync(tmp, { force: true });
  writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' });
  sync(tmp);
  renameSync(tmp, path);
  sync(dirname(path));
  if (!readFileSync(path).equals(bytes)) throw new Error(`the backup ${path} reads back as something else`);
}

/** Copies the steps' files to the medium. Throws unless it holds them all. */
function mirror(c: SignContext, serial: number, steps: readonly Step[]): void {
  for (const x of steps) {
    const bytes = readFileSync(file(c, x, serial));
    if (!hasCopy(c, x, serial)) writeCopy(copy(c, x, serial), bytes);
    if (!readFileSync(copy(c, x, serial)).equals(bytes)) throw new Error(`the backup ${copy(c, x, serial)} is not ${file(c, x, serial)}`);
  }
}

/** The `submitted` marker: when the first and the last upload started, and the log's shard at the first; and what later runs have to know. */
interface Marker {
  readonly first: string;
  readonly last: string;
  readonly shard: string;
  /** The last search for another signature of our key got no answer, and the owner went on. */
  readonly index_down?: true;
  /** Another signature of our key that a run has stopped for and named: its entry's ID. Never taken out: an entry stays in the log. */
  readonly second?: string;
  /** Since when the log could not be asked for our entry. */
  readonly lookup_failed?: string;
}
function readMarker(bytes: Buffer): Marker {
  try {
    const m = parseStrict(bytes.toString('utf8'), 'the marker') as Marker;
    if ([m.first, m.last, ...(m.lookup_failed === undefined ? [] : [m.lookup_failed])].every((t) => seconds(Date.parse(t)) === t) && [undefined, true].includes(m.index_down) && /^[0-9a-f]{16}$/.test(m.shard)) return m;
  } catch {
    // said below
  }
  throw new Error('the submitted marker cannot be read: an upload may have been made, so do not delete it; tell the owner');
}
/** The marker, of the medium and of here the one with the later upload, the medium's if both have the same; null before the first upload. */
function marker(c: SignContext, serial: number): Marker | null {
  const found = [hasCopy(c, 'submitted', serial) && copy(c, 'submitted', serial), has(c, 'submitted', serial) && file(c, 'submitted', serial)]
    .filter((x) => x !== false).map((x) => readMarker(readFileSync(x)));
  if (found.some((m) => m.first !== found[0].first || m.shard !== found[0].shard)) throw new Error("this machine's and the medium's submitted markers are of different uploads: stop, and find out which was made");
  return found.reduce<Marker | null>((x, y) => (x && x.last >= y.last ? x : y), null);
}
/** The medium first: what this machine knows, it knows too. */
function writeMarker(c: SignContext, serial: number, m: Marker): void {
  const bytes = Buffer.from(`${JSON.stringify(m)}\n`);
  writeCopy(copy(c, 'submitted', serial), bytes);
  replace(file(c, 'submitted', serial), bytes);
  sync(c.work);
}

/** A row's completion as a file holds it: of this manifest and key, and of the form the record takes. */
function readCompletion(c: SignContext, m: Pick<Master, 'list'>, row: SignedRow, manifest: Buffer, spki: string, bytes: Buffer): Completion {
  const done = parseStrict(bytes.toString('utf8'), 'the completed row') as Completion;
  validateReleaseFile(parseReleaseList(listWithRow(m.list, row.serial, { state: 'logged', ...done }), c.channel), c.channel, c.account, c.now());
  if (!envelopeVerifies(manifest, done.dsse_sig, spki)) throw new Error("its dsse_sig is not the row's key's signature over this manifest");
  return done;
}

/** Brings back what this machine lost and the medium holds, each file checked as if it had just been made. Two different files of one step stop everything. */
function restore(c: SignContext, a: Approved): void {
  const { row, manifest, spki } = a;
  const s = row.serial;
  const start = ownMedium(c, row);
  if (start && !existsSync(startNames(c, row).here)) writeNew(startNames(c, row).here, start);
  const ours = () => {
    const envelope = readFileSync(file(c, 'envelope', s));
    return oursOf(envelope, envelopeSig(envelope, manifest, spki));
  };
  const check: Record<(typeof ORDER)[number] | 'row', (b: Buffer) => void> = {
    manifest: (b) => {
      if (!b.equals(manifest)) throw new Error('it holds other bytes than those approved on origin/master');
    },
    unlogged: (b) => void unloggedSig(b, manifest, spki),
    envelope: (b) => void envelopeSig(b, manifest, spki),
    // After the upload a root may no longer take it: step 7 decides about that.
    timestamp: (b) => void timestampTime(c, b, ours().sig, a.roots, started(c, s)),
    submitted: (b) => void readMarker(b),
    entry: (b) => {
      if (whoseEntry(readEntryFile(b.toString('utf8')), row.manifest_sha256, spki, ours()) !== 'ours') throw new Error('it is the entry of another envelope');
    },
    row: (b) => void readCompletion(c, a, row, manifest, spki, b),
  };
  // An unserved row is all there is: what it was made from may be destroyed already.
  const steps = hasCopy(c, 'row', s) ? (['row', ...ORDER] as const) : ORDER;
  for (const x of steps) {
    if (!hasCopy(c, x, s)) continue;
    const from = copy(c, x, s);
    const bytes = readFileSync(from);
    if (has(c, x, s)) {
      if (x === 'submitted') {
        const last = marker(c, s)!;
        if (!readFileSync(file(c, x, s)).equals(bytes)) writeMarker(c, s, last);
      } else if (!readFileSync(file(c, x, s)).equals(bytes)) throw new Error(`the backup ${from} is not ${file(c, x, s)}: stop, and find out which was used`);
      continue;
    }
    try {
      check[x](bytes);
    } catch (e) {
      throw new Error(`${file(c, x, s)} is missing, and its backup ${from} is not taken: ${(e as Error).message}`);
    }
    writeNew(file(c, x, s), bytes);
    c.say(`${NAMES[x](s)} was missing: brought back from ${from}`);
    if (x === 'row' && (JSON.parse(bytes.toString('utf8')) as Completion).unserved) return;
  }
}

/** The timestamp, if its file is lost here and on the medium but a served document still holds it. */
function stampFromServed(c: SignContext, a: Approved): void {
  const s = a.row.serial;
  if (has(c, 'timestamp', s) || !has(c, 'envelope', s)) return;
  const sig = envelopeSig(readFileSync(file(c, 'envelope', s)), a.manifest, a.spki);
  for (const from of [file(c, 'served', s), ...(c.backup ? [copy(c, 'served', s)] : [])]) {
    if (!existsSync(from)) continue;
    let token: Buffer;
    try {
      token = Buffer.from(servedTimestamp(readFileSync(from)) ?? '', 'base64');
      timestampTime(c, token, sig, a.roots, true);
    } catch (e) {
      c.say(`the timestamp in ${from} is not taken: ${(e as Error).message}`);
      continue;
    }
    // A failed write is no lost timestamp: it stops the run.
    writeNew(file(c, 'timestamp', s), token);
    c.say(`${NAMES.timestamp(s)} was missing: taken from ${from}`);
    return;
  }
}
/** The timestamp (base64) in a served document's `tlog`, or null. */
function servedTimestamp(doc: Buffer): string | null {
  const bundle = JSON.parse(Buffer.from((JSON.parse(doc.toString('utf8')) as { tlog?: string }).tlog ?? '', 'base64').toString('utf8') || '{}') as unknown;
  const token = at(bundle, 'verificationMaterial', 'timestampVerificationData', 'rfc3161Timestamps', 0, 'signedTimestamp');
  return typeof token === 'string' && token ? token : null;
}

/** Destroys the steps' files, here and on the medium; without the medium, says what the owner has to destroy. */
function destroy(c: SignContext, serial: number, steps: readonly Step[]): void {
  const left = (dir: string, name: string) => readdirSync(dir).filter((f) => f === name || f === `${name}.part` || f.startsWith(`.${name}.tmp-`)).map((f) => join(dir, f));
  for (const f of steps.flatMap((x) => left(c.work, NAMES[x](serial)))) rmSync(f);
  const copies = steps.map((x) => copyName(c, x, serial));
  if (backupProblem(c)) {
    c.say(`THE OWNER HAS TO DO THIS: the backup medium is not at hand, and what it holds of serial ${serial} is not destroyed. Delete there: ${copies.join(', ')}`);
    return;
  }
  for (const f of copies.flatMap((n) => left(c.backup!, n))) rmSync(f);
  sync(c.backup!);
  c.say(`destroyed here and in ${c.backup}, where they were: ${copies.join(', ')}. Any other copy is the owner's to destroy.`);
}

/** vaultctl renders the patched list too, checks it after the served manifest, and that the log would take it: both renders must agree byte for byte. */
function renderBoth(c: SignContext, list: ReleaseFile, row: Pick<SignedRow, 'serial' | 'issued_at' | 'release_patch'>, ours: Buffer, served: Buffer | null): void {
  const at = (n: string) => join(c.work, `check-${row.serial}-${n}`);
  const [patched, previous, out] = [at('list.json'), at('previous.json'), at('manifest.bin')];
  try {
    writeFileSync(patched, listText(applyReleasePatch(list, row.release_patch)));
    if (served) writeFileSync(previous, served);
    c.signer.render(patched, row.serial, row.issued_at, served ? previous : null, out);
    if (!readFileSync(out).equals(ours)) throw new Error('vaultctl and lib/vault/release-list.ts render different manifest bytes; stop and investigate');
  } finally {
    for (const f of [patched, previous, out]) rmSync(f, { force: true });
  }
}

// ---- the timestamp -----------------------------------------------------------------

/** The authority's clock and ours may differ by this much when the timestamp is new (chosen; not in the specification). */
const CLOCK_SKEW_MS = 5 * 60_000;
/** The entry follows the timestamp; the two servers' clocks may differ by this much (as VAULT-MESSAGING §10.19.4). */
const ORDER_SKEW_MS = 60_000;

/** What each root finds wrong with a timestamp over this signature (nothing, where it verifies), and its time (NaN if it can't be read). */
function checkTimestamp(c: SignContext, token: Buffer, sig: string, roots: readonly NamedBytes[]): { at: number; problems: { root: string; reason: string }[] } {
  const answer = JSON.parse((c.go ?? runGo)('check-timestamp', JSON.stringify({
    signature: sig, timestamp: token.toString('base64'), roots: roots.map((r) => ({ name: r.name, bytes: r.bytes.toString('base64') })),
  }))) as { time: string; results: { root: string; reasons: string[] }[] };
  const problems = roots.flatMap((r) => {
    const got = answer.results.filter((x) => x.root === r.name);
    if (got.length !== 1 || !Array.isArray(got[0].reasons)) throw new Error(`the timestamp check gave no single result for ${r.name}`);
    return got[0].reasons.map((reason) => ({ root: r.name, reason }));
  });
  return { at: Date.parse(answer.time), problems };
}

/** The timestamp's time, once every root's timestamp authorities accept it over this signature. With `rootsAside`, a root may refuse it; it must still be a whole one over this signature. */
function timestampTime(c: SignContext, token: Buffer, sig: string, roots: readonly NamedBytes[], rootsAside = false): number {
  const { at, problems } = checkTimestamp(c, token, sig, roots);
  const bad = problems.find((p) => !(rootsAside && spends([p.reason])));
  if (bad) throw new Error(`the timestamp does not verify under ${bad.root}: ${bad.reason}`);
  if (Number.isNaN(at)) throw new Error('the timestamp check gave no time');
  if (token.length > MAX_TIMESTAMP) throw new Error(`the timestamp is ${token.length} bytes, over ${MAX_TIMESTAMP}: the served document might not hold it`);
  return at;
}

/** What step 7 finds wrong with the timestamp of an entry: a root that refuses it, or an entry made before it. */
function stampReasons(stamp: { at: number; problems: { reason: string }[] }, integratedTime: number): string[] {
  return [...stamp.problems.map((p) => p.reason), ...(integratedTime * 1000 < stamp.at - ORDER_SKEW_MS ? [`entry_before_timestamp: logged ${seconds(integratedTime * 1000)}, stamped ${seconds(stamp.at)}`] : [])];
}

// ---- sign --------------------------------------------------------------------------

export interface SignResult {
  readonly serial: number;
  /** `checked`: without --log-for-real, every check before the signing passed and nothing was signed. `spent`: logged, its row completed as `unserved`. */
  readonly outcome: 'checked' | 'served' | 'spent';
}

/**
 * Steps 3 to 8. `spend` records an entry whose evidence does not pass as
 * `unserved`, once the owner has looked into it; `indexDown` goes on though
 * the log's index cannot be searched for another signature of our key.
 */
export function signManifest(c: SignContext, opts: { spend?: boolean; indexDown?: boolean } = {}): Promise<SignResult> {
  return locked(c, async () => {
    const a = approved(c);
    const s = a.row.serial;
    try {
      return await steps(c, a, !!opts.spend, !!opts.indexDown);
    } finally {
      c.say(`where it stands: ${standing(c, s)}`);
    }
  });
}

async function steps(c: SignContext, a: Approved, spend: boolean, indexDown: boolean): Promise<SignResult> {
  const { row, manifest, spki, roots } = a;
  const s = row.serial;
  const path = (step: Step) => file(c, step, s);
  c.say(`${c.channel} serial ${s}: approved on origin/master ${a.commit.slice(0, 12)} (manifest_sha256 ${row.manifest_sha256}, key ${row.key_id})`);
  const noBackup = backupProblem(c);
  if (!noBackup) restore(c, a);
  const done0 = has(c, 'row', s) ? readCompletion(c, a, row, manifest, spki, readFileSync(path('row'))) : null;
  if (done0 && (done0.unserved || has(c, 'served', s))) return finish(c, a);
  stampFromServed(c, a);

  // Out of order: a file that is gone is not made again when a later one was made from it.
  const missing = ORDER.find((x) => !has(c, x, s));
  const later = missing && ORDER.slice(ORDER.indexOf(missing) + 1).find((x) => has(c, x, s));
  if (missing && done0) {
    putList(c, a, listWithRow(a.list, s, { state: 'logged', ...done0 }), []); // the entry is recorded whatever became of sig
    throw new Error(`${path('served')} is missing, and what it was made from is not here${noBackup ? ` (${noBackup})` : ''}; its row is completed in ${listPath(c)}. Give the backup medium and run again; if sig is lost there too, the serial is spent: merge the row, then \`unserve\``);
  }
  // Lost here and on the medium after the upload: a second one would come after the entry. All that the row needs is still there.
  const noStamp = missing === 'timestamp' && !noBackup && has(c, 'submitted', s);
  if (noStamp && !spend) throw new Error(`${path('timestamp')} is missing here and on the medium, and an upload has started: look for another copy. If there is none, no document can be served, and the owner may have the serial spent: sign --spend`);
  if (later && !noStamp) throw new Error(`${path(missing)} is missing, but ${NAMES[later](s)} exists: a step is never made twice; find the file, or have the serial spent`);
  if (missing !== 'manifest' && !readFileSync(path('manifest')).equals(manifest)) throw new Error(`${path('manifest')} holds other bytes than those approved on origin/master: stop, and find out which were meant`);

  const problems = [...(has(c, 'submitted', s) ? [] : rootProblems(c, roots)), ...(noBackup ? [noBackup] : [])];
  if (problems.length) throw new Error(`refusing to sign:\n  ${problems.join('\n  ')}`);
  if (!has(c, 'submitted', s)) renderBoth(c, a.list, row, manifest, a.served);
  if (!c.log && !has(c, 'entry', s)) {
    c.say(started(c, s) ? 'an upload has started: its entry is looked up with --log-for-real' : 'every check before the signing passes. Nothing was signed: signing goes with an upload to the public log, which is permanent, so it needs --log-for-real');
    return { serial: s, outcome: 'checked' };
  }
  let opened: PublicLog | undefined;
  const log = () => {
    if (!c.log) throw new Error('the log has to be asked for the entry again: that needs --log-for-real');
    return (opened ??= c.log(row));
  };
  if (missing === 'manifest') writeNew(path('manifest'), manifest);

  // An entry of ours that this folder knows nothing of: signed elsewhere, or the files are lost.
  if (!has(c, 'envelope', s) && (await search(c, log(), row, spki, null, indexDown))?.some((e) => whoseEntry(e, row.manifest_sha256, spki, null) === 'second')) {
    throw new Error(`the log already holds an entry of key ${row.key_id} for this manifest, but its envelope is not here: do not sign a second one`);
  }

  // 4. The two signatures, each after a fresh look at origin/master.
  if (!has(c, 'unlogged', s)) {
    const part = `${path('unlogged')}.part`;
    if (!(existsSync(part) && passes(() => unloggedSig(readFileSync(part), manifest, spki)))) {
      rmSync(part, { force: true });
      stillApproved(c, a);
      // vaultctl gives its files mode 0644: this one holds sig.
      const umask = process.umask(0o077);
      try {
        c.signer.sign(path('manifest'), spki, part);
      } finally {
        process.umask(umask);
      }
    }
    unloggedSig(readFileSync(part), manifest, spki);
    sync(part);
    linkSync(part, path('unlogged'));
    rmSync(part);
    sync(c.work);
  }
  const unlogged = readFileSync(path('unlogged'));
  const sig = unloggedSig(unlogged, manifest, spki);
  if (!has(c, 'envelope', s)) {
    // What a killed vaultctl left (vettid-vault docs/RELEASING.md): never used, never logged.
    for (const f of readdirSync(c.work)) if (f.startsWith(`.${NAMES.envelope(s)}.tmp-`)) rmSync(join(c.work, f));
    stillApproved(c, a);
    c.signer.signEnvelope(path('manifest'), spki, path('envelope'));
  }
  const envelope = readFileSync(path('envelope'));
  const dsseSig = envelopeSig(envelope, manifest, spki);
  const ours = oursOf(envelope, dsseSig);

  // 5. One timestamp over the envelope's signature.
  if (!has(c, 'timestamp', s) && !noStamp) {
    const { query } = JSON.parse((c.go ?? runGo)('timestamp-query', JSON.stringify({ signature: dsseSig }))) as { query: string };
    const token = await log().timestamp(Buffer.from(query, 'base64'));
    const at = timestampTime(c, token, dsseSig, roots);
    if (Math.abs(at - c.now().getTime()) > CLOCK_SKEW_MS) throw new Error(`the new timestamp says ${seconds(at)}, more than 5 minutes from this machine's clock (${seconds(c.now().getTime())}): one of the two is wrong`);
    writeNew(path('timestamp'), token);
  }
  const token = noStamp ? Buffer.alloc(0) : readFileSync(path('timestamp'));
  if (!has(c, 'submitted', s)) timestampTime(c, token, dsseSig, roots);
  const stamp = noStamp ? { at: NaN, problems: [{ root: '', reason: 'it is lost' }] } : checkTimestamp(c, token, dsseSig, roots);

  // 6. The entry: looked up first, uploaded once.
  const complete = (e: RekorEntry, unserved: boolean): Completion => ({ ...completionOf(c.channel, sig, dsseSig, e, unserved), ...(marker(c, s)?.index_down ? { index_down: true } : {}) });
  const spent = (e: RekorEntry, second?: Second) => {
    writeNew(path('row'), `${JSON.stringify({ ...complete(e, true), ...(second ? { second_entry_id: second.id } : {}) }, null, 2)}\n`);
    return finish(c, a);
  };
  if (!has(c, 'entry', s)) {
    const { entry: e, second } = await entryOf(c, a, log(), envelope, ours, stamp.problems.map((p) => p.reason), spend, indexDown);
    if (second) {
      // Straight into the row: with the entry's file alone, the next run would serve the document.
      c.say(`serial ${s} is spent, on the owner's word: besides ours (${e.id}), the log holds entry ${second.id} with another signature of our key`);
      return spent(e, second);
    }
    writeNew(path('entry'), entryFile(e));
  }
  const entry = readEntryFile(readFileSync(path('entry'), 'utf8'));
  if (whoseEntry(entry, row.manifest_sha256, spki, ours) !== 'ours') throw new Error(`${path('entry')} is the entry of another envelope`);

  if (noStamp) {
    c.say(`serial ${s} is spent, on the owner's word: its timestamp is lost, so no document is written`);
    return spent(entry);
  }

  // 7. Offline, as an app checks it, against every root.
  const served = withTlog(unlogged, bundleOf(dsseSig, entry, token));
  const done = complete(entry, false);
  const offline = offlineReasons(c, a, served, done, sig);
  const reasons = [...offline.all, ...stampReasons(stamp, entry.integratedTime)];
  if (checkpointTree(entry.proof.checkpoint) !== entry.id.slice(0, 16)) reasons.push('entry_id_shard: its ID names another shard than its checkpoint');
  if (reasons.length) {
    const why = [...new Set(reasons)].join('; ');
    if (done0) throw new Error(`the row is completed, but its document no longer passes the offline check: ${why}. It is not written: merge the row, then \`unserve\``);
    // No root could check the evidence (none knows the log's key, say): one bad answer must not spend a serial, so the log is asked once more.
    const sure = spends(reasons) && (offline.good || same(await log().get(entry.id), entry));
    if (!sure && !spend) {
      renameSync(path('entry'), join(c.work, `refused-entry-${s}.json`));
      throw new Error(`the entry does not pass the offline check: ${why}\n`
        + `  Nothing was recorded; the log's answer is kept as refused-entry-${s}.json. Run again: the entry is looked up, never uploaded again.\n`
        + '  If it stays so, the owner may have the serial spent: sign --spend');
    }
    c.say(`an app would refuse this document (${why}): serial ${s} is spent. It is recorded as logged and unserved, and no served document is written.`);
    return spent(entry);
  }

  // 8. The served document, its backup, and the row. The entry's copy comes first: with it the medium alone can make the same document again.
  mirror(c, s, ORDER);
  if (has(c, 'served', s)) {
    if (!readFileSync(path('served')).equals(served)) throw new Error(`${path('served')} exists with other bytes`);
  } else writeNew(path('served'), served);
  if (!done0) writeNew(path('row'), `${JSON.stringify(done, null, 2)}\n`);
  return finish(c, a);
}

const passes = (f: () => unknown) => {
  try {
    f();
    return true;
  } catch {
    return false;
  }
};

const same = (a: RekorEntry, b: RekorEntry) => entryFile(a) === entryFile(b);

/** An entry with another signature of our key. */
type Second = Pick<RekorEntry, 'id'>;

/** The first entry of our key with a signature that is not ours, if there is one: it stops everything. Copies of ours, which anyone can log, are only shown. */
function secondOf(c: SignContext, found: readonly RekorEntry[], row: SignedRow, spki: string, ours: Ours, known: Marker | null): Second | undefined {
  let second: Second | undefined;
  for (const e of found) {
    const is = whoseEntry(e, row.manifest_sha256, spki, ours);
    if (is === 'second') {
      c.say(`the log holds entry ${e.id} (index ${e.logIndex}, ${seconds(e.integratedTime * 1000)}), an envelope signature of key ${row.key_id} over this manifest that is not ours`);
      second ??= e;
    }
    if (is === 'copy') c.say(`the log also holds entry ${e.id}, a copy of our signature that we did not upload; it is passed over`);
  }
  // Once found, it counts, whatever the index says later.
  return known?.second ? { id: known.second } : second;
}
const stopFor = (e: Second, row: SignedRow, then: string) => new Error(`STOP: the log holds entry ${e.id}, an envelope signature of key ${row.key_id} over this manifest that is not ours. Only the key can make one, so somebody else used it: tell the owner first. ${then}`);

/** The entries of our key over this manifest, by the log's index; null if it has no whole answer and the owner goes on without. */
async function search(c: SignContext, log: PublicLog, row: SignedRow, spki: string, ours: Ours | null, indexDown: boolean): Promise<readonly RekorEntry[] | null> {
  try {
    return await log.find(row.manifest_sha256, spki);
  } catch (e) {
    // Not all of it, but enough to stop for.
    if (e instanceof NoIndex && e.read.some((x) => whoseEntry(x, row.manifest_sha256, spki, ours) === 'second')) return e.read;
    const why = `whether our key has signed this manifest elsewhere cannot be seen in the log's index: ${(e as Error).message}`;
    // Not for an entry that the index names and the log does not return, nor once one was found.
    const passable = e instanceof NoIndex && !marker(c, row.serial)?.second;
    if (!indexDown || !passable) throw new Error(`${why}\n  Run again later. If it stays so: RUNBOOK "The log's index cannot be searched"`);
    c.say(`${why}. Going on without, on the owner's word`);
    return null;
  }
}

/** Our entry among those of exactly this envelope (one in each shard at most), or null: the one in the shard our upload went to, never merely the oldest. */
function pick(c: SignContext, found: readonly RekorEntry[], known: Marker | null): RekorEntry | null {
  if (found.length < 2) return found[0] ?? null;
  c.say(`the log holds this envelope ${found.length} times: ${found.map((e) => `${e.id} (index ${e.logIndex}, ${seconds(e.integratedTime * 1000)})`).join(', ')}`);
  const there = found.filter((e) => e.id.startsWith(known?.shard ?? '?'));
  if (there.length !== 1) throw new Error(`which of the ${found.length} entries is ours cannot be told${known ? `: our upload went to shard ${known.shard}` : ''}: tell the owner`);
  c.say(`ours is ${there[0].id}: our upload went to that shard`);
  return there[0];
}

/** This envelope's entries, in every shard, each checked to be of exactly this envelope. */
async function lookup(log: PublicLog, row: SignedRow, envelope: Buffer, spki: string, ours: Ours): Promise<RekorEntry[]> {
  const found = await log.lookup(envelope, spki);
  const odd = found.find((e) => whoseEntry(e, row.manifest_sha256, spki, ours) !== 'ours');
  if (odd) throw new Error(`the log answered the lookup with entry ${odd.id}, which is not this envelope's: run again`);
  return found;
}

/** Step 6: the envelope's entry, looked up, or uploaded. */
async function entryOf(c: SignContext, a: Approved, log: PublicLog, envelope: Buffer, ours: Ours, stampProblems: readonly string[], spend: boolean, indexDown: boolean): Promise<{ entry: RekorEntry; second?: Second }> {
  const { row, spki } = a;
  const s = row.serial;
  const known = marker(c, s);
  const begun = c.now().getTime();

  let found: RekorEntry[] = [];
  let down: unknown;
  try {
    found = await lookup(log, row, envelope, spki, ours);
  } catch (e) {
    down = e; // the index may still know our entry
  }
  const indexed = await search(c, log, row, spki, ours, indexDown);
  const second = secondOf(c, indexed ?? [], row, spki, ours, known);
  for (const e of indexed ?? []) if (!found.some((f) => f.id === e.id) && whoseEntry(e, row.manifest_sha256, spki, ours) === 'ours') found.push(e);
  if (down && !found.length) {
    // The outage stops the run, but what the index showed is kept: it may not show it again.
    if (known && second && known.second !== second.id) writeMarker(c, s, { ...known, second: second.id });
    throw down;
  }
  const there = pick(c, found, known);
  // The upload can't be taken back: first, all that the row and the served document need is on the medium.
  mirror(c, s, (['manifest', 'unlogged', 'envelope', 'timestamp'] as const).filter((x) => x !== 'timestamp' || has(c, x, s)));
  const noted = { ...(indexed ? {} : { index_down: true as const }), ...(second ? { second: second.id } : {}) };
  if (there || known) {
    const { first, last, shard } = known ?? { first: seconds(begun), last: seconds(begun), shard: there!.id.slice(0, 16) };
    writeMarker(c, s, { first, last, shard, ...noted });
  }
  if (second && !there) throw stopFor(second, row, known ? 'Our upload is not in the log: after 24 hours the owner may give the serial up with abandon --submitted --spend' : 'Nothing of ours was uploaded: abandon the serial');
  // The first run always stops: the owner looks into it before the serial is spent.
  if (second && !(spend && known?.second === second.id)) throw stopFor(second, row, 'Then the owner may have the serial spent: sign --spend');
  if (there) return { entry: there, second };

  const wayOut = 'If it never appears, the owner may give the serial up 24 hours after the last upload: abandon --submitted';
  if (stampProblems.length) throw new Error(`the envelope is not found in the log, and it is not uploaded again, because the timestamp is no longer accepted (${stampProblems.join('; ')}). ${wayOut}`);
  const shard = await log.shard();
  if (known && known.shard !== shard) throw new Error(`the log has changed its shard (${known.shard} to ${shard}) since an upload that got no answer, and the envelope is not found: uploading it again could log it twice, so it is not. Run again later. ${wayOut}`);
  stillApproved(c, a);
  // From here on the serial can no longer simply be abandoned.
  writeMarker(c, s, { first: known?.first ?? seconds(begun), last: seconds(c.now().getTime()), shard, ...noted });
  let entry: RekorEntry;
  try {
    entry = await log.submit(envelope, spki);
  } catch (e) {
    if (!(e instanceof LogRefused)) throw e;
    if (known) throw new Error(`${e.message}\n  An earlier upload got no answer, so the entry may exist all the same. ${wayOut}`);
    for (const f of [copy(c, 'submitted', s), file(c, 'submitted', s)]) rmSync(f);
    throw e;
  }
  if (whoseEntry(entry, row.manifest_sha256, spki, ours) !== 'ours') throw new Error(`the log answered with entry ${entry.id}, which is not this envelope's: not recorded; run again to look the entry up`);
  return { entry };
}

/** The channel's cutover serial. */
const cutover = (list: ReleaseFile) => (list.channel === 'prod' ? 1 : list.signed![0].serial);

/** Why an app of the channel would refuse the document, under any root, and what does not agree with its row; and whether some root found the log's evidence good. */
function offlineReasons(c: SignContext, m: Master, served: Buffer, done: Completion, sig: Buffer): { all: string[]; good: boolean } {
  const { serial } = servedManifest(served);
  const roots = verifyTlogs({
    baseUrl: RELEASE_TLOG_URLS[c.channel], fromSerial: cutover(m.list), manifestKeys: c.manifestKeys, documents: [{ name: 'the served document', bytes: served }], roots: m.roots,
  }, (q) => (c.go ?? runGo)('verify', q)).get('the served document')!;
  const out = [...roots.values()].flat();
  const good = [...roots.values()].some(evidenceGood);
  const large = documentTooLarge(served);
  if (large) out.push('document_too_large');
  // The size is the one thing servedRowProblems would say twice.
  const tlog = Buffer.from((JSON.parse(served.toString('utf8')) as { tlog: string }).tlog, 'base64');
  if (!large && tlog.length <= RECORD_LIMITS.tlog) {
    const { unserved: _, ...row } = done;
    const list = JSON.parse(listWithRow(m.list, serial, { state: 'logged', ...row, sig: sig.toString('base64') })) as ReleaseFile;
    out.push(...servedRowProblems(served, list));
  }
  return { all: out, good };
}

/** The files that hold `sig`, which is over another message than the envelope's and never public before the publication. */
const SECRET = ['unlogged', 'served'] as const;

/** Step 8's end, run again as often as needed: the backup, the row in the working tree's list; for a spent serial, `sig` destroyed. */
function finish(c: SignContext, a: Approved): SignResult {
  const s = a.row.serial;
  const done = readCompletion(c, a, a.row, a.manifest, a.spki, readFileSync(file(c, 'row', s)));
  const completed = listWithRow(a.list, s, { state: 'logged', ...done });
  const problem = backupProblem(c);
  if (problem) throw new Error(problem);
  if (done.unserved) {
    // Its sig is about to go: from then on this row is all there is.
    mirror(c, s, ['row']);
    destroy(c, s, SECRET);
  } else {
    const { sig } = JSON.parse(readFileSync(file(c, 'served', s), 'utf8')) as { sig: string };
    if (sha256Hex(Buffer.from(sig, 'base64')) !== done.sig_sha256) throw new Error(`${file(c, 'served', s)} does not carry the sig of its row`);
    mirror(c, s, ['served', 'row']);
    c.say(`backup: ${copy(c, 'served', s)}`);
  }
  putList(c, a, completed, []);
  const problems = treeProblems(c);
  if (problems.length) throw new Error(`the row is completed, but check:manifest would refuse this branch:\n  ${problems.join('\n  ')}`);
  c.say(`serial ${s}: its row is completed in ${listPath(c)}${done.unserved ? ' (unserved)' : ''}`);
  return { serial: s, outcome: done.unserved ? 'spent' : 'served' };
}

/** Puts the new list into the working tree, whose list must be origin/master's, or one of `also`, or already the new one. */
function putList(c: SignContext, m: Master, text: string, also: readonly string[]): void {
  const have = readFileSync(listFile(c));
  if (have.equals(Buffer.from(text))) return;
  if (!have.equals(m.listBytes) && !also.some((t) => have.equals(Buffer.from(t)))) throw new Error(`${listPath(c)} in the working tree is not origin/master's: start from an up-to-date branch without other changes to it, and run again`);
  replace(listFile(c), text);
}

/** What check:manifest says of the channel as the working tree stands. */
function treeProblems(c: SignContext): string[] {
  const list = validateReleaseFile(parseReleaseList(readFileSync(listFile(c), 'utf8'), c.channel), c.channel, c.account, c.now());
  const path = join(c.root, SERVED_PATHS[c.channel]);
  const record = checkRecord({ ...c, now: c.now() }, (q) => (c.go ?? runGo)('verify', q));
  return [...checkChannel({ channel: c.channel, file: list, served: existsSync(path) ? readFileSync(path) : null, pinnedKeys: c.manifestKeys, history: record.history, now: c.now() }), ...record.problems];
}

/** Runs `change`, then check:manifest's rules; the given files are put back if either fails. */
async function checkedChange<T>(c: SignContext, paths: readonly string[], change: () => void, then: () => T | Promise<T>): Promise<T> {
  const before = paths.map((p) => (existsSync(p) ? readFileSync(p) : null));
  try {
    change();
    const problems = treeProblems(c);
    if (problems.length) throw new Error(`check:manifest would refuse it:\n  ${problems.join('\n  ')}`);
    return await then();
  } catch (e) {
    paths.forEach((p, i) => (before[i] ? replace(p, before[i]) : rmSync(p, { force: true })));
    throw e;
  }
}

// ---- intent ------------------------------------------------------------------------

export interface Intent {
  readonly patch: ReleasePatch;
  readonly issuedAt?: string;
  /** Default: the first pinned key (key A). */
  readonly keyId?: string;
  /** Default: the next one; a higher one where acknowledged commits burned serials. */
  readonly serial?: number;
}

/** Steps 1 and 2: the render, checked in full before anyone is asked to approve it, and its `pending` row in the working tree's list. */
export function addIntent(c: SignContext, i: Intent): Promise<SignedRow> {
  return locked(c, async () => {
    const m = master(c);
    try {
      git(c.root, ['merge-base', '--is-ancestor', m.commit, 'HEAD']);
    } catch {
      throw new Error('this branch does not contain origin/master: update it first');
    }
    const list = validateReleaseFile(parseReleaseList(readFileSync(listFile(c), 'utf8'), c.channel), c.channel, c.account, c.now());
    const open = openRow(m.list) ?? openRow(list);
    if (open) throw new Error(`serial ${open.serial} is unpublished: a channel has one unpublished row at a time (publish it, or have it spent)`);
    const legacy = notesToSwitch(list);
    if (legacy.length) throw new Error(`the notes of release(s) ${legacy.join(', ')} are not their release log entries: run \`notes\` first (VAULT-RELEASES §7)`);
    const prev = m.served ? servedManifest(m.served) : null;
    const next = Math.max(prev?.serial ?? 0, list.signed_serial) + 1;
    const serial = i.serial ?? next;
    if (serial < next) throw new Error(`serial ${serial} is used: the next one is ${next}`);
    const key = i.keyId ? c.manifestKeys.find((k) => keyId(k) === i.keyId) : c.manifestKeys[0];
    if (!key) throw new Error(`${i.keyId ?? 'no key'} is no pinned manifest key of ${c.channel}`);
    const base = { serial, issued_at: i.issuedAt ?? seconds(c.now().getTime()), release_patch: i.patch };
    const manifest = renderRow(list, base, c.account, c.now());
    const problems = signProblems(applyReleasePatch(list, i.patch), serial, base.issued_at, prev, c.now());
    if (problems.length) throw new Error(`this manifest could not be signed:\n  ${problems.join('\n  ')}`);
    renderBoth(c, list, base, manifest, m.served);
    const noMedium = backupProblem(c);
    if (noMedium) throw new Error(`${noMedium}. The serial is started on it, and every later step needs the same one`);
    if (ORDER.slice(1).some((x) => either(c, x, serial)) || either(c, 'abandoned', serial)) throw new Error(`${standing(c, serial)}: a serial is used once`);
    const row: SignedRow = { serial, state: 'pending', key_id: keyId(key), manifest_sha256: sha256Hex(manifest), issued_at: base.issued_at, release_patch: i.patch };
    const text = listText({ ...list, signed_serial: serial, signed: [...(list.signed ?? []), row] });
    await checkedChange(c, [listFile(c)], () => replace(listFile(c), text), () => {
      const { here, there } = startNames(c, row);
      const start = Buffer.from(`${JSON.stringify({ serial, manifest_sha256: row.manifest_sha256, medium: randomBytes(16).toString('hex') })}\n`);
      writeCopy(there, start);
      for (const f of [here, file(c, 'manifest', serial)]) rmSync(f, { force: true }); // an intent that was never merged
      writeNew(here, start);
      writeNew(file(c, 'manifest', serial), manifest);
    });
    c.say(`${c.channel} serial ${serial}: pending row added to ${listPath(c)} (manifest_sha256 ${row.manifest_sha256}, key ${row.key_id})`);
    return row;
  });
}

// ---- publish -----------------------------------------------------------------------

/** What a served document lacks to be uploaded for a canary: its row is `logged` on origin/master, and the document is that row's. Throws. */
export function checkCanary(c: SignContext, doc: Buffer): void {
  const m = master(c);
  const row = openRow(m.list);
  if (row?.state !== 'logged' || row.serial !== servedManifest(doc).serial) throw new Error('its row is not `logged` on origin/master: the completed row is merged before a canary starts (VAULT-RELEASES §10.1 step 9)');
  ownMedium(c, row);
  recordedDocument(c, m, row, doc);
}

/** Checks a served document against its completed row and every root of origin/master; returns its sig. */
function recordedDocument(c: SignContext, m: Master, row: SignedRow, doc: Buffer): string {
  if (row.unserved) throw new Error(`serial ${row.serial} is unserved: its document is never served`);
  const { sig } = JSON.parse(doc.toString('utf8')) as { sig: string };
  if (sha256Hex(Buffer.from(sig, 'base64')) !== row.sig_sha256) throw new Error(`the document's sig is not the one its row records`);
  const token = servedTimestamp(doc);
  const reasons = offlineReasons(c, m, doc, row as Completion, Buffer.from(sig, 'base64')).all;
  // The apps ignore the timestamp; the monitor does not.
  if (!token) reasons.push('timestamp_missing');
  else reasons.push(...stampReasons(checkTimestamp(c, Buffer.from(token, 'base64'), row.dsse_sig!, m.roots), Date.parse(row.integrated_time!) / 1000));
  if (reasons.length) throw new Error(`the document does not pass:\n  ${[...new Set(reasons)].join('\n  ')}`);
  return sig;
}

/**
 * The publication (§10.1 step 10) in the working tree: the row's
 * `release_patch` applied, its `sig` added and the served file written.
 * `upload` (the bucket copy) runs once everything has passed; if it fails,
 * the files are put back.
 */
export function publishManifest(c: SignContext, doc: Buffer, upload: () => void): Promise<ReleaseFile> {
  return locked(c, async () => {
    const m = master(c);
    const row = openRow(m.list);
    const { serial } = servedManifest(doc);
    if (!row || row.serial !== serial) throw new Error(`serial ${serial} is not the unpublished row on origin/master (${row ? `serial ${row.serial}` : 'there is none'})`);
    ownMedium(c, row);
    // Without a canary, the publication's pull request completes the row too.
    let done = row;
    if (row.state === 'pending') {
      if (!has(c, 'row', serial)) throw new Error(`serial ${serial} is not completed: run sign`);
      done = { ...row, state: 'logged', ...readCompletion(c, m, row, renderRow(m.list, row, c.account, c.now()), rowKey(row, c.manifestKeys), readFileSync(file(c, 'row', serial))) };
    }
    const sig = recordedDocument(c, m, done, doc);
    const completed = listWithRow(m.list, serial, done);
    const text = listWithRow(applyReleasePatch(m.list, row.release_patch), serial, { ...done, sig });
    const servedPath = join(c.root, SERVED_PATHS[c.channel]);
    return checkedChange(c, [listFile(c), servedPath], () => {
      putList(c, m, text, [completed]);
      replace(servedPath, doc);
    }, () => {
      upload();
      return JSON.parse(text) as ReleaseFile;
    });
  });
}

// ---- spent serials -----------------------------------------------------------------

/** The list without a failed candidate, and its record (§10.1 "If the canary fails"). */
function withFailure(list: ReleaseFile, row: SignedRow, failed: number | undefined): ReleaseFile {
  if (failed === undefined) return list;
  const e = list.releases.find((r) => r.release === failed);
  if (e?.status !== 'candidate' || row.release_patch[String(failed)]?.status !== 'active') throw new Error(`release ${failed} is not a candidate that serial ${row.serial} makes active`);
  return {
    ...list, releases: list.releases.filter((r) => r !== e),
    failed_releases: [...(list.failed_releases ?? []), { release: failed, pcr0: e.pcr0, serial: row.serial }],
  };
}

/** Marks a logged, unpublished serial as never to be served, and destroys its document here. */
export function unserve(c: SignContext, serial: number, failed?: number): Promise<void> {
  return locked(c, async () => {
    const m = master(c);
    const row = openRow(m.list);
    if (row?.serial !== serial || row.state !== 'logged') throw new Error(`serial ${serial} is not a logged, unpublished row on origin/master`);
    ownMedium(c, row);
    const text = listWithRow(withFailure(m.list, row, failed), serial, { unserved: true });
    await checkedChange(c, [listFile(c)], () => putList(c, m, text, []), () => destroy(c, serial, SECRET));
    c.say(`serial ${serial}: marked unserved in ${listPath(c)}. Remove the canary phone's copy too.\n  If it was uploaded for a canary, its document with sig is still in the versioned bucket ${c.bucket ?? 'of the vault data'}, as manifests/${row.manifest_sha256}.json, and no role can delete it today: tell the owner.`);
  });
}

/** An upload without an answer is given up no sooner than this after it (chosen). */
const GIVE_UP_AFTER_MS = 24 * 3_600_000;

/**
 * Gives a serial up: before its upload, or with `submitted`, on the owner's
 * word, a day after uploads that got no answer and left no entry. What was
 * signed is destroyed, and neither this machine nor any other with the
 * medium signs it again.
 */
export function abandon(c: SignContext, serial: number, failed?: number, opts: { submitted?: boolean; lookupDown?: boolean; indexDown?: boolean; spend?: boolean } = {}): Promise<void> {
  return locked(c, async () => {
    const problem = backupProblem(c);
    // Another checkout or machine may have got to the upload: only the medium knows.
    if (problem) throw new Error(`${problem}. abandon needs the medium: it knows whether an upload has started`);
    const m = master(c);
    const row = openRow(m.list);
    if (row?.serial !== serial || row.state !== 'pending') throw new Error(`serial ${serial} is not a pending row on origin/master`);
    if (!opts.submitted && (opts.lookupDown || opts.indexDown || opts.spend)) throw new Error('--lookup-down, --index-down and --spend go with abandon --submitted');
    ownMedium(c, row);
    // Decided before, and its files perhaps destroyed: the same again, the failed release included.
    const kept = either(c, 'abandoned', serial);
    const mark: { row: Partial<SignedRow>; failed_release?: number } = kept
      ? JSON.parse(kept.toString('utf8')) as { row: Partial<SignedRow>; failed_release?: number }
      : { row: opts.submitted ? await neverLogged(c, m, row, opts) : notStarted(c, serial), ...(failed === undefined ? {} : { failed_release: failed }) };
    if (failed !== undefined && failed !== mark.failed_release) throw new Error(`serial ${serial} was abandoned ${mark.failed_release === undefined ? 'without a failed release' : `with release ${mark.failed_release} as failed`}, and that stays: run it again without --failed-release ${failed}`);
    const change = mark.row;
    const text = listWithRow(withFailure(m.list, row, mark.failed_release), serial, { ...change, state: 'abandoned' });
    await checkedChange(c, [listFile(c)], () => putList(c, m, text, []), () => {
      if (!has(c, 'abandoned', serial)) writeNew(file(c, 'abandoned', serial), kept ?? `${JSON.stringify(mark)}\n`);
      mirror(c, serial, ['abandoned']);
      destroy(c, serial, ['unlogged', 'envelope', 'timestamp']);
    });
    c.say(`serial ${serial}: marked abandoned in ${listPath(c)}${change.submitted ? '; an entry of it may still exist, and the row says so' : ''}`);
  });
}

function notStarted(c: SignContext, serial: number): Partial<SignedRow> {
  if (started(c, serial) || (['entry', 'row'] as const).some((x) => either(c, x, serial))) {
    throw new Error(`${standing(c, serial)}: its upload has started, so it can no longer be abandoned; run sign until it is logged, then unserve it. If the log never has it, 24 hours after the last upload: abandon --submitted`);
  }
  return { state: 'abandoned' };
}

/** `--lookup-down` counts once the log could not be asked for this long (chosen). */
const LOOKUP_DOWN_MS = 30 * 60_000;

/** What the row says of an upload that left no entry, once the log itself has been asked. */
async function neverLogged(c: SignContext, m: Master, row: SignedRow, opts: { lookupDown?: boolean; indexDown?: boolean; spend?: boolean }): Promise<Partial<SignedRow>> {
  const s = row.serial;
  const manifest = renderRow(m.list, row, c.account, c.now());
  if (sha256Hex(manifest) !== row.manifest_sha256) throw new Error(`serial ${s}: the bytes origin/master renders are not the approved ones`);
  const spki = rowKey(row, c.manifestKeys);
  if ((['entry', 'row'] as const).some((x) => either(c, x, s))) throw new Error(`${standing(c, s)}: it is in the log; run sign, then unserve it`);
  const known = marker(c, s);
  if (!known) throw new Error(`serial ${s}: no upload has started, so abandon it without --submitted`);
  const left = Date.parse(known.last) + GIVE_UP_AFTER_MS - c.now().getTime();
  if (left > 0) throw new Error(`the last upload was at ${known.last}: it can be given up from ${seconds(Date.parse(known.last) + GIVE_UP_AFTER_MS)} on, not before; an entry may still appear`);
  restore(c, { ...m, row, manifest, spki });
  const [unlogged, envelope] = (['unlogged', 'envelope'] as const).map((x) => {
    if (!has(c, x, s)) throw new Error(`${file(c, x, s)} is missing here and on the medium: without it the log cannot be asked for the entry; tell the owner`);
    return readFileSync(file(c, x, s));
  });
  const sig = unloggedSig(unlogged, manifest, spki);
  const ours = oursOf(envelope, envelopeSig(envelope, manifest, spki));
  if (!c.log) throw new Error('the log has to be asked for the entry first: that needs --log-for-real');
  const log = c.log(row);
  const { lookup_failed: since, ...answered } = known;
  let given = false;
  const there = await lookup(log, row, envelope, spki, ours).catch((e: unknown) => {
    if (!(e instanceof SwitchedOff || e instanceof NoAnswer)) throw e;
    const now = c.now().getTime();
    if (!since) writeMarker(c, s, { ...known, lookup_failed: seconds(now) });
    const failed = `${(e as Error).message}\n  The log cannot be asked for the entry`;
    // Not for a short outage: the entry may well be there.
    if (!opts.lookupDown || !since || now < Date.parse(since) + LOOKUP_DOWN_MS) throw new Error(`${failed} (first failed try: ${since ?? seconds(now)}). Try again later; RUNBOOK "The log cannot be asked"`);
    c.say(`${failed}, since ${since}: given up on the owner's word`);
    given = true;
    return [];
  });
  if (since && !given) writeMarker(c, s, answered);
  if (there.length) throw new Error(`the log holds entry ${there.map((e) => e.id).join(', ')}: run sign, then unserve it`);
  const found = await search(c, log, row, spki, ours, !!opts.indexDown);
  const late = found?.find((e) => whoseEntry(e, row.manifest_sha256, spki, ours) === 'ours');
  if (late) throw new Error(`STOP: the log's index holds entry ${late.id}, but its lookup did not find it: run sign`);
  const second = secondOf(c, found ?? [], row, spki, ours, known);
  if (second && !(opts.spend && known.second === second.id)) {
    writeMarker(c, s, { ...marker(c, s)!, second: second.id });
    throw stopFor(second, row, 'Then the owner may give the serial up: abandon --submitted --spend');
  }
  return { state: 'abandoned', submitted: known.last, sig_sha256: sha256Hex(sig), dsse_sig: ours.sig, ...(second ? { second_entry_id: second.id } : {}), ...(found ? {} : { index_down: true as const }) };
}

// ---- vaultctl ----------------------------------------------------------------------

export type SigningKey =
  /** Key A, in KMS. */
  | { readonly kind: 'kms'; readonly keyArg: string; readonly env: Record<string, string>; readonly spki: string }
  /** Key B: the digests are signed on the offline machine; each run takes the signature files it has. */
  | { readonly kind: 'offline'; readonly servedSig?: string; readonly envelopeSig?: string }
  /** A PEM test key (the tests). */
  | { readonly kind: 'test'; readonly file: string };

/** Runs vaultctl: its standard output. Throws if it fails. */
export type Run = (bin: string, args: string[], env: NodeJS.ProcessEnv) => string;
const spawned: Run = (bin, args, env) => execFileSync(bin, args, { env, stdio: ['ignore', 'pipe', 'inherit'] }).toString('utf8');

/** The Signer over a vaultctl binary (vettid-vault cmd/vaultctl). Only the row's own key is given as a pin, so vaultctl signs with no other. */
export function vaultctl(bin: string, key: SigningKey, work: string, exec: Run = spawned): Signer {
  const run = (args: string[], env: Record<string, string> = {}) => exec(bin, ['manifest', ...args], { ...process.env, ...env });
  const pinned = (spki: string, use: (pin: string) => void) => {
    const pin = join(work, `pin-${keyId(spki)}.b64`);
    writeFileSync(pin, `${spki}\n`);
    use(pin);
  };
  const make = (cmd: { sign: string; importSig: string; digest: string[]; option: string; message: (m: Buffer) => Buffer }, sigFile: string | undefined) => (manifest: string, spki: string, out: string) =>
    pinned(spki, (pin) => {
      if (key.kind === 'kms' && key.spki !== spki) throw new Error(`the row names key ${keyId(spki)}, and KMS holds ${keyId(key.spki)}: key B signs with --offline`);
      if (key.kind === 'offline') {
        if (!sigFile) {
          const { digest_sha256 } = JSON.parse(run(['digest', ...cmd.digest, '-in', manifest])) as { digest_sha256: string };
          // The owner signs what is printed here: it is not vaultctl's word alone.
          if (digest_sha256 !== sha256Hex(cmd.message(readFileSync(manifest)))) throw new Error(`vaultctl's digest ${digest_sha256} is not that of ${basename(manifest)}: do not sign it; stop and investigate`);
          throw new Error(`sign this SHA-256 digest with key ${keyId(spki)} on the offline machine (vettid-vault docs/RELEASING.md "Key B"):\n  ${digest_sha256}\n  then run sign again with ${cmd.option} <file>`);
        }
        run([cmd.importSig, '-in', manifest, '-sig', sigFile, '-signer-pub', pin, '-pin', pin, '-out', out]);
      } else if (key.kind === 'kms') run([cmd.sign, '-in', manifest, '-kms-key', key.keyArg, '-pin', pin, '-out', out], key.env);
      else run([cmd.sign, '-in', manifest, '-key', key.file, '-pin', pin, '-out', out]);
    });
  const offline = key.kind === 'offline' ? key : undefined;
  return {
    render(list, serial, issuedAt, previous, out) {
      run(['render', '-releases', list, '-serial', String(serial), '-issued-at', issuedAt, '-out', out]);
      run(['check', '-in', out, ...(previous ? ['-previous', previous] : [])]);
      const d = JSON.parse(run(['digest', '-envelope', '-in', out])) as { manifest_sha256?: string; serial?: number };
      if (d.manifest_sha256 !== sha256Hex(readFileSync(out)) || d.serial !== serial) throw new Error(`vaultctl's envelope digest is of another manifest than ${basename(out)}`);
    },
    sign: make({ sign: 'sign', importSig: 'import-sig', digest: [], option: '--served-sig', message: (m) => Buffer.concat([Buffer.from(`${LABEL}\0`), m]) }, offline?.servedSig),
    signEnvelope: make({ sign: 'sign-envelope', importSig: 'import-envelope-sig', digest: ['-envelope'], option: '--envelope-sig', message: paeOf }, offline?.envelopeSig),
  };
}
