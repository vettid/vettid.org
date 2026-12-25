/**
 * `npm run check:manifest` (CI): the committed release manifests and the
 * release log (VAULT-RELEASES §7). Across channels: no file under
 * vault/release-log/ and no pinned manifest key is the release log check's
 * synthetic test material (VAULT-RELEASES §7.1). For each channel: the release file, the
 * served manifest (signature under the keys pinned in lib/config.ts, exact
 * render of the release file, signed_serial), the history of the served
 * file in git (serials strictly increasing, successor rules), status and
 * date consistency, the channel's release log pages (production
 * website/security/releases/, staging sites/staging/security/releases/),
 * and the record of signed manifests over the release list's history, with
 * the offline check of every served `tlog` (§7.1; scripts/vault/release-record.ts;
 * the latter needs Go, once a document with a `tlog` is committed).
 *
 * Needs the full git history: CI checks out with fetch-depth 0. A shallow
 * clone fails.
 *
 *   npx ts-node --transpile-only scripts/vault/check-manifest.ts [prod|staging]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { channelVault } from '../../lib/config';
import { HistoryVersion, checkChannel, servedManifest } from '../../lib/vault/manifest-check';
import { CHANNELS, Channel, SERVED_PATHS, readReleaseFile } from '../../lib/vault/release-list';
import { filesUnder, readSyntheticMaterial, syntheticProblems } from '../../lib/vault/release-log-synthetic';
import { checkReleaseLog } from './release-log';
import { checkRecord, requireFullHistory } from './release-record';

const ROOT = join(__dirname, '..', '..');

const git = (args: string[]) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'buffer', stdio: ['ignore', 'pipe', 'pipe'] });

/** Versions of a path, oldest first; null where a commit deleted it. */
function history(path: string): HistoryVersion[] {
  const commits = git(['log', '--format=%H', '--', path]).toString('utf8').split('\n').filter(Boolean).reverse();
  return commits.map((commit) => {
    try {
      return { commit, served: git(['show', `${commit}:${path}`]) };
    } catch {
      return { commit, served: null };
    }
  });
}

function main(): number {
  const only = process.argv[2] as Channel | undefined;
  if (only && !CHANNELS.includes(only)) {
    console.error(`unknown channel ${only}`);
    return 2;
  }
  try {
    requireFullHistory(ROOT);
  } catch (e) {
    console.error((e as Error).message);
    return 2;
  }
  const problems: string[] = [];
  for (const channel of only ? [only] : CHANNELS) {
    const { vault } = channelVault(channel);
    let file;
    try {
      file = readReleaseFile(ROOT, channel, vault.account);
    } catch (e) {
      problems.push(`${channel}: ${(e as Error).message}`);
      continue;
    }
    const path = SERVED_PATHS[channel];
    const served = existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path)) : null;
    const h = history(path);
    const last = h[h.length - 1];
    if (last && served && last.served && last.served.equals(served)) h.pop();
    problems.push(...checkChannel({ channel, file, served, pinnedKeys: vault.manifestKeys, history: h }));
    // Every channel's release log is current (VAULT-RELEASES §7 "Release notes on every channel").
    let manifest = null;
    try {
      manifest = served ? servedManifest(served) : null;
    } catch {
      // reported above
    }
    problems.push(...checkReleaseLog(ROOT, manifest, file).map((s) => `${channel} release log: ${s}`));
    // The record of signed manifests, its history and every served tlog (VAULT-RELEASES §7.1).
    problems.push(...checkRecord({ root: ROOT, channel, account: vault.account, manifestKeys: vault.manifestKeys }));
    if (!problems.length) {
      console.log(`check:manifest ${channel}: ${served ? `serial ${servedManifest(served).serial}` : 'nothing published yet'}, ${file.releases.length} release(s) listed`);
    }
  }
  // The synthetic TrustedRoot and test keys of testdata/release-log/ are never pinned (VAULT-RELEASES §7.1).
  try {
    const keys = CHANNELS.map((c) => ({ channel: c, keys: channelVault(c).vault.manifestKeys }));
    const found = syntheticProblems(filesUnder(ROOT, 'vault/release-log'), keys, readSyntheticMaterial(ROOT));
    problems.push(...found);
    if (!found.length) console.log('check:manifest: no synthetic release log material under vault/release-log/ or in manifestKeys');
  } catch (e) {
    problems.push(`the release log's synthetic material (testdata/release-log/synthetic/): ${(e as Error).message}`);
  }
  if (problems.length) {
    console.error(`check:manifest FAILED (${problems.length}):`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    return 1;
  }
  console.log('check:manifest OK');
  return 0;
}

process.exitCode = main();
