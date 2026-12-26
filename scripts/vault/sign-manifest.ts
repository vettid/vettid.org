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
 * checked again, never made again: nothing is signed, stamped or uploaded
 * twice. A file missing before one that exists stops the run.
 *
 * Before the upload the same files are copied to the backup medium: once the
 * log has the entry, the row needs a `sig` that must not be lost. A run that
 * finds a file missing here takes it back from there, checked. What is
 * destroyed here (`sig`) is destroyed there too, or the owner is told to.
 */
import { execFileSync } from 'node:child_process';
import { accessSync, chmodSync, closeSync, constants, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { keyId } from '../../lambda/shared/manifest';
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
import { servedRowProblems } from '../../lib/vault/release-record';
import {
  Completion,
  RekorEntry,
  bundleOf,
  completionOf,
  documentTooLarge,
  entryFile,
  envelopeSig,
  listText,
  listWithRow,
  readEntryFile,
  rowKey,
  seconds,
  spends,
  unloggedSig,
  whoseEntry,
  withTlog,
} from '../../lib/vault/sign-step';
import { LogRefused, PublicLog } from './public-log';
import { NamedBytes, blob, checkRecord, git, isBlob, rootFiles, runGo, verifyTlogs } from './release-record';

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
  /** The tests' folders are all on one disk. */
  readonly sameDisk?: (a: string, b: string) => boolean;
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
const hasCopy = (c: SignContext, step: Step, serial: number) => !!c.backup && existsSync(join(c.backup, copyName(c, step, serial)));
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

/** One run at a time in a channel's folder: two would sign twice. */
async function locked<T>(c: SignContext, run: () => T | Promise<T>): Promise<T> {
  mkdirSync(c.work, { recursive: true });
  const path = join(c.work, 'sign.lock');
  for (let again = true; ; again = false) {
    try {
      writeFileSync(path, String(process.pid), { flag: 'wx' });
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      const pid = Number(readFileSync(path, 'utf8'));
      if (!again || !Number.isSafeInteger(pid) || pid < 1 || alive(pid)) throw new Error(`another run is at work (${path}, process ${pid || 'unknown'}); if there is none, delete that file`);
      rmSync(path);
    }
  }
  try {
    return await run();
  } finally {
    rmSync(path, { force: true });
  }
}
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ESRCH';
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

/** Fetches origin/master and reads the record from it, never from the working tree. */
function master(c: SignContext): Master {
  const ref = 'refs/remotes/origin/master';
  try {
    git(c.root, ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/master:${ref}`]);
  } catch (e) {
    throw new Error(`origin/master could not be fetched: ${String((e as { stderr?: Buffer }).stderr ?? (e as Error).message).trim()}`);
  }
  const commit = git(c.root, ['rev-parse', '--verify', `${ref}^{commit}`]).toString().trim();
  if (c.tools.length) {
    // An untracked file counts too: Go compiles whatever lies in the folder.
    const changed = [['diff', '--name-only', commit], ['ls-files', '--others', '--exclude-standard']].map((q) => git(c.root, [...q, '--', ...c.tools]).toString()).join('').trim();
    if (changed) throw new Error(`these files are not as on origin/master (${commit.slice(0, 12)}), so what they check is not what was approved: ${changed.split('\n').join(', ')}`);
  }
  const at = (path: string) => {
    const [mode, , id] = git(c.root, ['ls-tree', commit, '--', path]).toString().split(/\s/);
    return mode && isBlob(mode) ? blob(c.root, id) : null;
  };
  const listBytes = at(listPath(c));
  if (!listBytes) throw new Error(`origin/master has no ${listPath(c)}`);
  const list = validateReleaseFile(parseReleaseList(listBytes.toString('utf8'), c.channel), c.channel, c.account, c.now());
  const roots = rootFiles(c.root, commit, c.channel).map((f) => {
    if (!isBlob(f.mode)) throw new Error(`${f.path} on origin/master is not a regular file`);
    return { name: f.path, bytes: blob(c.root, f.id) };
  });
  return { commit, listBytes, list, served: at(SERVED_PATHS[c.channel]), roots };
}

const listPath = (c: Pick<SignContext, 'channel'>) => releaseFilePath('', c.channel).replace(/^\//, '');
const listFile = (c: SignContext) => join(c.root, listPath(c));
const openRow = (list: ReleaseFile) => (list.signed ?? []).find(isUnpublished);

/** True if this channel's manifests go through the record: production's always (its cutover serial is 1), staging's from the first row on. */
export const throughRecord = (list: Pick<ReleaseFile, 'channel' | 'signed'>) => list.channel === 'prod' || !!list.signed?.length;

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
      : 'origin/master has no pending row: the owner has approved nothing to sign (add one with `intent`, and have it merged)');
  }
  if (has(c, 'abandoned', row.serial)) throw new Error(`serial ${row.serial} was abandoned on this machine and is spent: merge the pull request that marks its row`);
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
  const sameDisk = c.sameDisk ?? ((a, b) => statSync(a).dev === statSync(b).dev);
  return sameDisk(c.backup, c.work) ? `the backup folder ${c.backup} is on the same disk as ${c.work}: it must be off this machine's disk` : null;
}

// ---- the backup medium -------------------------------------------------------------

/** Copies the steps' files to the medium: each synced and read back. Throws unless the medium holds them all. */
function mirror(c: SignContext, serial: number, steps: readonly Step[]): void {
  for (const x of steps) {
    const bytes = readFileSync(file(c, x, serial));
    const copy = join(c.backup!, copyName(c, x, serial));
    if (!existsSync(copy)) {
      // Not by a hard link: a removable medium may have none.
      const tmp = `${copy}.part`;
      writeFileSync(tmp, bytes, { mode: 0o600 });
      sync(tmp);
      renameSync(tmp, copy);
      sync(c.backup!);
    }
    if (!readFileSync(copy).equals(bytes)) throw new Error(`the backup ${copy} is not ${file(c, x, serial)}`);
  }
}

/** Brings back what this machine lost and the medium holds, each file checked as if it had just been made. Two different files of one step stop everything. */
function restore(c: SignContext, a: Approved): void {
  const { row, manifest, spki } = a;
  const s = row.serial;
  const dsseSig = () => envelopeSig(readFileSync(file(c, 'envelope', s)), manifest, spki);
  const check: Record<(typeof ORDER)[number], (b: Buffer) => void> = {
    manifest: (b) => {
      if (!b.equals(manifest)) throw new Error('it holds other bytes than those approved on origin/master');
    },
    unlogged: (b) => void unloggedSig(b, manifest, spki),
    envelope: (b) => void envelopeSig(b, manifest, spki),
    timestamp: (b) => void timestampTime(c, b, dsseSig(), a.roots),
    submitted: () => undefined,
    entry: (b) => {
      if (whoseEntry(readEntryFile(b.toString('utf8')), row.manifest_sha256, spki, dsseSig()) !== 'ours') throw new Error('it is the entry of another envelope');
    },
  };
  for (const x of ORDER) {
    if (!hasCopy(c, x, s)) continue;
    const copy = join(c.backup!, copyName(c, x, s));
    const bytes = readFileSync(copy);
    if (has(c, x, s)) {
      if (!readFileSync(file(c, x, s)).equals(bytes)) throw new Error(`the backup ${copy} is not ${file(c, x, s)}: stop, and find out which was used`);
      continue;
    }
    try {
      check[x](bytes);
    } catch (e) {
      throw new Error(`${file(c, x, s)} is missing, and its backup ${copy} is not taken: ${(e as Error).message}`);
    }
    writeNew(file(c, x, s), bytes);
    c.say(`${NAMES[x](s)} was missing: brought back from ${copy}`);
  }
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

/** The timestamp's time, once every root's timestamp authorities accept it over this signature. */
function timestampTime(c: SignContext, token: Buffer, sig: string, roots: readonly NamedBytes[]): number {
  const answer = JSON.parse((c.go ?? runGo)('check-timestamp', JSON.stringify({
    signature: sig, timestamp: token.toString('base64'), roots: roots.map((r) => ({ name: r.name, bytes: r.bytes.toString('base64') })),
  }))) as { time: string; results: { root: string; reasons: string[] }[] };
  for (const r of roots) {
    const got = answer.results.filter((x) => x.root === r.name);
    if (got.length !== 1 || !Array.isArray(got[0].reasons)) throw new Error(`the timestamp check gave no single result for ${r.name}`);
    if (got[0].reasons.length) throw new Error(`the timestamp does not verify under ${r.name}: ${got[0].reasons.join('; ')}`);
  }
  const at = Date.parse(answer.time);
  if (Number.isNaN(at)) throw new Error('the timestamp check gave no time');
  return at;
}

// ---- sign --------------------------------------------------------------------------

export interface SignResult {
  readonly serial: number;
  /** False: the serial is spent, its row completed as `unserved`. */
  readonly served: boolean;
}

/**
 * Steps 3 to 8. `spend` records an entry whose evidence does not pass as
 * `unserved`, once the owner has looked into it.
 */
export function signManifest(c: SignContext, opts: { spend?: boolean } = {}): Promise<SignResult> {
  return locked(c, async () => {
    const a = approved(c);
    const s = a.row.serial;
    try {
      return await steps(c, a, !!opts.spend);
    } finally {
      c.say(`where it stands: ${standing(c, s)}`);
    }
  });
}

async function steps(c: SignContext, a: Approved, spend: boolean): Promise<SignResult> {
  const { row, manifest, spki, roots } = a;
  const s = row.serial;
  const path = (step: Step) => file(c, step, s);
  c.say(`${c.channel} serial ${s}: approved on origin/master ${a.commit.slice(0, 12)} (manifest_sha256 ${row.manifest_sha256}, key ${row.key_id})`);
  const done0 = has(c, 'row', s) ? readCompletion(c, s) : null;
  if (done0 && (done0.unserved || has(c, 'served', s))) return finish(c, a);
  const noBackup = backupProblem(c);
  if (!noBackup) restore(c, a);

  // Out of order: a file that is gone is not made again when a later one was made from it.
  const missing = ORDER.find((x) => !has(c, x, s));
  const later = missing && ORDER.slice(ORDER.indexOf(missing) + 1).find((x) => has(c, x, s));
  if (missing && done0) {
    putList(c, a, listWithRow(a.list, s, { state: 'logged', ...done0 }), []); // the entry is recorded whatever became of sig
    throw new Error(`${path('served')} is missing, and what it was made from is not here${noBackup ? ` (${noBackup})` : ''}; its row is completed in ${listPath(c)}. Give the backup medium and run again; if sig is lost there too, the serial is spent: merge the row, then \`unserve\``);
  }
  if (later) throw new Error(`${path(missing)} is missing, but ${NAMES[later](s)} exists: a step is never made twice; find the file, or have the serial spent`);
  if (missing !== 'manifest' && !readFileSync(path('manifest')).equals(manifest)) throw new Error(`${path('manifest')} holds other bytes than those approved on origin/master: stop, and find out which were meant`);

  const problems = [...(has(c, 'submitted', s) ? [] : rootProblems(c, roots)), ...(noBackup ? [noBackup] : [])];
  if (problems.length) throw new Error(`refusing to sign:\n  ${problems.join('\n  ')}`);
  if (!has(c, 'submitted', s)) renderBoth(c, a.list, row, manifest, a.served);
  if (!c.log && !has(c, 'entry', s)) throw new Error('every check before the signing passes. Nothing was signed: signing goes with an upload to the public log, which is permanent, so it needs --log-for-real');
  let opened: PublicLog | undefined;
  const log = () => (opened ??= c.log!(row));
  if (missing === 'manifest') writeNew(path('manifest'), manifest);

  // An entry of ours that this folder knows nothing of: signed elsewhere, or the files are lost.
  if (!has(c, 'envelope', s) && mine(await log().find(row.manifest_sha256), row, spki, null).length) {
    throw new Error(`the log already holds an entry of key ${row.key_id} for this manifest, but its envelope is not here: do not sign a second one`);
  }

  // 4. The two signatures, each after a fresh look at origin/master.
  if (!has(c, 'unlogged', s)) {
    const part = `${path('unlogged')}.part`;
    if (!(existsSync(part) && passes(() => unloggedSig(readFileSync(part), manifest, spki)))) {
      rmSync(part, { force: true });
      stillApproved(c, a);
      c.signer.sign(path('manifest'), spki, part);
    }
    unloggedSig(readFileSync(part), manifest, spki);
    chmodSync(part, 0o600);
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

  // 5. One timestamp over the envelope's signature.
  if (!has(c, 'timestamp', s)) {
    const { query } = JSON.parse((c.go ?? runGo)('timestamp-query', JSON.stringify({ signature: dsseSig }))) as { query: string };
    const token = await log().timestamp(Buffer.from(query, 'base64'));
    const at = timestampTime(c, token, dsseSig, roots);
    if (Math.abs(at - c.now().getTime()) > CLOCK_SKEW_MS) throw new Error(`the new timestamp says ${seconds(at)}, more than 5 minutes from this machine's clock (${seconds(c.now().getTime())}): one of the two is wrong`);
    writeNew(path('timestamp'), token);
  }
  const token = readFileSync(path('timestamp'));
  const stamped = timestampTime(c, token, dsseSig, roots);

  // 6. The entry: looked up first, uploaded once.
  if (!has(c, 'entry', s)) {
    stillApproved(c, a);
    let entry: RekorEntry | undefined = mine(await log().find(row.manifest_sha256), row, spki, dsseSig)[0];
    const before = has(c, 'submitted', s);
    // The upload can't be taken back: first, all that the row and the served document need is on the medium.
    mirror(c, s, ['manifest', 'unlogged', 'envelope', 'timestamp']);
    // From here on the serial can no longer be abandoned.
    if (!before) writeNew(path('submitted'), `${seconds(c.now().getTime())}\n`);
    mirror(c, s, ['submitted']);
    if (!entry) {
      try {
        entry = await log().submit(envelope, spki);
      } catch (e) {
        if (e instanceof LogRefused && !before) for (const f of [join(c.backup!, copyName(c, 'submitted', s)), path('submitted')]) rmSync(f);
        throw e;
      }
      if (whoseEntry(entry, row.manifest_sha256, spki, dsseSig) !== 'ours') throw new Error(`the log answered with entry ${entry.id}, which is not this envelope's: not recorded; run again to look the entry up`);
    }
    writeNew(path('entry'), entryFile(entry));
  }
  const entry = readEntryFile(readFileSync(path('entry'), 'utf8'));
  if (whoseEntry(entry, row.manifest_sha256, spki, dsseSig) !== 'ours') throw new Error(`${path('entry')} is the entry of another envelope`);

  // 7. Offline, as an app checks it, against every root.
  const served = withTlog(unlogged, bundleOf(dsseSig, entry, token));
  const done = completionOf(c.channel, sig, dsseSig, entry, false);
  const reasons = offlineReasons(c, a, served, done, sig);
  if (entry.integratedTime * 1000 < stamped - ORDER_SKEW_MS) reasons.push(`entry_before_timestamp: logged ${done.integrated_time}, stamped ${seconds(stamped)}`);
  if (reasons.length) {
    const why = [...new Set(reasons)].join('; ');
    if (done0) throw new Error(`the row is completed, but its document no longer passes the offline check: ${why}. It is not written: merge the row, then \`unserve\``);
    if (!spends(reasons) && !spend) {
      renameSync(path('entry'), join(c.work, `refused-entry-${s}.json`));
      throw new Error(`the entry does not pass the offline check: ${why}\n`
        + `  Nothing was recorded; the log's answer is kept as refused-entry-${s}.json. Run again: the entry is looked up, never uploaded again.\n`
        + '  If it stays so, the owner may have the serial spent: sign --spend');
    }
    c.say(`an app would refuse this document (${why}): serial ${s} is spent. It is recorded as logged and unserved, and no served document is written.`);
    writeNew(path('row'), `${JSON.stringify({ ...done, unserved: true }, null, 2)}\n`);
    return finish(c, a);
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

/** Our entries among those found, oldest first. An entry of our key with another signature stops everything: only the key can make one. */
function mine(found: readonly RekorEntry[], row: SignedRow, spki: string, sig: string | null): RekorEntry[] {
  const whose = found.map((e) => ({ e, is: whoseEntry(e, row.manifest_sha256, spki, sig) }));
  const second = whose.find((x) => x.is === 'second');
  if (second && sig !== null) throw new Error(`STOP: the log holds entry ${second.e.id}, an envelope signature of key ${row.key_id} over this manifest that is not ours. Only the key can make one: tell the owner`);
  return whose.filter((x) => x.is !== 'other').map((x) => x.e).sort((x, y) => x.logIndex - y.logIndex);
}

/** The channel's cutover serial. */
const cutover = (list: ReleaseFile) => (list.channel === 'prod' ? 1 : list.signed![0].serial);

/** Why an app of the channel would refuse the document, under any root; and what does not agree with its row. */
function offlineReasons(c: SignContext, m: Master, served: Buffer, done: Completion, sig: Buffer): string[] {
  const { serial } = servedManifest(served);
  const roots = verifyTlogs({
    baseUrl: RELEASE_TLOG_URLS[c.channel], fromSerial: cutover(m.list), manifestKeys: c.manifestKeys, documents: [{ name: 'the served document', bytes: served }], roots: m.roots,
  }, (q) => (c.go ?? runGo)('verify', q)).get('the served document')!;
  const out = [...roots.values()].flat();
  const large = documentTooLarge(served);
  if (large) out.push('document_too_large');
  // The size is the one thing servedRowProblems would say twice.
  const tlog = Buffer.from((JSON.parse(served.toString('utf8')) as { tlog: string }).tlog, 'base64');
  if (!large && tlog.length <= RECORD_LIMITS.tlog) {
    const { unserved: _, ...row } = done;
    const list = JSON.parse(listWithRow(m.list, serial, { state: 'logged', ...row, sig: sig.toString('base64') })) as ReleaseFile;
    out.push(...servedRowProblems(served, list));
  }
  return out;
}

const readCompletion = (c: SignContext, serial: number) => JSON.parse(readFileSync(file(c, 'row', serial), 'utf8')) as Completion;

/** The files that hold `sig`, which is over another message than the envelope's and never public before the publication. */
const SECRET = ['unlogged', 'served'] as const;

/** Step 8's end, run again as often as needed: the backup, the row in the working tree's list; for a spent serial, `sig` destroyed. */
function finish(c: SignContext, a: Approved): SignResult {
  const s = a.row.serial;
  const done = readCompletion(c, s);
  const completed = listWithRow(a.list, s, { state: 'logged', ...done });
  if (done.unserved) destroy(c, s, SECRET);
  else {
    const problem = backupProblem(c);
    if (problem) throw new Error(problem);
    const { sig } = JSON.parse(readFileSync(file(c, 'served', s), 'utf8')) as { sig: string };
    if (sha256Hex(Buffer.from(sig, 'base64')) !== done.sig_sha256) throw new Error(`${file(c, 'served', s)} does not carry the sig of its row`);
    mirror(c, s, ['served']);
    c.say(`backup: ${join(c.backup!, copyName(c, 'served', s))}`);
  }
  putList(c, a, completed, []);
  const problems = treeProblems(c);
  if (problems.length) throw new Error(`the row is completed, but check:manifest would refuse this branch:\n  ${problems.join('\n  ')}`);
  c.say(`serial ${s}: its row is completed in ${listPath(c)}${done.unserved ? ' (unserved)' : ''}`);
  return { serial: s, served: !done.unserved };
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
    if (ORDER.slice(1).some((x) => has(c, x, serial)) || has(c, 'abandoned', serial)) throw new Error(`${standing(c, serial)}: a serial is used once`);
    const row: SignedRow = { serial, state: 'pending', key_id: keyId(key), manifest_sha256: sha256Hex(manifest), issued_at: base.issued_at, release_patch: i.patch };
    const text = listText({ ...list, signed_serial: serial, signed: [...(list.signed ?? []), row] });
    await checkedChange(c, [listFile(c)], () => replace(listFile(c), text), () => {
      rmSync(file(c, 'manifest', serial), { force: true }); // an intent that was never merged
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
  recordedDocument(c, m, row, doc);
}

/** Checks a served document against its completed row and every root of origin/master; returns its sig. */
function recordedDocument(c: SignContext, m: Master, row: SignedRow, doc: Buffer): string {
  if (row.unserved) throw new Error(`serial ${row.serial} is unserved: its document is never served`);
  const { sig } = JSON.parse(doc.toString('utf8')) as { sig: string };
  if (sha256Hex(Buffer.from(sig, 'base64')) !== row.sig_sha256) throw new Error(`the document's sig is not the one its row records`);
  const reasons = offlineReasons(c, m, doc, row as Completion, Buffer.from(sig, 'base64'));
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
    // Without a canary, the publication's pull request completes the row too.
    let done = row;
    if (row.state === 'pending') {
      if (!has(c, 'row', serial)) throw new Error(`serial ${serial} is not completed: run sign`);
      done = { ...row, state: 'logged', ...readCompletion(c, serial) };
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
    const text = listWithRow(withFailure(m.list, row, failed), serial, { unserved: true });
    await checkedChange(c, [listFile(c)], () => putList(c, m, text, []), () => destroy(c, serial, SECRET));
    c.say(`serial ${serial}: marked unserved in ${listPath(c)}. Remove the canary phone's copy too.`);
  });
}

/** Gives a serial up before its upload: what was signed is destroyed, and this machine never signs it again. */
export function abandon(c: SignContext, serial: number, failed?: number): Promise<void> {
  return locked(c, async () => {
    const m = master(c);
    const row = openRow(m.list);
    if (row?.serial !== serial || row.state !== 'pending') throw new Error(`serial ${serial} is not a pending row on origin/master`);
    const noBackup = backupProblem(c);
    if (c.backup && noBackup) throw new Error(noBackup);
    // Without the files of `intent` or `sign` this machine can't tell whether another run, or this one before a loss, got to the upload.
    if (noBackup && !has(c, 'manifest', serial)) throw new Error(`nothing is known here of serial ${serial}: give the backup medium (--backup), which knows whether its upload has started`);
    if (started(c, serial) || (['entry', 'row'] as const).some((x) => has(c, x, serial) || hasCopy(c, x, serial))) throw new Error(`${standing(c, serial)}: its upload has started, so it can no longer be abandoned; run sign until it is logged, then unserve it`);
    const text = listWithRow(withFailure(m.list, row, failed), serial, { state: 'abandoned' });
    await checkedChange(c, [listFile(c)], () => putList(c, m, text, []), () => {
      if (!has(c, 'abandoned', serial)) writeNew(file(c, 'abandoned', serial), `${seconds(c.now().getTime())}\n`);
      destroy(c, serial, ['unlogged', 'envelope', 'timestamp']);
    });
    c.say(`serial ${serial}: marked abandoned in ${listPath(c)}`);
  });
}

// ---- vaultctl ----------------------------------------------------------------------

export type SigningKey =
  /** Key A, in KMS. */
  | { readonly kind: 'kms'; readonly keyArg: string; readonly env: Record<string, string> }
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
  const make = (cmd: { sign: string; importSig: string; digest: string[]; option: string }, sigFile: string | undefined) => (manifest: string, spki: string, out: string) =>
    pinned(spki, (pin) => {
      if (key.kind === 'offline') {
        if (!sigFile) {
          const { digest_sha256 } = JSON.parse(run(['digest', ...cmd.digest, '-in', manifest])) as { digest_sha256: string };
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
    sign: make({ sign: 'sign', importSig: 'import-sig', digest: [], option: '--served-sig' }, offline?.servedSig),
    signEnvelope: make({ sign: 'sign-envelope', importSig: 'import-envelope-sig', digest: ['-envelope'], option: '--envelope-sig' }, offline?.envelopeSig),
  };
}
