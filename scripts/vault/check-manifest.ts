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
 * A past commit that can never pass is acknowledged, with its reason, in
 * vault/releases/<channel>.acknowledged.json (lib/vault/acknowledged-commits.ts).
 *
 * Needs the full git history: CI checks out with fetch-depth 0. A shallow
 * clone fails.
 *
 *   npx ts-node --transpile-only scripts/vault/check-manifest.ts [prod|staging]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RETIRED_MANIFEST_KEYS, channelVault } from '../../lib/config';
import { Acknowledged } from '../../lib/vault/acknowledged-commits';
import { HistoryVersion, checkChannel, servedManifest } from '../../lib/vault/manifest-check';
import { CHANNELS, Channel, SERVED_PATHS, readReleaseFile } from '../../lib/vault/release-list';
import { filesUnder, readSyntheticMaterial, syntheticProblems } from '../../lib/vault/release-log-synthetic';
import { checkReleaseLog } from './release-log';
import { checkRecord, git as gitIn, recordConfig, requireFullHistory } from './release-record';

const ROOT = join(__dirname, '..', '..');

const git = (args: string[]) => gitIn(ROOT, args);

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
    let acknowledged: Acknowledged;
    try {
      file = readReleaseFile(ROOT, channel, vault.account);
      acknowledged = Acknowledged.read(ROOT, channel);
    } catch (e) {
      problems.push(`${channel}: ${(e as Error).message}`);
      continue;
    }
    const path = SERVED_PATHS[channel];
    const served = existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path)) : null;
    const h = history(path);
    const last = h[h.length - 1];
    const servedAt = last && served && last.served && last.served.equals(served) ? h.pop()!.commit : undefined;
    problems.push(...checkChannel({ channel, file, served, pinnedKeys: vault.manifestKeys, history: h, servedAt, acknowledged }));
    // Every channel's release log is current (VAULT-RELEASES §7 "Release notes on every channel").
    let manifest = null;
    try {
      manifest = served ? servedManifest(served) : null;
    } catch {
      // reported above
    }
    problems.push(...checkReleaseLog(ROOT, manifest, file).map((s) => `${channel} release log: ${s}`));
    // The record of signed manifests, its history and every served tlog (VAULT-RELEASES §7.1).
    try {
      problems.push(...checkRecord({ root: ROOT, ...recordConfig(channel), acknowledged }), ...acknowledged.unusedProblems());
    } catch (e) {
      problems.push(`${channel}: ${(e as Error).message}`);
    }
    if (!problems.length) {
      console.log(`check:manifest ${channel}: ${served ? `serial ${servedManifest(served).serial}` : 'nothing published yet'}, ${file.releases.length} release(s) listed`);
    }
  }
  // The synthetic TrustedRoot and test keys of testdata/release-log/ are never pinned (VAULT-RELEASES §7.1).
  try {
    const keys = CHANNELS.flatMap((c) => [{ channel: c, keys: channelVault(c).vault.manifestKeys }, { channel: `${c} retired`, keys: RETIRED_MANIFEST_KEYS[c] }]);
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
