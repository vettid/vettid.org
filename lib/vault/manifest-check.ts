/**
 * The manifest check (VAULT-RELEASES §7, `npm run check:manifest`): what
 * must hold for a channel's committed, served manifest. Pure; the git and
 * file reading is scripts/vault/check-manifest.ts.
 *
 *  - the release file is valid (lib/vault/release-list.ts);
 *  - nothing is served while no release is listed, and something is served
 *    once one is;
 *  - the served document verifies under a pinned key, within the size
 *    limits, and its manifest bytes parse strictly;
 *  - those bytes are exactly a fresh render of the release file (so the
 *    file, CDK and the manifest cannot disagree);
 *  - the serial is no higher than `signed_serial` (a serial is never
 *    reused), and every published version in git history is a valid
 *    successor of the one before (serial strictly increasing, no release
 *    dropped before it is removed, statuses only forward, PCRs, keys and
 *    publication dates unchanged);
 *  - statuses and dates are consistent (§3.2, §3.5);
 *  - every PCR0 a listed release's key admits is listed (§11.10.1);
 *  - a rescue always has a target (VAULT-RELEASES 0.1.24 §3.5): every
 *    removed release that can still be rescued is admitted by the newest
 *    active release's key; a published release that is removed carries
 *    its `ends_at` (the rescue window counts from it); a rescue in
 *    progress is within its window;
 *  - a channel has at most one candidate (§7.1).
 *
 * The record of signed manifests, and how it may change, is
 * lib/vault/release-record.ts.
 */
import { ManifestError, parseManifest, verifyServed } from '../../lambda/shared/manifest';
import {
  ManifestEntry,
  ReleaseFile,
  consistencyProblems,
  manifestEntries,
  admittedExtraProblems,
  candidateProblems,
  renderManifest,
  rescueOverdueProblems,
  rescueTargetProblems,
  successorProblems,
} from './release-list';

export interface HistoryVersion {
  /** The commit (for messages). */
  commit: string;
  /** The served document at that commit, or null where the file did not exist. */
  served: Buffer | null;
}

export interface ChannelCheck {
  channel: string;
  file: ReleaseFile;
  /** The served document now (working tree), or null. */
  served: Buffer | null;
  /** The time of the check (default: now); read for a rescue in progress and a keyless candidate's list (rescueOverdueProblems, admittedExtraProblems). */
  now?: Date;
  pinnedKeys: readonly string[];
  /**
   * Earlier versions of the served file, oldest first, without the
   * acknowledged commits (servedHistory, release-record.ts). A version with
   * the bytes of the one before it is no new version.
   */
  history: readonly HistoryVersion[];
}

interface Parsed {
  serial: number;
  issued_at: string;
  releases: ManifestEntry[];
}

/** The manifest inside a served document, parsed but not verified (history). */
export function servedManifest(served: Buffer): Parsed {
  let doc: { manifest?: unknown };
  try {
    doc = JSON.parse(served.toString('utf8'));
  } catch {
    throw new ManifestError('served', 'served document is not JSON');
  }
  if (typeof doc?.manifest !== 'string') throw new ManifestError('served', 'served document has no manifest');
  return toParsed(parseManifest(Buffer.from(doc.manifest, 'base64')));
}

const toParsed = (m: { serial: number; issued_at: string; releases: ManifestEntry[] | { status: string }[] }): Parsed => ({
  serial: m.serial,
  issued_at: m.issued_at,
  releases: m.releases as ManifestEntry[],
});

/**
 * What `vault:manifest sign` refuses before it signs the manifest of
 * `file` with `serial` and `issuedAt` after `prev` (the served manifest,
 * or null): status and date consistency, a rescue target for every
 * removed release still in its window, a keyless candidate's list, and
 * the successor rules.
 */
export function signProblems(file: ReleaseFile, serial: number, issuedAt: string, prev: { serial: number; releases: readonly ManifestEntry[] } | null, now: Date = new Date()): string[] {
  const entries = manifestEntries(file);
  return [
    ...consistencyProblems(entries, issuedAt),
    ...rescueTargetProblems(file, issuedAt),
    ...admittedExtraProblems(file, now),
    ...candidateProblems(file),
    ...(prev ? successorProblems(prev, { serial, releases: entries }) : []),
  ];
}

/**
 * From a channel's cutover on, a serial is signed and published through its
 * row (VAULT-RELEASES §7.1 "Signing"). `vault:manifest` cannot do that yet
 * (W12), so its `sign` and `publish` refuse a list that holds a row, and
 * production's always: its cutover serial is 1 (§7.1 "Cutover").
 */
export function recordNotSupported(file: ReleaseFile): string[] {
  const cutover = file.signed?.[0]?.serial ?? (file.channel === 'prod' ? 1 : null);
  return cutover === null ? [] : [`every ${file.channel} manifest from serial ${cutover} on is signed and published through its row in the record; this command cannot do that yet (VAULT-RELEASES §7.1, W12)`];
}

export function checkChannel(c: ChannelCheck): string[] {
  const out: string[] = [];
  const p = (s: string) => out.push(`${c.channel}: ${s}`);
  const entries = manifestEntries(c.file);

  // History: every published version is a valid successor of the previous one.
  const versions: { commit: string; m: Parsed | null }[] = [];
  let last: Buffer | null = null;
  for (const h of c.history) {
    if (h.served ? last?.equals(h.served) : versions[versions.length - 1]?.m === null) continue;
    last = h.served ?? last;
    if (!h.served) {
      versions.push({ commit: h.commit, m: null });
      continue;
    }
    try {
      versions.push({ commit: h.commit, m: servedManifest(h.served) });
    } catch (e) {
      p(`the version at ${h.commit.slice(0, 12)} does not parse: ${(e as Error).message}`);
    }
  }

  let current: Parsed | null = null;
  if (!c.served) {
    if (entries.length) p(`vault/releases/${c.channel}.json lists releases for the manifest, but no manifest is served (publish it: scripts/vault/manifest.ts publish)`);
  } else {
    try {
      current = toParsed(verifyServed(c.served, c.pinnedKeys));
    } catch (e) {
      p(`the served manifest does not verify under the pinned keys: ${(e as Error).message}`);
    }
  }
  if (current) {
    if (!entries.length) {
      p('a manifest is served, but the release file lists no release for it');
    } else {
      const expected = renderManifest(current.serial, current.issued_at, entries);
      const doc = JSON.parse(c.served!.toString('utf8')) as { manifest: string };
      if (!expected.equals(Buffer.from(doc.manifest, 'base64'))) {
        p(`the served manifest is not a render of vault/releases/${c.channel}.json (edit the file and sign and publish a new manifest; never edit the served file by hand)`);
      }
    }
    if (current.serial > c.file.signed_serial) p(`serial ${current.serial} is above signed_serial ${c.file.signed_serial} (the signing script raises it before signing)`);
    for (const s of consistencyProblems(current.releases, current.issued_at)) p(s);
    const listed = new Set(current.releases.map((r) => r.pcr0));
    for (const e of c.file.releases) {
      for (const a of e.admitted_pcr0s) {
        if (!listed.has(a)) p(`release ${e.release}'s key admits a PCR0 the manifest does not list (§11.10.1: every admitted PCR0 stays listed)`);
      }
    }
    for (const s of rescueTargetProblems(c.file, current.issued_at)) p(s);
    // The rescue window counts from ends_at: a release that was ever published as running must carry it once removed.
    for (const e of current.releases.filter((r) => r.status === 'removed' && !r.ends_at)) {
      if (versions.some((v) => v.m?.releases.some((r) => r.release === e.release && r.status !== 'removed'))) {
        p(`release ${e.release} was published and is now removed without ends_at: set ends_at to the time it ended (its rescue window counts from it, VAULT-RELEASES §3.5)`);
      }
    }
  }
  for (const s of [...rescueOverdueProblems(c.file, c.now), ...admittedExtraProblems(c.file, c.now), ...candidateProblems(c.file)]) p(s);

  // The sequence of published versions, ending with the current one.
  const unchanged = !!c.served && !!last?.equals(c.served);
  const seq = unchanged ? versions : [...versions, { commit: 'working tree', m: c.served ? (current ?? safeParse(c.served)) : null }];
  let prev: { commit: string; m: Parsed } | null = null;
  for (const v of seq) {
    if (!v.m) {
      if (prev) p(`the served manifest was deleted at ${v.commit.slice(0, 12)} after serial ${prev.m.serial} was published (it must stay served)`);
      continue;
    }
    if (prev) {
      for (const s of successorProblems(prev.m, v.m)) p(`${v.commit === 'working tree' ? 'now' : v.commit.slice(0, 12)} after ${prev.commit.slice(0, 12)}: ${s}`);
    }
    prev = { commit: v.commit, m: v.m };
  }
  return out;
}

/** How the served document `next` may not follow `prev`, the version before it; a document that does not parse follows nothing. */
export function successionProblems(prev: Buffer | null, next: Buffer): string[] {
  if (prev?.equals(next)) return [];
  let m: Parsed;
  try {
    m = servedManifest(next);
  } catch (e) {
    return [(e as Error).message];
  }
  const before = prev && safeParse(prev);
  return before ? successorProblems(before, m) : [];
}

function safeParse(served: Buffer): Parsed | null {
  try {
    return servedManifest(served);
  } catch {
    return null;
  }
}
