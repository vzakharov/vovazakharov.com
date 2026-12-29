# PR #350: feat(vova): paint drawings ahead, calm lamps, a runbook for creatures

- **State:** closed
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/350
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/restroom-review-nm9sca
- **Draft:** no
- **Merged:** 2026-12-29T17:15:28Z
- **Created:** 2026-12-29T10:13:35Z
- **Updated:** 2026-12-29T17:15:29Z
- **Closed:** 2026-12-29T17:15:29Z
- **Labels:** _none_

---

## Awaiting an answer: 5

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T02** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:04:16Z — "while we're at it (although not directly related)... let's a…" → [↓](#t02)
- **T03** `sites/vova/public/legal/privacy.md`:37 — unresolved — last: @vzakharov (human) 2026-12-29T17:04:47Z — "it doesn't make a difference that it's "without your id" in…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:05:56Z — "i'm lowkey confused because in one of previous discussions w…" → [↓](#t04)
- **T05** `src/cube-backend/app/live/live-cube.ts`:23 — unresolved — last: @vzakharov (human) 2026-12-29T17:07:54Z — "not sure CREATURES belongs to happenings, to me it's a featu…" → [↓](#t05)
- **T06** `src/cube-backend/scripts/wake/index.html`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:09:16Z — "let's make this (or some form of it, rewritten in react) ava…" → [↓](#t06)

---

## Body

## Summary

Follow-up to the review comments on #335, which merged before they were answered in code.

- **Hiding a drawing is a pause.** It used to leave a bare wall and spend the 999 its player had reserved. Now the cubles stay reserved, and a note hangs in the drawing's place, handwritten in marker or lipstick: "gon out, backson, bisy, backson". Shown again, the drawing hangs as it did.
- **"Retire" is gone from the switch.** It left a drawing on the wall, still and silent for good. A creature that has to be retired will go back to its player's inventory instead, marked as such, with a note about that creature and a gift of about 100 cubles. `docs/drawn-creatures/plan.md` says so; none of it is built. No drawing was retired on the live site or on a preview.
- **No faulty light flashes more than three times a second**, on any floor. Lamps used to reach six, and the mall's and the arcade's neon signs up to eleven rolls a second. Each room and each sign still has a rhythm of its own, so several in view may add up to more.
- **A sheet is painted before you see it.** All of a pinned sheet is painted in the worker, starting when you stand in a room next to its restroom. A full sheet takes up to 1.3 s and a door opens in 0.9 s, so starting at the door would sometimes be late. Your own sheet stays in your hands until the one on the wall is ready.
- **One toilet, not two.** The sign on a restroom's door and the glyph on the map are drawn from one shape. The map looks as it did, and the door gets the rounder bowl.
- **The privacy page is about half as long**, and says what is kept, who sees it and how to delete it, without the mechanics. The whole page was rewritten, not only the part about drawings, so it wants a read.
- **The runbook for making creatures is drafted**: [`creatures/RUNBOOK.md`](https://github.com/vzakharov/vovazakharov.com/blob/claude/restroom-review-nm9sca/src/cube/features/happenings/creatures/RUNBOOK.md), 107 lines. A fresh Claude session follows it with nobody to ask. Its creatures land on a `creatures` branch, get played on a preview, and reach `main` by one pull request that's yours to merge. A creature may kill only whoever made a monster of it, no two in the same way. The runbook alone holds a creature to that, and to staying away while hidden; no code does. No creature exists yet.
- **What a run needs is built.**
  - `pnpm drawings:waiting` lists the drawings nothing has been made of, each with its picture.
  - Publishing to a preview slot hangs there a copy of every drawing its creatures climb out of, from the live site or another preview. A copy doesn't say whose the drawing is.
  - `pnpm artifact:wake` builds "When the drawings wake": each creature's drawing, a countdown, its next nights in your own time, and a link that stands you in the stall in front of it.
- **A creature outlives its player's data.** When a player deletes theirs, a drawing with a creature stays on the wall as nobody's; any other goes. Its 999 are written off as the server first wakes with that creature's code. The privacy page and the delete dialog say so.
- The cube board's restroom cards are up to date, with new pictures of the door and of the note.

## QA Checklist

- [ ] `pin` — in a restroom stall on `/cube`, draw something and pin it: the sheet stays in view all the way to the wall, and the inventory says "Held back for what you pinned: 999"
- [ ] `ahead` — walk from two rooms away into a restroom with a drawing in it: the drawing is on the wall as the door opens, and the walk doesn't hitch
- [ ] `hide` — hide a pinned drawing with `pnpm tend:drawing`: a note takes its place on every open page, makes no sound all night, and the inventory still says "Held back for what you pinned: 999"
- [ ] `let-be` — let the hidden drawing be again: it hangs as before
- [ ] `lamps` — walk about the arcade (floor 10) and the mall (floor 45): faulty lamps and signs look faulty, each out of time with the others, and none blinks fast enough to be unpleasant
- [ ] `sign` — walk up to a restroom's door: the toilet on its plate reads as one from a step away
- [ ] `map-glyph` — open the map with a restroom on it: its toilet looks as it did
- [ ] `privacy` — read [/legal/privacy](https://vovazakharov.com/legal/privacy) whole, once this is live, or `sites/vova/public/legal/privacy.md` before: every sentence is true, and none is about how it works
- [ ] `erased` — open "Delete my data" in the account window: the warning says a creature made from your drawing stays, without you
- [ ] `runbook` — read the runbook whole: it asks of a creature what you would, and nothing in it says what to draw
- [ ] `copies` — once there's a creature: publish it to a preview slot, and the drawing it climbs out of hangs there in the same restroom
- [ ] `wake` — once there's a creature: build its page with `pnpm artifact:wake`, and its link puts you in front of the drawing on that slot
- [ ] `waiting` — run `pnpm drawings:waiting --world preview`: it lists the drawings pinned there, and the pictures look as they do on the wall

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `pin` | e2e | ✅ | `pnpm rehearse:drawing`, run on this branch; it is a script, so vet does not run it |
| `ahead` | unit | ✅ | `twitching-sheets.test.ts`: a sheet asked for ahead is painted before it is shown; the hitch itself is for a real GPU |
| `hide` | integration | ✅ | `tending.test.ts`: the cubles stay held; `pinned-board.test.ts`: the note hangs still through a night, and nobody is sent the drawing |
| `let-be` | e2e | ✅ | `pnpm rehearse:drawing`, as `pin` |
| `lamps` | unit | ✅ | `faltering.test.ts` counts a light's flashes by running the shader's own text, `lamps.test.ts` those of a cry; whether a lamp still looks faulty is for an eye |
| `sign` | manual-only | — | `door-glyph.test.ts` holds its size and place; whether it reads as a toilet is for an eye |
| `map-glyph` | manual-only | — | Compared side by side with the old one |
| `privacy` | manual-only | — | Judgement of wording |
| `erased` | integration | ✅ | `forgetting.test.ts`, with a made-up creature: its drawing stays with no ID on it, and another one goes |
| `runbook` | manual-only | — | The real test is a session following it on the preview |
| `copies` | e2e | ✅ | Run once on this branch against a local server with made-up creatures: hung, left alone the second time, taken down when its creature was gone |
| `wake` | unit | ✅ | `nights.test.ts` for the times, `stand-at-pin.test.ts` for where a link puts you; the page was looked at with scribbles in it |
| `waiting` | unit | ✅ | `drawings-waiting.test.ts` covers which ones are listed; a picture was painted from a scribble of the scripts' own and looked at |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-29T10:13:41Z — "Proposed squash body: ``` Follow-up to the review of #335, a…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-29T13:47:22Z — "<!-- finalize-attestation 25cd49e64ebce6d05fb2c8b5c09cde70d0…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-29T10:13:41Z

[https://github.com/vzakharov/vovazakharov.com/pull/350#issuecomment-8182075985](https://github.com/vzakharov/vovazakharov.com/pull/350#issuecomment-8182075985)

Proposed squash body:

```
Follow-up to the review of #335, and the way from there to the creatures
that are to climb out of players' drawings.

Hiding a drawing is a pause now: its player's 999 cubles stay reserved,
where they used to be spent, and a note hangs in its place, "gon out,
backson". Retiring one, which left it on the wall for good with nothing
in it, is gone until a creature needs it. A drawing with a creature has
its cubles written off as the server first wakes with that creature's
code, and stays, as nobody's, when its player deletes their data. The
privacy page says so, at about half its former length.

A pinned sheet is painted in the worker from the moment you stand in a
room next to its restroom, since a full one takes up to 1.3 s and a door
opens in 0.9 s; a sheet of your own stays in your hands until the one on
the wall is ready. No faulty light in the cube flashes more than three
times a second, since faster ones can set off a seizure: lamps used to
reach six, and neon signs more. The toilet on a restroom's door is the
one the map has.

The runbook for making creatures is in
src/cube/features/happenings/creatures. Its runs land on a `creatures`
branch and are played on a preview before anything reaches main, so
publishing to a preview hangs there copies of the drawings its creatures
climb out of, whichever world those are from. `pnpm drawings:waiting`
lists what nothing has been made of, and `pnpm artifact:wake` builds the
page of when each creature is out. None exists yet.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-29T13:47:22Z

[https://github.com/vzakharov/vovazakharov.com/pull/350#issuecomment-8187597330](https://github.com/vzakharov/vovazakharov.com/pull/350#issuecomment-8187597330)

<!-- finalize-attestation 25cd49e64ebce6d05fb2c8b5c09cde70d0588e7f -->

### Attestation

Verified efec155509 (`claude/restroom-review-nm9sca`) against `main` @ 131d0c3f9d "fix(vova): wake the cube's player from a death just past a portal (#345)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **dispatched and passed (https://github.com/vzakharov/vovazakharov.com/actions/runs/52528951748)**

The vet run: https://github.com/vzakharov/vovazakharov.com/actions/runs/52528930667. The head is one commit past it, which only deletes the branch's working files: the squash draft and the cost rows.

The bucket is one of the cube's nine rehearsals, `drawing`, played on efec155509: a sheet is drawn on, pinned, seen by a second player, redrawn, hidden and hung again. Its shots were looked at. The other eight were not played.

Left to a person: the QA checklist in the PR's description, above all `lamps` and `ahead` on a real GPU, and a read of the privacy page. One proposal waits for an answer: https://github.com/vzakharov/vovazakharov.com/pull/350#discussion_r5086081165.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T10:13:53Z_

[https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6543290181](https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6543290181)

**/five-percent**: 1 proposal, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: f79d22971967d942e54cf249022ea77bcdd8bf4b -->

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T13:02:52Z_

[https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6545199728](https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6545199728)

**/five-percent**: 1 proposal, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: a1771cb9ff4dd8cb26e03348d4524428e7d0906f -->

_1 resolved thread omitted; re-run with `--include-resolved` to export it._

- **T01** `sites/vova/public/legal/privacy.md`:67 — unresolved — last: @vzakharov (agent) 2026-12-29T13:03:52Z — "The sentence was wrong, so in 0205f8041f2fee90c92325aa8da056…" → [↓](#t01)
- **T02** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:04:16Z — "while we're at it (although not directly related)... let's a…" → [↓](#t02)
- **T03** `sites/vova/public/legal/privacy.md`:37 — unresolved — last: @vzakharov (human) 2026-12-29T17:04:47Z — "it doesn't make a difference that it's "without your id" in…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:05:56Z — "i'm lowkey confused because in one of previous discussions w…" → [↓](#t04)
- **T05** `src/cube-backend/app/live/live-cube.ts`:23 — unresolved — last: @vzakharov (human) 2026-12-29T17:07:54Z — "not sure CREATURES belongs to happenings, to me it's a featu…" → [↓](#t05)
- **T06** `src/cube-backend/scripts/wake/index.html`:1 — unresolved — last: @vzakharov (human) 2026-12-29T17:09:16Z — "let's make this (or some form of it, rewritten in react) ava…" → [↓](#t06)

<a id="t01"></a>

### `sites/vova/public/legal/privacy.md`:67 — unresolved

```diff
@@ -12,78 +12,66 @@ This is my personal site. Reading it needs no account, and the only thing I reco
… 87 lines elided …
+What stays after that:
 
-The public list then says of each of those things only that it is as it was before anybody changed it, or, of a mannequin still on its way home, that it is out, but no longer who lit it. Of a machine…
+- A drawing a creature has come out of, and the creature. Your ID is taken off the drawing, so nothing says it was yours, and if it was changed, the original is deleted.
```

**@vzakharov (agent)** — 2026-12-29T13:02:52Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

The page says that when you delete your data, a drawing with a creature stays and "nothing says it was yours". But the public list is copied into the repository every night, and the older copies go on naming your ID as the one that pinned that drawing.

**Proposal: have this sentence say so.** For example: "Your ID is taken off the drawing, but earlier versions of the public list, which stay in the repository, still show that it was pinned under that ID."

Cost: the page promises a little less than it does now. The drawing and the creature stay as decided, and no code changes.

<details><summary>More</summary>

- `forgets` in `src/cube-backend/app/live/forgetting.ts` replaces only `receipt.by`. The restroom and the moment of pinning stay the same, so the entry can be matched to its older copy, and so can the creature's line in `CREATURES`, which holds the same two.
- `scripts/cube-ledger.sh keep` commits each copy on top of the last one, on the branch `ledger`, so every earlier copy can be read.
- The last bullet but one does say that earlier versions of the list stay, and that they "lead to no one anybody can name". But "What is public" says that anybody who knows your cube name can find your player ID on the list. Whoever knew it can still tell which drawing was yours.
- The copy of 29 December has no drawing in it, so by that copy this has not happened to anybody yet.

</details>

**@vzakharov (agent)** — 2026-12-29T13:03:52Z

The sentence was wrong, so in 0205f8041f2fee90c92325aa8da05631af25b207 it no longer says that nothing tells whose the drawing was. The bullet two lines below already says earlier versions of the list stay in the repository. Whether to add that they name the ID a drawing was pinned under is still open, for Vova to say.

---

<a id="t02"></a>

### `sites/vova/public/legal/privacy.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T17:04:16Z

while we're at it (although not directly related)... let's add some wording along the lines of, all data for every logged in player is stored in a public ledger. And, while your id is untraceable to your google account, if you expose any of the data publicly (e.g. how many cubles you have), this makes it relatively easy to trace it back to your id and hence derive all other data about you in the world. So never share any data about your state in the world unless you're willing to accept *all* data about you in the world becoming public.

(you'll phrase it better)

---

<a id="t03"></a>

### `sites/vova/public/legal/privacy.md`:37 — unresolved

```diff
@@ -34,7 +34,7 @@ The cube is one world for everybody, so what lasts in it is public under your pl
… 1 line elided …
 Your body in the cube is public too, while you are there and after you leave, when it stays standing where you left it. If you are signed in, it wears a badge with your cube name, which is made up fr…
 
-A drawing you pin is there for everybody, so don’t put on it what you wouldn’t want seen. Claude, an AI model made by [Anthropic](https://www.anthropic.com/legal/privacy), looks at new drawings and m…
+A drawing you pin is there for everybody, so don’t put on it what you wouldn’t want seen. Claude, an AI model made by [Anthropic](https://www.anthropic.com/legal/privacy), looks at new drawings and makes a creature for the cube after each one, which goes into the repository with a picture of your drawing. It is given nothing about you that isn’t public here. While that creature is being tried out, a copy of your drawing, without your ID, may hang on a test copy of this site. A drawing that is obscene, or gives away how to reach a real person (a phone number, an address, an email, a social media account), may be changed or hidden. The server then keeps the original and shows it to nobody.
```

**@vzakharov (human)** — 2026-12-29T17:04:47Z

it doesn't make a difference that it's "without your id" in the game, because it will be in the ledger, right?

---

<a id="t04"></a>

### `sites/vova/public/legal/privacy.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T17:05:56Z

i'm lowkey confused because in one of previous discussions we talked about howthis file has become too detailed about the specific mechanisms of the game, and I think you agreed, -- but now it seems even more so?

---

<a id="t05"></a>

### `src/cube-backend/app/live/live-cube.ts`:23 — unresolved

```diff
@@ -20,7 +20,7 @@ import {
… 1 line elided …
 import { planted, type Setting } from '@/cube/entities/world';
 import { lyingIn, penLyingIn, welcomeIn } from '@/cube/features/decor';
-import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';
+import { CREATURES, SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';
```

**@vzakharov (human)** — 2026-12-29T17:07:54Z

not sure CREATURES belongs to happenings, to me it's a feature in itself; or will it mess with cross-slice imports? /justasking

---

<a id="t06"></a>

### `src/cube-backend/scripts/wake/index.html`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T17:09:16Z

let's make this (or some form of it, rewritten in react) available on cube/creatures (on prod as well, no harm in it)

---

## Timeline (status, references, and other events)

- **2026-12-29T10:13:53Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6543290181.
- **2026-12-29T11:20:28Z** @vzakharov renamed from «fix(vova): paint cube drawings ahead, and refund the hidden ones» to «fix(vova): paint drawings ahead, refund dead ones, calm faulty lamps».
- **2026-12-29T12:47:44Z** @vzakharov renamed from «fix(vova): paint drawings ahead, refund dead ones, calm faulty lamps» to «feat(vova): paint drawings ahead, calm lamps, draft the creatures' runbook».
- **2026-12-29T12:49:36Z** @vzakharov renamed from «feat(vova): paint drawings ahead, calm lamps, draft the creatures' runbook» to «feat(vova): paint drawings ahead, calm lamps, a runbook for creatures».
- **2026-12-29T12:56:24Z** @vzakharov cross-referenced this pull request from [#351 refactor: cut the cube world's rules out of its app layer](https://github.com/vzakharov/vovazakharov.com/pull/351).
- **2026-12-29T13:02:52Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6545199728.
- **2026-12-29T13:22:55Z** @vzakharov marked this pull request ready for review.
- **2026-12-29T17:11:40Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/350#pullrequestreview-6548410739.
- **2026-12-29T17:15:28Z** @vzakharov merged this pull request.
- **2026-12-29T17:15:29Z** @vzakharov closed this pull request.
