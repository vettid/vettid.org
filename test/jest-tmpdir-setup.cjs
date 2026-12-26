// Jest globalSetup: give the whole run one private temp dir.
//
// CDK synth (Template.fromStack / app.synth() on an App with no outdir)
// writes each cloud assembly to mkdtemp(os.tmpdir(), 'cdk.out') and never
// removes it, so a full run used to leave hundreds of /tmp/cdk.out* dirs.
// Pointing TMPDIR at a per-run dir catches those (and every other
// mkdtemp(os.tmpdir()) in the tests); jest-tmpdir-teardown.cjs removes it.
//
// TMPDIR (not CDK_OUTDIR) on purpose: CDK_OUTDIR makes every App share one
// outdir and turns on autoSynth at process exit. os.tmpdir() reads TMPDIR
// on every call, and jest workers are spawned after globalSetup, so they
// inherit it; --runInBand runs in this same process.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PREFIX = 'vettid-jest-';

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

module.exports = async function globalSetup() {
  const base = os.tmpdir();
  // A crashed or killed run skips globalTeardown. Remove only our own
  // leftovers whose jest process is gone, so at most one survives a crash.
  for (const name of fs.readdirSync(base)) {
    const m = new RegExp(`^${PREFIX}(\\d+)-`).exec(name);
    if (m && Number(m[1]) !== process.pid && !alive(Number(m[1]))) {
      fs.rmSync(path.join(base, name), { recursive: true, force: true });
    }
  }
  const dir = fs.mkdtempSync(path.join(base, `${PREFIX}${process.pid}-`));
  process.env.VETTID_JEST_ORIG_TMPDIR = process.env.TMPDIR ?? '';
  process.env.VETTID_JEST_TMPDIR = dir;
  process.env.TMPDIR = dir;

  // No test reaches an AWS account or a real key, whatever branch the code
  // under test takes: no profile, no credentials, no instance metadata, and
  // a vaultctl that only plays one. (Tests set what they need themselves.)
  for (const k of ['AWS_PROFILE', 'AWS_DEFAULT_PROFILE', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN',
    'AWS_WEB_IDENTITY_TOKEN_FILE', 'AWS_ROLE_ARN', 'AWS_CONTAINER_CREDENTIALS_RELATIVE_URI', 'AWS_CONTAINER_CREDENTIALS_FULL_URI', 'VAULT_MANIFEST_BACKUP']) delete process.env[k];
  Object.assign(process.env, {
    AWS_CONFIG_FILE: '/dev/null', AWS_SHARED_CREDENTIALS_FILE: '/dev/null', AWS_EC2_METADATA_DISABLED: 'true',
    VAULTCTL: path.join(__dirname, 'fixtures', 'fake-vaultctl.cjs'),
  });
};
