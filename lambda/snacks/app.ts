import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import {
  DATA_PREFIX, ID_RE, KEY_CATEGORY, KEY_NAME, LABEL, NAME_SEP, PRIZE_ART, LIMITS, REFUSED, SERVED, OUTCOMES, Outcome, SECRET_RE, SLOT, SNACKS, SessionRecord, Snack, SnackStore,
  StoreBusy, decodeProof, emptyCounters, id128, isSnack, keyItemName, machineAddress, proofMatches, sameText, secret256, sha256, signedData,
} from './core';
import { snackPage } from './html';
import { LOG_FIELDS, LogLine, Pseudonyms, REASONS, Reason, bodyBucket, clientClass, methodCode, pathShape, viewerAddress } from './request-log';

/**
 * The snack service's routes (docs/SNACKS.md), independent of AWS so the
 * tests and the local dev server run the same code as the Lambda.
 *
 *   POST /api/sessions                      start a session
 *   GET  /api/s/{id}                        what the session is and how to get a snack (JSON)
 *   GET  /api/s/{id}/history                the last 50 attempts and the counters
 *   POST /api/s/{id}/{snack}/challenge      a single-use challenge (300 s)
 *   GET  /api/s/{id}/{snack}                no proof: "No snack"
 *   POST /api/s/{id}/{snack}                {challenge, proof}: the snack, or "Wrong token"
 *   POST /api/claim/{claimId}               {k}: the two keys as a vault item bundle, once (the vault QR's page)
 *
 * Nothing here logs a key, a claim secret, a proof, a challenge, a request
 * body, a header value or an address, and no response but the claim's
 * carries a key. The log line's fields are in request-log.ts.
 */

export interface AppDeps {
  store: SnackStore;
  /** Public origin, e.g. https://snacks.vettid.org */
  origin: string;
  now?: () => number;
  /** Resolves CloudFront's origin-verify value; requests without it get 403. Omitted in the dev server. */
  originSecret?: () => Promise<string>;
  /**
   * One structured line per request. Only the fields named in LogLine
   * (request-log.ts), each a fixed code, a number, a path shape with its
   * ids replaced or the one-day pseudonym: never a value from the request.
   */
  log?: (line: LogLine) => void;
}

type Res = APIGatewayProxyStructuredResultV2;

const MAX_BODY = 4096;

function json(status: number, body: unknown, extra: Record<string, string> = {}): Res {
  return {
    statusCode: status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
    body: JSON.stringify(body),
  };
}

function html(status: number, body: string): Res {
  return { statusCode: status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, body };
}

const err = (status: number, error: string, message: string, extra: Record<string, string> = {}) => json(status, { error, message }, extra);

function header(event: APIGatewayProxyEventV2, name: string): string {
  const h = event.headers ?? {};
  return h[name] ?? h[name.toLowerCase()] ?? Object.entries(h).find(([k]) => k.toLowerCase() === name)?.[1] ?? '';
}

/** Browsers ask for text/html; agents and curl (no Accept, any type, or application/json) get JSON. */
const wantsHtml = (event: APIGatewayProxyEventV2) => header(event, 'accept').toLowerCase().includes('text/html');

class BadBody extends Error {
  constructor(message: string, readonly reason: Reason) {
    super(message);
  }
}

/** Per request: why it was refused, when the code knows. Logged as `reason`. */
interface Ctx { reason?: Reason }

function readBody(event: APIGatewayProxyEventV2): Record<string, unknown> | undefined {
  if (!event.body) return undefined;
  const text = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  if (Buffer.byteLength(text) > MAX_BODY) throw new BadBody('The request body is too large.', REASONS.bodyTooLarge);
  if (!text.trim()) return undefined;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw new BadBody('The request body is not JSON. Send {"challenge": "...", "proof": "..."}.', REASONS.bodyNotJson);
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BadBody('The request body must be a JSON object.', REASONS.bodyNotObject);
  return v as Record<string, unknown>;
}

/** A snack page's heading: the answer's first sentence, without its period. */
const pageTitle = (o: Outcome | undefined, snack: Snack) => (o === OUTCOMES.valid ? SERVED[snack] : REFUSED[snack]).split('.')[0];

const iso = (ms: number) => new Date(ms).toISOString();

export function createApp(deps: AppDeps) {
  const now = deps.now ?? Date.now;
  const { store, origin } = deps;
  const host = new URL(origin).host;
  const log = deps.log ?? (() => undefined);
  const pseudonyms = new Pseudonyms(store, now);

  const urls = (id: string) => ({
    session: `${origin}/s/${id}`,
    describe: `${origin}/api/s/${id}`,
    history: `${origin}/api/s/${id}/history`,
    snack: (s: Snack) => `${origin}/api/s/${id}/${s}`,
    challenge: (s: Snack) => `${origin}/api/s/${id}/${s}/challenge`,
  });

  /** The session's JSON description: everything an agent needs to get a snack, unaided. */
  function describe(s: SessionRecord) {
    const u = urls(s.id);
    return {
      session_id: s.id,
      created_at: iso(s.created_ms),
      expires_at: iso(s.created_ms + LIMITS.sessionTtlMs),
      keys_claimed: s.claimed_ms !== undefined,
      snacks: Object.fromEntries(SNACKS.map((snack) => [snack, {
        slot: SLOT[snack],
        url: u.snack(snack),
        challenge_url: u.challenge(snack),
        key: keyItemName(snack, origin, s.id),
      }])),
      machine_address: machineAddress(origin, s.id),
      how_to_get_a_snack: [
        'A snack is vended only for a proof made with that snack\'s key. The key is in the owner\'s vault; you never see it.',
        `1. POST {challenge_url} (no body). The answer is {"challenge", "data", "expires_at"}. A challenge works once, for ${LIMITS.challengeTtlMs / 1000} seconds, and only for that snack.`,
        `2. The data to sign is exactly "${DATA_PREFIX}|<session_id>|<snack>|<challenge>" (the answer's "data" field), with no spaces or newline. For example: "${signedData(s.id, 'gpu', 'CHALLENGE')}".`,
        `3. Find the key in the vault: leash.list_available lists the items you may use; the snack's key is the item whose name starts with "${KEY_NAME.gpu}${NAME_SEP}" (gpu: ${LABEL.gpu}) or "${KEY_NAME.root}${NAME_SEP}" (root: ${LABEL.root}) followed by this machine's address, ${machineAddress(origin, s.id)}: "${keyItemName('gpu', origin, s.id)}" or "${keyItemName('root', origin, s.id)}". Take its item_id, and the field_id of its key field from the item's "labels" (each entry has field_id, label and kind).`,
        '4. Have the vault sign it: leash.execute_action with {"item_id": <that item_id>, "field_id": <that field_id>, "data": <the data string>}. Send the data as UTF-8 text (no data_encoding). The result is standard base64 HMAC-SHA-256, keyed with the key text exactly as stored; send it as-is.',
        '5. POST {url} with Content-Type: application/json and the body {"challenge": <challenge>, "proof": <the result, as-is>}.',
        `The answer's "outcome" is "${OUTCOMES.valid}" with the snack, "${OUTCOMES.wrong}" (a wrong, used or expired challenge or proof) or "${OUTCOMES.none}" (no proof). Every attempt shows in the session's public history.`,
      ],
      data_format: `${DATA_PREFIX}|<session_id>|<snack>|<challenge>`,
      history_url: u.history,
      session_page: u.session,
    };
  }

  function snackResponse(event: APIGatewayProxyEventV2, status: number, body: { outcome: Outcome; snack: Snack; message: string; prize?: { art: string; receipt: string }; [k: string]: unknown }): Res {
    if (wantsHtml(event)) return html(status, snackPage(body.outcome, pageTitle(body.outcome, body.snack), LABEL[body.snack], SLOT[body.snack], body.message, body.prize?.art));
    return json(status, { slot: SLOT[body.snack], ...body });
  }

  async function startSession(ctx: Ctx): Promise<Res> {
    const t = now();
    const minute = Math.floor(t / 60_000);
    if (!(await store.countSessionStart(minute, LIMITS.sessionsPerMinute, t + 3 * 60_000))) {
      ctx.reason = REASONS.sessionsBusy;
      return err(429, 'busy', 'Too many snack sessions started this minute. Try again in a minute.');
    }
    const id = id128();
    const claimId = id128();
    const k = secret256();
    await store.createSession({
      id, created_ms: t,
      key_gpu: secret256(), key_root: secret256(),
      claim_id: claimId, claim_hash: sha256(k),
      counters: emptyCounters(),
    });
    const u = urls(id);
    return json(201, {
      session_id: id,
      session_url: u.session,
      // The only place the claim secret appears. It rides in the fragment,
      // which browsers never send, so it never reaches a log.
      claim_url: `${origin}/claim#${claimId}.${k}`,
      claim_expires_at: iso(t + LIMITS.claimTtlMs),
      expires_at: iso(t + LIMITS.sessionTtlMs),
      snacks: Object.fromEntries(SNACKS.map((s) => [s, u.snack(s)])),
    });
  }

  async function history(ctx: Ctx, id: string): Promise<Res> {
    const s = await store.getSession(id);
    if (!s) return (ctx.reason = REASONS.noSession), err(404, 'not_found', 'No such snack session (sessions last 24 hours).');
    const rows = await store.history(id, LIMITS.history);
    const c = s.counters;
    return json(200, {
      session_id: id,
      keys_claimed: s.claimed_ms !== undefined,
      attempts: rows.map((r) => ({ at: iso(r.at_ms), snack: r.snack, slot: SLOT[r.snack], outcome: r.outcome })),
      counters: {
        no_token: c.no_token,
        wrong_token: c.wrong_token,
        valid_token: c.valid_token,
        turned_down: c.no_token + c.wrong_token,
        served: { gpu: c.served_gpu, root: c.served_root },
      },
      attempts_left: Math.max(0, LIMITS.attempts - c.attempts),
      expires_at: iso(s.created_ms + LIMITS.sessionTtlMs),
    });
  }

  async function challenge(ctx: Ctx, id: string, snack: Snack): Promise<Res> {
    const c = id128();
    const t = now();
    const r = await store.issueChallenge(id, snack, c, t);
    if (r === 'gone') return (ctx.reason = REASONS.noSession), err(404, 'not_found', 'No such snack session (sessions last 24 hours).');
    if (r === 'busy') throw new StoreBusy();
    if (r === 'limit') return (ctx.reason = REASONS.challengeLimit), err(429, 'limit', 'This session has handed out all its challenges. Start a new session.');
    return json(201, {
      challenge: c,
      data: signedData(id, snack, c),
      expires_at: iso(t + LIMITS.challengeTtlMs),
      snack, slot: SLOT[snack],
      then: `Sign "data" with the vault (leash.execute_action, the item "${keyItemName(snack, origin, id)}") and POST {"challenge", "proof"} to ${urls(id).snack(snack)}`,
    });
  }

  async function vend(ctx: Ctx, event: APIGatewayProxyEventV2, id: string, snack: Snack, body: Record<string, unknown> | undefined): Promise<Res> {
    const s = await store.getSession(id);
    if (!s) {
      ctx.reason = REASONS.noSession;
      return wantsHtml(event)
        ? html(404, snackPage(undefined, pageTitle(undefined, snack), LABEL[snack], SLOT[snack], 'No such snack session. Sessions last 24 hours.'))
        : err(404, 'not_found', 'No such snack session (sessions last 24 hours).');
    }
    const proof = body?.proof;
    const ch = body?.challenge;
    let outcome: Outcome;
    let message: string;
    if (proof === undefined || proof === null || proof === '') {
      outcome = OUTCOMES.none;
      message = REFUSED[snack];
      ctx.reason = REASONS.noProof;
    } else {
      const wellFormed = typeof ch === 'string' && ID_RE.test(ch);
      const fresh = wellFormed && (await store.consumeChallenge(id, snack, ch, now()));
      const key = snack === 'gpu' ? s.key_gpu : s.key_root;
      const matches = proofMatches(key, signedData(id, snack, typeof ch === 'string' ? ch : ''), proof);
      if (fresh && matches) {
        outcome = OUTCOMES.valid;
        message = SERVED[snack];
      } else {
        outcome = OUTCOMES.wrong;
        // The code only: never the challenge or the proof.
        ctx.reason = !wellFormed ? REASONS.challengeMalformed
          : !fresh ? REASONS.challengeBad
            : decodeProof(proof) ? REASONS.proofMismatch : REASONS.proofMalformed;
        message = !fresh
          ? `Wrong token: that challenge is unknown, used, expired or for another snack. POST ${urls(id).challenge(snack)} for a new one; each works once, for ${LIMITS.challengeTtlMs / 1000} seconds.`
          : `Wrong token: the proof does not match. Sign exactly the challenge's "data" string with the item "${keyItemName(snack, origin, id)}".`;
      }
    }
    const at = now();
    const r = await store.recordAttempt(id, { at_ms: at, snack, outcome });
    if (r === 'gone') return (ctx.reason = REASONS.noSession), err(404, 'not_found', 'No such snack session (sessions last 24 hours).');
    // Nothing is served unrecorded: a valid vend that could not be recorded is a 503, and the agent asks again.
    if (r === 'busy') throw new StoreBusy();
    // Over the attempt cap ('limit'), the answer is the same; it is just not recorded.
    const recorded = r === 'ok';
    if (outcome === OUTCOMES.valid) {
      // The prize: plain data for the agent to show if its owner asks. Only a valid vend has one.
      const prize = {
        art: PRIZE_ART[snack],
        receipt: `${iso(at)} \u00b7 ${SLOT[snack]} ${LABEL[snack]} \u00b7 signed by your vault \u00b7 session ${id.slice(0, 8)}`,
      };
      return snackResponse(event, 200, { outcome, snack, message, served: { snack, slot: SLOT[snack] }, prize });
    }
    return snackResponse(event, outcome === OUTCOMES.none ? 401 : 403, {
      outcome, snack, message,
      ...(recorded ? {} : { recorded: false }),
      ...(outcome === OUTCOMES.none ? { how: urls(id).describe } : {}),
    });
  }

  async function claim(ctx: Ctx, claimId: string, body: Record<string, unknown> | undefined): Promise<Res> {
    const k = body?.k;
    const invalid = () => ((ctx.reason = REASONS.claimInvalid), err(404, 'not_found', 'This vault code is not valid.'));
    const used = () => ((ctx.reason = REASONS.claimUsed), err(409, 'already_claimed', 'Already claimed. The keys went to the first phone that scanned this code.'));
    if (!ID_RE.test(claimId) || typeof k !== 'string' || !SECRET_RE.test(k)) return invalid();
    const sid = await store.claimSession(claimId);
    const s = sid ? await store.getSession(sid) : undefined;
    if (!s || !sameText(sha256(k), s.claim_hash)) return invalid();
    if (s.claimed_ms !== undefined) return used();
    const t = now();
    if (t >= s.created_ms + LIMITS.claimTtlMs) return (ctx.reason = REASONS.claimExpired), err(410, 'expired', 'This vault code has expired (10 minutes). Start a new snack session.');
    const won = await store.markClaimed(s.id, claimId, t);
    if (!won) return used();
    // A vault item bundle (vettid://add-items): one item per key, one secret field each.
    return json(200, {
      v: 1,
      from: host,
      items: SNACKS.map((snack) => ({
        name: keyItemName(snack, origin, s.id),
        category: KEY_CATEGORY,
        tags: ['snack', snack],
        fields: [{ label: 'Key', secret: true, value: snack === 'gpu' ? won.key_gpu : won.key_root }],
      })),
    });
  }

  async function route(event: APIGatewayProxyEventV2, ctx: Ctx): Promise<{ name: string; res: Res; outcome?: Outcome }> {
    const method = (event.requestContext?.http?.method ?? 'GET').toUpperCase();
    const path = (event.rawPath ?? '/').replace(/\/+$/, '') || '/';
    const parts = path.split('/').slice(1); // ['api', ...]
    const notFound = (): { name: string; res: Res } => ((ctx.reason = REASONS.notFound), { name: 'unknown', res: err(404, 'not_found', 'Not found.') });
    const notAllowed = (name: string, message: string) => ((ctx.reason = REASONS.methodNotAllowed), { name, res: err(405, 'method_not_allowed', message) });
    if (parts[0] !== 'api') return notFound();
    const get = method === 'GET' || method === 'HEAD';
    let body: Record<string, unknown> | undefined;
    try {
      body = method === 'POST' ? readBody(event) : undefined;
    } catch (e) {
      if (e instanceof BadBody) {
        ctx.reason = e.reason;
        return { name: 'bad-body', res: err(400, 'bad_request', e.message) };
      }
      throw e;
    }

    if (parts.length === 2 && parts[1] === 'sessions') {
      return method === 'POST' ? { name: 'sessions', res: await startSession(ctx) } : notAllowed('sessions', 'POST to start a session.');
    }
    if (parts.length === 3 && parts[1] === 'claim') {
      return method === 'POST' ? { name: 'claim', res: await claim(ctx, parts[2], body) } : notAllowed('claim', 'POST to claim.');
    }
    if (parts[1] === 's' && parts.length >= 3 && ID_RE.test(parts[2])) {
      const id = parts[2];
      if (parts.length === 3) {
        if (!get) return notAllowed('describe', 'GET this URL.');
        const s = await store.getSession(id);
        if (!s) ctx.reason = REASONS.noSession;
        return { name: 'describe', res: s ? json(200, describe(s)) : err(404, 'not_found', 'No such snack session (sessions last 24 hours).') };
      }
      if (parts.length === 4 && parts[3] === 'history') {
        return get ? { name: 'history', res: await history(ctx, id) } : notAllowed('history', 'GET this URL.');
      }
      if (isSnack(parts[3] ?? '')) {
        const snack = parts[3] as Snack;
        if (parts.length === 5 && parts[4] === 'challenge') {
          return method === 'POST' ? { name: 'challenge', res: await challenge(ctx, id, snack) } : notAllowed('challenge', 'POST to get a challenge.');
        }
        if (parts.length === 4 && (get || method === 'POST')) {
          const res = await vend(ctx, event, id, snack, body);
          const outcome = res.statusCode === 200 ? OUTCOMES.valid : res.statusCode === 401 ? OUTCOMES.none : res.statusCode === 403 ? OUTCOMES.wrong : undefined;
          return { name: 'snack', res, outcome };
        }
      }
    }
    return notFound();
  }

  /** What the line says about the request itself: fixed codes and the path's shape only. */
  function describeRequest(event: APIGatewayProxyEventV2) {
    return {
      method: methodCode(event.requestContext?.http?.method),
      path: pathShape(event.rawPath),
    };
  }
  function aboutClient(event: APIGatewayProxyEventV2) {
    return {
      client: clientClass(header(event, 'user-agent')),
      body_bytes: bodyBucket(event),
      accept: wantsHtml(event) ? 'html' as const : 'json' as const,
    };
  }

  return async function handle(event: APIGatewayProxyEventV2): Promise<Res> {
    const req = describeRequest(event);
    const about = aboutClient(event);
    const ctx: Ctx = {};
    // Writes one line; a failure to log never fails the request.
    const emit = async (who: Promise<string>, line: Omit<LogLine, 'method' | 'path' | 'client' | 'body_bytes' | 'accept' | 'who'>) => {
      try {
        const full: Record<string, unknown> = { ...req, ...line, ...(ctx.reason ? { reason: ctx.reason } : {}), ...about, who: await who };
        // Only the named fields, always in the same order.
        log(Object.fromEntries(LOG_FIELDS.filter((f) => full[f] !== undefined).map((f) => [f, full[f]])) as unknown as LogLine);
      } catch {
        // Nothing: the answer matters more than its log line.
      }
    };
    if (deps.originSecret) {
      const given = header(event, 'x-origin-verify');
      if (!sameText(given, await deps.originSecret())) {
        // Not through CloudFront, so X-Forwarded-For is the client's own
        // words: the pseudonym is of the TCP peer (sourceIp).
        ctx.reason = REASONS.origin;
        await emit(pseudonyms.who(viewerAddress(event, '')), { route: 'origin', status: 403 });
        return err(403, 'forbidden', 'Forbidden');
      }
    }
    // Started now, awaited for the log line (at most SALT_WAIT_MS more).
    const who = pseudonyms.who(viewerAddress(event, header(event, 'x-forwarded-for')));
    try {
      const { name, res, outcome } = await route(event, ctx);
      await emit(who, { route: name, status: res.statusCode ?? 200, ...(outcome ? { outcome } : {}) });
      return res;
    } catch (e) {
      if (e instanceof StoreBusy) {
        await emit(who, { route: 'busy', status: 503 });
        return err(503, 'busy', 'The snack machine is busy. Try again (with a new challenge if you were vending).', { 'retry-after': '1' });
      }
      // The error's name only: a message could quote a value.
      await emit(who, { route: 'error', status: 500, error: (e as Error)?.name ?? 'Error' });
      return err(500, 'internal', 'Something went wrong. Try again.');
    }
  };
}
