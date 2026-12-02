import { randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { Attempt, Counters, LIMITS, OUTCOMES, SessionRecord, Snack, SnackStore, WriteResult, emptyCounters, outcomeCounter } from './core';

/**
 * The snack store in one DynamoDB table (pk, sk; TTL attribute `ttl`, in
 * seconds). Items:
 *
 *   S#<session>  S             the session: keys, claim, counters
 *   S#<session>  CH#<challenge> a challenge (snack, expires_ms)
 *   S#<session>  A#<ms>#<rand>  an attempt (at_ms, snack, outcome)
 *   C#<claim>    C             claim id -> session id
 *   RATE#<min>   R             sessions started in that minute
 *
 * Every item expires with its session (24 h); DynamoDB's TTL can lag, so
 * every read and write also checks the session's age itself.
 */
export class DynamoStore implements SnackStore {
  constructor(
    private readonly tableName: string,
    private readonly ddb: DynamoDBDocumentClient = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    }),
  ) {}

  private static ttl(ms: number): number {
    return Math.ceil(ms / 1000);
  }

  private static isConditionFailure(e: unknown): boolean {
    const name = (e as { name?: string })?.name;
    return name === 'ConditionalCheckFailedException' || name === 'TransactionCanceledException';
  }

  async countSessionStart(minute: number, cap: number, expiresMs: number): Promise<boolean> {
    try {
      await this.ddb.send(new UpdateCommand({
        TableName: this.tableName,
        Key: { pk: `RATE#${minute}`, sk: 'R' },
        UpdateExpression: 'ADD n :one SET #ttl = :ttl',
        ConditionExpression: 'attribute_not_exists(n) OR n < :cap',
        ExpressionAttributeNames: { '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':one': 1, ':cap': cap, ':ttl': DynamoStore.ttl(expiresMs) },
      }));
      return true;
    } catch (e) {
      if (DynamoStore.isConditionFailure(e)) return false;
      throw e;
    }
  }

  async createSession(s: SessionRecord): Promise<void> {
    const ttl = DynamoStore.ttl(s.created_ms + LIMITS.sessionTtlMs);
    await this.ddb.send(new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: this.tableName,
            Item: {
              pk: `S#${s.id}`, sk: 'S', id: s.id, created_ms: s.created_ms,
              key_cookie: s.key_cookie, key_cake: s.key_cake,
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
    }));
  }

  private static toSession(item: Record<string, any>): SessionRecord {
    const counters = emptyCounters();
    for (const k of Object.keys(counters) as (keyof Counters)[]) counters[k] = Number(item[k] ?? 0);
    return {
      id: item.id, created_ms: item.created_ms, key_cookie: item.key_cookie, key_cake: item.key_cake,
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
    try {
      const r = await this.ddb.send(new UpdateCommand({
        TableName: this.tableName,
        Key: { pk: `S#${sessionId}`, sk: 'S' },
        UpdateExpression: 'SET claimed_ms = :now',
        ConditionExpression: 'claim_id = :cid AND attribute_not_exists(claimed_ms) AND created_ms > :claimCutoff',
        ExpressionAttributeValues: { ':now': nowMs, ':cid': claimId, ':claimCutoff': nowMs - LIMITS.claimTtlMs },
        ReturnValues: 'ALL_NEW',
      }));
      return r.Attributes ? DynamoStore.toSession(r.Attributes) : undefined;
    } catch (e) {
      if (DynamoStore.isConditionFailure(e)) return undefined;
      throw e;
    }
  }

  /** The session's update condition: it exists and is under 24 h old. */
  private static liveCondition = 'attribute_exists(pk) AND created_ms > :cutoff';

  /** After a failed conditional write: was it the cap, or is the session gone? */
  private async limitOrGone(sessionId: string): Promise<WriteResult> {
    return (await this.getSession(sessionId)) ? 'limit' : 'gone';
  }

  async issueChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<WriteResult> {
    const expires = nowMs + LIMITS.challengeTtlMs;
    try {
      await this.ddb.send(new TransactWriteCommand({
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
      }));
      return 'ok';
    } catch (e) {
      if (DynamoStore.isConditionFailure(e)) return this.limitOrGone(sessionId);
      throw e;
    }
  }

  async consumeChallenge(sessionId: string, snack: Snack, challenge: string, nowMs: number): Promise<boolean> {
    try {
      // Single use: only one delete can satisfy the condition.
      await this.ddb.send(new DeleteCommand({
        TableName: this.tableName,
        Key: { pk: `S#${sessionId}`, sk: `CH#${challenge}` },
        ConditionExpression: 'attribute_exists(pk) AND snack = :snack AND expires_ms > :now',
        ExpressionAttributeValues: { ':snack': snack, ':now': nowMs },
      }));
      return true;
    } catch (e) {
      if (DynamoStore.isConditionFailure(e)) return false;
      throw e;
    }
  }

  async recordAttempt(sessionId: string, a: Attempt): Promise<WriteResult> {
    const capped = a.outcome !== OUTCOMES.valid;
    const counter = outcomeCounter(a.outcome);
    const adds = [`${counter} :one`];
    if (capped) adds.push('attempts :one');
    if (a.outcome === OUTCOMES.valid) adds.push(`${a.snack === 'cookie' ? 'served_cookie' : 'served_cake'} :one`);
    const sk = `A#${String(a.at_ms).padStart(13, '0')}#${randomBytes(4).toString('hex')}`;
    try {
      await this.ddb.send(new TransactWriteCommand({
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
      }));
      return 'ok';
    } catch (e) {
      if (DynamoStore.isConditionFailure(e)) return this.limitOrGone(sessionId);
      throw e;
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
