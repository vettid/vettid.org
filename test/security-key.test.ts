import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// The PGP key for security@vettid.org: the file the site serves and every
// place that prints its fingerprint must agree. A reporter compares the two.
const ROOT = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const page = read('website/security/index.html');
const href = /href="(\/security\/vettid-security-[0-9a-f]{8}\.asc)"/.exec(page)?.[1] ?? '';
const armor = href ? read(`website${href}`) : '';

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

describe('the PGP key for security@vettid.org', () => {
  const pk = packets(armor);
  const key = pk[0].body;
  // RFC 9580 §5.5.4.3: SHA-256 over 0x9b, a four-octet length and the body.
  const len = Buffer.alloc(4);
  len.writeUInt32BE(key.length);
  const fp = crypto.createHash('sha256').update(Buffer.from([0x9b])).update(len).update(key).digest('hex').toUpperCase();

  test('is one version 6 public key for that address, with no secret key', () => {
    expect(armor.match(/-----BEGIN [^-]+-----/g)).toEqual(['-----BEGIN PGP PUBLIC KEY BLOCK-----']);
    expect(pk.map((p) => p.tag)).toEqual([6, 2, 13, 2, 14, 2]); // key, signature, user ID, signature, subkey, signature
    expect(key[0]).toBe(6);
    expect(pk[2].body.toString()).toBe('security@vettid.org <security@vettid.org>');
  });

  test('has the fingerprint printed on the page, in security.txt and in SECURITY.md', () => {
    expect(href).toContain(fp.slice(0, 8).toLowerCase());
    for (const f of ['website/security/index.html', 'website/.well-known/security.txt', 'SECURITY.md']) {
      expect(read(f).replace(/<br>|[\s#]/g, '')).toContain(fp);
    }
  });
});
