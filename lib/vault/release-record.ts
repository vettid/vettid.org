/**
 * The record of signed manifests over time (VAULT-RELEASES §7.1, "The
 * record of signed manifests" and "Signing", step 2): what `check:manifest`
 * requires of the release list's git history from a channel's cutover on.
 * Pure functions over the list's versions; reading git and running the
 * offline check of the log entries is scripts/vault/release-record.ts. The
 * form of a row, and what one version of the list must satisfy, is
 * validateRecord (lib/vault/release-list.ts).
 *
 * **Which versions.** `master`'s, along first parents: "the commit that adds
 * a row" is the merge commit, never a commit of the pull request's branch,
 * and each version's parent is the first parent. In a pull request's CI run
 * HEAD is GitHub's merge commit, whose first parent is `master`, so it is
 * judged as the merge will be. A merge commit's other parents are read for
 * one thing only: it may not lose, or alter, what the record held there.
 * From the cutover on there is no merge commit but HEAD itself: one could
 * take `master` as its second parent and hide it (erratum 0.1.44).
 *
 * **Judged for ever, or now.** A past commit is judged by what can never
 * change: the form of its record, the step from its first parent, and the
 * render of its unpublished row. What may become stricter (the validation of
 * the list, the consistency of a manifest) is judged for the last version
 * only, which every commit is in its own CI run once `check:manifest` is
 * required on `master`. The way back from an accident is in judgeHistory.
 *
 *  - rows are only added, as `pending`, or moved forward: `pending` to
 *    `logged` or `abandoned`, and a `logged` row gains either `sig` or
 *    `unserved` once; no filled member ever changes;
 *  - one step a commit: a row is added in a commit that neither spends nor
 *    publishes another;
 *  - while a row is unpublished, the list with its `release_patch` applied
 *    renders, with its `issued_at`, to its `manifest_sha256`, and so does the
 *    list before the commit that adds it; now, it is also valid, may follow
 *    the served manifest, and names a pinned key;
 *  - a row is completed with an envelope signature that its key made over
 *    those bytes;
 *  - from the cutover on, the rendered members of `releases` change only in
 *    a row's publication, by exactly its `release_patch`;
 *  - a row gains `sig` in the commit that adds its served file, and every
 *    served file added since the cutover is its row's (servedRowProblems);
 *  - `failed_releases` only grows; a record's entry is deleted in the same
 *    commit; no entry added then or later has a lower number;
 *  - a candidate that a row's `release_patch` names keeps its PCRs and its
 *    sealing key: it is published, or deleted with its record.
 *
 * Production signs nothing without a row (its cutover serial is 1), so its
 * rules hold from the first commit on.
 */
import { createPublicKey, verify } from 'node:crypto';
import { MAX_SERVED, keyId } from '../../lambda/shared/manifest';
import type { Acknowledged } from './acknowledged-commits';
import { HistoryVersion, servedManifest, signProblems, successionProblems } from './manifest-check';
import {
  Channel,
  FailedRelease,
  RECORD_LIMITS,
  ReleaseFile,
  SignedRow,
  applyReleasePatch,
  isUnpublished,
  manifestEntries,
  parseReleaseList,
  renderPatched,
  renderRow,
  sha256Hex,
  strictBase64,
  validateRecord,
} from './release-list';
import { canonical, duplicateMembers } from './release-log-synthetic';

/** The release list and the served file at one commit. */
export interface ListVersion {
  /** The commit, or "working tree". */
  readonly commit: string;
  /** The list's bytes, or null where the file does not exist. */
  readonly list: Buffer | null;
  /** The served document, or null where the file does not exist. */
  readonly served: Buffer | null;
  /** A merge commit's other parents, where their list is not this commit's. */
  readonly otherParents?: readonly { readonly commit: string; readonly list: Buffer | null }[];
  readonly merge?: boolean;
  /** A merge commit that is not HEAD, with a row (in production: with the list) somewhere in its history, on whatever parent's side. */
  readonly pastMerge?: boolean;
  /** What identifies the channel's TrustedRoots in this commit, and in its first parent. */
  readonly roots?: () => string;
  readonly rootsBefore?: () => string;
}

export interface RecordRules {
  /** The channel's vault account. */
  readonly account: string;
  /** The keys the apps pin (SPKI, base64), and those that left the pins. */
  readonly manifestKeys: readonly string[];
  readonly retiredKeys: readonly string[];
  readonly now?: Date;
  readonly acknowledged?: Acknowledged;
  /** What the offline check found of the document a commit added, by commit. */
  readonly documents?: ReadonlyMap<string, readonly string[]>;
}

interface Version {
  file: ReleaseFile;
  rows: readonly SignedRow[];
  failed: readonly FailedRelease[];
}

const NOTHING = (channel: Channel): Version => ({ file: { channel, signed_serial: 0, releases: [] }, rows: [], failed: [] });

/** Parses one version of the list; throws if it is not JSON with entries, or if its record is malformed. */
function parseVersion(list: Buffer | null, channel: Channel): Version {
  if (list === null) return NOTHING(channel);
  const raw = parseReleaseList(list.toString('utf8'), channel);
  validateRecord(raw, channel);
  const file = raw as ReleaseFile;
  if (!Array.isArray(file?.releases) || file.releases.some((e) => !e || typeof e !== 'object')) throw new Error(`vault/releases/${channel}.json: releases must be an array of entries`);
  return { file, rows: file.signed ?? [], failed: file.failed_releases ?? [] };
}

const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
const rowOf = (v: Version, serial: number) => v.rows.find((r) => r.serial === serial);

/** What is wrong with a row's change from `prev` to `next` (both well formed), or null: only forward, and nothing filled changes. */
export function rowMoveProblem(prev: SignedRow, next: SignedRow): string | null {
  if (prev.state !== next.state && prev.state !== 'pending') return `goes from ${prev.state} to ${next.state}: ${prev.state} is final`;
  for (const [k, v] of Object.entries(prev)) {
    if (k !== 'state' && !same(v, (next as unknown as Record<string, unknown>)[k])) return `its ${k} changed: a filled member never changes`;
  }
  if (prev.state === 'abandoned' && !same(prev, next)) return 'an abandoned row is final: it gains no member';
  for (const k of ['second_entry_id', 'index_down'] as const) {
    if (prev.state === 'logged' && prev[k] === undefined && next[k] !== undefined) return `it gains ${k}, which is written only when the row is completed or abandoned`;
  }
  return null;
}

/** What `next` lost or altered of the record in `prev`, one of its commit's parents. */
function lostProblems(prev: Version, next: Version): string[] {
  const out: string[] = [];
  if (next.file.signed_serial < prev.file.signed_serial) out.push(`signed_serial goes back from ${prev.file.signed_serial} to ${next.file.signed_serial}`);
  for (const r of prev.rows) {
    const n = rowOf(next, r.serial);
    const p = n ? rowMoveProblem(r, n) : 'its row was removed: a row is never removed';
    if (p) out.push(`signed serial ${r.serial}: ${p}`);
  }
  for (const f of prev.failed) {
    if (!next.failed.some((x) => same(x, f))) out.push(`failed release ${f.release}: its record was removed or changed: failed_releases only grows`);
  }
  return out;
}

/** The rows of `next` that gained `sig`: the publications. */
const publishedIn = (prev: Version, next: Version) => next.rows.filter((r) => r.sig !== undefined && rowOf(prev, r.serial)?.sig === undefined);

/** The payload type of the envelope that is logged (§7.1 "What is logged"). */
export const DSSE_TYPE = 'application/vnd.vettid.pcr-manifest+json';

/** The bytes an envelope's signature is over (DSSE's PAE). */
export const paeOf = (manifest: Buffer): Buffer => Buffer.concat([Buffer.from(`DSSEv1 ${DSSE_TYPE.length} ${DSSE_TYPE} ${manifest.length} `), manifest]);

/** True if `sig` (base64 DER) is the key's signature over the DSSE envelope of these manifest bytes (PAE, §7.1 "What is logged"). */
export function envelopeVerifies(manifest: Buffer, sig: string, spki: string): boolean {
  return verify('sha256', paeOf(manifest), createPublicKey({ key: Buffer.from(spki, 'base64'), format: 'der', type: 'spki' }), Buffer.from(sig, 'base64'));
}

/** How the list may change from a commit's first parent to the commit. */
function stepProblems(channel: Channel, prev: Version, next: Version, rules: RecordRules): string[] {
  const out = lostProblems(prev, next);
  const added = next.rows.filter((r) => !rowOf(prev, r.serial));
  for (const r of added) {
    if (r.state !== 'pending') out.push(`signed serial ${r.serial}: added as ${r.state}: a row starts pending, before anything is signed`);
    if (r.serial <= prev.file.signed_serial) out.push(`signed serial ${r.serial}: not above the signed_serial ${prev.file.signed_serial} before it: a serial is never reused`);
    try {
      if (sha256Hex(renderPatched(prev.file, r)) !== r.manifest_sha256) out.push(`signed serial ${r.serial}: the release list before this commit, with its release_patch applied, does not render to its manifest_sha256: the commit that adds a row does not change releases`);
    } catch (e) {
      out.push(`signed serial ${r.serial}: the release list before this commit: ${(e as Error).message}`);
    }
  }
  // Completed: a filled member is final, so the envelope signature is checked where it is written.
  for (const r of next.rows.filter((x) => x.dsse_sig !== undefined && rowOf(prev, x.serial)?.state === 'pending')) {
    const key = [...rules.manifestKeys, ...rules.retiredKeys].find((k) => keyId(k) === r.key_id);
    try {
      if (!key) out.push(`signed serial ${r.serial}: its key_id ${r.key_id} is no pinned or retired manifest key`);
      else if (!envelopeVerifies(renderPatched(prev.file, r), r.dsse_sig!, key)) out.push(`signed serial ${r.serial}: its dsse_sig is not its key's signature over the envelope of its manifest`);
    } catch (e) {
      out.push(`signed serial ${r.serial}: its dsse_sig cannot be checked: ${(e as Error).message}`);
    }
  }
  // Lifting the freeze is a pull request of its own (§7.1 "Signing", step 2).
  const spent = prev.rows.filter((r) => isUnpublished(r) && (rowOf(next, r.serial)?.state === 'abandoned' || rowOf(next, r.serial)?.unserved));
  if (spent.length && added.length) out.push(`signed serial ${added[0].serial}: added in the commit that spends serial ${spent[0].serial}: a row is spent in a commit of its own`);
  const published = publishedIn(prev, next)[0];
  if (published && added.some((r) => r !== published)) out.push(`signed serial ${added[0].serial}: added in the commit that publishes serial ${published.serial}: a row is added in a commit of its own`);

  // The rendered members, from the cutover on.
  if (channel === 'prod' || prev.rows.length || next.rows.length) {
    const now = manifestEntries(next.file);
    if (published) {
      try {
        if (!same(manifestEntries(applyReleasePatch(prev.file, published.release_patch)), now)) {
          out.push(`the publication of serial ${published.serial} does not change the rendered members of releases by exactly its release_patch`);
        }
      } catch (e) {
        out.push(`the publication of serial ${published.serial}: ${(e as Error).message}`);
      }
    } else if (!same(manifestEntries(prev.file), now)) {
      const open = prev.rows.find(isUnpublished);
      out.push(`the rendered members of releases changed outside a publication${open ? ` while serial ${open.serial} is unpublished` : ''}: they change only by a row's release_patch, in its publication`);
    }
  }

  // Entries and failed releases.
  const was = new Map(prev.file.releases.map((e) => [e.release, e]));
  const is = new Map(next.file.releases.map((e) => [e.release, e]));
  for (const e of prev.file.releases) {
    const moved = next.file.releases.find((x) => x.pcr0 === e.pcr0 && x.release !== e.release);
    if (moved) out.push(`release ${e.release} became release ${moved.release}: an entry never changes its number`);
    if ((channel === 'prod' || next.rows.length) && e.status === 'candidate' && !is.has(e.release) && !next.failed.some((f) => f.release === e.release)) {
      out.push(`candidate ${e.release} was deleted without a record in failed_releases`);
    }
    const now = is.get(e.release);
    const row = next.rows.find((r) => r.release_patch[String(e.release)]);
    if (e.status === 'candidate' && now && row) {
      for (const k of ['pcr0', 'pcr1', 'pcr2', 'seal_key'] as const) {
        if (now[k] !== e[k]) out.push(`candidate ${e.release}: its ${k} changed, but serial ${row.serial} names it: a release number stands for one image; delete the entry with its record in failed_releases, and use the next number`);
      }
    }
  }
  for (const f of next.failed.filter((x) => !prev.failed.some((y) => y.release === x.release))) {
    const e = was.get(f.release);
    if (!e || e.pcr0 !== f.pcr0) out.push(`failed release ${f.release}: the commit that records it does not delete an entry with its number and PCR0`);
    else if (e.status !== 'candidate') out.push(`failed release ${f.release}: its entry was ${e.status}, not a candidate`);
  }
  // Added in the commit that adds a record, or later: absent from this commit's first parent, with the record in this commit.
  for (const e of next.file.releases.filter((x) => !was.has(x.release))) {
    const above = next.failed.find((f) => e.release < f.release);
    if (above) out.push(`release ${e.release} was added after the record of failed release ${above.release}: a new entry is numbered above every failed release`);
  }
  return out;
}

/** The member at `path` of a parsed JSON value, or undefined. */
export const at = (v: unknown, ...path: (string | number)[]): unknown => path.reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string | number, unknown>)[k] : undefined), v);

export function parseStrict(text: string, what: string): unknown {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw new Error(`${what} is not JSON`);
  }
  const dups = duplicateMembers(text);
  if (dups.length) throw new Error(`${what} repeats the member ${dups.map((d) => JSON.stringify(d)).join(', ')} in one object`);
  return v;
}

/**
 * A served document against its serial's row (VAULT-RELEASES §7.1), in the
 * list of the commit that serves it: its exact members, the size limits,
 * the row published with the same `sig`, `key_id` and manifest hash, a
 * `tlog` whose envelope and entry are the row's, and every PCR0 and
 * sealing key in the list. It compares; that the entry is really in the
 * log is verified by scripts/release-log (scripts/vault/release-record.ts).
 */
export function servedRowProblems(served: Buffer, file: Pick<ReleaseFile, 'releases' | 'signed'>): string[] {
  const out: string[] = [];
  const need = (ok: boolean, what: string) => {
    if (!ok) out.push(what);
  };
  try {
    const { serial, releases } = servedManifest(served);
    const doc = parseStrict(served.toString('utf8'), 'the served document') as Record<string, unknown>;
    const p = (s: string) => `served serial ${serial}: ${s}`;
    const row = (file.signed ?? []).find((r) => r.serial === serial);
    if (!row) return [p('no row in signed: every manifest served from the cutover on has one')];
    if (row.state !== 'logged' || row.unserved || !row.sig) return [p(`its row is ${row.unserved ? 'unserved' : row.state === 'logged' ? 'logged without its sig' : row.state}, not published`)];
    need(served.length <= MAX_SERVED, p(`the document is ${served.length} bytes, over ${MAX_SERVED}`));
    need(same(Object.keys(doc).sort(), ['key_id', 'manifest', 'sig', 'tlog']), p('its members must be exactly manifest, sig, key_id and tlog'));
    const manifest = strictBase64(doc.manifest);
    const tlog = strictBase64(doc.tlog);
    if (!manifest || !tlog) return [...out, p(`${manifest ? 'tlog' : 'manifest'} is missing or not strict base64`)];
    need(manifest.length <= RECORD_LIMITS.manifest, p(`the manifest is ${manifest.length} bytes, over ${RECORD_LIMITS.manifest}`));
    need(tlog.length <= RECORD_LIMITS.tlog, p(`the decoded tlog is ${tlog.length} bytes, over ${RECORD_LIMITS.tlog}`));
    need(sha256Hex(manifest) === row.manifest_sha256, p("the manifest bytes do not hash to the row's manifest_sha256"));
    need(doc.key_id === row.key_id, p("key_id is not the row's"));
    need(doc.sig === row.sig, p("sig is not the row's"));

    // The envelope: the manifest, once restored as its payload, under the row's signature.
    const bundle = parseStrict(tlog.toString('utf8'), 'tlog');
    need(['', undefined].includes(at(bundle, 'dsseEnvelope', 'payload') as string | undefined), p("tlog: the envelope's payload must be left empty"));
    need(at(bundle, 'dsseEnvelope', 'payloadType') === DSSE_TYPE, p(`tlog: the envelope's payloadType is not ${DSSE_TYPE}`));
    const sigs = at(bundle, 'dsseEnvelope', 'signatures');
    need(Array.isArray(sigs) && sigs.length === 1 && at(sigs, 0, 'sig') === row.dsse_sig, p("tlog: the envelope's one signature is not the row's dsse_sig"));
    // The entry.
    const entries = at(bundle, 'verificationMaterial', 'tlogEntries');
    if (!Array.isArray(entries) || entries.length !== 1) return [...out, p('tlog: not exactly one log entry')];
    const entry: unknown = entries[0];
    need(at(entry, 'logIndex') === String(row.log_index), p("tlog: the entry's logIndex is not the row's log_index"));
    need(at(entry, 'integratedTime') === String(Date.parse(row.integrated_time!) / 1000), p("tlog: the entry's integratedTime is not the row's integrated_time"));
    const body = strictBase64(at(entry, 'canonicalizedBody'));
    if (!body) return [...out, p('tlog: the entry has no canonicalizedBody')];
    const treeId = /^[^\n]* - ([0-9]{1,20})\n/.exec(String(at(entry, 'inclusionProof', 'checkpoint', 'envelope')))?.[1];
    const id = treeId && BigInt(treeId).toString(16).padStart(16, '0') + sha256Hex(Buffer.concat([Buffer.from([0]), body]));
    need(id === row.entry_id, p("tlog: the entry's ID (its tree ID and leaf hash) is not the row's entry_id"));
    const b = parseStrict(body.toString('utf8'), "tlog: the entry's body");
    need(at(b, 'kind') === 'dsse' && at(b, 'apiVersion') === '0.0.1', p('tlog: the entry is not a dsse 0.0.1 entry'));
    need(at(b, 'spec', 'payloadHash', 'algorithm') === 'sha256' && at(b, 'spec', 'payloadHash', 'value') === row.manifest_sha256, p("tlog: the entry's payloadHash is not the row's manifest_sha256"));
    const logged = at(b, 'spec', 'signatures');
    need(Array.isArray(logged) && logged.length === 1 && at(logged, 0, 'signature') === row.dsse_sig, p("tlog: the entry's one signature is not the row's dsse_sig"));

    for (const r of releases) {
      need(file.releases.some((e) => e.pcr0 === r.pcr0 && e.seal_key === r.seal_key), p(`release ${r.release}'s PCR0 and sealing key are not in the release list`));
    }
  } catch (e) {
    out.push(`the served document: ${(e as Error).message}`);
  }
  return out;
}

const hasTlog = (served: Buffer) => {
  try {
    return at(JSON.parse(served.toString('utf8')), 'tlog') !== undefined;
  } catch {
    return false;
  }
};

/** What a commit may do to the served file, given the list before and after it. */
function servedStepProblems(channel: Channel, prev: Version, next: Version, before: Buffer | null, after: Buffer | null): string[] {
  const out: string[] = [];
  const changed = !!after && !(before && before.equals(after));
  const published = publishedIn(prev, next);
  let serial: number | null = null;
  if (changed) {
    try {
      serial = servedManifest(after).serial;
    } catch {
      // servedRowProblems, or checkChannel before the cutover, reports it
    }
    if (channel === 'prod' || next.rows.length) {
      out.push(...servedRowProblems(after, next.file));
      if (serial !== null && rowOf(next, serial)?.sig && !published.some((r) => r.serial === serial)) {
        out.push(`served serial ${serial}: its row had its sig before the served file: both are added in the publication's commit`);
      }
    } else if (hasTlog(after)) out.push('the served document has a tlog, but signed has no row');
  }
  for (const r of published) if (serial !== r.serial) out.push(`signed serial ${r.serial}: its sig is added without its served file in the same commit`);
  return out;
}

/** What holds of every version: an unpublished row's hash is the render of the list with its patch applied (§7.1 "While the row is unpublished"); production signs nothing without a row. */
function versionProblems(channel: Channel, v: Version): string[] {
  if (channel === 'prod' && !v.rows.length && v.file.signed_serial > 0) return [`signed_serial is ${v.file.signed_serial}, but signed has no row: production signs nothing without one`];
  return v.rows.filter(isUnpublished).flatMap((r) => {
    try {
      const sha = sha256Hex(renderPatched(v.file, r));
      return sha === r.manifest_sha256 ? [] : [`signed serial ${r.serial}: the release list with its release_patch applied renders to ${sha}, not to its manifest_sha256`];
    } catch (e) {
      return [`signed serial ${r.serial}: with its release_patch applied: ${(e as Error).message}`];
    }
  });
}

/**
 * What must hold of the last version as it is, however it came to be: the
 * unpublished row's patched list is valid, within the size limit, and may be
 * signed after the served manifest, so that a bad patch is refused before it
 * is approved and logged; its key is pinned; and the served document is its
 * row's.
 */
function stateProblems(channel: Channel, v: Version, served: Buffer | null, rules: RecordRules): string[] {
  const out = versionProblems(channel, v);
  let prev: ReturnType<typeof servedManifest> | null = null;
  try {
    prev = served && servedManifest(served);
  } catch {
    // checkChannel reports it
  }
  for (const r of v.rows.filter(isUnpublished)) {
    const p = (s: string) => out.push(`signed serial ${r.serial}: with its release_patch applied: ${s}`);
    if (!rules.manifestKeys.some((k) => keyId(k) === r.key_id)) out.push(`signed serial ${r.serial}: its key_id ${r.key_id} is no pinned manifest key`);
    try {
      renderRow(v.file, r, rules.account, rules.now);
      signProblems(applyReleasePatch(v.file, r.release_patch), r.serial, r.issued_at, prev, rules.now).forEach(p);
    } catch (e) {
      p((e as Error).message);
    }
  }
  // The served document is the newest published row's; before the first publication it may be one from before the cutover.
  const newest = v.rows.filter((r) => r.sig !== undefined).pop();
  if (newest && prev?.serial !== newest.serial) out.push(`the served document is ${prev ? `serial ${prev.serial}` : 'missing or not readable'}, but the newest published row is serial ${newest.serial}`);
  else if (served && (newest || channel === 'prod' || (prev && v.rows.length && prev.serial >= v.rows[0].serial))) out.push(...servedRowProblems(served, v.file));
  return out;
}

const MERGED_BRANCH = "this commit is a merge: if it only merged master into a branch, its steps are master's and nothing is wrong with them: rebase the branch, or rely on the pull request's CI run, which judges GitHub's merge into master";

/** The state a version is judged against. */
interface Base {
  readonly version: Version;
  /** The last served document, and whether the file has been deleted since. */
  readonly served: Buffer | null;
  readonly gone: boolean;
}

/** What acknowledged commits used: the highest serial and release number beyond the last good version, and the PCR0s each release number stood for. */
interface Burned {
  serial: number;
  release: number;
  readonly images: Map<number, Set<string>>;
}

/** Adds what an acknowledged version used: read leniently, as its list or its served document may be the accident. */
function burn(burned: Burned, v: ListVersion, good: Version): void {
  const known = new Set(good.file.releases.map((r) => r.release));
  const use = (serials: unknown[], releases: unknown[]) => {
    for (const n of serials) if (Number.isSafeInteger(n)) burned.serial = Math.max(burned.serial, n as number);
    for (const r of releases) {
      const [n, pcr0] = [at(r, 'release') as number, at(r, 'pcr0')];
      if (!Number.isInteger(n) || n > 9999) continue;
      if (!known.has(n)) burned.release = Math.max(burned.release, n);
      if (typeof pcr0 === 'string') burned.images.set(n, (burned.images.get(n) ?? new Set()).add(pcr0));
    }
  };
  const array = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
  try {
    const raw: unknown = JSON.parse(v.list?.toString('utf8') ?? 'null');
    use([at(raw, 'signed_serial'), ...array(at(raw, 'signed')).map((r) => at(r, 'serial'))], [...array(at(raw, 'releases')), ...array(at(raw, 'failed_releases'))]);
  } catch {
    // not readable: what its served document says is all there is
  }
  try {
    const m = servedManifest(v.served!);
    use([m.serial], m.releases);
  } catch {
    // no manifest
  }
}

/** What an acknowledged commit used is spent. (From the cutover on, `signed_serial` is the last row's.) */
function burnedProblems(channel: Channel, prev: Version, next: Version, burned: Burned): string[] {
  const out: string[] = [];
  if (channel === 'prod' && !prev.rows.length && next.rows.length && next.rows[0].serial !== burned.serial + 1) {
    out.push(`the first row is serial ${next.rows[0].serial}, not ${burned.serial + 1}: production's cutover serial is 1, and its first row is serial 1 or, where acknowledged commits used serials, the next one above them`);
  }
  if (next.file.signed_serial > prev.file.signed_serial && next.file.signed_serial <= burned.serial) out.push(`serial ${next.file.signed_serial}: an acknowledged commit used serial ${burned.serial}: the next one is above it`);
  for (const e of next.file.releases) {
    if (e.release <= burned.release && !prev.file.releases.some((x) => x.release === e.release)) out.push(`release ${e.release}: an acknowledged commit used release number ${burned.release}: a new entry is numbered above it`);
  }
  // A release number stands for one image, whatever used it.
  for (const r of next.rows.filter((x) => !rowOf(prev, x.serial))) {
    for (const e of prev.file.releases.filter((x) => x.status === 'candidate' && r.release_patch[String(x.release)])) {
      if ([...(burned.images.get(e.release) ?? [])].some((pcr0) => pcr0 !== e.pcr0)) {
        out.push(`signed serial ${r.serial}: an acknowledged commit used release number ${e.release} with another PCR0: delete the candidate with its record in failed_releases, and use a higher number`);
      }
    }
  }
  return out;
}

/** What a merge commit does to what its other parents held. */
function mergeProblems(channel: Channel, v: ListVersion, next: Version): string[] {
  return (v.otherParents ?? []).flatMap((o) => {
    try {
      return lostProblems(parseVersion(o.list, channel), next).map((s) => `against its merged parent ${o.commit.slice(0, 12)}: ${s}`);
    } catch (e) {
      return [`its merged parent ${o.commit.slice(0, 12)}: ${(e as Error).message}`];
    }
  });
}

/** What is wrong with a version as the step from `base`; `next` is its list, or why it does not parse. */
function versionStepProblems(channel: Channel, v: ListVersion, next: Version | string, base: Base, burned: Burned, rules: RecordRules): string[] {
  const out = typeof next === 'string' ? [next] : [
    ...stepProblems(channel, base.version, next, rules),
    ...servedStepProblems(channel, base.version, next, base.served, v.served),
    ...versionProblems(channel, next),
    ...burnedProblems(channel, base.version, next, burned),
    ...mergeProblems(channel, v, next),
  ];
  if (base.served && !base.gone && !v.served) out.push('the served document was deleted: it must stay served');
  if (v.served && !base.served?.equals(v.served) && hasTlog(v.served) && v.roots?.() !== v.rootsBefore?.()) {
    out.push("it changes the served document and the channel's root files: a root file is changed in a commit of its own");
  }
  return [...out, ...(rules.documents?.get(v.commit) ?? [])];
}

const sameBytes = (a: Buffer | null, b: Buffer | null) => (a && b ? a.equals(b) : a === b);
export const sameState = (a: Pick<ListVersion, 'list' | 'served'>, b: Pick<ListVersion, 'list' | 'served'>) =>
  sameBytes(a.list, b.list) && sameBytes(a.served, b.served);

export interface Judged {
  readonly problems: string[];
  /** The served file's versions before the one checked in now, for checkChannel: without the acknowledged commits, and what came between them and the return. */
  readonly history: readonly HistoryVersion[];
}

/**
 * Judges a channel's history: `versions` are the list and the served file
 * along first parents, oldest first, the last one being what is checked in
 * now. Each is judged as the step from the one before it.
 *
 * **The way back** from a commit that can never pass: once it is
 * acknowledged (acknowledged-commits.ts), the list and the served file must
 * come back byte for byte as the last good version had them, and nothing
 * else passes; from there the history goes on. The serials and the release
 * numbers it used are burned. A merge commit cannot be acknowledged.
 */
export function judgeHistory(channel: Channel, versions: readonly ListVersion[], rules: RecordRules): Judged {
  const out: string[] = [];
  const kept: ListVersion[] = [];
  const burned: Burned = { serial: 0, release: 0, images: new Map() };
  let base: Base = { version: NOTHING(channel), served: null, gone: false };
  /** The acknowledged state that is not undone yet, if any. */
  let spoiled: ListVersion | null = null;
  const good = () => kept[kept.length - 1] ?? { commit: 'nothing', list: null, served: null };
  const comeBack = () => `the list and the served file must come back byte for byte as they were at ${good().commit.slice(0, 12)}, before the acknowledged commit, and nothing else in that commit`;

  versions.forEach((v, i) => {
    const last = i === versions.length - 1;
    const report = (found: readonly string[]) => out.push(...found.map((s) => `${channel}, at ${v.commit.slice(0, 12)}: ${s}`));
    let next: Version | string;
    try {
      next = parseVersion(v.list, channel);
    } catch (e) {
      next = (e as Error).message;
    }
    if (v.merge && rules.acknowledged?.silences(v.commit)) report(['a merge commit cannot be acknowledged, since what its other parent held is not judged here: reset master to the commit before it']);
    if (v.pastMerge) report(['a merge commit: from the cutover on, master has none, since one can hide what its other parent held', MERGED_BRANCH]);

    const back = !!spoiled && sameState(v, good());
    if (spoiled && !back) {
      // The last good version is what comes back.
      report(mergeProblems(channel, v, base.version));
      if (sameState(v, spoiled)) return;
      if (!v.merge && rules.acknowledged?.silences(v.commit)) burn(burned, v, base.version);
      else report([comeBack()]);
      spoiled = v;
      return;
    }
    if (back) {
      spoiled = null;
      if (typeof next !== 'string') report(mergeProblems(channel, v, next));
    } else {
      const found = versionStepProblems(channel, v, next, base, burned, rules);
      // checkChannel reports a wrong succession; here it is a problem to acknowledge.
      const bad = found.length > 0 || (!!v.served && successionProblems(base.served, v.served).length > 0);
      if (bad && !v.merge && rules.acknowledged?.silences(v.commit)) {
        burn(burned, v, base.version);
        spoiled = v;
        return;
      }
      report(v.merge && found.length ? [...found, MERGED_BRANCH] : found);
      kept.push(v);
      // The next version is compared with the last list that parses.
      base = { version: typeof next === 'string' ? base.version : next, served: v.served ?? base.served, gone: !v.served && !!base.served };
    }
    if (last && typeof next !== 'string') {
      const state = stateProblems(channel, next, v.served, rules);
      out.push(...state.filter((s) => !out.some((o) => o.endsWith(`: ${s}`))).map((s) => `${channel}, now: ${s}`));
    }
  });
  if (spoiled) out.push(`${channel}, now: ${comeBack()}`);
  return { problems: out, history: kept.filter((v) => v !== versions[versions.length - 1]).map((v) => ({ commit: v.commit, served: v.served })) };
}

/** The problems of a channel's record over its history. */
export const recordHistoryProblems = (channel: Channel, versions: readonly ListVersion[], rules: RecordRules): string[] => judgeHistory(channel, versions, rules).problems;

export interface LoggedDocument {
  /** The commit that added it. */
  readonly commit: string;
  readonly name: string;
  readonly bytes: Buffer;
}

/**
 * Every distinct committed served document with a `tlog`: the one served
 * now, and the older ones, at the commit that added them. An acknowledged
 * commit's stands for itself: it does not vouch for a later commit's.
 */
export function loggedDocuments(versions: readonly ListVersion[], acknowledged?: Acknowledged): { current: LoggedDocument | null; older: LoggedDocument[] } {
  const document = (v: ListVersion): LoggedDocument => ({ commit: v.commit, name: `the served document at ${v.commit.slice(0, 12)}`, bytes: v.served! });
  const docs: LoggedDocument[] = [];
  const passed: LoggedDocument[] = [];
  for (const v of versions) {
    if (!v.served || !hasTlog(v.served)) continue;
    if (acknowledged?.has(v.commit)) passed.push(document(v));
    else if (!docs.some((d) => d.bytes.equals(v.served!))) docs.push(document(v));
  }
  const last = versions[versions.length - 1];
  const now = last?.served && hasTlog(last.served) ? last : null;
  const current = now && (docs.find((d) => d.bytes.equals(now.served!)) ?? document(now));
  return { current, older: [...docs.filter((d) => d !== current), ...passed] };
}

/** The channel's cutover serial `C`, or null before the cutover: in staging the first row's; in production 1, also when acknowledged commits burned it. */
export function cutoverSerial(versions: readonly ListVersion[], channel: Channel, acknowledged?: Acknowledged): number | null {
  for (const v of versions.filter((x) => !acknowledged?.has(x.commit))) {
    try {
      const first = parseVersion(v.list, channel).rows[0];
      if (first) return channel === 'prod' ? 1 : first.serial;
    } catch {
      // judgeHistory reports it
    }
  }
  return null;
}
