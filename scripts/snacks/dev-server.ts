// The snack demo on this machine (docs/SNACKS.md "Local test"): the page
// from sites/snacks and the service (lambda/snacks/app.ts) with an
// in-memory store, behind the same path rules and CSP as CloudFront.
//
//   npm run snacks:dev            http://localhost:8787
//   PORT=9000 npm run snacks:dev
//
// Listens on 127.0.0.1 only. State is lost when it stops.

import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { createApp } from '../../lambda/snacks/app';
import { MemoryStore } from '../../lambda/snacks/memory-store';

const PORT = Number(process.env.PORT ?? 8787);
const ROOT = join(__dirname, '..', '..', 'sites', 'snacks');
const ORIGIN = process.env.SNACKS_ORIGIN ?? `http://localhost:${PORT}`;

// As StaticSite's response headers policy (lib/constructs/static-site.ts).
const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'self'", "img-src 'self'", "font-src 'self'",
  "manifest-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "require-trusted-types-for 'script'",
].join('; ');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const app = createApp({ store: new MemoryStore(), origin: ORIGIN, log: (l) => console.log(JSON.stringify(l)) });

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

async function api(req: IncomingMessage, res: ServerResponse, path: string) {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers[k] = v;
  const body = await readBody(req);
  const event = {
    version: '2.0', routeKey: '$default', rawPath: path, rawQueryString: '', headers,
    // No X-Forwarded-For here: the log's `who` is the TCP peer's pseudonym.
    requestContext: { http: { method: req.method ?? 'GET', path, sourceIp: req.socket.remoteAddress ?? '' } },
    body: body || undefined, isBase64Encoded: false,
  } as unknown as APIGatewayProxyEventV2;
  const r = await app(event);
  res.writeHead(r.statusCode ?? 200, { ...(r.headers as Record<string, string>), 'content-security-policy': CSP });
  res.end(req.method === 'HEAD' ? undefined : r.body);
}

/** As the edge function's jsonRoutes: /s/<id> asked for anything but text/html is a 307 to /api/s/<id>. */
function jsonTwin(req: IncomingMessage, uri: string): string | undefined {
  const accept = String(req.headers.accept ?? '').toLowerCase();
  const m = /^\/s\/([A-Za-z0-9_-]+)$/.exec(uri);
  return m && !accept.includes('text/html') ? `/api/s/${m[1]}` : undefined;
}

async function file(res: ServerResponse, uri: string) {
  // The edge function's rules: /s/<id> is the session view; /x and /x/ are /x/index.html.
  if (uri.startsWith('/s/') && uri.length > 3) uri = '/s/index.html';
  else if (uri.endsWith('/')) uri += 'index.html';
  else if (uri.lastIndexOf('.') < uri.lastIndexOf('/') + 1) uri += '/index.html';
  const p = normalize(join(ROOT, decodeURIComponent(uri)));
  let status = 200;
  let path = p;
  if (!p.startsWith(ROOT + sep) || !(await stat(p).then((s) => s.isFile(), () => false))) {
    status = 404;
    path = join(ROOT, '404.html');
  }
  res.writeHead(status, {
    'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
    'content-security-policy': CSP,
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
  });
  res.end(await readFile(path));
}

createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  const twin = jsonTwin(req, path);
  if (twin) {
    res.writeHead(307, { location: twin, 'cache-control': 'no-store', vary: 'Accept' }).end();
    return;
  }
  (path.startsWith('/api/') ? api(req, res, path) : file(res, path)).catch((e) => {
    console.error(e);
    res.writeHead(500).end();
  });
}).listen(PORT, '127.0.0.1', () => console.log(`snack demo on ${ORIGIN}`));
