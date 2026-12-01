/**
 * Downloads the calling service's function archives that cdk.json pins
 * (stagingCallsIssuer, stagingCallsRenewer), checks each one's SHA-256
 * against its pin and keeps it where the CDK app reads it
 * (lib/calls-archives.ts). Run it once after a pin changes:
 *
 *   npm run calls:fetch                      the pins in cdk.json
 *   npm run calls:fetch -- <url>@sha256:<hex> ...   other pins (a new release, before cdk.json names it)
 *
 * Exits 1 if any archive could not be fetched or did not match its pin.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CALLS_ARCHIVE_KEYS, fetchArchive } from '../../lib/calls-archives';

async function main(): Promise<number> {
  let pins: [string, string][] = process.argv.slice(2).map((p) => [p, p]);
  if (pins.length === 0) {
    const ctx = JSON.parse(readFileSync(join(__dirname, '..', '..', 'cdk.json'), 'utf8')).context ?? {};
    pins = CALLS_ARCHIVE_KEYS.filter((k) => ctx[k] !== undefined).map((k) => [k, String(ctx[k])]);
    if (pins.length === 0) console.log('cdk.json pins no calling-service archive: nothing to fetch');
  }
  let failed = false;
  for (const [name, pin] of pins) {
    try {
      const { path, state } = await fetchArchive(pin);
      console.log(`${name}: ${state === 'kept' ? 'already here' : 'downloaded'}, SHA-256 checked: ${path}`);
    } catch (e) {
      console.error(`${name}: ${e instanceof Error ? e.message : String(e)}`);
      failed = true;
    }
  }
  return failed ? 1 : 0;
}

if (require.main === module) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(String(e)); process.exitCode = 1; });
}
