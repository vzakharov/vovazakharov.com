# The cube's world server: accounts, cubles and the public ledger

## Context

#291 signs a player in with Google and keeps their cubles and rooms in one
browser's `localStorage`, keyed by the Google account
(`src/cube/features/account/model/`). This plan moves them to a server that
never keeps a lasting link between a Google account and what it owns, and
publishes who owns what as a public ledger. The design was argued out in session
`22e790f1` on `claude/cold-cache-clock-across-clear`; what it settled is below,
and the elephant below implements it.

## The design

### Identity

- **Google sign-in** is the bot gate and what a ban attaches to. **Drive is
  required**: no Drive, no account.
- **P** — 32 random bytes the browser makes at first sign-in and keeps in the
  player's Drive app data folder (`drive.appdata`); `key` in the code, the "cube
  key" to the player.
- **Public ID = HMAC(S, "id" ‖ G ‖ P)**, G being the Google account's ID as
  Drive names it, computed in the Worker and never stored beside G.
- **S** — one secret, kept forever: the GitHub Actions secret `CUBE_SECRET`,
  which the deploy job puts into the Worker. Losing it orphans every account, so
  the operator keeps an offline copy.
- **The account record**, under A = HMAC(S, "account" ‖ G):
  `{ current: SHA-256(P), retired: SHA-256(P)[], banned }`. The first P offered
  is registered; later sign-ins must offer the P whose hash is `current`; a
  retired P is refused. One account, one P: no alts.
- **"Delete my data"** retires the current hash and deletes the Drive file. The
  public ID becomes unlinkable to anyone, and what it owns stays under it,
  anonymous. The record outlives the deletion — the ban and the guard against
  alts are a legitimate interest (GDPR Art. 17(1)(c), Recital 47) — and the
  privacy policy says so.
- Pseudonymous while P exists, anonymous once it is deleted.

### Where data lives

- **Drive app folder** — P in `cube.json`, and in `kept.json` what may be edited
  without harm: the walked map and the settings, each device merging its own in
  (`cube/shared/keeping`, `features/account/model/drive-copy.ts`).
- **A Durable Object per world** — balances and rooms under public IDs,
  purchases atomic; the R table.
- **The public `ledger` branch** — a nightly snapshot of balances and rooms by
  public ID, history kept. The nightly site build bakes the rooms into the page;
  the open connection to the world's Durable Object carries what changed since.
  `GET /ledger` answers anyone with it as it stands. That everything in it is
  public is a feature, on the operator's word: whoever sees a player pay can
  find their public ID, and it is the way from that ID to a person that stays
  shut.

### Money

- **Cubles** (кубики in Russian) are account balances: closed-loop,
  non-transferable, never cashed out. No gifting.
- **Polar** (merchant of record): the checkout carries a random reference R, and
  the world keeps R → public ID for 4 months, the chargeback window.
- **A chargeback** follows R to the public ID, reverses the balance, releases
  the rooms it bought and flags the ID; at that player's next sign-in the Worker
  computes the flagged ID and bans the account record.

Rejected: blind-signed e-cash tokens (small crowds undo their unlinkability,
Polar's terms dislike balances that change hands, and crypto-shredding gives the
privacy more cheaply); a Worker-signed P under a monthly quota (the P hash stops
alts with no quota to tune).

## Eaten so far

### Accounts on a Worker

- **`backends/cube/`** is a router, as `sites/*/app/` is: `index.ts` re-exports
  the handler and the `Account` Durable Object, beside `wrangler.jsonc` (a
  `preview` environment of its own). `pnpm worker:cube` deploys it; vet runs it
  with `--dry-run`. The checkers read `backends/*/` as a router.
- **`src/cube-backend/`**, a MASD child of `cube`:
  - `shared/crypto` — `keyed(secret, label, ...parts)`, the labelled HMAC behind
    the public ID, A and the session, and `digest` (SHA-256), over WebCrypto.
  - `shared/google` — whose a Drive token is: Google's `tokeninfo` proves it was
    issued to the cube's client, and Drive's `about` names the account
    (`user.permissionId`), since `tokeninfo` names none for a token holding the
    Drive folder alone.
  - `entities/account` — the record `{ current, retired, banned }`, its pure
    transitions, and one fetch-style Durable Object per account, reached by
    `getByName(A)`, keeping the record as one row of an `account` SQL table,
    which Cloudflare's Data Studio reads where it may not read the key-value
    API's. The table is declared in Drizzle, its record schema derived from it
    by `drizzle-zod`, and `pnpm db:cube:codegen` writes its migrations beside
    it, which the object runs on waking. Nothing bans yet: the chargeback is the
    first caller.
  - `app/api` — the fetch handler: `POST /session` `{ token, key }` →
    `{ publicId, session }` or 403 `{ reason }`; `POST /forget` `{ token }`
    → 204. The session is `{ publicId, exp }` sealed with HMAC(S, "session"),
    good for 12 hours; nothing reads it yet. CORS admits vovazakharov.com, the
    preview hosts and `localhost:3000`.
- **`src/cube/shared/backend-protocol/`** — the wire schemas, `GOOGLE_CLIENT_ID`
  and `base64url`, read by both sides.
- **The browser** (`cube/features/account`): `drive.ts` reads or makes the key
  in `cube.json` in the app folder; `backend.ts` posts to the Worker at the
  build-time `NEXT_PUBLIC_CUBE_BACKEND` (`localhost:8787` when unset). The
  account's ID is the public ID, kept under `cube.player` with the
  session, which lasts 30 days past the last visit. The account dialog walks the
  steps, offers "Delete my data" (Drive file, then `/forget`), and on
  `other`/`retired` offers to start over.
- **Deploy**: `deploy.yml`'s `deploy-cube-worker` job, gated with vova and run
  before its build, deploys the Worker with `CUBE_SECRET` through
  `--secrets-file`, unless its bundle's hash matches the live one's, kept in the
  Actions cache; `preview.yml` deploys the `preview` environment with
  `CUBE_PREVIEW_SECRET` for a vova preview. Both builds refuse to run without
  the Worker's address (repo variables `CUBE_BACKEND_URL`,
  `CUBE_BACKEND_PREVIEW_URL`). Wrangler comes through pnpm, so no setup script
  or toolchain action changed.
- **The privacy policy** describes the Drive key, the player ID, the account
  record, Cloudflare, and deletion.

### One-click sign-in

- **One window asks for the Drive folder alone**: the cube's own button opens
  Google's OAuth window within the click, with `response_type=code`, PKCE and scope
  `drive.appdata`. Asked beside `openid`, the folder showed as a box Google
  leaves unticked, which a player clicking through misses; asked alone, it is
  one Allow. The Worker learns the account from the Drive token, so nothing else
  is asked. Google hears nothing until the button is pressed.
- **The window comes back to `/cube/signed-in`**, a static page that hands
  Google's answer to the cube over a `BroadcastChannel` and closes — not through
  `window.opener`, which an opener policy on Google's pages may cut. The cube
  checks `state` and that the Drive scope was granted. The code comes back in
  the address's query, so that page alone carries no visit statistics.
- **`POST /google`** trades the code, and later the refresh token, for a Drive
  token, adding the client secret (`GOOGLE_CLIENT_SECRET`); it stores and logs
  neither. The refresh token lies in the player's browser alone.
- **Logging out reloads the page at its start menu**, whatever address started
  the walk.
- **The button is drawn to Google's branding rules** (`google-button.tsx`):
  their G, unchanged, on their dark fill.
- Deleting the data asks Google's window again, which proves the account and
  grants the Drive folder in the same step.

### The start menu and cubles

- **`/cube` opens on a start menu** — THE CUBE, Play, About, sign-in — and
  Escape opens it over the paused walk, a second Escape going back. While the
  pointer is locked the browser takes the first Escape, so there it takes two. A
  touch screen gets a Menu button in its place.
- **Account is a menu item**, its dialog holding the balance, sign-out and
  "Delete my data".
- **Prices are in cubles**, with a mark of their own (an isometric cube with one
  pip).
- **`.gitattributes`** marks drizzle-kit's `meta/*_snapshot.json` generated.

### Structured logging

- **`cube-backend/shared/log`** — `logger(sink, context)` writes every line as
  one object `{ ...fields, ...context, level, event }`, which Workers Logs keeps
  as fields. It is handed `console` as its sink, and the tests hand it a
  recorder.
- **The ray ID** — Cloudflare's `cf-ray` — is on every line: the Worker reads
  it, and passes it to the account's object in an `X-Cube-Ray` header, since a
  Durable Object's request carries no `cf-ray` of its own. `answer()` adds the
  route.
- **What is logged**: a refused sign-in (`refused`, with its reason), a caller's
  error (`turned away`, warn), a failure (`failed`, error, with name, message
  and stack), and each command an account's object runs (`commanded`, with what
  changed).

## Rest of the elephant

The accounts, the world that holds balances and rooms, and the public ledger are
built. What is left, each a PR of its own:

- **Paying with Polar** — checkout carrying R, the webhook crediting the
  balance, the R table, refunds and chargebacks (the first ban), sandbox then
  production, the privacy policy and terms. The gifts stay: the first of 400
  cubles and the daily ones fall short of a room on floor 9, on purpose.
- **Figures of those who are away** — on the operator's word: "let's keep
  figures of signed out players at the spot where they signed out". The server
  already knows where each stands and hunts them there; what a passer-by may
  learn of who it is, and whether a page merely shut counts, is still to settle.
- **A deleted player leaves nothing behind** — on the operator's word: their
  revenants stop hunting whoever is gone, and the finds they took, the rooms
  they bought and the mannequins they lit are as they were before them. Until
  then all of it stays under the old public ID for good, so rooms bought before
  a deletion are lost to everyone. `/forget` brings only Google's token, which
  does not say which public ID to clear, so the page sends its session too; a
  key deleted by hand in Drive leaves an ID the server cannot name. The privacy
  policy and the account window (`eraseWhy`) promise today's way, and change
  with it.

### Resuming

- The branch's working files, swept at merge, are read at 6cd7f697f:
  `git show 6cd7f697f:docs/remove-before-merging/cube-payments-gx5cag/revive.md`
  is the sessions' summary, `revive/` beside it their transcripts.
- The restart prompt is `/shelve take cube-payments`.
- The commit that completes this plan `git rm -r`s `docs/cube-payments/`; a
  session pausing it again before a merge runs `/shelve cube-payments` first,
  since the taken plan sits under `docs/plans/` again.

## Before merge, the operator sets up

1. A Cloudflare account (the Free plan carries SQLite Durable Objects) and an
   API token that may edit Workers; GitHub secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`.
2. `CUBE_SECRET` and `CUBE_PREVIEW_SECRET` — each `openssl rand -base64 32` — as
   GitHub secrets, with an offline copy of the first.
3. Repo variables `CUBE_BACKEND_URL` and `CUBE_BACKEND_PREVIEW_URL`, the two
   Workers' `workers.dev` addresses once first deployed.
4. In Google Cloud project `vovazakharov-cube`: the Drive API enabled,
   `drive.appdata` on the consent screen, and `/cube/signed-in` on every host
   serving the cube (production, both preview slots, `localhost:3000`) among the
   web client's redirect URIs.
5. That client's secret as the GitHub secret `GOOGLE_CLIENT_SECRET`, and the
   consent screen published.

Until then the vova deploy fails at the Worker job, and leaves the live site as
it was.

## DRY notes

- **The wire format has one home**, `cube/shared/backend-protocol`, which the
  browser and the Worker both import; neither declares its own copy.
- **One labelled-HMAC helper** makes the public ID, A and the session; each
  derivation is a label, not a function.
- **Google vouches for the token itself**, through `tokeninfo` and Drive's
  `about`.

## Risks

- **A refresh token lies in the browser's local storage**, where a script run on
  the site could read it; it opens the cube's own folder and nothing else. A
  Worker holding it would keep the very link this design avoids.
- **Google ends a refresh token** when access is withdrawn, after six months
  unused, and after 7 days while the consent screen is in testing. The player
  stays signed in, their map in that browser only until they sign in anew.
- **Every sign-in costs the Worker a call to Google's `tokeninfo`**, which
  Google rate-limits and documents for debugging, and one to Drive's `about`.
  Once per browser keeps both far below any limit.
- **The account is Drive's `permissionId`**, whose lasting per account Google
  does not document; Drive's own sharing rests on it. Should it change, a
  player's next sign-in lands on a fresh, empty record.
- **S is every account's key.** Its loss orphans all of them; the offline copy
  is the whole mitigation.

## Decided

Shape: an elephant, its first bites inside #291 — accounts, the menu and logging
— and the rest, from wallets in the world on, after it merges. Account records:
one Durable Object per account rather than one for everyone — each sign-in
touches only its own, so nothing is shared to contend on. The Worker lives at
its free `*.workers.dev` address, needing no DNS change.
