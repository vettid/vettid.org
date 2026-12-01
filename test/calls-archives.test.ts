import * as cdk from 'aws-cdk-lib';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CALLS_ARCHIVE_KEYS, Fetcher, fetchArchive } from '../lib/calls-archives';
import { CALLS_ARCHIVE_PIN, callsArchivePath, loadConfig } from '../lib/config';

/**
 * The archives cdk.json pins and `npm run calls:fetch` (CALLING-SERVICE §11
 * item 10): fetched, checked against the pin and kept under its SHA-256;
 * the config reads them from there when no `…File` is given.
 */
const dir = mkdtempSync(join(tmpdir(), 'calls-archives-'));
const before = process.env.VETTID_CALLS_ARCHIVES;
beforeAll(() => { process.env.VETTID_CALLS_ARCHIVES = dir; });
afterAll(() => {
  if (before === undefined) delete process.env.VETTID_CALLS_ARCHIVES;
  else process.env.VETTID_CALLS_ARCHIVES = before;
});

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const pin = (body: string, name = 'a.zip') => `https://example.org/${name}@sha256:${sha(body)}`;
/** A fetcher that serves `body` with `status`, counting its calls. */
function serve(body: string, status = 200) {
  const calls: string[] = [];
  const get: Fetcher = async (url) => {
    calls.push(url);
    return { ok: status === 200, status, bytes: async () => new Uint8Array(Buffer.from(body)) };
  };
  return { get, calls };
}

describe('fetchArchive', () => {
  test('a download that matches its pin is kept under its SHA-256, and reused after a check', async () => {
    const { get, calls } = serve('archive one');
    const p = pin('archive one');
    expect(await fetchArchive(p, get)).toEqual({ path: callsArchivePath(sha('archive one')), state: 'downloaded' });
    expect(readFileSync(callsArchivePath(sha('archive one')), 'utf8')).toBe('archive one');
    expect(calls).toEqual(['https://example.org/a.zip']);
    expect(await fetchArchive(p, get)).toEqual({ path: callsArchivePath(sha('archive one')), state: 'kept' });
    expect(calls).toHaveLength(1);
  });

  test('a download whose SHA-256 is not the pin is refused and nothing is written', async () => {
    const p = pin('the real archive', 'b.zip');
    await expect(fetchArchive(p, serve('something else').get)).rejects.toThrow(/SHA-256 is [0-9a-f]{64}, the pin is .*nothing written/);
    expect(existsSync(callsArchivePath(sha('the real archive')))).toBe(false);
  });

  test('a kept file that no longer matches its name is removed and fetched again', async () => {
    const p = pin('archive two', 'c.zip');
    writeFileSync(callsArchivePath(sha('archive two')), 'tampered');
    const { get, calls } = serve('archive two');
    expect((await fetchArchive(p, get)).state).toBe('downloaded');
    expect(calls).toHaveLength(1);
    expect(readFileSync(callsArchivePath(sha('archive two')), 'utf8')).toBe('archive two');
  });

  test('an HTTP error, and a pin that is not one, are refused', async () => {
    await expect(fetchArchive(pin('archive three', 'd.zip'), serve('', 404).get)).rejects.toThrow(/HTTP 404/);
    expect(existsSync(callsArchivePath(sha('archive three')))).toBe(false);
    for (const bad of ['http://example.org/a.zip@sha256:' + sha('x'), 'https://example.org/a.zip', `https://example.org/a.zip@sha256:${'A'.repeat(64)}`]) {
      await expect(fetchArchive(bad, serve('x').get)).rejects.toThrow(/expected <https URL>@sha256/);
    }
  });
});

describe('the config without …File', () => {
  const cfg = (context: Record<string, unknown>) => loadConfig(new cdk.App({ context }).node);
  test('reads a fetched archive from the cache, and says to fetch one that is missing', async () => {
    const issuer = pin('issuer archive', 'issuer.zip');
    const renewer = pin('renewer archive', 'renewer.zip');
    const base = { stage: 'staging', callsStages: 'staging' };
    expect(() => cfg({ ...base, stagingCallsIssuer: issuer })).toThrow(/stagingCallsIssuer: its archive is not downloaded .*npm run calls:fetch.*stagingCallsIssuerFile/);
    await fetchArchive(issuer, serve('issuer archive').get);
    expect(() => cfg({ ...base, stagingCallsIssuer: issuer, stagingCallsRenewer: renewer })).toThrow(/stagingCallsRenewer: its archive is not downloaded/);
    await fetchArchive(renewer, serve('renewer archive').get);
    const c = cfg({ ...base, stagingCallsIssuer: issuer, stagingCallsRenewer: renewer }).calls!;
    expect(c.issuer).toEqual({ kind: 'archive', url: 'https://example.org/issuer.zip', sha256: sha('issuer archive'), file: callsArchivePath(sha('issuer archive')) });
    expect(c.renewer).toEqual({ url: 'https://example.org/renewer.zip', sha256: sha('renewer archive'), file: callsArchivePath(sha('renewer archive')) });
    // A given …File still wins over the cache.
    const given = join(dir, 'given.zip');
    expect(cfg({ ...base, stagingCallsIssuer: issuer, stagingCallsIssuerFile: given }).calls!.issuer).toMatchObject({ file: given });
  });
});

describe("cdk.json's staging pins", () => {
  const ctx = JSON.parse(readFileSync(join(__dirname, '..', 'cdk.json'), 'utf8')).context;
  test('pin the issuer and the renewer from vettid-calls releases, by SHA-256', () => {
    for (const k of CALLS_ARCHIVE_KEYS) {
      const m = CALLS_ARCHIVE_PIN.exec(ctx[k]);
      expect(m).not.toBeNull();
      expect(m![1]).toMatch(/^https:\/\/github\.com\/vettid\/vettid-calls\/releases\/download\/issuer-[0-9a-f]{12}\/vettid-calls-(issuer|renewer)-linux-arm64\.zip$/);
    }
  });
  test('load as a whole once their archives are fetched (no -c beyond the stage)', async () => {
    const calls = Object.fromEntries(Object.entries(ctx).filter(([k]) => k === 'callsStages' || k.startsWith('stagingCalls')));
    for (const k of CALLS_ARCHIVE_KEYS) {
      const m = CALLS_ARCHIVE_PIN.exec(ctx[k])!;
      // Stand-in bytes under the pinned name: the config only finds the
      // file; the SHA-256 is checked where the stacks read it.
      writeFileSync(callsArchivePath(m[2]), 'stand-in');
    }
    const c = loadConfig(new cdk.App({ context: { ...calls, stage: 'staging' } }).node).calls!;
    expect(c.issuer.kind).toBe('archive');
    expect(c.renewer).toBeDefined();
    expect(c.turnImage).toMatch(/@sha256:[0-9a-f]{64}$/);
    expect(c.acmeAccount).toMatch(/^https:\/\/acme-v02\.api\.letsencrypt\.org\/acme\/acct\/[0-9]+$/);
    // The RUNBOOK's stub commands: the committed issuer emptied, the stub on;
    // the renewer and its account stay as committed.
    const stub = loadConfig(new cdk.App({ context: { ...calls, stage: 'staging', callsIssuerStub: 'true', stagingCallsIssuer: '' } }).node).calls!;
    expect(stub.issuer).toEqual({ kind: 'stub' });
    expect(stub.renewer).toBeDefined();
    // Without emptying it, the stub beside the real issuer is refused.
    expect(() => loadConfig(new cdk.App({ context: { ...calls, stage: 'staging', callsIssuerStub: 'true' } }).node)).toThrow(/never runs beside/);
  });
});
