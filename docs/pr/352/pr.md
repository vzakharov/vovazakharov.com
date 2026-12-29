# PR #352: fix(vova): keep an arcade board both long and vast within a world

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/352
- **Author:** @vzakharov (human)
- **Base ← Head:** main ← claude/arcade-oversize-boards-eh1ho9
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-29T11:54:12Z
- **Updated:** 2026-12-29T16:59:28Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 2

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T03** `src/arcade/entities/game/act/model/version.sentences.json`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:58:49Z — "what is this file for?" → [↓](#t03)
- **T04** `docs/remove-before-merging/arcade-oversize-boards-eh1ho9/squash-message.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:59:14Z — "can you create some artifact illustrating what was wrong and…" → [↓](#t04)

---

## Body

## Summary

- **The cause: some boards were enlarged twice.** The `long` twist makes a board 4×1 times its size and `vast` makes it 2×2. Each refused a board already over 1,024 cells, which stood for "somebody has enlarged this one". The boards of `settle` and `row` start so small (16×12, say) that they pass that check after one enlargement, so both twists applied, and 16× came to 3,072 cells for 2432 and 2,912 for 2506. A world holds 2,048. It is always the cells: the 16-kind limit was never passed, not even in 20,000 designs overloaded on purpose. The step at fault is the twist's `write` in `twists.ts`, inside `compile`.
- **The fix: a board remembers how far it has been stretched.** A second stretch now takes the larger ask each way instead of multiplying, so `long and vast` is 4×2 in either order. That is 8× a board of 256 cells at most, which always fits. What the dice roll and which words go together are untouched, so every sentence is spelled as before, and `… with long and vast …` is now a sentence that works rather than one that crashes.
- **Tests** cover 2432 and 2506 at both levels (`designsOf`, `holdingOf`), the pair of twists in both orders, and every number from 1 to 2600 in about a second. All of them fail on the old code.

### What a player gets today

Seen in a browser on the old code:

- **On /arcade**, machine No. 8400 stays on its SELF TEST boot screen for good. The last line never says OK, Space does nothing, and the error is only in the console. The machines beside it work. Between 1 and 30,000 at least five machines do this: 8400, 12286, 20796, 23364 and 28819.
- **In the cube**, a cabinet does the same. The one behind the original report is the third cabinet of room x=95 y=87 on floor 10, two rooms from the one being rendered: the page looks for the games of nearby rooms in advance. The four cabinets of x=94 y=89 itself are fine.
- **A link to such a machine takes the whole page down**, because the error is thrown while the page opens and nothing catches it. Seen on the dev server only, not on a production build.

### No working machine changed

- Numbers 1 to 60,000, before and after: 26 differ, and all 26 threw before. None throws now.
- 12,000 bred games and the machines found for slots 10–99 are identical, the critic's verdicts included.
- `LANGUAGE_VERSION` stays as it is. No sentence that gave a game gives another one, and the machines that threw have no games in anybody's saved list. The two sentences are pinned in `version.sentences.json`.

### 2506 plays, but it wins itself

Both numbers now give a machine that starts and takes the controls. The critic thinks little of either: it never won 2432 in its 60 seconds, and 2506 is won by doing nothing, because the foes do not reach what they are after in time. That is ordinary for a bare number (about 70% of a sample of 72 had some such fault). Neither the cube nor the /arcade row gives out a game that wins itself, so 2506 is met only by typing it in or following a link to it.

## QA Checklist

- [ ] `row-machine` — Open `/arcade#8400`. The machine gets past SELF TEST and plays its demo (*KING RUSH*); Space starts a game.
- [ ] `link-settle` — Open `/arcade#settle-by-shove-against-patrols-and-rivals-with-long-and-vast-as-walk-in-open-2432`. The page opens, and the machine can be played.
- [ ] `link-row` — Open `/arcade#guard-by-row-by-build-with-long-and-vast-as-walk-in-blocks-2506`. The same.
- [ ] `cube-cabinet` — In the cube, on floor 10, go to room x=95 y=87. Its third cabinet gets past SELF TEST, and the console shows no "A design too big for the world".
- [ ] `long-board` — In either linked game, walk to the far side. The view follows to every edge of the board, with no tear or empty strip.
- [ ] `known-machine` — Open a machine you know, one with a score of yours. It is the same game, and the score is still there.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `row-machine` | e2e | ❌ | The repo has no browser tests. Looked at by hand in a headless browser, before and after |
| `link-settle` | integration | ✅ | `holding.test` — the number and its spelled sentence give the same whole machine; the page itself looked at by hand |
| `link-row` | integration | ✅ | `holding.test`, the same; played for a few seconds by hand |
| `cube-cabinet` | e2e | ❌ | Looked at by hand in a headless browser, before and after |
| `long-board` | manual-only | — | Whether the scrolling looks right is for an eye |
| `known-machine` | unit | ✅ | `version.test` pins a sample of sentences; the 60,000 numbers were compared once, by hand |

https://claude.ai/code/session_01WLCYzxUZ6rWx7YcdXTT2zk

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-29T11:54:21Z — "Proposed squash body: ``` Some arcade machines hung on their…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-29T11:54:21Z

[https://github.com/vzakharov/vovazakharov.com/pull/352#issuecomment-8184604337](https://github.com/vzakharov/vovazakharov.com/pull/352#issuecomment-8184604337)

Proposed squash body:

```
Some arcade machines hung on their boot screen for good, or took the
page down when opened by a link, because their board came out bigger
than a world holds. The `long` and `vast` twists each enlarge a board
unless it is over 1,024 cells, taken to mean that it has been enlarged
already. The boards of `settle` and `row` start so small that they pass
as untouched after one enlargement, so a machine that rolled both
twists was enlarged by both, sixteen times over, past the 2,048 cells
that a world has room for.

A draft now remembers how far its board has been stretched, and a
second stretch takes the larger ask each way rather than multiplying:
a board both long and vast is four times as wide and twice as deep,
whichever is said first, which always fits. Which words go together
and what the dice roll are as they were, so no sentence is spelled
differently and "with long and vast" is a sentence that now works.

No machine that gave a game gives another one: of the numbers 1 to
60,000 only the 26 that threw have changed. So LANGUAGE_VERSION stays,
and recorded scores with it. The tests hold numbers 2432 and 2506,
both orders of the two twists, and every number up to 2600.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T11:58:42Z_

[https://github.com/vzakharov/vovazakharov.com/pull/352#pullrequestreview-6544435777](https://github.com/vzakharov/vovazakharov.com/pull/352#pullrequestreview-6544435777)

**/five-percent**: 2 proposals, none critical.

<!-- five-percent: 5355553a5a57dfbdd707f64812d1e063d68dcceb -->

- **T01** `src/arcade/entities/game/grammar/twist/model/twists.ts`:142 — unresolved — last: @vzakharov (agent) 2026-12-29T11:58:42Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t01)
- **T02** `src/arcade/entities/game/act/model/designs.test.ts`:47 — unresolved — last: @vzakharov (agent) 2026-12-29T11:58:42Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t02)
- **T03** `src/arcade/entities/game/act/model/version.sentences.json`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:58:49Z — "what is this file for?" → [↓](#t03)
- **T04** `docs/remove-before-merging/arcade-oversize-boards-eh1ho9/squash-message.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T16:59:14Z — "can you create some artifact illustrating what was wrong and…" → [↓](#t04)

<a id="t01"></a>

### `src/arcade/entities/game/grammar/twist/model/twists.ts`:142 — unresolved

```diff
@@ -128,7 +132,14 @@ const extended = (across: number, down: number): Extra => ({
… 3 lines elided …
-    draft.board = { ...draft.board, wide: wide * across, tall: tall * down };
+    const [wider, taller] = draft.stretch;
+    const [most, deepest] = [Math.max(wider, across), Math.max(taller, down)];
+    draft.stretch = [most, deepest];
+    draft.board = {
+      ...draft.board,
+      wide: (wide / wider) * most,
+      tall: (tall / taller) * deepest,
+    };
```

**@vzakharov (agent)** — 2026-12-29T11:58:42Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

One `long` board in five is drawn as a thin strip across the middle of the glass, with everything on it tiny. The arcade tells an enlarged board by its having over 1,024 cells, and a small board made four times as long never gets there. This change found that out for `long and vast`; the picture still goes by the same count.

**Proposal: have the picture go by a board's sides, not its cells.** A board over 32 cells long is then shown from near by, moving along with the player and with the radar in the corner, as the larger boards already are.

**Cost:** those machines will look different to anybody who knows them, and the player no longer sees the whole board at once. The games and the recorded scores stay as they are.

<details><summary>More</summary>

- One to look at: https://vovazakharov.com/arcade#settle-by-shove-against-statues-and-rain-with-long-as-walk-in-open-374. Its board is 64×12, so it gets 60 of the glass's 240 lines.
- Counted over the numbers 1 to 15,000: 400 boards are `long`, and 83 of them are over 32 cells long yet not over 1,024 cells. No other board is, so nothing else would change its look.
- The count is `isVast` in `design/lib/makers.ts`. The picture reads it in `choose.ts`, `layout.ts`, `above.ts`, `ground.ts` and `radar.ts`.
- I tried `wide > 32 || tall > 32` in those five files, on a copy outside the repo, and painted 374, 819, 1462, 1628 and 946. All five came out followed from near by or from behind, at a normal size. 2432 came out as it is now.
- Only the picture, because the engine, the critic's measures and `finish.ts` read `isVast` too. Changing it there gives those sentences other games, which is a new major part of `LANGUAGE_VERSION` and costs recorded scores.

</details>

---

<a id="t02"></a>

### `src/arcade/entities/game/act/model/designs.test.ts`:47 — unresolved

```diff
@@ -0,0 +1,48 @@
… 39 lines elided …
+    }
+  });
+
+  it('comes only to games that a world holds, whatever the number', () => {
+    // The dice of a few run into a corner, and say no game at all.
+    const games = numbersTo(2600).filter((number) => boardsOf(number) !== null);
+    assert.ok(games.length > 2000, `${String(games.length)} say a game`);
+  });
```

**@vzakharov (agent)** — 2026-12-29T11:58:42Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

A machine whose game cannot be made still hangs on SELF TEST for good, and a link to one still takes the page down. This change removes the one cause we know of. If there is another, a player will meet it the same way, and this test looks at 2,600 numbers out of a billion.

**Proposal: show the arcade's own OUT OF ORDER screen on a machine whose game fails to be made.** A link to such a machine then opens the page with that machine out of order. The error still goes to the console.

**Cost:** a small change to `search.ts` and `machines.ts` with a test, for a case no known number is in any more. The screen also says RELOAD THE PAGE TO MEND IT, which would be untrue here, so it needs a second wording.

<details><summary>More</summary>

- The screen is `paintFault` in `picture/show/lib/boot.ts`. `machines.ts` shows it once `isOutOfOrder` is set, and only a worker's `error` event sets that.
- A game that fails to be made raises no such event. `critic.ts` catches the error and posts it as `{ key, failed }`, and `search.ts` throws it again inside the page's message listener. Nothing tells the machine, so it goes on booting.
- `isOutOfOrder` is one flag for all the machines. The posted answer carries the `key`, so the fault can be put on that one machine and its neighbours left working.
- For a link, the throw comes from `holdingOf`, called by `machines.saying(text)` in `hold` in `visit.ts`.
- The billion is `FARTHEST` in `address.ts`, the last machine one can walk to. The 60,000 numbers compared by hand for this PR are the widest look so far.

</details>

---

<a id="t03"></a>

### `src/arcade/entities/game/act/model/version.sentences.json`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T16:58:49Z

what is this file for?

---

<a id="t04"></a>

### `docs/remove-before-merging/arcade-oversize-boards-eh1ho9/squash-message.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T16:59:14Z

can you create some artifact illustrating what was wrong and how we fixed it -- I'm totally lost (especially because the fix looks so small)

---

## Timeline (status, references, and other events)

- **2026-12-29T11:58:42Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/352#pullrequestreview-6544435777.
- **2026-12-29T16:59:28Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/352#pullrequestreview-6548341781.
