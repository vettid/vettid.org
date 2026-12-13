/**
 * The release log check's vectors (testdata/release-log/, VAULT-MESSAGING
 * §11.10.1 0.99.0) and check:manifest's refusal of their synthetic
 * material (VAULT-RELEASES §7.1). The generator's byte-for-byte rebuild is
 * `npm run check:release-log` (Go, scripts/release-log).
 */
import * as fs from 'fs';
import * as path from 'path';
import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import { CHANNELS } from '../lib/vault/release-list';
import { channelVault } from '../lib/config';
import { verifyServed, keyId } from '../lambda/shared/manifest';
import { Entry, MAX_EQUALS_RUNS, duplicateMembers, filesUnder, filteredVariants, readSyntheticMaterial, syntheticIn, syntheticProblems } from '../lib/vault/release-log-synthetic';
import * as os from 'os';

const ROOT = path.join(__dirname, '..');
const DIR = 'testdata/release-log';
const files = filesUnder(ROOT, DIR).map((f) => {
  if (!('bytes' in f)) throw new Error(`${f.path} is a ${f.other}`);
  return f;
});
const rel = (p: string) => p.slice(DIR.length + 1);
const read = (p: string) => fs.readFileSync(path.join(ROOT, DIR, p));
const config = JSON.parse(read('synthetic/config.json').toString('utf8'));
const expected = JSON.parse(read('mutation/expected.json').toString('utf8'));

describe('testdata/release-log', () => {
  test('has the vectors, the synthetic root and keys, and SOURCE.md', () => {
    const names = files.map((f) => rel(f.path));
    for (const n of ['SOURCE.md', 'synthetic/config.json', 'synthetic/trusted_root.json', 'mutation/expected.json', 'mutation/positive.json']) {
      expect(names).toContain(n);
    }
  });

  test.each(files.map((f) => [rel(f.path), f.bytes] as const))('%s parses', (name, bytes) => {
    if (name.endsWith('.key.pem')) {
      const k = createPrivateKey(bytes.toString('utf8'));
      expect(k.asymmetricKeyDetails?.namedCurve).toBe('prime256v1');
    } else if (name.endsWith('.pub.pem')) {
      expect(createPublicKey(bytes.toString('utf8')).asymmetricKeyDetails?.namedCurve).toBe('prime256v1');
    } else if (name.endsWith('.md')) {
      expect(bytes.toString('utf8').length).toBeGreaterThan(0);
    } else if (name.endsWith('.json')) {
      const doc = JSON.parse(bytes.toString('utf8'));
      if (name.startsWith('mutation/') && name !== 'mutation/expected.json') {
        // Line 1 passes under the synthetic manifest key: every vector fails, if at all, in the release log check.
        const m = verifyServed(bytes, config.manifest_keys.map((k: { spki: string }) => k.spki));
        expect(m.serial).toBeGreaterThanOrEqual(config.from_serial);
        const bundle = JSON.parse(Buffer.from(doc.tlog, 'base64').toString('utf8'));
        expect(bundle.mediaType).toBe('application/vnd.dev.sigstore.bundle.v0.3+json');
        expect(bundle.dsseEnvelope.payload).toBe('');
        expect(bundle.verificationMaterial.tlogEntries).toHaveLength(1);
        expect(Buffer.from(doc.tlog, 'base64').length).toBeLessThanOrEqual(16384);
      }
    } else {
      throw new Error(`unknown kind of file ${name}`);
    }
  });

  test('the config names the synthetic manifest key by its key_id', () => {
    for (const k of config.manifest_keys) expect(keyId(k.spki)).toBe(k.key_id);
    expect(config.log_base_url).toMatch(/^https:\/\/[a-z.]+\.test$/);
  });

  test('expected.json lists every vector, and each failure has a reason and a message', () => {
    const vectorsOnDisk = files.map((f) => rel(f.path)).filter((n) => n.startsWith('mutation/') && n !== 'mutation/expected.json').sort();
    expect(expected.vectors.map((v: { file: string }) => v.file).sort()).toEqual(vectorsOnDisk);
    for (const v of expected.vectors) {
      expect(v.kind).toBe('mutation-only');
      if (v.result === 'pass') {
        expect(v.reason).toBeNull();
        expect(v.message).toBeNull();
        expect(v.acceptable_reasons).toEqual([]);
      } else {
        expect(v.result).toBe('fail');
        expect(v.reason).toMatch(/^[a-z_]+$/);
        expect(['release_log_update_app', 'release_log_failed']).toContain(v.message);
        expect(v.acceptable_reasons[0]).toBe(v.reason);
      }
    }
    expect(expected.vectors.filter((v: { result: string }) => v.result === 'pass').map((v: { file: string }) => v.file)).toContain('mutation/positive.json');
  });

  test("SOURCE.md lists every other file with its sha256 and marks the private keys TEST-ONLY", () => {
    const md = read('SOURCE.md').toString('utf8');
    for (const f of files) {
      const n = rel(f.path);
      if (n === 'SOURCE.md') continue;
      const sha = createHash('sha256').update(f.bytes).digest('hex');
      expect(md).toContain(`| \`${n}\` |`);
      expect(md).toContain(`\`${sha}\``);
    }
    expect(md).toMatch(/private keys in `synthetic\/keys\/` are TEST-ONLY/);
    expect(md).toContain('## Live vectors: not yet');
  });
});

describe('check:manifest refuses the synthetic material (VAULT-RELEASES §7.1)', () => {
  const m = readSyntheticMaterial(ROOT);
  const key = (name: string) => m.keys.find((k) => k.name === `${name}.pub.pem`)!.spki;
  const stagingRoot = fs.readFileSync(path.join(ROOT, 'vault/release-log/staging/trusted_root.json'));
  const pinned = CHANNELS.map((c) => ({ channel: c, keys: channelVault(c).vault.manifestKeys }));

  test('the repository is clean: vault/release-log/ and manifestKeys hold none of it', () => {
    expect(filesUnder(ROOT, 'vault/release-log').map((f) => f.path).sort()).toEqual([
      'vault/release-log/SOURCE.md',
      'vault/release-log/production/trusted_root.json',
      'vault/release-log/staging/trusted_root.json',
    ]);
    expect(syntheticProblems(filesUnder(ROOT, 'vault/release-log'), pinned, m)).toEqual([]);
  });

  test('each folder is a channel (production for prod, as the apps package it) and holds only roots of its own instance', () => {
    const folders: Record<string, { channel: string; host: string }> = {
      production: { channel: 'prod', host: 'https://rekor.sigstore.dev' },
      staging: { channel: 'staging', host: 'https://rekor.sigstage.dev' },
    };
    expect(Object.values(folders).map((f) => f.channel).sort()).toEqual([...CHANNELS].sort());
    for (const f of filesUnder(ROOT, 'vault/release-log').filter((e) => e.path !== 'vault/release-log/SOURCE.md')) {
      if (!('bytes' in f)) throw new Error(`${f.path} is not a regular file`);
      const folder = folders[f.path.split('/')[2]];
      expect(folder).toBeDefined();
      const urls = (JSON.parse(f.bytes.toString('utf8')) as { tlogs: { baseUrl: string }[] }).tlogs.map((t) => t.baseUrl);
      expect(urls).toContain(folder.host);
      for (const other of Object.values(folders)) if (other !== folder) expect(urls).not.toContain(other.host);
    }
  });

  test('the production root is the TUF-fetched public instance root, as its SOURCE.md record says', () => {
    const prod = fs.readFileSync(path.join(ROOT, 'vault/release-log/production/trusted_root.json'));
    const source = fs.readFileSync(path.join(ROOT, 'vault/release-log/SOURCE.md'), 'utf8');
    const section = source.slice(source.indexOf('## `production/trusted_root.json`'));
    const row = (name: string) => section.match(new RegExp(`^\\| ${name} \\| (.+) \\|$`, 'm'))?.[1];
    expect(createHash('sha256').update(prod).digest('hex')).toBe('6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66');
    expect(row('sha256')).toBe('`6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66`');
    expect(row('size')).toBe(`${prod.length.toLocaleString('en-US')} bytes`);
    expect(prod.equals(fs.readFileSync(path.join(ROOT, 'test/fixtures/release-log/sigstore-production-trusted_root.json')))).toBe(true);
  });

  test('reads every synthetic public key', () => {
    expect(m.keys.map((k) => k.name)).toEqual(['expired-log.pub.pem', 'other-host-log.pub.pem', 'test-log.pub.pem', 'test-manifest.pub.pem', 'unpinned-log.pub.pem']);
  });

  test('a copy of the synthetic root is refused, and so is a reformatted one (canonicalized, and by its keys)', () => {
    const copy = syntheticProblems([{ path: 'vault/release-log/staging/x.json', bytes: m.root }], [], m);
    expect(copy.join('\n')).toMatch(/the synthetic TrustedRoot/);
    const reformatted = Buffer.from(JSON.stringify(JSON.parse(m.root.toString('utf8'))));
    const r = syntheticIn(reformatted, m);
    expect(reformatted.includes(m.root)).toBe(false);
    expect(r).toContain('the synthetic TrustedRoot');
    expect(r).toContain('the synthetic key test-log.pub.pem');
  });

  test('the staging root with a synthetic log added is refused', () => {
    const root = JSON.parse(stagingRoot.toString('utf8'));
    root.tlogs.push({ ...root.tlogs[0], publicKey: { ...root.tlogs[0].publicKey, rawBytes: key('test-log').toString('base64') } });
    expect(syntheticIn(Buffer.from(JSON.stringify(root, null, 2)), m)).toEqual(['the synthetic key test-log.pub.pem']);
  });

  test.each([
    ['SPKI DER', (k: Buffer) => k],
    ['base64', (k: Buffer) => Buffer.from(k.toString('base64'))],
    ['base64url', (k: Buffer) => Buffer.from(k.toString('base64url'))],
    ['hex', (k: Buffer) => Buffer.from(k.toString('hex'))],
    ['HEX', (k: Buffer) => Buffer.from(k.toString('hex').toUpperCase())],
    ['PEM', (k: Buffer) => Buffer.from(createPublicKey({ key: k, format: 'der', type: 'spki' }).export({ type: 'spki', format: 'pem' }) as string)],
    ['a base64 PEM in JSON', (k: Buffer) =>
      Buffer.from(JSON.stringify({ verifier: Buffer.from(createPublicKey({ key: k, format: 'der', type: 'spki' }).export({ type: 'spki', format: 'pem' }) as string).toString('base64') }))],
  ])('the test manifest key as %s is refused', (_, enc) => {
    // In raw text (the file need not parse for the scan to find it).
    expect(syntheticIn(Buffer.concat([Buffer.from('x'), enc(key('test-manifest')), Buffer.from('y')]), m)).toEqual(['the synthetic key test-manifest.pub.pem']);
  });

  test('a synthetic key among the pinned manifest keys is refused', () => {
    const keys = [{ channel: 'staging', keys: [...channelVault('staging').vault.manifestKeys, key('test-manifest').toString('base64')] }];
    expect(syntheticProblems([], keys, m)).toEqual([
      `lib/config.ts staging manifestKeys[${channelVault('staging').vault.manifestKeys.length}] is the synthetic key test-manifest.pub.pem (test-only, testdata/release-log/): it must never be pinned`,
    ]);
    // The test log key is refused there too.
    expect(syntheticProblems([], [{ channel: 'prod', keys: [key('test-log').toString('base64')] }], m)).toHaveLength(1);
  });

  test('the real staging root and the real manifest keys are not refused', () => {
    expect(syntheticIn(stagingRoot, m)).toEqual([]);
    expect(syntheticProblems([], pinned, m)).toEqual([]);
  });
  const fileEntry = (bytes: Buffer): Entry[] => [{ path: 'vault/release-log/staging/x.json', bytes }];
  const point = (name: string) => key(name).subarray(key(name).length - 65);
  // JSON-escape every character of the rawBytes values with \u00XX, or every / with \/.
  const escaped = (f: (c: string) => string) =>
    Buffer.from(m.root.toString('utf8').replace(/("rawBytes": ")([^"]+)"/g, (_, a: string, b: string) => `${a}${[...b].map(f).join('')}"`));

  test.each([
    ['\\u00XX escapes', escaped((c) => `\\u00${c.charCodeAt(0).toString(16).padStart(2, '0')}`)],
    ['\\/ escapes', escaped((c) => (c === '/' ? '\\/' : c))],
  ])('a synthetic root with %s in rawBytes is refused', (_, bytes) => {
    expect(JSON.parse(bytes.toString('utf8'))).toEqual(JSON.parse(m.root.toString('utf8')));
    expect(bytes.includes(m.root)).toBe(false);
    const found = syntheticProblems(fileEntry(bytes), [], m).join('\n');
    expect(found).toMatch(/the synthetic TrustedRoot/);
    expect(found).toMatch(/the synthetic key test-log\.pub\.pem/);
  });

  test.each([
    ['base64', (p: Buffer) => p.toString('base64')],
    ['hex', (p: Buffer) => p.toString('hex')],
  ])('the raw EC point in %s is refused', (_, enc) => {
    const bytes = Buffer.from(JSON.stringify({ tlogs: [{ publicKey: { rawBytes: enc(point('test-log')) } }] }));
    expect(syntheticIn(bytes, m)).toEqual(['the synthetic key test-log.pub.pem']);
  });

  test('a JWK of a synthetic key is refused', () => {
    const jwk = createPublicKey({ key: key('test-manifest'), format: 'der', type: 'spki' }).export({ format: 'jwk' });
    expect(syntheticIn(Buffer.from(JSON.stringify({ keys: [jwk] })), m)).toEqual(['the synthetic key test-manifest.pub.pem']);
  });

  test('a file that is not JSON is refused, but vault/release-log/SOURCE.md', () => {
    expect(syntheticProblems([{ path: 'vault/release-log/staging/notes.txt', bytes: Buffer.from('hello') }], [], m)).toEqual([
      'vault/release-log/staging/notes.txt is not JSON: every file under vault/release-log/ but vault/release-log/SOURCE.md is a TrustedRoot',
    ]);
    expect(syntheticProblems([{ path: 'vault/release-log/SOURCE.md', bytes: Buffer.from('# notes') }], [], m)).toEqual([]);
  });

  test('a symlink under vault/release-log/ is refused, even to the synthetic root', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'release-log-'));
    try {
      fs.mkdirSync(path.join(repo, 'vault/release-log/staging'), { recursive: true });
      fs.copyFileSync(path.join(ROOT, 'vault/release-log/staging/trusted_root.json'), path.join(repo, 'vault/release-log/staging/trusted_root.json'));
      fs.symlinkSync(path.join(ROOT, 'testdata/release-log/synthetic/trusted_root.json'), path.join(repo, 'vault/release-log/staging/linked.json'));
      const entries = filesUnder(repo, 'vault/release-log');
      expect(entries).toContainEqual({ path: 'vault/release-log/staging/linked.json', other: 'symlink' });
      expect(syntheticProblems(entries, [], m)).toEqual([
        'vault/release-log/staging/linked.json is a symlink: only regular files and folders may be under vault/release-log/',
      ]);
      // The folder itself as a symlink.
      const repo2 = fs.mkdtempSync(path.join(os.tmpdir(), 'release-log-'));
      fs.mkdirSync(path.join(repo2, 'vault'));
      fs.symlinkSync(path.join(repo, 'vault/release-log'), path.join(repo2, 'vault/release-log'));
      expect(filesUnder(repo2, 'vault/release-log')).toEqual([{ path: 'vault/release-log', other: 'symlink' }]);
      fs.rmSync(repo2, { recursive: true, force: true });
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });
  describe('duplicate members, backslashes and junk', () => {
    const real = stagingRoot.toString('utf8');
    const synthB64 = key('test-log').toString('base64');
    const realB64 = JSON.parse(real).tlogs[0].publicKey.rawBytes as string;
    const problems = (text: string) => syntheticProblems(fileEntry(Buffer.from(text)), [], m);

    test('the real staging root has no backslash and no repeated member', () => {
      expect(stagingRoot.includes(0x5c)).toBe(false);
      expect(problems(real)).toEqual([]);
    });

    test('two rawBytes, the synthetic one escaped first and the real one second, is refused', () => {
      const esc = [...synthB64].map((c) => `\\u00${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join('');
      const text = real.replace(`"rawBytes": "${realB64}"`, `"rawBytes": "${esc}", "rawBytes": "${realB64}"`);
      expect(JSON.parse(text).tlogs[0].publicKey.rawBytes).toBe(realB64); // JSON.parse keeps the last
      const p = problems(text);
      expect(p).toContain('vault/release-log/staging/x.json contains a backslash: a TrustedRoot under vault/release-log/ has no JSON escapes');
      expect(p).toContain('vault/release-log/staging/x.json repeats the member "rawBytes" in one object');
      expect(p.join('\n')).toMatch(/the synthetic key test-log\.pub\.pem/);
    });

    test('two rawBytes without escapes is refused', () => {
      const text = real.replace(`"rawBytes": "${realB64}"`, `"rawBytes": "${synthB64}", "rawBytes": "${realB64}"`);
      expect(problems(text)).toContain('vault/release-log/staging/x.json repeats the member "rawBytes" in one object');
    });

    test('two tlogs members is refused', () => {
      const text = real.replace('"tlogs": [', `"tlogs": [], "tlogs": [`);
      expect(problems(text)).toEqual(['vault/release-log/staging/x.json repeats the member "tlogs" in one object']);
    });

    test('one backslash anywhere is refused', () => {
      const text = real.replace('"https://rekor.sigstage.dev"', '"https:\\/\\/rekor.sigstage.dev"');
      expect(JSON.parse(text)).toEqual(JSON.parse(real));
      expect(problems(text)).toEqual(['vault/release-log/staging/x.json contains a backslash: a TrustedRoot under vault/release-log/ has no JSON escapes']);
    });

    test('the same member name in different objects is fine', () => {
      expect(duplicateMembers('{"a":{"x":1},"b":{"x":2},"c":[{"x":1},{"x":2}]}')).toEqual([]);
      expect(duplicateMembers('{"a":"\\"a\\"","a":1}')).toEqual(['a']);
      // A value equal to a member name is not a member (mutants T5, T6).
      expect(duplicateMembers('{"a":"x","b":"x"}')).toEqual([]);
      expect(duplicateMembers('{"a":["k","k"],"k":1}')).toEqual([]);
    });

    test('a key with dots and "=" every 12 characters inside a string is refused', () => {
      const junk = synthB64.replace(/(.{12})/g, '$1.=');
      expect(junk).not.toContain(synthB64.slice(0, 13));
      const text = JSON.stringify({ tlogs: [{ publicKey: { rawBytes: junk } }] });
      expect(syntheticIn(Buffer.from(text), m)).toEqual(['the synthetic key test-log.pub.pem']);
    });
  });
  describe('the encoding class: filtered variants at every offset', () => {
    const spki = key('test-log');
    const inString = (v: string) => syntheticIn(Buffer.from(JSON.stringify({ tlogs: [{ publicKey: { rawBytes: v } }] })), m);
    const want = ['the synthetic key test-log.pub.pem'];
    const every = (str: string, n: number, junk: string) => str.replace(new RegExp(`(.{${n}})`, 'g'), `$1${junk}`);
    const b64 = spki.toString('base64');
    const b64url = spki.toString('base64url');

    test.each(['A', 'AB', 'ABC', 'key=', 'key:'])('a key behind the prefix %j is caught', (prefix) => {
      expect(inString(prefix + b64)).toEqual(want);
      expect(inString(prefix + every(b64, 9, '.'))).toEqual(want);
    });

    test('decoding at every offset: an encoding of bytes around the key, behind a prefix', () => {
      // base64 of 0x0000 || SPKI behind one character: no base64 of the key, point or x appears as text; only offset 1 decodes it.
      const wrapped = Buffer.concat([Buffer.from([0, 0]), spki]).toString('base64');
      expect(wrapped).not.toContain(b64.slice(0, 20));
      expect(inString('A' + every(wrapped, 9, '.'))).toEqual(want);
      // hex of the key's base64 text behind one hex digit: only the other nibble offset decodes it.
      expect(inString('a' + every(Buffer.from(b64).toString('hex'), 8, '.'))).toEqual(want);
    });

    test.each(['AB', 'ABC'])('0x0000 || SPKI in base64 behind %j: offsets 2 and 3 are needed', (prefix) => {
      const wrapped = Buffer.concat([Buffer.from([0, 0]), spki]).toString('base64');
      expect(inString(prefix + every(wrapped, 9, '.'))).toEqual(want);
    });

    test('the decoded variant is scanned one level deeper: base64 and hex outer layers with junk', () => {
      // The inner layer: base64 of 0x0000 || SPKI after "k:", which only a decode of that run finds.
      const inner = Buffer.from('k:' + Buffer.concat([Buffer.from([0, 0]), spki]).toString('base64'));
      expect(inString(every(inner.toString('base64'), 9, '.'))).toEqual(want);
      expect(inString(every(inner.toString('hex'), 8, 'g'))).toEqual(want);
    });

    const chunked = (n: number) => {
      const out: string[] = [];
      for (let i = 0; i < spki.length; i += n) out.push(spki.subarray(i, i + n).toString('base64'));
      return out.join('');
    };
    // 24 filler bytes as padded chunks, then the key split at 40 behind one
    // junk character: the key lies wholly in the junked piece and the one
    // after it, and the later piece alone holds neither the point nor x, so
    // only the junked piece decoded at offset 1 finds it (mutant M2).
    const fillerChunks = [0, 10, 20].map((i) => Buffer.alloc(24, 0x55).subarray(i, i + 10)).map((b) => b.toString('base64')).join('');
    const split40 = spki.subarray(0, 40).toString('base64') + spki.subarray(40).toString('base64');

    test.each([
      ['10-byte chunks', chunked(10)],
      ['a split at 40', split40],
    ])('padded chunks (%s) are caught, in a file string and in manifestKeys', (_, str) => {
      expect(str).toMatch(/=[A-Za-z0-9]/); // padding mid-string
      expect(inString(str)).toEqual(want);
      expect(syntheticProblems([], [{ channel: 'prod', keys: [str] }], m)).toEqual([
        'lib/config.ts prod manifestKeys[0] is the synthetic key test-log.pub.pem (test-only, testdata/release-log/): it must never be pinned',
      ]);
    });

    test.each(['A', 'AB', 'ABC'])('padded chunks behind the prefix %j: the first piece at every offset', (prefix) => {
      expect(inString(prefix + chunked(10))).toEqual(want);
      expect(inString(prefix + split40)).toEqual(want);
    });

    test.each([
      ['=A + a split at 40', () => '=A' + split40],
      ['k=A + a split at 40', () => 'k=A' + split40],
      ['24 filler bytes in padded chunks, then A + the key split at 40', () => fillerChunks + 'A' + split40],
    ])('every = piece at every offset: %s', (_, f) => {
      expect(inString(f())).toEqual(want);
    });

    test('padded base64url chunks with - and _', () => {
      const url = chunked(10).replace(/\+/g, '-').replace(/\//g, '_');
      expect(url).toMatch(/[-_]/);
      expect(url).toMatch(/=[A-Za-z0-9_-]/);
      expect(inString(url)).toEqual(want);
    });

    test('padded chunks whose joined bytes need the deeper scan', () => {
      const inner = Buffer.from('k:' + Buffer.concat([Buffer.from([0, 0]), spki]).toString('base64'));
      const out: string[] = [];
      for (let i = 0; i < inner.length; i += 10) out.push(inner.subarray(i, i + 10).toString('base64'));
      expect(inString(out.join(''))).toEqual(want);
    });

    test.each([
      ['0x', (b: number) => `0x${b.toString(16).padStart(2, '0')}`],
      ['0X', (b: number) => `0X${b.toString(16).padStart(2, '0').toUpperCase()}`],
    ])('a %s list without separators is caught, in a file string and in manifestKeys', (_, f) => {
      const str = [...spki].map(f).join('');
      expect(inString(str)).toEqual(want);
      expect(syntheticProblems([], [{ channel: 'prod', keys: [str] }], m)).toEqual([
        'lib/config.ts prod manifestKeys[0] is the synthetic key test-log.pub.pem (test-only, testdata/release-log/): it must never be pinned',
      ]);
    });

    test.each([
      ['0x', (b: number) => `0x${b.toString(16).padStart(2, '0')}x, `],
      ['0X', (b: number) => `0X${b.toString(16).padStart(2, '0').toUpperCase()}x, `],
    ])('a %s list with junk after each byte is caught', (_, f) => {
      expect(inString([...spki].map(f).join(''))).toEqual(want);
    });

    test('_ and - junk in standard base64, + and / junk in base64url', () => {
      expect(inString(every(b64, 7, '_-'))).toEqual(want);
      expect(inString(every(b64url, 7, '+/'))).toEqual(want);
    });

    test('hex: mixed case with colons, a 0x.., list, g junk', () => {
      const hex = spki.toString('hex');
      const mixed = [...hex].map((c, i) => (i % 3 ? c.toUpperCase() : c)).join('');
      expect(inString(mixed.replace(/(..)/g, '$1:'))).toEqual(want);
      expect(inString([...spki].map((b) => `0x${b.toString(16).padStart(2, '0')},`).join(' '))).toEqual(want);
      expect(inString(every(hex, 5, 'g'))).toEqual(want);
      expect(inString('z' + every(hex, 5, 'g'))).toEqual(want); // an odd prefix: the other nibble offset
    });

    test('the raw point and x behind a prefix and junk', () => {
      expect(inString('Q' + every(point('test-log').toString('base64'), 5, '.'))).toEqual(want);
      const x = spki.subarray(spki.length - 64, spki.length - 32);
      expect(inString('xy' + every(x.toString('base64url'), 6, '~'))).toEqual(want);
    });

    test.each([
      ['=', (k: string) => every(k, 10, '=')],
      ['_', (k: string) => every(k, 10, '_')],
      ['a prefix', (k: string) => `x${k}`],
    ])('the manifest key with %s junk among manifestKeys is caught', (_, f) => {
      const k = f(key('test-manifest').toString('base64'));
      expect(syntheticProblems([], [{ channel: 'staging', keys: [k] }], m)).toEqual([
        'lib/config.ts staging manifestKeys[0] is the synthetic key test-manifest.pub.pem (test-only, testdata/release-log/): it must never be pinned',
      ]);
    });

    test('the variants are the four alphabets (and hex without 0x)', () => {
      expect(filteredVariants('a+b/c_d-e=F:0x1G')).toEqual({ base64: ['a+b/cdeF0x1G', 'abc_d-eF0x1G', 'a+b/c_d-eF0x1G'], hex: ['abcdef01', 'abcdef1', 'abcdef1'] });
    });

    const prod = fs.readFileSync(path.join(ROOT, 'test/fixtures/release-log/sigstore-production-trusted_root.json'));
    test.each([
      ['the staging root', stagingRoot],
      ["Sigstore's production root, pretty", prod],
      ["Sigstore's production root, compact", Buffer.from(JSON.stringify(JSON.parse(prod.toString('utf8'))))],
    ])('%s passes, in reasonable time', (_, bytes) => {
      const t0 = Date.now();
      expect(syntheticProblems(fileEntry(bytes), pinned, m)).toEqual([]);
      expect(Date.now() - t0).toBeLessThan(5000);
    });
  });
  describe('the cap on runs of = (the padded-chunk path is quadratic)', () => {
    const big = 'AAAA='.repeat(20000);
    test('a file string with 20000 runs is refused quickly', () => {
      const t0 = Date.now();
      const p = syntheticProblems(fileEntry(Buffer.from(JSON.stringify({ tlogs: [{ x: big }] }))), [], m);
      expect(Date.now() - t0).toBeLessThan(1000);
      expect(p).toEqual([`vault/release-log/staging/x.json has 1 string(s) with more than ${MAX_EQUALS_RUNS} runs of "=": refused, as such a string cannot be scanned for synthetic keys in reasonable time`]);
    });
    test('a manifestKeys value with 20000 runs is refused quickly', () => {
      const t0 = Date.now();
      const p = syntheticProblems([], [{ channel: 'prod', keys: [big] }], m);
      expect(Date.now() - t0).toBeLessThan(1000);
      expect(p).toEqual([`lib/config.ts prod manifestKeys[0] has more than ${MAX_EQUALS_RUNS} runs of "=": refused, as it cannot be scanned for synthetic keys in reasonable time`]);
    });
    test('64 runs pass the cap; 65 do not', () => {
      expect(syntheticProblems([], [{ channel: 'prod', keys: ['AAAA='.repeat(64)] }], m)).toEqual([]);
      expect(syntheticProblems([], [{ channel: 'prod', keys: ['AAAA='.repeat(65)] }], m)).toHaveLength(1);
    });
  });
});
