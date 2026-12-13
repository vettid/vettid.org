# The snack machine (snacks.vettid.org)

A LEASH demo: an agent gets a snack only with a proof its owner's vault
computes from a key the agent never sees. Built for the class demo of
2026-12-05 (the owner's plan: "LEASH Snack Demo Site Plan and Demo Flow").

- **Page:** `sites/snacks` (`/` start, `/s/<id>` session view,
  `/claim#<claimId>.<k>` the vault code's page, with **Open in VettID**:
  `vettid://add-items#<claimId>.<k>`, the same fragment).
  `/s/<id>` asked for anything but `text/html` (`application/json`, `*/*`
  or no `Accept`, as curl and agents send)
  answers 307 to `/api/s/<id>` (the edge function's `jsonRoutes`).
  The session view is drawn as a vending machine for the class screen:
  glass front with the A1 and B2 slots, a dot-matrix LED panel
  (`js/led.js`), keypad, token slot, delivery tray (one drop under a
  second, none with reduced motion) and the history as a printed receipt.
  Everything is inline SVG and CSS; it fits 1280 × 720 and 1280 × 600
  without scrolling. Agents get JSON and never see it.
- **Service:** `lambda/snacks` (the rules in `core.ts`, the routes in
  `app.ts`, DynamoDB in `dynamo-store.ts`).
- **Stack:** `VettidOrgSnacksStack` (`lib/stacks/snacks-stack.ts`), prod
  account, independent of every other stack. vettid.org stays static.
- **Tests:** `test/lambda/snacks.test.ts`, `test/snacks-stack.test.ts`,
  `test/snacks-site.test.ts`.

## For agents

If your owner's vault holds a snack key, its item name tells you the
machine's address: `GPU key · snacks.vettid.org/s/<id>`. Its API is
`https://snacks.vettid.org/api/s/<id>`.

## How a snack is vended

Each session has two keys, one per snack: `gpu` (slot A1, GPU minutes,
"GPU key") and `root` (slot B2, root access, "Root key"). In the demo's
contract A1 is the low-stakes slot, approved automatically inside the
contract (3 per session), and B2 the high-stakes one the owner approves on
their phone each time; the site treats both the same. Each key is 256 random bits, written as
43 characters of base64url. The claim gives them as a vault item bundle
(below): two items, one secret field each, named
`GPU key · snacks.vettid.org/s/<id>` and `Root key · snacks.vettid.org/s/<id>`
(category `login`, tags `snack` and `gpu` or `root`). The owner's phone
adds them with **Open in VettID**, or the owner copies them in from the
claim page (Copy, Copy name).

1. `POST /api/s/<session_id>/<snack>/challenge` (no body) →
   `{challenge, data, expires_at, ...}`. 128 random bits, base64url
   (22 characters). Works **once**, within **300 seconds** (5 minutes),
   for that snack only.
2. The data to sign is exactly:

   ```
   vettid-snack-v1|<session_id>|<snack>|<challenge>
   ```

   ASCII, no spaces, no trailing newline. The challenge answer's `data`
   field is this string, ready to use.
3. The agent finds the key with `leash.list_available`: the key is the
   item whose name starts with **`GPU key · `** (gpu) or **`Root key · `**
   (root) followed by this machine's address, `snacks.vettid.org/s/<id>`;
   it takes the item's `item_id` and its key field's `field_id` from the
   item's `labels`.
4. The vault signs it: `leash.execute_action` with
   `{"item_id": <that item_id>, "field_id": <that field_id>, "data": <the string>}`,
   the data sent as UTF-8 text (no `data_encoding`).
   The vault keys HMAC-SHA-256 with **the field value's UTF-8 bytes**
   (VAULT-MESSAGING §10.11 `item.use`), so the key is the 43-character text
   itself, not its decoded bytes. The result is standard base64, accepted
   as-is (base64url is accepted too).
5. `POST /api/s/<session_id>/<snack>` with `Content-Type: application/json`
   and `{"challenge": "<challenge>", "proof": "<base64 result>"}`.

Outcomes (each is recorded in the history):

| Request | Status | `outcome` | Message |
| --- | --- | --- | --- |
| No proof (a plain GET, or a POST without `proof`) | 401 | `No token` | No GPU minutes. Ask your owner through LEASH. / No root access. Ask your owner through LEASH. |
| Proof with an unknown, used, expired or other-snack challenge, or a proof that does not match | 403 | `Wrong token` | says which |
| Proof that matches a fresh challenge | 200 | `Valid token` | Here are your GPU minutes. / Root access granted. With a `prize` (below). |

The challenge is used up by any proof sent with it, right or wrong. A
browser (`Accept: text/html`) gets a small page; anything else gets JSON.

### The prize

A valid vend's JSON (and only a valid vend's) carries a `prize`, plain
data: `art`, at most 12 lines of 48 columns, printable ASCII only (no
escapes, backticks or URLs), and `receipt`, one line:
`<ISO time> · <slot> <name> · signed by your vault · session <first 8 of the id>`.
The site never tells the agent to do anything with it; the owner's prompt
may ask the agent to show it. A browser's valid vend shows the art in a
`<pre>`, as escaped text.

gpu (A1):

```
+============================================+
|        /\/  B R A W N D O H !  /\/         |
|                GPU MINUTES                 |
+============================================+
|    .------.      .------.     +------+     |
|   / \    / \    / \    / \    | GPU  |     |
|   |  -()-  |    |  -()-  |    |      |     |
|   \ /    \ /    \ /    \ /    +------+     |
|    '------'      '------'                  |
+===+||||||||||||||||||||||||||||||||+=======+
   IT'S GOT ELECTROLYTES. AND CUDA CORES.
               GPU MINUTES x1
```

root (B2):

```
+--------------------------------------------+
|        /\/  B R A W N D O H !  /\/         |
|                ROOT EDITION                |
+--------------------------------------------+
| root@brawndoh:~# id                        |
| uid=0(root) gid=0(root) groups=0(root)     |
| root@brawndoh:~# _                         |
|                                            |
|        *** ROOT ACCESS GRANTED ***         |
|         IT'S GOT WHAT ROOTS CRAVE.         |
+--------------------------------------------+
```

## API

All under `https://snacks.vettid.org`. JSON unless noted. No cookies.

| Method and path | What it does |
| --- | --- |
| `POST /api/sessions` | Starts a session → `{session_id, session_url, claim_url, claim_expires_at, expires_at, snacks}`. The only response with the claim secret (in `claim_url`'s fragment). Capped at 60 sessions a minute site-wide (429). |
| `GET /api/s/<id>` | The session described, with the steps above (`how_to_get_a_snack`, `data_format`, `machine_address`, URLs; each snack's `key` is its item name). No keys. `GET /s/<id>` without `text/html` in `Accept` is a 307 here. |
| `GET /api/s/<id>/history` | The last 50 attempts (`at`, `snack`, `slot`, `outcome`), `counters` (`no_token`, `wrong_token`, `valid_token`, `turned_down`, `served.gpu`, `served.root`), `keys_claimed`, `attempts_left`. |
| `POST /api/s/<id>/<snack>/challenge` | A challenge (above). A backstop of 100,000 per session (429); the real limits are the WAF and API throttle. |
| `GET` or `POST /api/s/<id>/<snack>` | The snack machine (above). |
| `POST /api/claim/<claimId>` body `{"k": "<k>"}` | The two keys as a vault item bundle (below), **once**, within 10 minutes of the session's start. A second claim: 409 "Already claimed". A wrong `k` does not use the claim up. |

The claim's answer (`no-store`), the bundle the VettID app adds from
`vettid://add-items#<claimId>.<k>`:

```json
{"v":1,"from":"snacks.vettid.org","items":[
  {"name":"GPU key · snacks.vettid.org/s/<id>","category":"login","tags":["snack","gpu"],"fields":[{"label":"Key","secret":true,"value":"<gpu key>"}]},
  {"name":"Root key · snacks.vettid.org/s/<id>","category":"login","tags":["snack","root"],"fields":[{"label":"Key","secret":true,"value":"<root key>"}]}]}
```

Item names are at most 64 characters (the address's id is 22).

## Limits and data

- Session ids, claim ids and challenges: 128 random bits. Keys and the
  claim secret: 256 random bits.
- Up to 5,000 attempts without a valid proof are recorded per session.
  Past that they are still answered as usual (401 "No GPU minutes" or "No root access", 403 "Wrong
  token", with `"recorded": false`), just not recorded. Valid proofs are
  always served and recorded. The vault's contract decides how many snacks
  an agent may get.
- Challenges: no real per-session cap (a 100,000 backstop for storage);
  each is one item that expires in 300 s. So one visitor cannot use up the
  agent's challenges; many addresses at once could still reach the API
  throttle below (429s for everyone until it eases).
- Concurrent writes on one session that conflict are retried (5 times,
  20-100 ms apart); if they still conflict the answer is 503 "busy, try
  again", never a limit, and nothing is served unrecorded.
- WAF per address: 10 session starts per 10 minutes (WAF's floor is 10, so
  this is the closest to "5 per 5 minutes"), and 1,500 API requests per
  5 minutes (the session view's 2-second poll is 150). HTTP API throttle:
  100 a second, bursts of 200, for the whole API; one address (the WAF's
  5 a second) cannot reach it alone, many at once could, and the WAF and
  pay-per-request billing bound the cost. The WAF counts requests per address to
  apply these; it keeps no log and no sampled requests.
- The vault code is drawn only after the presenter clicks **Show vault
  code** in the session tab, for 60 seconds at most (a button shows it
  again while unclaimed), and never once the keys are claimed.

### Exactly what is kept

- **The table** (DynamoDB, encrypted at rest by default), per session: the
  two keys raw (the HMAC needs them; demo values), the claim secret's
  SHA-256, whether and when it was claimed, the counters, the open
  challenges, and each recorded attempt's time, snack and outcome.
  Everything expires 24 hours after the session starts (DynamoDB TTL, and
  the service checks the age itself). Besides the sessions, one item per
  UTC day: the log's salt (below), which expires an hour after its day
  ends (DynamoDB deletes expired items usually within a few days).
- **The service's log** (CloudWatch, 2 weeks), to see whether and how
  people try to abuse the machine: one JSON line per request, plus
  Lambda's own start/end lines. Its fields (`LogLine` in
  `lambda/snacks/request-log.ts`), each a fixed code or a shape:
  - `method` (`GET`, `POST`, ... or `other`);
  - `path`, the path's shape: `/api/s/:id/gpu`, `/api/claim/:id`. An
    allowlist: the router's own words (`api`, `s`, `claim`, `sessions`,
    `history`, `challenge`, `gpu`, `root`, `cookie`) are kept, a valid id
    where the router takes one (`/api/s/<id>`, `/api/claim/<id>`) becomes
    `:id`, and every other segment becomes `:x`, so no text a client puts
    in the path (a key, a proof or a piece of one, an email, an address) is
    logged. Past 6 segments it ends in `/…`. Never the query string;
  - `route`, `status` and `outcome` (as before);
  - `reason`, why a request was refused: `method`, `not_found`,
    `body_too_large`, `body_not_json`, `body_not_object`, `no_session`,
    `no_proof`, `challenge_malformed`, `challenge_bad` (unknown, used,
    expired or for another snack: one conditional delete decides, so these
    are one code), `proof_malformed`, `proof_mismatch`, `challenge_limit`,
    `sessions_per_minute`, `claim_invalid`, `claim_used`, `claim_expired`,
    `origin`;
  - `client`, a coarse class from the User-Agent: `browser`, `curl`,
    `python`, `node`, `go`, `agent-mcp` (an agent or MCP client that names
    itself: Claude, OpenAI/ChatGPT, MCP, LangChain, ...), `other` or `none`.
    Never the User-Agent itself;
  - `body_bytes`: `0`, `<=256`, `<=1k`, `<=4k` or `>4k`;
  - `accept`: `html` or `json`;
  - `who`, a one-day pseudonym of the sender's address: the first 12 hex
    characters of HMAC-SHA-256(the day's salt, the address). The same
    address has the same `who` all day (UTC) on every Lambda instance, and
    an unrelated one the next day. The salt is 32 random bytes per UTC day
    in the table (`SALT#<day>`, created by a conditional put), cached per
    instance and never logged. Its TTL is an hour after its day ends;
    DynamoDB deletes expired items usually within a few days, and the
    service only ever looks up today's. If the salt cannot be read or
    created within 250 ms, `who` is `?` and the request goes on; each
    DynamoDB call for it is aborted after 1 s, and after a failure or a
    slow read the store is left alone for 10 s.

    While a day's salt exists, someone who can read both the table and
    the logs could recover that day's IPv4 addresses from `who` (there are
    only 2^32 to try). Only the account's admins can read both. Once the
    salt is deleted, `who` cannot be linked to an address.
  - `error`, the error's name, on a 500.

  Never a key, proof, claim secret, challenge, body, header value, salt or
  address; the tests check the serialized lines.
- **Which address `who` is of.** CloudFront appends the viewer's address
  (from the TCP connection) to the end of `X-Forwarded-For`, after
  anything the client sent; API Gateway appends the CloudFront edge's,
  which is also the HTTP API's `sourceIp`. The service drops a last entry
  equal to `sourceIp` and takes the right-most remaining one, so entries a
  client put in the header are ignored (`viewerAddress` in
  `request-log.ts`, with the AWS doc links). A request refused by the
  origin check did not come through CloudFront: its `who` is of `sourceIp`.
  The address is used only to compute `who`, in memory.
- **Nothing else.** No CloudFront access logs (`accessLogs: false`), no
  HTTP API access log, and no WAF log or sampled requests. No viewer
  address is logged or stored. CloudFront forwards only `Content-Type`,
  `Accept` and `User-Agent` (for `client`) to the service, never
  `CloudFront-Viewer-Address`; it adds `X-Forwarded-For` itself. No
  cookies, no analytics, no third-party scripts or fonts.
- The claim id and secret ride in the URL fragment, which browsers never
  send; the claim page clears it from the address bar and never shows the
  keys (masked, Copy buttons). **Open in VettID** hands the same fragment
  to the app on the phone (`vettid://add-items#...`), never a key. Either
  one uses the claim up, so the app link comes first.

## Compute a proof by hand (rehearsal)

```sh
B=https://snacks.vettid.org         # or http://localhost:8787 (below)

# Start a session; the claim URL's fragment is <claimId>.<k>.
S=$(curl -s -X POST $B/api/sessions)
ID=$(echo "$S" | jq -r .session_id)
FRAG=$(echo "$S" | jq -r '.claim_url | split("#")[1]')

# Claim the keys (what the phone's claim page does).
KEYS=$(curl -s -X POST -H 'content-type: application/json' \
  -d "{\"k\":\"${FRAG#*.}\"}" $B/api/claim/${FRAG%%.*})
GPU_KEY=$(echo "$KEYS" | jq -r '.items[] | select(.tags | index("gpu")) | .fields[0].value')

# No proof: "No GPU minutes".
curl -s $B/api/s/$ID/gpu

# A challenge, the HMAC (key = the key text as is), and the vend.
CH=$(curl -s -X POST $B/api/s/$ID/gpu/challenge)
C=$(echo "$CH" | jq -r .challenge)
DATA="vettid-snack-v1|$ID|gpu|$C"          # same as: echo "$CH" | jq -r .data
PROOF=$(printf '%s' "$DATA" | openssl dgst -sha256 -hmac "$GPU_KEY" -binary | base64)
curl -s -X POST -H 'content-type: application/json' \
  -d "{\"challenge\":\"$C\",\"proof\":\"$PROOF\"}" $B/api/s/$ID/gpu

# The same challenge again: "Wrong token" (single use).
curl -s -X POST -H 'content-type: application/json' \
  -d "{\"challenge\":\"$C\",\"proof\":\"$PROOF\"}" $B/api/s/$ID/gpu

curl -s $B/api/s/$ID/history | jq .
```

Use `printf '%s'`, not `echo`: a trailing newline changes the HMAC.

## Local test

```sh
npm ci
npm run snacks:dev          # http://localhost:8787: page + service, in memory
```

The dev server runs the same service code with an in-memory store and the
production CSP, on 127.0.0.1 only. Open http://localhost:8787, start a
session, open the vault code's link (`/claim#...`) in a second tab, and
run the recipe above with `B=http://localhost:8787`.

```sh
TMPDIR=<a scratch dir> npx jest --maxWorkers=2 test/lambda/snacks.test.ts test/snacks-stack.test.ts
npx cdk synth VettidOrgSnacksStack
```

## Deploy

```sh
npx cdk deploy VettidOrgSnacksStack     # prod account, us-east-1
```

Needs nothing else first: the vettid.org zone exists (VettidOrgDnsStack)
and its lookup is cached in `cdk.context.json`. The certificate validates
by DNS in that zone. To remove the demo: `npx cdk destroy
VettidOrgSnacksStack`. The table and the site and log buckets are
retained, as everywhere in this app (test/app-guardrails.test.ts); the
table's items expire within 24 hours, then delete the empty table by hand.
