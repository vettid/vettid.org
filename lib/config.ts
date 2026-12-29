import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Node } from 'constructs';

/**
 * Deployment-wide configuration for the vettid.org app.
 *
 * Two stages: `prod` (default) and `staging`, a copy in its own AWS account
 * under staging.vettid.org (VAULT-RELEASES §11.1, W9). Physical names only
 * gain a stage suffix when stage !== 'prod', so prod never renames anything.
 *
 *   npx cdk deploy -c stage=prod                               (default)
 *   npx cdk deploy -c stage=staging --profile vault-staging    (RUNBOOK "Staging")
 */
export interface AppConfig {
  readonly stage: string;
  /** Apex domain; site hosts are subdomains of it (account., admin., ...). */
  readonly domainName: string;
  readonly region: string;
  /** Where operational notifications go (new membership requests, etc.). */
  readonly adminEmail: string;
  /**
   * The stage's own DNS zone and SES sending domain: vettid.org in prod,
   * `<stage>.vettid.org` elsewhere (a zone in the stage's account, delegated
   * from vettid.org). Site hosts are hostName() names inside it.
   */
  readonly zoneName: string;
  /**
   * Sender for all system email: no-reply@<zoneName>. Each account has a
   * verified SES *domain* identity for its zoneName; ses:SendEmail grants
   * must stay resources:['*'] (see signup-stack.ts — scoping them silently
   * breaks every send).
   */
  readonly senderEmail: string;
  /**
   * Relay container image, pinned by digest. Unset → the relay service stack
   * is skipped (its data stack is not). Context: relayImage.
   */
  readonly relay: {
    readonly image: string;
    /**
     * The complete ARN of the Secrets Manager secret holding the relay's
     * pair-code key k_pc (RELAY-PROTOCOL §6.9.1): base64 of 32 random
     * bytes, created by the owner and never in the repo or on the bus.
     * Given to the container as RELAY_PAIR_CODE_KEY_SECRET_ARN: the relay
     * reads the secret itself, with its task role. Unset: no secret, and
     * the relay offers no code claims. Context: relayPairCodeKeyArn.
     */
    readonly pairCodeKeyArn?: string;
  };
  /**
   * The push gateways of the main account (PUSH-GATEWAY §10): one per
   * channel listed in context `pushStages`, in the prod app only (the
   * staging gateway is a second service next to production's, §10.4).
   * Empty: no push stack exists and the relay stack publishes nothing for
   * one.
   */
  readonly push: { readonly gateways: readonly PushGatewayConfig[] };
  /** The release log monitor's task, in the prod app only. Undefined: no image, no stack. */
  readonly releaseMonitor?: ReleaseMonitorConfig;
  /**
   * The calling service (CALLING-SERVICE §8; CALLS-PLAN §13), staging app
   * only: set when context `callsStages` names the stage. Undefined: no
   * calling-service stack exists.
   */
  readonly calls: CallsConfig | undefined;
  readonly adminAccess: {
    /**
     * Headscale control server the AWS exit node joins (tailscale
     * --login-server). Not secret; the pre-auth key is, and lives only in
     * Secrets Manager (see VettidOrgAdminAccessStack).
     */
    readonly headscaleLoginServer: string;
  };
  /**
   * Where the stack set for this stage is deployed (docs/AWS-ACCOUNTS.md).
   * `main` runs everything except the vault (for prod: the management
   * account); pinned so a deploy with another account's profile still
   * synthesizes the main stacks against their own cached lookups. A stage
   * with a vault but no main account builds only the vault stack.
   */
  readonly accounts: { readonly main: string | undefined };
  /**
   * The vault's channel and account for this stage (docs/VAULT-RELEASES.md
   * §3.1, §8.1). Undefined for stages without a vault account: the vault
   * stacks are then not part of the app.
   */
  readonly vault: VaultConfig | undefined;
  /**
   * Where members get the Android app (the account site's Vault tab links
   * to it): https://vettid.org/download/ in production, the staging
   * download page in staging (no Google Play listing). Set only once the
   * page serves a build. Context `androidAppUrl` in prod, `<stage>AndroidAppUrl`
   * elsewhere; an https URL. Unset until one exists: the site then says the
   * app is not available yet (never a placeholder link).
   */
  readonly androidAppUrl?: string;
  /**
   * The staging time scale (MEMBER-API 2.8.0 "Staging time scale";
   * STAGING-TIME-SCALE §4 item 5, §5.3): the member API divides the
   * start-over deletion's 24 h, the account site PIN's 24 h lock and the
   * recovery estimates by it. **Always 1 in production**, in code:
   * loadConfig never reads it for prod and refuses any context that tries
   * to set another value, and {@link timeScaleEnv} refuses a prod config
   * with another value. Only the `staging` stage may have 24 (context
   * `stagingTimeScale`, 1 or 24, default 1); every other stage is 1.
   *
   * Rollout: cdk.json ships `stagingTimeScale` 1, so merging and any
   * staging deploy change nothing. The switch to 24 goes with publishing the
   * vault release that carries `time_scale`, together with
   * {@link timeScaleFromRelease}.
   */
  readonly timeScale: 1 | 24;
  /**
   * The first staging vault release number that ships `time_scale`
   * (context `stagingTimeScaleFromRelease`; required with scale 24). The
   * recovery estimates are scaled only for a vault sealed to that release
   * or a later one, whose enclave scales its own recovery times.
   */
  readonly timeScaleFromRelease?: number;
  /**
   * The first vault release number whose enclave verifies a named
   * `recovery_cancel` (MEMBER-API 2.9.0 "A cancel names its recovery",
   * VAULT-MESSAGING 0.49.0 §11.14.8): a cancel to an instance of that
   * release or a later one carries `recovery_id` and the eight-line
   * signature; to any other, the seven-line form. Context
   * `recoveryCancelIdFromRelease` in prod, `<stage>RecoveryCancelIdFromRelease`
   * elsewhere. Unset (the default): never named. A named cancel sent to a
   * release that is too old fails its signature and is ignored silently,
   * so it is set only after a staging test of both forms at the boundary
   * release.
   */
  readonly recoveryCancelIdFromRelease?: number;
}

export interface VaultConfig {
  /** Release channel (VAULT-MESSAGING §11.10.8): `prod` or `staging`. */
  readonly channel: 'prod' | 'staging';
  /** The vault account: release keys, roles, data, tables, hosts. Pinned in every image of the channel. */
  readonly account: string;
  /** The account whose member API reaches into the vault account (tables, control queues). */
  readonly apiAccount: string;
  // TODO(egress-proxy, VAULT-HOST-EGRESS-PROXY §10 step 1): after the first
  // deploy of the host stack's retained Elastic IPs, commit their addresses
  // here (two per channel: SSM `vault/proxy-eip-a-address` and `-b-address`).
  // None are known yet; none are invented. The relay change (§5.4) reads them.
  /** Pinned `retirement_window_days`: 30 in production, 7 in staging (§11.10.7). */
  readonly retirementWindowDays: 30 | 7;
  /**
   * The vault table's stream ARN, from VettidOrgVaultStack's output
   * `VaultsStreamArn` (a stream ARN carries a creation label, so it cannot
   * be derived; and SSM refs do not cross accounts). Context
   * `vaultsStreamArn` in prod, `<stage>VaultsStreamArn` elsewhere (so a
   * staging synth never picks up prod's value from cdk.json). Empty: the
   * alarm mailer has no event source yet.
   */
  readonly vaultsStreamArn: string;
  /**
   * The served release manifest (VAULT-RELEASES §3.1, §7), which the
   * manifest sync turns into routing rows.
   */
  readonly manifestUrl: string;
  /**
   * Pinned manifest public keys (SubjectPublicKeyInfo, base64 DER; key A and
   * key B in production, the staging key in staging), the same as in the
   * channel's `enclave/releasecfg/<channel>.json` (VAULT-RELEASES §6.1).
   * Public data, from `aws kms get-public-key` on the channel's
   * `alias/<resourceName(vault-manifest)>`. A served document carries one
   * signature, by the key its `key_id` names (§11.10.1): any pinned key
   * verifies it. Empty: the manifest sync does nothing.
   */
  readonly manifestKeys: readonly string[];
  /** The relay host on the enclave host's egress allowlist (pinned in the release as relay_url). */
  readonly relayHost: string;
  /**
   * The push gateway host on the enclave host's egress allowlist
   * (PUSH-GATEWAY §10.1, §10.4; VAULT-MESSAGING §11.10.8, §14.3). The
   * channel's release constants pin the gateway URL `https://<pushHost>`
   * (vettid-vault `enclave/releasecfg/<channel>.json`): production
   * `push.vettid.org`, staging `push.staging.vettid.org`. Channels never
   * cross: each host allows only its own channel's gateway.
   */
  readonly pushHost: string;
  /**
   * The calling service's issuer host on the enclave host's egress allowlist
   * (CALLING-SERVICE §5.5, §8.1; VAULT-MESSAGING §10.10 "Servers and
   * credentials", §11.10.8 `calls_url`). The channel's release constant
   * `calls_url` pins `https://<callsHost>` (a host name alone; the client
   * adds `/v1/credentials`). It must equal the issuer front's name
   * (`CallsConfig.host`, test/calls-stack.test.ts). Staging only:
   * production has no calling service yet (CALLS-PLAN D25), so its hosts
   * allow no calls name.
   */
  readonly callsHost?: string;
}

/**
 * Accounts per stage (organization o-kualrldevn, all us-east-1). Staging is
 * a full copy in its own account (VAULT-RELEASES §11.1), so its member API
 * and its vault share one account.
 */
const STAGE_ACCOUNTS: Record<string, { main?: string; vault?: Omit<VaultConfig, 'vaultsStreamArn'> }> = {
  prod: {
    main: '449757308783', // VettID (management)
    vault: {
      channel: 'prod', account: '369484479783', apiAccount: '449757308783', retirementWindowDays: 30, // vettid-vault-prod
      manifestUrl: 'https://vettid.org/.well-known/vettid/pcr-manifest.json',
      manifestKeys: [
        // Key A: KMS ECC_NIST_P256 in vettid-vault-prod, alias/vettid-org-vault-manifest
        // (key 5197fbf9-0863-4e79-986e-2dcd9cb90e7d); key_id 4353463f85c4012f.
        'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7xDU6CSVsFDJvP7UXigsN9SDB+KIppU85Y3DRvo0oMQZYKHZ1S/3OaNdFk2/HJX+hohYdyU6QIFPXiDBirflCQ==',
        // Key B: the offline standby (YubiKey PIV slot 9c, P-256, PIN and
        // touch on every use; generated on the token 2026-10-04);
        // key_id 1abd49da96970b6e. Used only if key A is lost (O3).
        'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEIcIodW3liYaxACuOdB0If8igq/oWfVOcLGbWTy1vUNzTlvsVNe3ljfqpqfTCZwtR611EYk7UPTCfjaEEMPLxfQ==',
      ],
      relayHost: 'relay.vettid.org',
      pushHost: 'push.vettid.org',
    },
  },
  staging: {
    // The staging copy (W9): its zone staging.vettid.org, member pool,
    // tables, member API, account site and the staging.vettid.org site, all
    // in the vault staging account (lib/app.ts, stageStacks).
    main: '347272280361', // vettid-vault-staging
    vault: {
      channel: 'staging', account: '347272280361', apiAccount: '347272280361', retirementWindowDays: 7, // vettid-vault-staging
      manifestUrl: 'https://staging.vettid.org/.well-known/vettid/pcr-manifest.json',
      manifestKeys: [
        // The staging key: KMS ECC_NIST_P256 in vettid-vault-staging,
        // alias/vettid-org-staging-vault-manifest (key a9d50ed4-b390-456e-9803-bbbf4371e208); key_id e9b3a403423120ac.
        'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEok8gqeC5VcGx4KL+B5fL7UgENBXf+59RigkR0TZ0NqjiWM2VK6V1+paNoqRTBx7nXXN3L/2ehjsTb31GGVkEAw==',
      ],
      // Staging images pin the production relay at first (VAULT-RELEASES §11.1).
      relayHost: 'relay.vettid.org',
      // The staging gateway (PUSH-GATEWAY §10.4), unlike the relay.
      pushHost: 'push.staging.vettid.org',
      // The staging calling service's issuer (C2; VettidOrgCallsStack).
      callsHost: 'calls.staging.vettid.org',
    },
  },
};

/**
 * Manifest keys that left `manifestKeys` (SubjectPublicKeyInfo, base64 DER;
 * public values): the ones that signed committed served documents, so that
 * `check:manifest` can still verify those (VAULT-RELEASES §7.1, erratum
 * 0.1.44). Append only: a key moves here from `manifestKeys` and stays. It
 * is trusted for nothing else, and no stack, Lambda or app reads it (a
 * test checks that), which is why it is not a member of VaultConfig.
 */
export const RETIRED_MANIFEST_KEYS: Readonly<Record<'prod' | 'staging', readonly string[]>> = { prod: [], staging: [] };

export type PushChannel = 'prod' | 'staging';
export type PushPlatform = 'fcm' | 'apns';

/** One push gateway (github.com/vettid/vettid-push; PUSH-GATEWAY §10.1, §10.4). */
export interface PushGatewayConfig {
  /** `PUSH_CHANNEL`: selects the pinned manifest, the APNs environments and the secret names. */
  readonly channel: PushChannel;
  /** The channel's `pushHost`, the same name its vault hosts may reach (lib/vault/egress.ts). */
  readonly host: string;
  /**
   * Gateway image, pinned by digest. Context `pushImage` (prod),
   * `stagingPushImage` (staging). Empty: the channel has its secrets, log
   * group and (staging) zone, but no service yet.
   */
  readonly image: string;
  /**
   * `PUSH_PLATFORMS`: the platforms with credentials. Context
   * `pushPlatforms` / `stagingPushPlatforms`, a comma-separated list of
   * `fcm` and `apns`. Default **none**: a gateway starts before any
   * credential exists and answers `platform_invalid` (§5.1 step 3). A
   * listed platform must have its secret filled, or the tasks do not start.
   */
  readonly platforms: readonly PushPlatform[];
  /** `PUSH_FCM_APP_IDS`: Android application ids accepted for `fcm` (§10.4). */
  readonly fcmAppIds: readonly string[];
  /** `PUSH_APNS_APP_IDS`: iOS bundle ids (the `apns-topic`) accepted for `apns` (§10.4). */
  readonly apnsAppIds: readonly string[];
  /**
   * `PUSH_FCM_PROJECT` (§10.2): context `pushFcmProject` /
   * `stagingPushFcmProject`. Empty: the gateway takes `project_id` from
   * the `fcm` secret (a service-account key has it; a federation
   * configuration needs it added, or this set).
   */
  readonly fcmProject: string;
}

/**
 * What each channel's gateway accepts (PUSH-GATEWAY §10.4). An Android
 * registration's `app_id` is the app's application id, which is the
 * channel's `android_package` (VAULT-MESSAGING 0.26.0 §11.10.8, "Android
 * package"; ANDROID-PLAN 0.1.35 §5): `com.vettid.app` in production,
 * `com.vettid.app.staging` in staging from staging release S10 on (until
 * then the staging build had production's id). The staging iOS app has its
 * own bundle id too. An iOS registration's `app_id` is the app's bundle id
 * (the `apns-topic`), never the notification service extension's.
 */
const PUSH_APP_IDS: Record<PushChannel, { fcm: string[]; apns: string[] }> = {
  prod: { fcm: ['com.vettid.app'], apns: ['com.vettid.app'] },
  staging: { fcm: ['com.vettid.app.staging'], apns: ['com.vettid.app.staging'] },
};

const PUSH_CHANNELS: readonly PushChannel[] = ['prod', 'staging'];

/** Context key of a channel's gateway setting: `pushImage` (prod), `stagingPushImage` (staging). */
export function pushContextKey(channel: PushChannel, setting: 'Image' | 'Platforms' | 'FcmProject'): string {
  return channel === 'prod' ? `push${setting}` : `${channel}Push${setting}`;
}

const csv = (raw: unknown): string[] =>
  (Array.isArray(raw) ? raw : String(raw ?? '').split(',')).map((v) => String(v).trim()).filter(Boolean);

/**
 * The push gateways from context (prod app only; see {@link AppConfig.push}):
 *
 *   -c pushStages=staging -c stagingPushImage=ghcr.io/vettid/vettid-push@sha256:…
 *
 * `pushStages` lists the channels whose gateway exists (`staging`, `prod`);
 * a channel's image, platforms and Firebase project are refused unless the
 * channel is listed, so a typo never silently deploys nothing.
 */
function loadPush(node: Node, stage: string): PushGatewayConfig[] {
  if (stage !== PROD_STAGE) return [];
  const listed = csv(node.tryGetContext('pushStages'));
  for (const c of listed) {
    if (!PUSH_CHANNELS.includes(c as PushChannel)) throw new Error(`context pushStages: expected "staging", "prod" or both, got ${JSON.stringify(c)}`);
  }
  const gateways: PushGatewayConfig[] = [];
  for (const channel of PUSH_CHANNELS) {
    const key = (s: 'Image' | 'Platforms' | 'FcmProject') => pushContextKey(channel, s);
    const image = String(node.tryGetContext(key('Image')) ?? '');
    const platforms = [...new Set(csv(node.tryGetContext(key('Platforms'))))];
    const fcmProject = String(node.tryGetContext(key('FcmProject')) ?? '');
    if (!listed.includes(channel)) {
      for (const [k, v] of [[key('Image'), image], [key('Platforms'), platforms.join(',')], [key('FcmProject'), fcmProject]]) {
        if (v) throw new Error(`context ${k} is set but pushStages does not list "${channel}"`);
      }
      continue;
    }
    // A tag can be moved; only a digest names one image (as relayImage).
    if (image && !/^[a-z0-9][a-z0-9._\/-]*@sha256:[0-9a-f]{64}$/.test(image)) {
      throw new Error(`context ${key('Image')}: expected an image pinned by digest (…@sha256:<64 hex>), got ${JSON.stringify(image)}`);
    }
    for (const p of platforms) {
      if (p !== 'fcm' && p !== 'apns') throw new Error(`context ${key('Platforms')}: expected a list of "fcm" and "apns", got ${JSON.stringify(p)}`);
    }
    // Firebase project ids: 6–30 lowercase letters, digits and hyphens.
    if (fcmProject && !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(fcmProject)) {
      throw new Error(`context ${key('FcmProject')}: expected a Firebase project id, got ${JSON.stringify(fcmProject)}`);
    }
    const host = STAGE_ACCOUNTS[channel]?.vault?.pushHost;
    if (!host) throw new Error(`no push host for channel ${channel}`);
    gateways.push({
      channel,
      host,
      image,
      platforms: platforms as PushPlatform[],
      fcmAppIds: PUSH_APP_IDS[channel].fcm,
      apnsAppIds: PUSH_APP_IDS[channel].apns,
      fcmProject,
    });
  }
  return gateways;
}

/**
 * What stands behind the issuer's front (`calls.<stage>.vettid.org`):
 *  - `stub`: a fixed-answer function for the handshake test (CALLS-PLAN
 *    §13.3 step 2). Context `callsIssuerStub=true`. It holds no secret, no
 *    key and no attestation code, and refuses to coexist with the real one.
 *  - `archive`: the issuer's function archive from vettid-calls, pinned by
 *    SHA-256 (CALLING-SERVICE §8.2). Context `stagingCallsIssuer`
 *    (`<release URL>@sha256:<64 hex>`) and `stagingCallsIssuerFile` (the
 *    downloaded archive's local path; the synth fails unless its SHA-256
 *    is the pinned one).
 *  - `none`: the front is not built (nothing to put behind it).
 */
export type CallsIssuer =
  | { readonly kind: 'none' }
  | { readonly kind: 'stub' }
  | { readonly kind: 'archive'; readonly url: string; readonly sha256: string; readonly file: string };

/** The calling service of a non-prod stage (CALLING-SERVICE §8). */
export interface CallsConfig {
  /** The issuer's name (`calls.<stage>.vettid.org`); the vault's `calls_url` host (steps 5 and 6). */
  readonly host: string;
  /** The TURN server's name (`turn.<stage>.vettid.org`), put into the credentials' URLs. */
  readonly turnHost: string;
  readonly issuer: CallsIssuer;
  /**
   * The TURN server's container image, pinned by digest (context
   * `stagingCallsTurnImage`; the vettid-calls CI publishes it). Unset: the
   * server (VPC, instance, addresses, its alarms) is not built.
   */
  readonly turnImage: string | undefined;
  /**
   * (CALLING-SERVICE 0.3.0 §8.5) The certificate renewer's function
   * archive, pinned by SHA-256 as the issuer's (context
   * `stagingCallsRenewer`, `<release URL>@sha256:<64 hex>`, and
   * `stagingCallsRenewerFile`). Unset: no renewer.
   */
  readonly renewer: { readonly url: string; readonly sha256: string; readonly file: string } | undefined;
  /**
   * (§8.5) The ACME account's URL, which `register` logs (context
   * `stagingCallsAcmeAccount`). Set: the renewer's schedule, the CAA
   * record naming the account, and the renewer's alarms; every action
   * but `register` checks the stored account is this one. Unset until
   * runbook 10 step 4.
   */
  readonly acmeAccount: string | undefined;
  /**
   * (§8.5) The switch, context `stagingCallsTurnTls` (runbook 10 step 7).
   * On: TCP 443 inbound, the server's TLS settings and status parameter,
   * the issuer's `turns:` entry, and the TLS alarms. Off (the default):
   * none of them, and the templates are as before the switch existed.
   */
  readonly turnTls: boolean;
}

/**
 * (§8.5) vettid-calls releases whose issuer predates `turns:` (vettid-calls
 * fe166f3, CALLS_TURNS_STATUS): with one of these pinned, switching TLS on
 * would serve 443 while the issuer never lists it, and no alarm would say
 * so (`turns_listed` would not exist). The synth refuses that.
 */
export const CALLS_ISSUER_RELEASES_WITHOUT_TURNS: readonly string[] = [
  'issuer-870bd3871d3c', 'issuer-ce2aa5287cbb', 'issuer-d9a17c43adf9',
  'issuer-2693249221b8', 'issuer-7d3df8ced815', 'issuer-b73678b3e0bf',
];

/**
 * A function archive's pin: `<https URL>@sha256:<64 hex>` (the issuer's and
 * the renewer's, from vettid-calls' releases), the URL on github.com.
 */
export const CALLS_ARCHIVE_PIN = /^(https:\/\/github\.com\/[^\s@#]+)@sha256:([0-9a-f]{64})$/;

/**
 * Where `npm run calls:fetch` (scripts/calls/fetch-archives.ts) keeps the
 * archives it downloaded and checked: `.calls-archives/` at the repository's
 * root (not committed), or VETTID_CALLS_ARCHIVES. Each is named by its
 * SHA-256, so a pin finds its own file and no other.
 */
export function callsArchiveDir(): string {
  return process.env.VETTID_CALLS_ARCHIVES || resolve(__dirname, '..', '.calls-archives');
}

export function callsArchivePath(sha256: string): string {
  return join(callsArchiveDir(), `${sha256}.zip`);
}

/**
 * The archive file for a pin: the one given (`…File`), or the fetched one
 * under its SHA-256. The file's SHA-256 is checked against the pin where the
 * stack reads it (calls-stack.ts, calls-renewer.ts); this only says plainly
 * when nothing was fetched.
 */
function archiveFile(key: string, sha256: string, given: string): string {
  if (given) return given;
  const p = callsArchivePath(sha256);
  if (!existsSync(p)) {
    throw new Error(`context ${key}: its archive is not downloaded (${p}); run \`npm run calls:fetch\`, or pass ${key}File`);
  }
  return p;
}

/**
 * (§8.5) A Let's Encrypt production account's URL, the only CA the
 * renewer is for and the value the CAA record's `accounturi` names.
 */
export const LETS_ENCRYPT_ACCOUNT_URL = /^https:\/\/acme-v02\.api\.letsencrypt\.org\/acme\/acct\/[0-9]{1,20}$/;

/**
 * The calling service from context (the staging app only; the prod app
 * ignores these keys, which cdk.json will carry for both):
 *
 *   -c callsStages=staging -c callsIssuerStub=true          (the handshake test)
 *   -c callsStages=staging -c stagingCallsIssuer=<url>@sha256:<hex> [-c stagingCallsIssuerFile=<path>]
 *   -c stagingCallsTurnImage=ghcr.io/vettid/vettid-calls/turn@sha256:<hex>   (builds the TURN server)
 *   -c stagingCallsRenewer=<url>@sha256:<hex> [-c stagingCallsRenewerFile=<path>]   (the certificate renewer, §8.5)

 *   -c stagingCallsAcmeAccount=https://acme-v02.api.letsencrypt.org/acme/acct/<n>   (its schedule, CAA, alarms)
 *   -c stagingCallsTurnTls=true   (TURN over TLS on 443, runbook 10 step 7; needs all of the above but the stub)
 *
 * cdk.json carries staging's pins (the issuer, the renewer, the TURN image,
 * the ACME account), so a staging command needs no -c of its own. Without a
 * `…File`, an archive is read from callsArchiveDir(), where
 * `npm run calls:fetch` puts it after checking its SHA-256.
 *
 * There is no production calling service (CALLS-PLAN D25: production's DNS
 * Firewall does not admit its name, and production has no `calls_url`), so
 * `callsStages` naming `prod` fails the synth; so does a calls setting
 * without `callsStages` naming the stage, so a typo never silently builds
 * nothing.
 */
function loadCalls(node: Node, stage: string, zoneName: string): CallsConfig | undefined {
  const listed = csv(node.tryGetContext('callsStages'));
  for (const c of listed) {
    if (c === PROD_STAGE) throw new Error('context callsStages: there is no production calling service (CALLS-PLAN D25)');
    if (c !== 'staging') throw new Error(`context callsStages: expected "staging", got ${JSON.stringify(c)}`);
  }
  if (stage !== 'staging') return undefined;
  const stub = node.tryGetContext('callsIssuerStub');
  const stubOn = stub === true || stub === 'true';
  if (stub !== undefined && !stubOn && stub !== false && stub !== 'false') {
    throw new Error(`context callsIssuerStub: expected true or false, got ${JSON.stringify(stub)}`);
  }
  const archive = String(node.tryGetContext('stagingCallsIssuer') ?? '');
  const file = String(node.tryGetContext('stagingCallsIssuerFile') ?? '');
  const turnImage = String(node.tryGetContext('stagingCallsTurnImage') ?? '');
  const renewerArchive = String(node.tryGetContext('stagingCallsRenewer') ?? '');
  const renewerFile = String(node.tryGetContext('stagingCallsRenewerFile') ?? '');
  const acmeAccount = String(node.tryGetContext('stagingCallsAcmeAccount') ?? '');
  const tls = node.tryGetContext('stagingCallsTurnTls');
  const turnTls = tls === true || tls === 'true';
  if (tls !== undefined && !turnTls && tls !== false && tls !== 'false') {
    throw new Error(`context stagingCallsTurnTls: expected true or false, got ${JSON.stringify(tls)}`);
  }
  if (!listed.includes(stage)) {
    for (const [k, v] of [['callsIssuerStub', stubOn ? 'true' : ''], ['stagingCallsIssuer', archive], ['stagingCallsIssuerFile', file], ['stagingCallsTurnImage', turnImage],
      ['stagingCallsRenewer', renewerArchive], ['stagingCallsRenewerFile', renewerFile], ['stagingCallsAcmeAccount', acmeAccount],
      ['stagingCallsTurnTls', turnTls ? 'true' : '']]) {
      if (v) throw new Error(`context ${k} is set but callsStages does not name "${stage}"`);
    }
    return undefined;
  }
  let issuer: CallsIssuer = { kind: 'none' };
  if (stubOn) {
    if (archive || file) throw new Error('context callsIssuerStub with stagingCallsIssuer: the stub never runs beside the real issuer (CALLS-PLAN §13.3)');
    issuer = { kind: 'stub' };
  } else if (archive || file) {
    const m = CALLS_ARCHIVE_PIN.exec(archive);
    if (!m) throw new Error(`context stagingCallsIssuer: expected <https://github.com/… URL>@sha256:<64 hex>, got ${JSON.stringify(archive)}`);
    issuer = { kind: 'archive', url: m[1], sha256: m[2], file: archiveFile('stagingCallsIssuer', m[2], file) };
  }
  // A tag can be moved; only a digest names one image (as relayImage).
  if (turnImage && !/^[a-z0-9][a-z0-9._\/-]*@sha256:[0-9a-f]{64}$/.test(turnImage)) {
    throw new Error(`context stagingCallsTurnImage: expected an image pinned by digest (…@sha256:<64 hex>), got ${JSON.stringify(turnImage)}`);
  }
  let renewer: CallsConfig['renewer'];
  if (renewerArchive || renewerFile) {
    const m = CALLS_ARCHIVE_PIN.exec(renewerArchive);
    if (!m) throw new Error(`context stagingCallsRenewer: expected <https://github.com/… URL>@sha256:<64 hex>, got ${JSON.stringify(renewerArchive)}`);
    renewer = { url: m[1], sha256: m[2], file: archiveFile('stagingCallsRenewer', m[2], renewerFile) };
    // The renewer is built in the service stack, which needs an issuer:
    // without one it would be skipped silently.
    if (issuer.kind === 'none') throw new Error('context stagingCallsRenewer: needs an issuer (callsIssuerStub or stagingCallsIssuer); the service stack is not built without one');
  }
  if (acmeAccount) {
    if (!LETS_ENCRYPT_ACCOUNT_URL.test(acmeAccount)) {
      throw new Error(`context stagingCallsAcmeAccount: expected a Let's Encrypt account URL (https://acme-v02.api.letsencrypt.org/acme/acct/<n>), got ${JSON.stringify(acmeAccount)}`);
    }
    // The account names the renewer's schedule and the CAA record: without
    // the renewer there is nothing to schedule (runbook 10 steps 2 and 4).
    if (!renewer) throw new Error('context stagingCallsAcmeAccount: needs the renewer (stagingCallsRenewer)');
  }
  if (turnTls) {
    // Runbook 10 step 7 comes after steps 1-6: a server to serve 443, the
    // real issuer to list it, and a renewer with its schedule to keep a
    // certificate there.
    if (!turnImage) throw new Error('context stagingCallsTurnTls: needs the TURN server (stagingCallsTurnImage)');
    if (issuer.kind !== 'archive') throw new Error('context stagingCallsTurnTls: needs the real issuer (stagingCallsIssuer), not the stub');
    if (!renewer || !acmeAccount) throw new Error('context stagingCallsTurnTls: needs the renewer and its account (stagingCallsRenewer, stagingCallsAcmeAccount)');
    // Only the issuer's own archive of vettid/vettid-calls, by its release,
    // tells whether it has turns:. Any other URL (latest/download, a raw
    // file, an encoded tag, other capitals, another repository, the
    // renewer's archive of the same release) is refused: fails closed.
    const release = /^https:\/\/github\.com\/vettid\/vettid-calls\/releases\/download\/(issuer-[0-9a-f]{12})\/vettid-calls-issuer-linux-arm64\.zip$/.exec(issuer.url)?.[1];
    if (!release) {
      throw new Error(`context stagingCallsTurnTls: the pinned issuer's URL (${issuer.url}) is not the issuer's archive of exactly one release (https://github.com/vettid/vettid-calls/releases/download/issuer-<12 hex>/vettid-calls-issuer-linux-arm64.zip), so whether it has turns: (vettid-calls fe166f3) can't be told; pin the issuer by its release`);
    }
    if (CALLS_ISSUER_RELEASES_WITHOUT_TURNS.includes(release)) {
      throw new Error(`context stagingCallsTurnTls: the pinned issuer (${release}) predates turns: (vettid-calls fe166f3); pin a later issuer release first`);
    }
  }
  return {
    host: `calls.${zoneName}`, turnHost: `turn.${zoneName}`, issuer, turnImage: turnImage || undefined,
    renewer, acmeAccount: acmeAccount || undefined, turnTls,
  };
}

/**
 * A channel's vault configuration and stage, for tools outside the CDK app
 * (scripts/vault/*): the channel `prod` is stage `prod`, `staging` is stage
 * `staging`.
 */
export function channelVault(channel: 'prod' | 'staging'): { stage: string; vault: VaultConfig } {
  const v = STAGE_ACCOUNTS[channel]?.vault;
  if (!v || v.channel !== channel) throw new Error(`no vault configuration for channel ${channel}`);
  return { stage: channel, vault: { ...v, vaultsStreamArn: '' } };
}

/** One stage's Android app, as its account site's Digital Asset Links statement names it. */
export interface AndroidAppLinks {
  /** The app's application id: the channel's `android_package` (VAULT-MESSAGING §11.10.8). */
  readonly packageName: string;
  /** SHA-256 of each certificate the app may be signed with: uppercase hex, colon-separated. */
  readonly sha256CertFingerprints: readonly string[];
}

/**
 * The Android app's same-device setup link (VAULT-MESSAGING §11.12.1): each
 * stage's account site publishes /.well-known/assetlinks.json so that
 * https://account.<zone>/vault/enroll/... opens in that stage's app as a
 * verified App Link. One statement per stage, never both: the app of one
 * channel is not named on the other's site (VAULT-MESSAGING 0.26.0
 * §11.10.8, "Android package"; STAGING-DEVELOPMENT-PLAN D5).
 *
 * - `prod` (account.vettid.org): `com.vettid.app`, signed with the upload
 *   key (builds signed by the owner) now; the Play app-signing key is added
 *   once the Play Console shows it (VAULT-RELEASES O8).
 * - `staging` (account.staging.vettid.org, the only host the staging
 *   build's manifest adds, vettid-android app/src/staging/AndroidManifest.xml):
 *   `com.vettid.app.staging`, the staging build's id from the build that
 *   goes with staging release S10 (ANDROID-PLAN 0.1.35 §5), signed with the
 *   owner's staging signing key or the automation key.
 *
 * The package and the digests are the channel's `android_package` and
 * `android_signers` in vettid-vault enclave/releasecfg/<channel>.json (there
 * in lowercase hex without colons); a change there is a change here. A
 * stage with no entry publishes no statement.
 */
export const ANDROID_APP_LINKS: Readonly<Record<string, AndroidAppLinks>> = {
  prod: {
    packageName: 'com.vettid.app',
    sha256CertFingerprints: [
      '31:A1:96:13:AA:10:F2:09:E0:89:45:F9:47:F9:4F:7C:E3:E6:E5:AC:34:24:57:FF:99:69:A6:79:86:92:8E:65', // upload key (2026-10-04)
    ],
  },
  staging: {
    packageName: 'com.vettid.app.staging',
    // The two staging `android_signers`, in the vault's order.
    sha256CertFingerprints: [
      'BD:83:A0:75:3F:AA:6A:F6:F8:D8:1B:9F:76:A0:4A:C1:A4:99:EA:6C:7F:46:C6:F1:11:3D:4B:57:87:EC:B2:C4',
      '2F:ED:27:B7:27:46:79:7A:93:1F:D4:14:FF:3D:AC:4C:D9:69:FA:0C:2F:F3:62:09:AE:05:36:5F:58:00:14:F2',
    ],
  },
};

/**
 * The Digital Asset Links statement list of a stage's account site
 * ({@link ANDROID_APP_LINKS}); null for a stage that has no app.
 */
export function androidAssetLinks(stage: string): unknown[] | null {
  const links = Object.prototype.hasOwnProperty.call(ANDROID_APP_LINKS, stage) ? ANDROID_APP_LINKS[stage] : undefined;
  if (!links) return null;
  return [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: links.packageName,
      sha256_cert_fingerprints: [...links.sha256CertFingerprints],
    },
  }];
}

/**
 * The iPhone app's same-device setup link: each stage's account site publishes
 * /.well-known/apple-app-site-association so that
 * https://account.<zone>/vault/enroll/... opens in that stage's app as a
 * Universal Link. One app id per stage, never both (as for
 * {@link androidAssetLinks}): `prod` (account.vettid.org) names
 * `3X25CJ86MV.com.vettid.app`, `staging` (account.staging.vettid.org) names
 * `3X25CJ86MV.com.vettid.app.staging` (team id 3X25CJ86MV). Served as
 * application/json, over HTTPS, without a redirect. A stage with no entry
 * publishes no file (null).
 */
export function appleAppSiteAssociation(stage: string): unknown | null {
  const appIds: Record<string, string> = {
    prod: '3X25CJ86MV.com.vettid.app',
    staging: '3X25CJ86MV.com.vettid.app.staging',
  };
  if (!Object.prototype.hasOwnProperty.call(appIds, stage)) return null;
  return { applinks: { details: [{ appIDs: [appIds[stage]], components: [{ '/': '/vault/enroll/*' }] }] } };
}

/**
 * Fixed IAM role names in the vault accounts. The host and retirement roles
 * are named in every release key's policy, which can never change: renaming
 * or deleting either role makes every key fail the enclave's check 8, and
 * deleting the host role makes every vault unopenable (VAULT-RELEASES §6.3).
 * The same names in every vault account (no stage suffix): the staging
 * channel file pins `vettid-org-vault-key-retirement` too. Guarded by
 * test/vault-stack.test.ts and the Vault OU SCP (lib/org/scp-vault.json).
 */
export const VAULT_ROLE_NAMES = {
  host: 'vettid-org-vault-host',
  retirement: 'vettid-org-vault-key-retirement',
  /** The release-key custom resource's role: the only principal allowed BypassPolicyLockoutSafetyCheck (SCP). */
  releaseKeyCreator: 'vettid-org-vault-release-key-creator',
  manifestSigner: 'vettid-org-vault-manifest-signer',
} as const;

/** The release-key custom resource's function (fixed: the SCP names it). */
export const VAULT_RELEASE_KEY_FUNCTION_NAME = 'vettid-org-vault-release-key-creator';

/**
 * The AWS organization (docs/AWS-ACCOUNTS.md). Security alerts are matched
 * and emailed in one place, the management account's VettidOrgAuditStack;
 * every member account forwards its CloudTrail events to the management
 * account's default event bus (VettidOrg*AlertForwardStack; RUNBOOK
 * "Security alerts").
 */
export const ORG = {
  id: 'o-kualrldevn',
  management: '449757308783', // VettID
  members: {
    vaultProd: '369484479783', // vettid-vault-prod
    vaultStaging: '347272280361', // vettid-vault-staging
    proteus: '605628228301', // proteus
  },
} as const;

/**
 * The vault service pause (MEMBER-API "Vault service pause"): an SSM
 * parameter in the stage's main account, written by operators only (admin
 * API or CLI), never by a deploy. Absent means on.
 */
export const vaultServiceParamName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/switch/vault-service`;

/**
 * The setup codes' HMAC key `k_code` (MEMBER-API 2.0.0 "Setup codes"): an
 * SSM SecureString in the stage's main account, created once by an
 * operator (RUNBOOK "Setup codes"), never by a deploy, and read only by the
 * member API's vault routes.
 */
export const enrollCodeKeyParamName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/member/enroll-code-key`;

/**
 * The member API's account-push function (MEMBER-API 2.0.0 "Account
 * snapshot to the vault"): a fixed name, so the admin API can invoke it
 * without a cross-stack reference.
 */
export const accountPushFunctionName = (config: AppConfig): string => resourceName(config, 'member-account-push');

/** Member account ids, in a fixed order. */
export const ORG_MEMBER_ACCOUNTS: readonly string[] = Object.values(ORG.members);

/**
 * The role each member account's forwarding rule uses to put events on the
 * management account's bus. Fixed (no stage suffix; one per account): the
 * management bus policy admits exactly this role in each member account.
 */
export const ALERT_FORWARDER_ROLE_NAME = 'vettid-org-security-alert-forwarder';
/** The forwarding rule in each member account (fixed; the alert rules watch it). */
export const ALERT_FORWARDER_RULE_NAME = 'vettid-org-security-alert-forward';
/**
 * The hourly heartbeat each member account sends to the management bus
 * through the same role; VettidOrgAuditStack alarms when one stops arriving.
 */
export const ALERT_HEARTBEAT_RULE_NAME = 'vettid-org-security-alert-heartbeat';

export function vaultRoleArn(vault: VaultConfig, role: keyof typeof VAULT_ROLE_NAMES): string {
  return `arn:aws:iam::${vault.account}:role/${VAULT_ROLE_NAMES[role]}`;
}

export const PROD_STAGE = 'prod';

/**
 * A stage's vault data bucket (VettidOrgVaultStack; VAULT-RELEASES §8.2):
 * `vettid-org[-<stage>]-vault-data-<vault account>`.
 */
export const vaultDataBucketName = (stage: string, account: string): string =>
  `vettid-org-${stage === PROD_STAGE ? '' : `${stage}-`}vault-data-${account}`;

/**
 * A channel's recovery attempt counter bucket (VettidOrgVaultStack;
 * VAULT-RELEASES §8.2, VAULT-HOST-PROTOCOL §8.1, release R):
 * `vettid-org-vault-recovery-<vault account>`, with no stage in the name.
 * The vault release pins exactly this name, the account and the region
 * (vettid-vault `enclave/releasecfg/<channel>.json`, `recovery_counter`;
 * its build refuses any other prefix). NEVER rename: a bucket under Object
 * Lock in compliance mode can never be deleted, and a release that pins the
 * name could not reach a new one.
 */
export const vaultRecoveryBucketName = (account: string): string => `vettid-org-vault-recovery-${account}`;

/**
 * The vault data bucket of every channel, production first. The
 * organization trail records their object writes, an alert rule watches
 * their configuration (VettidOrgAuditStack) and the Vault OU policy
 * (lib/org/scp-vault.json) names them; test/audit-stack.test.ts keeps the
 * three in step with VettidOrgVaultStack.
 */
export function vaultDataBucketNames(): string[] {
  return Object.entries(STAGE_ACCOUNTS).flatMap(([stage, a]) => (a.vault ? [vaultDataBucketName(stage, a.vault.account)] : []));
}

/**
 * The stage's public vault release log (RELEASE-UPDATES §5, VAULT-RELEASES
 * §7): on the site that serves the stage's manifest, https://<zoneName>.
 * The notice job's RELEASE_LOG_URL and the account site's release_log_url.
 */
export const releaseLogBaseUrl = (config: Pick<AppConfig, 'zoneName'>) => `https://${config.zoneName}/security/releases/`;

export function loadConfig(node: Node): AppConfig {
  const stage = String(node.tryGetContext('stage') ?? PROD_STAGE);
  if (!/^[a-z][a-z0-9]{0,11}$/.test(stage)) {
    throw new Error(`Invalid stage "${stage}": lowercase alphanumeric, max 12 chars`);
  }
  const domainName = 'vettid.org';
  const zoneName = stage === PROD_STAGE ? domainName : `${stage}.${domainName}`;
  const streamKey = stage === PROD_STAGE ? 'vaultsStreamArn' : `${stage}VaultsStreamArn`;
  const appUrlKey = stage === PROD_STAGE ? 'androidAppUrl' : `${stage}AndroidAppUrl`;
  const androidAppUrl = String(node.tryGetContext(appUrlKey) ?? '');
  if (androidAppUrl && !/^https:\/\/[^\s"<>]+$/.test(androidAppUrl)) {
    throw new Error(`context ${appUrlKey}: expected an https URL, got ${JSON.stringify(androidAppUrl)}`);
  }
  // The legacy session switch-over is over: the app routes accept only signed
  // requests on every stage. A deploy that still passes the old context key
  // stops here rather than deploy something other than what it asked for,
  // whichever stage's key it passes.
  const legacyKeys = ['vaultLegacySessionAuth', ...new Set([...Object.keys(STAGE_ACCOUNTS), stage].map((s) => `${s}VaultLegacySessionAuth`))];
  const legacyFound = legacyKeys.find((k) => node.tryGetContext(k) !== undefined);
  if (legacyFound) {
    throw new Error(`context ${legacyFound}: removed; the app routes accept only signed requests (MEMBER-API 2.0.0). Remove it from the -c flags or cdk.json context`);
  }
  const { timeScale, timeScaleFromRelease } = loadTimeScale(node, stage);
  const cancelIdKey = stage === PROD_STAGE ? 'recoveryCancelIdFromRelease' : `${stage}RecoveryCancelIdFromRelease`;
  const cancelIdRaw = node.tryGetContext(cancelIdKey);
  let recoveryCancelIdFromRelease: number | undefined;
  if (cancelIdRaw !== undefined) {
    recoveryCancelIdFromRelease = Number(cancelIdRaw);
    if (!Number.isInteger(recoveryCancelIdFromRelease) || recoveryCancelIdFromRelease < 1 || String(cancelIdRaw).trim() === '') {
      throw new Error(`context ${cancelIdKey}: expected a release number, got ${JSON.stringify(cancelIdRaw)}`);
    }
  }
  return {
    stage,
    domainName,
    zoneName,
    region: 'us-east-1',
    adminEmail: 'admin@vettid.org',
    senderEmail: `no-reply@${zoneName}`,
    relay: {
      image: String(node.tryGetContext('relayImage') ?? ''),
      ...loadRelayPairCodeKey(node),
    },
    push: { gateways: loadPush(node, stage) },
    ...loadReleaseMonitor(node, stage),
    calls: loadCalls(node, stage, zoneName),
    adminAccess: {
      headscaleLoginServer: String(node.tryGetContext('headscaleLoginServer') ?? ''),
    },
    accounts: { main: STAGE_ACCOUNTS[stage]?.main },
    vault: STAGE_ACCOUNTS[stage]?.vault
      ? { ...STAGE_ACCOUNTS[stage].vault!, vaultsStreamArn: String(node.tryGetContext(streamKey) ?? '') }
      : undefined,
    ...(androidAppUrl ? { androidAppUrl } : {}),
    timeScale,
    ...(timeScaleFromRelease !== undefined ? { timeScaleFromRelease } : {}),
    ...(recoveryCancelIdFromRelease !== undefined ? { recoveryCancelIdFromRelease } : {}),
  };
}

/**
 * The stage's time scale ({@link AppConfig.timeScale}). Production is 1 in
 * code; a context `timeScale` or `prodTimeScale` with any other value
 * fails the synth (STAGING-TIME-SCALE §4 item 5). Only `staging` may be 24.
 */
function loadTimeScale(node: Node, stage: string): { timeScale: 1 | 24; timeScaleFromRelease?: number } {
  const key = `${stage}TimeScale`;
  const fromKey = `${stage}TimeScaleFromRelease`;
  if (stage === PROD_STAGE) {
    for (const k of ['timeScale', key]) {
      const raw = node.tryGetContext(k);
      if (raw !== undefined && String(raw) !== '1') {
        throw new Error(`context ${k}: the production time scale is 1, in code (STAGING-TIME-SCALE §4); got ${JSON.stringify(raw)}`);
      }
    }
    for (const k of ['timeScaleFromRelease', fromKey]) {
      if (node.tryGetContext(k) !== undefined) throw new Error(`context ${k}: the production time scale is 1, in code (STAGING-TIME-SCALE §4)`);
    }
    return { timeScale: 1 };
  }
  const raw = node.tryGetContext(key);
  const fromRaw = node.tryGetContext(fromKey);
  if (stage !== 'staging') {
    if ((raw !== undefined && String(raw) !== '1') || fromRaw !== undefined) {
      throw new Error(`context ${key}: only the staging stage may have a time scale other than 1 (STAGING-TIME-SCALE §5.3); got ${JSON.stringify(raw ?? fromRaw)}`);
    }
    return { timeScale: 1 };
  }
  let timeScale: 1 | 24;
  if (raw === undefined || String(raw) === '1') timeScale = 1;
  else if (String(raw) === '24') timeScale = 24;
  else throw new Error(`context ${key}: expected 1 or 24, got ${JSON.stringify(raw)}`);
  let timeScaleFromRelease: number | undefined;
  if (fromRaw !== undefined) {
    timeScaleFromRelease = Number(fromRaw);
    if (!Number.isInteger(timeScaleFromRelease) || timeScaleFromRelease < 1 || String(fromRaw).trim() === '') {
      throw new Error(`context ${fromKey}: expected a release number, got ${JSON.stringify(fromRaw)}`);
    }
  }
  if (timeScale !== 1 && timeScaleFromRelease === undefined) {
    throw new Error(`context ${fromKey}: required with ${key} ${timeScale} (the first vault release that ships time_scale)`);
  }
  return { timeScale, ...(timeScaleFromRelease !== undefined ? { timeScaleFromRelease } : {}) };
}

/**
 * The environment of a function that owns a scaled wait (the vault and
 * account functions, the PIN check of the sign-in trigger, the admin API's
 * member routes for their email): `STAGE`, `TIME_SCALE` and
 * `TIME_SCALE_FROM_RELEASE` only when the scale is not 1, so a production
 * function never has any of them (lambda/shared/time-scale.ts reads them only
 * on `staging`). Throws for a production config with any scale but 1, and
 * for 24 on any stage but `staging`, whoever built the config.
 */
export function timeScaleEnv(config: Pick<AppConfig, 'stage' | 'timeScale' | 'timeScaleFromRelease'>): Record<string, string> {
  if (config.stage === PROD_STAGE) {
    if (config.timeScale !== 1) throw new Error(`the production time scale is 1 (STAGING-TIME-SCALE §4); got ${JSON.stringify(config.timeScale)}`);
    return {};
  }
  if (config.timeScale === 1) return {};
  if (config.stage !== 'staging' || config.timeScale !== 24) throw new Error(`time scale: only the staging stage may have 24; got ${JSON.stringify(config.timeScale)} on ${config.stage}`);
  if (!Number.isInteger(config.timeScaleFromRelease) || config.timeScaleFromRelease! < 1) throw new Error('time scale 24 needs timeScaleFromRelease');
  return { STAGE: config.stage, TIME_SCALE: String(config.timeScale), TIME_SCALE_FROM_RELEASE: String(config.timeScaleFromRelease) };
}

/**
 * Physical resource name: `vettid-org-<thing>` in prod,
 * `vettid-org-<stage>-<thing>` elsewhere. Use for tables, buckets, pools,
 * functions — anything with a name that must stay stable across deploys.
 */
export function resourceName(config: Pick<AppConfig, 'stage'>, thing: string): string {
  return config.stage === PROD_STAGE ? `vettid-org-${thing}` : `vettid-org-${config.stage}-${thing}`;
}

/** Host under the apex, e.g. hostName(config, 'account') → account.vettid.org */
export function hostName(config: AppConfig, sub: string): string {
  return config.stage === PROD_STAGE
    ? `${sub}.${config.domainName}`
    : `${sub}.${config.stage}.${config.domainName}`;
}

/**
 * The delegation of a stage's zone from vettid.org (VettidOrgStageDelegationStack,
 * deployed in prod): the four name servers of the stage zone, known only once
 * VettidOrgStageDnsStack exists there (its output NameServers). Context
 * `<stage>ZoneNs`, committed in cdk.json so a later prod deploy keeps it:
 * a comma-separated string or an array. Empty: no delegation stack.
 */
export function stageZoneNs(node: Node, stage: string): string[] {
  return nameServersFromContext(node, `${stage}ZoneNs`, `${stage}.vettid.org`);
}

/**
 * The delegation of `push.<stage>.vettid.org` from the stage's zone to the
 * push gateway's zone in the main account (VettidOrgStagePushDelegationStack,
 * deployed in the stage's account; PUSH-GATEWAY §10.4): the four name
 * servers of that zone (VettidOrgPushDataStack's output
 * StagingZoneNameServers). Context `<stage>PushZoneNs`, as `<stage>ZoneNs`.
 * Empty: no delegation stack.
 */
export function stagePushZoneNs(node: Node, stage: string): string[] {
  return nameServersFromContext(node, `${stage}PushZoneNs`, `push.${stage}.vettid.org`);
}

function nameServersFromContext(node: Node, key: string, zone: string): string[] {
  const raw = node.tryGetContext(key);
  if (raw === undefined || raw === null || raw === '') return [];
  const ns = (Array.isArray(raw) ? raw : String(raw).split(','))
    .map((v) => String(v).trim().replace(/\.$/, '').toLowerCase())
    .filter(Boolean);
  const awsNs = /^ns-\d{1,4}\.awsdns-\d{1,2}\.(com|net|org|co\.uk)$/;
  if (ns.length !== 4 || !ns.every((n) => awsNs.test(n)) || new Set(ns).size !== 4) {
    throw new Error(`context ${key}: expected the four Route 53 name servers of ${zone}, got ${JSON.stringify(raw)}`);
  }
  return ns;
}

// A complete Secrets Manager ARN (with its 6-character suffix): ECS reads the
// secret by it, and the task's execution role is granted that one secret.
const SECRET_ARN = /^arn:aws:secretsmanager:[a-z0-9-]+:\d{12}:secret:[A-Za-z0-9/_+=.@-]+-[A-Za-z0-9]{6}$/;

/**
 * What the release log monitor watches in AWS: its names (RUNBOOK "Release
 * log monitor"). `prod` joins them once its log is in use, before its first signature.
 */
export const RELEASE_MONITOR_NAMES = ['staging', 'repository'] as const;

export interface ReleaseMonitorConfig {
  /** Context `releaseMonitorImage`: pinned by digest, after the binary was compared. */
  readonly image: string;
  /**
   * Context `releaseMonitorPingsSecretArn`: the complete ARN of the secret
   * with the Healthchecks addresses, created by the owner.
   */
  readonly pingsSecretArn: string;
  /** Context `releaseMonitorSchedules`: the names that run every hour. Empty: none does. */
  readonly schedules: readonly (typeof RELEASE_MONITOR_NAMES)[number][];
}

function loadReleaseMonitor(node: Node, stage: string): { releaseMonitor?: ReleaseMonitorConfig } {
  if (stage !== PROD_STAGE) return {};
  const get = (key: string): string => String(node.tryGetContext(key) ?? '').trim();
  const [image, pingsSecretArn] = [get('releaseMonitorImage'), get('releaseMonitorPingsSecretArn')];
  const listed = get('releaseMonitorSchedules').split(',').map((s) => s.trim()).filter(Boolean);
  const schedules = RELEASE_MONITOR_NAMES.filter((n) => listed.includes(n));
  if (schedules.length !== listed.length) {
    throw new Error(`context releaseMonitorSchedules: expected some of ${RELEASE_MONITOR_NAMES.join(',')}, got ${JSON.stringify(listed.join(','))}`);
  }
  if (!image) {
    if (listed.length) throw new Error('context releaseMonitorSchedules: needs releaseMonitorImage; without it there is no stack and nothing runs');
    return {};
  }
  // A tag can be moved; only a digest names one image (as relayImage).
  if (!/^ghcr\.io\/vettid\/release-log-monitor@sha256:[0-9a-f]{64}$/.test(image)) {
    throw new Error(`context releaseMonitorImage: expected ghcr.io/vettid/release-log-monitor@sha256:<64 hex>, got ${JSON.stringify(image)}`);
  }
  if (!SECRET_ARN.test(pingsSecretArn)) {
    throw new Error(`context releaseMonitorPingsSecretArn: expected a complete Secrets Manager secret ARN, got ${JSON.stringify(pingsSecretArn)}`);
  }
  return { releaseMonitor: { image, pingsSecretArn, schedules } };
}

function loadRelayPairCodeKey(node: Node): { pairCodeKeyArn?: string } {
  const raw = node.tryGetContext('relayPairCodeKeyArn');
  if (raw === undefined || raw === null || raw === '') return {};
  const arn = String(raw);
  if (!SECRET_ARN.test(arn)) {
    throw new Error(`context relayPairCodeKeyArn: expected a complete Secrets Manager secret ARN, got ${JSON.stringify(arn)}`);
  }
  return { pairCodeKeyArn: arn };
}
