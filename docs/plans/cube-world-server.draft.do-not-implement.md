> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# The cube's world server: accounts, кубики and the public ledger

## Context

#291 signs a player in with Google and keeps their кубики and rooms in one
browser's `localStorage`, keyed by Google's `sub`
(`src/cube/features/account/model/`). This plan moves them to a server that
never keeps a lasting link between a Google account and what it owns, and
publishes who owns what as a public ledger. The design was argued out in session
`22e790f1` on `claude/cold-cache-clock-across-clear`; what it settled is below,
and the slices implement it.

## The design

### Identity

- **Google sign-in** is the bot gate and what a ban attaches to. **Drive is
  required**: no Drive, no account.
- **P** — 32 random bytes the browser makes at first sign-in and keeps in the
  player's Drive app data folder (`drive.appdata`).
- **Public ID = HMAC(S, "id" ‖ sub ‖ P)**, computed in the Worker and never
  stored beside `sub`.
- **S** — one secret, kept forever: the GitHub Actions secret `CUBE_SECRET`,
  which the deploy job puts into the Worker. Losing it orphans every account, so
  the operator keeps an offline copy.
- **The account record**, under A = HMAC(S, "acct" ‖ sub):
  `{ current: SHA-256(P), retired: SHA-256(P)[], banned }`. The first P offered
  is registered; later sign-ins must offer the P whose hash is `current`; a
  retired P is refused. One account, one P: no alts, without a quota.
- **"Delete my data"** retires the current hash and deletes the Drive file. The
  public ID becomes unlinkable to anyone, and what it owns stays under it,
  anonymous. The record outlives the deletion — the ban and the guard against
  alts are a legitimate interest (GDPR Art. 17(1)(c), Recital 47) — and the
  privacy policy says so.
- Pseudonymous while P exists, anonymous once it is deleted.

### Where data lives

- **Drive app folder** — P, and later whatever may be edited without harm (rooms
  visited, settings, the walked map).
- **A Durable Object per world** — balances and rooms under public IDs,
  purchases atomic; the R table.
- **The public `ledger` branch** — a nightly snapshot of balances and rooms by
  public ID, history kept. The nightly site build bakes the rooms into the page;
  the open connection to the world's Durable Object carries what changed since.

### Money

- **Кубики** are account balances: closed-loop, non-transferable, never cashed
  out. No gifting.
- **Polar** (merchant of record): the checkout carries a random reference R, and
  the world keeps R → public ID for 4 months, the chargeback window.
- **A chargeback** follows R to the public ID, reverses the balance, releases
  the rooms it bought and flags the ID; at that player's next sign-in the Worker
  computes the flagged ID and bans the account record.

Rejected: blind-signed e-cash tokens (small crowds undo their unlinkability,
Polar's terms dislike balances that change hands, and crypto-shredding gives the
privacy more cheaply); a Worker-signed P under a monthly quota (the P hash stops
alts with no quota to tune).

## Shape: a pizza

#291 is a boundary worth locking in — sign-in and the start menu ship as they
stand before the server work starts — and each slice below lands on its own. No
open issue covers any of them. The parent and the children `/go` files:

- **Parent — The cube's world server: accounts, кубики and the public ledger.**
- **1. Accounts on a Worker** — a Cloudflare Worker deployed from CI, Google
  ID-token verification, P in Drive, the account record, the public ID, "delete
  my data". _This plan specs it._
- **2. Wallets in the world** — the world's Durable Object holds balances and
  rooms; buying is atomic there; demo кубики are granted by the server; a room
  sold shows to every player at once, over a WebSocket.
- **3. The public ledger** — the nightly snapshot from the world to the `ledger`
  branch; a scheduled site build that bakes it in; the deploy gate's rule for a
  run with no squash subject.
- **4. Paying with Polar** — checkout carrying R, the webhook crediting the
  balance, the R table, refunds and chargebacks, sandbox then production, the
  privacy policy and terms.

Later and unplanned: presence (one avatar online per Google account), and the
edit-tolerant data in Drive.

## Slice 1 — Accounts on a Worker

### Where the code goes

- **`workers/cube/`** — the deploy target, as `sites/vova/` is a site's:
  `wrangler.jsonc`, `tsconfig.json`, and an `index.ts` that only re-exports the
  Worker's handler and its Durable Object class.
- **`src/cube-server/`** — a new MASD app, child of `cube` in `src/masd.json`:
  - `shared/crypto` — `keyed(secret, label, ...parts)`, the labelled HMAC every
    derivation uses, and SHA-256, both over WebCrypto.
  - `shared/google` — ID-token verification with `jose` against Google's JWKs:
    signature, `iss`, `aud`, `exp`.
  - `entities/account` — the record's schema, its pure transitions (register,
    admit, retire, ban) and the `Account` Durable Object around them, one per
    account, addressed by `idFromName(A)`.
  - `app/` — the fetch handler: routes, CORS, errors as JSON.
- **`src/cube/shared/server-protocol/`** — the wire schemas (zod), the Worker's
  address, and `GOOGLE_CLIENT_ID` with the claims schema moved out of
  `features/account/model/identity.ts`, so the browser and the Worker read one
  definition.
- `eslint/masd-graph.ts` and the checkers learn that `workers/*/` is a router,
  the way `sites/*/app/` is, so `check:masd` counts its imports.

### The Worker's surface

At `https://cube-server.<account>.workers.dev`; CORS admits vovazakharov.com,
the preview hosts and `localhost:3000`.

- **`POST /session`** `{ idToken, p }` → `{ publicId, session }`, or 403 with
  `reason: 'other' | 'retired' | 'banned'`. It verifies the token, computes A,
  and asks the account's object to admit SHA-256(P). The session is
  `{ publicId, acct, exp }` plus HMAC(S, "session" ‖ that), good for 12 hours;
  slice 2 is its first reader.
- **`POST /forget`** `{ idToken }` → 204: retires the current hash. The Google
  token alone authorises it, so a player whose P is gone — the folder removed
  through Google's own "Manage apps" — can still start over.

### The browser

- **`features/account/model/drive.ts`** — the Google Identity Services token
  client for `drive.appdata` (the script the button already loads): find or
  create `cube.json` in the app folder, read and write P, delete it.
- **`account.ts`** — signing in becomes: credential → Drive token, on the
  Play/sign-in click that the token client's popup needs → P (made and written
  when the file is missing) → `POST /session`. The account's ID is the public
  ID; the session stays in memory. The wallet stays in `localStorage`, keyed by
  the public ID, until slice 2; demo wallets keyed by `sub` are left behind.
- **`account-dialog.tsx`** — the public ID, shortened; "Delete my data" behind a
  confirmation; and, on `other` or `retired`, "This Google account's cube key is
  gone from your Drive — start over?", which calls `/forget` and signs in again.
- **Messages** in `src/cube/pages/cube/config/messages/`.

### Privacy policy

`sites/vova/public/legal/privacy.md` gains: the `drive.appdata` permission and
what `cube.json` holds; the public ID and how it is made; the account record,
what it holds and why it outlives deletion; pseudonymous until deletion,
anonymous after; how to delete (the dialog, or Drive's "Manage apps"). The
sentence that the wallet stays in the browser holds until slice 2.

### Deploy

`deploy.yml` gains a `worker` job, gated like the vova site and run before it:
`wrangler secret put CUBE_SECRET`, then `wrangler deploy`. The vova site job
needs it, so a page never ships ahead of the Worker it calls. `preview.yml`
deploys a `preview` environment of the Worker beside the preview site.

### Wrangler, wired in four places

`wrangler`, `@cloudflare/workers-types` and `jose` join `package.json`;
`scripts/vet.sh` type-checks `workers/cube/` and runs
`wrangler deploy --dry-run`; `.claude/hooks/install-deps.sh` and CI's
`setup-toolchain` follow; the environment setup script is the operator's to
extend.

### What the operator sets up

1. A Cloudflare account (the Free plan carries SQLite Durable Objects) and an
   API token that may edit Workers; GitHub secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`.
2. `CUBE_SECRET` — `openssl rand -base64 32` — as a GitHub secret, with an
   offline copy.
3. In Google Cloud project `vovazakharov-cube`: the Drive API enabled and
   `drive.appdata` on the consent screen.

### Tests

- `entities/account` — register on an empty record; admit the current P; refuse
  another, a retired one, and anything once banned; retire moves `current` to
  `retired`.
- `shared/crypto` — known vectors, and different labels giving different keys
  for the same parts.
- `shared/google` — tokens signed by a key the test makes, Google's JWKs mocked
  at the HTTP boundary: a good token, the wrong `aud`, expired, a bad signature.
- `app/` — `/session` and `/forget` end to end over an in-memory account object,
  JWKs mocked the same way.

## DRY notes

- **The wire format has one home**, `cube/shared/server-protocol`, which the
  browser and the Worker both import; neither declares its own copy.
- **Google's claims schema and client ID move** there from `identity.ts`, so the
  browser's reading and the Worker's verification parse one schema.
- **One labelled-HMAC helper** makes the public ID, A and the session; each
  derivation is a label, not a function.
- **JWT verification is `jose`**, not hand-rolled RS256: nothing in the repo
  verifies a JWT today, and `jose` runs in Workers.
- **The wallet's pure model stays where it is** for this slice: its one consumer
  is still the browser. Slice 2 moves it to `cube/entities/wallet`, when the
  world's Durable Object becomes its second.

## Risks

- **The Drive token needs a popup** on each new page session: Google's browser
  flow gives no refresh token, and a Worker holding one would keep the very link
  this design avoids. After the first consent the popup closes on its own; if it
  proves too jarring, that is a plan revision, not a workaround.
- **S is every account's key.** Its loss orphans all of them; the offline copy
  is the whole mitigation.

## Questions

1. **Shape.** a) The pizza: #291 merges first, and this PR, stacked on it, is
   retargeted to `main` then _(recommended)_. b) One elephant inside #291.
2. **The Worker's address.** a) `workers.dev` to start, no DNS change
   _(recommended)_. b) `cube.vovazakharov.com` — needs the domain's DNS on
   Cloudflare.
3. **Where account records live.** a) One Durable Object per account, keyed by A
   — atomic per account, nothing shared _(recommended)_. b) One accounts object
   for everyone.
