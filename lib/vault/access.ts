import { AppConfig, VaultConfig, resourceName } from '../config';

/**
 * Cross-account access between the member API (its account) and the vault
 * account (docs/VAULT-RELEASES.md §8.1).
 *
 * The vault tables live in the vault account (VettidOrgVaultStack). Three
 * member API functions reach them, and the per-instance control queues,
 * with their own fixed-name roles. Cross-account access needs both sides:
 *  - the vault account's resource policies (table, stream, queue) allow
 *    exactly these grants to exactly these role ARNs; this is the boundary
 *    the vault account controls;
 *  - the member API's identity policies grant the same (member-api-stack).
 * Both are rendered from the matrix below, so they cannot drift.
 *
 * No role is assumed and nothing is imported: the role ARNs are derived from
 * fixed names, the table ARNs from fixed names and the vault account id.
 * Lambda code addresses the tables by ARN (DynamoDB accepts a table ARN as
 * TableName), so the handlers are unchanged.
 */

export const VAULT_TABLES = ['vaults', 'vault-instances', 'vault-requests', 'vault-releases'] as const;
export type VaultTable = (typeof VAULT_TABLES)[number];

export type VaultApiConsumer = 'vault' | 'cleanup' | 'vault-alarms' | 'vault-notices' | 'account-push' | 'vault-names' | 'member-vaults' | 'vault-attempts';
export const VAULT_API_CONSUMERS: VaultApiConsumer[] = ['vault', 'cleanup', 'vault-alarms', 'vault-notices', 'account-push', 'vault-names', 'member-vaults', 'vault-attempts'];

/** The vaults table's index of vaults by sealed release (keys plus user_guid and state), for the notice job (W8). */
export const SEALED_RELEASE_INDEX = 'sealed-release-index';

export interface VaultTableGrant {
  readonly table: VaultTable;
  /** DynamoDB actions without the `dynamodb:` prefix. */
  readonly actions: string[];
  /**
   * Also the table's indexes (Query on a GSI): `true` for the table and all
   * its indexes; a list for those indexes only (not the table itself).
   */
  readonly indexes?: boolean | readonly string[];
  /**
   * Fine-grained access control: the request may only name these
   * attributes (`ForAllValues:StringEquals dynamodb:Attributes`). Vacuously
   * true for a request without an attribute list, so it narrows a grant and
   * never widens it.
   */
  readonly attributes?: string[];
  /**
   * Fine-grained access control by key: the request may only name items
   * whose partition key matches one of these patterns
   * (`ForAllValues:StringLike dynamodb:LeadingKeys`).
   */
  readonly leadingKeys?: string[];
  /**
   * A Scan confined to a projection of {@link attributes} (MEMBER-API 2.9.0;
   * the host's P15 Scan uses the same conditions, lib/stacks/vault-stack.ts):
   * `dynamodb:Select` must be SPECIFIC_ATTRIBUTES when present, and the
   * request must name attributes (`Null` false), since ForAllValues alone
   * passes a request that names none, which returns every attribute.
   */
  readonly projectionOnly?: boolean;
}

export interface VaultApiAccess {
  readonly tables: VaultTableGrant[];
  /** sqs:SendMessage to the per-instance control queues. */
  readonly sendsToControlQueues: boolean;
  /** Reads the vault table's stream (Lambda event source). */
  readonly readsVaultsStream: boolean;
}

/**
 * What each member API function may do in the vault account. The API never
 * writes a lease, a sealed release, lifecycle state or a release's status;
 * the instance registry is read-only to it.
 */
export const VAULT_API_ACCESS: Record<VaultApiConsumer, VaultApiAccess> = {
  // /api/vault: alternate channel (VAULT-MESSAGING §11).
  vault: {
    tables: [
      { table: 'vaults', actions: ['GetItem'] },
      // Its own attributes only (MEMBER-API 2.0.0 adds the pending app key
      // and the pointer's setup-code issuance; 2.1.0 the start-over's
      // `deletion`); never `app_key` or `credential_backup`, which only the
      // enclave host writes.
      { table: 'vaults', actions: ['PutItem', 'UpdateItem'], attributes: ['vault_id', 'user_guid', 'state', 'created_at', 'updated_at', 'current_vault_id', 'recovery', 'app_key_pending', 'enroll_live', 'deletion'] },
      { table: 'vault-instances', actions: ['GetItem', 'Query'], indexes: true },
      { table: 'vault-requests', actions: ['GetItem', 'PutItem', 'UpdateItem'] },
      { table: 'vault-releases', actions: ['GetItem', 'Query'], indexes: true },
      { table: 'vault-releases', actions: ['UpdateItem'], attributes: ['release', 'start_requested_at', 'start_requests'] },
    ],
    sendsToControlQueues: true,
    readsVaultsStream: false,
  },
  // Daily cleanup: canceled accounts' vaults are asked to delete themselves
  // (§12.5); never-sealed rows and pointer rows are deleted here. Every 5
  // minutes (MEMBER-API 2.1.0): start-overs past their 24 h, marked in the
  // API's `deletion` (state, queued_at). Daily (MEMBER-API 2.6.5): a vault
  // whose member row is gone gets `orphan_seen_at` at first sight (cleared
  // if the member row is back). `orphan_hold` is an operator's, set by
  // hand; the job only reads it. Every 5 minutes (MEMBER-API 2.10.0): a row
  // with the host-written `deleting_at` is sent `delete_resume` (on the
  // control queues, as `delete` is) and gets `deletion_resumed_at`; the job
  // reads `deleting_at` (its Scan) and never writes it. MEMBER-API 2.11.0:
  // the account deletion writes `account_deleted_at` on each vault row it
  // asks, before it asks.
  cleanup: {
    tables: [
      { table: 'vaults', actions: ['Query', 'Scan', 'DeleteItem'], indexes: true },
      { table: 'vaults', actions: ['UpdateItem'], attributes: ['vault_id', 'deletion_requested_at', 'deletion', 'orphan_seen_at', 'deletion_resumed_at', 'account_deleted_at'] },
      { table: 'vault-instances', actions: ['GetItem', 'Query'], indexes: true },
      { table: 'vault-releases', actions: ['GetItem'] },
      { table: 'vault-releases', actions: ['UpdateItem'], attributes: ['release', 'start_requested_at', 'start_requests'] },
    ],
    sendsToControlQueues: true,
    readsVaultsStream: false,
  },
  // Credential-clone alarms and deletion notices (§11.5, §12.5), fed by the
  // vaults stream, and every 15 minutes a Scan for alarms still pending and
  // for deleted rows whose follow-up is due (five attributes: its filter
  // names `state` and `att_sweep_pending`); reads the row (the stream brings it whole
  // anyway), may only clear the alarm flag, stamp the alarm and delete a
  // deleted vault's rows. MEMBER-API 2.11.0: before it deletes a deleted vault's
  // row it puts the record kept for 90 days (`vdeleted#<vault_id>`, the
  // vault's app public keys), and no other item of the request table; it
  // reads that record (2.14.2) to know a notice handled before.
  'vault-alarms': {
    tables: [
      { table: 'vaults', actions: ['GetItem'] },
      { table: 'vaults', actions: ['Scan'], attributes: ['vault_id', 'alarm', 'alarm_pending', 'state', 'att_sweep_pending'], projectionOnly: true },
      { table: 'vaults', actions: ['UpdateItem'], attributes: ['vault_id', 'alarm', 'alarm_pending'] },
      { table: 'vaults', actions: ['DeleteItem'] },
      { table: 'vault-requests', actions: ['GetItem', 'PutItem'], leadingKeys: ['vdeleted#*'] },
    ],
    sendsToControlQueues: false,
    readsVaultsStream: true,
  },
  // Daily release notices (VAULT-RELEASES §3.5, §10.2; W8): reads the
  // release rows, and finds the vaults sealed to a release through an index
  // that projects only vault_id, user_guid and state. Writes nothing here.
  'vault-notices': {
    tables: [
      { table: 'vault-releases', actions: ['Query'], indexes: true },
      { table: 'vaults', actions: ['Query'], indexes: [SEALED_RELEASE_INDEX] },
    ],
    sendsToControlQueues: false,
    readsVaultsStream: false,
  },
  // The account snapshot to a running vault (MEMBER-API 2.0.0, VAULT-MESSAGING
  // 0.15.0 §11.13): reads the member's vault and its lease, writes the
  // response slot and sends the op `account` to the leaseholder's queue.
  // Never starts anything; writes nothing on the vault row.
  'account-push': {
    tables: [
      { table: 'vaults', actions: ['GetItem'] },
      { table: 'vault-instances', actions: ['GetItem'] },
      { table: 'vault-requests', actions: ['PutItem'] },
    ],
    sendsToControlQueues: true,
    readsVaultsStream: false,
  },
  // The admin API's Delete asks whether a member still has a vault
  // (MEMBER-API 2.6.5, ADMIN-API "People"): Query on the table (consistent
  // reads of the pointer row and each vault row) and on the user-index.
  // Nothing else: it writes nothing and sends nothing.
  'member-vaults': {
    tables: [
      { table: 'vaults', actions: ['Query'] },
      { table: 'vaults', actions: ['Query'], indexes: ['user-index'] },
    ],
    sendsToControlQueues: false,
    readsVaultsStream: false,
  },
  // Counted recovery attempts (MEMBER-API 2.7.0, release R): every 5
  // minutes, finds the open slots the enclave marked `recovery_attempt` that
  // were not noticed (a filtered Scan of the request table), claims and
  // marks them, writes a cancel link (PutItem), and moves the recovery's
  // `expires_at` (on the vault row, the API's own `recovery` only). It sends
  // nothing to any queue and never touches a host-written attribute.
  // (2.9.0, "A recovery cancelled from the phone") It also notices the
  // recoveries an owner app's unlock cancelled: unlock slots with the host's
  // `cancelled_recovery_id`, stalled notice rows (`rcnotice#<recovery_id>`),
  // and vault rows whose host-written `recovery_cancelled` names a recovery
  // still pending or registered (a Scan confined to three attributes). It
  // ends the recovery with a field update of the API's own `recovery`.
  'vault-attempts': {
    tables: [
      { table: 'vaults', actions: ['GetItem'] },
      { table: 'vaults', actions: ['UpdateItem'], attributes: ['vault_id', 'recovery', 'updated_at'] },
      // 2.9.0: the rows whose `recovery_cancelled` may still be unnoticed;
      // it reads `recovery_cancelled` and never writes it.
      { table: 'vaults', actions: ['Scan'], attributes: ['vault_id', 'recovery', 'recovery_cancelled'], projectionOnly: true },
      // Scan: the unnoticed attempt slots (2.9.0: and marked unlock slots,
      // stalled notice rows). PutItem: only the cancel links it mints
      // (`rcancel#<sha256>`). UpdateItem: only the notice's own attributes
      // on a slot, and `expires_at` on the slot, locator and link rows
      // (`code`, `recovery_id` and, 2.9.0, `cancelled_recovery_id` because
      // its conditions name them; dynamodb:Attributes covers every
      // attribute a request names). Every one of these updates is
      // conditional on attribute_exists, so none creates an item
      // (lambda/member/vault.ts, tested).
      { table: 'vault-requests', actions: ['Scan'] },
      { table: 'vault-requests', actions: ['PutItem'], leadingKeys: ['rcancel#*'] },
      {
        table: 'vault-requests',
        actions: ['UpdateItem'],
        attributes: [
          'request_id', 'expires_at', 'recovery_id', 'code', 'attempt_noticing', 'attempt_notice_tries', 'attempt_noticed_at', 'attempt_notice_failed',
          'cancel_noticed_at', 'cancelled_recovery_id',
        ],
      },
      // 2.9.0: the per-recovery notice of a cancel from the phone, its
      // attributes only. The one update of this job that may create an
      // item (the claim that opens a notice).
      {
        table: 'vault-requests',
        actions: ['UpdateItem'],
        leadingKeys: ['rcnotice#*'],
        attributes: ['request_id', 'vault_id', 'user_guid', 'recovery_id', 'noticing', 'notice_tries', 'noticed_at', 'notice_failed', 'expires_at'],
      },
    ],
    sendsToControlQueues: false,
    readsVaultsStream: false,
  },
  // Name changes from the vault (MEMBER-API 2.2.0, VAULT-MESSAGING 0.18.0
  // §10.8, §11.5), fed by the vaults stream, and every 15 minutes a Scan for
  // requests still pending (three attributes only): reads the vault row and
  // the member's pointer row, clears `name_change_pending` and writes
  // `name_change_result`. `name_change` is listed only because the last
  // write's condition names `name_change.seq` (dynamodb:Attributes covers
  // every attribute a request names); the job never sets it. The snapshot
  // goes out through account-push, which this job invokes.
  'vault-names': {
    tables: [
      { table: 'vaults', actions: ['GetItem'] },
      { table: 'vaults', actions: ['Scan'], attributes: ['vault_id', 'name_change', 'name_change_pending'], projectionOnly: true },
      { table: 'vaults', actions: ['UpdateItem'], attributes: ['vault_id', 'name_change', 'name_change_pending', 'name_change_result'] },
    ],
    sendsToControlQueues: false,
    readsVaultsStream: true,
  },
};

/** Fixed name of a member API function's role (in the API account). */
export function vaultApiRoleName(config: AppConfig, consumer: VaultApiConsumer): string {
  return resourceName(config, `member-${consumer}`);
}

export function vaultApiRoleArn(config: AppConfig, vault: VaultConfig, consumer: VaultApiConsumer): string {
  return `arn:aws:iam::${vault.apiAccount}:role/${vaultApiRoleName(config, consumer)}`;
}

/** The vault tables' fixed names (the same in every vault account, per stage). */
export function vaultTableName(config: AppConfig, table: VaultTable): string {
  return resourceName(config, table);
}

export function vaultTableArn(config: AppConfig, vault: VaultConfig, table: VaultTable): string {
  return `arn:aws:dynamodb:${config.region}:${vault.account}:table/${vaultTableName(config, table)}`;
}

/** The resources a grant covers: the table and all its indexes, the table alone, or only the named indexes. */
export function vaultGrantResources(config: AppConfig, vault: VaultConfig, grant: VaultTableGrant): string[] {
  const arn = vaultTableArn(config, vault, grant.table);
  if (Array.isArray(grant.indexes)) return grant.indexes.map((i: string) => `${arn}/index/${i}`);
  return grant.indexes ? [arn, `${arn}/index/*`] : [arn];
}

/** Per-instance control queues: `<prefix><instance_id>`, created by the parent. */
export function vaultControlQueuePrefix(config: AppConfig): string {
  return `${resourceName(config, 'vault-control')}-`;
}

export function vaultControlQueueArnPattern(config: AppConfig, vault: VaultConfig): string {
  return `arn:aws:sqs:${config.region}:${vault.account}:${vaultControlQueuePrefix(config)}*`;
}

export function vaultControlQueueUrlPrefix(config: AppConfig, vault: VaultConfig): string {
  return `https://sqs.${config.region}.amazonaws.com/${vault.account}/${vaultControlQueuePrefix(config)}`;
}

/** The shared dead-letter queue (created by the host stack, W6). Outside the control prefix. */
export function vaultDlqName(config: AppConfig): string {
  return resourceName(config, 'vault-dlq');
}

const attributeCondition = (attrs: string[] | undefined) =>
  attrs ? { 'ForAllValues:StringEquals': { 'dynamodb:Attributes': attrs } } : {};

const leadingKeyCondition = (keys: string[] | undefined) =>
  keys ? { 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': keys } } : {};

const projectionCondition = (g: VaultTableGrant) => {
  if (!g.projectionOnly) return {};
  if (!g.attributes?.length) throw new Error('a projection-only grant needs its attributes');
  return { StringEqualsIfExists: { 'dynamodb:Select': 'SPECIFIC_ATTRIBUTES' }, Null: { 'dynamodb:Attributes': 'false' } };
};

/** A grant's fine-grained conditions (attributes, leading keys, projection), or undefined. */
export function grantConditions(g: VaultTableGrant): Record<string, unknown> | undefined {
  const c = { ...attributeCondition(g.attributes), ...leadingKeyCondition(g.leadingKeys), ...projectionCondition(g) };
  return Object.keys(c).length ? c : undefined;
}

/**
 * Resource-policy statements (plain JSON) for one vault table: every grant of
 * every consumer on it, each to the account root of the API account narrowed
 * to the consumer's role by `aws:PrincipalArn`. (A role ARN as Principal
 * would have to exist before the vault stack deploys; this form does not.)
 */
export function vaultTableResourceStatements(config: AppConfig, vault: VaultConfig, table: VaultTable): Record<string, unknown>[] {
  const arn = vaultTableArn(config, vault, table);
  const out: Record<string, unknown>[] = [];
  for (const consumer of VAULT_API_CONSUMERS) {
    VAULT_API_ACCESS[consumer].tables.forEach((g, i) => {
      if (g.table !== table) return;
      out.push({
        Sid: sid(`MemberApi-${consumer}-${i}`),
        Effect: 'Allow',
        Principal: { AWS: `arn:aws:iam::${vault.apiAccount}:root` },
        Action: g.actions.map((a) => `dynamodb:${a}`),
        Resource: g.indexes ? vaultGrantResources(config, vault, g) : arn,
        Condition: {
          ArnEquals: { 'aws:PrincipalArn': vaultApiRoleArn(config, vault, consumer) },
          ...grantConditions(g),
        },
      });
    });
  }
  return out;
}

/** The actions a Lambda event source mapping needs on a stream. */
export const STREAM_READ_ACTIONS = ['dynamodb:DescribeStream', 'dynamodb:GetRecords', 'dynamodb:GetShardIterator'];

/** Stream resource policy for the vaults table: the stream readers only. */
export function vaultsStreamResourceStatements(config: AppConfig, vault: VaultConfig): Record<string, unknown>[] {
  const readers = VAULT_API_CONSUMERS.filter((c) => VAULT_API_ACCESS[c].readsVaultsStream);
  return readers.map((consumer) => ({
    Sid: sid(`MemberApiStream-${consumer}`),
    Effect: 'Allow',
    Principal: { AWS: `arn:aws:iam::${vault.apiAccount}:root` },
    Action: STREAM_READ_ACTIONS,
    // The policy is attached to the stream itself (whose ARN carries a
    // creation label), so "*" means that stream only.
    Resource: '*',
    Condition: { ArnEquals: { 'aws:PrincipalArn': vaultApiRoleArn(config, vault, consumer) } },
  }));
}

/**
 * The policy the parent sets on every control queue it creates (published
 * as SSM `vault/control-queue-policy`): the member API's senders may send,
 * nothing else. Same-account principals (the host role) need no statement.
 */
export function vaultControlQueuePolicy(config: AppConfig, vault: VaultConfig): Record<string, unknown> {
  const senders = VAULT_API_CONSUMERS.filter((c) => VAULT_API_ACCESS[c].sendsToControlQueues);
  return {
    Version: '2012-10-17',
    Statement: [
      {
        Sid: 'MemberApiSends',
        Effect: 'Allow',
        Principal: { AWS: `arn:aws:iam::${vault.apiAccount}:root` },
        Action: 'sqs:SendMessage',
        Resource: vaultControlQueueArnPattern(config, vault),
        Condition: { ArnEquals: { 'aws:PrincipalArn': senders.map((c) => vaultApiRoleArn(config, vault, c)) } },
      },
    ],
  };
}

const sid = (s: string) => s.replace(/[^A-Za-z0-9]/g, '');
