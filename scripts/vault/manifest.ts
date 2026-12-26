/**
 * Signing and publishing the release manifest (VAULT-RELEASES §6.1, §7,
 * §10.1 steps 9–10; RUNBOOK "Vault", "Publishing a manifest"). The owner
 * runs it; it wraps vettid-vault's `vaultctl manifest` (render, check,
 * sign with KMS key A) and the AWS CLI, and checks every result again with
 * this repository's own code (render, signature under the keys pinned in
 * lib/config.ts).
 *
 *   npm run vault:manifest -- status  --channel prod
 *   npm run vault:manifest -- notes   --channel staging
 *   npm run vault:manifest -- intent  --channel prod --patch patch.json --backup /media/<medium> [--issued-at 2027-01-15T12:00:00Z] [--key-id <16 hex>] [--serial N]
 *   npm run vault:manifest -- sign    --channel prod --backup /media/<medium> [--log-for-real]
 *   npm run vault:manifest -- upload  --channel prod --in local/vault/prod/served-<serial>.json
 *   npm run vault:manifest -- publish --channel prod --in local/vault/prod/served-<serial>.json [--no-commit]
 *   npm run vault:manifest -- unserve --channel prod --serial N [--failed-release N] [--backup /media/<medium>]
 *   npm run vault:manifest -- abandon --channel prod --serial N --backup /media/<medium> [--failed-release N] [--submitted --log-for-real [--lookup-down] [--index-down] [--spend]]
 *
 * Only `npm run vault:manifest` runs the .ts files that were checked, and not
 * a .js file that a build left beside them.
 *
 * **Through the record** (VAULT-RELEASES §7.1; scripts/vault/sign-manifest.ts
 * has the steps): production always, staging from its first `signed` row on.
 * The first intent that is merged is staging's cutover.
 *
 * - `intent` renders the list on this branch with the patch (a
 *   `release_patch` object) applied, checks it against the served manifest
 *   and the log's limits, and adds the serial's `pending` row. Commit it
 *   alone and open the pull request; merging it is the owner's approval.
 * - `sign` checks that approval on origin/master, signs the served `sig` and
 *   the envelope, stamps and logs the envelope, checks the bundle offline
 *   against every pinned root, and writes the served document, its backup
 *   and the completed row. Run it again after any failure: it goes on where
 *   it stopped, and does nothing again that was kept. The signatures are copied
 *   to the backup medium before the upload, and a file this machine lost is
 *   taken back from there. Without `--log-for-real` it
 *   runs the checks and signs nothing: an upload is public and permanent.
 *   Every command after `intent` takes the medium that `intent` was given.
 *   Key B: `--offline` prints each digest to sign; `--served-sig FILE` and
 *   `--envelope-sig FILE` take the signatures. `--spend` records a logged
 *   entry that does not pass the offline check, or whose timestamp is lost,
 *   or beside which our key has another one, as `unserved` (the owner's
 *   decision; an entry that only a pinned root refuses is spent without it).
 * - `upload` (a canary) needs the completed row on origin/master.
 * - `publish` applies the row's patch, adds its `sig` and writes the served
 *   file, in one commit.
 * - `unserve` marks a logged serial as never to be served (a failed canary
 *   with `--failed-release`, a lost `sig`, an urgent change); `abandon` gives
 *   a pending one up before its upload, or with `--submitted`, on the owner's
 *   word, 24 hours after an upload that got no answer and left no entry
 *   (`--lookup-down`: the log can no longer be asked; `--spend`: it holds
 *   another signature of our key). `--index-down`, here and with `sign`:
 *   go on, on the owner's word, though the log's index can't be searched for
 *   such a signature; the row records it. Each
 *   is a pull request of its own. Both destroy what was signed, here and on
 *   the backup medium: `abandon` needs it, `unserve` without it prints what
 *   the owner has to delete there.
 *
 * **Staging before its cutover**, the older flow, without the log. `sign`,
 * `upload` and `publish` take it only with `--unlogged`, and only while
 * staging has no `signed` row, here or on origin/master:
 *
 * - `notes` sets every release's `notes` in vault/releases/<channel>.json to
 *   its release log entry (releaseLogUrl), the one-time switch of the
 *   staging releases signed before the log rule (VAULT-RELEASES §7
 *   "Backfill"). Edits the file only; review and commit it with the
 *   signing.
 * - `sign [--issued-at T]` refuses while any release's `notes` is not its log entry (run
 *   `notes` first), then renders the manifest from vault/releases/<channel>.json with the
 *   next serial (above both the served one and `signed_serial`), raises
 *   `signed_serial` in that file first (a serial is never reused, even for
 *   a canary manifest that is never published), signs with key A as the
 *   manifest-signer role, and writes the served document under local/
 *   (gitignored). Nothing is uploaded or served.
 * - `upload` writes the served document to the vault data bucket as
 *   `manifests/<manifest_sha256>.json` (If-None-Match: objects there are
 *   never modified). Only the signer role may write there. A canary
 *   (§10.1 step 9) stops here: the host can hand the manifest to the
 *   enclave, but no app sees it unless it is given the file.
 * - `publish` checks the document again (signature, exact render of the
 *   release file as it is now, successor of the served one), uploads it
 *   (idempotent), confirms the bucket copy exists, and only then writes
 *   the served file and the channel's release log, and commits those
 *   paths. The site deploy (`npm run deploy:site`, or VettidOrgStageSiteStack
 *   for staging) then serves both: the bucket copy always exists before any
 *   app can reference it (M1).
 *
 * Environment:
 *   VAULTCTL                  vaultctl binary (default: vaultctl on PATH;
 *                             build it at a vettid-vault release tag:
 *                             go build -o ~/bin/vaultctl ./cmd/vaultctl)
 *   VAULT_SIGNER_PROFILE      AWS profile for the manifest-signer role
 *                             (default vault-<channel>-manifest-signer)
 *   VAULT_ADMIN_PROFILE       AWS profile of the vault account (default
 *                             vault-<channel>), for reading the bucket copy
 *   VAULT_MANIFEST_BACKUP     default for --backup: a folder on an encrypted
 *                             medium the owner keeps, not on this disk
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { AppConfig, channelVault, resourceName } from '../../lib/config';
import { Acknowledged } from '../../lib/vault/acknowledged-commits';
import { checkChannel, servedManifest, signProblems } from '../../lib/vault/manifest-check';
import {
  CHANNELS,
  Channel,
  RELEASE_LOG_DIRS,
  ReleaseFile,
  ReleasePatch,
  SERVED_PATHS,
  manifestEntries,
  notesToSwitch,
  readReleaseFile,
  releaseLogUrl,
  releaseFilePath,
  renderManifest,
  isUnpublished,
} from '../../lib/vault/release-list';
import { ManifestError, verifyServed } from '../../lambda/shared/manifest';
import { openLog } from './public-log';
import { writeReleaseLog } from './release-log';
import { git, recordConfig } from './release-record';
import { SignContext, SigningKey, abandon, addIntent, checkCanary, fetchMaster, publishManifest, signManifest, standing, unlogged, unserve, vaultctl } from './sign-manifest';

const ROOT = join(__dirname, '..', '..');
const REGION = 'us-east-1';

class UsageError extends Error {}

function args(argv: string[]): { cmd: string; flags: Record<string, string | true> } {
  const [cmd, ...rest] = argv;
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('--')) throw new UsageError(`unexpected argument ${a}`);
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[a.slice(2)] = next;
      i++;
    } else flags[a.slice(2)] = true;
  }
  return { cmd: cmd ?? '', flags };
}

interface Ctx {
  channel: Channel;
  stage: string;
  account: string;
  pinned: readonly string[];
  bucket: string;
  keyAlias: string;
  syncFunction: string;
  signerProfile: string;
  adminProfile: string;
  vaultctl: string;
  work: string;
}

function context(flags: Record<string, string | true>): Ctx {
  const channel = flags.channel as Channel;
  if (!CHANNELS.includes(channel)) throw new UsageError('--channel prod|staging is required');
  const { stage, vault } = channelVault(channel);
  if (!vault.manifestKeys.length) throw new Error(`no manifest key is pinned for ${channel} in lib/config.ts`);
  const cfg = { stage } as AppConfig;
  const work = join(ROOT, 'local', 'vault', channel);
  mkdirSync(work, { recursive: true });
  return {
    channel,
    stage,
    account: vault.account,
    pinned: vault.manifestKeys,
    bucket: `${resourceName(cfg, 'vault-data')}-${vault.account}`,
    keyAlias: `alias/${resourceName(cfg, 'vault-manifest')}`,
    syncFunction: resourceName(cfg, 'vault-manifest-sync'),
    signerProfile: process.env.VAULT_SIGNER_PROFILE ?? `vault-${channel}-manifest-signer`,
    adminProfile: process.env.VAULT_ADMIN_PROFILE ?? `vault-${channel}`,
    vaultctl: process.env.VAULTCTL ?? 'vaultctl',
    work,
  };
}

const run = (cmd: string, argv: string[], env: Record<string, string> = {}) =>
  execFileSync(cmd, argv, { cwd: ROOT, env: { ...process.env, AWS_REGION: REGION, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).toString('utf8');

const servedPath = (c: Ctx) => join(ROOT, SERVED_PATHS[c.channel]);
const currentServed = (c: Ctx) => (existsSync(servedPath(c)) ? readFileSync(servedPath(c)) : null);
const nowSeconds = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

/** -pin files for vaultctl: the keys pinned in lib/config.ts (base64 SPKI). */
function pinArgs(c: Ctx): string[] {
  return c.pinned.flatMap((k, i) => {
    const p = join(c.work, `pin-${i}.b64`);
    writeFileSync(p, `${k}\n`);
    return ['-pin', p];
  });
}

/** What the record's steps need (scripts/vault/sign-manifest.ts). */
function signContext(c: Ctx, flags: Record<string, string | true>): SignContext {
  const path = (name: string) => {
    const v = flags[name];
    if (v === true) throw new UsageError(`--${name} needs a file`);
    return v;
  };
  const offline = ['offline', 'served-sig', 'envelope-sig'].some((f) => flags[f] !== undefined);
  const key: SigningKey = offline
    ? { kind: 'offline', servedSig: path('served-sig'), envelopeSig: path('envelope-sig') }
    : { kind: 'kms', keyArg: c.keyAlias, env: { AWS_PROFILE: c.signerProfile, AWS_REGION: REGION }, spki: c.pinned[0] };
  return {
    root: ROOT, bucket: c.bucket, ...recordConfig(c.channel),
    acknowledged: Acknowledged.read(ROOT, c.channel), work: c.work,
    signer: vaultctl(c.vaultctl, key, c.work),
    log: flags['log-for-real'] === true ? (row) => openLog(c.channel, row) : null,
    backup: path('backup') ?? process.env.VAULT_MANIFEST_BACKUP,
    tools: ['package.json', 'package-lock.json', 'tsconfig.json', 'lib/config.ts', 'lib/vault', 'lambda/shared/manifest.ts', 'scripts/vault', 'scripts/release-log', `vault/releases/${c.channel}.acknowledged.json`],
    now: () => new Date(), say: (l) => console.log(l),
  };
}

const serialFlag = (flags: Record<string, string | true>, name: string): number | undefined => {
  if (flags[name] === undefined) return undefined;
  if (typeof flags[name] !== 'string' || !/^[1-9][0-9]{0,15}$/.test(flags[name])) throw new UsageError(`--${name} must be a number`);
  return Number(flags[name]);
};

async function intent(c: Ctx, flags: Record<string, string | true>): Promise<void> {
  if (typeof flags.patch !== 'string') throw new UsageError('--patch <file with the release_patch object> is required');
  const row = await addIntent(signContext(c, flags), {
    patch: JSON.parse(readFileSync(flags.patch, 'utf8')) as ReleasePatch,
    issuedAt: typeof flags['issued-at'] === 'string' ? flags['issued-at'] : undefined,
    keyId: typeof flags['key-id'] === 'string' ? flags['key-id'] : undefined,
    serial: serialFlag(flags, 'serial'),
  });
  console.log(`next: commit ${relative(ROOT, releaseFilePath(ROOT, c.channel))} alone and open its pull request from the sign step's account; once the owner has merged it, \`sign\` (serial ${row.serial}).`);
}

async function spent(c: Ctx, flags: Record<string, string | true>, run: typeof abandon): Promise<void> {
  const serial = serialFlag(flags, 'serial');
  if (!serial) throw new UsageError('--serial N is required');
  await run(signContext(c, flags), serial, serialFlag(flags, 'failed-release'), {
    submitted: flags.submitted === true, lookupDown: flags['lookup-down'] === true, indexDown: flags['index-down'] === true, spend: flags.spend === true,
  });
  console.log('next: commit the release list in a pull request of its own.');
}

function status(c: Ctx): void {
  const file = readReleaseFile(ROOT, c.channel, c.account);
  const served = currentServed(c);
  const m = served ? servedManifest(served) : null;
  console.log(JSON.stringify({
    channel: c.channel,
    served: m ? { serial: m.serial, issued_at: m.issued_at, releases: m.releases.map((r) => `${r.release} ${r.status}`) } : null,
    signed_serial: file.signed_serial,
    next_serial: Math.max(m?.serial ?? 0, file.signed_serial) + 1,
    unpublished: (file.signed ?? []).filter(isUnpublished).map((r) => `${r.serial} ${r.state}; ${standing(c, r.serial)}`),
    release_file: file.releases.map((r) => `${r.release} ${r.status}`),
    bucket: c.bucket,
    key: c.keyAlias,
  }, null, 2));
}

/** The one-time switch of `notes` to the release log entries (VAULT-RELEASES §7 "Backfill"). */
function notes(c: Ctx): void {
  const file = readReleaseFile(ROOT, c.channel, c.account);
  const todo = notesToSwitch(file);
  if (!todo.length) {
    console.log(`every release's notes in vault/releases/${c.channel}.json is already its release log entry`);
    return;
  }
  const listPath = releaseFilePath(ROOT, c.channel);
  const raw = JSON.parse(readFileSync(listPath, 'utf8')) as { releases: { release: number; notes: string }[] };
  for (const e of raw.releases) if (todo.includes(e.release)) e.notes = releaseLogUrl(c.channel, e.release);
  writeFileSync(listPath, `${JSON.stringify(raw, null, 2)}\n`);
  readReleaseFile(ROOT, c.channel, c.account); // still valid
  console.log(`notes switched to the ${c.channel} release log for release(s) ${todo.join(', ')} in ${relative(ROOT, listPath)}; review the diff, then sign.`);
}

async function sign(c: Ctx, flags: Record<string, string | true>): Promise<void> {
  const file = readReleaseFile(ROOT, c.channel, c.account);
  if (!withoutLog(c, flags)) {
    if (flags['issued-at'] !== undefined) throw new UsageError('issued_at is fixed by the approved row: give it to `intent`');
    const r = await signManifest(signContext(c, flags), { spend: flags.spend === true, indexDown: flags['index-down'] === true });
    console.log({
      checked: 'nothing was signed. The same command with --log-for-real signs and logs.',
      served: `next: a canary: commit ${relative(ROOT, releaseFilePath(ROOT, c.channel))} in its own pull request, and once it is merged \`upload\`; no canary: \`publish\`.`,
      spent: 'next: commit the release list in its own pull request; the next attempt is a new `intent`.',
    }[r.outcome]);
    return;
  }
  const legacy = notesToSwitch(file);
  if (legacy.length) {
    throw new Error(`refusing to sign: the notes of release(s) ${legacy.join(', ')} are not their release log entries; run \`manifest.ts notes --channel ${c.channel}\` first (VAULT-RELEASES §7)`);
  }
  const entries = manifestEntries(file);
  if (!entries.length) throw new Error(`vault/releases/${c.channel}.json lists no release for a manifest (candidates are left out)`);
  const served = currentServed(c);
  const prev = served ? servedManifest(served) : null;
  const serial = Math.max(prev?.serial ?? 0, file.signed_serial) + 1;
  const issuedAt = typeof flags['issued-at'] === 'string' ? flags['issued-at'] : nowSeconds();
  const ours = renderManifest(serial, issuedAt, entries);
  const problems = signProblems(file, serial, issuedAt, prev);
  if (problems.length) throw new Error(`refusing to sign:\n  ${problems.join('\n  ')}`);

  // vaultctl renders and checks too; both renders must agree byte for byte.
  const bytesPath = join(c.work, `manifest-${serial}.bin`);
  run(c.vaultctl, ['manifest', 'render', '-releases', releaseFilePath(ROOT, c.channel), '-serial', String(serial), '-issued-at', issuedAt, '-out', bytesPath]);
  if (!readFileSync(bytesPath).equals(ours)) throw new Error('vaultctl and lib/vault/release-list.ts render different manifest bytes; stop and investigate');
  const prevPath = join(c.work, 'previous.json');
  if (served) writeFileSync(prevPath, served);
  run(c.vaultctl, ['manifest', 'check', '-in', bytesPath, ...(served ? ['-previous', prevPath] : [])]);

  // Raise signed_serial before signing (§7: a serial is never reused).
  const listPath = releaseFilePath(ROOT, c.channel);
  const text = readFileSync(listPath, 'utf8');
  const raised = text.replace(/"signed_serial":\s*\d+/, `"signed_serial": ${serial}`);
  if (raised === text && file.signed_serial !== serial) throw new Error('could not raise signed_serial');
  writeFileSync(listPath, raised);

  const out = join(c.work, `served-${serial}.json`);
  run(c.vaultctl, ['manifest', 'sign', '-in', bytesPath, '-kms-key', c.keyAlias, ...pinArgs(c), '-out', out], { AWS_PROFILE: c.signerProfile });
  const m = verifyServed(readFileSync(out), c.pinned);
  if (m.serial !== serial || !Buffer.from(JSON.parse(readFileSync(out, 'utf8')).manifest, 'base64').equals(ours)) throw new Error('the signed document is not the rendered manifest');
  console.log(`signed ${c.channel} manifest serial ${serial} (manifest_sha256 ${m.sha256}): ${relative(ROOT, out)}`);
  console.log(`raised signed_serial to ${serial} in ${relative(ROOT, listPath)}: commit it even if this manifest is never published.`);
  console.log('next: upload (canary) or publish (release), with --unlogged.');
}

function readSigned(c: Ctx, flags: Record<string, string | true>) {
  if (typeof flags.in !== 'string') throw new UsageError('--in <served document> is required');
  const bytes = readFileSync(flags.in);
  let m;
  try {
    m = verifyServed(bytes, c.pinned);
  } catch (e) {
    if (e instanceof ManifestError) throw new Error(`${flags.in} does not verify under the pinned ${c.channel} keys: ${e.message}`);
    throw e;
  }
  return { path: flags.in, bytes, m };
}

/** True for staging's flow without the log: only with --unlogged, and only before its first intent row. */
function withoutLog(c: Ctx, flags: Record<string, string | true>): boolean {
  return unlogged(c.channel, flags, readReleaseFile(ROOT, c.channel, c.account), () => {
    const commit = fetchMaster({ root: ROOT, say: (l) => console.log(l) });
    return JSON.parse(git(ROOT, ['show', `${commit}:vault/releases/${c.channel}.json`]).toString('utf8')) as ReleaseFile;
  });
}

function upload(c: Ctx, doc: { path: string; m: { sha256: string } }): void {
  const key = `manifests/${doc.m.sha256}.json`;
  try {
    // stderr captured (not inherited, as `run` does) so a 412 can be told apart.
    execFileSync('aws', ['s3api', 'put-object', '--bucket', c.bucket, '--key', key, '--body', doc.path, '--content-type', 'application/json',
      '--if-none-match', '*', '--profile', c.signerProfile], { cwd: ROOT, env: { ...process.env, AWS_REGION: REGION }, stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`uploaded s3://${c.bucket}/${key}`);
  } catch (e) {
    // 412: the object exists. Objects are named by the manifest bytes' hash,
    // so any copy carries this manifest (a signature by a pinned key).
    const stderr = String((e as { stderr?: Buffer }).stderr ?? '');
    if (!/PreconditionFailed|412/.test(stderr + (e as Error).message)) {
      process.stderr.write(stderr);
      throw e;
    }
    console.log(`s3://${c.bucket}/${key} already exists`);
  }
  run('aws', ['s3api', 'head-object', '--bucket', c.bucket, '--key', key, '--profile', c.adminProfile]);
}

async function publish(c: Ctx, flags: Record<string, string | true>): Promise<void> {
  const doc = readSigned(c, flags);
  const file = readReleaseFile(ROOT, c.channel, c.account);
  if (!withoutLog(c, flags)) {
    return published(c, flags, doc, await publishManifest(signContext(c, flags), doc.bytes, () => upload(c, doc)));
  }
  const expected = renderManifest(doc.m.serial, doc.m.issued_at, manifestEntries(file));
  if (!expected.equals(Buffer.from(JSON.parse(doc.bytes.toString('utf8')).manifest, 'base64'))) {
    throw new Error(`${doc.path} is not a render of vault/releases/${c.channel}.json as it is now (sign again after editing it)`);
  }
  const served = currentServed(c);
  const problems = [
    ...checkChannel({ channel: c.channel, file, served: doc.bytes, pinnedKeys: c.pinned, history: served ? [{ commit: 'served', served }] : [] }),
  ];
  if (problems.length) throw new Error(`refusing to publish:\n  ${problems.join('\n  ')}`);

  upload(c, doc); // the bucket copy first (M1)
  mkdirSync(dirname(servedPath(c)), { recursive: true }); // the first publication of a channel
  writeFileSync(servedPath(c), doc.bytes);
  published(c, flags, doc, file);
}

/** After the served file is written: the release log's pages, the commit, and what comes next. */
function published(c: Ctx, flags: Record<string, string | true>, doc: { bytes: Buffer; m: { serial: number } }, file: ReleaseFile): void {
  const paths = [SERVED_PATHS[c.channel], relative(ROOT, releaseFilePath(ROOT, c.channel)), RELEASE_LOG_DIRS[c.channel]];
  writeReleaseLog(ROOT, servedManifest(doc.bytes), file);
  console.log(`${c.channel} manifest serial ${doc.m.serial} written to ${SERVED_PATHS[c.channel]}`);
  if (flags['no-commit'] !== true) {
    git(ROOT, ['add', '--', ...paths]);
    git(ROOT, ['commit', '-m', `Vault manifest (${c.channel}): serial ${doc.m.serial}`, '--', ...paths]);
    console.log(`committed ${paths.join(', ')}`);
  }
  console.log([
    'next:',
    '  push and merge the commit (CI runs check:manifest),',
    c.channel === 'prod'
      ? '  npm run deploy:site   (serves https://vettid.org/.well-known/vettid/pcr-manifest.json and the release log),'
      : '  npx cdk deploy VettidOrgStageSiteStack -c stage=staging --profile vault-staging   (serves https://staging.vettid.org/.well-known/vettid/pcr-manifest.json and the release log),',
    `  aws lambda invoke --function-name ${c.syncFunction} --profile ${c.adminProfile} --region ${REGION} /dev/stdout   (routing rows now, not in 5 minutes).`,
  ].join('\n'));
}

async function canary(c: Ctx, flags: Record<string, string | true>): Promise<void> {
  const doc = readSigned(c, flags);
  if (!withoutLog(c, flags)) checkCanary(signContext(c, flags), doc.bytes);
  upload(c, doc);
}

async function main(): Promise<void> {
  const { cmd, flags } = args(process.argv.slice(2));
  const c = context(flags);
  switch (cmd) {
    case 'status':
      return status(c);
    case 'notes':
      return notes(c);
    case 'intent':
      return intent(c, flags);
    case 'unserve':
      return spent(c, flags, unserve);
    case 'abandon':
      return spent(c, flags, abandon);
    case 'sign':
      return sign(c, flags);
    case 'upload':
      return canary(c, flags);
    case 'publish':
      return publish(c, flags);
    default:
      throw new UsageError('usage: manifest.ts status|notes|intent|sign|upload|publish|unserve|abandon --channel prod|staging [...] (the options are at the top of scripts/vault/manifest.ts)');
  }
}

main().catch((e) => {
  console.error(e instanceof UsageError ? e.message : `error: ${(e as Error).message}`);
  process.exitCode = e instanceof UsageError ? 2 : 1;
});
