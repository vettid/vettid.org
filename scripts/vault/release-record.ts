/**
 * The record of signed manifests, read from git (VAULT-RELEASES §7.1; the
 * rules are lib/vault/release-record.ts), and the offline check of every
 * committed served document's `tlog`, by scripts/release-log (`go run .
 * -verify`). Run by check:manifest.
 *
 * The document served now must verify under every TrustedRoot of its channel
 * and a pinned key: any supported app must accept it. An older one is held to
 * what its own commit's run required: every TrustedRoot of the commit that
 * added it, and a key pinned then, so a pinned or a retired one (erratum
 * 0.1.44).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { RETIRED_MANIFEST_KEYS, channelVault } from '../../lib/config';
import type { Acknowledged } from '../../lib/vault/acknowledged-commits';
import type { HistoryVersion } from '../../lib/vault/manifest-check';
import { Channel, RELEASE_ROOT_DIRS, RELEASE_TLOG_URLS, SERVED_PATHS, releaseFilePath } from '../../lib/vault/release-list';
import { ListVersion, RecordRules, cutoverSerial, loggedDocuments, recordHistoryProblems, servedHistory } from '../../lib/vault/release-record';
import { filesUnder } from '../../lib/vault/release-log-synthetic';

/** git on `root`, seeing the commits as they are (no `git replace`). */
export const git = (root: string, args: string[], input?: string) =>
  execFileSync('git', ['--no-replace-objects', '-C', root, ...args], { input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 ** 28 });

/** Throws in a shallow clone: its history, and so what a commit's first parent held, is cut off. */
export function requireFullHistory(root: string): void {
  if (git(root, ['rev-parse', '--is-shallow-repository']).toString().trim() !== 'false') {
    throw new Error('check:manifest needs the full git history (a shallow clone cannot show what changed): check out with fetch-depth: 0, or run git fetch --unshallow');
  }
}

const isBlob = (mode: string) => mode.startsWith('100');

/** The files of the channel's TrustedRoot folder in a commit. */
function rootFiles(root: string, commit: string, channel: Channel): { mode: string; id: string; path: string }[] {
  return git(root, ['ls-tree', '-r', '-z', commit, '--', RELEASE_ROOT_DIRS[channel]]).toString('utf8').split('\0').filter(Boolean).map((l) => {
    const [meta, path] = l.split('\t');
    const [mode, , id] = meta.split(' ');
    return { mode, id, path };
  });
}

/**
 * The versions of a channel's release list and served file along HEAD's
 * first parents, oldest first: one per commit that changed either (against
 * its first parent), is a merge, or follows an acknowledged commit; then the
 * working tree, where it differs from HEAD or HEAD is acknowledged. Every
 * commit of the chain is looked at (no path simplification, which could
 * follow another parent).
 */
export function listVersions(root: string, channel: Channel, acknowledged?: Acknowledged): ListVersion[] {
  requireFullHistory(root);
  const listPath = releaseFilePath('', channel).replace(/^\//, '');
  const servedPath = SERVED_PATHS[channel];
  const contents = new Map<string, Buffer>();
  const read = (id: string | null) => {
    if (id === null) return null;
    if (!contents.has(id)) contents.set(id, git(root, ['cat-file', 'blob', id]));
    return contents.get(id)!;
  };
  const text = (id: string | null) => read(id)?.toString('utf8') ?? null;
  const identity = (files: { mode: string; id: string; path: string }[]) => files.map((f) => `${f.path} ${isBlob(f.mode) ? f.id : f.mode}`).sort().join('\n');
  const rootsAt = (commit: string) => () => identity(rootFiles(root, commit, channel));

  /**
   * True if no merge may stand in this history any more: the list held a
   * row (or could not be read) in any commit up to this one, on any parent's
   * side, as a row may be gone from the parents themselves. Production's
   * rules hold from its list's first commit on.
   */
  const noMerge = (commit: string) => {
    const commits = git(root, ['rev-list', '--full-history', commit, '--', listPath]).toString().split('\n').filter(Boolean);
    if (channel === 'prod') return commits.length > 0;
    return commits.some((c) => {
      if (!git(root, ['ls-tree', c, '--', listPath]).length) return false;
      try {
        const { signed } = JSON.parse(git(root, ['cat-file', 'blob', `${c}:${listPath}`]).toString('utf8')) as { signed?: unknown };
        return signed !== undefined && !(Array.isArray(signed) && !signed.length);
      } catch {
        return true;
      }
    });
  };

  /** The versions along the first parents of `tip`; `past`: a merge at the tip itself is one that stands in the history. */
  const walk = (tip: string, past: boolean): ListVersion[] => {
    const chain = git(root, ['rev-list', '--first-parent', '--reverse', '--parents', tip]).toString().trim().split('\n').map((l) => l.split(' '));
    // The blob of each path at each commit of the chain, and at each merged parent.
    const names = [...new Set(chain.flatMap(([c, , ...others]) => [`${c}:${listPath}`, `${c}:${servedPath}`, ...others.map((o) => `${o}:${listPath}`)]))];
    const found = git(root, ['cat-file', '--batch-check=%(objecttype) %(objectname)'], `${names.join('\n')}\n`).toString().trim().split('\n');
    if (found.length !== names.length) throw new Error('git cat-file did not answer for every commit');
    const blobs = new Map(names.map((n, i): [string, string | null] => {
      if (found[i] === `${n} missing`) return [n, null];
      const [type, id] = found[i].split(' ');
      if (type !== 'blob') throw new Error(`${n} is not a file (${found[i]})`);
      return [n, id];
    }));

    const out: ListVersion[] = [];
    let was: (string | null)[] = [null, null];
    let after = false; // the first parent is acknowledged
    for (const [commit, parent, ...others] of chain) {
      const is = [blobs.get(`${commit}:${listPath}`)!, blobs.get(`${commit}:${servedPath}`)!];
      const merge = others.length > 0;
      const known = !!acknowledged?.has(commit);
      if (is[0] !== was[0] || is[1] !== was[1] || merge || after || known) {
        out.push({
          commit, merge, list: text(is[0]), served: read(is[1]),
          pastMerge: merge && (past || known || commit !== tip) && noMerge(commit),
          otherParents: others.filter((o) => blobs.get(`${o}:${listPath}`) !== is[0]).map((o) => ({ commit: o, list: text(blobs.get(`${o}:${listPath}`)!) })),
          parentHistories: known ? others.map((o) => walk(o, true)) : [],
          roots: rootsAt(commit), rootsBefore: parent ? rootsAt(parent) : () => '',
        });
      }
      was = is;
      after = known;
    }
    return out;
  };

  const head = git(root, ['rev-parse', 'HEAD']).toString().trim();
  const out = walk(head, false);
  const top = realpathSync(root);
  const file = (p: string) => {
    const full = join(top, p);
    if (!lstatSync(full, { throwIfNoEntry: false })) return null;
    // Committed, a symlink is read as its target's name; here it would be followed.
    if (!existsSync(full) || realpathSync(full) !== full || !lstatSync(full).isFile()) throw new Error(`${p} is not a regular file in the working tree (a symlink?)`);
    return readFileSync(full);
  };
  const now = { list: file(listPath)?.toString('utf8') ?? null, served: file(servedPath) };
  const last = out[out.length - 1] ?? { list: null, served: null };
  const same = now.list === last.list && (now.served && last.served ? now.served.equals(last.served) : now.served === last.served);
  if (!same || acknowledged?.has(head)) {
    const roots = () => identity(filesUnder(root, RELEASE_ROOT_DIRS[channel]).map((f) => ('bytes' in f ? { mode: '100644', id: blobId(f.bytes), path: f.path } : { mode: f.other, id: '', path: f.path })));
    out.push({ commit: 'working tree', ...now, roots, rootsBefore: rootsAt(head) });
  }
  return out;
}

/** git's object ID of a file's bytes. */
const blobId = (b: Buffer) => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');

interface NamedBytes {
  name: string;
  bytes: Buffer;
}

export interface TlogCheck {
  baseUrl: string;
  fromSerial: number;
  manifestKeys: readonly string[];
  documents: readonly NamedBytes[];
  roots: readonly NamedBytes[];
}

/** Runs the offline check: a JSON request in, a JSON answer out (scripts/release-log/check.go). */
export const runGoVerify = (request: string): string =>
  execFileSync('go', ['run', '.', '-verify'], { cwd: join(__dirname, '..', 'release-log'), input: request, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 2 ** 26 });

/**
 * Checks each document offline, as an app does, under each root: the
 * reasons it fails, by document and root (none: it passes). Throws unless
 * the check ran and answered for exactly those pairs, once each.
 */
export function verifyTlogs(c: TlogCheck, run: (request: string) => string = runGoVerify): Map<string, Map<string, string[]>> {
  if (!c.roots.length) throw new Error('there is no TrustedRoot to check it against');
  const named = (x: readonly NamedBytes[]) => x.map((f) => ({ name: f.name, bytes: f.bytes.toString('base64') }));
  let answer: { results?: { document: string; root: string; reasons: string[] }[] };
  try {
    answer = JSON.parse(run(JSON.stringify({
      base_url: c.baseUrl, from_serial: c.fromSerial, manifest_keys: c.manifestKeys, documents: named(c.documents), roots: named(c.roots),
    })));
  } catch (e) {
    const stderr = String((e as { stderr?: unknown }).stderr ?? '').trim();
    throw new Error(`the offline check (scripts/release-log, needs Go) did not run: ${stderr || (e as Error).message}`);
  }
  const results = answer.results ?? [];
  const out = new Map(c.documents.map((d) => [d.name, new Map<string, string[]>()]));
  for (const d of c.documents) {
    for (const r of c.roots) {
      const got = results.filter((x) => x.document === d.name && x.root === r.name);
      if (got.length !== 1 || !Array.isArray(got[0].reasons)) throw new Error(`the offline check gave no single result for ${d.name} under ${r.name}`);
      out.get(d.name)!.set(r.name, got[0].reasons);
    }
  }
  if (results.length !== c.documents.length * c.roots.length) throw new Error('the offline check gave a result that was not asked for');
  return out;
}

export interface RecordCheck {
  channel: Channel;
  account: string;
  manifestKeys: readonly string[];
  retiredKeys: readonly string[];
}

/** What lib/config.ts gives the check for a channel. */
export function recordConfig(channel: Channel): RecordCheck {
  const { vault } = channelVault(channel);
  return { channel, account: vault.account, manifestKeys: vault.manifestKeys, retiredKeys: RETIRED_MANIFEST_KEYS[channel] };
}

export interface RecordResult {
  problems: string[];
  /** The served file's earlier versions, for checkChannel. */
  history: HistoryVersion[];
}

/** Every problem of a channel's record: its history, and the offline check of every committed served document with a `tlog`. */
export function checkRecord(
  c: RecordCheck & { root: string; now?: Date; acknowledged?: Acknowledged },
  run: (request: string) => string = runGoVerify,
): RecordResult {
  const { channel, acknowledged } = c;
  const versions = listVersions(c.root, channel, acknowledged);
  const { current, older } = loggedDocuments(versions, acknowledged);
  const problems: string[] = [];
  const documents = new Map<string, string[]>();
  if (current || older.length) {
    try {
      checkDocuments();
    } catch (e) {
      // It did not run, or gave no complete answer: no commit is to blame, so no acknowledgment silences it.
      documents.clear();
      problems.push(`${channel}: ${(e as Error).message}`);
    }
  }
  const rules: RecordRules = { ...c, documents };
  return { problems: [...recordHistoryProblems(channel, versions, rules), ...problems], history: servedHistory(channel, versions, rules) };

  function checkDocuments(): void {
    const fromSerial = cutoverSerial(versions, channel, acknowledged);
    if (fromSerial === null) {
      // The document itself is judged with its commit (it has a tlog, but signed has no row).
      if (current) problems.push(`${channel}: a committed served document has a tlog, but the list has no cutover serial to check it with`);
      return;
    }
    const verify = (manifestKeys: readonly string[], docs: readonly NamedBytes[], roots: readonly NamedBytes[]) =>
      verifyTlogs({ baseUrl: RELEASE_TLOG_URLS[channel], fromSerial, manifestKeys, documents: docs, roots }, run);

    if (current) {
      const now: string[] = [];
      const roots: NamedBytes[] = [];
      for (const f of filesUnder(c.root, RELEASE_ROOT_DIRS[channel])) {
        if ('bytes' in f) roots.push({ name: f.path, bytes: f.bytes });
        else now.push(`${f.path} is a ${f.other}, not a TrustedRoot`);
      }
      if (!roots.length) now.push('there is no TrustedRoot to check it against');
      else {
        for (const [root, reasons] of verify(c.manifestKeys, [current], roots).get(current.name)!) {
          if (reasons.length) now.push(`its tlog does not verify under ${root}: ${reasons.join(', ')}`);
        }
      }
      problems.push(...now.map((s) => `${channel}, now: ${current.name}: ${s}`));
    }

    // The older ones, one run for each set of roots they were added under.
    const sets = new Map<string, { roots: NamedBytes[]; documents: typeof older }>();
    for (const d of older) {
      const files = rootFiles(c.root, d.commit, channel);
      const key = JSON.stringify(files);
      const odd = files.filter((f) => !isBlob(f.mode)).map((f) => `${f.path} is not a regular file in its commit`);
      if (!files.length) odd.push('its commit has no TrustedRoot to check it against');
      documents.set(d.commit, odd.map((s) => `${d.name}: ${s}`));
      const roots = files.filter((f) => isBlob(f.mode)).map((f) => ({ name: f.path, bytes: git(c.root, ['cat-file', 'blob', f.id]) }));
      if (!roots.length) continue;
      if (!sets.has(key)) sets.set(key, { roots, documents: [] });
      sets.get(key)!.documents.push(d);
    }
    for (const { roots, documents: docs } of sets.values()) {
      const got = verify([...c.manifestKeys, ...c.retiredKeys], docs, roots);
      for (const d of docs) {
        for (const [root, reasons] of got.get(d.name)!) {
          if (reasons.length) documents.get(d.commit)!.push(`${d.name}: its tlog does not verify under its commit's ${root}: ${reasons.join(', ')}`);
        }
      }
    }
  }
}
