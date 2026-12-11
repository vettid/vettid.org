/**
 * Membership records, shared by the admin API (Phase 1b) and the member API
 * (Phase 2). See docs/ACCOUNT-ADMIN-PLAN.md §5.1 and docs/ADMIN-API.md.
 */
import type { AccountDeletion, DeletionCode } from './account-deletion';

/**
 * `withdrawn` (MEMBER-API 2.6.0): the person withdrew the request with the
 * link we emailed; the row waits, without the names, for the cleanup job to
 * remove what is left (at most 15 minutes). Never an account.
 */
export type State = 'requested' | 'registered' | 'member' | 'rejected' | 'withdrawn';
export type AccountStatus = 'active' | 'suspended' | 'canceled';

/** Row in vettid-org-members. */
export interface MemberItem {
  user_guid: string;
  email: string; // lowercased
  first_name: string;
  last_name: string;
  state: State;
  account_status: AccountStatus;
  email_verified: boolean; // SES identity verified (sandbox opt-in); refreshed by sweeps/checks
  invite_code?: string;
  created_at: string;
  updated_at: string;
  terms_version?: string;
  terms_accepted_at?: string;
  has_used_trial?: boolean;
  pin_hash?: string; // never leaves the backend
  reject_reason?: string;
  suspend_reason?: string;
  delete_after?: string; // set by the account deletion; the cleanup job deletes after this
  terms_sha256?: string; // hash of the accepted terms text
  email_updates?: boolean; // default true
  pin_prompt_dismissed?: boolean; // "skip for now" on the Getting started PIN step
  welcome_sent?: boolean; // "you can sign in" email delivered
  vault_canary?: boolean; // operator-set: may use canary vault releases (VAULT-RELEASES §10.1 step 9); never shown to the member
  /** MEMBER-API 2.2.0: when a name change from the vault was last applied (absent: the registration names). */
  name_changed_at?: string;
  /**
   * MEMBER-API 2.2.0: the request that last changed the names, and the names
   * it replaced, so a retried job run recognizes its own change
   * (lambda/jobs/vault-names.ts). `notice_pending` (2.14.2): its audit entry (`'given_up'`: the email is given up, its audit entry still owed)
   * or its email is still owed; a later run for this member settles that
   * first. Changes applied before 2.14.2 have neither it nor the times.
   */
  name_change_applied?: { vault_id: string; seq: number; first_name: string; last_name: string; notice_pending?: boolean | 'given_up'; given_up?: { reason: string; error?: string; at?: string }; audited_at?: string; mailed_at?: string };
  /**
   * MEMBER-API 2.6.0, requests only. True when the request's own
   * CreateEmailIdentity call succeeded: only then is the address's SES
   * identity this flow's to delete. `false`: it was there before. Absent:
   * a row from before 2.6.0, treated as not ours on removal.
   */
  owns_identity?: boolean;
  /** SHA-256 (hex) of the secret half of the withdrawal link's token; the link itself is only in the email. */
  withdraw_token_hash?: string;
  /** When the "we have your request" email (with the withdrawal link) was claimed; once per request. */
  request_mail_at?: string;
  /** When an admin declined the request. Rows declined before 2.6.0 have none: `updated_at` is their decline time. */
  rejected_at?: string;
  /** `withdrawn` rows: when the person withdrew (the audit event says from which state). */
  withdrawn_at?: string;
  /** MEMBER-API 2.14.0: the member's scheduled account deletion (`canceled` rows); lambda/shared/account-deletion.ts. */
  account_deletion?: AccountDeletion;
  /** MEMBER-API 2.14.0: the account deletion's email code (its HMAC only). */
  deletion_code?: DeletionCode;
}

/** Row in vettid-org-subscriptions (one per member). */
export interface SubscriptionItem {
  user_guid: string;
  type_id: string;
  type_name: string;
  status: 'trial' | 'active' | 'expired' | 'canceled';
  paid: boolean;
  started_at: string;
  expires_at: string;
}

export interface MemberView {
  user_guid: string;
  email: string;
  first_name: string;
  last_name: string;
  state: State;
  account_status: AccountStatus;
  email_verified: boolean;
  invite_code: string | null;
  created_at: string;
  updated_at: string;
  terms_version: string | null;
  pin_enabled: boolean;
  subscription: SubscriptionItem | null;
  voting_rights: boolean;
  vault_canary: boolean; // admin API only (the member API never returns this view)
}

/**
 * The one definition of voting rights (plan §5.1): a member in good standing
 * with an active, paid, unexpired subscription. A free trial does not vote.
 */
export function hasVotingRights(m: Pick<MemberItem, 'state' | 'account_status'>, sub: SubscriptionItem | null, now = new Date()): boolean {
  return (
    m.state === 'member' &&
    m.account_status === 'active' &&
    !!sub &&
    sub.status === 'active' &&
    sub.paid &&
    new Date(sub.expires_at) > now
  );
}

export function toMemberView(m: MemberItem, sub: SubscriptionItem | null): MemberView {
  return {
    user_guid: m.user_guid,
    email: m.email,
    first_name: m.first_name,
    last_name: m.last_name,
    state: m.state,
    account_status: m.account_status,
    email_verified: !!m.email_verified,
    invite_code: m.invite_code ?? null,
    created_at: m.created_at,
    updated_at: m.updated_at,
    terms_version: m.terms_version ?? null,
    pin_enabled: !!m.pin_hash,
    subscription: sub,
    voting_rights: hasVotingRights(m, sub),
    vault_canary: m.vault_canary === true,
  };
}
