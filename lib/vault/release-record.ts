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
 * required on `master`. An acknowledged commit is passed over
 * (acknowledged-commits.ts, judgeHistory); the last version's state is
 * always judged.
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
import { LABEL, MAX_SERVED, keyId } from '../../lambda/shared/manifest';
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
  /** The list's text, or null where the file does not exist. */
  readonly list: string | null;
  /** The served document, or null where the file does not exist. */
  readonly served: Buffer | null;
  /** A merge commit's other parents, where their list is not this commit's. */
  readonly otherParents?: readonly { readonly commit: string; readonly list: string | null }[];
  readonly merge?: boolean;
  /** A merge commit that is not HEAD, with a row (in production: with the list) somewhere in its history, on whatever parent's side. */
  readonly pastMerge?: boolean;
  /** An acknowledged merge commit's other parents, each with its own versions along its first parents. */
  readonly parentHistories?: readonly (readonly ListVersion[])[];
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
function parseVersion(text: string | null, channel: Channel): Version {
  if (text === null) return NOTHING(channel);
  const raw = parseReleaseList(text, channel);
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

/** The candidates of `prev` that `next` neither has nor records as failed: in production always, in staging from the first row on. */
function droppedProblems(channel: Channel, prev: Version, next: Version): string[] {
  if (channel !== 'prod' && !next.rows.length) return [];
  return prev.file.releases
    .filter((e) => e.status === 'candidate' && !next.file.releases.some((x) => x.release === e.release) && !next.failed.some((f) => f.release === e.release))
    .map((e) => `candidate ${e.release} was deleted without a record in failed_releases`);
}

/** The rows of `next` that gained `sig`: the publications. */
const publishedIn = (prev: Version, next: Version) => next.rows.filter((r) => r.sig !== undefined && rowOf(prev, r.serial)?.sig === undefined);

const DSSE_TYPE = 'application/vnd.vettid.pcr-manifest+json';

/** True if `sig` (base64 DER) is the key's signature over the DSSE envelope of these manifest bytes (PAE, §7.1 "What is logged"). */
function envelopeVerifies(manifest: Buffer, sig: string, spki: string): boolean {
  const pae = Buffer.concat([Buffer.from(`DSSEv1 ${DSSE_TYPE.length} ${DSSE_TYPE} ${manifest.length} `), manifest]);
  return verify('sha256', pae, createPublicKey({ key: Buffer.from(spki, 'base64'), format: 'der', type: 'spki' }), Buffer.from(sig, 'base64'));
}

/** How the list may change from a commit's first parent to the commit. */
function stepProblems(channel: Channel, prev: Version, next: Version, rules: RecordRules): string[] {
  const out = [...lostProblems(prev, next), ...droppedProblems(channel, prev, next)];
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

const at = (v: unknown, ...path: (string | number)[]): unknown => path.reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string | number, unknown>)[k] : undefined), v);

function parseStrict(text: string, what: string): unknown {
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

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A serial that a passed-over commit held: its row's members as they were there, and whether its key signed its manifest. */
interface Held {
  readonly serial: number;
  readonly members: Readonly<Record<string, unknown>>;
  readonly signed: boolean;
}

/**
 * The serials a passed-over version held, in its list (read leniently: the
 * list itself may be the accident) and in its served document. The members
 * a completion fills count only with a signature that the row's key made:
 * what was never signed may be corrected. Where that cannot be told, they
 * count.
 */
function heldSerials(v: ListVersion, base: Version, rules: RecordRules): Held[] {
  const keyOf = (id: unknown) => [...rules.manifestKeys, ...rules.retiredKeys].find((k) => keyId(k) === id);
  const out: Held[] = [];
  let raw: unknown = null;
  try {
    raw = v.list === null ? null : JSON.parse(v.list);
  } catch {
    // no rows to read
  }
  const rows = isObject(raw) && Array.isArray(raw.signed) ? raw.signed.filter((r): r is Record<string, unknown> => isObject(r) && Number.isSafeInteger(r.serial)) : [];
  for (const r of rows) {
    const { state: _state, ...members } = r;
    const serial = r.serial as number;
    if (r.dsse_sig === undefined && r.sig === undefined) {
      out.push({ serial, members, signed: false });
      continue;
    }
    // The manifest it stands for: as this list renders it, or as the last good version does.
    const was = rowOf(base, serial);
    const renders = ([[raw, r], [base.file, r], [base.file, was]] as [ReleaseFile, SignedRow | undefined][]).flatMap(([file, row]) => {
      try {
        return row ? [renderPatched(file, row)] : [];
      } catch {
        return [];
      }
    });
    const key = keyOf(r.key_id);
    const signedBytes = renders.find((m) => {
      try {
        return !!key && ((typeof r.dsse_sig === 'string' && envelopeVerifies(m, r.dsse_sig, key)) || (typeof r.sig === 'string' && servedSigVerifies(m, r.sig, key)));
      } catch {
        return false;
      }
    });
    if (signedBytes) out.push({ serial, members: { ...members, manifest_sha256: sha256Hex(signedBytes) }, signed: true });
    else if (key && renders.some((m) => sha256Hex(m) === r.manifest_sha256)) {
      out.push({ serial, members: Object.fromEntries(Object.entries(members).filter(([k]) => PENDING.includes(k))), signed: false });
    } else out.push({ serial, members, signed: true });
  }
  try {
    const doc = JSON.parse(v.served?.toString('utf8') ?? 'null') as Record<string, unknown> | null;
    const manifest = strictBase64(doc?.manifest);
    const sig = strictBase64(doc?.sig);
    const key = keyOf(doc?.key_id);
    if (manifest && sig && key && servedSigVerifies(manifest, doc!.sig as string, key)) {
      out.push({ serial: servedManifest(v.served!).serial, signed: true, members: { key_id: doc!.key_id, manifest_sha256: sha256Hex(manifest), sig: doc!.sig, sig_sha256: sha256Hex(sig) } });
    }
  } catch {
    // no manifest, or no signature of a known key
  }
  return out;
}

const PENDING = ['serial', 'key_id', 'manifest_sha256', 'issued_at', 'release_patch'];

/** True if `sig` (base64, r || s) is the key's served signature over these manifest bytes. */
function servedSigVerifies(manifest: Buffer, sig: string, spki: string): boolean {
  const key = createPublicKey({ key: Buffer.from(spki, 'base64'), format: 'der', type: 'spki' });
  return verify('sha256', Buffer.concat([Buffer.from(LABEL), Buffer.from([0]), manifest]), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64'));
}

/** What `next` fills in, against `prev`, that a passed-over commit held otherwise: a signature that was made is never replaced by another under its number. */
function heldProblems(prev: Version, next: Version, held: readonly Held[]): string[] {
  const out: string[] = [];
  const top = Math.max(0, ...held.map((h) => h.serial));
  for (const r of next.rows) {
    const was = rowOf(prev, r.serial);
    const members = r as unknown as Record<string, unknown>;
    const filled = Object.keys(members).filter((k) => k !== 'state' && (!was || (was as unknown as Record<string, unknown>)[k] === undefined));
    const p = (s: string) => out.push(`signed serial ${r.serial}: ${s}`);
    const mine = held.filter((h) => h.serial === r.serial);
    if (!was && !mine.length && r.serial < top) p(`an acknowledged commit held serial ${top}: a new serial is above it`);
    if (r.state === 'abandoned' && was?.state !== 'abandoned' && mine.some((h) => h.signed && h.members.manifest_sha256 === r.manifest_sha256)) p('an acknowledged commit held its signature: it is completed, not abandoned');
    // Where several held it differently, one of theirs: otherwise the row could never be finished.
    const heldAs = (k: string) => mine.map((h) => h.members[k]).filter((x) => x !== undefined);
    const other = filled.find((k) => heldAs(k).length && !heldAs(k).some((x) => same(x, members[k])));
    if (other) p(`an acknowledged commit held it with another ${other}: it comes back with the same members, or a later serial is used`);
    for (const [k, not, what] of [['sig', 'unserved', 'unserved'], ['unserved', 'sig', 'published']]) {
      if (filled.includes(k) && heldAs(not).length && !heldAs(k).length) p(`an acknowledged commit held it as ${what}`);
    }
  }
  return out;
}

/** The state a version is judged against: the last version that was not passed over. */
interface Base {
  readonly version: Version;
  /** The last served document, and whether the file has been deleted since. */
  readonly served: Buffer | null;
  readonly gone: boolean;
  readonly roots?: () => string;
}

export interface Judged {
  readonly problems: string[];
  /** The versions that were not passed over. */
  readonly kept: readonly ListVersion[];
}

const NO_BASE = (channel: Channel): Base => ({ version: NOTHING(channel), served: null, gone: false });

/** What is wrong with one version as the step from `base`. */
function judgeVersion(channel: Channel, v: ListVersion, next: Version | string, base: Base, held: readonly Held[], owed: readonly Version[], passedLists: ReadonlySet<string | null>, rules: RecordRules): string[] {
  const found: string[] = [];
  const p = (s: string) => found.push(s);
  if (typeof next === 'string') {
    p(next);
  } else {
    stepProblems(channel, base.version, next, rules).forEach(p);
    servedStepProblems(channel, base.version, next, base.served, v.served).forEach(p);
    versionProblems(channel, next).forEach(p);
    heldProblems(base.version, next, held).forEach(p);
    for (const o of owed) for (const s of [...lostProblems(o, next), ...droppedProblems(channel, o, next)]) p(`against a parent of the acknowledged merge before it: ${s}`);
    for (const o of v.otherParents ?? []) {
      if (passedLists.has(o.list)) continue; // cut from an acknowledged commit, which is nobody's base
      try {
        const other = parseVersion(o.list, channel);
        for (const s of lostProblems(other, next)) p(`against its merged parent ${o.commit.slice(0, 12)}: ${s}`);
      } catch (e) {
        p(`its merged parent ${o.commit.slice(0, 12)}: ${(e as Error).message}`);
      }
    }
  }
  if (base.served && !base.gone && !v.served) p('the served document was deleted: it must stay served');
  if (v.served && !base.served?.equals(v.served) && hasTlog(v.served) && v.roots && v.roots() !== v.rootsBefore?.() && v.roots() !== base.roots?.()) {
    p("it changes the served document and the channel's root files: a root file is changed in a commit of its own");
  }
  if (v.served && !base.served?.equals(v.served)) {
    // Before the cutover there is no row to say it.
    for (const h of heldSerials({ commit: v.commit, list: null, served: v.served }, base.version, rules)) {
      if (held.some((x) => x.serial === h.serial && x.members.sig !== undefined && x.members.sig !== h.members.sig)) p(`served serial ${h.serial}: an acknowledged commit held it with another sig`);
    }
  }
  rules.documents?.get(v.commit)?.forEach(p);
  if (v.pastMerge) p('a merge commit: from the cutover on, master has none, since one can hide what its other parent held');
  if (v.merge && found.length) p(MERGED_BRANCH);
  return found;
}

/**
 * Judges a channel's history: `versions` are the list and the served file
 * along first parents, oldest first, the last one being what is checked in
 * now (`now`).
 *
 * **An acknowledged commit is passed over**: the version after it is judged
 * as the step from the last version before it, however many are passed over
 * in between. A commit that leaves the list and the served file as an
 * acknowledged one left them is judged that way too; if it passes, nothing
 * needed restoring, and it is the next version; if not, it is still the
 * acknowledged state, and is passed over with it. Only the last version is
 * never passed over in silence.
 *
 * An acknowledged merge commit has more than one version before it. If its
 * other parent holds what its first parent's side lost (a `git pull` pushed
 * to `master`), that parent's history, judged in full, is the one that goes
 * on. Either way the next version may lose nothing of any parent.
 */
function judge(channel: Channel, versions: readonly ListVersion[], rules: RecordRules, now: boolean): Judged & { base: Base; held: Held[] } {
  const out: string[] = [];
  let base = NO_BASE(channel);
  let kept: ListVersion[] = [];
  let held: Held[] = [];
  let owed: Version[] = [];
  const passedLists = new Set<string | null>();
  let passed = false;
  versions.forEach((v, i) => {
    let next: Version | string;
    try {
      next = parseVersion(v.list, channel);
    } catch (e) {
      next = (e as Error).message;
    }
    const found = judgeVersion(channel, v, next, base, held, owed, passedLists, rules);
    // checkChannel reports these; here they decide whether the version is passed over.
    const bad = found.length > 0 || (!!v.served && successionProblems(base.served, v.served).length > 0);
    const acknowledged = bad && !!rules.acknowledged?.silences(v.commit);
    const before = versions[i - 1];
    const still = bad && passed && !v.merge && v.list === before.list && (v.served && before.served ? v.served.equals(before.served) : v.served === before.served);
    const last = now && i === versions.length - 1;
    const label = `${channel}, at ${v.commit.slice(0, 12)}: `;
    if (last || !(acknowledged || still)) out.push(...found.map((s) => label + s));
    if (last) {
      const state = typeof next === 'string' ? [] : stateProblems(channel, next, v.served, rules);
      out.push(...state.filter((s) => !out.includes(label + s)).map((s) => `${channel}, now: ${s}`));
    }
    passed = acknowledged || still;
    if (passed) {
      passedLists.add(v.list);
      if (acknowledged) held = [...held, ...heldSerials(v, base.version, rules)];
      for (const h of acknowledged ? (v.parentHistories ?? []) : []) {
        const other = judge(channel, h, rules, false);
        out.push(...other.problems);
        held = [...held, ...other.held];
        if (lostProblems(other.base.version, base.version).length && !lostProblems(base.version, other.base.version).length) {
          owed = [...owed, base.version];
          ({ base, kept } = { base: other.base, kept: [...other.kept] });
        } else owed = [...owed, other.base.version];
      }
      return;
    }
    owed = [];
    kept.push(v);
    base = {
      version: typeof next === 'string' ? base.version : next, // the next version is compared with the last one that parses
      served: v.served ?? base.served,
      gone: !v.served && !!base.served,
      roots: v.roots,
    };
  });
  return { problems: [...new Set(out)], kept, base, held };
}

export const judgeHistory = (channel: Channel, versions: readonly ListVersion[], rules: RecordRules): Judged => judge(channel, versions, rules, true);

/** The problems of a channel's record over its history. */
export const recordHistoryProblems = (channel: Channel, versions: readonly ListVersion[], rules: RecordRules): string[] => judgeHistory(channel, versions, rules).problems;

/** The served file's versions before the one checked in now, without the ones passed over: what checkChannel compares. */
export function servedHistory(channel: Channel, versions: readonly ListVersion[], rules: RecordRules): HistoryVersion[] {
  const { kept } = judgeHistory(channel, versions, rules);
  return kept.filter((v) => v !== versions[versions.length - 1]).map((v) => ({ commit: v.commit, served: v.served }));
}

export interface LoggedDocument {
  /** The commit that added it. */
  readonly commit: string;
  readonly name: string;
  readonly bytes: Buffer;
}

/** Every version, the other parents' of an acknowledged merge included, each commit once. */
function allVersions(versions: readonly ListVersion[]): ListVersion[] {
  const seen = new Map<string, ListVersion>();
  for (const v of versions) {
    for (const h of v.parentHistories ?? []) for (const o of allVersions(h)) if (!seen.has(o.commit)) seen.set(o.commit, o);
    if (!seen.has(v.commit)) seen.set(v.commit, v);
  }
  return [...seen.values()];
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
  for (const v of allVersions(versions)) {
    if (!v.served || !hasTlog(v.served)) continue;
    if (acknowledged?.has(v.commit)) passed.push(document(v));
    else if (!docs.some((d) => d.bytes.equals(v.served!))) docs.push(document(v));
  }
  const last = versions[versions.length - 1];
  const now = last?.served && hasTlog(last.served) ? last : null;
  const current = now && (docs.find((d) => d.bytes.equals(now.served!)) ?? document(now));
  return { current, older: [...docs.filter((d) => d !== current), ...passed] };
}

/** The channel's cutover serial `C`: the first row's, or null before the cutover. */
export function cutoverSerial(versions: readonly ListVersion[], channel: Channel, acknowledged?: Acknowledged): number | null {
  for (const v of allVersions(versions).filter((x) => !acknowledged?.has(x.commit))) {
    try {
      const first = parseVersion(v.list, channel).rows[0];
      if (first) return first.serial;
    } catch {
      // judgeHistory reports it
    }
  }
  return null;
}
