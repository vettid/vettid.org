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
 * found as SubjectPublicKeyInfo DER, raw or in base64, base64url or hex,
 * and inside any base64 run of a file (a PEM in base64, say); the
 * root by its bytes. Pure apart from reading the synthetic material
 * (`readSyntheticMaterial`); scripts/vault/check-manifest.ts walks the
 * files.
 */
import { createPublicKey } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const SYNTHETIC_DIR = 'testdata/release-log/synthetic';

export interface SyntheticMaterial {
  /** Each synthetic public key's SPKI DER, by its file name. */
  keys: { name: string; spki: Buffer }[];
  /** The synthetic TrustedRoot's bytes. */
  root: Buffer;
}

/** Reads the synthetic keys (`keys/*.pub.pem`) and root under `repoRoot`. */
export function readSyntheticMaterial(repoRoot: string): SyntheticMaterial {
  const dir = join(repoRoot, SYNTHETIC_DIR);
  const keyDir = join(dir, 'keys');
  const names = readdirSync(keyDir).filter((n) => n.endsWith('.pub.pem')).sort();
  if (!names.length) throw new Error(`${SYNTHETIC_DIR}/keys has no public key`);
  const keys = names.map((name) => ({
    name,
    spki: createPublicKey(readFileSync(join(keyDir, name), 'utf8')).export({ type: 'spki', format: 'der' }) as Buffer,
  }));
  const rootPath = join(dir, 'trusted_root.json');
  if (!existsSync(rootPath)) throw new Error(`${SYNTHETIC_DIR}/trusted_root.json is missing`);
  return { keys, root: readFileSync(rootPath) };
}

/** The encodings a key is looked for in. */
function encodings(spki: Buffer): Buffer[] {
  const hex = spki.toString('hex');
  return [
    spki,
    Buffer.from(spki.toString('base64')),
    Buffer.from(spki.toString('base64url')),
    Buffer.from(hex),
    Buffer.from(hex.toUpperCase()),
  ];
}

/** What in `bytes` is synthetic material: the names of what was found. */
export function syntheticIn(bytes: Buffer, m: SyntheticMaterial): string[] {
  const found = new Set<string>();
  if (m.root.length && bytes.includes(m.root)) found.add('the synthetic TrustedRoot');
  const scan = (b: Buffer) => {
    for (const k of m.keys) {
      if (encodings(k.spki).some((e) => b.includes(e))) found.add(`the synthetic key ${k.name}`);
    }
  };
  scan(bytes);
  // A PEM wraps its base64 across lines.
  const unwrapped = Buffer.from(bytes.toString('latin1').replace(/[\r\n]/g, ''), 'latin1');
  if (unwrapped.length !== bytes.length) scan(unwrapped);
  // Inside any base64 run (a base64 PEM in a JSON string, a bundle).
  for (const run of bytes.toString('latin1').match(/[A-Za-z0-9+/_-]{16,}={0,2}/g) ?? []) {
    const d = Buffer.from(run, 'base64'); // Node reads either alphabet
    scan(d);
    scan(Buffer.from(d.toString('latin1').replace(/[\r\n]/g, ''), 'latin1'));
  }
  return [...found].sort();
}

/**
 * The problems: each file (path relative to the repository, bytes) and
 * each pinned manifest key (SPKI, base64) that is or contains synthetic
 * material.
 */
export function syntheticProblems(
  files: readonly { path: string; bytes: Buffer }[],
  manifestKeys: readonly { channel: string; keys: readonly string[] }[],
  m: SyntheticMaterial,
): string[] {
  const out: string[] = [];
  for (const f of files) {
    for (const what of syntheticIn(f.bytes, m)) out.push(`${f.path} contains ${what} (test-only, testdata/release-log/): it must never be a pinned root`);
  }
  for (const c of manifestKeys) {
    c.keys.forEach((k, i) => {
      const der = Buffer.from(k, 'base64');
      const hits = new Set([...syntheticIn(der, m), ...syntheticIn(Buffer.from(k), m)]);
      for (const what of [...hits].sort()) out.push(`lib/config.ts ${c.channel} manifestKeys[${i}] is ${what} (test-only, testdata/release-log/): it must never be pinned`);
    });
  }
  return out;
}

/** Every file under `dir` (relative to `repoRoot`), recursively, sorted. */
export function filesUnder(repoRoot: string, dir: string): { path: string; bytes: Buffer }[] {
  const full = join(repoRoot, dir);
  if (!existsSync(full)) return [];
  const out: { path: string; bytes: Buffer }[] = [];
  for (const e of readdirSync(full, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...filesUnder(repoRoot, rel));
    else if (e.isFile()) out.push({ path: rel, bytes: readFileSync(join(repoRoot, rel)) });
  }
  return out;
}
