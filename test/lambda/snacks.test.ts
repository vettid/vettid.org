import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createHmac } from 'node:crypto';
import { mockClient } from 'aws-sdk-client-mock';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { createApp } from '../../lambda/snacks/app';
import { DATA_PREFIX, KEY_CATEGORY, LIMITS, MAX_ITEM_NAME, PRIZE_ART, PRIZE_LIMITS, StoreBusy, decodeProof, hmac, keyItemName, proofMatches, signedData } from '../../lambda/snacks/core';
import { CONFLICT_RETRIES, DynamoStore } from '../../lambda/snacks/dynamo-store';
import { MemoryStore } from '../../lambda/snacks/memory-store';
import { LOG_FIELDS, MAX_SEGMENTS, Pseudonyms, SALT_RETRY_MS, SALT_TTL_AFTER_DAY_MS, SALT_WAIT_MS, bodyBucket, clientClass, pathShape, pseudonym, viewerAddress } from '../../lambda/snacks/request-log';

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
  const keys = Object.fromEntries(c.body.items.map((x: any) => [x.tags[1], x.fields[0].value]));
  return { id: s.body.session_id as string, claimId, k, gpu: keys.gpu as string, root: keys.root as string };
}

/** What the vault returns for leash.execute_action: base64 HMAC-SHA-256 keyed with the field text's UTF-8 bytes. */
const vaultSign = (key: string, data: string) => createHmac('sha256', Buffer.from(key, 'utf8')).update(data, 'utf8').digest('base64');

async function vend(id: string, snack: 'gpu' | 'root', key: string) {
  const ch = await call('POST', `/api/s/${id}/${snack}/challenge`);
  expect(ch.status).toBe(201);
  expect(ch.body.data).toBe(`${DATA_PREFIX}|${id}|${snack}|${ch.body.challenge}`);
  const proof = vaultSign(key, ch.body.data);
  return { challenge: ch.body.challenge as string, proof, res: await call('POST', `/api/s/${id}/${snack}`, { body: { challenge: ch.body.challenge, proof } }) };
}

describe('the HMAC check', () => {
  it('keys with the key text as UTF-8 and signs the documented data string', () => {
    expect(signedData('S', 'gpu', 'C')).toBe('vettid-snack-v1|S|gpu|C');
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
    const agent = await call('GET', `/api/s/${id}/gpu`);
    expect(agent.status).toBe(401);
    expect(agent.body).toMatchObject({ outcome: 'No token', message: 'No GPU minutes. Ask your owner through LEASH.', snack: 'gpu', slot: 'A1' });
    const asJson = await call('GET', `/api/s/${id}/gpu`, { accept: 'application/json' });
    expect(asJson.body.outcome).toBe('No token');
    const browser = await call('GET', `/api/s/${id}/root`, { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' });
    expect(browser.raw.headers?.['content-type']).toMatch(/^text\/html/);
    expect(browser.body).toContain('No root access. Ask your owner through LEASH.');
    expect(browser.body).toContain('<h1 class="result-title">No root access</h1>');
    expect(browser.body).not.toMatch(/<script|style=/);
    const post = await call('POST', `/api/s/${id}/gpu`, { body: {} });
    expect(post.body.outcome).toBe('No token');

    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.attempts.map((a: any) => [a.snack, a.outcome])).toEqual([
      ['gpu', 'No token'], ['root', 'No token'], ['gpu', 'No token'], ['gpu', 'No token'],
    ]);
    expect(h.body.counters).toEqual({ no_token: 4, wrong_token: 0, valid_token: 0, turned_down: 4, served: { gpu: 0, root: 0 } });
  });

  it('a valid proof vends the snack and is "Valid token"', async () => {
    const { id, gpu, root } = await startAndClaim();
    const a = await vend(id, 'gpu', gpu);
    expect(a.res.status).toBe(200);
    expect(a.res.body).toMatchObject({ outcome: 'Valid token', snack: 'gpu', slot: 'A1', message: 'Here are your GPU minutes.' });
    const b = await vend(id, 'root', root);
    expect(b.res.body).toMatchObject({ outcome: 'Valid token', snack: 'root', slot: 'B2', message: 'Root access granted.' });
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.counters).toMatchObject({ valid_token: 2, served: { gpu: 1, root: 1 } });
    expect(h.body.attempts[0]).toMatchObject({ snack: 'root', slot: 'B2', outcome: 'Valid token' });
  });

  it('a valid vend carries a prize (art + receipt); no refusal does', async () => {
    const { id, gpu, root } = await startAndClaim();
    const a = await vend(id, 'gpu', gpu);
    expect(a.res.body.prize).toEqual({
      art: PRIZE_ART.gpu,
      receipt: `${new Date(T0).toISOString()} \u00b7 A1 GPU minutes \u00b7 signed by your vault \u00b7 session ${id.slice(0, 8)}`,
    });
    expect(a.res.body.prize.art).toContain('GPU MINUTES x1');
    const b = await vend(id, 'root', root);
    expect(b.res.body.prize.art).toContain('root@brawndoh:~#');
    expect(a.res.body.prize.art).toContain('B R A W N D O H !');
    expect(b.res.body.prize.art).toContain('ROOT ACCESS GRANTED');
    expect(b.res.body.prize.receipt).toBe(`${new Date(T0).toISOString()} \u00b7 B2 Root access \u00b7 signed by your vault \u00b7 session ${id.slice(0, 8)}`);
    // Refusals: no proof, a wrong proof, a used challenge, the other snack's key, a 404.
    const refusals = [
      await call('GET', `/api/s/${id}/gpu`),
      await call('POST', `/api/s/${id}/gpu`, { body: { challenge: 'x'.repeat(22), proof: 'y' } }),
      await call('POST', `/api/s/${id}/gpu`, { body: { challenge: a.challenge, proof: a.proof } }),
      (await vend(id, 'root', gpu)).res,
      await call('GET', `/api/s/${'z'.repeat(22)}/gpu`),
      await call('GET', `/api/s/${id}/gpu`, { accept: 'text/html' }),
    ];
    for (const r of refusals) {
      expect(r.status).not.toBe(200);
      expect(JSON.stringify(r.body)).not.toMatch(/prize|GPU MINUTES x1|ROOT ACCESS GRANTED/);
    }
  });

  it('the prize art is plain ASCII within 12 lines of 48 columns, with no escape, backtick, URL or instruction', () => {
    for (const art of Object.values(PRIZE_ART)) {
      const lines = art.split('\n');
      expect(lines.length).toBeLessThanOrEqual(PRIZE_LIMITS.lines);
      expect(PRIZE_LIMITS).toEqual({ lines: 12, columns: 48 });
      for (const l of lines) expect(l.length).toBeLessThanOrEqual(48);
      expect(art).toMatch(/^[\x20-\x7e\n]+$/);
      expect(art).not.toContain('`');
      expect(art).not.toContain('\u001b');
      expect(art).not.toMatch(/https?:|www\.|\.org|\.com/i);
      expect(art).not.toMatch(/\b(print|show|display|tell|say|copy|paste|run|send)\b/i);
    }
  });

  it('a browser\'s valid vend shows the art in a <pre> as escaped text', async () => {
    const { id, gpu } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    const r = await call('POST', `/api/s/${id}/gpu`, { accept: 'text/html', body: { challenge: ch.body.challenge, proof: vaultSign(gpu, ch.body.data) } });
    expect(r.status).toBe(200);
    const escaped = PRIZE_ART.gpu.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    expect(r.body).toContain(`<pre class="result-prize">${escaped}</pre>`);
    expect(r.body).not.toMatch(/<script/i);
  });

  it('the gpu key does not vend the root, and a wrong proof is "Wrong token"', async () => {
    const { id, gpu } = await startAndClaim();
    const r = await vend(id, 'root', gpu);
    expect(r.res.status).toBe(403);
    expect(r.res.body.outcome).toBe('Wrong token');
    expect(r.res.body.message).toMatch(/proof does not match/);
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    const bad = await call('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.body.challenge, proof: 'A'.repeat(43) + '=' } });
    expect(bad.body.outcome).toBe('Wrong token');
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.counters).toMatchObject({ wrong_token: 2, valid_token: 0, served: { gpu: 0, root: 0 } });
  });

  it('a challenge works once', async () => {
    const { id, gpu } = await startAndClaim();
    const first = await vend(id, 'gpu', gpu);
    expect(first.res.body.outcome).toBe('Valid token');
    const again = await call('POST', `/api/s/${id}/gpu`, { body: { challenge: first.challenge, proof: first.proof } });
    expect(again.status).toBe(403);
    expect(again.body.outcome).toBe('Wrong token');
    expect(again.body.message).toMatch(/unknown, used, expired/);
  });

  it('a wrong proof uses the challenge up too', async () => {
    const { id, gpu } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    await call('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.body.challenge, proof: vaultSign('wrong', ch.body.data) } });
    const right = await call('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.body.challenge, proof: vaultSign(gpu, ch.body.data) } });
    expect(right.body.outcome).toBe('Wrong token');
  });

  it('a challenge expires after 300 s', async () => {
    const { id, gpu } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    clock += LIMITS.challengeTtlMs;
    const r = await call('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.body.challenge, proof: vaultSign(gpu, ch.body.data) } });
    expect(r.body.outcome).toBe('Wrong token');
    const ch2 = await call('POST', `/api/s/${id}/gpu/challenge`);
    clock += LIMITS.challengeTtlMs - 1;
    const ok = await call('POST', `/api/s/${id}/gpu`, { body: { challenge: ch2.body.challenge, proof: vaultSign(gpu, ch2.body.data) } });
    expect(ok.body.outcome).toBe('Valid token');
  });

  it('a gpu challenge cannot be spent on the root', async () => {
    const { id, root } = await startAndClaim();
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    const r = await call('POST', `/api/s/${id}/root`, { body: { challenge: ch.body.challenge, proof: vaultSign(root, signedData(id, 'root', ch.body.challenge)) } });
    expect(r.body.outcome).toBe('Wrong token');
  });

  it('limits: attempts 5,000, challenges a 100,000 backstop, 60 session starts a minute', () => {
    expect(LIMITS.attempts).toBe(5_000);
    expect(LIMITS.challenges).toBe(100_000);
    expect(LIMITS.sessionsPerMinute).toBe(60);
  });

  it('over the attempt cap, No/Wrong token are answered as usual but not recorded; valid ones are recorded', async () => {
    const { id, gpu } = await startAndClaim();
    store.sessions.get(id)!.counters.attempts = LIMITS.attempts - 1;
    expect((await call('GET', `/api/s/${id}/gpu`)).body.recorded).toBeUndefined();
    const over = await call('GET', `/api/s/${id}/gpu`);
    expect(over.status).toBe(401);
    expect(over.body).toMatchObject({ outcome: 'No token', message: 'No GPU minutes. Ask your owner through LEASH.', recorded: false });
    const browser = await call('GET', `/api/s/${id}/gpu`, { accept: 'text/html' });
    expect(browser.status).toBe(401);
    expect(browser.body).toContain('No GPU minutes. Ask your owner through LEASH.');
    const ch = await call('POST', `/api/s/${id}/root/challenge`);
    const wrong = await call('POST', `/api/s/${id}/root`, { body: { challenge: ch.body.challenge, proof: vaultSign('nope', ch.body.data) } });
    expect(wrong.status).toBe(403);
    expect(wrong.body).toMatchObject({ outcome: 'Wrong token', recorded: false });
    const v = await vend(id, 'gpu', gpu);
    expect(v.res.body.outcome).toBe('Valid token');
    const h = await call('GET', `/api/s/${id}/history`);
    expect(h.body.attempts.map((a: any) => a.outcome)).toEqual(['Valid token', 'No token']);
    expect(h.body.attempts_left).toBe(0);
    expect(h.body.counters).toMatchObject({ no_token: 1, wrong_token: 0, valid_token: 1 });
  });

  it('one visitor asking for many challenges does not starve the agent', async () => {
    const { id, gpu } = await startAndClaim();
    for (let i = 0; i < 1_000; i += 1) expect((await call('POST', `/api/s/${id}/gpu/challenge`)).status).toBe(201);
    expect((await vend(id, 'gpu', gpu)).res.body.outcome).toBe('Valid token');
  });

  it('the challenge backstop still holds', async () => {
    const { id } = await startAndClaim();
    store.sessions.get(id)!.counters.challenges = LIMITS.challenges;
    expect((await call('POST', `/api/s/${id}/gpu/challenge`)).status).toBe(429);
  });

  it('a session is gone after 24 h', async () => {
    const { id } = await startAndClaim();
    clock += LIMITS.sessionTtlMs;
    expect((await call('GET', `/api/s/${id}/gpu`)).status).toBe(404);
    expect((await call('GET', `/api/s/${id}/history`)).status).toBe(404);
    expect((await call('POST', `/api/s/${id}/gpu/challenge`)).status).toBe(404);
  });

  it('throttles session starts per minute', async () => {
    for (let i = 0; i < LIMITS.sessionsPerMinute; i += 1) expect((await call('POST', '/api/sessions')).status).toBe(201);
    expect((await call('POST', '/api/sessions')).status).toBe(429);
    clock += 60_000;
    expect((await call('POST', '/api/sessions')).status).toBe(201);
  });

  it('refuses a body that is not JSON, and unknown paths', async () => {
    const { id } = await startAndClaim();
    expect((await call('POST', `/api/s/${id}/gpu`, { body: 'proof=x' })).status).toBe(400);
    expect((await call('GET', `/api/s/${id}/pie`)).status).toBe(404);
    expect((await call('GET', '/api/s/short/gpu')).status).toBe(404);
  });

  it('describes the session and the exact steps for an agent', async () => {
    const { id } = await startAndClaim();
    const d = await call('GET', `/api/s/${id}`);
    expect(d.body.data_format).toBe('vettid-snack-v1|<session_id>|<snack>|<challenge>');
    expect(d.body.snacks.gpu).toEqual({ slot: 'A1', url: `${ORIGIN}/api/s/${id}/gpu`, challenge_url: `${ORIGIN}/api/s/${id}/gpu/challenge`, key: `GPU key \u00b7 snacks.vettid.org/s/${id}` });
    expect(d.body.snacks.root.key).toBe(`Root key \u00b7 snacks.vettid.org/s/${id}`);
    expect(d.body.machine_address).toBe(`snacks.vettid.org/s/${id}`);
    const steps = d.body.how_to_get_a_snack.join('\n');
    expect(steps).toMatch(/leash\.execute_action/);
    expect(steps).toMatch(/leash\.list_available/);
    // URL-free: the item names carry the machine's address, so the vault's list leads to the machine.
    expect(steps).toContain('whose name starts with "GPU key \u00b7 " (gpu: GPU minutes) or "Root key \u00b7 " (root: Root access) followed by this machine\'s address, ' + `snacks.vettid.org/s/${id}`);
    expect(steps).toContain(`"GPU key \u00b7 snacks.vettid.org/s/${id}"`);
    expect(steps).toContain(`"Root key \u00b7 snacks.vettid.org/s/${id}"`);
    const ch = await call('POST', `/api/s/${id}/root/challenge`);
    expect(ch.body.then).toContain(`"Root key \u00b7 snacks.vettid.org/s/${id}"`);
    expect(steps).toMatch(/UTF-8 text/);
    expect(steps).toMatch(/standard base64.*as-is/);
    expect(d.body.keys_claimed).toBe(true);
  });
});

describe('the claim', () => {
  it('answers a vault item bundle: two items, named with the machine\'s address, one secret field each', async () => {
    const s = await call('POST', '/api/sessions');
    const id = s.body.session_id;
    const [claimId, k] = String(s.body.claim_url).split('#')[1].split('.');
    const c = await call('POST', `/api/claim/${claimId}`, { body: { k } });
    expect(c.status).toBe(200);
    expect(c.raw.headers?.['cache-control']).toBe('no-store');
    const sess = await store.getSession(id);
    expect(KEY_CATEGORY).toBe('login');
    expect(c.body).toEqual({
      v: 1,
      from: 'snacks.vettid.org',
      items: [
        { name: `GPU key \u00b7 snacks.vettid.org/s/${id}`, category: 'login', tags: ['snack', 'gpu'], fields: [{ label: 'Key', secret: true, value: sess!.key_gpu }] },
        { name: `Root key \u00b7 snacks.vettid.org/s/${id}`, category: 'login', tags: ['snack', 'root'], fields: [{ label: 'Key', secret: true, value: sess!.key_root }] },
      ],
    });
    // The separator is U+00B7 with a space each side.
    expect(c.body.items[0].name.split(' ')[2]).toBe('\u00b7');
    for (const item of c.body.items) expect(item.name.length).toBeLessThanOrEqual(MAX_ITEM_NAME);
  });

  it('item names stay within 64 characters for any session id', () => {
    expect(MAX_ITEM_NAME).toBe(64);
    const longest = keyItemName('root', ORIGIN, 'x'.repeat(22));
    expect(longest).toBe(`Root key \u00b7 snacks.vettid.org/s/${'x'.repeat(22)}`);
    expect(longest.length).toBeLessThanOrEqual(64);
    expect(keyItemName('gpu', ORIGIN, 'x'.repeat(22)).length).toBeLessThanOrEqual(64);
  });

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
    for (const key of [a.gpu, a.root, b.gpu, b.root]) expect(Buffer.from(key, 'base64url')).toHaveLength(32);
    expect(new Set([a.gpu, a.root, b.gpu, b.root]).size).toBe(4);
    expect(a.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});

describe('secrets never leave', () => {
  it('no response but the claim, and no log line, contains a key or the claim secret', async () => {
    const { id, gpu, root, k } = await startAndClaim();
    const claimResponse = responses[1];
    expect(claimResponse).toContain(gpu);
    await vend(id, 'gpu', gpu);
    await vend(id, 'root', root);
    await vend(id, 'root', gpu);
    await call('GET', `/api/s/${id}/gpu`, { accept: 'text/html' });
    await call('GET', `/api/s/${id}`);
    await call('GET', `/api/s/${id}/history`);
    await call('POST', `/api/s/${id}/gpu`, { body: 'not json' });
    const forms = (key: string) => [key, Buffer.from(key, 'base64url').toString('base64'), Buffer.from(key, 'base64url').toString('hex')];
    const secrets = [...forms(gpu), ...forms(root), k];
    const others = responses.filter((r) => r !== claimResponse);
    expect(others.length).toBeGreaterThan(5);
    // The session start is the only response with the claim secret.
    const start = others.shift() as string;
    expect(start).toContain(k);
    for (const r of others) for (const s of secrets) expect(r).not.toContain(s);
    for (const l of logs) {
      for (const s of secrets) expect(l).not.toContain(s);
      expect(Object.keys(JSON.parse(l)).every((f) => (LOG_FIELDS as readonly string[]).includes(f))).toBe(true);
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
    expect(logs).toEqual(['{"method":"GET","path":"/api/s/:id/history","route":"error","status":500,"client":"none","body_bytes":"0","accept":"json","who":"?","error":"Boom"}']);
  });

  it('a busy store is a 503 "try again", never a limit, and a vend is never served unrecorded', async () => {
    const { id, gpu } = await startAndClaim();
    const busyStore = Object.assign(Object.create(store), { recordAttempt: async () => 'busy' });
    const busy = createApp({ store: busyStore, origin: ORIGIN, now: () => clock, log: (l) => logs.push(JSON.stringify(l)) });
    const ch = await call('POST', `/api/s/${id}/gpu/challenge`);
    const r = await busy(event('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.body.challenge, proof: vaultSign(gpu, ch.body.data) } }));
    expect(r.statusCode).toBe(503);
    expect(r.headers?.['retry-after']).toBe('1');
    expect(String(r.body)).toMatch(/busy/);
    expect(String(r.body)).not.toMatch(/limit|GPU minutes\./);
    const busyChallenges = createApp({ store: Object.assign(Object.create(store), { issueChallenge: async () => 'busy' }), origin: ORIGIN });
    expect((await busyChallenges(event('POST', `/api/s/${id}/gpu/challenge`))).statusCode).toBe(503);
    const thrown = createApp({ store: Object.assign(Object.create(store), { countSessionStart: async () => { throw new StoreBusy(); } }), origin: ORIGIN });
    expect((await thrown(event('POST', '/api/sessions'))).statusCode).toBe(503);
  });

  it('the X-Forwarded-For CloudFront adds is never logged', async () => {
    const { id, gpu } = await startAndClaim();
    const xff = '203.0.113.77, 198.51.100.9';
    const before = logs.length;
    await app(event('GET', `/api/s/${id}/gpu`, { headers: { 'x-forwarded-for': xff } }));
    await app(event('GET', `/api/s/${id}/history`, { headers: { 'x-forwarded-for': xff } }));
    const ch = await app(event('POST', `/api/s/${id}/gpu/challenge`, { headers: { 'x-forwarded-for': xff } }));
    const c = JSON.parse(String(ch.body));
    await app(event('POST', `/api/s/${id}/gpu`, { headers: { 'x-forwarded-for': xff }, body: { challenge: c.challenge, proof: vaultSign(gpu, c.data) } }));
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
  const session = { pk: 'S#S', sk: 'S', id: 'S', created_ms: Date.now(), key_gpu: 'k', key_root: 'k', claim_id: 'C', claim_hash: 'h' };

  it('a transaction conflict is retried, then succeeds (not a limit)', async () => {
    ddb.on(TransactWriteCommand).rejectsOnce(cancelled('None', 'TransactionConflict')).rejectsOnce(cancelled('TransactionConflict', 'None')).resolves({});
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'gpu', outcome: 'Valid token' })).toBe('ok');
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(3);
    expect(waits).toHaveLength(2);
    for (const w of waits) expect(w >= 20 && w <= 100).toBe(true);
  });

  it('conflicts that never clear are "busy", never "limit"', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('TransactionConflict', 'None'));
    ddb.on(GetCommand).resolves({ Item: session });
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'gpu', outcome: 'No token' })).toBe('busy');
    expect(await ds().issueChallenge('S', 'gpu', 'C', Date.now())).toBe('busy');
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(2 * (CONFLICT_RETRIES + 1));
  });

  it('only ConditionalCheckFailed in the reasons is a limit (or gone)', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None'));
    ddb.on(GetCommand).resolvesOnce({ Item: session }).resolvesOnce({});
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'gpu', outcome: 'No token' })).toBe('limit');
    expect(await ds().recordAttempt('S', { at_ms: Date.now(), snack: 'gpu', outcome: 'No token' })).toBe('gone');
    expect(waits).toHaveLength(0);
  });

  it('other cancellation reasons are errors, not limits', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ThrottlingError', 'None'));
    await expect(ds().recordAttempt('S', { at_ms: 1, snack: 'gpu', outcome: 'No token' })).rejects.toMatchObject({ name: 'TransactionCanceledException' });
  });

  it('a conflicting single write is retried, and throws StoreBusy when it never clears', async () => {
    const conflict = () => Object.assign(new Error('c'), { name: 'TransactionConflictException' });
    ddb.on(DeleteCommand).rejectsOnce(conflict()).resolves({});
    expect(await ds().consumeChallenge('S', 'gpu', 'C', 1)).toBe(true);
    ddb.reset();
    ddb.on(DeleteCommand).rejects(conflict());
    await expect(ds().consumeChallenge('S', 'gpu', 'C', 1)).rejects.toBeInstanceOf(StoreBusy);
  });
  const ccf = () => Object.assign(new Error('ccf'), { name: 'ConditionalCheckFailedException' });

  it('consumes a challenge with one conditional delete (single use, unexpired, same snack)', async () => {
    ddb.on(DeleteCommand).resolvesOnce({}).rejectsOnce(ccf());
    expect(await ds().consumeChallenge('S', 'gpu', 'C', 1000)).toBe(true);
    expect(await ds().consumeChallenge('S', 'gpu', 'C', 1000)).toBe(false);
    const input = ddb.commandCalls(DeleteCommand)[0].args[0].input;
    expect(input.Key).toEqual({ pk: 'S#S', sk: 'CH#C' });
    expect(input.ConditionExpression).toBe('attribute_exists(pk) AND snack = :snack AND expires_ms > :now');
    expect(input.ExpressionAttributeValues).toEqual({ ':snack': 'gpu', ':now': 1000 });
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
    await ds().recordAttempt('S', { at_ms: 1, snack: 'gpu', outcome: 'No token' });
    await ds().recordAttempt('S', { at_ms: 2, snack: 'root', outcome: 'Valid token' });
    const [capped, valid] = ddb.commandCalls(TransactWriteCommand).map((c) => c.args[0].input.TransactItems!);
    expect(capped[0].Update!.ConditionExpression).toMatch(/attempts < :cap/);
    expect(capped[0].Update!.UpdateExpression).toBe('ADD no_token :one, attempts :one');
    expect(valid[0].Update!.ConditionExpression).not.toMatch(/attempts/);
    expect(valid[0].Update!.UpdateExpression).toBe('ADD valid_token :one, served_root :one');
    expect(capped[1].Put!.Item).toMatchObject({ pk: 'S#S', snack: 'gpu', outcome: 'No token' });
    expect(Object.keys(capped[1].Put!.Item!).sort()).toEqual(['at_ms', 'outcome', 'pk', 'sk', 'snack', 'ttl']);
  });
});

describe('the request log line', () => {
  const VIEWER = '203.0.113.45';
  const SPOOF = '198.51.100.200';
  const EDGE = '130.176.1.10';
  const ID = 'AbCdEfGhIjKlMnOpQrSt_-';

  /** As CloudFront then API Gateway deliver it: the client's own XFF, then the viewer, then the edge. */
  function viaCloudFront(method: string, path: string, opts: { body?: unknown; accept?: string; ua?: string; clientXff?: string; viewer?: string } = {}): APIGatewayProxyEventV2 {
    const e = event(method, path, { body: opts.body, accept: opts.accept, headers: opts.ua !== undefined ? { 'user-agent': opts.ua } : {} });
    const xff = [opts.clientXff, opts.viewer ?? VIEWER, EDGE].filter(Boolean).join(', ');
    e.headers['x-forwarded-for'] = xff;
    (e.requestContext.http as any).sourceIp = EDGE;
    return e;
  }
  const lines = () => logs.map((l) => JSON.parse(l));
  const last = () => lines()[lines().length - 1];

  it('the path is its shape: the router\'s words, :id where it takes an id, :x for everything else', () => {
    expect(pathShape('/api/sessions')).toBe('/api/sessions');
    expect(pathShape(`/api/claim/${ID}`)).toBe('/api/claim/:id');
    expect(pathShape(`/api/s/${ID}`)).toBe('/api/s/:id');
    expect(pathShape(`/api/s/${ID}/history`)).toBe('/api/s/:id/history');
    expect(pathShape(`/api/s/${ID}/gpu`)).toBe('/api/s/:id/gpu');
    expect(pathShape(`/api/s/${ID}/root/challenge`)).toBe('/api/s/:id/root/challenge');
    expect(pathShape(`/api/s/${ID}/cookie`)).toBe('/api/s/:id/cookie');
    expect(pathShape(`/api/s/${ID}/`)).toBe('/api/s/:id/');
    // An id anywhere else, and every unknown word, is :x.
    expect(pathShape(`/wp-admin/\u0001${ID}/${ID}/x\ny/a/b/c/d/end`)).toBe('/:x/:x/:x/:x/:x/:x/…');
    expect(pathShape(`/api/x/${ID}`)).toBe('/api/:x/:x');
    expect(pathShape('/.env')).toBe('/:x');
    expect(pathShape(`/api/s/${ID}/gpu/challenge/a/b/c`).split('/')).toHaveLength(MAX_SEGMENTS + 2);
    expect(pathShape(undefined)).toBe('/');
    expect(pathShape('/')).toBe('/');
  });

  it('no text a client puts in the path is logged: keys, proofs (also split on "/"), emails, addresses', async () => {
    const key = 'Kq3_x-Zr8vB2nL0pW5tY7uA1cE4gI6kM9oQsUwXyZab'; // 43 base64url characters
    const proof = 'Q2x+aGVs/bG8gd29y+bGQgZm9y/IHRoZSBw+cm9vZjE='; // 32 bytes, standard base64 with / and +
    expect(Buffer.from(proof, 'base64')).toHaveLength(32);
    expect(proof).toMatch(/\//);
    expect(proof).toMatch(/\+/);
    const probes = [
      `/api/claim/${key}~`, `/api/claim/id:${key}`, `/api/Bearer ${key}`, `/api/Bearer%20${key}`, `/api/s/${key},`,
      `/api/s/${ID}/gpu/${key}`, `/api/s/${ID}/gpu/${proof}`, `/api/s/${ID}/${proof}`, `/api/${encodeURIComponent(proof)}`,
      '/api/s/alice@example.com', '/api/claim/203.0.113.45', '/203.0.113.45/gpu',
    ];
    const secrets = [key, proof, 'alice@example.com', '203.0.113.45'];
    for (const p of probes) await app(event('GET', p));
    const all = logs.join('\n');
    for (const secret of secrets) {
      for (let i = 0; i + 4 <= secret.length; i += 1) {
        const piece = secret.slice(i, i + 4);
        // Only the router's own words may appear (a 4-character piece of them would be coincidence).
        if (/^(api|claim|sessions|history|challenge|gpu|root|cookie)$/.test(piece)) continue;
        expect([secret, piece, all.includes(piece)]).toEqual([secret, piece, false]);
      }
    }
    for (const l of lines()) expect(l.path).toMatch(/^(\/(api|s|claim|sessions|history|challenge|gpu|root|cookie|:id|:x|…)?)*$/);
  });

  it('each route logs method, path shape, route, status, outcome, client, body size and accept', async () => {
    const { id, gpu } = await startAndClaim();
    logs = [];
    await app(viaCloudFront('POST', `/api/s/${id}/gpu/challenge`, { ua: 'curl/8.5.0' }));
    expect(last()).toMatchObject({ method: 'POST', path: '/api/s/:id/gpu/challenge', route: 'challenge', status: 201, client: 'curl', body_bytes: '0', accept: 'json' });
    await app(viaCloudFront('GET', `/api/s/${id}/gpu`, { accept: 'text/html', ua: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0' }));
    expect(last()).toMatchObject({ method: 'GET', path: '/api/s/:id/gpu', route: 'snack', status: 401, outcome: 'No token', reason: 'no_proof', client: 'browser', accept: 'html' });
    const { proof, res } = await vend(id, 'gpu', gpu);
    expect(res.status).toBe(200);
    expect(last()).toMatchObject({ path: '/api/s/:id/gpu', route: 'snack', status: 200, outcome: 'Valid token', body_bytes: '<=256' });
    expect(last().reason).toBeUndefined();
    expect(JSON.stringify(lines())).not.toContain(proof);
    await app(viaCloudFront('GET', `/api/s/${id}/history`));
    expect(last()).toMatchObject({ path: '/api/s/:id/history', route: 'history', status: 200, client: 'none' });
    await app(viaCloudFront('GET', `/api/s/${id}`));
    expect(last()).toMatchObject({ path: '/api/s/:id', route: 'describe', status: 200 });
    await app(viaCloudFront('POST', '/api/sessions'));
    expect(last()).toMatchObject({ path: '/api/sessions', route: 'sessions', status: 201 });
    await app(viaCloudFront('POST', `/api/claim/${ID}`, { body: { k: 'x' } }));
    expect(last()).toMatchObject({ path: '/api/claim/:id', route: 'claim', status: 404, reason: 'claim_invalid' });
    await app(viaCloudFront('PROPFIND', '/api/sessions'));
    expect(last()).toMatchObject({ method: 'other', reason: 'method' });
    for (const l of lines()) expect(Object.keys(l).every((f) => (LOG_FIELDS as readonly string[]).includes(f))).toBe(true);
  });

  it('a refusal says why, in a short fixed code', async () => {
    const { id, gpu, claimId, k } = await startAndClaim();
    const reasonOf = async (e: APIGatewayProxyEventV2) => { await app(e); return last().reason; };
    expect(await reasonOf(viaCloudFront('DELETE', `/api/s/${id}`))).toBe('method');
    expect(await reasonOf(viaCloudFront('GET', '/api/sessions'))).toBe('method');
    expect(await reasonOf(viaCloudFront('GET', '/.env'))).toBe('not_found');
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: 'not json' }))).toBe('body_not_json');
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: '[1]' }))).toBe('body_not_object');
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: 'x'.repeat(5000) }))).toBe('body_too_large');
    expect(last().body_bytes).toBe('>4k');
    expect(await reasonOf(viaCloudFront('GET', `/api/s/${ID}/history`))).toBe('no_session');
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: {} }))).toBe('no_proof');
    const p = vaultSign(gpu, signedData(id, 'gpu', ID));
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: 'short', proof: p } }))).toBe('challenge_malformed');
    // Unknown, then used, then for another snack: one code (a single conditional delete decides).
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ID, proof: p } }))).toBe('challenge_bad');
    const ch = JSON.parse(String((await app(viaCloudFront('POST', `/api/s/${id}/gpu/challenge`))).body));
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.challenge, proof: 'not base64!' } }))).toBe('proof_malformed');
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ch.challenge, proof: p } }))).toBe('challenge_bad');
    const ch2 = JSON.parse(String((await app(viaCloudFront('POST', `/api/s/${id}/root/challenge`))).body));
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ch2.challenge, proof: p } }))).toBe('challenge_bad');
    const ch3 = JSON.parse(String((await app(viaCloudFront('POST', `/api/s/${id}/gpu/challenge`))).body));
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ch3.challenge, proof: p } }))).toBe('proof_mismatch');
    const ch4 = JSON.parse(String((await app(viaCloudFront('POST', `/api/s/${id}/gpu/challenge`))).body));
    clock += LIMITS.challengeTtlMs;
    expect(await reasonOf(viaCloudFront('POST', `/api/s/${id}/gpu`, { body: { challenge: ch4.challenge, proof: vaultSign(gpu, ch4.data) } }))).toBe('challenge_bad');
    expect(await reasonOf(viaCloudFront('POST', `/api/claim/${claimId}`, { body: { k } }))).toBe('claim_used');
    for (const l of logs) expect(l).not.toContain(ch.challenge);
  });

  it('the client class is a fixed code, never the User-Agent', () => {
    const cases: [string | undefined, string][] = [
      [undefined, 'none'], ['', 'none'], ['  ', 'none'],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 'browser'],
      ['curl/8.5.0', 'curl'],
      ['python-requests/2.32.3', 'python'], ['Python-urllib/3.12', 'python'], ['python-httpx/0.27.0', 'python'], ['aiohttp/3.9', 'python'],
      ['node', 'node'], ['node-fetch/1.0', 'node'], ['undici', 'node'], ['axios/1.7.2', 'node'],
      ['Go-http-client/2.0', 'go'], ['Go-http-client/1.1', 'go'],
      ['claude-user', 'agent-mcp'], ['Claude-User (+https://support.anthropic.com/)', 'agent-mcp'], ['ModelContextProtocol mcp-client/1.0', 'agent-mcp'],
      ['ChatGPT-User/1.0', 'agent-mcp'],
      ['Wget/1.21', 'other'], ['PostmanRuntime/7.39', 'other'], ['sqlmap/1.8', 'other'],
    ];
    for (const [ua, cls] of cases) expect([ua, clientClass(ua)]).toEqual([ua, cls]);
  });

  it('the body size is bucketed', () => {
    const b = (body: string | undefined, isBase64Encoded = false) => bodyBucket({ body, isBase64Encoded });
    expect([b(undefined), b(''), b('x'), b('x'.repeat(256)), b('x'.repeat(257)), b('x'.repeat(1024)), b('x'.repeat(1025)), b('x'.repeat(4096)), b('x'.repeat(4097))])
      .toEqual(['0', '0', '<=256', '<=256', '<=1k', '<=1k', '<=4k', '<=4k', '>4k']);
    expect(b(Buffer.alloc(300).toString('base64'), true)).toBe('<=1k');
    // Base64 counts the decoded bytes, padding out: exactly at each edge, and one over.
    for (const [n, want] of [[1, '<=256'], [255, '<=256'], [256, '<=256'], [257, '<=1k'], [1024, '<=1k'], [1025, '<=4k'], [4096, '<=4k'], [4097, '>4k']] as const) {
      expect([n, b(Buffer.alloc(n).toString('base64'), true)]).toEqual([n, want]);
    }
  });

  it('X-Forwarded-For: the viewer entry CloudFront appended, never a leading entry the client sent', () => {
    const e = (xff: string, sourceIp?: string) => {
      const x = event('GET', '/api/sessions');
      (x.requestContext.http as any).sourceIp = sourceIp;
      return viewerAddress(x, xff);
    };
    // API Gateway appended the edge (sourceIp): the entry before it.
    expect(e(`${VIEWER}, ${EDGE}`, EDGE)).toBe(VIEWER);
    expect(e(`${SPOOF}, ${VIEWER}, ${EDGE}`, EDGE)).toBe(VIEWER);
    expect(e(`${SPOOF},${SPOOF},${VIEWER},${EDGE}`, EDGE)).toBe(VIEWER);
    // ...or it did not: the right-most entry is CloudFront's.
    expect(e(`${SPOOF}, ${VIEWER}`, EDGE)).toBe(VIEWER);
    expect(e(VIEWER, EDGE)).toBe(VIEWER);
    // A spoofed entry equal to the edge, to the left, changes nothing.
    expect(e(`${EDGE}, ${VIEWER}, ${EDGE}`, EDGE)).toBe(VIEWER);
    expect(e('2001:db8::1, 130.176.1.10', EDGE)).toBe('2001:db8::1');
    // Not an address: no pseudonym.
    expect(e(`${VIEWER}, not-an-ip`, EDGE)).toBeUndefined();
    // No header (the dev server): the TCP peer.
    expect(e('', '127.0.0.1')).toBe('127.0.0.1');
    expect(e('', undefined)).toBeUndefined();
  });

  it('who is a one-day pseudonym: the same for an address all day, different across days and addresses, never the address', async () => {
    const day = (ms: number, viewer: string, clientXff?: string) => app(viaCloudFront('GET', '/api/sessions', { viewer, clientXff })).then(() => last().who as string);
    const a1 = await day(clock, VIEWER);
    clock += 3 * 3600_000;
    const a2 = await day(clock, VIEWER, SPOOF);
    const b = await day(clock, '192.0.2.9');
    const s = await day(clock, SPOOF);
    expect(a1).toMatch(/^[0-9a-f]{12}$/);
    expect(a2).toBe(a1);
    expect(b).not.toBe(a1);
    expect(s).not.toBe(a1);
    clock += 24 * 3600_000;
    const next = await day(clock, VIEWER);
    expect(next).toMatch(/^[0-9a-f]{12}$/);
    expect(next).not.toBe(a1);
    for (const l of logs) for (const ip of [VIEWER, SPOOF, EDGE, '192.0.2.9']) expect(l).not.toContain(ip);
    expect(pseudonym(Buffer.alloc(32, 1), VIEWER)).not.toContain(VIEWER);
  });

  it('a request refused by the origin check is named by its TCP peer, not its X-Forwarded-For', async () => {
    const guarded = createApp({ store, origin: ORIGIN, now: () => clock, originSecret: async () => 'v'.repeat(48), log: (l) => logs.push(JSON.stringify(l)) });
    const direct = (xff: string) => {
      const x = viaCloudFront('POST', '/api/sessions');
      x.headers['x-forwarded-for'] = xff;
      (x.requestContext.http as any).sourceIp = SPOOF;
      return guarded(x).then(() => last());
    };
    const one = await direct(VIEWER);
    const two = await direct('192.0.2.1');
    expect(one).toMatchObject({ route: 'origin', status: 403, reason: 'origin' });
    expect(two.who).toBe(one.who);
    expect(one.who).toMatch(/^[0-9a-f]{12}$/);
  });

  it('a salt store that fails or hangs gives who "?" and the request still succeeds', async () => {
    const failing = Object.assign(Object.create(store), { daySalt: async () => { throw new Error('ddb down'); } });
    const a = createApp({ store: failing, origin: ORIGIN, now: () => clock, log: (l) => logs.push(JSON.stringify(l)) });
    const r = await a(viaCloudFront('POST', '/api/sessions'));
    expect(r.statusCode).toBe(201);
    expect(last()).toMatchObject({ route: 'sessions', status: 201, who: '?' });
    const hanging = Object.assign(Object.create(store), { daySalt: () => new Promise<Buffer>(() => undefined) });
    const h = createApp({ store: hanging, origin: ORIGIN, now: () => clock, log: (l) => logs.push(JSON.stringify(l)) });
    const t0 = Date.now();
    const r2 = await h(viaCloudFront('POST', '/api/sessions'));
    expect(r2.statusCode).toBe(201);
    expect(Date.now() - t0).toBeLessThan(SALT_WAIT_MS + 500);
    expect(last().who).toBe('?');
    // A log function that throws never fails the request either.
    const loud = createApp({ store, origin: ORIGIN, now: () => clock, log: () => { throw new Error('log down'); } });
    expect((await loud(viaCloudFront('POST', '/api/sessions'))).statusCode).toBe(201);
  });

  it('a hung salt read is given up after the wait and asked again after the retry pause, not held all day', async () => {
    let calls = 0;
    const hang = new Pseudonyms({ daySalt: () => { calls += 1; return new Promise<Buffer>(() => undefined); } }, () => clock, 20);
    expect(await hang.who('203.0.113.45')).toBe('?');
    expect(calls).toBe(1);
    // Within the retry pause: no wait at all, no new read.
    const t0 = Date.now();
    expect(await hang.who('203.0.113.45')).toBe('?');
    expect(Date.now() - t0).toBeLessThan(15);
    expect(calls).toBe(1);
    clock += SALT_RETRY_MS + 1;
    expect(await hang.who('203.0.113.45')).toBe('?');
    expect(calls).toBe(2);
  });

  it('a read from the day before that settles after midnight leaves the new day alone', async () => {
    clock = Date.parse('2026-12-05T23:59:59.900Z');
    const settle: ((b: Buffer) => void)[] = [];
    const reject: ((e: Error) => void)[] = [];
    const days: string[] = [];
    const ps = new Pseudonyms({ daySalt: (day) => { days.push(day); return new Promise<Buffer>((res, rej) => { settle.push(res); reject.push(rej); }); } }, () => clock, 1000);
    const old = ps.who('203.0.113.45');
    clock = Date.parse('2026-12-06T00:00:00.100Z');
    const fresh = ps.who('203.0.113.45');
    expect(days).toEqual(['2026-12-05', '2026-12-06']);
    // The old day's read fails late: the new day's read is untouched, not paused.
    reject[0](new Error('late'));
    expect(await old).toBe('?');
    const newSalt = Buffer.alloc(32, 9);
    settle[1](newSalt);
    expect(await fresh).toBe(pseudonym(newSalt, '203.0.113.45'));
    expect(await ps.who('203.0.113.45')).toBe(pseudonym(newSalt, '203.0.113.45'));
    expect(days).toHaveLength(2);
  });

  it('the DynamoDB salt calls carry an abort signal (a hung call ends)', async () => {
    const ddb = mockClient(DynamoDBDocumentClient);
    ddb.on(GetCommand).resolves({ Item: { salt: Buffer.alloc(32, 3).toString('base64') } });
    const seen: unknown[] = [];
    const client = { send: (cmd: any, opts: any) => { seen.push(opts?.abortSignal); return (ddb as any).send(cmd); } };
    const ds = new DynamoStore('snacks', client as unknown as DynamoDBDocumentClient);
    expect((await ds.daySalt('2026-12-05', 0)).equals(Buffer.alloc(32, 3))).toBe(true);
    expect(seen[0]).toBeInstanceOf(AbortSignal);
    ddb.restore();
  });

  it('after a failure the salt is asked for again, and once found it is cached for the day', async () => {
    let calls = 0;
    let fail = true;
    const salt = Buffer.alloc(32, 7);
    const ps = new Pseudonyms({ daySalt: async () => { calls += 1; if (fail) throw new Error('x'); return salt; } }, () => clock, 50);
    expect(await ps.who(VIEWER)).toBe('?');
    expect(await ps.who(VIEWER)).toBe('?');
    expect(calls).toBe(1);
    fail = false;
    clock += 11_000;
    expect(await ps.who(VIEWER)).toBe(pseudonym(salt, VIEWER));
    expect(await ps.who(VIEWER)).toBe(pseudonym(salt, VIEWER));
    expect(calls).toBe(2);
    expect(await ps.who(undefined)).toBe('?');
  });

  it('the line never holds a key, proof, challenge, body, User-Agent or address', async () => {
    const { id, gpu, root, k, claimId } = await startAndClaim();
    const ua = 'Mozilla/5.0 secret-ua-marker';
    const ch = JSON.parse(String((await app(viaCloudFront('POST', `/api/s/${id}/gpu/challenge`, { ua, clientXff: SPOOF }))).body));
    const proof = vaultSign(gpu, ch.data);
    const body = { challenge: ch.challenge, proof, note: 'body-marker' };
    await app(viaCloudFront('POST', `/api/s/${id}/gpu`, { body, ua, clientXff: SPOOF }));
    await app(viaCloudFront('POST', `/api/s/${id}/root`, { body: { challenge: ch.challenge, proof: vaultSign(root, ch.data) }, ua }));
    await app(viaCloudFront('POST', `/api/claim/${claimId}`, { body: { k }, ua }));
    await app(viaCloudFront('GET', `/api/s/${id}/gpu/${gpu}`, { ua }));
    const all = logs.join('\n');
    for (const secret of [gpu, root, k, proof, ch.challenge, ch.data, JSON.stringify(body), 'body-marker', 'secret-ua-marker', VIEWER, SPOOF, EDGE]) {
      expect(all).not.toContain(secret);
    }
    expect(all).toContain('"who":"');
  });
});

describe('the daily salt in DynamoDB', () => {
  /** A table with real conditional puts, shared by two "instances". */
  function fakeTable() {
    const items = new Map<string, Record<string, any>>();
    const k = (key: any) => `${key.pk}|${key.sk}`;
    const calls: any[] = [];
    const client = {
      send: async (cmd: any) => {
        calls.push(cmd);
        const input = cmd.input;
        if (cmd instanceof GetCommand) return { Item: items.get(k(input.Key)) };
        if (cmd instanceof PutCommand) {
          // Let the other instance's read go first: both find no salt.
          await new Promise((r) => setTimeout(r, 5));
          if (input.ConditionExpression === 'attribute_not_exists(pk)' && items.has(k(input.Item))) {
            throw Object.assign(new Error('ccf'), { name: 'ConditionalCheckFailedException' });
          }
          items.set(k(input.Item), input.Item);
          return {};
        }
        throw new Error('unexpected command');
      },
    };
    return { client: client as unknown as DynamoDBDocumentClient, items, calls };
  }

  it('two instances creating the salt at once both end with the same one', async () => {
    const t = fakeTable();
    const a = new DynamoStore('snacks', t.client);
    const b = new DynamoStore('snacks', t.client);
    const dayStart = Date.parse('2026-12-05T00:00:00Z');
    const [sa, sb] = await Promise.all([a.daySalt('2026-12-05', dayStart + SALT_TTL_AFTER_DAY_MS), b.daySalt('2026-12-05', dayStart + SALT_TTL_AFTER_DAY_MS)]);
    expect(sa.length).toBe(32);
    expect(sb.equals(sa)).toBe(true);
    expect(t.calls.filter((c) => c instanceof PutCommand)).toHaveLength(2);
    const item = t.items.get('SALT#2026-12-05|SALT')!;
    expect(Object.keys(item).sort()).toEqual(['pk', 'salt', 'sk', 'ttl']);
    // An hour after the UTC day ends.
    expect(item.ttl).toBe(Date.parse('2026-12-06T01:00:00Z') / 1000);
    // ...so every instance's pseudonyms agree.
    const now = () => dayStart + 3600_000;
    expect(await new Pseudonyms(a, now).who('203.0.113.45')).toBe(await new Pseudonyms(b, now).who('203.0.113.45'));
    // A later read finds it with one consistent Get.
    const before = t.calls.length;
    expect((await a.daySalt('2026-12-05', 0)).equals(sa)).toBe(true);
    expect(t.calls.length - before).toBe(1);
    expect(t.calls[t.calls.length - 1].input.ConsistentRead).toBe(true);
  });

  it('a store error other than the condition is thrown (and becomes who "?")', async () => {
    const ddb = mockClient(DynamoDBDocumentClient);
    ddb.on(GetCommand).resolves({});
    ddb.on(PutCommand).rejects(Object.assign(new Error('throttled'), { name: 'ProvisionedThroughputExceededException' }));
    const ds = new DynamoStore('snacks', ddb as unknown as DynamoDBDocumentClient);
    await expect(ds.daySalt('2026-12-05', 0)).rejects.toMatchObject({ name: 'ProvisionedThroughputExceededException' });
    expect(await new Pseudonyms(ds, () => T0, 100).who('203.0.113.45')).toBe('?');
    ddb.restore();
  });
});
