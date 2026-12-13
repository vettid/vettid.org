import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SaltStore } from './request-log';

/**
 * The LEASH snack demo (snacks.vettid.org; docs/SNACKS.md): the rules every
 * part of the service shares. No AWS here, so the tests and the local dev
 * server use the same code as the Lambda.
 */

export const SNACKS = ['gpu', 'root'] as const;
export type Snack = (typeof SNACKS)[number];
export const SLOT: Record<Snack, string> = { gpu: 'A1', root: 'B2' };
export const KEY_NAME: Record<Snack, string> = { gpu: 'GPU key', root: 'Root key' };
/**
 * The vault item category the claim's bundle gives both keys: one of the
 * Android app's recommended categories (ItemSpec.RECOMMENDED_CATEGORIES),
 * the password-like one.
 */
export const KEY_CATEGORY = 'login';
/** Between a key's name and the machine's address in its vault item name. */
export const NAME_SEP = ' \u00b7 ';
/** The longest key item name (the vault allows 128 bytes; the apps show 64 characters well). */
export const MAX_ITEM_NAME = 64;

/** The machine's address as the key items carry it: `snacks.vettid.org/s/<id>`. */
export const machineAddress = (origin: string, sessionId: string): string => `${new URL(origin).host}/s/${sessionId}`;

/** A key's vault item name: `GPU key · snacks.vettid.org/s/<id>`. An agent finds the machine from it. */
export const keyItemName = (snack: Snack, origin: string, sessionId: string): string =>
  `${KEY_NAME[snack]}${NAME_SEP}${machineAddress(origin, sessionId)}`;
/** What each slot sells, in words. */
export const LABEL: Record<Snack, string> = { gpu: 'GPU minutes', root: 'Root access' };
/** The answer to a valid proof. */
export const SERVED: Record<Snack, string> = { gpu: 'Here are your GPU minutes.', root: 'Root access granted.' };
/** The answer to a request with no proof. */
export const REFUSED: Record<Snack, string> = {
  gpu: 'No GPU minutes. Ask your owner through LEASH.',
  root: 'No root access. Ask your owner through LEASH.',
};

/**
 * The prize a valid vend carries (`prize.art`), the Brawndoh! Snack Machine's
 * (owner, 2026-12-04): plain data, ASCII only
 * (no escapes, backticks or URLs), at most 12 lines of 48 columns. The
 * owner's prompt may ask the agent to show it; the site asks nothing.
 */
export const PRIZE_ART: Record<Snack, string> = {
  gpu: [
    "+============================================+",
    "|        /\\/  B R A W N D O H !  /\\/         |",
    "|                GPU MINUTES                 |",
    "+============================================+",
    "|    .------.      .------.     +------+     |",
    "|   / \\    / \\    / \\    / \\    | GPU  |     |",
    "|   |  -()-  |    |  -()-  |    |      |     |",
    "|   \\ /    \\ /    \\ /    \\ /    +------+     |",
    "|    '------'      '------'                  |",
    "+===+||||||||||||||||||||||||||||||||+=======+",
    "   IT'S GOT ELECTROLYTES. AND CUDA CORES.",
    "               GPU MINUTES x1",
  ].join('\n'),
  root: [
    "+--------------------------------------------+",
    "|        /\\/  B R A W N D O H !  /\\/         |",
    "|                ROOT EDITION                |",
    "+--------------------------------------------+",
    "| root@brawndoh:~# id                        |",
    "| uid=0(root) gid=0(root) groups=0(root)     |",
    "| root@brawndoh:~# _                         |",
    "|                                            |",
    "|        *** ROOT ACCESS GRANTED ***         |",
    "|         IT'S GOT WHAT ROOTS CRAVE.         |",
    "+--------------------------------------------+",
  ].join('\n'),
};
export const PRIZE_LIMITS = { lines: 12, columns: 48 };

export const OUTCOMES = { none: 'No token', wrong: 'Wrong token', valid: 'Valid token' } as const;
export type Outcome = (typeof OUTCOMES)[keyof typeof OUTCOMES];

export const LIMITS = {
  /** Everything about a session is gone after this. */
  sessionTtlMs: 24 * 3600_000,
  /** A challenge is good for this long, once. */
  challengeTtlMs: 300_000,
  /** The vault QR's claim works once, within this time of the session's start. */
  claimTtlMs: 10 * 60_000,
  /**
   * Attempts without a valid proof (No token + Wrong token) a session
   * records. Past it they are still answered, just not recorded, so a
   * flood from the class never changes what the agent gets.
   */
  attempts: 5_000,
  /**
   * A storage backstop only: challenges a session hands out. Each is one
   * item with a 300 s TTL. With no per-session cap, one visitor's
   * challenges cannot use up the agent's; the WAF holds each address to
   * 1,500 requests per 5 minutes (5 a second), well under the API's
   * 100 a second. Many addresses at once could still reach the API
   * throttle (429s for everyone until it eases); the WAF and
   * pay-per-request billing bound what that costs.
   */
  challenges: 100_000,
  /** Sessions the whole site starts in one minute. */
  sessionsPerMinute: 60,
  /** Rows in GET /api/s/{id}/history. */
  history: 50,
};

/** The prefix of the string the vault signs; bump the version if the format ever changes. */
export const DATA_PREFIX = 'vettid-snack-v1';

export const isSnack = (s: string): s is Snack => (SNACKS as readonly string[]).includes(s);

/** 128 random bits, base64url (22 characters): session ids, claim ids, challenges. */
export const id128 = (): string => randomBytes(16).toString('base64url');
/** 256 random bits, base64url (43 characters): the snack keys and the claim secret. */
export const secret256 = (): string => randomBytes(32).toString('base64url');

export const ID_RE = /^[A-Za-z0-9_-]{22}$/;
export const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;

/** The exact text the vault signs for one vend. */
export function signedData(sessionId: string, snack: Snack, challenge: string): string {
  return `${DATA_PREFIX}|${sessionId}|${snack}|${challenge}`;
}

/**
 * HMAC-SHA-256 keyed with the key text's UTF-8 bytes (as the vault keys
 * `item.use` with a field's value: VAULT-MESSAGING §10.11), over the data's
 * UTF-8 bytes.
 */
export function hmac(keyText: string, data: string): Buffer {
  return createHmac('sha256', Buffer.from(keyText, 'utf8')).update(data, 'utf8').digest();
}

/** A proof as sent: base64 (the vault's form) or base64url, 32 bytes. Undefined if malformed. */
export function decodeProof(proof: unknown): Buffer | undefined {
  if (typeof proof !== 'string') return undefined;
  const s = proof.trim();
  if (!/^[A-Za-z0-9+/_-]{43}={0,1}$/.test(s)) return undefined;
  const b = Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  return b.length === 32 ? b : undefined;
}

/** Constant-time check of a proof against the expected HMAC. */
export function proofMatches(keyText: string, data: string, proof: unknown): boolean {
  const given = decodeProof(proof);
  const expected = hmac(keyText, data);
  if (!given) {
    // Same work either way; a malformed proof never matches.
    timingSafeEqual(expected, expected);
    return false;
  }
  return timingSafeEqual(given, expected);
}

export const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('base64url');

/** Constant-time equality of two short strings (hashes). */
export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---- storage -----------------------------------------------------------------

export interface Counters {
  no_token: number;
  wrong_token: number;
  valid_token: number;
  served_gpu: number;
  served_root: number;
  /** No token + Wrong token, for the attempt cap. */
  attempts: number;
  challenges: number;
}

export interface SessionRecord {
  id: string;
  created_ms: number;
  /** The raw key texts (the HMAC needs them). Never logged, never in a response but the claim. */
  key_gpu: string;
  key_root: string;
  claim_id: string;
  claim_hash: string;
  claimed_ms?: number;
  counters: Counters;
}

export interface Attempt {
  at_ms: number;
  snack: Snack;
  outcome: Outcome;
}

/** 'busy': concurrent writes on the session kept conflicting; the caller answers 503. */
export type WriteResult = 'ok' | 'limit' | 'gone' | 'busy';

/** Thrown by a store when concurrent writes kept conflicting (answered 503, never as a limit). */
export class StoreBusy extends Error {
  constructor() {
    super('store busy');
    this.name = 'StoreBusy';
  }
}

/**
 * What the service needs from storage. Every method that a limit or a
 * single use depends on is atomic in the DynamoDB implementation
 * (conditional writes), and in the in-memory one by construction.
 */
export interface SnackStore extends SaltStore {
  /** Counts one session start in this minute; false when over the per-minute cap. */
  countSessionStart(minute: number, cap: number, expiresMs: number): Promise<boolean>;
  createSession(s: SessionRecord): Promise<void>;
  getSession(id: string): Promise<SessionRecord | undefined>;
  /** The session a claim id belongs to. */
  claimSession(claimId: string): Promise<string | undefined>;
  /** Marks the claim used; the session (with keys) if this call was the one that claimed it. */
  markClaimed(sessionId: string, claimId: string, nowMs: number): Promise<SessionRecord | undefined>;
  /** Stores a challenge for a snack, counted against the session's challenge cap. */
  issueChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<WriteResult>;
  /** Deletes the challenge; true only if it existed, was for this snack and had not expired. */
  consumeChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<boolean>;
  /** Records an attempt and bumps its counters. No/Wrong token attempts count against the cap. */
  recordAttempt(sessionId: string, a: Attempt): Promise<WriteResult>;
  /** Newest first. */
  history(sessionId: string, limit: number): Promise<Attempt[]>;
}

export const emptyCounters = (): Counters => ({
  no_token: 0, wrong_token: 0, valid_token: 0, served_gpu: 0, served_root: 0, attempts: 0, challenges: 0,
});

/** The counter an outcome bumps. */
export function outcomeCounter(o: Outcome): 'no_token' | 'wrong_token' | 'valid_token' {
  return o === OUTCOMES.valid ? 'valid_token' : o === OUTCOMES.wrong ? 'wrong_token' : 'no_token';
}
