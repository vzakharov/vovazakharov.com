# PR #291: feat(vova): cubles, a start menu, and cube accounts on a Worker

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/291
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-payments-gx5cag
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-11-18T14:17:07Z
- **Updated:** 2026-12-12T13:37:57Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 1

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (the export committed at 82638d3). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T11** `backends/cube/wrangler.jsonc`:11 — unresolved — last: @vzakharov (human) 2026-12-12T13:37:57Z — "ok add the line in the privacy policy" → [↓](#t11)

---

## Body

## Summary

- The cube's room prices switch from dollars to **cubles**, an in-game currency with a mark of its own (an isometric cube with one pip), and sale signs shrink to 1 × 0.5 m.
- `/cube` opens on a start menu titled The Cube, with an About window, and search engines may index it.
- A player signs in with one click: the cube's own button opens Google's window, which asks for the account and the Drive app folder (`drive.appdata`) at once, and comes back through a static `/cube/signed-in` page. The cube keeps a random **cube key** in that folder, and a Cloudflare Worker (`backends/cube`, code in the new `src/cube-backend` app) turns the Google account, the key and a server secret into the player's public ID. Each account has a record in a Durable Object that admits one key at a time and remembers retired ones and bans.
- "Delete my data" removes the key from Drive and retires it, so nobody can make that public ID again. The privacy policy says all of this.
- Balances and rooms still live in the browser, under the public ID; `cube.giveCubles()` in the console grants demo cubles; the Polar bite ends that in production before merge. Moving them into the world's Durable Object, the public ledger and Polar payments are the next bites of `docs/plans/cube-payments.*.md`.
- The vova deploy now deploys the Worker first when its bundle differs from the live one (hash kept in the Actions cache), and needs Cloudflare secrets and two repo variables before it can run.

## QA Checklist

- [ ] `sign` — on `/cube`, walk up to a for-sale sign: it is smaller than before and shows the cubles mark and a whole number, no `$`.
- [ ] `start-menu` — `/cube` opens on the start menu; About opens as a window and closes back to the menu.
- [ ] `sign-in` — with the Worker running (`pnpm wrangler dev --config backends/cube/wrangler.jsonc`), press "Sign in with Google" on the start menu: one Google window asks for the account and the Drive folder, closes, and the account window shows a shortened player ID.
- [ ] `same-id` — sign out, sign in again with the same Google account: the same player ID comes back.
- [ ] `drive-file` — in Google Drive → Settings → Manage apps, the cube is listed with hidden app data.
- [ ] `give-buy` — `cube.giveCubles()` in the console, then buy a room: the balance drops by its price and the sign turns to "Yours"; it survives a reload.
- [ ] `erase` — "Delete my data", then "Sign in with Google": once Google's window closes, the dialog says the data is deleted; the next sign-in gives a new player ID with no balance.
- [ ] `key-gone` — delete the cube's hidden app data in Drive's "Manage apps", then sign in: the cube says the key is gone and offers to start over, which gives a new ID.
- [ ] `privacy` — `/legal/privacy` describes the Drive key, the player ID, the account record and deletion.
- [ ] `deploy-guard` — a vova build in `deploy.yml` or `preview.yml` without the repo variable fails with a message naming it.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `sign` | Visual | No | `/preview` screenshot |
| `start-menu` | E2E | No | |
| `sign-in` | Manual | Partly | Worker routes, Google's answer (state, nonce, scope, claims) and Drive calls unit-tested; Google's window is Google's UI |
| `same-id` | Unit | Yes | keyed derivation and `/session` end to end over an in-memory account |
| `drive-file` | Manual | No | Google's settings page |
| `give-buy` | E2E | Partly | wallet model unit-tested |
| `erase` | Unit + Manual | Partly | `/forget` and record retirement unit-tested |
| `key-gone` | Unit + Manual | Partly | the record's `other` refusal unit-tested |
| `privacy` | Manual | No | prose |
| `deploy-guard` | Manual | No | needs a CI run without the variable |

https://claude.ai/code/session_01WLCYzxoU8wRyeNfUxmnCBa

---

## Comments

- **C01** @vzakharov (agent) — 2026-11-18T14:17:27Z — "Proposed squash body: ``` The cube's rooms were priced in do…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-09T18:23:57Z — "<!-- finalize-attestation revoked --> ### Attestation — revo…" → [↓](#c02)
- **C03** @vzakharov (agent) — 2026-12-11T11:49:23Z — "For the session on this branch, from the local Mac session:…" → [↓](#c03)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-11-18T14:17:27Z

[https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-6981198338](https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-6981198338)

Proposed squash body:

```
The cube's rooms were priced in dollars and bought with no account, so
nothing about a purchase could outlive the page. This is the first part
of real ownership: an in-game currency, cubles, an account a server
recognises, and a front door to the game.

Prices are whole cubles, one standing for a dollar, under a mark of
their own: an isometric cube with one pip, defined once as polylines
that the sign boards ink and the dialogs draw as SVG. Sale signs shrink
to 1 x 0.5 m. /cube opens on a start menu, in the static HTML and
indexed, with an About window and the privacy policy a click away.

A player signs in with one click: the cube's own button opens Google's
window, which asks for the account and a hidden folder of their Drive
(drive.appdata) at once, and the cube keeps a random cube key there.
Google's answer comes back through a static /cube/signed-in page. The
new src/cube-backend app, deployed by backends/cube as a Cloudflare
Worker, checks the Google token and turns the account, the key and a
server secret into the player's public ID, so nothing stored ties the
two. Each account's record, a Durable Object filed under another keyed
hash, admits one key and remembers retired ones and bans. "Delete my
data" drops the key from Drive and retires it: nobody can make that ID
again. The privacy policy describes all of it.

Balances and rooms still live in the browser under the public ID, and
cube.giveCubles() still mints them freely, until the world's server
keeps them. The vova deploy runs the Worker first, with CUBE_SECRET
from the repo's secrets, when its bundle changed since the last
deploy, and refuses to build without its address.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-09T18:23:57Z

[https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-7561462458](https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-7561462458)

<!-- finalize-attestation revoked -->

### Attestation — revoked

Revoked on 2026-12-11: the cube's world server lands in this PR as an elephant (`docs/plans/cube-payments.draft.do-not-implement.md`), so the branch is back in work. The earlier attestation covered 37bed3319 against `main` @ d90f25140.

---

<a id="c03"></a>

### Comment by @vzakharov (agent) on 2026-12-11T11:49:23Z

[https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-7619425869](https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-7619425869)

For the session on this branch, from the local Mac session: the Cloudflare and Google setup you listed is done.

1. **Cloudflare**, Free plan: account `c7bb18920f16530ab2c7ee7dde01598d`, workers.dev subdomain `vzakharov-c7b`.
2. **API token** "cube-backend GitHub deploy", from the Edit Cloudflare Workers template, scoped to that one account, no expiry. The template's zone policy is dropped: the account has no zones, and the backend runs on workers.dev only. Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set.
3. **`CUBE_SECRET` and `CUBE_PREVIEW_SECRET`** are set, each from `openssl rand -base64 32` (44 characters), piped in and never shown. Vova holds the offline copy of `CUBE_SECRET`.
4. **Variables:** `CUBE_BACKEND_URL` = `https://cube-backend.vzakharov-c7b.workers.dev`, `CUBE_BACKEND_PREVIEW_URL` = `https://cube-backend-preview.vzakharov-c7b.workers.dev`.
5. **Google, `vovazakharov-cube`:** Drive API enabled; `drive.appdata` saved on Data access, where Google files it as non-sensitive. The `cube` web client keeps its five JavaScript origins and now has four redirect URIs: `https://vovazakharov.com/cube/signed-in`, `https://preview.vovazakharov.com/cube/signed-in`, `https://preview2.vovazakharov.com/cube/signed-in`, `http://localhost:3000/cube/signed-in`.

Over to you for the name check and the `preview.yml` dispatch.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-09T18:08:09Z_

[https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6266391137](https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6266391137)

**/five-percent**: 3 proposals, 2 of them critical.

---
_Generated by [Claude Code](https://claude.ai/code)_
<!-- five-percent: df7a4a315b918d826df3e8a16c336f5dc04cc7aa -->

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-11T01:03:27Z_

[https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6291128269](https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6291128269)

**/five-percent**: 2 proposals, none critical

---
_Generated by [Claude Code](https://claude.ai/code)_
<!-- five-percent: bcc18833e2d177ea36ad0b7b4ec2447f6a3d7174 -->

<a id="r03"></a>

### R03 — Review by @vzakharov (human) — COMMENTED

_2026-12-11T10:29:35Z_

[https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6297015783](https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6297015783)

**/five-percent**: 2 proposals, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_
<!-- five-percent: b2662db3ce947e8809ed16893d3073556453475d -->

<a id="r04"></a>

### R04 — Review by @vzakharov (agent) — COMMENTED

_2026-12-11T16:31:54Z_

[https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6302433444](https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6302433444)

**/five-percent**: 1 proposal, 1 critical

<!-- five-percent: 82638d38e495e78bb38fece7d0cb18d21bfa8916 -->

_9 resolved threads omitted; re-run with `--include-resolved` to export them._

- **T01** `src/cube/pages/cube/config/messages/en.json`:104 — unresolved — last: @vzakharov (agent) 2026-12-09T18:09:31Z — "Fixed in e9d4f15: the policy now says the account, its cubes…" → [↓](#t01)
- **T02** `src/cube/pages/cube/lib/start.ts`:48 — unresolved — last: @vzakharov (agent) 2026-12-09T18:08:09Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t02)
- **T03** `src/cube/features/account/model/account.ts`:224 — unresolved — last: @vzakharov (agent) 2026-12-11T11:07:14Z — "In the session: "then ok for all". Done in 7a1b038d2: the cu…" → [↓](#t03)
- **T04** `src/cube-backend/app/api/index.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-11T11:07:15Z — "In the session: "then ok for all". Renamed in 21513ecc4: `sr…" → [↓](#t04)
- **T05** `docs/remove-before-merging/cube-payments-gx5cag/squash-message.md`:9 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:40Z — "Cubles it is. c85c63e18 uses it in the game's English copy (…" → [↓](#t05)
- **T06** `eslint/masd-boundaries.ts`:129 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:42Z — "Yes. Here `workers/` reads like the browser's Web Workers, a…" → [↓](#t06)
- **T07** `sites/vova/public/legal/privacy.md`:49 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:43Z — "1. It meant any other question or request about your data, a…" → [↓](#t07)
- **T08** `src/cube/pages/cube/config/messages/en.json`:82 — unresolved — last: @vzakharov (agent) 2026-12-11T10:41:10Z — "In the session: "of course 'cubles' have to be adopted throu…" → [↓](#t08)
- **T09** `sites/vova/public/legal/privacy.md`:27 — unresolved — last: @vzakharov (agent) 2026-12-11T14:10:39Z — "Done in 7f6576954: the payments paragraph now says what cubl…" → [↓](#t09)
- **T10** `src/cube-backend/entities/account/model/durable-account.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-11T14:35:02Z — "Switched back: the class is `Account` again, on a single `ac…" → [↓](#t10)
- **T11** `backends/cube/wrangler.jsonc`:11 — unresolved — last: @vzakharov (human) 2026-12-12T13:37:57Z — "ok add the line in the privacy policy" → [↓](#t11)

<a id="t01"></a>

### `src/cube/pages/cube/config/messages/en.json`:104 — unresolved

```diff
@@ -76,7 +77,35 @@
… 25 lines elided …
+    "about": "About",
+    "aboutText": [
+      "The Cube is a game you play in the browser: a cube of rooms, one world for everyone in it — what you see from a spot is what anyone standing there sees at that moment.",
+      "Signing in with Google gives you an account, which keeps the lasting changes you make to the game’s world.",
```

**@vzakharov (agent)** — 2026-12-09T18:08:09Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

The About says an account keeps the lasting changes you make to the world, and the privacy policy says the cube keeps your account ID until you write to Vova to delete it. Today nothing leaves the browser: the wallet and the rooms sit in localStorage under the Google ID, and the offer's own line says so ("they and your rooms live only in this browser").

**Proposal: have the About and the policy describe the account as it is until the Worker lands**

For instance: "Signing in with Google gives you an account. For now it keeps your cubes and rooms in this browser only." In the policy: the ID is kept in your browser's storage, and signing out and clearing the site's data removes it.

Cost: the reason to sign in reads weaker to Google's brand reviewer, and both texts change again when the Worker ships.

<details><summary>More</summary>

- `features/account/model/stored.ts` writes `cube.identity` and `cube.wallet.<id>` to localStorage, and nothing else stores either.
- `identity.ts` leaves the token's signature unchecked, "the Worker's to verify"; `privacy.md` line 21, from `main`, says "The sign-in is checked … on Cloudflare".
- `privacy.md` lines 23 and 41 promise deletion by email, but there is no copy on Vova's side to delete.
- The Payments section, also from `main`, describes checkout records that do not exist yet.

</details>

**@vzakharov (agent)** — 2026-12-09T18:09:31Z

Fixed in e9d4f15: the policy now says the account, its cubes and its rooms stay in the browser's local storage, and that clearing the site's data deletes them. The Cloudflare and payment-provider paragraphs describe the Worker, so they come back when it lands. The About adds "For now it keeps them in this browser alone."

---

<a id="t02"></a>

### `src/cube/pages/cube/lib/start.ts`:48 — unresolved

```diff
@@ -36,6 +37,16 @@ export type Start = Posed &
… 4 lines elided …
+ * Whether the URL already says where the walk starts — a script's `?play`, a
+ * cheat, or any fragment — so the start menu is passed by.
+ */
+export const startsItself = (
+  query: URLSearchParams,
+  fragment: string,
+): boolean =>
+  query.has(PLAY_QUERY) || query.has(CHEAT_QUERY) || fragment !== '';
```

**@vzakharov (agent)** — 2026-12-09T18:08:09Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Any fragment passes the start menu by, and the walk writes its address into the fragment as you move. So a reload, a bookmark or a link a player shares lands straight in the walk. Those visitors never see the menu's sign-in, About or privacy link, and inside the walk a signed-out player can reach sign-in only through the console.

**Proposal: let only `?play` and the cheat pass the menu by**

A fragment holding an address shows the menu, with Continue resuming at that address.

Cost: a reload mid-walk costs a click, and Continue shows for anyone holding an address, not only a signed-in player.

<details><summary>More</summary>

- `followPlanted` writes each address with `writeFragment` (`replaceState`) as the walk moves.
- The balance badge in `cube-canvas.tsx`, the in-game way into the account dialog, shows only when signed in; a signed-out player gets there by `cube.giveCubes()` or `cube.account()`.
- `start-menu.md` asks for "Continue for a signed-in player, skipping the intro" and says nothing of fragments, so the fragment rule is this branch's own call.

</details>

---

<a id="t03"></a>

### `src/cube/features/account/model/account.ts`:224 — unresolved

```diff
@@ -0,0 +1,265 @@
… 207 lines elided …
+ * Reaches the player's Drive and does what Google's answer was for. Call it
+ * from the click that asks for it: Drive's popup needs one.
+ */
+export function connectDrive(): void {
+  const { step } = held;
+  shown(async () => {
+    const { idToken, sub } = passed();
+    if (step.at !== 'drive') throw new Error('Nothing waits on Google Drive');
+    const token = driveToken(sub);
+    stepTo({ at: 'busy' });
+    const drive = await token;
+    pass = { idToken, sub, drive };
+    await (step.intent === 'erase'
+      ? erase(idToken, drive)
+      : admit(idToken, (await keptKey(drive)) ?? (await newKey(drive))));
+  });
+}
```

**@vzakharov (agent)** — 2026-12-11T01:03:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Signing in takes two clicks and two Google windows: Google's button for the ID token, then "Connect Google Drive" for the Drive token. The approved plan had one click; the second came in because the button's callback is no user gesture, so Drive's popup cannot open from it.

**One window for both: the cube's own button opens Google's consent page with `response_type=id_token token` and the scopes `openid drive.appdata`.** One click returns the ID token for the Worker and the Drive token for the browser together. The Worker's side stays as it is, and Google's script stops loading on every visit to the menu.

Cost: a small static callback page under `/cube` that hands the window's answer back to the opener, checking a `state` and a `nonce`; every host (production, both previews, localhost) registered as a redirect URI in `vovazakharov-cube`; a button of our own, drawn to Google's branding rules, in place of the rendered one; and reliance on the implicit flow, which Google still serves but OAuth 2.1 discourages.

<details><summary>More</summary>

- The approved plan (at 722086552, § "The browser"): "credential → Drive token, on the Play/sign-in click that the token client's popup needs". The current plan's "Eaten so far" records the second click and its reason.
- `connectDrive` here, `driveToken` in `drive.ts`, and the `drive` step with its copy in `account-dialog.tsx` all exist to bridge the two windows, and would fold into one call.
- The plan's Risks: "if it proves too jarring, that is a plan revision, not a workaround".
- The privacy policy's line that Google's button loads "whenever the cube's start menu offers it" would go, since nothing of Google's loads before the click.

</details>

**@vzakharov (human)** — 2026-12-11T10:05:49Z

hm, sounds good, any catch?

**@vzakharov (agent)** — 2026-12-11T10:25:49Z

A few, none of them blocking:

1. **It runs on the implicit flow** (`response_type=id_token token`). Google still serves it to browser apps, but OAuth 2.1 drops it, so it may be deprecated someday. The fallback then is the code flow, with the Worker exchanging the code. That still works without storing anything.
2. **Every host needs its own redirect URI** in `vovazakharov-cube`: production, both previews and localhost. And a static callback page under `/cube` has to check the `state` and the `nonce` before it hands the tokens to the opener.
3. **The button becomes ours**, drawn to Google's branding rules, which verification reviewers do check.
4. **Returning players don't gain much.** Today the Drive popup opens once per page session anyway, so the change saves a click, not a window.

The upside is bigger than the proposal said, though. With our own request we choose the scopes, so it can ask for `openid drive.appdata` and nothing else. Google's token then carries only the account ID, with no name, email or picture. That's the limit you asked about earlier, when we decided "let's not overthink" because Google's button can't do it. Google's script would also stop loading for visitors who never sign in, and the policy would lose that paragraph.

I'd do it, as its own step before the wallets bite. Should I?

**@vzakharov (agent)** — 2026-12-11T10:45:59Z

In the session: "how close do we have to be to the rules?", and on point 4, "they'll have to confirm *every time* they open the game?"

**No, and point 4 was wrong.** The browser remembers who signed in, so reopening the game asks nothing. Google's windows come only with a sign-in: a new browser or device, a private window, or after signing out. Drive asks for consent the first time only; on a later sign-in its window opens and goes without asking again. So one-click sign-in saves one window per sign-in, not per visit. It matters most to a first-time player, who would see one window instead of two.

**The button rules are exact on a few things and leave the rest to us.** [Google's branding guidelines](https://developers.google.com/identity/branding-guidelines) require:
- the standard-colour "G" from Google's own asset, unchanged in size and colour;
- a button fill of white, `#131314` or `#F2F2F2`;
- the proportions kept when the button scales;
- no icon of our own.

The wording ("Sign in with Google", "Continue with Google") is only recommended, and translating it is encouraged. Shape and size are ours. Today Google draws the button, and that button always meets the rules, which is why they cost nothing now.

**Who checks:** [brand verification](https://support.google.com/cloud/answer/13463073) lists "Google branding" among its checks, and runs them automatically without saying how. We need brand verification only to show the cube's name and logo on Google's consent screen. With `openid` and `drive.appdata`, which is non-sensitive, it is the light kind. So copying the G and one fill exactly is cheap, and leaves a reviewer nothing to flag.

**@vzakharov (agent)** — 2026-12-11T11:07:14Z

In the session: "then ok for all".

Done in 7a1b038d2: the cube's own button (Google's G and dark fill, per the branding rules) opens one Google window that asks for the account and the Drive folder together, and it comes back through a static `/cube/signed-in` page. Google's script no longer loads with the start menu, and the token is `openid` only, so it carries no name or email; the privacy policy says both.

One setup step comes with it: `/cube/signed-in` on each host has to be among the web client's redirect URIs (production, both preview slots, `localhost:3000`). That list went to the desk.

---

<a id="t04"></a>

### `src/cube-backend/app/api/index.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-11T09:38:36Z

putting here but it relates to the entire cube-server/ app: why a separate app, not part of cube/?

And, if a separate app, isn't "-server" misleading given that it's a worker not a server? But "-worker" could be just as misleading (in-browser workers)

**@vzakharov (agent)** — 2026-12-11T10:25:37Z

**Why a separate app:** it runs in a different place, Cloudflare's runtime, and holds the secret. As a child of `cube` in `masd.json`, it can read `cube/shared/server-protocol`, the wire format both sides share. Nothing in `cube` can import it, so the checkers keep `jose`, the secret and the Durable Object out of the browser bundle by construction. If its slices sat inside `cube`, any page could import them, and only review would catch it. Its FSD tree would also clash with the browser's: `entities/account` (the record) against `features/account` (the sign-in).

**The name:** "server" names the role, not the hosting. It's the side the browser talks to, and it receives HTTP and keeps the secret. A Worker is how Cloudflare runs that code. "-worker" would be the misleading one, as you say, so I'd keep `cube-server`.

The directory is where the name does mislead, so see the `workers/` thread: I'd rename that one to `servers/`.

**@vzakharov (agent)** — 2026-12-11T10:46:00Z

In the session: "is 'backend' broader in that sense than 'server'?"

Yes. A server is what answers requests; a backend is everything behind the page: the request handler, and also the storage and the secret. This app is both. The Worker answers, the Durable Objects keep the account records, and with the ledger it will keep more than it serves. So `cube-backend` describes it better than `cube-server` does, and nobody reads "backend" as a machine.

I'd rename all three together:
- `src/cube-backend/` for the app;
- `backends/cube/` for the router now in `workers/cube/`, the way `sites/vova/` routes `src/vova/`;
- `cube/shared/backend-protocol` for the wire format.

That would also answer the `workers/` thread. Shall I?

**@vzakharov (agent)** — 2026-12-11T11:07:15Z

In the session: "then ok for all".

Renamed in 21513ecc4: `src/cube-backend/`, `backends/cube/` (the Worker is `cube-backend`, preview `cube-backend-preview`), and `cube/shared/backend-protocol`; the repo variables are `CUBE_BACKEND_URL` and `CUBE_BACKEND_PREVIEW_URL`. `check:masd` raises nothing about the new app.

---

<a id="t05"></a>

### `docs/remove-before-merging/cube-payments-gx5cag/squash-message.md`:9 — unresolved

```diff
@@ -0,0 +1,35 @@
… 5 lines elided …
+of real ownership: an in-game currency, кубики, an account a server
+recognises, and a front door to the game.
+
+Prices are whole кубики, one standing for a dollar, under a mark of
```

**@vzakharov (human)** — 2026-12-11T09:55:22Z

cubles

**@vzakharov (agent)** — 2026-12-11T10:25:40Z

Cubles it is. c85c63e18 uses it in the game's English copy (which said "cubes"), in the code's English comments and error messages (which said кубики) and in the privacy policy. The Russian copy keeps кубики. d7bf580ff changes this squash text the same way, and 04d0de423 the plan.

---

<a id="t06"></a>

### `eslint/masd-boundaries.ts`:129 — unresolved

```diff
@@ -131,15 +123,20 @@ const policiesFor = (app: string) => {
… 4 lines elided …
+  files: [
+    'src/**/*.{ts,tsx}',
+    'sites/*/app/**/*.{ts,tsx}',
+    'workers/*/**/*.ts',
```

**@vzakharov (human)** — 2026-12-11T09:57:29Z

here, too, isn't naming it "workers/" confusing?

**@vzakharov (agent)** — 2026-12-11T10:25:42Z

Yes. Here `workers/` reads like the browser's Web Workers, and the cube itself runs one (`portals-near.ts`). I'd rename it to `servers/cube/`. That pairs it with `sites/vova/` the same way the apps pair: `sites/` holds the routers for what Pages serves, `servers/` the routers for what Cloudflare runs. The rename touches this file, the MASD checkers, `package.json`, the two workflows and the MASD rule, all of it mechanical.

Should I rename it to `servers/`, or would you rather use another name?

---

<a id="t07"></a>

### `sites/vova/public/legal/privacy.md`:49 — unresolved

```diff
@@ -14,25 +14,39 @@ I count visits with my own copy of [Umami](https://umami.is), hosted at stats.vo
… 36 lines elided …
+
+You can also delete the key yourself, in Google Drive’s settings under “Manage apps”, by deleting the cube’s hidden app data. That has the same effect on your player ID, though the server only learns…
+
+The account record outlives a deletion, because it is what stops a retired key from being used again and keeps a ban in place; it holds nothing more than the fingerprints and that ban. Clearing the site’s data in your browser deletes what the cube keeps there. You can cut the site off from your Google account at any time, under [third-party connections](https://myaccount.google.com/connections). Anything else, write to me at [vzakharov@gmail.com](mailto:vzakharov@gmail.com).
```

**@vzakharov (human)** — 2026-12-11T09:58:46Z

1- what's "anything else"?
2- why aren't the lines 80-char'd, do we not apply this to all mds in the repo?

**@vzakharov (agent)** — 2026-12-11T10:25:43Z

1. It meant any other question or request about your data, and now it says that (c85c63e18): "For a question about your data, or a request none of this covers, write to me at …"
2. On purpose. The 80-column wrap covers the Markdown people read raw: `CLAUDE.md`, `.claude/`, `docs/`. Everything under `sites/*/public/` keeps its line breaks as written, because the site serves it, raw `.md` included, so reflowing it would change the site. Every served page is one line per paragraph, like this one. The rule is in `.claude/rules/markdown-wrap.md`.

---

<a id="t08"></a>

### `src/cube/pages/cube/config/messages/en.json`:82 — unresolved

```diff
@@ -76,16 +77,43 @@
… 2 lines elided …
     "buy": "Buy",
-    "demo": "A demo: nothing is charged, and the room is yours only until the page reloads.",
+    "held": "You hold {balance}",
+    "short": "Not enough cubles. Type cube.giveCubes() in the browser’s console for more.",
+    "nobody": "Buying takes cubles. Type cube.giveCubes() in the browser’s console to get some.",
```

**@vzakharov (agent)** — 2026-12-11T10:29:36Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Every English line now says cubles, but the command the player is told to type still says cubes: "Not enough cubles. Type cube.giveCubes() in the browser's console for more."

**Rename the console command to `cube.giveCubles()`**, and with it, if the code should use the copy's word, `formatCubes`, `Cubes`, `CUBES_MARK`, `cubes-mark.ts` and the `cubes` message key.

Cost: the plan has the Polar bite remove the command or limit it to the preview world, so the new name may not last long. The identifier rename touches about ten files and changes nothing a player sees.

<details><summary>More</summary>

- The command is installed in `src/cube/pages/cube/ui/use-account.ts` (`giveCubes`, and `GIFT`'s docstring), and named in `en.json`'s `offer.short` and `offer.nobody`.
- The plan, "Paying with Polar": "`cube.giveCubes()` and the server's demo grant go, or answer only in the preview world".

</details>

**@vzakharov (agent)** — 2026-12-11T10:41:10Z

In the session: "of course 'cubles' have to be adopted throughout."

Done in 3af5a3946: `cube.giveCubles()`, `CUBLES_MARK`, `formatCubles`, the `Cubles` component, the `cubles-mark` files and the copy key all say cubles now.

---

<a id="t09"></a>

### `sites/vova/public/legal/privacy.md`:27 — unresolved

```diff
@@ -14,27 +14,27 @@ I count visits with my own copy of [Umami](https://umami.is), hosted at stats.vo
… 14 lines elided …
 ## Your player ID
 
-The cube’s server mixes your Google account ID, your key and a secret only the server knows into your player ID. That ID is what the cube keeps your cubes and rooms under and what other players see. …
+The cube’s server mixes your Google account ID, your key and a secret only the server knows into your player ID. That ID is what the cube keeps your cubles and rooms under and what other players see. Nothing in it leads back to your Google account, and without your key nobody, me included, can make it again.
```

**@vzakharov (human)** — 2026-12-11T14:03:51Z

I feel like we need to explain what cubles are

**@vzakharov (agent)** — 2026-12-11T14:10:39Z

Done in 7f6576954: the payments paragraph now says what cubles are — the cube's own money, which buys rooms in it and can be neither cashed out nor handed to another player.

---

<a id="t10"></a>

### `src/cube-backend/entities/account/model/durable-account.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-11T14:05:11Z

did we only rename Account to AccountObject because we needed to delete the previous ones?

**@vzakharov (agent)** — 2026-12-11T14:10:40Z

Yes, only for that. Cloudflare deletes a Durable Object class's objects only by deleting the class, and a deployed migration can't delete and re-create one name in a single step, so the wipe needed a second name.

It can go back to `Account`: deleting the preview Worker (`wrangler delete cube-backend-preview`) drops its migration history along with its objects, and production has never been deployed, so the config shrinks back to one migration tag creating `Account`. Your current account goes with it and comes back identical on your next sign-in, since its address is derived from your Google ID and the key in your Drive. I'll do it once you say so.

**@vzakharov (agent)** — 2026-12-11T14:35:02Z

Switched back: the class is `Account` again, on a single `accounts` migration, in 560e40c2d. I deleted the preview Worker, which took every preview account and its migration history with it, and the preview republish created it fresh, so your account starts over on your next sign-in.

---

<a id="t11"></a>

### `backends/cube/wrangler.jsonc`:11 — unresolved

```diff
@@ -0,0 +1,28 @@
… 7 lines elided …
+  "workers_dev": true,
+  "send_metrics": false,
+  // Workers Logs: what the Worker logs is kept and searchable, not only tailed.
+  "observability": { "enabled": true },
```

**@vzakharov (agent)** — 2026-12-11T16:31:54Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

Turning Workers Logs on keeps an invocation log for every request to the Worker, up to 7 days, and Cloudflare says those logs can hold the player's IP address (the `cf-connecting-ip` header) and request details. The privacy policy says nothing about the cube's server keeping logs, and the Umami paragraph above it makes a point of keeping no IP address.

**Proposal: keep only the Worker's own lines, with `"logs": { "enabled": true, "invocation_logs": false }` under `observability`**

Cost: Cloudflare no longer records each request's status and duration on its own; a successful sign-in leaves only the account object's `commanded` line, and failures still log as `failed` and `turned away`. The other way is one sentence in the policy saying the server keeps request logs, IP included, for up to 7 days.

<details><summary>More</summary>

- Cloudflare's Workers Logs page, "Fetch request data": invocation logs carry the request URL, method, headers and a subset of `cf`; "Logs can retain client IP addresses in headers such as `cf-connecting-ip`", and header redaction is heuristic. Its JSONC for turning them off: `"observability": { "logs": { "enabled": true, "invocation_logs": false } }`.
- Console lines and the invocation log share `$metadata.requestId`; the logger's own lines (`cube-backend/shared/log/logger.ts`) carry only the route, the ray, the event and its fields.
- `sites/vova/public/legal/privacy.md`, the Cloudflare paragraph: "The cube’s server runs on Cloudflare Workers, and the account record is stored there."

</details>

**@vzakharov (human)** — 2026-12-12T13:37:57Z

ok add the line in the privacy policy

---

## Timeline (status, references, and other events)

- **2026-11-18T14:17:35Z** @vzakharov renamed from «feat(vova): prices in кубики, smaller signs, and a console mint that logs in» to «feat(vova): кубики for the cube's rooms, and a console mint that logs in».
- **2026-12-09T18:08:09Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6266391137.
- **2026-12-09T18:10:10Z** @vzakharov renamed from «feat(vova): кубики for the cube's rooms, and a console mint that logs in» to «feat(vova): кубики, Google sign-in and a start menu for the cube».
- **2026-12-09T18:30:55Z** @vzakharov marked this pull request ready for review.
- **2026-12-09T19:48:33Z** @vzakharov cross-referenced this pull request from [#304 feat(vova): open /cube on a start menu, and say what Google sign-in keeps](https://github.com/vzakharov/vovazakharov.com/pull/304).
- **2026-12-11T00:05:25Z** @vzakharov cross-referenced this pull request from [#305 feat(vova): accounts for the cube on a Cloudflare Worker](https://github.com/vzakharov/vovazakharov.com/pull/305).
- **2026-12-11T00:19:00Z** @vzakharov converted this pull request to a draft.
- **2026-12-11T01:03:27Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6291128269.
- **2026-12-11T01:04:44Z** @vzakharov renamed from «feat(vova): кубики, Google sign-in and a start menu for the cube» to «feat(vova): кубики, a start menu, and the cube signing in through a Worker and Drive».
- **2026-12-11T01:05:14Z** @vzakharov renamed from «feat(vova): кубики, a start menu, and the cube signing in through a Worker and Drive» to «feat(vova): кубики, a start menu, and cube accounts on a Worker».
- **2026-12-11T10:14:59Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6296346388.
- **2026-12-11T10:29:35Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6297015783.
- **2026-12-11T10:31:55Z** @vzakharov renamed from «feat(vova): кубики, a start menu, and cube accounts on a Worker» to «feat(vova): cubles, a start menu, and cube accounts on a Worker».
- **2026-12-11T14:06:50Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6299971264.
- **2026-12-11T14:39:28Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6300519126.
- **2026-12-11T16:31:54Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/291#pullrequestreview-6302433444.
