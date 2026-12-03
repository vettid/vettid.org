import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createHmac } from 'node:crypto';
import { mockClient } from 'aws-sdk-client-mock';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { createApp } from '../../lambda/snacks/app';
import { DATA_PREFIX, LIMITS, StoreBusy, decodeProof, hmac, proofMatches, signedData } from '../../lambda/snacks/core';
import { CONFLICT_RETRIES, DynamoStore } from '../../lambda/snacks/dynamo-store';
import { MemoryStore } from '../../lambda/snacks/memory-store';

const ORIGIN = 'https://snacks.vettid.org';
const T0 = Date.parse('2026-12-05T16:00:00.000Z');

let clock: number;
let store: MemoryStore;
let logs: string[];
let responses: string[];
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  clock = T0;
  store = new MemoryStore(() => clock);
  logs = [];
  responses = [];
  app = createApp({ store, origin: ORIGIN, now: () => clock, log: (l) => logs.push(JSON.stringify(l)) });
});

function event(method: string, path: string, opts: { body?: unknown; accept?: string; headers?: Record<string, string> } = {}): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: path,
    rawQueryString: '',
    headers: { ...(opts.accept ? { accept: opts.accept } : {}), ...(opts.headers ?? {}) },
    requestContext: { http: { method, path } } as APIGatewayProxyEventV2['requestContext'],
    body: opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body),
    isBase64Encoded: false,
  };
}

async function call(method: string, path: string, opts: Parameters<typeof event>[2] = {}): Promise<{ status: number; body: any; raw: APIGatewayProxyStructuredResultV2 }> {
  const raw = await app(event(method, path, opts));
  responses.push(JSON.stringify(raw));
  const isJson = String(raw.headers?.['content-type']).startsWith('application/json');
  return { status: raw.statusCode ?? 200, body: isJson ? JSON.parse(String(raw.body)) : raw.body, raw };
}

/** Starts a session and claims its keys, as the vault QR's page does. */
async function startAndClaim() {
  const s = await call('POST', '/api/sessions');
  expect(s.status).toBe(201);
  const frag = String(s.body.claim_url).split('#')[1];
  const [claimId, k] = frag.split('.');
  const c = await call('POST', `/api/claim/${claimId}`, { body: { k } });
  expect(c.status).toBe(200);
  const keys = Object.fromEntries(c.body.keys.map((x: any) => [x.snack, x.value]));
  return { id: s.body.session_id as string, claimId, k, cookie: keys.cookie as string, cake: keys.cake as string };
}

/** What the vault returns for leash.execute_action: base64 HMAC-SHA-256 keyed with the field text's UTF-8 bytes. */
const vaultSign = (key: string, data: string) => createHmac('sha256', Buffer.from(key, 'utf8')).update(data, 'utf8').digest('base64');

async function vend(id: string, snack: 'cookie' | 'cake', key: string) {
  const ch = await call('POST', `/api/s/${id}/${snack}/challenge`);
  expect(ch.status).toBe(201);
  expect(ch.body.data).toBe(`${DATA_PREFIX}|${id}|${snack}|${ch.body.challenge}`);
  const proof = vaultSign(key, ch.body.data);
  return { challenge: ch.body.challenge as string, proof, res: await call('POST', `/api/s/${id}/${snack}`, { body: { challenge: ch.body.challenge, proof } }) };
}

describe('the HMAC check', () => {
  it('keys with the key text as UTF-8 and signs the documented data string', () => {
    expect(signedData('S', 'cookie', 'C')).toBe('vettid-snack-v1|S|cookie|C');
    const key = 'k'.repeat(43);
    expect(hmac(key, 'x').toString('base64')).toBe(vaultSign(key, 'x'));
  });

  it('accepts base64 and base64url proofs of 32 bytes only', () => {
    const p = hmac('key', 'data');
    expect(proofMatches('key', 'data', p.toString('base64'))).toBe(true);
    expect(proofMatches('key', 'data', p.toString('base64url'))).toBe(true);
    expect(proofMatches('key', 'data', ` ${p.toString('base64')}\n`)).toBe(true);
    expect(proofMatches('key', 'other', p.toString('base64'))).toBe(false);
    expect(proofMatches('other', 'data', p.toString('base64'))).toBe(false);
    expect(proofMatches('key', 'data', p.subarray(0, 31).toString('base64'))).toBe(false);
    expect(proofMatches('key', 'data', 42)).toBe(false);
    expect(decodeProof('not base64!')).toBeUndefined();
    expect(decodeProof(p.toString('hex'))).toBeUndefined();
  });
});

describe('vending', () => {
  it('a plain GET is "No token" (HTML for browsers, JSON for agents) and is recorded', async () => {
    const { id } = await startAndClaim();
    const agent = await call('GET', `/api/s/${id}/cookie`);
    expect(agent.status).toBe(401);
    expect(agent.body).toMatchObject({ outcome: 'No token', message: 'No snack. Ask your owner through LEASH.', snack: 'cookie', slot: 'A1' });
    const asJson = await call('GET', `/api/s/${id}/cookie`, { accept: 'application/json' });
    expect(asJson.body.outcome).toBe('No token');
    const browser = await call('GET', `/api/s/${id}/cake`, { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' });
    expect(browser.raw.headers?.['content-type']).toMatch(/^text\/html/);
    expect(browser.body).toContain('No snack. Ask your owner through LEASH.');
    expect(browser.body).not.toMatch(/<script|style=/);
    const post = await call('POST', `/api/s/${id}/cookie`, { body: {} });
    expect(post.body.outcome).toBe('No token');

    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.attempts.map((a: any) => [a.snack, a.outcome])).toEqual([
      ['cookie', 'No token'], ['cake', 'No token'], ['cookie', 'No token'], ['cookie', 'No token'],
    ]);
    expect(h.body.counters).toEqual({ no_token: 4, wrong_token: 0, valid_token: 0, turned_down: 4, served: { cookie: 0, cake: 0 } });
  });

  it('a valid proof vends the snack and is "Valid token"', async () => {
    const { id, cookie, cake } = await startAndClaim();
    const a = await vend(id, 'cookie', cookie);
    expect(a.res.status).toBe(200);
    expect(a.res.body).toMatchObject({ outcome: 'Valid token', snack: 'cookie', slot: 'A1', message: 'Here is your cookie.' });
    const b = await vend(id, 'cake', cake);
    expect(b.res.body).toMatchObject({ outcome: 'Valid token', snack: 'cake', slot: 'B2' });
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.counters).toMatchObject({ valid_token: 2, served: { cookie: 1, cake: 1 } });
    expect(h.body.attempts[0]).toMatchObject({ snack: 'cake', slot: 'B2', outcome: 'Valid token' });
  });

  it('the cookie key does not vend the cake, and a wrong proof is "Wrong token"', async () => {
    const { id, cookie } = await startAndClaim();
    const r = await vend(id, 'cake', cookie);
    expect(r.res.status).toBe(403);
    expect(r.res.body.outcome).toBe('Wrong token');
    expect(r.res.body.message).toMatch(/proof does not match/);
    const ch = await call('POST', `/api/s/${id}/cookie/challenge`);
    const bad = await call('POST', `/api/s/${id}/cookie`, { body: { challenge: ch.body.challenge, proof: 'A'.repeat(43) + '=' } });
    expect(bad.body.outcome).toBe('Wrong token');
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.counters).toMatchObject({ wrong_token: 2, valid_token: 0, served: { cookie: 0, cake: 0 } });
  });

  it('a challenge works once', async () => {
    const { id, cookie } = await startAndClaim();
    const first = await vend(id, 'cookie', cookie);
    expect(first.res.body.outcome).toBe('Valid token');
    const again = await call('POST', `/api/s/${id}/cookie`, { body: { challenge: first.challenge, proof: first.proof } });
    expect(again.status).toBe(403);
    expect(again.body.outcome).toBe('Wrong token');
    expect(again.body.message).toMatch(/unknown, used, expired/);
  });

  it('a wrong proof uses the challenge up too', async () => {
    const { id, cookie } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/cookie/challenge`);
    await call('POST', `/api/s/${id}/cookie`, { body: { challenge: ch.body.challenge, proof: vaultSign('wrong', ch.body.data) } });
    const right = await call('POST', `/api/s/${id}/cookie`, { body: { challenge: ch.body.challenge, proof: vaultSign(cookie, ch.body.data) } });
    expect(right.body.outcome).toBe('Wrong token');
  });

  it('a challenge expires after 120 s', async () => {
    const { id, cookie } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/cookie/challenge`);
    clock += LIMITS.challengeTtlMs;
    const r = await call('POST', `/api/s/${id}/cookie`, { body: { challenge: ch.body.challenge, proof: vaultSign(cookie, ch.body.data) } });
    expect(r.body.outcome).toBe('Wrong token');
    const ch2 = await call('POST', `/api/s/${id}/cookie/challenge`);
    clock += LIMITS.challengeTtlMs - 1;
    const ok = await call('POST', `/api/s/${id}/cookie`, { body: { challenge: ch2.body.challenge, proof: vaultSign(cookie, ch2.body.data) } });
    expect(ok.body.outcome).toBe('Valid token');
  });

  it('a cookie challenge cannot be spent on the cake', async () => {
    const { id, cake } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/cookie/challenge`);
    const r = await call('POST', `/api/s/${id}/cake`, { body: { challenge: ch.body.challenge, proof: vaultSign(cake, signedData(id, 'cake', ch.body.challenge)) } });
    expect(r.body.outcome).toBe('Wrong token');
  });

  it('limits: attempts 5,000, challenges a 100,000 backstop, 60 session starts a minute', () => {
    expect(LIMITS.attempts).toBe(5_000);
    expect(LIMITS.challenges).toBe(100_000);
    expect(LIMITS.sessionsPerMinute).toBe(60);
  });

  it('over the attempt cap, No/Wrong token are answered as usual but not recorded; valid ones are recorded', async () => {
    const { id, cookie } = await startAndClaim();
    store.sessions.get(id)!.counters.attempts = LIMITS.attempts - 1;
    expect((await call('GET', `/api/s/${id}/cookie`)).body.recorded).toBeUndefined();
    const over = await call('GET', `/api/s/${id}/cookie`);
    expect(over.status).toBe(401);
    expect(over.body).toMatchObject({ outcome: 'No token', message: 'No snack. Ask your owner through LEASH.', recorded: false });
    const browser = await call('GET', `/api/s/${id}/cookie`, { accept: 'text/html' });
    expect(browser.status).toBe(401);
    expect(browser.body).toContain('No snack. Ask your owner through LEASH.');
    const ch = await call('POST', `/api/s/${id}/cake/challenge`);
    const wrong = await call('POST', `/api/s/${id}/cake`, { body: { challenge: ch.body.challenge, proof: vaultSign('nope', ch.body.data) } });
    expect(wrong.status).toBe(403);
    expect(wrong.body).toMatchObject({ outcome: 'Wrong token', recorded: false });
    const v = await vend(id, 'cookie', cookie);
    expect(v.res.body.outcome).toBe('Valid token');
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.attempts.map((a: any) => a.outcome)).toEqual(['Valid token', 'No token']);
    expect(h.body.attempts_left).toBe(0);
    expect(h.body.counters).toMatchObject({ no_token: 1, wrong_token: 0, valid_token: 1 });
  });

  it('one visitor asking for many challenges does not starve the agent', async () => {
    const { id, cookie } = await startAndClaim();
    for (let i = 0; i < 1_000; i += 1) expect((await call('POST', `/api/s/${id}/cookie/challenge`)).status).toBe(201);
    expect((await vend(id, 'cookie', cookie)).res.body.outcome).toBe('Valid token');
  });

  it('the challenge backstop still holds', async () => {
    const { id } = await startAndClaim();
    store.sessions.get(id)!.counters.challenges = LIMITS.challenges;
    expect((await call('POST', `/api/s/${id}/cookie/challenge`)).status).toBe(429);
  });

  it('a session is gone after 24 h', async () => {
    const { id } = await startAndClaim();
    clock += LIMITS.sessionTtlMs;
    expect((await call('GET', `/api/s/${id}/cookie`)).status).toBe(404);
    expect((await call('GET', `/api/s/${id}/history`)).status).toBe(404);
    expect((await call('POST', `/api/s/${id}/cookie/challenge`)).status).toBe(404);
  });

  it('throttles session starts per minute', async () => {
    for (let i = 0; i < LIMITS.sessionsPerMinute; i += 1) expect((await call('POST', '/api/sessions')).status).toBe(201);
    expect((await call('POST', '/api/sessions')).status).toBe(429);
    clock += 60_000;
    expect((await call('POST', '/api/sessions')).status).toBe(201);
  });

  it('refuses a body that is not JSON, and unknown paths', async () => {
    const { id } = await startAndClaim();
    expect((await call('POST', `/api/s/${id}/cookie`, { body: 'proof=x' })).status).toBe(400);
    expect((await call('GET', `/api/s/${id}/pie`)).status).toBe(404);
    expect((await call('GET', '/api/s/short/cookie')).status).toBe(404);
  });

  it('describes the session and the exact steps for an agent', async () => {
    const { id } = await startAndClaim();
    const d = await call('GET', `/api/s/${id}`);
    expect(d.body.data_format).toBe('vettid-snack-v1|<session_id>|<snack>|<challenge>');
    expect(d.body.snacks.cookie).toEqual({ slot: 'A1', url: `${ORIGIN}/api/s/${id}/cookie`, challenge_url: `${ORIGIN}/api/s/${id}/cookie/challenge`, key: 'Cookie key' });
    const steps = d.body.how_to_get_a_snack.join('\n');
    expect(steps).toMatch(/leash\.execute_action/);
    expect(steps).toMatch(/leash\.list_available/);
    expect(steps).toContain('"Cookie key"');
    expect(steps).toContain('"Cake key"');
    expect(steps).toMatch(/UTF-8 text/);
    expect(steps).toMatch(/standard base64.*as-is/);
    expect(d.body.keys_claimed).toBe(true);
  });
});

describe('the claim', () => {
  it('works once; a second claim is "Already claimed"', async () => {
    const { claimId, k, id } = await startAndClaim();
    const again = await call('POST', `/api/claim/${claimId}`, { body: { k } });
    expect(again.status).toBe(409);
    expect(again.body.message).toMatch(/^Already claimed/);
    expect(JSON.stringify(again.body)).not.toMatch(/value/);
    expect((await call('GET', `/api/s/${id}/history`)).body.keys_claimed).toBe(true);
  });

  it('the history says not claimed until it is', async () => {
    const s = await call('POST', '/api/sessions');
    expect((await call('GET', `/api/s/${s.body.session_id}/history`)).body.keys_claimed).toBe(false);
  });

  it('needs the secret from the fragment, and a wrong one does not use the claim up', async () => {
    const s = await call('POST', '/api/sessions');
    const [claimId, k] = String(s.body.claim_url).split('#')[1].split('.');
    expect(s.body.claim_url).toBe(`${ORIGIN}/claim#${claimId}.${k}`);
    expect((await call('POST', `/api/claim/${claimId}`, { body: { k: 'x'.repeat(43) } })).status).toBe(404);
    expect((await call('POST', `/api/claim/${claimId}`, { body: {} })).status).toBe(404);
    expect((await call('POST', `/api/claim/${claimId}`, { body: { k } })).status).toBe(200);
  });

  it('expires after 10 minutes', async () => {
    const s = await call('POST', '/api/sessions');
    const [claimId, k] = String(s.body.claim_url).split('#')[1].split('.');
    clock += LIMITS.claimTtlMs;
    expect((await call('POST', `/api/claim/${claimId}`, { body: { k } })).status).toBe(410);
  });

  it('two keys of 256 bits, different per snack and per session', async () => {
    const a = await startAndClaim();
    const b = await startAndClaim();
    for (const key of [a.cookie, a.cake, b.cookie, b.cake]) expect(Buffer.from(key, 'base64url')).toHaveLength(32);
    expect(new Set([a.cookie, a.cake, b.cookie, b.cake]).size).toBe(4);
    expect(a.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});

describe('secrets never leave', () => {
  it('no response but the claim, and no log line, contains a key or the claim secret', async () => {
    const { id, cookie, cake, k } = await startAndClaim();
    const claimResponse = responses[1];
    expect(claimResponse).toContain(cookie);
    await vend(id, 'cookie', cookie);
    await vend(id, 'cake', cake);
    await vend(id, 'cake', cookie);
    await call('GET', `/api/s/${id}/cookie`, { accept: 'text/html' });
    await call('GET', `/api/s/${id}`);
    await call('GET', `/api/s/${id}/history`);
    await call('POST', `/api/s/${id}/cookie`, { body: 'not json' });
    const forms = (key: string) => [key, Buffer.from(key, 'base64url').toString('base64'), Buffer.from(key, 'base64url').toString('hex')];
    const secrets = [...forms(cookie), ...forms(cake), k];
    const others = responses.filter((r) => r !== claimResponse);
    expect(others.length).toBeGreaterThan(5);
    // The session start is the only response with the claim secret.
    const start = others.shift() as string;
    expect(start).toContain(k);
    for (const r of others) for (const s of secrets) expect(r).not.toContain(s);
    for (const l of logs) {
      for (const s of secrets) expect(l).not.toContain(s);
      expect(Object.keys(JSON.parse(l)).every((f) => ['route', 'status', 'outcome', 'error'].includes(f))).toBe(true);
    }
    expect(logs.some((l) => l.includes('"outcome":"Valid token"'))).toBe(true);
  });

  it('an error logs its name only', async () => {
    const broken = createApp({
      store: Object.assign(Object.create(store), { getSession: async () => { throw Object.assign(new Error('boom secret-value'), { name: 'Boom' }); } }),
      origin: ORIGIN,
      log: (l) => logs.push(JSON.stringify(l)),
    });
    const r = await broken(event('GET', `/api/s/${'a'.repeat(22)}/history`));
    expect(r.statusCode).toBe(500);
    expect(r.body).not.toContain('secret-value');
    expect(logs).toEqual(['{"route":"error","status":500,"error":"Boom"}']);
  });

  it('a busy store is a 503 "try again", never a limit, and a vend is never served unrecorded', async () => {
    const { id, cookie } = await startAndClaim();
    const busyStore = Object.assign(Object.create(store), { recordAttempt: async () => 'busy' });
    const busy = createApp({ store: busyStore, origin: ORIGIN, now: () => clock, log: (l) => logs.push(JSON.stringify(l)) });
    const ch = await call('POST', `/api/s/${id}/cookie/challenge`);
    const r = await busy(event('POST', `/api/s/${id}/cookie`, { body: { challenge: ch.body.challenge, proof: vaultSign(cookie, ch.body.data) } }));
    expect(r.statusCode).toBe(503);
    expect(r.headers?.['retry-after']).toBe('1');
    expect(String(r.body)).toMatch(/busy/);
    expect(String(r.body)).not.toMatch(/limit|cookie\./);
    const busyChallenges = createApp({ store: Object.assign(Object.create(store), { issueChallenge: async () => 'busy' }), origin: ORIGIN });
    expect((await busyChallenges(event('POST', `/api/s/${id}/cookie/challenge`))).statusCode).toBe(503);
    const thrown = createApp({ store: Object.assign(Object.create(store), { countSessionStart: async () => { throw new StoreBusy(); } }), origin: ORIGIN });
    expect((await thrown(event('POST', '/api/sessions'))).statusCode).toBe(503);
  });

  it('the X-Forwarded-For CloudFront adds is never logged', async () => {
    const { id, cookie } = await startAndClaim();
    const xff = '203.0.113.77, 198.51.100.9';
    const before = logs.length;
    await app(event('GET', `/api/s/${id}/cookie`, { headers: { 'x-forwarded-for': xff } }));
    await app(event('GET', `/api/s/${id}/history`, { headers: { 'x-forwarded-for': xff } }));
    const ch = await app(event('POST', `/api/s/${id}/cookie/challenge`, { headers: { 'x-forwarded-for': xff } }));
    const c = JSON.parse(String(ch.body));
    await app(event('POST', `/api/s/${id}/cookie`, { headers: { 'x-forwarded-for': xff }, body: { challenge: c.challenge, proof: vaultSign(cookie, c.data) } }));
    expect(logs.length - before).toBe(4);
    for (const l of logs) {
      expect(l).not.toContain('203.0.113.77');
      expect(l).not.toContain('198.51.100.9');
    }
  });

  it('refuses requests without the origin-verify header', async () => {
    const guarded = createApp({ store, origin: ORIGIN, originSecret: async () => 'v'.repeat(48) });
    expect((await guarded(event('POST', '/api/sessions'))).statusCode).toBe(403);
    expect((await guarded(event('POST', '/api/sessions', { headers: { 'x-origin-verify': 'w'.repeat(48) } }))).statusCode).toBe(403);
    expect((await guarded(event('POST', '/api/sessions', { headers: { 'x-origin-verify': 'v'.repeat(48) } }))).statusCode).toBe(201);
  });
});

describe('DynamoStore conditions', () => {
  const ddb = mockClient(DynamoDBDocumentClient);
  beforeEach(() => ddb.reset());
  let waits: number[];
  beforeEach(() => { waits = []; });
  const ds = () => new DynamoStore('snacks', ddb as unknown as DynamoDBDocumentClient, { sleep: async (ms) => { waits.push(ms); } });
  const cancelled = (...codes: string[]) => Object.assign(new Error('cancelled'), { name: 'TransactionCanceledException', CancellationReasons: codes.map((Code) => ({ Code })) });
  const session = { pk: 'S#S', sk: 'S', id: 'S', created_ms: Date.now(), key_cookie: 'k', key_cake: 'k', claim_id: 'C', claim_hash: 'h' };

  it('a transaction conflict is retried, then succeeds (not a limit)', async () => {
    ddb.on(TransactWriteCommand).rejectsOnce(cancelled('None', 'TransactionConflict')).rejectsOnce(cancelled('TransactionConflict', 'None')).resolves({});
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'cookie', outcome: 'Valid token' })).toBe('ok');
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(3);
    expect(waits).toHaveLength(2);
    for (const w of waits) expect(w >= 20 && w <= 100).toBe(true);
  });

  it('conflicts that never clear are "busy", never "limit"', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('TransactionConflict', 'None'));
    ddb.on(GetCommand).resolves({ Item: session });
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'cookie', outcome: 'No token' })).toBe('busy');
    expect(await ds().issueChallenge('S', 'cookie', 'C', Date.now())).toBe('busy');
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(2 * (CONFLICT_RETRIES + 1));
  });

  it('only ConditionalCheckFailed in the reasons is a limit (or gone)', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None'));
    ddb.on(GetCommand).resolvesOnce({ Item: session }).resolvesOnce({});
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'cookie', outcome: 'No token' })).toBe('limit');
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'cookie', outcome: 'No token' })).toBe('gone');
    expect(waits).toHaveLength(0);
  });

  it('other cancellation reasons are errors, not limits', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ThrottlingError', 'None'));
    await expect(ds().recordAttempt('S', { at_ms: 1, snack: 'cookie', outcome: 'No token' })).rejects.toMatchObject({ name: 'TransactionCanceledException' });
  });

  it('a conflicting single write is retried, and throws StoreBusy when it never clears', async () => {
    const conflict = () => Object.assign(new Error('c'), { name: 'TransactionConflictException' });
    ddb.on(DeleteCommand).rejectsOnce(conflict()).resolves({});
    expect(await ds().consumeChallenge('S', 'cookie', 'C', 1)).toBe(true);
    ddb.reset();
    ddb.on(DeleteCommand).rejects(conflict());
    await expect(ds().consumeChallenge('S', 'cookie', 'C', 1)).rejects.toBeInstanceOf(StoreBusy);
  });
  const ccf = () => Object.assign(new Error('ccf'), { name: 'ConditionalCheckFailedException' });

  it('consumes a challenge with one conditional delete (single use, unexpired, same snack)', async () => {
    ddb.on(DeleteCommand).resolvesOnce({}).rejectsOnce(ccf());
    expect(await ds().consumeChallenge('S', 'cookie', 'C', 1000)).toBe(true);
    expect(await ds().consumeChallenge('S', 'cookie', 'C', 1000)).toBe(false);
    const input = ddb.commandCalls(DeleteCommand)[0].args[0].input;
    expect(input.Key).toEqual({ pk: 'S#S', sk: 'CH#C' });
    expect(input.ConditionExpression).toBe('attribute_exists(pk) AND snack = :snack AND expires_ms > :now');
    expect(input.ExpressionAttributeValues).toEqual({ ':snack': 'cookie', ':now': 1000 });
  });

  it('claims once, within 10 minutes', async () => {
    ddb.on(UpdateCommand).rejects(ccf());
    expect(await ds().markClaimed('S', 'C', 5_000_000)).toBeUndefined();
    const input = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(input.ConditionExpression).toBe('claim_id = :cid AND attribute_not_exists(claimed_ms) AND created_ms > :claimCutoff');
    expect(input.ExpressionAttributeValues?.[':claimCutoff']).toBe(5_000_000 - LIMITS.claimTtlMs);
  });

  it('caps No/Wrong token attempts in the same transaction as the row', async () => {
    ddb.on(TransactWriteCommand).resolves({});
    await ds().recordAttempt('S', { at_ms: 1, snack: 'cookie', outcome: 'No token' });
    await ds().recordAttempt('S', { at_ms: 2, snack: 'cake', outcome: 'Valid token' });
    const [capped, valid] = ddb.commandCalls(TransactWriteCommand).map((c) => c.args[0].input.TransactItems!);
    expect(capped[0].Update!.ConditionExpression).toMatch(/attempts < :cap/);
    expect(capped[0].Update!.UpdateExpression).toBe('ADD no_token :one, attempts :one');
    expect(valid[0].Update!.ConditionExpression).not.toMatch(/attempts/);
    expect(valid[0].Update!.UpdateExpression).toBe('ADD valid_token :one, served_cake :one');
    expect(capped[1].Put!.Item).toMatchObject({ pk: 'S#S', snack: 'cookie', outcome: 'No token' });
    expect(Object.keys(capped[1].Put!.Item!).sort()).toEqual(['at_ms', 'outcome', 'pk', 'sk', 'snack', 'ttl']);
  });
});
