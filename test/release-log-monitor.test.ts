/**
 * The release log monitor (scripts/release-log-monitor, Go; VAULT-RELEASES
 * §7.1 "The monitor") reads the pinned manifest keys from the text of
 * lib/config.ts. They are the ones TypeScript reads there. Its own tests run
 * with `npm run check:release-log`.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { channelVault } from '../lib/config';
import { goEnv } from '../scripts/vault/release-record';

test('the monitor watches exactly the pinned manifest keys', () => {
  const dir = join(__dirname, '..', 'scripts', 'release-log-monitor');
  const read = JSON.parse(execFileSync('go', ['run', '.', 'keys'], { cwd: dir, env: goEnv(), encoding: 'utf8' }));
  expect(read).toEqual(Object.fromEntries((['prod', 'staging'] as const).map((c) => [c, [...channelVault(c).vault.manifestKeys]])));
}, 180_000);
