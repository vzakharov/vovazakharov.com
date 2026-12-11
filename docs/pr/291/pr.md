# PR #291: feat(vova): кубики, a start menu, and cube accounts on a Worker

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/291
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-payments-gx5cag
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-11-18T14:17:07Z
- **Updated:** 2026-12-11T10:25:37Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: none

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (the export committed at d7bf580). Resolved threads never count; an `(agent)` tail is a reply already given._

---

## Body

## Summary

- The cube's room prices switch from dollars to **кубики**, an in-game currency with a mark of its own (an isometric cube with one pip), and sale signs shrink to 1 × 0.5 m.
- `/cube` opens on a start menu titled The Cube, with an About window, and search engines may index it.
- A player signs in with Google, then connects Google Drive: the cube keeps a random **cube key** in the Drive app folder (`drive.appdata`), and a Cloudflare Worker (`workers/cube`, code in the new `src/cube-server` app) turns the Google account, the key and a server secret into the player's public ID. Each account has a record in a Durable Object that admits one key at a time and remembers retired ones and bans.
- "Delete my data" removes the key from Drive and retires it, so nobody can make that public ID again. The privacy policy says all of this.
- Balances and rooms still live in the browser, under the public ID; `cube.giveCubes()` in the console grants demo кубики. Moving them into the world's Durable Object, the public ledger and Polar payments are the next bites of `docs/plans/cube-payments.*.md`.
- The vova deploy now deploys the Worker first, and needs Cloudflare secrets and two repo variables before it can run.

## QA Checklist

- [ ] `sign` — on `/cube`, walk up to a for-sale sign: it is smaller than before and shows the кубики mark and a whole number, no `$`.
- [ ] `start-menu` — `/cube` opens on the start menu; About opens as a window and closes back to the menu.
- [ ] `sign-in` — with the Worker running (`pnpm wrangler dev --config workers/cube/wrangler.jsonc`), sign in with Google from the start menu: a "Connect Google Drive" step follows; after the popup the account window shows a shortened player ID.
- [ ] `same-id` — sign out, sign in again with the same Google account: the same player ID comes back.
- [ ] `drive-file` — in Google Drive → Settings → Manage apps, the cube is listed with hidden app data.
- [ ] `give-buy` — `cube.giveCubes()` in the console, then buy a room: the balance drops by its price and the sign turns to "Yours"; it survives a reload.
- [ ] `erase` — "Delete my data", sign in with Google, connect Drive: the window says the data is deleted; the next sign-in gives a new player ID with no balance.
- [ ] `key-gone` — delete the cube's hidden app data in Drive's "Manage apps", then sign in: the cube says the key is gone and offers to start over, which gives a new ID.
- [ ] `privacy` — `/legal/privacy` describes the Drive key, the player ID, the account record and deletion.
- [ ] `deploy-guard` — a vova build in `deploy.yml` or `preview.yml` without the repo variable fails with a message naming it.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `sign` | Visual | No | `/preview` screenshot |
| `start-menu` | E2E | No | |
| `sign-in` | Manual | Partly | Worker routes, token check and Drive calls unit-tested; Google's popups are Google's UI |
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

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-11-18T14:17:27Z

[https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-6981198338](https://github.com/vzakharov/vovazakharov.com/pull/291#issuecomment-6981198338)

Proposed squash body:

```
The cube's rooms were priced in dollars and bought with no account, so
nothing about a purchase could outlive the page. This is the first part
of real ownership: an in-game currency, кубики, an account a server
recognises, and a front door to the game.

Prices are whole кубики, one standing for a dollar, under a mark of
their own: an isometric cube with one pip, defined once as polylines
that the sign boards ink and the dialogs draw as SVG. Sale signs shrink
to 1 x 0.5 m. /cube opens on a start menu, in the static HTML and
indexed, with an About window and the privacy policy a click away.

A player signs in with Google, then lets the cube into a hidden folder
of their Drive (drive.appdata), where it keeps a random cube key. The
new src/cube-server app, deployed by workers/cube as a Cloudflare
Worker, checks the Google token and turns the account, the key and a
server secret into the player's public ID, so nothing stored ties the
two. Each account's record, a Durable Object filed under another keyed
hash, admits one key and remembers retired ones and bans. "Delete my
data" drops the key from Drive and retires it: nobody can make that ID
again. The privacy policy describes all of it.

Balances and rooms still live in the browser under the public ID, and
cube.giveCubes() still mints them freely, until the world's server
keeps them. The vova deploy runs the Worker first, with CUBE_SECRET
from the repo's secrets, and refuses to build without its address.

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

_1 resolved thread omitted; re-run with `--include-resolved` to export it._

- **T01** `src/cube/pages/cube/config/messages/en.json`:104 — unresolved — last: @vzakharov (agent) 2026-12-09T18:09:31Z — "Fixed in e9d4f15: the policy now says the account, its cubes…" → [↓](#t01)
- **T02** `src/cube/pages/cube/lib/start.ts`:48 — unresolved — last: @vzakharov (agent) 2026-12-09T18:08:09Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t02)
- **T03** `src/cube/features/account/model/account.ts`:224 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:49Z — "A few, none of them blocking: 1. **It runs on the implicit f…" → [↓](#t03)
- **T04** `.github/workflows/deploy.yml`:202 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:38Z — "Done in 70d20ed6a, keyed on the bundle rather than on a path…" → [↓](#t04)
- **T05** `src/cube-server/app/api/index.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:37Z — "**Why a separate app:** it runs in a different place, Cloudf…" → [↓](#t05)
- **T06** `docs/remove-before-merging/cube-payments-gx5cag/squash-message.md`:9 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:40Z — "Cubles it is. c85c63e18 uses it in the game's English copy (…" → [↓](#t06)
- **T07** `docs/remove-before-merging/cube-payments-gx5cag/squash-message.md`:26 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:41Z — "It's in the plan now as a merge gate (04d0de423): the Polar…" → [↓](#t07)
- **T08** `eslint/masd-boundaries.ts`:129 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:42Z — "Yes. Here `workers/` reads like the browser's Web Workers, a…" → [↓](#t08)
- **T09** `sites/vova/public/legal/privacy.md`:49 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:43Z — "1. It meant any other question or request about your data, a…" → [↓](#t09)
- **T10** `src/cube-server/app/api/answer.ts`:47 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:45Z — "No. `acct` isn't standard enough to earn the abbreviation. 0…" → [↓](#t10)
- **T11** `src/cube-server/entities/account/model/account-object.ts`:56 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:46Z — "I'd keep `#`. It stays private at run time, while TypeScript…" → [↓](#t11)
- **T12** `src/cube-server/entities/account/model/record.ts`:35 — unresolved — last: @vzakharov (agent) 2026-12-11T10:25:47Z — "Constant-time, yes, and it isn't needed here. This compares…" → [↓](#t12)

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

---

<a id="t04"></a>

### `.github/workflows/deploy.yml`:202 — unresolved

```diff
@@ -137,10 +137,35 @@ jobs:
… 28 lines elided …
+
+  build-vova:
+    runs-on: ubuntu-latest
+    needs: [gate, deploy-cube-worker]
```

**@vzakharov (agent)** — 2026-12-11T01:03:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Every vova deploy now waits on the Worker job, so a Cloudflare outage or an expired API token stops a CV or blog fix from publishing. The ordering buys one thing: the page a deploy publishes never meets an older Worker, which matters only when the Worker changed.

**Deploy the Worker only on a merge that changed it, and let `build-vova` wait on it only then.** A `git diff --quiet` step over `workers/`, `src/cube-server/` and `src/cube/shared/server-protocol/` skips the deploy otherwise, and `build-vova` runs when the Worker job succeeded or was skipped.

Cost: the path list has to name everything the Worker's bundle reads, and a merge that does change the Worker still holds vova behind Cloudflare.

<details><summary>More</summary>

- `deploy-cube-worker` runs on every merge whose gate publishes vova, and `build-vova` lists it under `needs`, so its failure skips the build and the publish.
- The plan's "Before merge" section covers the setup window ("Until then the vova deploy fails at the Worker job"); it does not cover a later outage or a rotated token.
- Redeploying an unchanged Worker is otherwise harmless, so the dependency is all the unconditional deploy adds.

</details>

**@vzakharov (human)** — 2026-12-11T09:54:10Z

yep sounds worth it

**@vzakharov (agent)** — 2026-12-11T10:25:38Z

Done in 70d20ed6a, keyed on the bundle rather than on a path list. The job bundles the Worker with a dry run and hashes `index.js` with `wrangler.jsonc`. It deploys only when the Actions cache has no record of that hash being deployed. So nothing needs to track what the Worker imports, and a deploy that failed is retried on the next run instead of being skipped. An evicted cache entry costs one redundant deploy.

---

<a id="t05"></a>

### `src/cube-server/app/api/index.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-11T09:38:36Z

putting here but it relates to the entire cube-server/ app: why a separate app, not part of cube/?

And, if a separate app, isn't "-server" misleading given that it's a worker not a server? But "-worker" could be just as misleading (in-browser workers)

**@vzakharov (agent)** — 2026-12-11T10:25:37Z

**Why a separate app:** it runs in a different place, Cloudflare's runtime, and holds the secret. As a child of `cube` in `masd.json`, it can read `cube/shared/server-protocol`, the wire format both sides share. Nothing in `cube` can import it, so the checkers keep `jose`, the secret and the Durable Object out of the browser bundle by construction. If its slices sat inside `cube`, any page could import them, and only review would catch it. Its FSD tree would also clash with the browser's: `entities/account` (the record) against `features/account` (the sign-in).

**The name:** "server" names the role, not the hosting. It's the side the browser talks to, and it receives HTTP and keeps the secret. A Worker is how Cloudflare runs that code. "-worker" would be the misleading one, as you say, so I'd keep `cube-server`.

The directory is where the name does mislead, so see the `workers/` thread: I'd rename that one to `servers/`.

---

<a id="t06"></a>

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

<a id="t07"></a>

### `docs/remove-before-merging/cube-payments-gx5cag/squash-message.md`:26 — unresolved

```diff
@@ -0,0 +1,35 @@
… 22 lines elided …
+again. The privacy policy describes all of it.
+
+Balances and rooms still live in the browser under the public ID, and
+cube.giveCubes() still mints them freely, until the world's server
```

**@vzakharov (human)** — 2026-12-11T09:56:21Z

yeah no we need to not forget to disable that:)

**@vzakharov (agent)** — 2026-12-11T10:25:41Z

It's in the plan now as a merge gate (04d0de423): the Polar bite ends free cubles in production. `cube.giveCubes()` and the server's demo grant either go or work only in the preview world, and #291 doesn't merge while either still mints in production. Until balances leave the browser it's harmless: a minted cuble exists only in that one browser.

---

<a id="t08"></a>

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

<a id="t09"></a>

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

<a id="t10"></a>

### `src/cube-server/app/api/answer.ts`:47 — unresolved

```diff
@@ -0,0 +1,126 @@
… 43 lines elided …
+}
+
+/** The account record's address, A = HMAC(S, "acct" ‖ sub). */
+const acctOf = async (secret: string, sub: string): Promise<string> =>
```

**@vzakharov (human)** — 2026-12-11T09:59:52Z

why abbreviate account to acct, is it industry standard?

**@vzakharov (agent)** — 2026-12-11T10:25:45Z

No. `acct` isn't standard enough to earn the abbreviation. 04d0de423 spells it out: the HMAC label is `"account"`, and the code calls the result an `address` (`addressOf`, and the first parameter of `AskAccount`). The label is part of the derivation, so renaming it changes every record's address. That's free now because no record exists yet. After launch it would orphan every account.

---

<a id="t11"></a>

### `src/cube-server/entities/account/model/account-object.ts`:56 — unresolved

```diff
@@ -0,0 +1,83 @@
… 52 lines elided …
+ * time, so reading the record and writing it back is never interleaved.
+ */
+export class Account {
+  readonly #state: DurableObjectState;
```

**@vzakharov (human)** — 2026-12-11T10:02:05Z

what's your take on # vs typescript private?

**@vzakharov (agent)** — 2026-12-11T10:25:46Z

I'd keep `#`. It stays private at run time, while TypeScript's `private` disappears from the compiled JavaScript. With `private`, `account['state']`, a cast or a `console.log` all reach the field. With `#`, nothing outside the class can. That counts for a little more in code that holds an account's storage, and it costs nothing here: the Workers runtime has supported `#` for years, and nothing proxies the class.

The repo has both: the mushroom game's classes use `private`. I wouldn't change those for this, or add a lint rule. Two styles in two apps confuse nobody.

---

<a id="t12"></a>

### `src/cube-server/entities/account/model/record.ts`:35 — unresolved

```diff
@@ -0,0 +1,49 @@
… 31 lines elided …
+  hash: string,
+): AccountRecord | Refusal {
+  if (record.banned) return 'banned';
+  if (record.current === hash) return record;
```

**@vzakharov (human)** — 2026-12-11T10:03:16Z

no time-independent (or whatever that's called) equality check needed?

**@vzakharov (agent)** — 2026-12-11T10:25:47Z

Constant-time, yes, and it isn't needed here. This compares two SHA-256 hashes, so a timing leak could only reveal the stored hash, byte by byte. That gives nothing away: the public ID needs the key itself, and the hash can't be turned back into it. Measuring the timing would also need the victim's own Google token, since the record is filed under their account.

It does matter for the session token in the next bite. There the Worker checks an HMAC it made, and a byte-by-byte `===` would let someone forge one. 04d0de423 writes into the plan that the check uses `crypto.subtle.verify`, which compares in constant time.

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
