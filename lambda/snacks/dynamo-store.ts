import { randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { Attempt, Counters, LIMITS, OUTCOMES, SessionRecord, Snack, SnackStore, StoreBusy, WriteResult, emptyCounters, outcomeCounter } from './core';
import { SALT_BYTES, SALT_CALL_TIMEOUT_MS, SaltStore, newSalt } from './request-log';

/**
 * The snack store in one DynamoDB table (pk, sk; TTL attribute `ttl`, in
 * seconds). Items:
 *
 *   S#<session>  S             the session: keys, claim, counters
 *   S#<session>  CH#<challenge> a challenge (snack, expires_ms)
 *   S#<session>  A#<ms>#<rand>  an attempt (at_ms, snack, outcome)
 *   C#<claim>    C             claim id -> session id
 *   RATE#<min>   R             sessions started in that minute
 *   SALT#<day>   SALT          the log's daily salt (32 random bytes, UTC day)
 *
 * Every session item expires with its session (24 h); DynamoDB's TTL can
 * lag, so every read and write also checks the session's age itself. A
 * day's salt expires an hour after its UTC day ends (DynamoDB deletes
 * expired items usually within a few days); it is only ever looked up by
 * today's date.
 *
 * A failed condition (a cap, a used challenge, a gone session) and a
 * conflict with a concurrent write on the same item are told apart: a
 * transaction is cancelled for either, so its CancellationReasons decide.
 * Only ConditionalCheckFailed means limit or gone; a TransactionConflict
 * is retried (5 times, 20-100 ms apart, jittered) and then reported as
 * busy (503), never as a limit.
 */

/** What one conditional write came to. */
type Write<T> = { kind: 'ok'; out: T } | { kind: 'condition' } | { kind: 'busy' };

export interface DynamoStoreOptions {
  /** For the tests: the wait between retries. */
  sleep?: (ms: number) => Promise<void>;
}

/** Retries after a conflict before the store reports busy. */
export const CONFLICT_RETRIES = 5;
export class DynamoStore implements SnackStore, SaltStore {
  constructor(
    private readonly tableName: string,
    private readonly ddb: DynamoDBDocumentClient = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    }),
    private readonly opts: DynamoStoreOptions = {},
  ) {}

  private static ttl(ms: number): number {
    return Math.ceil(ms / 1000);
  }

  /** A write's error: a failed condition, a conflict worth retrying, or anything else (thrown). */
  static classify(e: unknown): 'condition' | 'conflict' | 'other' {
    const err = e as { name?: string; CancellationReasons?: { Code?: string }[] };
    if (err?.name === 'ConditionalCheckFailedException') return 'condition';
    if (err?.name === 'TransactionConflictException') return 'conflict';
    if (err?.name === 'TransactionCanceledException') {
      const codes = (err.CancellationReasons ?? []).map((r) => r?.Code);
      if (codes.includes('ConditionalCheckFailed')) return 'condition';
      if (codes.includes('TransactionConflict')) return 'conflict';
    }
    return 'other';
  }

  /** Sends a conditional write, retrying conflicts. */
  private async write<T>(send: () => Promise<T>): Promise<Write<T>> {
    const sleep = this.opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let attempt = 0; ; attempt += 1) {
      try {
        return { kind: 'ok', out: await send() };
      } catch (e) {
        const kind = DynamoStore.classify(e);
        if (kind === 'condition') return { kind: 'condition' };
        if (kind !== 'conflict') throw e;
        if (attempt >= CONFLICT_RETRIES) return { kind: 'busy' };
        await sleep(20 + Math.floor(Math.random() * 81));
      }
    }
  }

  async countSessionStart(minute: number, cap: number, expiresMs: number): Promise<boolean> {
    const w = await this.write(() => this.ddb.send(new UpdateCommand({
      TableName: this.tableName,
      Key: { pk: `RATE#${minute}`, sk: 'R' },
      UpdateExpression: 'ADD n :one SET #ttl = :ttl',
      ConditionExpression: 'attribute_not_exists(n) OR n < :cap',
      ExpressionAttributeNames: { '#ttl': 'ttl' },
      ExpressionAttributeValues: { ':one': 1, ':cap': cap, ':ttl': DynamoStore.ttl(expiresMs) },
    })));
    if (w.kind === 'busy') throw new StoreBusy();
    return w.kind === 'ok';
  }

  async createSession(s: SessionRecord): Promise<void> {
    const ttl = DynamoStore.ttl(s.created_ms + LIMITS.sessionTtlMs);
    const w = await this.write(() => this.ddb.send(new TransactWriteCommand({
    TransactItems: [
      {
        Put: {
          TableName: this.tableName,
          Item: {
            pk: `S#${s.id}`, sk: 'S', id: s.id, created_ms: s.created_ms,
            key_gpu: s.key_gpu, key_root: s.key_root,
            claim_id: s.claim_id, claim_hash: s.claim_hash,
            ...s.counters, ttl,
          },
          ConditionExpression: 'attribute_not_exists(pk)',
        },
      },
      {
        Put: {
          TableName: this.tableName,
          Item: { pk: `C#${s.claim_id}`, sk: 'C', session_id: s.id, ttl },
          ConditionExpression: 'attribute_not_exists(pk)',
        },
      },
    ],
    })));
    if (w.kind === 'busy') throw new StoreBusy();
    // 128 random bits each: a taken id is not worth handling.
    if (w.kind === 'condition') throw new Error('session or claim id taken');
  }

  private static toSession(item: Record<string, any>): SessionRecord {
    const counters = emptyCounters();
    for (const k of Object.keys(counters) as (keyof Counters)[]) counters[k] = Number(item[k] ?? 0);
    return {
      id: item.id, created_ms: item.created_ms, key_gpu: item.key_gpu, key_root: item.key_root,
      claim_id: item.claim_id, claim_hash: item.claim_hash, claimed_ms: item.claimed_ms, counters,
    };
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const r = await this.ddb.send(new GetCommand({ TableName: this.tableName, Key: { pk: `S#${id}`, sk: 'S' }, ConsistentRead: true }));
    if (!r.Item || Date.now() >= r.Item.created_ms + LIMITS.sessionTtlMs) return undefined;
    return DynamoStore.toSession(r.Item);
  }

  async claimSession(claimId: string): Promise<string | undefined> {
    const r = await this.ddb.send(new GetCommand({ TableName: this.tableName, Key: { pk: `C#${claimId}`, sk: 'C' }, ConsistentRead: true }));
    return r.Item?.session_id;
  }

  async markClaimed(sessionId: string, claimId: string, nowMs: number): Promise<SessionRecord | undefined> {
    const w = await this.write(() => this.ddb.send(new UpdateCommand({
      TableName: this.tableName,
      Key: { pk: `S#${sessionId}`, sk: 'S' },
      UpdateExpression: 'SET claimed_ms = :now',
      ConditionExpression: 'claim_id = :cid AND attribute_not_exists(claimed_ms) AND created_ms > :claimCutoff',
      ExpressionAttributeValues: { ':now': nowMs, ':cid': claimId, ':claimCutoff': nowMs - LIMITS.claimTtlMs },
      ReturnValues: 'ALL_NEW',
    })));
    if (w.kind === 'busy') throw new StoreBusy();
    if (w.kind === 'condition') return undefined;
    return w.out.Attributes ? DynamoStore.toSession(w.out.Attributes) : undefined;
  }

  /** The session's update condition: it exists and is under 24 h old. */
  private static liveCondition = 'attribute_exists(pk) AND created_ms > :cutoff';

  /** After a failed conditional write: was it the cap, or is the session gone? */
  private async limitOrGone(sessionId: string): Promise<WriteResult> {
    return (await this.getSession(sessionId)) ? 'limit' : 'gone';
  }

  async issueChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<WriteResult> {
    const expires = nowMs + LIMITS.challengeTtlMs;
    const w = await this.write(() => this.ddb.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: this.tableName,
            Key: { pk: `S#${sessionId}`, sk: 'S' },
            UpdateExpression: 'ADD challenges :one',
            ConditionExpression: `${DynamoStore.liveCondition} AND (attribute_not_exists(challenges) OR challenges < :cap)`,
            ExpressionAttributeValues: { ':one': 1, ':cutoff': nowMs - LIMITS.sessionTtlMs, ':cap': LIMITS.challenges },
          },
        },
        {
          Put: {
            TableName: this.tableName,
            Item: { pk: `S#${sessionId}`, sk: `CH#${challenge}`, snack, expires_ms: expires, ttl: DynamoStore.ttl(expires) },
            ConditionExpression: 'attribute_not_exists(pk)',
          },
        },
      ],
    })));
    if (w.kind === 'ok') return 'ok';
    if (w.kind === 'busy') return 'busy';
    return this.limitOrGone(sessionId);
  }

  async consumeChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<boolean> {
    // Single use: only one delete can satisfy the condition.
    const w = await this.write(() => this.ddb.send(new DeleteCommand({
      TableName: this.tableName,
      Key: { pk: `S#${sessionId}`, sk: `CH#${challenge}` },
      ConditionExpression: 'attribute_exists(pk) AND snack = :snack AND expires_ms > :now',
      ExpressionAttributeValues: { ':snack': snack, ':now': nowMs },
    })));
    if (w.kind === 'busy') throw new StoreBusy();
    return w.kind === 'ok';
  }

  async recordAttempt(sessionId: string, a: Attempt): Promise<WriteResult> {
    const capped = a.outcome !== OUTCOMES.valid;
    const counter = outcomeCounter(a.outcome);
    const adds = [`${counter} :one`];
    if (capped) adds.push('attempts :one');
    if (a.outcome === OUTCOMES.valid) adds.push(`${a.snack === 'gpu' ? 'served_gpu' : 'served_root'} :one`);
    const sk = `A#${String(a.at_ms).padStart(13, '0')}#${randomBytes(4).toString('hex')}`;
    const w = await this.write(() => this.ddb.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: this.tableName,
            Key: { pk: `S#${sessionId}`, sk: 'S' },
            UpdateExpression: `ADD ${adds.join(', ')}`,
            ConditionExpression: capped
              ? `${DynamoStore.liveCondition} AND (attribute_not_exists(attempts) OR attempts < :cap)`
              : DynamoStore.liveCondition,
            ExpressionAttributeValues: {
              ':one': 1,
              ':cutoff': a.at_ms - LIMITS.sessionTtlMs,
              ...(capped ? { ':cap': LIMITS.attempts } : {}),
            },
          },
        },
        {
          Put: {
            TableName: this.tableName,
            Item: { pk: `S#${sessionId}`, sk, at_ms: a.at_ms, snack: a.snack, outcome: a.outcome, ttl: DynamoStore.ttl(a.at_ms + LIMITS.sessionTtlMs) },
          },
        },
      ],
    })));
    if (w.kind === 'ok') return 'ok';
    if (w.kind === 'busy') return 'busy';
    return this.limitOrGone(sessionId);
  }

  /**
   * The day's log salt, shared by every instance: read it; if missing, put
   * a new one only if still missing; if that put lost a race, read the
   * winner's. Never logged.
   */
  async daySalt(day: string, expiresMs: number): Promise<Buffer> {
    const key = { pk: `SALT#${day}`, sk: 'SALT' };
    const read = async () => {
      const r = await this.ddb.send(new GetCommand({ TableName: this.tableName, Key: key, ConsistentRead: true }), { abortSignal: AbortSignal.timeout(SALT_CALL_TIMEOUT_MS) });
      const v = r.Item?.salt;
      const b = typeof v === 'string' ? Buffer.from(v, 'base64') : undefined;
      return b && b.length === SALT_BYTES ? b : undefined;
    };
    const have = await read();
    if (have) return have;
    const salt = newSalt();
    try {
      await this.ddb.send(new PutCommand({
        TableName: this.tableName,
        Item: { ...key, salt: salt.toString('base64'), ttl: DynamoStore.ttl(expiresMs) },
        ConditionExpression: 'attribute_not_exists(pk)',
      }), { abortSignal: AbortSignal.timeout(SALT_CALL_TIMEOUT_MS) });
      return salt;
    } catch (e) {
      if (DynamoStore.classify(e) !== 'condition') throw e;
      const won = await read();
      if (!won) throw new Error('day salt missing after a conflict');
      return won;
    }
  }

  async history(sessionId: string, limit: number): Promise<Attempt[]> {
    const r = await this.ddb.send(new QueryCommand({
      TableName: this.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :a)',
      ExpressionAttributeValues: { ':pk': `S#${sessionId}`, ':a': 'A#' },
      ScanIndexForward: false,
      Limit: limit,
    }));
    return (r.Items ?? []).map((i) => ({ at_ms: i.at_ms, snack: i.snack, outcome: i.outcome }));
  }
}
