# PR #354: feat(vova): show when the drawings wake, and say first what is public

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/354
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-creatures-page-ycwhn9
- **Draft:** no
- **Merged:** _not merged_
- **Created:** 2026-12-29T18:01:19Z
- **Updated:** 2026-12-30T04:48:20Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 6

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `sites/vova/public/legal/privacy.md`:64 — unresolved — last: @vzakharov (human) 2026-12-30T03:49:14Z — "ok" → [↓](#t01)
- **T02** `sites/vova/public/legal/privacy.md`:15 — unresolved — last: @vzakharov (human) 2026-12-30T03:49:41Z — "ok ("even if not under your name")" → [↓](#t02)
- **T03** `src/cube/pages/creatures/there/ui/creatures-there.tsx`:42 — unresolved — last: @vzakharov (human) 2026-12-30T03:51:17Z — "it won't be the first one by the time we merge the first thr…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:15 — unresolved — last: @vzakharov (human) 2026-12-30T03:52:37Z — "Nothing public leads ..., and the ID itself is cryptographic…" → [↓](#t04)
- **T05** `sites/vova/public/legal/privacy.md`:21 — unresolved — last: @vzakharov (human) 2026-12-30T03:54:26Z — "> You can create drawings and place them up across the cube.…" → [↓](#t05)
- **T06** `src/cube/pages/creatures/index.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-30T03:58:37Z — "1- is all that we use in the page DRY against similar things…" → [↓](#t06)

---

## Body

## Summary

What came out of the comments on [vzakharov/vovazakharov.com#350](https://github.com/vzakharov/vovazakharov.com/pull/350).

- **`/cube/creatures` shows when the drawings wake**, on the live site and on every preview: a card for each creature with its drawing, how long until it is out and a link that puts you in front of it, then the next 12 hours and the next eight nights in your own time. It asks the world every minute and shows only creatures whose very drawing hangs there and isn't hidden. On the live site there are none yet, so it says so, and how to be the first. It replaces the artifact, and `pnpm artifact:wake` is gone.
- **The privacy page opens with what is public.** Everything a signed-in player has and does in the cube is on a public list under their ID, and any one thing they tell people about it is enough to find that ID and the rest. The game's mechanics went, along with "without your ID", which promised nothing. The deletion section now says that earlier copies of the list still tell whoever knows which ID was yours.
- **`creatures` and `paper` are features of their own.** The page reads the creatures and nothing else of `happenings`, and it draws sheets the way the walls do, so both had to leave the slices they were in.

## QA Checklist

- [ ] `empty` — open `/cube/creatures` on this branch: it says nothing has climbed out so far and how to be the first, and “the cube” in the line above leads there.
- [ ] `cards` — with a creature in `CREATURES` whose drawing hangs in that world, its card has the drawing as the wall has it, and the clock on the card tells what the clock in that restroom does.
- [ ] `go` — press "Go and stand in front of it": the cube opens in that restroom's stall, looking at the drawing, with no menu before it.
- [ ] `countdown` — keep the page open past the moment it gives: "Out in …" turns into "Out now", and the creature is out in the cube at the same time.
- [ ] `hidden` — hide the drawing while the page is open: within a minute the card is gone.
- [ ] `unreachable` — open the page with the cube's server blocked: it says the server doesn't answer, and shows the creatures once it does.
- [ ] `card-link` — open `/cube/creatures#<name of a creature>`: the page scrolls to its card.
- [ ] `phone` — on a phone the cards, strips and tables fit with nothing to scroll sideways.
- [ ] `privacy` — read `/legal/privacy` from the top: is it clear, before anything else, what is public and what sharing one detail gives away?

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `empty` | e2e | ❌ | Seen in a browser on the built site; no e2e suite here |
| `cards` | e2e | ❌ | Seen with three made-up creatures and a stubbed server; the clock against the cube's own needs a GPU |
| `go` | unit | ✅ | `stand-at-pin.test` — the address decodes to that stall, facing the drawing. The click was followed on the built site |
| `countdown` | unit | ✅ | `nights.test` — the nights are when the restroom's clock says so, whichever way it goes |
| `hidden` | e2e | ❌ | Seen with a stubbed server and the browser's clock run on a minute |
| `unreachable` | e2e | ❌ | Seen the same way, recovery included; what it knew before an outage stays up |
| `card-link` | e2e | ❌ | Seen with a made-up creature |
| `phone` | manual-only | — | Seen at 390 px wide |
| `privacy` | manual-only | — | Wording is for a person to judge |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-29T18:01:33Z — "Proposed squash body: ``` When a creature climbs out of its…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-30T04:48:20Z — "<!-- finalize-attestation 7ae9bc47ddea7d020a66d680ce2194c0e6…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-29T18:01:33Z

[https://github.com/vzakharov/vovazakharov.com/pull/354#issuecomment-8194902092](https://github.com/vzakharov/vovazakharov.com/pull/354#issuecomment-8194902092)

Proposed squash body:

```
When a creature climbs out of its drawing was known only from an
artifact built by hand for each run. It is a page now, /cube/creatures,
on the live site and on every preview: each creature whose very drawing
hangs in that world and is not hidden has a card with the drawing, how
long until it is out by its restroom's clock, and a link that puts one
in front of it, then the nights ahead in the reader's own time. The page
asks the world again every minute, and says so when there are none, as
on the live site today. A pull request links a card by the creature's
name, and `pnpm artifact:wake` is gone.

The privacy page was mostly the game's mechanics, and the one thing a
player has to know was in the middle of it. It now opens with that:
everything a signed-in player has and does in the cube is on a public
list under their ID, and any one thing they tell people about it is
enough to find the ID, and with it all the rest. It no longer says that
a copied drawing hangs "without your ID", which the list would give
anyway, and it says that after a deletion the earlier copies of the list
still tell whoever has worked out which ID a player had.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-30T04:48:20Z

[https://github.com/vzakharov/vovazakharov.com/pull/354#issuecomment-8210277897](https://github.com/vzakharov/vovazakharov.com/pull/354#issuecomment-8210277897)

<!-- finalize-attestation 7ae9bc47ddea7d020a66d680ce2194c0e69433c4 -->

### Attestation

Verified 636736986 (`claude/cube-creatures-page-ycwhn9`) against `main` @ d7d4df29e "fix(vova): keep an arcade board both long and vast within a world (#352)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **dispatched and passed (https://github.com/vzakharov/vovazakharov.com/actions/runs/52677044119)**

The vet run: https://github.com/vzakharov/vovazakharov.com/actions/runs/52680836777. The head is one commit past it, which only deletes the branch's working files: the PR exports, the session summary, the squash draft and the cost rows.

The bucket is one of the cube's rehearsals, `drawing`, since this branch moves the code that draws the sheets. It was played on e9dae0adb, before `main`'s #352 was merged in; that fix changes only how the arcade's boards are sized. A sheet is drawn on, pinned, seen by a second player, redrawn, hidden and hung again, and its shots were looked at. The other rehearsals were not played.

Left to a person: the QA checklist in the PR's description. Six review comments are still to be answered, and go into a pull request of their own.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T18:04:40Z_

[https://github.com/vzakharov/vovazakharov.com/pull/354#pullrequestreview-6549197455](https://github.com/vzakharov/vovazakharov.com/pull/354#pullrequestreview-6549197455)

**/five-percent**: 3 proposals, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: f952f47430d93e851d560c87e2d445b99c51aab9 -->

- **T01** `sites/vova/public/legal/privacy.md`:64 — unresolved — last: @vzakharov (human) 2026-12-30T03:49:14Z — "ok" → [↓](#t01)
- **T02** `sites/vova/public/legal/privacy.md`:15 — unresolved — last: @vzakharov (human) 2026-12-30T03:49:41Z — "ok ("even if not under your name")" → [↓](#t02)
- **T03** `src/cube/pages/creatures/there/ui/creatures-there.tsx`:42 — unresolved — last: @vzakharov (human) 2026-12-30T03:51:17Z — "it won't be the first one by the time we merge the first thr…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:15 — unresolved — last: @vzakharov (human) 2026-12-30T03:52:37Z — "Nothing public leads ..., and the ID itself is cryptographic…" → [↓](#t04)
- **T05** `sites/vova/public/legal/privacy.md`:21 — unresolved — last: @vzakharov (human) 2026-12-30T03:54:26Z — "> You can create drawings and place them up across the cube.…" → [↓](#t05)
- **T06** `src/cube/pages/creatures/index.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-30T03:58:37Z — "1- is all that we use in the page DRY against similar things…" → [↓](#t06)

<a id="t01"></a>

### `sites/vova/public/legal/privacy.md`:64 — unresolved

```diff
@@ -6,70 +6,62 @@ author: vova
… 87 lines elided …
 - What another browser you had signed in from keeps, until you clear the site’s data there.
 
-Use that button rather than deleting the cube’s data in Google Drive’s own settings. Once your key is gone and you are signed in nowhere, neither you nor the server can tell which player ID was yours…
+Use that button rather than deleting the cube’s data in Google Drive’s own settings. Once your key is gone and you are signed in nowhere, neither you nor the server can tell which player ID was yours, and everything under it stays in the cube for good.
```

**@vzakharov (agent)** — 2026-12-29T18:04:41Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

The page now opens with how somebody can work out which player ID is yours. Three sentences still promise that nobody can: this one, the window that offers a new key (“under an ID nobody can trace back to you”), and the arcade’s sign-in (“under a name that says nothing of you”).

**Proposal: make the three agree with the top of the page.** This one would say what is really lost: “the server can’t tell any more which player ID was yours, so it can’t delete what is under it.”

Cost: the two windows promise less just when somebody is deciding whether to go on. Three sentences change, and no code.

<details><summary>More</summary>

- **The new key**: `refused` in `src/cube/widgets/account-window/config/messages/en.json`, shown above “Start over” when a Google account’s key is gone from its Drive. It could say “What the old one holds stays in the world, and there’s no way back into it.”
- **The arcade**: `why` in `src/cube/pages/arcade/account/config/messages/en.json`. It could say “under your cube name”, and leave the rest to the proposal about signing in.
- This PR touches neither file.
- `shownId` makes the cube name from the player ID and nothing else. So whoever knows the name, the player included, can run it over the IDs on the public list and find theirs.
- A few lines up, this same section says that “whoever has worked out that it was yours can still look it up there”.
- The comment over `startOver` in `src/cube/features/account/model/account.ts` says “nobody can tell which ID that was”, and would change with them.

</details>

**@vzakharov (human)** — 2026-12-30T03:49:14Z

ok

---

<a id="t02"></a>

### `sites/vova/public/legal/privacy.md`:15 — unresolved

```diff
@@ -6,70 +6,62 @@ author: vova
… 16 lines elided …
+When you sign in, you get a player ID, a long code that stands for you. Everything you have in the cube, everything you buy, take or pin up there and every score you record is on one public list unde…
 
-The cube’s server also learns your Google account’s ID, a number, and uses it with your key to make your player ID. It is not told your name or email address, and it stores neither the number nor the…
+Nothing public leads from that ID to your Google account, your name or your email address. **But any one thing you tell people about yourself in the cube can lead them to the ID.** Say how many cubles you have, or post a screenshot of your room, and somebody can look that up on the list, and then they know everything else on it is yours too. So don’t share anything about yourself in the cube, your cube name included, unless you’re fine with all of it being public.
```

**@vzakharov (agent)** — 2026-12-29T18:04:41Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

The warning is on the privacy page only, and most players will never open it. Where they sign in, all they read is “Sign in to change things in the world, and to have your map on every device.”

**Proposal: say it in one sentence where they sign in, too.** For example: “Everything you do in the cube signed in is public, though not under your name”, with a link to this section.

Cost: the sign-in gets a second sentence, and it may put somebody off.

<details><summary>More</summary>

- Your comment on #350 was about what players do: “never share any data about your state in the world unless you're willing to accept *all* data about you in the world becoming public”.
- The sentence they read now is `why` in `src/cube/widgets/account-window/config/messages/en.json`, which the start menu and the account window both show. The arcade has a `why` of its own, so it needs the sentence as well.
- The menu’s “About” tells what an account is for and doesn’t say that it’s public either. The one link from the cube to this page is in the start menu’s footer.

</details>

**@vzakharov (human)** — 2026-12-30T03:49:41Z

ok ("even if not under your name")

---

<a id="t03"></a>

### `src/cube/pages/creatures/there/ui/creatures-there.tsx`:42 — unresolved

```diff
@@ -0,0 +1,76 @@
… 32 lines elided …
+
+  if (epochMs === null || hanging === null) return saying(COPY.asking);
+  if (hanging === 'unreachable') return saying(COPY.unreachable);
+  const there = wakings.flatMap((waking) => {
+    const pinned = hanging.get(waking.restroom);
+    const isThere =
+      pinned?.pinnedAt === waking.pinnedAt && pinned.fate === undefined;
+    return isThere ? [{ waking, pinned }] : [];
+  });
+  if (there.length === 0) return saying(COPY.none);
```

**@vzakharov (agent)** — 2026-12-29T18:04:41Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

A creature whose drawing is hidden drops off this page without a word. If it was the only one, the page says “Nothing has climbed out so far” and invites you to be the first, although something has.

**Proposal: keep its card, with the note from its restroom on the sheet: “gon out, backson, bisy, backson”.** No countdown and no description until it’s back.

Cost: anybody can see that a creature is being worked on, and the card gets a fourth state beside out, stirring and asleep.

<details><summary>More</summary>

- `docs/drawn-creatures/plan.md` calls hiding “a pause and never an end”, and quotes you on the wall: “we can actually add smth like a gone on vacation note in place of the scribbled note while it's hidden”. The page is the one place where it looks like an end.
- The note is ready: `awayNote` is in `features/paper`, which this PR made reachable from here, and `pinned-board.ts` hangs it for `fate: 'hidden'`.
- The description is left off because a drawing may be hidden for what it shows.
- The runbook’s “Hidden, it was never there” is about what a creature does to the game, and that stays as it is.
- The `hidden` row of the QA checklist would change: within a minute the card shows the note.

</details>

**@vzakharov (human)** — 2026-12-30T03:51:17Z

it won't be the first one by the time we merge the first three.

unrelated, but keep just the two lines "gon out, backson", without the second part

---

<a id="t04"></a>

### `sites/vova/public/legal/privacy.md`:15 — unresolved

```diff
@@ -6,70 +6,62 @@ author: vova
… 16 lines elided …
+When you sign in, you get a player ID, a long code that stands for you. Everything you have in the cube, everything you buy, take or pin up there and every score you record is on one public list unde…
 
-The cube’s server also learns your Google account’s ID, a number, and uses it with your key to make your player ID. It is not told your name or email address, and it stores neither the number nor the…
+Nothing public leads from that ID to your Google account, your name or your email address. **But any one thing you tell people about yourself in the cube can lead them to the ID.** Say how many cubles you have, or post a screenshot of your room, and somebody can look that up on the list, and then they know everything else on it is yours too. So don’t share anything about yourself in the cube, your cube name included, unless you’re fine with all of it being public.
```

**@vzakharov (human)** — 2026-12-30T03:52:37Z

Nothing public leads ..., and the ID itself is cryptographically .... That said, ...

---

<a id="t05"></a>

### `sites/vova/public/legal/privacy.md`:21 — unresolved

```diff
@@ -6,70 +6,62 @@ author: vova
… 25 lines elided …
+## Your drawings
 
-Your player ID is what the cube keeps your rooms and your cubles, its own play money, under. It is pseudonymous: it stands for you without naming you, and nothing in it leads back to your Google acco…
+A drawing you pin up in the cube is there for everybody, so don’t put on it what you wouldn’t want seen. Claude, an AI model made by [Anthropic](https://www.anthropic.com/legal/privacy), looks at it and makes a creature for the cube after it, and the creature and a picture of the drawing go into the repository. Claude is given nothing about you that isn’t public. A copy of the drawing may also hang on a test version of this site.
```

**@vzakharov (human)** — 2026-12-30T03:54:26Z

> You can create drawings and place them up across the cube.

restrooms are just one mechanic for now, there will be more.

also, idk if we really need to clarify what claude does where. we can have all sorts of things processing user-generated content inside, llms just one part of them, I don't think this belongs to the privacy policy?

---

<a id="t06"></a>

### `src/cube/pages/creatures/index.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-30T03:58:37Z

1- is all that we use in the page DRY against similar things we use in the cube itself?
2- this is part of the cube app, not a separate app under src/; is the same for the arcade one?

---

## Timeline (status, references, and other events)

- **2026-12-29T18:04:40Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/354#pullrequestreview-6549197455.
- **2026-12-30T03:59:48Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/354#pullrequestreview-6555090122.
- **2026-12-30T04:12:19Z** @vzakharov marked this pull request ready for review.
- **2026-12-30T04:14:06Z** @vzakharov referenced this pull request in a commit: https://api.github.com/repos/vzakharov/vovazakharov.com/commits/fd8de2d37c186bf49cdddd9004c19bff9d5b3fe4.
