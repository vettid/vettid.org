import { createHmac, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

/**
 * What the snack service's per-request log line says about a request,
 * beyond its route, status and outcome (docs/SNACKS.md "Exactly what is
 * kept"): the method, the path's shape, a refusal reason, a coarse client
 * class, a bucketed body size, whether HTML or JSON was asked for, and
 * `who`, a one-day pseudonym of the sender's address.
 *
 * Every field is a fixed code or a shape with ids replaced: never a
 * header value, a key, a proof, a claim secret, a challenge, a body or an
 * address. The salt and the address never leave this module.
 */

/** Short fixed codes for why a request was refused. */
export const REASONS = {
  methodNotAllowed: 'method',
  notFound: 'not_found',
  bodyTooLarge: 'body_too_large',
  bodyNotJson: 'body_not_json',
  bodyNotObject: 'body_not_object',
  noSession: 'no_session',
  noProof: 'no_proof',
  /** No challenge, or not a 22-character id. */
  challengeMalformed: 'challenge_malformed',
  /** Unknown, used, expired or for another snack (one conditional delete decides; it cannot tell which). */
  challengeBad: 'challenge_bad',
  proofMalformed: 'proof_malformed',
  proofMismatch: 'proof_mismatch',
  challengeLimit: 'challenge_limit',
  sessionsBusy: 'sessions_per_minute',
  claimInvalid: 'claim_invalid',
  claimUsed: 'claim_used',
  claimExpired: 'claim_expired',
  origin: 'origin',
} as const;
export type Reason = (typeof REASONS)[keyof typeof REASONS];

export type ClientClass = 'browser' | 'curl' | 'python' | 'node' | 'go' | 'agent-mcp' | 'other' | 'none';
export type BodyBucket = '0' | '<=256' | '<=1k' | '<=4k' | '>4k';

export interface LogLine {
  method?: string;
  path?: string;
  route: string;
  status: number;
  outcome?: string;
  reason?: Reason;
  client?: ClientClass;
  body_bytes?: BodyBucket;
  accept?: 'html' | 'json';
  who?: string;
  error?: string;
}

/** The fields a log line may carry, in order. The tests hold every line to these. */
export const LOG_FIELDS = ['method', 'path', 'route', 'status', 'outcome', 'reason', 'client', 'body_bytes', 'accept', 'who', 'error'] as const;

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
/** The method, or `other` for anything not standard (a fixed code, never the raw text). */
export const methodCode = (m: string | undefined): string => {
  const u = String(m ?? '').toUpperCase();
  return METHODS.includes(u) ? u : 'other';
};

export const MAX_PATH = 64;
const ID_SEGMENT = /^[A-Za-z0-9_-]{22}$/;
/**
 * A longer token-like segment: a key is 43 base64url characters and a
 * proof 44 base64 ones, so a client that puts either in the path never
 * gets it logged.
 */
const TOKEN_SEGMENT = /^[A-Za-z0-9_+=%.-]{16,}$/;

/**
 * The path's shape: `/api/s/:id/gpu`, `/api/claim/:id`. Every 22-character
 * id-like segment (session, claim, challenge) becomes `:id`, every longer
 * token-like one `:tok`; non-printable characters are dropped, then it is
 * cut to 64 characters. The query string is never part of it (rawPath).
 */
export function pathShape(rawPath: string | undefined): string {
  // eslint-disable-next-line no-control-regex
  const printable = String(rawPath ?? '/').replace(/[^\x20-\x7e]/g, '');
  const shaped = printable
    .split('/')
    .map((s) => (ID_SEGMENT.test(s) ? ':id' : TOKEN_SEGMENT.test(s) ? ':tok' : s))
    .join('/');
  return (shaped || '/').slice(0, MAX_PATH);
}

/**
 * A coarse class from the User-Agent; the string itself is never kept.
 * Agent frameworks and MCP clients first (they often run on node or
 * python), then the common HTTP libraries, then browsers.
 */
export function clientClass(userAgent: string | undefined): ClientClass {
  const ua = String(userAgent ?? '').trim().toLowerCase();
  if (!ua) return 'none';
  if (/\bmcp\b|mcp-|claude|anthropic|openai|chatgpt|gptbot|langchain|llamaindex|autogen|crewai/.test(ua)) return 'agent-mcp';
  if (/^curl\//.test(ua)) return 'curl';
  if (/python|aiohttp|httpx|urllib|requests\//.test(ua)) return 'python';
  if (/^node\b|node-fetch|undici|axios|\bgot\b|\bbun\/|\bdeno\//.test(ua)) return 'node';
  if (/go-http-client|^go\b|\bgolang\b/.test(ua)) return 'go';
  if (/^mozilla\//.test(ua)) return 'browser';
  return 'other';
}

/** The body's length in bytes, bucketed. */
export function bodyBucket(event: Pick<APIGatewayProxyEventV2, 'body' | 'isBase64Encoded'>): BodyBucket {
  const b = event.body;
  if (!b) return '0';
  const n = event.isBase64Encoded ? Math.floor((b.length * 3) / 4) : Buffer.byteLength(b);
  if (n === 0) return '0';
  if (n <= 256) return '<=256';
  if (n <= 1024) return '<=1k';
  if (n <= 4096) return '<=4k';
  return '>4k';
}

/**
 * The viewer's address, for the pseudonym only (never logged or stored).
 *
 * The chain is viewer -> CloudFront -> HTTP API -> Lambda:
 *
 * - CloudFront takes the viewer's address from the TCP connection and
 *   appends it to the END of any X-Forwarded-For the viewer sent, so a
 *   viewer can put fake entries before it but never after it:
 *   https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/RequestAndResponseBehaviorCustomOrigin.html#RequestCustomIPAddresses
 *   (CloudFront forwards X-Forwarded-For whatever the origin request
 *   policy says: the table in #request-custom-headers-behavior.)
 * - The same page says API Gateway, like a load balancer, appends the
 *   address of the CloudFront edge that connected to it. For an HTTP API,
 *   `requestContext.http.sourceIp` is "the source IP address of the
 *   immediate TCP connection making the request to API Gateway":
 *   https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-logging-variables.html
 *   i.e. that edge. X-Forwarded-For is a reserved header there (no mapping
 *   can change it):
 *   https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-parameter-mapping.html#http-api-mapping-reserved-headers
 *
 * So: drop a last entry equal to sourceIp (the edge, if API Gateway
 * appended it; if it did not, the last entry is already CloudFront's), and
 * take the right-most remaining entry. Anything a client put in the
 * header sits to the left of it and is ignored. An entry that is not an
 * address gives undefined (`who: "?"`).
 *
 * Without the header (the local dev server) it is sourceIp. A request
 * refused by the origin check did not come through CloudFront, so its
 * header is the client's own: the caller uses sourceIp for those.
 */
export function viewerAddress(event: APIGatewayProxyEventV2, xffHeader: string): string | undefined {
  const source = event.requestContext?.http?.sourceIp?.trim() || undefined;
  const entries = xffHeader.split(',').map((s) => s.trim()).filter(Boolean);
  if (entries.length === 0) return source && isIP(source) ? source : undefined;
  if (source && entries.length > 1 && entries[entries.length - 1] === source) entries.pop();
  const ip = entries[entries.length - 1];
  return isIP(ip) ? ip : undefined;
}

/** The daily salt's store: 32 random bytes per UTC day, the same for every instance. */
export interface SaltStore {
  /** The day's salt, created if missing (a conditional put; on a conflict, the stored one). */
  daySalt(day: string, expiresMs: number): Promise<Buffer>;
}

export const SALT_BYTES = 32;
export const newSalt = (): Buffer => randomBytes(SALT_BYTES);
/** A day's salt is deleted (DynamoDB TTL) about this long after the day starts. */
export const SALT_TTL_MS = 48 * 3600_000;
/** The longest a request waits for the salt before logging `who: "?"`. */
export const SALT_WAIT_MS = 250;
/** After a failed salt read, the store is left alone this long (each request logs `who: "?"`). */
export const SALT_RETRY_MS = 10_000;

export const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** `who`: the first 12 hex characters of HMAC-SHA-256(day's salt, address). */
export const pseudonym = (salt: Buffer, ip: string): string => createHmac('sha256', salt).update(ip, 'utf8').digest('hex').slice(0, 12);

/**
 * Day salts, cached per instance for their day. Never throws: a salt that
 * cannot be read or created in time gives `?`.
 */
export class Pseudonyms {
  private day?: string;
  private salt?: Buffer;
  private pending?: Promise<Buffer | undefined>;
  private failedUntil = 0;

  constructor(
    private readonly store: SaltStore,
    private readonly now: () => number = Date.now,
    private readonly waitMs = SALT_WAIT_MS,
  ) {}

  private saltFor(t: number): Promise<Buffer | undefined> {
    const day = utcDay(t);
    if (this.day !== day) {
      this.day = day;
      this.salt = undefined;
      this.pending = undefined;
      this.failedUntil = 0;
    }
    if (this.salt) return Promise.resolve(this.salt);
    if (t < this.failedUntil) return Promise.resolve(undefined);
    if (!this.pending) {
      const dayStart = Date.parse(`${day}T00:00:00.000Z`);
      this.pending = this.store.daySalt(day, dayStart + SALT_TTL_MS).then(
        (s) => {
          if (this.day === day && s.length === SALT_BYTES) this.salt = s;
          this.pending = undefined;
          return this.salt;
        },
        () => {
          if (this.day === day) this.failedUntil = this.now() + SALT_RETRY_MS;
          this.pending = undefined;
          return undefined;
        },
      );
    }
    return this.pending;
  }

  /** The address's pseudonym for today, or `?`. */
  async who(ip: string | undefined): Promise<string> {
    if (!ip) return '?';
    try {
      const pending = this.saltFor(this.now());
      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<undefined>((r) => { timer = setTimeout(() => r(undefined), this.waitMs); });
      const salt = await Promise.race([pending, timeout]);
      clearTimeout(timer);
      return salt ? pseudonym(salt, ip) : '?';
    } catch {
      return '?';
    }
  }
}
