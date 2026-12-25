/**
 * The record of signed manifests, read from git (VAULT-RELEASES §7.1; the
 * rules are lib/vault/release-record.ts), and the offline check of every
 * committed served document's `tlog` against every TrustedRoot of its
 * channel, by scripts/release-log (`go run . -verify`). Run by check:manifest.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Channel, RELEASE_ROOT_DIRS, RELEASE_TLOG_URLS, SERVED_PATHS, releaseFilePath } from '../../lib/vault/release-list';
import { ListVersion, cutoverSerial, loggedDocuments, recordHistoryProblems } from '../../lib/vault/release-record';
import { filesUnder } from '../../lib/vault/release-log-synthetic';

const git = (root: string, args: string[], input?: string) =>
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
 * its first parent) or that merged a parent with another list; then the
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

  const out: ListVersion[] = [];
  let was: (string | null)[] = [null, null];
  for (const [commit, , ...others] of chain) {
    const is = [blobs.get(`${commit}:${listPath}`)!, blobs.get(`${commit}:${servedPath}`)!];
    const merged = others.filter((o) => blobs.get(`${o}:${listPath}`) !== is[0]);
    if (is[0] !== was[0] || is[1] !== was[1] || merged.length) {
      out.push({ commit, list: text(is[0]), served: read(is[1]), otherParents: merged.map((o) => ({ commit: o, list: text(blobs.get(`${o}:${listPath}`)!) })) });
    }
    was = is;
  }

  const file = (p: string) => (existsSync(join(root, p)) ? readFileSync(join(root, p)) : null);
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
 * Checks each document offline, as an app does, under each root. Fails
 * closed: no root, a check that does not run, or an answer that does not
 * name every document under every root, is a problem.
 */
export function verifyTlogs(c: TlogCheck, run: (request: string) => string = runGoVerify): string[] {
  if (!c.documents.length) return [];
  if (!c.roots.length) return ['a served document has a tlog, but the channel has no TrustedRoot to check it against'];
  const named = (x: readonly NamedBytes[]) => x.map((f) => ({ name: f.name, bytes: f.bytes.toString('base64') }));
  try {
    const answer = JSON.parse(run(JSON.stringify({
      base_url: c.baseUrl, from_serial: c.fromSerial, manifest_keys: c.manifestKeys, documents: named(c.documents), roots: named(c.roots),
    }))) as { results?: { document: string; root: string; reasons: string[] }[] };
    const out: string[] = [];
    for (const d of c.documents) {
      for (const r of c.roots) {
        const got = (answer.results ?? []).filter((x) => x.document === d.name && x.root === r.name);
        if (got.length !== 1 || !Array.isArray(got[0].reasons)) out.push(`${d.name}: the offline check gave no result under ${r.name}`);
        else if (got[0].reasons.length) out.push(`${d.name}: its tlog does not verify under ${r.name}: ${got[0].reasons.join(', ')}`);
      }
    }
    return out;
  } catch (e) {
    const stderr = String((e as { stderr?: unknown }).stderr ?? '').trim();
    return [`the offline check of the served tlog (scripts/release-log, needs Go) did not run: ${stderr || (e as Error).message}`];
  }
}

/** Every problem of a channel's record: its history, and the offline check of every committed served document with a `tlog`. */
export function checkRecord(
  c: { root: string; channel: Channel; account: string; manifestKeys: readonly string[]; now?: Date },
  run: (request: string) => string = runGoVerify,
): string[] {
  const versions = listVersions(c.root, c.channel);
  const problems = recordHistoryProblems(c.channel, c.account, versions, c.now);
  const documents = loggedDocuments(versions);
  if (!documents.length) return problems;
  const fromSerial = cutoverSerial(versions, c.channel);
  if (fromSerial === null) return [...problems, `${c.channel}: a committed served document has a tlog, but the list has no cutover serial to check it with`];
  const roots: NamedBytes[] = [];
  for (const f of filesUnder(c.root, RELEASE_ROOT_DIRS[c.channel])) {
    if ('bytes' in f) roots.push({ name: f.path, bytes: f.bytes });
    else problems.push(`${c.channel}: ${f.path} is a ${f.other}, not a TrustedRoot`);
  }
  return [...problems, ...verifyTlogs({ baseUrl: RELEASE_TLOG_URLS[c.channel], fromSerial, manifestKeys: c.manifestKeys, documents, roots }, run).map((s) => `${c.channel}: ${s}`)];
}
