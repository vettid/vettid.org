import { SaltStore, newSalt } from './request-log';
import { Attempt, LIMITS, OUTCOMES, SessionRecord, Snack, SnackStore, WriteResult, outcomeCounter } from './core';

/**
 * The snack store in memory: for the unit tests and the local dev server
 * (scripts/snacks/dev-server.ts). Same rules as dynamo-store.ts.
 */
export class MemoryStore implements SnackStore, SaltStore {
  readonly sessions = new Map<string, SessionRecord>();
  readonly claims = new Map<string, string>();
  readonly challenges = new Map<string, { snack: Snack; expires_ms: number }>();
  readonly attempts = new Map<string, Attempt[]>();
  readonly minutes = new Map<number, number>();
  readonly salts = new Map<string, Buffer>();

  constructor(private readonly now: () => number = Date.now) {}

  private live(id: string): SessionRecord | undefined {
    const s = this.sessions.get(id);
    return s && this.now() < s.created_ms + LIMITS.sessionTtlMs ? s : undefined;
  }

  async countSessionStart(minute: number, cap: number): Promise<boolean> {
    const n = this.minutes.get(minute) ?? 0;
    if (n >= cap) return false;
    this.minutes.set(minute, n + 1);
    return true;
  }

  async createSession(s: SessionRecord): Promise<void> {
    this.sessions.set(s.id, structuredClone(s));
    this.claims.set(s.claim_id, s.id);
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const s = this.live(id);
    return s && structuredClone(s);
  }

  async claimSession(claimId: string): Promise<string | undefined> {
    return this.claims.get(claimId);
  }

  async markClaimed(sessionId: string, claimId: string, nowMs: number): Promise<SessionRecord | undefined> {
    const s = this.live(sessionId);
    if (!s || s.claim_id !== claimId || s.claimed_ms !== undefined || nowMs >= s.created_ms + LIMITS.claimTtlMs) return undefined;
    s.claimed_ms = nowMs;
    return structuredClone(s);
  }

  async issueChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<WriteResult> {
    const s = this.live(sessionId);
    if (!s) return 'gone';
    if (s.counters.challenges >= LIMITS.challenges) return 'limit';
    s.counters.challenges += 1;
    this.challenges.set(`${sessionId}|${challenge}`, { snack, expires_ms: nowMs + LIMITS.challengeTtlMs });
    return 'ok';
  }

  async consumeChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<boolean> {
    const k = `${sessionId}|${challenge}`;
    const c = this.challenges.get(k);
    if (!c || c.snack !== snack || nowMs >= c.expires_ms) return false;
    this.challenges.delete(k);
    return true;
  }

  async recordAttempt(sessionId: string, a: Attempt): Promise<WriteResult> {
    const s = this.live(sessionId);
    if (!s) return 'gone';
    const capped = a.outcome !== OUTCOMES.valid;
    if (capped && s.counters.attempts >= LIMITS.attempts) return 'limit';
    if (capped) s.counters.attempts += 1;
    s.counters[outcomeCounter(a.outcome)] += 1;
    if (a.outcome === OUTCOMES.valid) s.counters[a.snack === 'gpu' ? 'served_gpu' : 'served_root'] += 1;
    const list = this.attempts.get(sessionId) ?? [];
    list.push({ ...a });
    this.attempts.set(sessionId, list);
    return 'ok';
  }

  async daySalt(day: string): Promise<Buffer> {
    let s = this.salts.get(day);
    if (!s) {
      s = newSalt();
      this.salts.set(day, s);
    }
    return s;
  }

  async history(sessionId: string, limit: number): Promise<Attempt[]> {
    return [...(this.attempts.get(sessionId) ?? [])].reverse().slice(0, limit);
  }
}
