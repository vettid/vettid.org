#!/usr/bin/env node
// Plays `vaultctl manifest` (vettid-vault cmd/vaultctl) for the sign step's
// tests: the same commands, flags and files, signing with a PEM test key.
// Every signature made is a line in $FAKE_VAULTCTL_LOG. $FAKE_VAULTCTL_FAULT
// makes one command misbehave: "<command>:<fault>".
// Run as a program, or in the test's own process by `run` (each start of node
// costs a tenth of a second, and a serial takes eight).
const { createHash, createPrivateKey, createPublicKey, sign, verify } = require('node:crypto');
const fs = require('node:fs');

/** The command's standard output; throws if it fails. */
function run(args, env) {
  const [, sub, ...rest] = args;
  let out = '';
  const flags = {};
  for (let i = 0; i < rest.length; i++) flags[rest[i].slice(1)] = rest[i] === '-envelope' ? true : rest[++i];
  const [faultAt, fault] = (env.FAKE_VAULTCTL_FAULT ?? '').split(':');
  const is = (f) => faultAt === sub && fault === f;
  const fail = (m) => {
    throw new Error(`Command failed: fake vaultctl: ${m}`);
  };
  const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
  const TYPE = 'application/vnd.vettid.pcr-manifest+json';
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const spki = (k) => createPublicKey(k).export({ format: 'der', type: 'spki' });
  const big = (b) => BigInt(`0x${b.toString('hex')}`);
  const b32 = (n) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex');
  function lowS(raw, high) {
    let s = big(raw.subarray(32));
    if (s > N / 2n !== !!high) s = N - s;
    return Buffer.concat([raw.subarray(0, 32), b32(s)]);
  }
  function der(raw) {
    const int = (b) => {
      let x = b;
      while (x.length > 1 && !x[0] && !(x[1] & 0x80)) x = x.subarray(1);
      if (x[0] & 0x80) x = Buffer.concat([Buffer.from([0]), x]);
      return Buffer.concat([Buffer.from([2, x.length]), x]);
    };
    const body = Buffer.concat([int(raw.subarray(0, 32)), int(raw.subarray(32))]);
    return Buffer.concat([Buffer.from([0x30, body.length]), body]);
  }
  const messages = {
    served: (m) => Buffer.concat([Buffer.from('vettid/pcr-manifest/1\0'), m]),
    envelope: (m) => Buffer.concat([Buffer.from(`DSSEv1 ${TYPE.length} ${TYPE} ${m.length} `), m]),
  };

  if (is('fail')) fail('told to fail');
  switch (sub) {
    case 'render': {
      const list = JSON.parse(fs.readFileSync(flags.releases, 'utf8')).releases.filter((r) => r.status !== 'candidate').sort((a, b) => a.release - b.release);
      const names = ['release', 'pcr0', 'pcr1', 'pcr2', 'seal_key', 'status', 'published_at', 'ends_at', 'notes'];
      const releases = list.map((r) => Object.fromEntries(names.filter((n) => r[n] !== undefined).map((n) => [n, r[n]])));
      fs.writeFileSync(flags.out, JSON.stringify({ v: 1, serial: Number(flags.serial) + (is('other') ? 1 : 0), issued_at: flags['issued-at'], releases }));
      break;
    }
    case 'check':
      break;
    case 'digest': {
      const m = fs.readFileSync(flags.in);
      if (flags.envelope && m.length > 49152) fail('too large to be logged');
      out = (JSON.stringify({ digest_sha256: is('wrong') ? '0'.repeat(64) : sha(messages[flags.envelope ? 'envelope' : 'served'](m)), manifest_sha256: is('other') ? '0'.repeat(64) : sha(m), serial: JSON.parse(m).serial }));
      break;
    }
    case 'sign':
    case 'import-sig':
    case 'sign-envelope':
    case 'import-envelope-sig': {
      const envelope = sub.includes('envelope');
      let m = fs.readFileSync(flags.in);
      if (envelope && fs.existsSync(flags.out)) fail('-out exists');
      const pin = Buffer.from(fs.readFileSync(flags.pin, 'utf8'), 'base64');
      if (is('manifest')) m = Buffer.from(m.toString().replace('"active"', '"retired"'));
      const message = messages[envelope ? 'envelope' : 'served'](m);
      let raw;
      let pub = pin;
      if (sub.startsWith('import')) {
        raw = lowS(fs.readFileSync(flags.sig));
        if (!verify('sha256', message, { key: createPublicKey({ key: pin, format: 'der', type: 'spki' }), dsaEncoding: 'ieee-p1363' }, raw)) fail('signature invalid');
      } else {
        const key = createPrivateKey(fs.readFileSync(is('key') ? env.FAKE_VAULTCTL_OTHER_KEY : flags.key));
        pub = spki(key);
        if (!is('key') && !pub.equals(pin)) fail('the key is not pinned');
        raw = lowS(sign('sha256', message, { key, dsaEncoding: 'ieee-p1363' }), is('high'));
        fs.appendFileSync(env.FAKE_VAULTCTL_LOG, `${sub}\n`);
      }
      if (is('killed')) {
        fs.writeFileSync(envelope ? flags.out.replace(/([^/]*)$/, '.$1.tmp-123') : flags.out, '{"manif');
        fail('killed');
      }
      const payload = m.toString('base64');
      fs.writeFileSync(flags.out, JSON.stringify(envelope
        ? { payload, payloadType: TYPE, signatures: [{ keyid: is('keyid') ? 'x' : '', sig: der(raw).toString('base64') }] }
        : { manifest: payload, sig: raw.toString('base64'), key_id: sha(pub).slice(0, 16) }));
      if (is('late')) fail('killed after writing');
      break;
    }
    default:
      fail(`unknown command ${sub}`);
  }
  return out;
}

module.exports = { run };
if (require.main === module) {
  try {
    process.stdout.write(run(process.argv.slice(2), process.env));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
