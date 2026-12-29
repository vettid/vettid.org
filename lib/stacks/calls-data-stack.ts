import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';
import { AppConfig, resourceName } from '../config';
import { ownerTrust } from '../constructs/owner-trust';
import { publishRef } from '../constructs/ssm-refs';

export interface VettidOrgCallsDataStackProps extends cdk.StackProps {
  /** The staging configuration (`config.calls` is set). */
  readonly config: AppConfig;
}

/** The TURN secret's key (CALLING-SERVICE §8.2, §8.3). */
export const CALLS_KEY_ALIAS = 'alias/vettid-org-calls';
/** Where the calling service's alarms go (§10): a topic of its own, emailed to the admin address. */
export const CALLS_ALERTS_TOPIC_NAME = 'vettid-org-calls-alerts';
/**
 * The one secret (§8.3), `vettid-org/<stage>/calls/turn-secret`. No stack
 * creates it: the operator does, with `callsctl secret new`, and the stacks
 * refer to it by name only (the lesson of vettid.org #216; as the push
 * gateway's secrets).
 */
export const callsSecretName = (config: Pick<AppConfig, 'stage'>): string => `vettid-org/${config.stage}/calls/turn-secret`;
/** `vettid-org-<stage>-calls[-thing]`. */
export const callsName = (config: AppConfig, thing?: string): string => resourceName(config, `calls${thing ? `-${thing}` : ''}`);
/** §10: the issuer's log, 14 days (starts and errors only; never a request). */
export const callsIssuerLogGroupName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/calls-issuer`;
/** §10: the server host's log, 14 days (the agent's errors; coturn's own log is discarded on the instance). */
export const callsServerLogGroupName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/calls-server`;
/**
 * The issuer function's role and the server instance's role: fixed names,
 * because the key policy names them before they exist (a role that does not
 * exist yet matches nobody).
 */
export const callsIssuerRoleName = (config: AppConfig): string => callsName(config, 'issuer');
export const callsServerRoleName = (config: AppConfig): string => callsName(config, 'server');
/** (0.3.0, §8.5) The certificate renewer's role: a fixed name, for the TLS key's policy. */
export const callsRenewerRoleName = (config: AppConfig): string => callsName(config, 'renewer');

/** (0.3.0, §8.5) The TLS certificate's key: apart from the TURN secret's, which only the operator may encrypt under (§8.3). */
export const CALLS_TLS_KEY_ALIAS = 'alias/vettid-org-calls-tls';
/**
 * (0.3.0, §8.5) The two secrets under the TLS key, `{ key, chain }` and the
 * ACME account. As the TURN secret, no stack creates them: the operator
 * creates both empty (`{}`), and the renewer only puts values.
 */
export const callsTlsCertSecretName = (config: Pick<AppConfig, 'stage'>): string => `vettid-org/${config.stage}/calls/tls-cert`;
export const callsAcmeAccountSecretName = (config: Pick<AppConfig, 'stage'>): string => `vettid-org/${config.stage}/calls/acme-account`;
/**
 * (0.3.0, §8.5) The server's TLS status for the issuer, a standard `String`
 * SSM parameter (not a secret): the service stack makes it while TLS is
 * switched on; the server's role puts it, the issuer's reads it.
 */
export const callsTurnsStatusParamName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/calls/turns-status`;
/** (0.3.0, §8.5, §10) The renewer's log, 14 days: one line per run, never a key, a token or a record value. */
export const callsRenewerLogGroupName = (config: Pick<AppConfig, 'stage'>): string => `/vettid-org/${config.stage}/calls-renewer`;
/** The metrics namespace of the issuer and of `turn-agent` (§10). */
export const callsMetricsNamespace = (config: Pick<AppConfig, 'stage'>): string => `vettid-org/${config.stage}/calls`;

/**
 * What the calling service keeps between deployments (CALLING-SERVICE §8.2),
 * apart from the services so those deploy and fail freely (RUNBOOK "CDK
 * conventions"; PUSH-GATEWAY §10.1 "As built"). Stateful: termination
 * protection, and everything here is retained.
 *
 *  - **The key** `alias/vettid-org-calls`, with the push key's policy:
 *    `kms:Decrypt` (through Secrets Manager, for the one secret) to the
 *    issuer's role and the server's role, and to the owner's Identity
 *    Center role, which alone creates and rotates the secret. Nobody else
 *    can read it; the administrator statement carries no cryptographic
 *    action and no `kms:CreateGrant`.
 *  - **Not the secret.** Created by the operator under the key.
 *  - (0.3.0, §8.5) **The TLS key** `alias/vettid-org-calls-tls`, for the
 *    two secrets `vettid-org/<stage>/calls/tls-cert` and
 *    `.../acme-account` (created empty by the operator, not here). The
 *    renewer's role may encrypt and decrypt for both; the server's role
 *    may decrypt the certificate secret only; the owner's role may create
 *    the secrets and put values (`GenerateDataKey`) but not read them: its
 *    `Decrypt` is only Secrets Manager's key-access check at creation
 *    (encryption context `SecretVersionId` = `RequestToValidateKeyAccess`).
 *    The issuer has nothing under it. No `kms:CreateGrant`.
 *  - **The log groups** `/vettid-org/<stage>/calls-issuer`,
 *    `/vettid-org/<stage>/calls-server` and (0.3.0)
 *    `/vettid-org/<stage>/calls-renewer`, 14 days: here, not with the
 *    services, because a service stack whose first deployment fails is
 *    rolled back and deleted and its log must survive that.
 *  - **The alarm topic** `vettid-org-calls-alerts`, emailed to the admin
 *    address (confirm the subscription once).
 *
 *  - **The server's Elastic IP**, only when context `stagingCallsTurnImage`
 *    is set (an unattached address costs $3.65 a month, so not for the
 *    handshake test). Retained.
 *
 * Not here: the server's fixed IPv6 address. An IPv6 address belongs to a
 * VPC subnet, which is the service stack's (CALLING-SERVICE §8.2); it is
 * fixed within that VPC (VettidOrgCallsStack). See the pull request's
 * open questions.
 */
export class VettidOrgCallsDataStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: VettidOrgCallsDataStackProps) {
    super(scope, id, props);
    const { config } = props;
    if (config.stage === 'prod' || !config.calls) throw new Error('VettidOrgCallsDataStack: the calling service is a staging stack (context callsStages)');

    // For the cost budget of the service (CALLING-SERVICE §8.4, §10).
    cdk.Tags.of(this).add('vettid-service', 'calls');

    const retain = cdk.RemovalPolicy.RETAIN;
    // Kept for life, but not stranded when the operation that creates them
    // rolls back (see VettidOrgPushDataStack).
    const retainOnceCreated = cdk.RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE;
    const viaSecretsManager = { StringEquals: { 'kms:ViaService': `secretsmanager.${this.region}.amazonaws.com` } };
    const secretArnOf = (name: string) => `arn:${this.partition}:secretsmanager:${this.region}:${this.account}:secret:${name}-??????`;
    const secretArn = secretArnOf(callsSecretName(config));
    const roleArn = (role: string) => `arn:${this.partition}:iam::${this.account}:role/${role}`;
    // Administration, and no cryptographic action, no kms:CreateGrant.
    const administer = () => new iam.PolicyStatement({
      sid: 'AdministerButNotDecrypt',
      principals: [new iam.AccountRootPrincipal()],
      actions: [
        'kms:Describe*', 'kms:Get*', 'kms:List*',
        'kms:CreateAlias', 'kms:UpdateAlias', 'kms:DeleteAlias',
        'kms:PutKeyPolicy', 'kms:UpdateKeyDescription',
        'kms:EnableKey', 'kms:DisableKey', 'kms:EnableKeyRotation', 'kms:DisableKeyRotation',
        'kms:TagResource', 'kms:UntagResource', 'kms:RevokeGrant', 'kms:RetireGrant',
        'kms:ScheduleKeyDeletion', 'kms:CancelKeyDeletion',
      ],
      resources: ['*'],
    });

    const key = new kms.Key(this, 'Key', {
      alias: CALLS_KEY_ALIAS,
      description: 'VettID calling service TURN secret (CALLING-SERVICE 8.3)',
      enableKeyRotation: true,
      removalPolicy: retain,
      policy: new iam.PolicyDocument({
        statements: [
          administer(),
          new iam.PolicyStatement({
            // The operator of §8.3: the owner's Identity Center role creates,
            // fills and rotates the secret (Secrets Manager needs both
            // actions of its caller under a customer-managed key).
            sid: 'OwnerWritesAndReadsSecret',
            principals: [ownerTrust(this.account)],
            actions: ['kms:GenerateDataKey', 'kms:Decrypt'],
            resources: ['*'],
            conditions: viaSecretsManager,
          }),
          ...([['Issuer', callsIssuerRoleName(config)], ['Server', callsServerRoleName(config)]] as const).map(
            ([who, role]) =>
              new iam.PolicyStatement({
                sid: `${who}Decrypts`,
                principals: [new iam.AccountRootPrincipal()],
                actions: ['kms:Decrypt'],
                resources: ['*'],
                conditions: {
                  ArnEquals: { 'aws:PrincipalArn': roleArn(role) },
                  ...viaSecretsManager,
                  StringLike: { 'kms:EncryptionContext:SecretARN': secretArn },
                },
              }),
          ),
        ],
      }),
    });
    publishRef(this, config, 'calls/key-arn', key.keyArn);

    // (0.3.0, §8.5) The TLS key: the certificate secret and the ACME account
    // secret. Every statement but the administrator's is through Secrets
    // Manager and for these secrets only (their encryption context).
    const viaSm = `secretsmanager.${this.region}.amazonaws.com`;
    const certArn = secretArnOf(callsTlsCertSecretName(config));
    const accountArn = secretArnOf(callsAcmeAccountSecretName(config));
    const tlsKey = new kms.Key(this, 'TlsKey', {
      alias: CALLS_TLS_KEY_ALIAS,
      description: 'VettID calling service TLS certificate and ACME account (CALLING-SERVICE 8.5)',
      enableKeyRotation: true,
      removalPolicy: retain,
      policy: new iam.PolicyDocument({
        statements: [
          administer(),
          // The operator creates both secrets empty (`{}`) and may put `{}`
          // later (runbooks 11, 12): GenerateDataKey. It does not read them.
          new iam.PolicyStatement({
            sid: 'OwnerCreatesSecrets',
            principals: [ownerTrust(this.account)],
            actions: ['kms:GenerateDataKey'],
            resources: ['*'],
            conditions: {
              StringEquals: { 'kms:ViaService': viaSm },
              StringLike: { 'kms:EncryptionContext:SecretARN': [certArn, accountArn] },
            },
          }),
          // CreateSecret under a customer key also has Secrets Manager call
          // Decrypt once to check the caller's access, with the version id
          // `RequestToValidateKeyAccess`, and discard the result. That call
          // only: no version the renewer wrote has that id, so the owner's
          // role cannot read the TLS key or the account key through it.
          new iam.PolicyStatement({
            sid: 'OwnerKeyAccessCheck',
            principals: [ownerTrust(this.account)],
            actions: ['kms:Decrypt'],
            resources: ['*'],
            conditions: {
              StringEquals: { 'kms:ViaService': viaSm, 'kms:EncryptionContext:SecretVersionId': 'RequestToValidateKeyAccess' },
              StringLike: { 'kms:EncryptionContext:SecretARN': [certArn, accountArn] },
            },
          }),
          new iam.PolicyStatement({
            sid: 'RenewerReadsAndPuts',
            principals: [new iam.AccountRootPrincipal()],
            actions: ['kms:GenerateDataKey', 'kms:Decrypt'],
            resources: ['*'],
            conditions: {
              ArnEquals: { 'aws:PrincipalArn': roleArn(callsRenewerRoleName(config)) },
              StringEquals: { 'kms:ViaService': viaSm },
              StringLike: { 'kms:EncryptionContext:SecretARN': [certArn, accountArn] },
            },
          }),
          new iam.PolicyStatement({
            sid: 'ServerReadsCertificate',
            principals: [new iam.AccountRootPrincipal()],
            actions: ['kms:Decrypt'],
            resources: ['*'],
            conditions: {
              ArnEquals: { 'aws:PrincipalArn': roleArn(callsServerRoleName(config)) },
              StringEquals: { 'kms:ViaService': viaSm },
              StringLike: { 'kms:EncryptionContext:SecretARN': certArn },
            },
          }),
        ],
      }),
    });
    publishRef(this, config, 'calls/tls-key-arn', tlsKey.keyArn);

    for (const [cid, name] of [
      ['IssuerLogs', callsIssuerLogGroupName(config)], ['ServerLogs', callsServerLogGroupName(config)], ['RenewerLogs', callsRenewerLogGroupName(config)],
    ]) {
      new logs.LogGroup(this, cid, { logGroupName: name, retention: logs.RetentionDays.TWO_WEEKS, removalPolicy: retainOnceCreated });
    }

    const alerts = new sns.Topic(this, 'Alerts', { topicName: CALLS_ALERTS_TOPIC_NAME, displayName: 'VettID calling service alarms' });
    alerts.applyRemovalPolicy(retain); // a deleted topic would silence every alarm that names it by ARN
    alerts.addSubscription(new subs.EmailSubscription(config.adminEmail));

    // The server's fixed IPv4 address (§8.2): phones cache it, so it outlives
    // the service stack. Only with the TURN image (context
    // stagingCallsTurnImage): an unattached address costs $3.65 a month.
    // There is no fixed IPv6 address here: see VettidOrgCallsStack.
    if (config.calls.turnImage) {
      const eip = new ec2.CfnEIP(this, 'ServerIp', { domain: 'vpc', tags: [{ key: 'Name', value: callsName(config, 'server') }] });
      eip.applyRemovalPolicy(retainOnceCreated);
      publishRef(this, config, 'calls/eip-allocation-id', eip.attrAllocationId);
      publishRef(this, config, 'calls/eip-address', eip.ref);
      new cdk.CfnOutput(this, 'ServerIpv4', { value: eip.ref });
    }

    new cdk.CfnOutput(this, 'KeyArn', { value: key.keyArn });
    new cdk.CfnOutput(this, 'TlsKeyArn', { value: tlsKey.keyArn, description: 'Create the two TLS secrets empty ({}) under this key (RUNBOOK "Calling service", TLS on 443 step 1)' });
  }
}
