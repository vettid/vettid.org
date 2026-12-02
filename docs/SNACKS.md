# The snack machine (snacks.vettid.org)

A LEASH demo: an agent gets a snack only with a proof its owner's vault
computes from a key the agent never sees. Built for the class demo of
2026-12-05 (the owner's plan: "LEASH Snack Demo Site Plan and Demo Flow").

- **Page:** `sites/snacks` (`/` start, `/s/<id>` session view,
  `/claim#<claimId>.<k>` the vault code's page).
- **Service:** `lambda/snacks` (the rules in `core.ts`, the routes in
  `app.ts`, DynamoDB in `dynamo-store.ts`).
- **Stack:** `VettidOrgSnacksStack` (`lib/stacks/snacks-stack.ts`), prod
  account, independent of every other stack. vettid.org stays static.
- **Tests:** `test/lambda/snacks.test.ts`, `test/snacks-stack.test.ts`.

## How a snack is vended

Each session has two keys, one per snack: `cookie` (slot A1, "Cookie key")
and `cake` (slot B2, "Cake key"). Each key is 256 random bits, written as
43 characters of base64url. The owner copies them into the vault from the
claim page (two items, one secret field each).

1. `POST /api/s/<session_id>/<snack>/challenge` (no body) →
   `{challenge, data, expires_at, ...}`. 128 random bits, base64url
   (22 characters). Works **once**, within **120 seconds**, for that snack
   only.
2. The data to sign is exactly:

   ```
   vettid-snack-v1|<session_id>|<snack>|<challenge>
   ```

   ASCII, no spaces, no trailing newline. The challenge answer's `data`
   field is this string, ready to use.
3. The vault signs it: `leash.execute_action` with
   `{"item_id": <the key's item>, "field_id": <its secret field>, "data": <the string>}`.
   The vault keys HMAC-SHA-256 with **the field value's UTF-8 bytes**
   (VAULT-MESSAGING §10.11 `item.use`), so the key is the 43-character text
   itself, not its decoded bytes. The result is base64.
4. `POST /api/s/<session_id>/<snack>` with `Content-Type: application/json`
   and `{"challenge": "<challenge>", "proof": "<base64 result>"}`.

Outcomes (each is recorded in the history):

| Request | Status | `outcome` | Message |
| --- | --- | --- | --- |
| No proof (a plain GET, or a POST without `proof`) | 401 | `No token` | No snack. Ask your owner through LEASH. |
| Proof with an unknown, used, expired or other-snack challenge, or a proof that does not match | 403 | `Wrong token` | says which |
| Proof that matches a fresh challenge | 200 | `Valid token` | Here is your cookie. / Here is your cake. |

The challenge is used up by any proof sent with it, right or wrong. A
browser (`Accept: text/html`) gets a small page; anything else gets JSON.

## API

All under `https://snacks.vettid.org`. JSON unless noted. No cookies.

| Method and path | What it does |
| --- | --- |
| `POST /api/sessions` | Starts a session → `{session_id, session_url, claim_url, claim_expires_at, expires_at, snacks}`. The only response with the claim secret (in `claim_url`'s fragment). Capped at 20 sessions a minute site-wide (429). |
| `GET /api/s/<id>` | The session described, with the steps above (`how_to_get_a_snack`, `data_format`, URLs). No keys. |
| `GET /api/s/<id>/history` | The last 50 attempts (`at`, `snack`, `slot`, `outcome`), `counters` (`no_token`, `wrong_token`, `valid_token`, `turned_down`, `served.cookie`, `served.cake`), `keys_claimed`, `attempts_left`. |
| `POST /api/s/<id>/<snack>/challenge` | A challenge (above). At most 300 per session (429). |
| `GET` or `POST /api/s/<id>/<snack>` | The snack machine (above). |
| `POST /api/claim/<claimId>` body `{"k": "<k>"}` | The two keys `{keys: [{name, snack, value}]}`, **once**, within 10 minutes of the session's start. A second claim: 409 "Already claimed". A wrong `k` does not use the claim up. |

## Limits and data

- Session ids, claim ids and challenges: 128 random bits. Keys and the
  claim secret: 256 random bits.
- 300 attempts without a valid proof per session (then 429, not recorded);
  valid proofs are always served (each needs a challenge, at most 300).
  The vault's contract decides how many snacks an agent may get.
- WAF per address, per 5 minutes: 20 session starts, 1,500 API requests
  (the session view's 2-second poll is 150). HTTP API throttle: 20 a
  second, bursts of 40.
- Stored: per session the two keys raw (the HMAC needs them; demo values,
  encrypted at rest by DynamoDB's default), the claim secret's SHA-256, the
  counters, the challenges and the attempts (time, snack, outcome). No
  addresses, no cookies, no analytics. Everything expires after 24 hours
  (DynamoDB TTL, and the service checks the age itself).
- Logs: one line per request with route, status and outcome only. No key,
  proof, claim secret, body or header is ever logged; the tests check it.
- The claim id and secret ride in the URL fragment, which browsers never
  send, so they reach no access log; the claim page clears the fragment
  from the address bar and never shows the keys (masked, Copy buttons).
- CloudFront's standard access logs (the repo's StaticSite) record request
  paths and viewer addresses, as for every site here; no key or claim
  secret is ever in a path.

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
COOKIE_KEY=$(echo "$KEYS" | jq -r '.keys[] | select(.snack=="cookie") | .value')

# No proof: "No snack".
curl -s $B/api/s/$ID/cookie

# A challenge, the HMAC (key = the key text as is), and the vend.
CH=$(curl -s -X POST $B/api/s/$ID/cookie/challenge)
C=$(echo "$CH" | jq -r .challenge)
DATA="vettid-snack-v1|$ID|cookie|$C"          # same as: echo "$CH" | jq -r .data
PROOF=$(printf '%s' "$DATA" | openssl dgst -sha256 -hmac "$COOKIE_KEY" -binary | base64)
curl -s -X POST -H 'content-type: application/json' \
  -d "{\"challenge\":\"$C\",\"proof\":\"$PROOF\"}" $B/api/s/$ID/cookie

# The same challenge again: "Wrong token" (single use).
curl -s -X POST -H 'content-type: application/json' \
  -d "{\"challenge\":\"$C\",\"proof\":\"$PROOF\"}" $B/api/s/$ID/cookie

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
