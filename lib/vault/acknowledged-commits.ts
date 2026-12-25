/**
 * The way back from a commit that `check:manifest` can never pass
 * (VAULT-RELEASES §7.1, erratum 0.1.44): the history rules judge every
 * commit of `master` for ever, so one that broke a rule would block every
 * later merge. `vault/releases/<channel>.acknowledged.json` names such
 * commits, each with the reason, approved by the owner (a code-owned path).
 *
 * An acknowledged commit is **passed over**: it never becomes the state the
 * next commit is compared with, which is judged against the last version
 * before it (judgeHistory, release-record.ts). So what it lost must be back,
 * and restoring the last good version is no step at all. The state checked
 * in now is never silenced. An entry whose commit has no problem is itself a
 * problem.
 */
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Channel } from './release-list';
import { duplicateMembers } from './release-log-synthetic';

export const acknowledgedPath = (channel: Channel) => `vault/releases/${channel}.acknowledged.json`;

export class Acknowledged {
  private readonly used = new Set<string>();
  private constructor(private readonly path: string, private readonly commits: readonly string[]) {}

  /** Parses the file's text; null: the channel has none. */
  static parse(text: string | null, channel: Channel): Acknowledged {
    const path = acknowledgedPath(channel);
    const bad = (what: string): never => {
      throw new Error(`${path}: ${what}`);
    };
    if (text === null) return new Acknowledged(path, []);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      bad('not JSON');
    }
    if (duplicateMembers(text).length) bad('a member name is repeated in one object');
    if (!Array.isArray(raw)) return bad('must be an array of {commit, reason}');
    const commits = raw.map((e: unknown) => {
      const { commit, reason, ...rest } = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
      if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit)) return bad('commit must be a full commit ID, 40 lowercase hex');
      if (typeof reason !== 'string' || !reason.trim()) bad(`${commit}: needs its reason`);
      if (Object.keys(rest).length) bad(`${commit}: unknown member ${JSON.stringify(Object.keys(rest)[0])}`);
      return commit;
    });
    if (new Set(commits).size !== commits.length) bad('a commit is listed twice');
    return new Acknowledged(path, commits);
  }

  static read(root: string, channel: Channel): Acknowledged {
    const p = join(root, acknowledgedPath(channel));
    const st = lstatSync(p, { throwIfNoEntry: false });
    if (st && !st.isFile()) throw new Error(`${acknowledgedPath(channel)}: not a regular file`);
    return Acknowledged.parse(st ? readFileSync(p, 'utf8') : null, channel);
  }

  has(commit: string): boolean {
    return this.commits.includes(commit);
  }

  /** Asked where a problem was found at `commit`: true if it is acknowledged. */
  silences(commit: string): boolean {
    if (!this.commits.includes(commit)) return false;
    this.used.add(commit);
    return true;
  }

  /** The entries that silenced nothing, once every check has run. */
  unusedProblems(): string[] {
    return this.commits.filter((c) => !this.used.has(c)).map((c) => `${this.path}: ${c} has no problem to acknowledge (or is not a commit of this history): take it out`);
  }
}
