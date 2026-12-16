import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { AppConfig } from '../config';

/**
 * Cross-stack references through SSM Parameter Store instead of CloudFormation
 * exports.
 *
 * Stateful stacks (pools, tables) publish IDs here; stateless stacks (APIs,
 * sites) read them at deploy time. Unlike Fn::ImportValue this never locks the
 * producer: a stateful stack can change an output without first redeploying
 * every consumer, which is what wedged the old vettid-dev stacks.
 *
 * Keys are a closed set so a typo is a compile error, not a deploy-time miss.
 */
export type SsmRefKey =
  | 'auth/member-pool-id'
  | 'auth/member-pool-arn'
  | 'auth/member-client-id'
  | 'auth/admin-pool-id'
  | 'auth/admin-pool-arn'
  | 'auth/admin-client-id'
  | 'auth/admin-login-domain'
  | 'auth/pin-pepper-secret-arn'
  | 'data/terms-bucket-name'
  | 'data/members-stream-arn'
  // The recovery request key (VettidOrgDataStack; VAULT-MESSAGING §11.14.8,
  // release R): the member API's vault function signs `recovery` and
  // `recovery_cancel` with it.
  | 'data/recovery-request-key-arn'
  | 'data/recovery-request-key-id'
  | 'relay/table-name'
  | 'relay/table-arn'
  | 'relay/blob-bucket-name'
  // The relay's network and load balancer, which the push gateway shares
  // (VettidOrgRelayStack publishes them only when a push gateway is
  // configured; PUSH-GATEWAY §10.1).
  | 'relay/vpc-id'
  | 'relay/public-subnet-ids'
  | 'relay/alb-security-group-id'
  | 'relay/https-listener-arn'
  | 'relay/alb-dns-name'
  | 'relay/alb-hosted-zone-id'
  | 'relay/alb-full-name'
  // Push gateway (VettidOrgPushDataStack), read by VettidOrgPushStack.
  | 'push/key-arn'
  | 'push/staging-zone-id'
  // Calling service (VettidOrgCallsDataStack, staging account), read by VettidOrgCallsStack.
  | 'calls/key-arn'
  // (CALLING-SERVICE 0.3.0 §8.5) The TLS certificate's key, read by the renewer's and the server's grants.
  | 'calls/tls-key-arn'
  // The TURN server's fixed Elastic IP (VettidOrgCallsDataStack, only with the TURN image).
  | 'calls/eip-allocation-id'
  | 'calls/eip-address'
  | 'member-api/domain'
  // The member API's function that cancels a member's pending vault
  // deletion and does nothing else; the admin API invokes it (it runs under
  // the cleanup job's role, which holds the right to the vault tables).
  | 'member-api/start-over-cancel-fn-arn'
  // The member API's function that lists a member's vaults that are not
  // deleted (read only); the admin API's Delete invokes it and refuses
  // while there is one.
  | 'member-api/member-vaults-fn-arn'
  // A non-prod stage's own zone (VettidOrgStageDnsStack); prod's site
  // stacks look vettid.org up instead (cached in cdk.context.json).
  | 'dns/zone-id'
  // Staging's test mailbox (VettidOrgStageTestMailStack; never in prod).
  | 'test-mail/bucket-name'
  | 'test-mail/reader-role-arn'
  | 'admin-access/egress-ip'
  | 'admin-access/site-web-acl-arn'
  // Vault account (VettidOrgVaultStack); read by the host stack and the
  // enclave host's boot script (VAULT-RELEASES §8.3), all in that account.
  | 'vault/data-bucket-name'
  | 'vault/recovery-bucket-name'
  | 'vault/host-role-arn'
  | 'vault/host-instance-profile-name'
  | 'vault/retirement-role-arn'
  | 'vault/manifest-signer-role-arn'
  | 'vault/manifest-key-arn'
  | 'vault/vaults-table-name'
  | 'vault/vault-instances-table-name'
  | 'vault/vault-requests-table-name'
  | 'vault/vault-releases-table-name'
  | 'vault/vault-releases-stream-arn'
  | 'vault/control-queue-prefix'
  | 'vault/control-queue-policy'
  | 'vault/dlq-name'
  | `vault/releases/${number}/seal-key-arn`
  // Vault host stack (VettidOrgVaultHostStack); read by the release stacks
  // and the enclave hosts' boot (vettid-vault deploy/host).
  | 'vault/dlq-arn'
  | 'vault/relay-host'
  | 'vault/host-log-group'
  | 'vault/host-security-group-id'
  | 'vault/host-subnet-ids'
  | 'vault/image-builder-infra-arn'
  | 'vault/alerts-topic-arn'
  | 'vault/smoke-key-arn'
  // The egress proxies' retained Elastic IPs, one per AZ (VAULT-HOST-EGRESS-PROXY §5.2).
  | 'vault/proxy-eip-a-allocation-id'
  | 'vault/proxy-eip-a-address'
  | 'vault/proxy-eip-b-allocation-id'
  | 'vault/proxy-eip-b-address'
  // Per release stack: its group exists (the manifest sync's `available`).
  | `vault/releases/${number}/group-name`;

export function ssmParamName(config: AppConfig, key: SsmRefKey): string {
  return `/vettid-org/${config.stage}/${key}`;
}

/** Publish a value for other stacks to read. */
export function publishRef(scope: Construct, config: AppConfig, key: SsmRefKey, value: string): ssm.StringParameter {
  return new ssm.StringParameter(scope, `Ref-${key.replace(/[^A-Za-z0-9]/g, '-')}`, {
    parameterName: ssmParamName(config, key),
    stringValue: value,
    description: `vettid.org cross-stack ref (${key}); consumers read at deploy time`,
  });
}

/**
 * Read a value published by another stack. Resolved by CloudFormation at
 * deploy time (an SSM parameter type), so the producer must be deployed first.
 */
export function readRef(scope: Construct, config: AppConfig, key: SsmRefKey): string {
  return ssm.StringParameter.valueForStringParameter(scope, ssmParamName(config, key));
}
