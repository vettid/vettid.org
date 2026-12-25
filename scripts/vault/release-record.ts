/**
 * The record of signed manifests, read from git (VAULT-RELEASES §7.1; the
 * rules are lib/vault/release-record.ts), and the offline check of every
 * committed served document's `tlog`, by scripts/release-log (`go run .
 * -verify`). Run by check:manifest.
 *
 * The document served now must verify under every TrustedRoot of its channel
 * and a pinned key: any supported app must accept it. An older one is only
 * shown to have been logged: under one TrustedRoot at least of the commit
 * that added it, and a pinned or a retired key (erratum 0.1.44).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { RETIRED_MANIFEST_KEYS, channelVault } from '../../lib/config';
import type { Acknowledged } from '../../lib/vault/acknowledged-commits';
import { Channel, RELEASE_ROOT_DIRS, RELEASE_TLOG_URLS, SERVED_PATHS, releaseFilePath } from '../../lib/vault/release-list';
import { ListVersion, cutoverSerial, loggedDocuments, recordHistoryProblems } from '../../lib/vault/release-record';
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

/**
 * The versions of a channel's release list and served file along HEAD's
 * first parents, oldest first, one per commit that changed either (against
 * its first parent) or is a merge; then the
 * working tree, where it differs from HEAD. Every commit of the chain is
 * looked at (no path simplification, which could follow another parent).
 */
export function listVersions(root: string, channel: Channel): ListVersion[] {
  requireFullHistory(root);
  const listPath = releaseFilePath('', channel).replace(/^\//, '');
  const servedPath = SERVED_PATHS[channel];
  const chain = git(root, ['rev-list', '--first-parent', '--reverse', '--parents', 'HEAD']).toString().trim().split('\n').map((l) => l.split(' '));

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
  const contents = new Map<string, Buffer>();
  const read = (id: string | null) => {
    if (id === null) return null;
    if (!contents.has(id)) contents.set(id, git(root, ['cat-file', 'blob', id]));
    return contents.get(id)!;
  };
  const text = (id: string | null) => read(id)?.toString('utf8') ?? null;
  /** True if the list held a row (or could not be read) in any commit up to this one, on any parent's side: a row may be gone from the parents themselves. */
  const rowBefore = (commit: string) => git(root, ['rev-list', '--full-history', commit, '--', listPath]).toString().split('\n').filter(Boolean).some((c) => {
    if (!git(root, ['ls-tree', c, '--', listPath]).length) return false;
    try {
      const { signed } = JSON.parse(git(root, ['cat-file', 'blob', `${c}:${listPath}`]).toString('utf8')) as { signed?: unknown };
      return signed !== undefined && !(Array.isArray(signed) && !signed.length);
    } catch {
      return true;
    }
  });

  const out: ListVersion[] = [];
  let was: (string | null)[] = [null, null];
  for (const [commit, , ...others] of chain) {
    const is = [blobs.get(`${commit}:${listPath}`)!, blobs.get(`${commit}:${servedPath}`)!];
    const merged = others.filter((o) => blobs.get(`${o}:${listPath}`) !== is[0]);
    if (is[0] !== was[0] || is[1] !== was[1] || others.length) {
      const merge = others.length > 0;
      const pastMerge = merge && commit !== chain[chain.length - 1][0] && rowBefore(commit);
      out.push({ commit, merge, pastMerge, list: text(is[0]), served: read(is[1]), otherParents: merged.map((o) => ({ commit: o, list: text(blobs.get(`${o}:${listPath}`)!) })) });
    }
    was = is;
  }

  const top = realpathSync(root);
  const file = (p: string) => {
    const full = join(top, p);
    if (!lstatSync(full, { throwIfNoEntry: false })) return null;
    // Committed, a symlink is read as its target's name; here it would be followed.
    if (!existsSync(full) || realpathSync(full) !== full || !lstatSync(full).isFile()) throw new Error(`${p} is not a regular file in the working tree (a symlink?)`);
    return readFileSync(full);
  };
  const now = { list: file(listPath)?.toString('utf8') ?? null, served: file(servedPath) };
  const head = out[out.length - 1] ?? { list: null, served: null };
  if (now.list !== head.list || !(now.served && head.served ? now.served.equals(head.served) : now.served === head.served)) out.push({ commit: 'working tree', ...now });
  return out;
}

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

/** The TrustedRoots of the channel in a commit: regular files only. */
function rootsAt(root: string, commit: string, channel: Channel): NamedBytes[] {
  return git(root, ['ls-tree', '-r', '-z', commit, '--', RELEASE_ROOT_DIRS[channel]]).toString('utf8').split('\0').filter(Boolean).flatMap((l) => {
    const [meta, path] = l.split('\t');
    const [mode, , id] = meta.split(' ');
    return mode.startsWith('100') ? [{ name: `${path} (${id.slice(0, 12)})`, bytes: git(root, ['cat-file', 'blob', id]) }] : [];
  });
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

/** Every problem of a channel's record: its history, and the offline check of every committed served document with a `tlog`. */
export function checkRecord(
  c: RecordCheck & { root: string; now?: Date; acknowledged?: Acknowledged },
  run: (request: string) => string = runGoVerify,
): string[] {
  const { channel } = c;
  const versions = listVersions(c.root, channel);
  const problems = recordHistoryProblems(channel, versions, c);
  const { current, older } = loggedDocuments(versions);
  if (!current && !older.length) return problems;
  const fromSerial = cutoverSerial(versions, channel);
  if (fromSerial === null) return [...problems, `${channel}: a committed served document has a tlog, but the list has no cutover serial to check it with`];
  const base = { baseUrl: RELEASE_TLOG_URLS[channel], fromSerial };

  if (current) {
    const p = (s: string) => problems.push(`${channel}, now: ${current.name}: ${s}`);
    const roots: NamedBytes[] = [];
    for (const f of filesUnder(c.root, RELEASE_ROOT_DIRS[channel])) {
      if ('bytes' in f) roots.push({ name: f.path, bytes: f.bytes });
      else p(`${f.path} is a ${f.other}, not a TrustedRoot`);
    }
    try {
      for (const [root, reasons] of verifyTlogs({ ...base, manifestKeys: c.manifestKeys, documents: [current], roots }, run).get(current.name)!) {
        if (reasons.length) p(`its tlog does not verify under ${root}: ${reasons.join(', ')}`);
      }
    } catch (e) {
      p((e as Error).message);
    }
  }

  // The older ones, one run for each set of roots they were added under.
  const sets = new Map<string, { roots: NamedBytes[]; documents: typeof older }>();
  for (const d of older) {
    const roots = rootsAt(c.root, d.commit, channel);
    const key = roots.map((r) => r.name).join('\n');
    if (!sets.has(key)) sets.set(key, { roots, documents: [] });
    sets.get(key)!.documents.push(d);
  }
  for (const { roots, documents } of sets.values()) {
    const p = (d: (typeof older)[number], s: string) => {
      if (!c.acknowledged?.silences(d.commit)) problems.push(`${channel}: ${d.name}: ${s}`);
    };
    try {
      const got = verifyTlogs({ ...base, manifestKeys: [...c.manifestKeys, ...c.retiredKeys], documents, roots }, run);
      for (const d of documents) {
        const each = [...got.get(d.name)!];
        if (!each.some(([, reasons]) => !reasons.length)) p(d, `its tlog verifies under no root of its commit: ${each.map(([r, reasons]) => `${r}: ${reasons.join(', ')}`).join('; ')}`);
      }
    } catch (e) {
      for (const d of documents) p(d, (e as Error).message);
    }
  }
  return problems;
}
