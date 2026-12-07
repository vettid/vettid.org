/**
 * The release log check's synthetic test material stays out of what is
 * pinned (VAULT-RELEASES §7.1 "The record of signed manifests", the last
 * `check:manifest` rule; VAULT-MESSAGING §11.10.1 0.99.0, the vectors): no
 * file under `vault/release-log/` and no `manifestKeys` key in
 * lib/config.ts is, or contains, the synthetic TrustedRoot, test log key or
 * test manifest key of `testdata/release-log/`.
 *
 * Every public key in `testdata/release-log/synthetic/keys/` counts (the
 * test log and manifest keys, and the other test keys there). A key is
 * found as its SubjectPublicKeyInfo DER, its raw 65-byte EC point or its
 * x coordinate, each as bytes or in base64 (padded or not), base64url or
 * hex, in the raw text and in every JSON string literal after unescaping,
 * inside any base64, hex or PEM it holds (two levels deep), in every
 * string's alphabet-filtered variants (as text, and decoded at every
 * offset, and as padded chunks split at `=`: `filteredVariants`,
 * `scanString`; each manifestKeys value too; the scan in full and its
 * limits are VAULT-RELEASES §7.1, erratum 0.1.38),
 * and as a JWK `x`; the root by its
 * bytes and by its canonicalized JSON. Every entry under
 * `vault/release-log/` is a regular file or a folder, and every file there
 * but its SOURCE.md is JSON. Pure apart from reading the synthetic material
 * (`readSyntheticMaterial`); scripts/vault/check-manifest.ts walks the
 * files.
 */
import { createPublicKey } from 'node:crypto';
import { Stats, existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const SYNTHETIC_DIR = 'testdata/release-log/synthetic';

export interface SyntheticMaterial {
  /** Each synthetic public key's SPKI DER, its raw EC point (65 bytes, 0x04 || x || y) and x, by its file name. */
  keys: { name: string; spki: Buffer; point: Buffer; x: Buffer }[];
  /** The synthetic TrustedRoot's bytes. */
  root: Buffer;
  /** The synthetic TrustedRoot, parsed and canonicalized (sorted members, no whitespace). */
  rootCanonical: string;
}

/** Reads the synthetic keys (`keys/*.pub.pem`) and root under `repoRoot`. */
export function readSyntheticMaterial(repoRoot: string): SyntheticMaterial {
  const dir = join(repoRoot, SYNTHETIC_DIR);
  const keyDir = join(dir, 'keys');
  const names = readdirSync(keyDir).filter((n) => n.endsWith('.pub.pem')).sort();
  if (!names.length) throw new Error(`${SYNTHETIC_DIR}/keys has no public key`);
  const keys = names.map((name) => {
    const pub = createPublicKey(readFileSync(join(keyDir, name), 'utf8'));
    const spki = pub.export({ type: 'spki', format: 'der' }) as Buffer;
    const jwk = pub.export({ format: 'jwk' });
    if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) throw new Error(`${name} is not a P-256 key`);
    const x = Buffer.from(jwk.x, 'base64url');
    const point = Buffer.concat([Buffer.from([4]), x, Buffer.from(jwk.y, 'base64url')]);
    if (point.length !== 65 || !spki.subarray(spki.length - 65).equals(point)) throw new Error(`${name}: unexpected SPKI layout`);
    return { name, spki, point, x };
  });
  const rootPath = join(dir, 'trusted_root.json');
  if (!existsSync(rootPath)) throw new Error(`${SYNTHETIC_DIR}/trusted_root.json is missing`);
  const root = readFileSync(rootPath);
  return { keys, root, rootCanonical: canonical(JSON.parse(root.toString('utf8'))) };
}

/** JSON with object members sorted and no whitespace. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/** The encodings each blob of a key (SPKI DER, raw point, x) is looked for in. */
function encodings(k: SyntheticMaterial['keys'][number]): Buffer[] {
  const out: Buffer[] = [];
  for (const blob of [k.spki, k.point, k.x]) {
    const hex = blob.toString('hex');
    const b64 = blob.toString('base64');
    out.push(blob, Buffer.from(b64), Buffer.from(b64.replace(/=+$/, '')), Buffer.from(blob.toString('base64url')), Buffer.from(hex), Buffer.from(hex.toUpperCase()));
  }
  return out;
}

const unwrap = (b: Buffer) => Buffer.from(b.toString('latin1').replace(/[\s]/g, ''), 'latin1');

/**
 * Scans bytes for a synthetic key: each encoding as a substring, the bytes
 * without whitespace (a PEM wraps its base64), and, `depth` levels deep,
 * every base64 or hex run decoded (a base64 PEM, say).
 */
function scanBytes(b: Buffer, m: SyntheticMaterial, found: Set<string>, depth: number): void {
  for (const v of [b, unwrap(b)]) {
    for (const k of m.keys) {
      if (encodings(k).some((e) => v.includes(e))) found.add(`the synthetic key ${k.name}`);
    }
  }
  if (depth <= 0) return;
  const text = b.toString('latin1');
  for (const run of text.match(/[A-Za-z0-9+/_-]{16,}={0,2}/g) ?? []) scanBytes(Buffer.from(run, 'base64'), m, found, depth - 1); // Node reads either alphabet
  for (const run of text.match(/(?:[0-9a-fA-F]{2}){16,}/g) ?? []) scanBytes(Buffer.from(run, 'hex'), m, found, depth - 1);
  const pem = unwrap(Buffer.from(text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, ' '), 'latin1')).toString('latin1');
  if (pem !== text && /^[A-Za-z0-9+/=]+$/.test(pem)) scanBytes(Buffer.from(pem, 'base64'), m, found, depth - 1);
}

/**
 * The alphabet-filtered variants of a string (VAULT-RELEASES §7.1, erratum
 * 0.1.38): only the standard base64 alphabet, only base64url's, both, and
 * only hex digits (lowercased: as is, with every `0x` dropped, and with
 * each `0x` that starts a token dropped).
 */
export function filteredVariants(s: string): { base64: string[]; hex: string[] } {
  return {
    base64: [s.replace(/[^A-Za-z0-9+/]/g, ''), s.replace(/[^A-Za-z0-9_-]/g, ''), s.replace(/[^A-Za-z0-9+/_-]/g, '')],
    // Three hex variants: as is, every `0x` dropped ("0x300x59…"), and only
    // a token-start `0x` dropped ("0x30x, 0x59x" keeps its digits).
    hex: [
      s.replace(/[^0-9A-Fa-f]/g, '').toLowerCase(),
      s.replace(/0x/gi, '').replace(/[^0-9A-Fa-f]/g, '').toLowerCase(),
      s.replace(/(^|[^0-9A-Fa-f])0x/gi, '$1').replace(/[^0-9A-Fa-f]/g, '').toLowerCase(),
    ],
  };
}

/** The most runs of `=` a scanned string may hold (real roots have 1). */
export const MAX_EQUALS_RUNS = 64;

/** How many runs of `=` a string holds. */
export function equalsRuns(s: string): number {
  return s.match(/=+/g)?.length ?? 0;
}

/**
 * Scans one string by its filtered variants: each variant as text, each
 * base64 variant decoded at each of the 4 starting offsets, and each hex
 * variant at both nibble offsets, the decoded bytes scanned one level
 * deep (a PEM or a base64 inside); and base64 pieces split at runs of
 * `=` in the string itself (not in decoded layers), each decoded on its
 * own: every piece at each of the 4 offsets, joined with the decoded
 * pieces after it, and the joined bytes (16 or more) scanned one level
 * deeper. It finds a key behind junk characters, a prefix of any length
 * or mixed separators, and in padded chunks; junk inside a padded chunk
 * only when the key lies wholly in that piece and the pieces after it.
 * A string with more than MAX_EQUALS_RUNS runs of `=` skips the chunk
 * path (it would be quadratic) and is refused by syntheticProblems.
 */
function scanString(str: string, m: SyntheticMaterial, found: Set<string>): void {
  const { base64, hex } = filteredVariants(str);
  const seen = new Set<string>();
  for (const v of [...base64, ...hex]) {
    if (v.length < 16 || seen.has(v)) continue;
    seen.add(v);
    scanBytes(Buffer.from(v, 'latin1'), m, found, 0);
  }
  for (const v of new Set(base64)) {
    if (v.length < 16) continue;
    for (let o = 0; o < 4; o++) scanBytes(Buffer.from(v.slice(o), 'base64'), m, found, 1); // Node reads either alphabet
  }
  for (const v of new Set(hex)) {
    if (v.length < 32) continue;
    for (let o = 0; o < 2; o++) scanBytes(Buffer.from(v.slice(o), 'hex'), m, found, 1);
  }
  // Padded chunks: base64 pieces each with its own '=' padding, decoded
  // piece by piece and joined (as GNU base64 -d reads them). Every piece
  // is decoded at each of the 4 offsets, joined with the decoded pieces
  // after it. The split applies to the string itself, not to decoded
  // layers.
  const pieces = str.split(/=+/);
  if (pieces.filter((p) => p.length).length > 1 && equalsRuns(str) <= MAX_EQUALS_RUNS) {
    for (const alphabet of [/[^A-Za-z0-9+/]/g, /[^A-Za-z0-9_-]/g, /[^A-Za-z0-9+/_-]/g]) {
      const decoded = pieces.map((p) => Buffer.from(p.replace(alphabet, ''), 'base64'));
      const filtered = pieces.map((p) => p.replace(alphabet, ''));
      for (let i = 0; i < pieces.length; i++) {
        const rest = Buffer.concat(decoded.slice(i + 1));
        for (let o = 0; o < 4; o++) {
          const bytes = Buffer.concat([Buffer.from(filtered[i].slice(o), 'base64'), rest]);
          if (bytes.length >= 16) scanBytes(bytes, m, found, 1);
        }
      }
    }
  }
}

/** Every string, and every object, in a parsed JSON value. */
function walk(v: unknown, strings: string[], objects: Record<string, unknown>[]): void {
  if (typeof v === 'string') strings.push(v);
  else if (Array.isArray(v)) v.forEach((x) => walk(x, strings, objects));
  else if (v && typeof v === 'object') {
    objects.push(v as Record<string, unknown>);
    for (const [k, x] of Object.entries(v)) {
      strings.push(k);
      walk(x, strings, objects);
    }
  }
}

/**
 * What in `bytes` is synthetic material: the names of what was found.
 * The raw bytes are scanned as they are; if they parse as JSON, every
 * string value is scanned after JSON unescaping (so `\u00XX` and `\/`
 * escapes hide nothing), a JWK-like object's `x` is compared, and the
 * whole document is compared with the synthetic root, canonicalized.
 */
export function syntheticIn(bytes: Buffer, m: SyntheticMaterial): string[] {
  const found = new Set<string>();
  if (m.root.length && bytes.includes(m.root)) found.add('the synthetic TrustedRoot');
  scanBytes(bytes, m, found, 2);
  const doc = parseJSON(bytes);
  if (doc.ok) {
    if (canonical(doc.value) === m.rootCanonical) found.add('the synthetic TrustedRoot');
    const strings: string[] = [];
    const objects: Record<string, unknown>[] = [];
    walk(doc.value, strings, objects);
    // Also every literal in the text: a repeated member's dropped value.
    strings.push(...scanJSONText(new TextDecoder().decode(bytes)).literals);
    for (const s of new Set(strings)) {
      scanBytes(Buffer.from(s, 'utf8'), m, found, 2);
      scanString(s, m, found);
    }
    for (const o of objects) {
      if (typeof o.x !== 'string') continue;
      const x = Buffer.from(o.x, 'base64url');
      for (const k of m.keys) if (x.equals(k.x)) found.add(`the synthetic key ${k.name}`);
    }
  }
  return [...found].sort();
}

function parseJSON(b: Buffer): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b)) };
  } catch {
    return { ok: false };
  }
}

/**
 * The member names an object of a JSON text repeats, by a small scan of
 * the text (JSON.parse keeps the last and hides the others). `text` is
 * valid JSON.
 */
export function duplicateMembers(text: string): string[] {
  return scanJSONText(text).dups;
}

/**
 * Every string literal of a JSON text, decoded, including the values of
 * repeated members that JSON.parse drops, and the repeated member names.
 */
function scanJSONText(text: string): { dups: string[]; literals: string[] } {
  const dups: string[] = [];
  const literals: string[] = [];
  const stack: { keys: Set<string> | null; expectKey: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      const lit = JSON.parse(text.slice(i, j + 1)) as string;
      literals.push(lit);
      const top = stack[stack.length - 1];
      if (top?.keys && top.expectKey) {
        const name = lit;
        if (top.keys.has(name)) dups.push(name);
        top.keys.add(name);
        top.expectKey = false;
      }
      i = j;
    } else if (c === '{') stack.push({ keys: new Set(), expectKey: true });
    else if (c === '[') stack.push({ keys: null, expectKey: false });
    else if (c === '}' || c === ']') stack.pop();
    else if (c === ',') {
      const top = stack[stack.length - 1];
      if (top?.keys) top.expectKey = true;
    }
  }
  return { dups, literals };
}

/** The one file under vault/release-log/ that is not JSON: the notes on where the roots come from. */
export const RELEASE_LOG_NOTES = 'vault/release-log/SOURCE.md';

/** An entry under a scanned folder: a regular file with its bytes, or anything else (a symlink, say). */
export type Entry = { path: string; bytes: Buffer } | { path: string; other: string };

/**
 * The problems: each entry (path relative to the repository) that is not
 * a regular file or a folder, that is not JSON (but RELEASE_LOG_NOTES) or
 * holds a backslash or a repeated member name, or
 * that is or contains synthetic material, and each pinned manifest key
 * (SPKI, base64) that is or contains synthetic material.
 */
export function syntheticProblems(
  files: readonly Entry[],
  manifestKeys: readonly { channel: string; keys: readonly string[] }[],
  m: SyntheticMaterial,
): string[] {
  const out: string[] = [];
  for (const f of files) {
    if ('other' in f) {
      out.push(`${f.path} is a ${f.other}: only regular files and folders may be under vault/release-log/`);
      continue;
    }
    if (f.path !== RELEASE_LOG_NOTES) {
      if (!parseJSON(f.bytes).ok) out.push(`${f.path} is not JSON: every file under vault/release-log/ but ${RELEASE_LOG_NOTES} is a TrustedRoot`);
      else {
        // A TrustedRoot needs neither an escape nor a repeated member; either could hide synthetic material from a reader.
        if (f.bytes.includes(0x5c)) out.push(`${f.path} contains a backslash: a TrustedRoot under vault/release-log/ has no JSON escapes`);
        for (const d of duplicateMembers(f.bytes.toString('utf8'))) out.push(`${f.path} repeats the member "${d}" in one object`);
        // Fail closed on strings too costly to scan for padded chunks.
        const over = scanJSONText(f.bytes.toString('utf8')).literals.filter((l) => equalsRuns(l) > MAX_EQUALS_RUNS);
        if (over.length) out.push(`${f.path} has ${over.length} string(s) with more than ${MAX_EQUALS_RUNS} runs of "=": refused, as such a string cannot be scanned for synthetic keys in reasonable time`);
      }
    }
    for (const what of syntheticIn(f.bytes, m)) out.push(`${f.path} contains ${what} (test-only, testdata/release-log/): it must never be a pinned root`);
  }
  for (const c of manifestKeys) {
    c.keys.forEach((k, i) => {
      if (equalsRuns(k) > MAX_EQUALS_RUNS) out.push(`lib/config.ts ${c.channel} manifestKeys[${i}] has more than ${MAX_EQUALS_RUNS} runs of "=": refused, as it cannot be scanned for synthetic keys in reasonable time`);
      const der = Buffer.from(k, 'base64');
      const f = new Set<string>();
      scanString(k, m, f);
      const hits = new Set([...syntheticIn(der, m), ...syntheticIn(Buffer.from(k), m), ...f]);
      for (const what of [...hits].sort()) out.push(`lib/config.ts ${c.channel} manifestKeys[${i}] is ${what} (test-only, testdata/release-log/): it must never be pinned`);
    });
  }
  return out;
}

function kindOf(st: Stats): string {
  if (st.isSymbolicLink()) return 'symlink';
  if (st.isFIFO()) return 'FIFO';
  if (st.isSocket()) return 'socket';
  if (st.isBlockDevice() || st.isCharacterDevice()) return 'device';
  return 'special file';
}

/**
 * Every entry under `dir` (relative to `repoRoot`), recursively, sorted,
 * without following symlinks: regular files with their bytes, anything
 * else but a folder as `other`.
 */
export function filesUnder(repoRoot: string, dir: string): Entry[] {
  const full = join(repoRoot, dir);
  if (!existsSync(full) && !isLink(full)) return [];
  const top = lstatSync(full);
  if (!top.isDirectory()) return [{ path: dir, other: kindOf(top) }];
  const out: Entry[] = [];
  for (const name of readdirSync(full).sort()) {
    const rel = `${dir}/${name}`;
    const st = lstatSync(join(repoRoot, rel));
    if (st.isDirectory()) out.push(...filesUnder(repoRoot, rel));
    else if (st.isFile()) out.push({ path: rel, bytes: readFileSync(join(repoRoot, rel)) });
    else out.push({ path: rel, other: kindOf(st) });
  }
  return out;
}

function isLink(p: string): boolean {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}
