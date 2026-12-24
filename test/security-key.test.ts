import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// The PGP keys for security@vettid.org: the files the site serves and every
// place that prints a fingerprint must agree. A reporter compares the two.
const ROOT = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const page = read('website/security/index.html');
const hrefs = [...page.matchAll(/href="(\/security\/vettid-security-[0-9a-f]{8}\.asc)"/g)].map((m) => m[1]);

/** The packets of an armored OpenPGP block (new-format headers, as in the file). */
function packets(text: string): { tag: number; body: Buffer }[] {
  const b64 = text.split(/\r?\n\r?\n/).slice(1).join('\n').split('\n')
    .filter((l) => l && !l.startsWith('-----') && !/^=[A-Za-z0-9+/]{4}$/.test(l)).join('');
  const b = Buffer.from(b64, 'base64');
  const out: { tag: number; body: Buffer }[] = [];
  for (let i = 0; i < b.length; ) {
    const h = b[i++];
    if ((h & 0xc0) !== 0xc0) throw new Error('not a new-format packet');
    let len = b[i++];
    if (len === 255) { len = b.readUInt32BE(i); i += 4; }
    else if (len >= 224) throw new Error('partial length');
    else if (len >= 192) { len = ((len - 192) << 8) + b[i++] + 192; }
    out.push({ tag: h & 0x3f, body: b.subarray(i, i + len) });
    i += len;
  }
  return out;
}

/** RFC 9580 §5.5.4: v4 is SHA-1 over 0x99 and a two-octet length, v6 SHA-256 over 0x9b and four. */
function fingerprint(key: Buffer): string {
  const v6 = key[0] === 6;
  const len = Buffer.alloc(v6 ? 4 : 2);
  len.writeUIntBE(key.length, 0, len.length);
  return crypto.createHash(v6 ? 'sha256' : 'sha1')
    .update(Buffer.from([v6 ? 0x9b : 0x99])).update(len).update(key).digest('hex').toUpperCase();
}

describe('the PGP keys for security@vettid.org', () => {
  test('the page links the post-quantum (v6) key first, then the standard (v4) one', () => {
    expect(hrefs.map((h) => packets(read(`website${h}`))[0].body[0])).toEqual([6, 4]);
  });

  test.each(hrefs)('%s is one public key for that address, and its fingerprint is printed everywhere', (href) => {
    const armor = read(`website${href}`);
    expect(armor.match(/-----BEGIN [^-]+-----/g)).toEqual(['-----BEGIN PGP PUBLIC KEY BLOCK-----']);
    const pk = packets(armor);
    // Primary key, user ID, subkey and signatures; no secret-key packets (5, 7).
    expect(pk.map((p) => p.tag).filter((t) => t !== 2)).toEqual([6, 13, 14]);
    expect(pk.find((p) => p.tag === 13)?.body.toString()).toBe('security@vettid.org <security@vettid.org>');
    const fp = fingerprint(pk[0].body);
    expect(href).toContain(fp.slice(0, 8).toLowerCase());
    for (const f of ['website/security/index.html', 'website/.well-known/security.txt', 'SECURITY.md']) {
      expect(read(f).replace(/<br>|[\s#]/g, '')).toContain(fp);
    }
  });
});
