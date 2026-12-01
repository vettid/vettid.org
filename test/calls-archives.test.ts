import * as cdk from 'aws-cdk-lib';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CALLS_ARCHIVE_KEYS, Fetcher, MAX_ARCHIVE_BYTES, fetchArchive, makeHttpFetch } from '../lib/calls-archives';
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
  rmSync(dir, { recursive: true, force: true });
});

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const pin = (body: string, name = 'a.zip') => `https://github.com/vettid/vettid-calls/releases/download/t/${name}@sha256:${sha(body)}`;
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
    expect(calls).toEqual(['https://github.com/vettid/vettid-calls/releases/download/t/a.zip']);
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
    for (const bad of ['http://example.org/a.zip@sha256:' + sha('x'), 'https://github.com/vettid/vettid-calls/releases/download/t/a.zip', `https://github.com/vettid/vettid-calls/releases/download/t/a.zip@sha256:${'A'.repeat(64)}`]) {
      await expect(fetchArchive(bad, serve('x').get)).rejects.toThrow(/expected <https:\/\/github\.com\/… URL>@sha256/);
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
    expect(c.issuer).toEqual({ kind: 'archive', url: 'https://github.com/vettid/vettid-calls/releases/download/t/issuer.zip', sha256: sha('issuer archive'), file: callsArchivePath(sha('issuer archive')) });
    expect(c.renewer).toEqual({ url: 'https://github.com/vettid/vettid-calls/releases/download/t/renewer.zip', sha256: sha('renewer archive'), file: callsArchivePath(sha('renewer archive')) });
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

/** `sha(body)` with its last hex digit changed. */
const nearly = (h: string) => h.slice(0, 63) + (h[63] === '0' ? '1' : '0');
const GH = 'https://github.com/vettid/vettid-calls/releases/download/t/';

describe('what a pin and a download must be', () => {
  test('a pin one hex digit off is refused, downloaded or kept', async () => {
    const p = `${GH}e.zip@sha256:${nearly(sha('archive four'))}`;
    await expect(fetchArchive(p, serve('archive four').get)).rejects.toThrow(/SHA-256 is .*nothing written/);
    expect(existsSync(callsArchivePath(nearly(sha('archive four'))))).toBe(false);
    // The same bytes already kept under the pinned name: not reused.
    writeFileSync(callsArchivePath(nearly(sha('archive four'))), 'archive four');
    const { get, calls } = serve('archive four');
    await expect(fetchArchive(p, get)).rejects.toThrow(/nothing written/);
    expect(calls).toHaveLength(1);
    expect(existsSync(callsArchivePath(nearly(sha('archive four'))))).toBe(false);
  });

  test('63 or 65 hex digits, trailing text, or another host is not a pin', async () => {
    const h = sha('x');
    for (const bad of [`${GH}a.zip@sha256:${h.slice(1)}`, `${GH}a.zip@sha256:${h}0`, `${GH}a.zip@sha256:${h} `,
      `${GH}a.zip@sha256:${h}#x`, `https://example.org/a.zip@sha256:${h}`, `http://github.com/vettid/vettid-calls/releases/download/t/a.zip@sha256:${h}`, `https://github.com.example.org/a.zip@sha256:${h}`]) {
      expect(CALLS_ARCHIVE_PIN.test(bad)).toBe(false);
      await expect(fetchArchive(bad, serve('x').get)).rejects.toThrow(/expected <https:\/\/github\.com\/… URL>@sha256/);
    }
  });

  test('a body larger than the limit is refused', async () => {
    const big: Fetcher = async () => ({ ok: true, status: 200, bytes: async () => new Uint8Array(MAX_ARCHIVE_BYTES + 1) });
    await expect(fetchArchive(`${GH}f.zip@sha256:${sha('y')}`, big)).rejects.toThrow(/more than/);
    expect(existsSync(callsArchivePath(sha('y')))).toBe(false);
  });

  test('a write that fails leaves neither a temporary nor a final file', async () => {
    const spy = jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw new Error('disk full'); });
    try {
      await expect(fetchArchive(`${GH}g.zip@sha256:${sha('archive five')}`, serve('archive five').get)).rejects.toThrow(/disk full/);
    } finally {
      spy.mockRestore();
    }
    expect(existsSync(callsArchivePath(sha('archive five')))).toBe(false);
    expect(readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('the download over HTTP', () => {
  const real = globalThis.fetch;
  afterEach(() => { globalThis.fetch = real; });
  /** A fake fetch: each URL answers from `routes`, a redirect or a body. */
  function routes(r: Record<string, Response | (() => Response)>) {
    const seen: string[] = [];
    globalThis.fetch = (async (u: URL | string, init?: RequestInit) => {
      expect(init?.redirect).toBe('manual');
      expect(init?.signal).toBeDefined();
      const href = String(u);
      seen.push(href);
      const a = r[href];
      if (!a) throw new Error(`unexpected ${href}`);
      return typeof a === 'function' ? a() : a;
    }) as typeof fetch;
    return seen;
  }
  const to = (location: string) => new Response(null, { status: 302, headers: { location } });

  test("GitHub's redirect to its asset host is followed", async () => {
    const seen = routes({
      [`${GH}a.zip`]: to('https://objects.githubusercontent.com/x/a.zip?sig=1'),
      'https://objects.githubusercontent.com/x/a.zip?sig=1': new Response('the archive'),
    });
    const r = await makeHttpFetch()(`${GH}a.zip`);
    expect(r.ok).toBe(true);
    expect(Buffer.from(await r.bytes()).toString()).toBe('the archive');
    expect(seen).toHaveLength(2);
  });

  test('a redirect to http, or to another host, is refused before it is fetched', async () => {
    for (const target of ['http://objects.githubusercontent.com/x/a.zip', 'https://example.org/a.zip', 'https://githubusercontent.com.example.org/a.zip']) {
      const seen = routes({ [`${GH}a.zip`]: to(target) });
      await expect(makeHttpFetch()(`${GH}a.zip`)).rejects.toThrow(/not an https URL on github\.com/);
      expect(seen).toEqual([`${GH}a.zip`]);
    }
  });

  test('exactly 5 redirects are followed, and a sixth is refused', async () => {
    const chain = (n: number) => {
      const r: Record<string, Response | (() => Response)> = {};
      for (let i = 0; i < n; i++) r[`${GH}${i}.zip`] = () => to(`${GH}${i + 1}.zip`);
      r[`${GH}${n}.zip`] = () => new Response('the end');
      return r;
    };
    let seen = routes(chain(5));
    expect(Buffer.from(await (await makeHttpFetch()(`${GH}0.zip`)).bytes()).toString()).toBe('the end');
    expect(seen).toHaveLength(6);
    seen = routes(chain(6));
    await expect(makeHttpFetch()(`${GH}0.zip`)).rejects.toThrow(/more than 5 redirects/);
    expect(seen).toHaveLength(6);
  });

  test('a relative Location is followed on the same host; a scheme-relative one to another host is refused', async () => {
    let seen = routes({ [`${GH}a.zip`]: to('/x/a.zip'), 'https://github.com/x/a.zip': new Response('relative') });
    expect(Buffer.from(await (await makeHttpFetch()(`${GH}a.zip`)).bytes()).toString()).toBe('relative');
    expect(seen).toEqual([`${GH}a.zip`, 'https://github.com/x/a.zip']);
    seen = routes({ [`${GH}a.zip`]: to('//example.org/a.zip') });
    await expect(makeHttpFetch()(`${GH}a.zip`)).rejects.toThrow(/not an https URL on github\.com/);
    expect(seen).toEqual([`${GH}a.zip`]);
  });

  test('a request that does not end is aborted at the time limit', async () => {
    globalThis.fetch = ((_u: URL | string, init?: RequestInit) => new Promise((_, reject) => {
      init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason));
    })) as typeof fetch;
    await expect(makeHttpFetch(50)(`${GH}a.zip`)).rejects.toThrow(/timeout|aborted/i);
  });

  test('a body without a length that never ends is cut off past the limit', async () => {
    const chunk = new Uint8Array(1 << 20);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        sent += chunk.length;
        c.enqueue(chunk);
      },
    });
    routes({ [`${GH}big.zip`]: new Response(stream) });
    const r = await makeHttpFetch()(`${GH}big.zip`);
    await expect(r.bytes()).rejects.toThrow(/more than/);
    expect(sent).toBeLessThanOrEqual(MAX_ARCHIVE_BYTES + (4 << 20));
  });
});
