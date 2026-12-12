import * as cdk from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import { JOBS, JobName } from '../../lambda/shared/job-done';
import { NOTICES_TIMEOUT_S, PENDING_JOB_TIMEOUT_S, REQUEST_TIMEOUT_MS } from '../../lambda/shared/pending-jobs';
import { MAIL_JOBS_BATCH, MAIL_JOBS_CONCURRENCY, MAIL_JOBS_MAX_RECEIVES, MEMBER_FIELDS, MAIL_JOBS_TIMEOUT_S, MAIL_JOBS_VISIBILITY_S } from '../../lambda/shared/mail-queue';
import { AppConfig, ORG, accountPushFunctionName, enrollCodeKeyParamName, hostName, releaseLogBaseUrl, resourceName, timeScaleEnv, vaultServiceParamName } from '../config';
import { ApiFunction } from '../constructs/api-function';
import { coversSchedule, silentJobAlarm, streamFailures, streamJobAlarm } from '../constructs/job-alarms';
import { HttpRouteGroup } from '../constructs/route-group';
import { publishRef, readRef } from '../constructs/ssm-refs';
import { tableEnv, tableGrant } from '../constructs/table-grants';
import {
  VAULT_API_ACCESS,
  VaultApiConsumer,
  vaultApiRoleName,
  vaultControlQueueArnPattern,
  vaultControlQueueUrlPrefix,
  grantConditions,
  vaultGrantResources,
  vaultTableArn,
} from '../vault/access';

export interface VettidOrgMemberApiStackProps extends cdk.StackProps {
  readonly config: AppConfig;
}

/** Secret CloudFront adds to every /api/* request (X-Origin-Verify). */
export const originVerifySecretName = (config: AppConfig) => `${resourceName(config, 'member-api')}/origin-verify`;

/**
 * Stateless: the member API (docs/MEMBER-API.md), served same-origin behind
 * account.vettid.org. Four route groups (public, auth, account, vault) plus the
 * background jobs: SES-verification sweep, daily cleanup/expiry (and, every
 * 15 minutes, the removal of withdrawn membership requests, 2.6.0), and the
 * members-stream welcome mailer, the vault credential-clone alarm mailer and
 * the vault-names job (2.2.0).
 *
 * The HTTP API's execute-api URL is public; every handler rejects requests
 * without CloudFront's origin-verify header, so the API is only usable via
 * the site (and client IPs used for rate limits can't be spoofed).
 */
export class VettidOrgMemberApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: VettidOrgMemberApiStackProps) {
    super(scope, id, props);
    const { config } = props;
    const vaultCfg = config.vault;
    if (!vaultCfg) throw new Error(`stage ${config.stage} has no vault account (lib/config.ts)`);

    const originSecret = new secretsmanager.Secret(this, 'OriginVerify', {
      secretName: originVerifySecretName(config),
      description: 'Header value CloudFront adds to account-site /api/* requests; the member API rejects requests without it.',
      generateSecretString: { passwordLength: 48, excludePunctuation: true },
    });

    const api = new apigwv2.HttpApi(this, 'Api', {
      apiName: resourceName(config, 'member-api'),
      description: 'VettID member API (behind account.vettid.org CloudFront)',
    });
    const stage = api.defaultStage!.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: 50, throttlingBurstLimit: 100 };
    // Access log: request metadata only — no headers, cookies or bodies.
    // ($context.identity.sourceIp is CloudFront's edge, not the viewer.)
    const accessLogs = new logs.LogGroup(this, 'AccessLogs', {
      logGroupName: `/vettid-org/${config.stage}/member-api/access`,
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    stage.accessLogSettings = {
      destinationArn: accessLogs.logGroupArn,
      format: JSON.stringify({
        requestId: '$context.requestId',
        time: '$context.requestTime',
        method: '$context.httpMethod',
        path: '$context.path',
        status: '$context.status',
        bytes: '$context.responseLength',
        latencyMs: '$context.integrationLatency',
        error: '$context.integrationErrorMessage',
      }),
    };

    const memberPoolArn = readRef(this, config, 'auth/member-pool-arn');
    // The vault tables live in the vault account and are addressed by ARN
    // (DynamoDB accepts a table ARN as TableName; lib/vault/access.ts).
    const vaultTableEnv = {
      TABLE_VAULTS: vaultTableArn(config, vaultCfg, 'vaults'),
      TABLE_VAULT_INSTANCES: vaultTableArn(config, vaultCfg, 'vault-instances'),
      TABLE_VAULT_REQUESTS: vaultTableArn(config, vaultCfg, 'vault-requests'),
      TABLE_VAULT_RELEASES: vaultTableArn(config, vaultCfg, 'vault-releases'),
    };
    const env = {
      ...tableEnv(config),
      ...vaultTableEnv,
      MEMBER_POOL_ID: readRef(this, config, 'auth/member-pool-id'),
      MEMBER_CLIENT_ID: readRef(this, config, 'auth/member-client-id'),
      PIN_PEPPER_SECRET_ARN: readRef(this, config, 'auth/pin-pepper-secret-arn'),
      TERMS_BUCKET: readRef(this, config, 'data/terms-bucket-name'),
      ORIGIN_VERIFY_SECRET_ARN: originSecret.secretArn,
      SENDER_EMAIL: config.senderEmail,
      ADMIN_EMAIL: config.adminEmail,
      ACCOUNT_HOST: hostName(config, 'account'),
    };

    const group = (id: string, pathPrefix: string, entry: string, roleName?: string) => {
      const fn = new HttpRouteGroup(this, id, { api, pathPrefix, entry, environment: env, roleName }).fn;
      originSecret.grantRead(fn);
      return fn;
    };
    const pub = group('Public', '/api/public', 'lambda/member/public.ts');
    const auth = group('Auth', '/api/auth', 'lambda/member/auth.ts');
    const account = group('Account', '/api/account', 'lambda/member/account.ts');
    // Fixed role name: the vault account's resource policies name it.
    const vault = group('Vault', '/api/vault', 'lambda/member/vault.ts', vaultApiRoleName(config, 'vault'));
    // The staging time scale (MEMBER-API 2.8.0): the account function's PIN
    // lock (S15) and the vault function's start-over deletion (S14). Nothing
    // in production (timeScaleEnv refuses a prod scale other than 1).
    for (const [k, v] of Object.entries(timeScaleEnv(config))) {
      account.addEnvironment(k, v);
      vault.addEnvironment(k, v);
    }

    const cognitoActions = (fn: lambda.IFunction, actions: string[]) =>
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: actions.map((a) => `cognito-idp:${a}`), resources: [memberPoolArn] }));
    // ses:SendEmail stays resources:['*'] — scoping it to the domain identity
    // makes every send fail (see signup-stack.ts / RUNBOOK).
    const sesSend = new iam.PolicyStatement({ actions: ['ses:SendEmail'], resources: ['*'] });
    const sesIdentity = (fn: lambda.IFunction, actions: string[]) =>
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: actions.map((a) => `ses:${a}`), resources: ['*'] }));
    const g = (fn: lambda.IFunction, t: string, actions: string[], indexes = false) => tableGrant(this, config, fn, t, actions, { indexes });
    // Functions that may delete SES identities must never delete the domain
    // identity that all system mail is sent from.
    const denyDomainIdentityDelete = new iam.PolicyStatement({
      effect: iam.Effect.DENY,
      actions: ['ses:DeleteEmailIdentity'],
      resources: [`arn:${this.partition}:ses:${this.region}:${this.account}:identity/${config.domainName}`, `arn:${this.partition}:ses:${this.region}:${this.account}:identity/*.${config.domainName}`],
    });

    // public: request membership, and withdraw a request (2.6.0: one
    // conditional UpdateItem; this function can delete nothing)
    g(pub, 'members', ['Query', 'PutItem', 'UpdateItem'], true);
    g(pub, 'invites', ['UpdateItem']);
    g(pub, 'ratelimits', ['UpdateItem']);
    g(pub, 'audit', ['PutItem']);
    cognitoActions(pub, ['AdminCreateUser', 'AdminAddUserToGroup']);
    sesIdentity(pub, ['GetEmailIdentity', 'CreateEmailIdentity']);
    pub.addToRolePolicy(sesSend);

    // auth: Cognito custom auth (InitiateAuth etc. are unauthenticated APIs
    // for a public client — no IAM needed); hands link sending to the mailer.
    g(auth, 'members', ['Query'], true); // PIN lock state for a signed PIN-step cookie
    g(auth, 'ratelimits', ['UpdateItem', 'GetItem']);

    // link mailer: invoked asynchronously by /api/auth/start
    const linkMailer = new ApiFunction(this, 'LinkMailer', {
      entry: 'lambda/member/link-mailer.ts',
      environment: env,
      description: 'Sends magic sign-in links (async, so /api/auth/start timing reveals nothing)',
    }).fn;
    g(linkMailer, 'members', ['Query', 'UpdateItem'], true); // UpdateItem: live SES-verified flag
    g(linkMailer, 'magic-links', ['PutItem']);
    g(linkMailer, 'ratelimits', ['UpdateItem']);
    sesIdentity(linkMailer, ['GetEmailIdentity']);
    linkMailer.addToRolePolicy(sesSend);
    linkMailer.grantInvoke(auth);
    auth.addEnvironment('LINK_MAILER_FN', linkMailer.functionName);

    // account
    g(account, 'members', ['GetItem', 'UpdateItem']);
    g(account, 'terms', ['Query'], true);
    g(account, 'subscriptions', ['GetItem', 'PutItem']);
    g(account, 'subscription-types', ['Scan']);
    g(account, 'ratelimits', ['GetItem', 'PutItem', 'UpdateItem', 'DeleteItem']); // PIN lockout (atomic reserve)
    account.addToRolePolicy(sesSend); // PIN change / lockout notices
    g(account, 'audit', ['PutItem']);
    // AdminEnableUser (MEMBER-API 2.14.0): the account deletion's cancel link
    // enables sign-in again before it writes the row back to active.
    cognitoActions(account, ['AdminAddUserToGroup', 'AdminDisableUser', 'AdminEnableUser', 'AdminUserGlobalSignOut']);
    // The account deletion's page asks whether the address is on the mailing
    // list (the signup stack's table, by its fixed name; read only).
    tableGrant(this, config, account, 'mailing-list', ['GetItem']);
    account.addEnvironment('TABLE_MAILING_LIST', resourceName(config, 'mailing-list'));
    account.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['s3:GetObject'],
        resources: [cdk.Fn.join('', ['arn:', this.partition, ':s3:::', env.TERMS_BUCKET, '/terms/*'])],
      }),
    );
    account.addToRolePolicy(new iam.PolicyStatement({ actions: ['secretsmanager:GetSecretValue'], resources: [env.PIN_PEPPER_SECRET_ARN] }));

    // vault: alternate channel (docs/VAULT-MESSAGING.md §11). Routes sealed,
    // opaque envelopes to enclave instances; the data it may write is
    // limited to its own attributes, so it can never set a lease, a sealed
    // release or lifecycle state, or alter a release's status.
    //
    // Vault tables and control queues are in the vault account. These are
    // this side's identity policies; the vault account's resource policies
    // grant the same matrix (lib/vault/access.ts) to the same fixed roles.
    const vaultControlQueues = vaultControlQueueArnPattern(config, vaultCfg);
    const vaultQueueUrlPrefix = vaultControlQueueUrlPrefix(config, vaultCfg);
    const vaultGrants = (fn: lambda.Function, consumer: VaultApiConsumer) => {
      const access = VAULT_API_ACCESS[consumer];
      for (const grant of access.tables) {
        fn.addToRolePolicy(
          new iam.PolicyStatement({
            actions: grant.actions.map((a) => `dynamodb:${a}`),
            resources: vaultGrantResources(config, vaultCfg, grant),
            // Attribute-level write limits (fine-grained access control).
            // ForAllValues is vacuously true if a request carried no attribute
            // list, so this narrows, and never widens, the plain grant.
            conditions: grantConditions(grant),
          }),
        );
      }
      if (access.sendsToControlQueues) {
        fn.addEnvironment('VAULT_QUEUE_URL_PREFIX', vaultQueueUrlPrefix);
        fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sqs:SendMessage'], resources: [vaultControlQueues] }));
      }
    };
    // The vault service pause (MEMBER-API "Vault service pause"): read-only
    // access to the one switch parameter, for the routes and the cleanup
    // job; only the admin API's vault-service Lambda may write it.
    const switchParamArn = `arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${vaultServiceParamName(config)}`;
    const readSwitch = (fn: lambda.Function) => {
      fn.addEnvironment('VAULT_SERVICE_PARAM', vaultServiceParamName(config));
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['ssm:GetParameter'], resources: [switchParamArn] }));
    };
    readSwitch(vault);
    // GetItem by user_guid; Query on email-index for a typed setup code
    // (the member is found by the email typed with it, MEMBER-API 2.0.0).
    g(vault, 'members', ['GetItem', 'Query'], true);
    g(vault, 'terms', ['Query'], true);
    g(vault, 'subscriptions', ['GetItem']); // the account snapshot in each unlock (§11.13)
    g(vault, 'ratelimits', ['UpdateItem']); // counters and the app requests' single-use nonces
    g(vault, 'audit', ['PutItem']);
    vaultGrants(vault, 'vault');
    vault.addToRolePolicy(sesSend); // recovery notices (VAULT-MESSAGING §11.11), setup-code emails
    // The recovery request key (release R, VAULT-MESSAGING §11.14.8; held by
    // VettidOrgDataStack, whose key policy admits this role alone to
    // kms:Sign): every `recovery` and `recovery_cancel` queue operation is
    // signed with it. RECOVERY_REQUEST_KEY_ID is the `key_id` the vault
    // release pins beside the public key (`recovery_request_keys`).
    vault.addEnvironment('RECOVERY_REQUEST_KEY_ARN', readRef(this, config, 'data/recovery-request-key-arn'));
    vault.addEnvironment('RECOVERY_REQUEST_KEY_ID', readRef(this, config, 'data/recovery-request-key-id'));
    // MEMBER-API 2.9.0 "A cancel names its recovery": only from the release
    // set in context (lib/config.ts recoveryCancelIdFromRelease); unset,
    // every cancel keeps the seven-line form.
    if (config.recoveryCancelIdFromRelease !== undefined) {
      vault.addEnvironment('RECOVERY_CANCEL_ID_FROM_RELEASE', String(config.recoveryCancelIdFromRelease));
    }
    vault.addToRolePolicy(new iam.PolicyStatement({
      actions: ['kms:Sign'],
      resources: [readRef(this, config, 'data/recovery-request-key-arn')],
      conditions: { StringEquals: { 'kms:SigningAlgorithm': 'ECDSA_SHA_256', 'kms:MessageType': 'DIGEST' } },
    }));
    // k_code (MEMBER-API 2.0.0 "Setup codes"): the HMAC key of the setup
    // codes, an SSM SecureString an operator creates once (RUNBOOK "Setup
    // codes"). Read here only; the AWS-managed aws/ssm key decrypts it for
    // any principal of the account allowed to read the parameter.
    const enrollKeyParam = enrollCodeKeyParamName(config);
    vault.addEnvironment('ENROLL_CODE_KEY_PARAM', enrollKeyParam);
    vault.addToRolePolicy(new iam.PolicyStatement({ actions: ['ssm:GetParameter'], resources: [`arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${enrollKeyParam}`] }));

    // A member's typed setup-code entry reached its ceiling of 800 attempts
    // (MEMBER-API 2.0.0 "Setup codes"): the vault Lambda writes
    // EnrollTypedCeiling (EMF) when it blocks an issuance's typed entry.
    const typedCeiling = new cloudwatch.Alarm(this, 'MemberEnrollTypedCeiling', {
      alarmName: resourceName(config, 'member-enroll-typed-ceiling'),
      alarmDescription: "MemberEnrollTypedCeiling: a member's setup code got 800 wrong typed attempts and its typed entry is blocked (the QR still works; the member was emailed). Someone is guessing one member's code (RUNBOOK \"Setup codes\").",
      metric: new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'EnrollTypedCeiling', statistic: 'Sum', period: cdk.Duration.minutes(5) }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // The account snapshot to a running vault (MEMBER-API 2.0.0, VAULT-MESSAGING
    // 0.15.0 §11.13): invoked asynchronously by the account routes and the
    // admin API after a change; sends the op `account` to the vault's live
    // leaseholder only. Fixed role name (the vault account's policies name
    // it) and function name (the admin API invokes it by name).
    const accountPush = new ApiFunction(this, 'VaultAccountPush', {
      entry: 'lambda/jobs/vault-account-push.ts',
      environment: env,
      timeout: cdk.Duration.seconds(30),
      functionName: accountPushFunctionName(config),
      roleName: vaultApiRoleName(config, 'account-push'),
      description: "Sends a member's account snapshot to their running vault (queue op account)",
    }).fn;
    g(accountPush, 'members', ['GetItem']);
    g(accountPush, 'subscriptions', ['GetItem']);
    g(accountPush, 'terms', ['Query'], true);
    vaultGrants(accountPush, 'account-push');
    accountPush.grantInvoke(account);
    account.addEnvironment('ACCOUNT_PUSH_FN', accountPush.functionName);

    // ---- background jobs --------------------------------------------------------
    const job = (id: string, entry: string, timeout = cdk.Duration.minutes(5), roleName?: string) =>
      new ApiFunction(this, id, { entry, environment: env, timeout, roleName }).fn;

    // A job that stops must not be silent: every schedule below has an alarm
    // on a missing finished run, and every stream job one on its errors and
    // on the records it gave up on (lib/constructs/job-alarms.ts; the test
    // job-alarms.test.ts refuses a schedule or a stream without one).
    const jobAlarms: cloudwatch.Alarm[] = [];
    const silent = (id: string, rule: events.Rule, jobName: JobName, period: cdk.Duration, periods: number, means: string) =>
      jobAlarms.push(silentJobAlarm(this, id, { config, rule, job: jobName, period, periods, means }));
    const failures = streamFailures(this, config);
    jobAlarms.push(failures.alarm);
    const streamJob = (id: string, fn: lambda.IFunction, name: string, means: string) =>
      jobAlarms.push(streamJobAlarm(this, id, { config, fn, name, means }));

    const verifications = job('VerificationsJob', 'lambda/jobs/verifications.ts');
    g(verifications, 'members', ['Query', 'UpdateItem'], true);
    sesIdentity(verifications, ['GetEmailIdentity']);
    const verificationsRule = new events.Rule(this, 'VerificationsSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(15)),
      targets: [new targets.LambdaFunction(verifications)],
    });
    silent('VerificationsSilent', verificationsRule, JOBS.verifications, cdk.Duration.minutes(15), 4, 'people who verified their email address stay marked unverified');

    const cleanup = job('CleanupJob', 'lambda/jobs/cleanup.ts', cdk.Duration.minutes(5), vaultApiRoleName(config, 'cleanup'));
    g(cleanup, 'members', ['Query', 'DeleteItem'], true);
    g(cleanup, 'subscriptions', ['Query', 'UpdateItem', 'DeleteItem'], true);
    g(cleanup, 'audit', ['PutItem']);
    // canceled accounts (VAULT-MESSAGING 0.9.0 §12.5): each vault is asked
    // to delete itself through its instance's queue (the vault_deleted
    // notice then removes its row); never-sealed rows and the pointer row go
    // here; unreported deletions are retried (Scan) and flagged after 30 days.
    vaultGrants(cleanup, 'cleanup');
    readSwitch(cleanup); // no deletion is queued while the vault service is paused
    // A start-over is carried out only for an active account: the 5-minute
    // run reads the member's row first (one consistent GetItem). The job
    // still cannot put or update a member row (it deletes them, above).
    g(cleanup, 'members', ['GetItem']);
    // stale-request reclaim: keep identities the mailing list still uses;
    // MEMBER-API 2.14.0, the account deletion's mailing-list entry, removed as
    // an unsubscribe removes it (the release marker, the row, its pointer)
    tableGrant(this, config, cleanup, 'mailing-list', ['GetItem', 'DeleteItem']);
    // The release marker only: its key is '#release#<random>' (releaseKey in
    // lambda/signup/subscribe.mjs), so this role cannot put a list entry.
    cleanup.addToRolePolicy(new iam.PolicyStatement({
      actions: ['dynamodb:PutItem'],
      resources: [`arn:${this.partition}:dynamodb:${this.region}:${this.account}:table/${resourceName(config, 'mailing-list')}`],
      conditions: { 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['#release#*'] } },
    }));
    cleanup.addEnvironment('TABLE_MAILING_LIST', resourceName(config, 'mailing-list'));
    sesIdentity(cleanup, ['DeleteEmailIdentity']);
    cleanup.addToRolePolicy(denyDomainIdentityDelete);
    // AdminGetUser: a removed request's Cognito user (left by a failed code
    // registration) is deleted only if it carries that request's id.
    // AdminDisableUser, AdminUserGlobalSignOut (MEMBER-API 2.14.0): each
    // daily run disables sign-in and ends the sessions again for every
    // canceled account, finishing a request whose own Cognito steps failed;
    // AdminEnableUser when the row reads active again after that disable (a
    // cancel or a reinstate made in between).
    cognitoActions(cleanup, ['AdminDeleteUser', 'AdminGetUser', 'AdminDisableUser', 'AdminUserGlobalSignOut', 'AdminEnableUser']);
    cleanup.addToRolePolicy(sesSend); // the account deletion's "not deleted yet" email (a vault holds it)
    // The held step's once-per-run marker (lambda/jobs/cleanup.ts
    // HELD_MARK_PREFIX): a conditional put of that key prefix only.
    cleanup.addToRolePolicy(new iam.PolicyStatement({
      actions: ['dynamodb:PutItem'],
      resources: [`arn:${this.partition}:dynamodb:${this.region}:${this.account}:table/${resourceName(config, 'ratelimits')}`],
      conditions: { 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['acctdel-held#*'] } },
    }));
    const cleanupRule = new events.Rule(this, 'CleanupSchedule', {
      schedule: events.Schedule.cron({ minute: '0', hour: '7' }), // 07:00 UTC daily
      targets: [new targets.LambdaFunction(cleanup)],
    });
    // 26 hours: a daily run that starts late or is retried is not news.
    silent('CleanupDailySilent', cleanupRule, JOBS.cleanupDaily, cdk.Duration.hours(1), 26, 'due account deletions, expired requests and lapsed subscriptions may not be processed');
    // Withdrawn membership requests (MEMBER-API 2.6.0 "Withdrawing a
    // request"): the public route only marks the row; this job, which
    // already holds the rights to delete rows, Cognito users and SES
    // identities, removes what the request created, every 15 minutes. The
    // daily run removes requests declined more than 30 days ago the same way.
    const removalRule = new events.Rule(this, 'RequestRemovalSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(15)),
      targets: [new targets.LambdaFunction(cleanup, { event: events.RuleTargetInput.fromObject({ task: 'requests' }) })],
    });
    silent('CleanupRequestsSilent', removalRule, JOBS.cleanupRequests, cdk.Duration.minutes(15), 4, 'withdrawn membership requests are not removed');
    // A removal that is not finished must not be silent (EMF from the
    // cleanup job; RUNBOOK "Membership requests").
    const removalMetric = (metricName: string) =>
      new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName, statistic: 'Sum', period: cdk.Duration.hours(1) });
    const removalAlarms = [
      new cloudwatch.Alarm(this, 'RequestRemovalFailing', {
        alarmName: resourceName(config, 'request-removal-failing'),
        alarmDescription: 'RequestRemovalFailing: the cleanup job could not finish removing a withdrawn or expired membership request; its row (with the address) is still in the members table and is retried every run for 7 days (RUNBOOK "Membership requests").',
        metric: removalMetric('RequestRemovalFailures'),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 1,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
      new cloudwatch.Alarm(this, 'RequestRemovalAbandoned', {
        alarmName: resourceName(config, 'request-removal-abandoned'),
        alarmDescription: 'RequestRemovalAbandoned: after 7 days of failures the cleanup job deleted a membership request\'s rows without finishing the rest; an SES identity or a Cognito user may be left: reconcile by hand (RUNBOOK "Membership requests").',
        metric: removalMetric('RequestRemovalAbandoned'),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 1,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    ];
    // Vaults whose member row is gone (an account deletion that stopped
    // before its vault step): the daily run marks them at first sight and
    // asks them to delete themselves as for a canceled account 7 days later
    // (EMF at every daily run). Three alarms, as the removal alarms: the
    // first sighting (a warning while the vault still exists), the
    // deletions themselves (irreversible), and what was held, unreadable or
    // failed.
    const orphanAlarm = (id: string, name: string, metricName: string, alarmDescription: string) =>
      new cloudwatch.Alarm(this, id, {
        alarmName: resourceName(config, name),
        alarmDescription,
        metric: removalMetric(metricName),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 1,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      });
    const orphanAlarms = [
      orphanAlarm('OrphanVaultsSeen', 'orphan-vaults-seen', 'OrphanVaultsSeen',
        'OrphanVaultsSeen: the daily cleanup run found a vault whose member row is gone and marked it (orphan_seen_at). Unless the member row is back or an operator holds it (orphan_hold), the vault is asked to delete itself 7 days after the mark, which cannot be undone. Check why the member is gone now (RUNBOOK "Vaults without a member").'),
      orphanAlarm('OrphanVaultDeletions', 'orphan-vault-deletions', 'OrphanVaultDeletions',
        'OrphanVaultDeletions: the daily cleanup run asked the vaults of a member whose row has been gone for 7 days since the mark to delete themselves, as for a canceled account (audit vault.orphan_deletion_requested; RUNBOOK "Vaults without a member").'),
      orphanAlarm('OrphanVaultsHeld', 'orphan-vaults-held', 'OrphanVaultsHeld',
        'OrphanVaultsHeld: the daily cleanup run found vaults whose member row is gone and did not handle all of them: more members without a row than one run accepts (more than 5, or more than 15 % of the owners: a wrong members table, or one restored from an older backup, is more likely; held at every run until that is no longer so), a member row it could not read, or a write that failed. Nothing was deleted on doubt (RUNBOOK "Vaults without a member").'),
    ];
    // The member's account deletion (MEMBER-API 2.14.0, ACCOUNT-ADMIN-PLAN
    // §5.4.3): an account the daily run holds (a vault, an unfinished setup,
    // or no confirmation recorded as sent), and a confirmation email that
    // could not be sent (EMF from the cleanup job and the members-stream
    // mailer). Neither must be silent: the member may be waiting for a
    // deletion that will not happen by itself (RUNBOOK "Account deletions held").
    const deletionAlarms = [
      orphanAlarm('AccountDeletionsHeld', 'account-deletions-held', 'AccountDeletionsHeld',
        'AccountDeletionsHeld: the daily cleanup run held an account deletion that was due: the member still has a vault or an unfinished vault setup (reason vault, enrolling), or the confirmation email with the cancel link is not recorded as sent (reason mail). Nothing was deleted; it is held at every run until that changes. For mail, reinstate the account and tell the member to ask again (RUNBOOK "Account deletions held").'),
      orphanAlarm('AccountDeletionMailFailures', 'account-deletion-mail-failures', 'AccountDeletionMailFailures',
        'AccountDeletionMailFailures: the members-stream mailer could not send the confirmation email of an account deletion (with the cancel link); the stream retries it. If it never goes, the cleanup job holds the deletion (reason mail, AccountDeletionsHeld) (RUNBOOK "Account deletions held").'),
    ];
    // "Delete my vault and start over" (MEMBER-API 2.1.0, VAULT-MESSAGING
    // 0.16.0 §11.11.9): the same job, every 5 minutes, sends the host's
    // `delete` for each start-over past its 24 h. 2.10.0: the same run sends
    // `delete_resume` for a deletion the vault marked (`deleting_at`) and
    // that stopped, and writes the metric DeletionResumesPending (EMF).
    const startOverRule = new events.Rule(this, 'StartOverSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(5)),
      targets: [new targets.LambdaFunction(cleanup, { event: events.RuleTargetInput.fromObject({ task: 'start_over' }) })],
    });
    silent('CleanupStartOverSilent', startOverRule, JOBS.cleanupStartOver, cdk.Duration.minutes(5), 4, 'vault deletions that are due or that stopped may not be carried out');
    // A due start-over is carried out only for an active account; the run
    // writes what it held, by reason, at every run (EMF from the cleanup
    // job). Two of the reasons must not be silent. Three runs in a row: one
    // failed read is retried at the next run by itself, and during the
    // daily run a member row is gone for a moment before its vaults are
    // asked to delete themselves. A suspended or canceled account
    // (StartOverHeldNotActive) is an admin's or the member's own doing and
    // is ended by a reinstatement, which cancels the deletion: a metric, no
    // alarm.
    const heldMetric = (metricName: string) =>
      new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName, statistic: 'Maximum', period: cdk.Duration.minutes(5) });
    const heldAlarm = (id: string, name: string, metricName: string, alarmDescription: string) =>
      new cloudwatch.Alarm(this, id, {
        alarmName: resourceName(config, name),
        alarmDescription,
        metric: heldMetric(metricName),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 3,
        datapointsToAlarm: 3,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      });
    const startOverAlarms = [
      heldAlarm('StartOverHeldNoMember', 'start-over-held-no-member', 'StartOverHeldNoMember',
        'StartOverHeldNoMember: a vault has a pending "delete my vault and start over" past its time and its member row is gone (an account deletion did not reach its vaults, or an admin deleted the member before Delete refused while a vault exists). The start-over is held; the daily cleanup run marks the vault (OrphanVaultsSeen) and, if the member row is still missing 7 days later and no operator holds the vault, asks it to delete itself as for a canceled account (OrphanVaultDeletions) (RUNBOOK "No recovery with the backup off; start over", "A held deletion without a member").'),
      heldAlarm('StartOverHeldReadError', 'start-over-held-read-error', 'StartOverHeldReadError',
        'StartOverHeldReadError: for three runs in a row the cleanup job could not read a member row, so the vault deletions that are due are held and none is carried out (a missing permission on the members table, or the table itself; RUNBOOK "No recovery with the backup off; start over").'),
    ];
    // The admin API's cancel of a member's pending start-over: a second
    // function on the cleanup job's module that runs only that task
    // (`cancelHandler`), under the cleanup job's role, so that nothing
    // changes in the vault account's table policy and the admin API can
    // invoke this function without being able to start the job's runs. Its
    // generated ARN is published for VettidOrgAdminApiStack.
    const startOverCancel = new ApiFunction(this, 'StartOverCancel', {
      entry: 'lambda/jobs/cleanup.ts',
      handler: 'cancelHandler',
      environment: env,
      role: cleanup.role!,
      description: "Cancels one member's pending vault deletion for the admin API (task cancel_start_over only)",
    }).fn;
    // The admin API's Delete refuses while the member has a vault that is
    // not deleted (ADMIN-API "People"). It asks this third function on the
    // cleanup job's module, which runs only the task `member_vaults`
    // (`memberVaultsHandler`). Its own fixed-name role may only Query the
    // vaults table and its user-index (lib/vault/access.ts, consumer
    // `member-vaults`): it can neither write nor send. Its ARN is
    // published for VettidOrgAdminApiStack.
    const memberVaults = new ApiFunction(this, 'MemberVaults', {
      entry: 'lambda/jobs/cleanup.ts',
      handler: 'memberVaultsHandler',
      environment: vaultTableEnv,
      roleName: vaultApiRoleName(config, 'member-vaults'),
      description: "Lists one member's vaults that are not deleted, for the admin API's Delete (task member_vaults only)",
    }).fn;
    vaultGrants(memberVaults, 'member-vaults');
    // The member's account deletion (MEMBER-API 2.14.0) is refused while a
    // vault exists: the account function asks this function too, as the
    // admin API does (it holds no right on the vault tables).
    memberVaults.grantInvoke(account);
    account.addEnvironment('MEMBER_VAULTS_FN', memberVaults.functionName);

    // "Account ready" and, 2.6.0, "we have your request" (with the
    // withdrawal link; UpdateItem stores the token's hash on the row).
    const mailer = job('MembersStreamMailer', 'lambda/jobs/members-stream.ts', cdk.Duration.seconds(30));
    // 2.14.0: the account deletion's confirmation (the cancel link's hash and
    // the claim on the row), worded by whether the address is on the list.
    // GetItem: the row as it is now, before "account ready" is sent.
    g(mailer, 'members', ['GetItem', 'UpdateItem']);
    mailer.addToRolePolicy(sesSend);
    tableGrant(this, config, mailer, 'mailing-list', ['GetItem']);
    mailer.addEnvironment('TABLE_MAILING_LIST', resourceName(config, 'mailing-list'));
    const membersTable = dynamodb.Table.fromTableAttributes(this, 'MembersTable', {
      tableName: resourceName(config, 'members'),
      tableStreamArn: readRef(this, config, 'data/members-stream-arn'),
    });
    mailer.addEventSource(
      new sources.DynamoEventSource(membersTable, {
        startingPosition: lambda.StartingPosition.LATEST,
        batchSize: 10,
        retryAttempts: 3,
        bisectBatchOnError: true,
        onFailure: new sources.SqsDlq(failures.queue),
      }),
    );
    streamJob('MembersStreamMailerErrors', mailer, 'members-stream', 'a member may not get the email that their account is ready or that their account will be deleted');
    // "We have your request" is sent once and not tried again: each failure counts.
    jobAlarms.push(orphanAlarm('RequestMailFailing', 'request-mail-failing', 'RequestMailFailures',
      'RequestMailFailures: someone asked for membership and did not get the email that we have their request, with the link that withdraws it. It is not tried again by itself: scripts/ops/request-mail-backfill.ts finds and sends them, except one whose run was killed before it could send: that is neither counted here nor listed there. An OK means no new failure (RUNBOOK "Background jobs").'));

    // Credential-clone alarms and deletion notices (VAULT-MESSAGING 0.9.0 §3.5.9, §11.5, §12.5): the
    // enclave host records a content-free alarm on the vault row; this
    // hand-off, fed only the stream records that carry `alarm_pending`,
    // queues the member's email (the mail-jobs worker below sends it). It
    // may only clear `alarm_pending` and stamp the alarm.
    const pendingTimeout = cdk.Duration.seconds(PENDING_JOB_TIMEOUT_S); // the names job's lock outlasts it
    const alarms = job('VaultAlarmMailer', 'lambda/jobs/vault-alarms.ts', pendingTimeout, vaultApiRoleName(config, 'vault-alarms'));
    alarms.addEnvironment('AWS_REQUEST_TIMEOUT_MS', String(REQUEST_TIMEOUT_MS));
    // May only clear the alarm flag and delete a deleted vault's rows (§12.5),
    // after putting the record kept for 90 days (MEMBER-API 2.11.0).
    vaultGrants(alarms, 'vault-alarms');
    streamJob('VaultAlarmMailerErrors', alarms, 'vault-alarms', 'a member may not be emailed that their credential was copied or that their vault was deleted');
    // Name changes from the vault (MEMBER-API 2.2.0, VAULT-MESSAGING 0.18.0
    // §10.8, §11.5): the enclave host records the vault's name request on the
    // vault row; this job, fed only the stream records that carry
    // `name_change_pending`, applies or refuses it (one applied change per 30
    // days), audits, queues the member's email and has account-push send the
    // snapshot. On the vault row it may only clear the flag and write the
    // result; on the member row only the names and their change record.
    const names = job('VaultNamesJob', 'lambda/jobs/vault-names.ts', pendingTimeout, vaultApiRoleName(config, 'vault-names'));
    g(names, 'members', ['GetItem']);
    tableGrant(this, config, names, 'members', ['UpdateItem'], {
      attributes: ['user_guid', 'first_name', 'last_name', 'name_changed_at', 'name_change_applied', 'name_notice_pending', 'name_notice_at', 'updated_at'],
    });
    // The 15-minute check's own source of pending notices: the members' sparse index (keys only), its one partition.
    tableGrant(this, config, names, 'members', ['Query'], { indexes: true, leadingKeys: ['y'] });
    tableGrant(this, config, names, 'ratelimits', ['PutItem', 'DeleteItem'], { leadingKeys: ['vault-name-lock#*'] }); // its lock
    g(names, 'audit', ['PutItem']);
    vaultGrants(names, 'vault-names');
    accountPush.grantInvoke(names);
    names.addEnvironment('ACCOUNT_PUSH_FN', accountPush.functionName);
    names.addEnvironment('AWS_REQUEST_TIMEOUT_MS', String(REQUEST_TIMEOUT_MS));
    streamJob('VaultNamesErrors', names, 'vault-names', 'a name change sent by a vault may not be applied');
    // The vault warning emails (docs/MAIL-JOBS-QUEUE.md): the two stream
    // jobs above hand each email to this queue as its own message, and the
    // worker sends it, once (its record in the ratelimits table), retrying
    // with a backoff for about 3 days; then the message waits in the DLQ for
    // an operator's redrive. Messages carry ids and times, no address and no
    // names. SSE-SQS; TLS only. The rights are the roles' own (identity
    // policies): the hand-offs may send, the worker's event source receives.
    const mailDlq = new sqs.Queue(this, 'MailJobsDlq', {
      queueName: resourceName(config, 'mail-jobs-dlq'),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: cdk.Duration.days(14),
    });
    const mailQueue = new sqs.Queue(this, 'MailJobs', {
      queueName: resourceName(config, 'mail-jobs'),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: cdk.Duration.days(14), // a message that waits for a stopped worker outlives the backlog alarm (6 hours) by days
      visibilityTimeout: cdk.Duration.seconds(MAIL_JOBS_VISIBILITY_S),
      deadLetterQueue: { queue: mailDlq, maxReceiveCount: MAIL_JOBS_MAX_RECEIVES },
    });
    const worker = job('MailJobsWorker', 'lambda/jobs/mail-jobs.ts', cdk.Duration.seconds(MAIL_JOBS_TIMEOUT_S));
    worker.addEnvironment('AWS_REQUEST_TIMEOUT_MS', String(REQUEST_TIMEOUT_MS));
    worker.addEnvironment('MAIL_QUEUE_URL', mailQueue.queueUrl);
    // Staging's SES sandbox refuses every address it has not verified: there a refusal is given up at once.
    if (config.stage !== 'prod') worker.addEnvironment('MAIL_REFUSED_GIVE_UP', '1');
    // The address and the names, nothing else of the row (the worker's reads project these).
    // The key is named too (a read of an item by key names it); the request must name attributes at all (`Null` false).
    tableGrant(this, config, worker, 'members', ['GetItem'], { attributes: ['user_guid', ...MEMBER_FIELDS.split(', ')], requireAttributes: true });
    g(worker, 'audit', ['PutItem']);
    // The claim and record of each email (every write of them is an update), and the vaults' daily alarm count (read before a send, one ADD after SES accepted).
    tableGrant(this, config, worker, 'ratelimits', ['GetItem', 'UpdateItem'], { leadingKeys: ['mail-sent#*'] });
    tableGrant(this, config, worker, 'ratelimits', ['GetItem', 'UpdateItem'], { leadingKeys: ['vault-alarm-mail#*'] });
    // Mail from the configured sender only: any identity (a stage in the SES sandbox names the recipients' too), and that From address, on every stage.
    worker.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [`arn:${this.partition}:ses:${this.region}:${this.account}:identity/*`],
      conditions: { StringEquals: { 'ses:FromAddress': config.senderEmail } },
    }));
    // `-c mailWorkerDisabled=true`: the first deploy of the queue on a stage that has old outcomes to migrate (RUNBOOK); a plain deploy turns it on.
    worker.addEventSource(new sources.SqsEventSource(mailQueue, {
      batchSize: MAIL_JOBS_BATCH,
      reportBatchItemFailures: true,
      maxConcurrency: MAIL_JOBS_CONCURRENCY,
      enabled: String(this.node.tryGetContext('mailWorkerDisabled')) !== 'true',
    }));
    for (const fn of [alarms, names]) {
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sqs:SendMessage'], resources: [mailQueue.queueArn] }));
      fn.addEnvironment('MAIL_QUEUE_URL', mailQueue.queueUrl);
      // A whole-call deadline (lambda/shared/deadline.ts): a hung call, its body included, ends; a run cut off by the timeout leaves its mark.
      fn.addEnvironment('AWS_CALL_DEADLINE_MS', String(REQUEST_TIMEOUT_MS));
    }
    const mailAlarm = (id: string, name: string, metric: cloudwatch.IMetric, threshold: number, alarmDescription: string, over: { periods?: number; datapoints?: number; above?: boolean } = {}) =>
      jobAlarms.push(new cloudwatch.Alarm(this, id, {
        alarmName: resourceName(config, name),
        alarmDescription,
        metric,
        threshold,
        comparisonOperator: over.above ? cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD : cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: over.periods ?? 1,
        ...(over.datapoints ? { datapointsToAlarm: over.datapoints } : {}),
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }));
    const fiveMinutes = cdk.Duration.minutes(5);
    mailAlarm('MailJobsDlqAlarm', 'mail-jobs-dlq', mailDlq.metricApproximateNumberOfMessagesVisible({ statistic: 'Maximum', period: fiveMinutes }), 1,
      'A vault warning email (a copied credential, a deleted vault, a changed name) was tried for about 3 days and is in the DLQ, not finished. It may not have gone out, or, when an attempt had an unknown outcome, it may have: check its record, the audit log and the SES evidence before a redrive (RUNBOOK "The mail-jobs DLQ"). OK when the DLQ is empty.');
    mailAlarm('MailJobsRetrying', 'mail-jobs-retrying', new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'MailJobsRetrying', statistic: 'Maximum', period: fiveMinutes }), 1800,
      'MailJobsRetrying: a vault warning email has failed attempts for 30 minutes or more since it was queued (SES refusing or throttling, a table write failing, an email sent whose record could not be written). A send whose outcome is unknown, waiting 3 hours for its one late try, does not normally fire it: mail-jobs-late-try-pending does. It is retried for about 3 days, then goes to the DLQ, where its record and the SES evidence are checked (RUNBOOK "The mail-jobs DLQ"). A failed attempt comes at most every 15 minutes (the longest backoff step), so the alarm looks at 4 five-minute periods and fires on 1 of them: it stays on while the email is retried and is OK 20 minutes after the last failed attempt of such an age.', { periods: 4, datapoints: 1 });
    mailAlarm('MailJobsBacklog', 'mail-jobs-backlog', mailQueue.metricApproximateAgeOfOldestMessage({ statistic: 'Maximum', period: fiveMinutes }), 1800,
      'The oldest vault warning email in the queue has waited 30 minutes: the worker is not running or not keeping up. This metric leaves out messages received 3 times or more: those are in mail-jobs-retrying. An email whose send had an unknown outcome, waiting 3 hours for its one late try (in flight), may fire it too: that wait is signaled by mail-jobs-late-try-pending (MailJobsLateTryPending), and mail-jobs-unknown-outcome fires if the late try is unknown too (RUNBOOK "Background jobs").');
    // No progress: messages in the queue (waiting or in flight) and not one deleted, for 6 hours running. A stopped worker leaves messages visible and deletes none; a worker that runs and fails every attempt leaves them in flight and deletes none; steady traffic deletes some in every period, so this stays quiet. Long before the queue's 14-day retention could drop a message. A queue with no data in a period reads as 0 (FILL).
    mailAlarm('MailJobsStuck', 'mail-jobs-stuck', new cloudwatch.MathExpression({
      expression: 'IF(FILL(v, 0) + FILL(n, 0) > 0 AND FILL(d, 0) == 0, 1, 0)',
      usingMetrics: {
        v: mailQueue.metricApproximateNumberOfMessagesVisible({ statistic: 'Maximum', period: fiveMinutes }),
        n: mailQueue.metricApproximateNumberOfMessagesNotVisible({ statistic: 'Maximum', period: fiveMinutes }),
        d: mailQueue.metricNumberOfMessagesDeleted({ statistic: 'Sum', period: fiveMinutes }),
      },
      period: fiveMinutes,
      label: 'MailJobsNoProgress',
    }), 1, 'MailJobs: vault warning emails have been in the queue (waiting or being retried) for 6 hours with none deleted: the worker is stopped or every attempt fails. A message expires from the queue 14 days after it was queued: recover before then (RUNBOOK "Background jobs"). Expected while the worker is disabled on purpose. OK when a message was deleted, or the queue was empty, within the last 6 hours.', { periods: 72, datapoints: 72 });
    mailAlarm('MailJobsUnknownOutcome', 'mail-jobs-unknown-outcome', new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'MailJobsUnknownOutcome', statistic: 'Sum', period: cdk.Duration.hours(1) }), 1,
      'MailJobsUnknownOutcome: SES gave no answer to two sends of one vault warning email (the second 3 hours after the first), so the worker sends it no more. Its delivery is uncertain: the member may have it twice, once or not at all. It is not finished, audited or deleted; the message keeps failing until it is in the DLQ (mail-jobs-dlq). Check its record, the audit log and the SES evidence, then decide there (RUNBOOK "The mail-jobs DLQ").');
    mailAlarm('MailJobsLateTryPending', 'mail-jobs-late-try-pending', new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'MailJobsLateTryPending', statistic: 'Sum', period: cdk.Duration.hours(1) }), 1,
      'MailJobsLateTryPending: SES gave no answer to a send of a vault warning email (it may have gone out), so the worker sends it once more 3 hours later, by itself (log "mail job outcome unknown, sent once more later"). Do not send it by hand: wait for the late try. If its outcome is unknown too, mail-jobs-unknown-outcome fires (RUNBOOK "Background jobs").');
    mailAlarm('MailJobsDailyCountMissed', 'mail-jobs-daily-count-missed', new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'MailJobsDailyCountMissed', statistic: 'Sum', period: cdk.Duration.days(1) }), 1,
      'MailJobsDailyCountMissed: the daily-count increment for an alarm email SES accepted is unconfirmed (log "mail job daily count unconfirmed"): it may or may not have been applied. If it was not, that day\'s limit can let one more email through for the vault; an extra email is possible, not certain. Nothing to redo; look for a failing ratelimits table or throttling if it repeats (RUNBOOK "Background jobs").');
    mailAlarm('MailEnqueueFailures', 'mail-enqueue-failures', new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'MailEnqueueFailures', statistic: 'Sum', period: cdk.Duration.minutes(15) }), 1,
      'MailEnqueueFailures: a stream job could not queue a vault warning email. The mark stays on the vault row; the stream retries, then the 15-minute sweep (RUNBOOK "Background jobs").');
    mailAlarm('MailJobsWorkerErrors', 'job-errors-mail-jobs', new cloudwatch.MathExpression({
      expression: 'e + t',
      usingMetrics: { e: worker.metricErrors({ statistic: 'Sum', period: fiveMinutes }), t: worker.metricThrottles({ statistic: 'Sum', period: fiveMinutes }) },
      period: fiveMinutes,
      label: 'MailJobsWorkerErrorsAndThrottles',
    }), 1, 'The mail-jobs worker failed or was throttled. A run that fails as a whole writes no retry metric; its messages come back after the visibility timeout (RUNBOOK "Background jobs"). An OK means no new failure, not that the emails went out.');
    // A stream event source that falls behind (or stopped reading) shows in its iterator age.
    for (const [id, fn, name] of [['VaultAlarmMailerIteratorAge', alarms, 'vault-alarms'], ['VaultNamesIteratorAge', names, 'vault-names']] as const) {
      mailAlarm(id, `job-iterator-age-${name}`, fn.metric('IteratorAge', { statistic: 'Maximum', period: fiveMinutes }), 3_600_000,
        `The stream job "${name}" is more than an hour behind the vaults stream, which keeps a record for 24 hours. Look at its errors and the event source (RUNBOOK "Background jobs").`);
    }
    // The check behind both streams: a stream that is not read runs nothing
    // and fails nothing, and one that gave up on a record does not come
    // back to it. Every 15 minutes each job looks for rows whose mark is
    // more than 10 minutes old and handles them as it handles a record. A
    // schedule on each function, not a third job: a job of its own would
    // need every right the two have, in one role; this way each gains a
    // Scan of a few attributes.
    const waitingCheck = (id: string, fn: lambda.Function, jobName: JobName, alarmName: string, metricName: string, what: string) => {
      const rule = new events.Rule(this, `${id}Schedule`, {
        schedule: events.Schedule.rate(cdk.Duration.minutes(15)),
        targets: [new targets.LambdaFunction(fn, { event: events.RuleTargetInput.fromObject({ task: 'waiting' }) })],
      });
      silent(`${id}Silent`, rule, jobName, cdk.Duration.minutes(15), 4, `${what} that the stream did not handle stays unhandled, unnoticed`);
      jobAlarms.push(new cloudwatch.Alarm(this, id, {
        alarmName: resourceName(config, alarmName),
        alarmDescription: `${metricName}: ${what} has been waiting for more than half an hour on a vault's row, and the 15-minute check could not handle it either (RUNBOOK "Background jobs"). OK when none is waiting.`,
        metric: new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName, statistic: 'Maximum', period: cdk.Duration.minutes(15) }),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 1,
        treatMissingData: cloudwatch.TreatMissingData.IGNORE, // written at every run; no run is the alarm above
      }));
    };
    // SES refuses an address, or us: the worker tries again with its backoff
    // for about 3 days, so this stays on while that lasts.
    const mailsRefused = (id: string, name: string, metricName: string, what: string) =>
      jobAlarms.push(orphanAlarm(id, name, metricName,
        `${metricName}: SES refused (MessageRejected) ${what}. Either the member's address or our own sender identity is the reason: look at SES first. The mail-jobs worker tries again with its backoff for about 3 days, then the message goes to the DLQ (in staging, whose SES sandbox refuses unverified addresses, it is given up at once and audited) (RUNBOOK "Background jobs"). An OK means no refusal in the last hour.`));
    mailsRefused('VaultAlarmMailsRefused', 'vault-alarm-mail-refused', 'VaultAlarmMailsRefused', 'an email about a copied credential or a deleted vault');
    mailsRefused('NameChangeMailsRefused', 'name-change-mail-refused', 'NameChangeMailsRefused', 'an email about a changed name');
    waitingCheck('VaultAlarmsWaiting', alarms, JOBS.vaultAlarmsWaiting, 'vault-alarms-waiting', 'VaultAlarmsWaiting', "an email about a copied credential or a deleted vault");
    waitingCheck('VaultNamesWaiting', names, JOBS.vaultNamesWaiting, 'vault-names-waiting', 'VaultNameChangesWaiting', 'a name change sent by a vault');
    // Counted recovery attempts (MEMBER-API 2.7.0, release R): the backstop
    // that mails the member for every attempt whatever the phone does
    // (lambda/jobs/vault-attempts.ts). A schedule, not a stream of the
    // request table: no stream to enable in the vault account and no stream
    // ARN to carry into context after a deploy; the open slots live as long
    // as their recovery, so a 5-minute sweep misses none; the table is small.
    const attempts = job('VaultAttemptsJob', 'lambda/jobs/vault-attempts.ts', cdk.Duration.minutes(2), vaultApiRoleName(config, 'vault-attempts'));
    g(attempts, 'members', ['GetItem']);
    g(attempts, 'audit', ['PutItem']);
    vaultGrants(attempts, 'vault-attempts');
    attempts.addToRolePolicy(sesSend);
    const attemptsRule = new events.Rule(this, 'VaultAttemptsSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(5)),
      targets: [new targets.LambdaFunction(attempts)],
    });
    silent('VaultAttemptsSilent', attemptsRule, JOBS.vaultAttempts, cdk.Duration.minutes(5), 4, 'a member may not be emailed about an attempt to recover their vault');
    // The job runs, but its emails keep failing. A failed notice is tried
    // again once its claim is 5 minutes old, so every run or every other
    // one: 3 failed runs of the last 6.
    const noticeFailing = (id: string, name: string, metricName: string, what: string) =>
      jobAlarms.push(new cloudwatch.Alarm(this, id, {
        alarmName: resourceName(config, name),
        alarmDescription: `${metricName}: for half an hour VettID has not been able to tell a member about ${what} (email, audit or a table write), in the job vault-attempts or while the member's app asked. It is tried again for 2 to 4 hours, then given up, and the OK then does not mean the member was told (RUNBOOK "Background jobs").`,
        metric: heldMetric(metricName),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 6,
        datapointsToAlarm: 3,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }));
    noticeFailing('RecoveryAttemptNoticeFailing', 'recovery-attempt-notice-failing', 'RecoveryAttemptNoticeFailures', 'an attempt to recover their vault');
    noticeFailing('RecoveryCancelNoticeFailing', 'recovery-cancel-notice-failing', 'RecoveryCancelNoticeFailures', 'a recovery canceled from their phone');
    // Release notices (VAULT-RELEASES §3.5, §10.2; W8): daily, emails the
    // members whose vault is sealed to an ending release (90/30/7/1 days
    // before ends_at, then "ended") or to one an urgent security release
    // fixes. Reads the release rows and the sealed-release index only; each
    // notice sent is recorded in the ratelimits table.
    const notices = job('VaultNoticeJob', 'lambda/jobs/vault-notices.ts', cdk.Duration.seconds(NOTICES_TIMEOUT_S), vaultApiRoleName(config, 'vault-notices'));
    g(notices, 'members', ['GetItem']);
    tableGrant(this, config, notices, 'ratelimits', ['GetItem', 'PutItem'], { leadingKeys: ['vault-notice#*'] });
    tableGrant(this, config, notices, 'ratelimits', ['PutItem', 'DeleteItem'], { leadingKeys: ['vault-notices-lock'] });
    g(notices, 'audit', ['PutItem']);
    vaultGrants(notices, 'vault-notices');
    notices.addToRolePolicy(sesSend);
    notices.addEnvironment('AWS_REQUEST_TIMEOUT_MS', String(REQUEST_TIMEOUT_MS));
    // The stage's own public release log (generated from its signed manifest):
    // the notes links and summaries in every email, and urgent security releases.
    notices.addEnvironment('RELEASE_LOG_URL', releaseLogBaseUrl(config));
    const noticesRule = new events.Rule(this, 'VaultNoticeSchedule', {
      schedule: events.Schedule.cron({ minute: '0', hour: '15' }), // 15:00 UTC daily: daytime in the Americas and Europe
      targets: [new targets.LambdaFunction(notices)],
    });
    // Written by every daily run, 0 included: missing data keeps the state,
    // so the alarm lasts until a run has no refused address.
    jobAlarms.push(new cloudwatch.Alarm(this, 'VaultNoticesRefused', {
      alarmName: resourceName(config, 'vault-notices-refused'),
      alarmDescription: 'VaultNoticesRefused: SES refused the address of a member (or of every member: then look at SES) whose vault release is ending or has an urgent fix, so they were not emailed. Tried again every day while the notice is due (RUNBOOK "Background jobs"). OK when a daily run has no refused address.',
      metric: new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'VaultNoticesRefused', statistic: 'Maximum', period: cdk.Duration.hours(1) }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.IGNORE,
    }));
    silent('VaultNoticesSilent', noticesRule, JOBS.vaultNotices, cdk.Duration.hours(1), 26, 'members may not be emailed that their vault release is ending or has an urgent fix');

    // A pause must not be forgotten (RUNBOOK "Pausing the vault service"):
    // every 5 minutes the watcher writes VaultServicePaused (EMF, no
    // PutMetricData right); one alarm reports a pause and its end, another
    // a pause still on after a day. Every write to the parameter is also
    // emailed by VettidOrgAuditStack's rule (both stages).
    const watch = job('VaultServiceWatch', 'lambda/jobs/vault-service-watch.ts', cdk.Duration.seconds(30));
    readSwitch(watch);
    const watchRule = new events.Rule(this, 'VaultServiceWatchSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(5)),
      targets: [new targets.LambdaFunction(watch)],
    });
    const pausedMetric = (period: cdk.Duration) =>
      new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'VaultServicePaused', statistic: 'Maximum', period });
    const pausedAlarms = [
      new cloudwatch.Alarm(this, 'VaultServicePaused', {
        alarmName: resourceName(config, 'vault-service-paused'),
        alarmDescription: 'The vault service is paused: enroll, unlock and recovery answer 503 (RUNBOOK "Pausing the vault service"). OK when resumed.',
        metric: pausedMetric(cdk.Duration.minutes(5)),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 1,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
      new cloudwatch.Alarm(this, 'VaultServicePaused24h', {
        alarmName: resourceName(config, 'vault-service-paused-24h'),
        alarmDescription: 'The vault service has been paused for 24 hours (RUNBOOK "Pausing the vault service"): resume it or say why not.',
        metric: pausedMetric(cdk.Duration.hours(1)),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        evaluationPeriods: 24,
        datapointsToAlarm: 24,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }),
    ];
    // Both alarms above read missing data as "not paused", so a watcher
    // that stops writing would silence them. The watcher writes the metric
    // every run in both states (1 or 0), so its absence is the one signal
    // that covers every way it can stop: a failed run (unreadable switch),
    // a timeout, throttling, a disabled schedule, a broken EMF line. An
    // alarm on the function's Errors would see only the first.
    const watchSilent = new cloudwatch.Alarm(this, 'VaultServiceWatchSilent', {
      alarmName: resourceName(config, 'vault-service-watch-silent'),
      alarmDescription: 'VaultServicePaused has not been written for 20 minutes: the VaultServiceWatch job is failing or not running, so a pause would go unreported (RUNBOOK "Pausing the vault service"). OK when it writes again.',
      metric: new cloudwatch.Metric({ namespace: 'VettID/MemberApi', metricName: 'VaultServicePaused', statistic: 'SampleCount', period: cdk.Duration.minutes(5) }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      evaluationPeriods: 4,
      datapointsToAlarm: 4,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    });
    coversSchedule(watchSilent, watchRule);
    // Production's main account is the management account, home of the
    // security-alerts topic (VettidOrgAuditStack). Staging's account has no
    // topic: there the parameter-change emails are the notice.
    if (this.account === ORG.management && config.stage === 'prod') {
      const alertsTopicArn = `arn:${this.partition}:sns:${this.region}:${this.account}:${resourceName(config, 'security-alerts')}`;
      const action = { bind: () => ({ alarmActionArn: alertsTopicArn }) };
      for (const a of pausedAlarms) a.addAlarmAction(action);
      for (const a of removalAlarms) a.addAlarmAction(action);
      for (const a of startOverAlarms) a.addAlarmAction(action);
      for (const a of orphanAlarms) a.addAlarmAction(action);
      for (const a of deletionAlarms) a.addAlarmAction(action);
      typedCeiling.addAlarmAction(action);
      pausedAlarms[0].addOkAction(action); // "resumed"; the 24 h alarm's OK would say it twice
      watchSilent.addAlarmAction(action);
      watchSilent.addOkAction(action); // the watch is back
      for (const a of jobAlarms) {
        a.addAlarmAction(action);
        a.addOkAction(action);
      }
    }

    // The vaults stream is in the vault account (cross-account event source:
    // its stream policy admits this role). Its ARN carries a creation label,
    // so it comes from context after VettidOrgVaultStack's first deploy.
    const streamArn = vaultCfg.vaultsStreamArn;
    const streamPrefix = `${vaultTableArn(config, vaultCfg, 'vaults')}/stream/`;
    if (streamArn && !streamArn.startsWith(streamPrefix)) {
      throw new Error(`vaultsStreamArn must be a stream of ${vaultTableArn(config, vaultCfg, 'vaults')}`);
    }
    if (streamArn) {
      const vaultsTable = dynamodb.Table.fromTableAttributes(this, 'VaultsTable', {
        tableArn: vaultTableArn(config, vaultCfg, 'vaults'),
        tableStreamArn: streamArn,
      });
      alarms.addEventSource(
        new sources.DynamoEventSource(vaultsTable, {
          startingPosition: lambda.StartingPosition.LATEST,
          batchSize: 10,
          retryAttempts: 3,
          bisectBatchOnError: true,
          onFailure: new sources.SqsDlq(failures.queue),
          filters: [
            lambda.FilterCriteria.filter({ eventName: lambda.FilterRule.isEqual('MODIFY'), dynamodb: { NewImage: { alarm_pending: { BOOL: lambda.FilterRule.isEqual(true) } } } }),
            // MEMBER-API 2.7.1 (VAULT-HOST-PROTOCOL P15): a deleted vault's
            // row kept for the parent's attachment sweep goes once its notice
            // was handled and the sweep is done (att_sweep_pending removed).
            lambda.FilterCriteria.filter({
              eventName: lambda.FilterRule.isEqual('MODIFY'),
              dynamodb: {
                NewImage: {
                  state: { S: lambda.FilterRule.isEqual('deleted') },
                  att_sweep_pending: { BOOL: lambda.FilterRule.notExists() },
                  alarm: { M: { kind: { S: lambda.FilterRule.isEqual('vault_deleted') }, handled_at: { N: lambda.FilterRule.exists() } } },
                },
              },
            }),
          ],
        }),
      );
      names.addEventSource(
        new sources.DynamoEventSource(vaultsTable, {
          startingPosition: lambda.StartingPosition.LATEST,
          batchSize: 10,
          retryAttempts: 3,
          bisectBatchOnError: true,
          onFailure: new sources.SqsDlq(failures.queue),
          filters: [lambda.FilterCriteria.filter({ eventName: lambda.FilterRule.isEqual('MODIFY'), dynamodb: { NewImage: { name_change_pending: { BOOL: lambda.FilterRule.isEqual(true) } } } })],
        }),
      );
    } else {
      cdk.Annotations.of(this).addWarningV2(
        'vettid:vaults-stream-unset',
        `The vault alarm mailer and the vault-names job have no event source: set context ${config.stage === 'prod' ? 'vaultsStreamArn' : `${config.stage}VaultsStreamArn`} (VettidOrgVaultStack output VaultsStreamArn)`,
      );
    }

    publishRef(this, config, 'member-api/domain', cdk.Fn.select(2, cdk.Fn.split('/', api.apiEndpoint)));
    publishRef(this, config, 'member-api/start-over-cancel-fn-arn', startOverCancel.functionArn);
    publishRef(this, config, 'member-api/member-vaults-fn-arn', memberVaults.functionArn);
  }
}
