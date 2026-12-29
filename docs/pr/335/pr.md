# PR #335: feat(vova): give the cube's restrooms nights, and their drawings a voice

- **State:** closed
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/335
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/cube-drawn-beings-jwawb1
- **Draft:** no
- **Merged:** 2026-12-29T09:30:04Z
- **Created:** 2026-12-26T00:37:21Z
- **Updated:** 2026-12-29T09:30:04Z
- **Closed:** 2026-12-29T09:30:04Z
- **Labels:** _none_

---

## Awaiting an answer: 7

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `src/cube/pages/cube/pinned/ui/twitching-sheets.ts`:96 — unresolved — last: @vzakharov (human) 2026-12-29T09:00:26Z — "yes; can we start painting before we see it (eg just as we s…" → [↓](#t01)
- **T02** `src/cube/pages/cube/pinned/lib/lamps.ts`:18 — unresolved — last: @vzakharov (human) 2026-12-29T09:01:12Z — "ok" → [↓](#t02)
- **T03** `docs/remove-before-merging/cube-drawn-beings-jwawb1/squash-message.md`:30 — unresolved — last: @vzakharov (human) 2026-12-29T09:03:23Z — "in what sense "writes off"? I'd expect to return smth that w…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:04:16Z — "aren't we разжёвываем the exact mechanics too much, is this…" → [↓](#t04)
- **T05** `src/cube-backend/app/live/migrations/0013_moved-drawings-again.sql`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:06:36Z — "are we counting the drawings hung on prod, or are there none…" → [↓](#t05)
- **T06** `src/cube-backend/app/live/tending.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:07:42Z — "hm, to be clear, are we doing all the twitchings, bulgings,…" → [↓](#t06)
- **T07** `src/cube/entities/world/wall/model/door.ts`:281 — unresolved — last: @vzakharov (human) 2026-12-29T09:10:38Z — "is this DRY vs what we use to paint glyphs on the map?" → [↓](#t07)

---

## Body

## Summary

Part II of the cube's restrooms, its first half: each restroom gets nights of its own, and what is drawn on a pinned sheet twitches and cries through them. It does not get out yet. The rest, a runbook by which a Claude session makes a creature of each drawing, is on the shelf in [`docs/drawn-creatures/plan.md`](https://github.com/vzakharov/vovazakharov.com/blob/claude/cube-drawn-beings-jwawb1/docs/drawn-creatures/plan.md), and `/shelve take drawn-creatures` picks it up again.

- **Every restroom has a clock that runs 10 to 32 times too fast**, at its own rate and from its own hour, with looks of its own: round, square or digital, its case, dial, marks and hands rolled. A dial has twelve hours and says nothing of day or night. Some clocks run backwards, none on floor 1 and every other one on floor 66.
- **A pinned drawing cries out as its evening comes**, from two hours before nightfall by that clock, 2.5 to 7.5 seconds at a time, more and more often, and all night. The voice has not settled whose it is: each cry is synthesized anew, out of a throat whose size, pitch, vowel and faults keep changing, at times with several more pairs of vocal folds joining in. It comes through paper, so it is dull, and it is heard through the shut door. Everybody there hears the same one.
- **While it cries, it strains.** Its lines jerk, the sheet is pushed out from behind, and the restroom's lamps sag and go out for a moment, each as hard as the voice sounds just then. Between cries everything is still. Painting a full sheet takes too long for a frame, so the frames of a cry are painted ahead in a worker.
- **A restroom may be behind any dead end, one in a hundred, on every floor.** The first four floors have none, the fifth has one, and about one room in 470 is one. Every restroom moves by this: a migration takes the drawings already pinned to the nearest new restroom of their floor, and no room anybody owns has become one.
- **A restroom's door has a small toilet on its number plate**, which you make out from a step or two away, and **the map marks every restroom whose door you have opened**.
- **A lipstick lies by one mirror in a hundred**, not by every seventh.
- **A drawing can be retired, hidden or redrawn with no deploy**, by a signed request to the server: `pnpm tend:drawing`, or the workflow `cube-drawing.yml`, which GitHub lets anybody start only once it is on `main`.
- **The privacy page says what becomes of a drawing**, before there is a creature.

## QA Checklist

- [ ] `clock` — walk into three restrooms: each has a clock that looks different and runs at its own speed, and a second player in the room sees the same time on it
- [ ] `backwards` — on a deep floor, look for a clock whose second hand goes the other way
- [ ] `finding` — walk floor 7 or 8 without a map until you meet a restroom: it takes long enough to be a find and not so long that you give up
- [ ] `door` — walk up to a restroom's door: the toilet on it can be made out from a step or two away and not from across the room, and it swings with the door
- [ ] `map` — open a restroom's door and look at the map: the room has a toilet on it, and a restroom you only walked past has none
- [ ] `cries` — stand by a pinned drawing as its clock nears eight in the evening: it cries out, more often towards the night, no two cries alike, dull, and fading as you walk off
- [ ] `strain` — watch it cry: the lines jerk, the paper bulges and the lamps falter with the voice, and all of it stops when the voice does
- [ ] `phone` — stand by a twitching drawing on a phone: walking and looking around stay smooth, a cry included
- [ ] `waiting` — pin a new drawing: it twitches and cries that night and does not get out, and its cubles stay reserved
- [ ] `moved` — on the preview, the drawings pinned before this branch hang in a restroom of the same floor
- [ ] `retire` — retire a drawing by the switch: in an open page it hangs still with no reload, and taking it back sets it twitching again
- [ ] `hide` — hide it: it is gone from the wall, and `GET /drawing` gives nothing for that restroom
- [ ] `redrawn` — put new strokes in: an open page shows them without a reload, and undoing it brings the player's own back
- [ ] `privacy` — read “What is public” on the privacy page: it says that a model looks at drawings, and what becomes of them

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `clock` | unit | ✅ | `restroom-time.test` for the hours, decor's `restroom.test` for every restroom having one; the looks are judged by eye |
| `backwards` | unit | ✅ | `restroom-time.test`: the oftener the deeper, through the same nights |
| `finding` | manual-only | — | One in a hundred is a number to be felt |
| `door` | unit | ✅ | `door-glyph.test`: on the outer face of every restroom's door and no other, swung or shut; from how far it reads is a matter of the eye |
| `map` | unit | ✅ | `restrooms.test` of the map: opened doors alone |
| `cries` | unit | ✅ | `cry.test` for when, `undecided.test` and `others.test` for how, `cries.test` for each being played once and following the player; whether it is ungodly is a matter of the ear |
| `strain` | unit | ✅ | `twitch.test`, `bulge.test` and `lamps.test`: each moves only while the voice sounds; how it looks is a matter of the eye |
| `phone` | manual-only | — | The container has no phone's GPU |
| `waiting` | unit | ✅ | Nothing gets out before there are creatures; reserving is Part I's test |
| `moved` | integration | ✅ | `moved-drawings-migration.test` |
| `retire` | integration | ✅ | `tending.test`, and `pnpm rehearse:drawing` on two open pages |
| `hide` | integration | ✅ | As above |
| `redrawn` | integration | ✅ | As above |
| `privacy` | manual-only | — | Copy, to be read |

https://claude.ai/code/session_01WLCYzyfd8GS7vxCnW7fANb

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-26T00:37:29Z — "Proposed squash body: ``` A drawing pinned in one of the cub…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-29T09:29:35Z — "<!-- finalize-attestation d91d4470f49a38cf4f95fd9db17c6f454c…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-26T00:37:29Z

[https://github.com/vzakharov/vovazakharov.com/pull/335#issuecomment-8080316067](https://github.com/vzakharov/vovazakharov.com/pull/335#issuecomment-8080316067)

Proposed squash body:

```
A drawing pinned in one of the cube's restrooms hung there and did
nothing, though the sheet promises that something in it wants out. Now
each restroom has nights of its own, and what is drawn cries through
them. It does not get out yet: the creatures, and the runbook by which
a Claude session makes one of each drawing, wait on the shelf in
docs/drawn-creatures.

Every restroom has a clock on its wall that runs 10 to 32 times too
fast, at its own rate, from its own hour and with looks of its own.
Some run backwards, the more often the deeper the floor. From two hours
before nightfall by that clock until dawn a pinned drawing cries in a
voice that has not settled whose it is: synthesized anew each time, out
of a throat that keeps changing, dulled by the paper, and the same for
everybody who hears it, through a shut door too. While it cries its
lines jerk, the sheet is pushed out from behind and the lamps falter.

Restrooms used to be found only in schools, pools, metros and their
like. Now one dead end in a hundred is one on every floor, and the
first four floors, being small, have none. A restroom's door has a
small toilet on its number plate, and the map shows every restroom
whose door you have opened. The server moves drawings already pinned to
the nearest restroom of their floor, and no room anybody owns has
become one. A lipstick lies by one mirror in a hundred, not in seven.

A pinned drawing can be retired, hidden or redrawn by a signed request,
from a script or a GitHub workflow, and open pages follow with no
deploy. Hiding one also writes off the cubles its player had reserved
for it. The privacy page says that a model looks at drawings and what
may become of them.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-29T09:29:35Z

[https://github.com/vzakharov/vovazakharov.com/pull/335#issuecomment-8180974522](https://github.com/vzakharov/vovazakharov.com/pull/335#issuecomment-8180974522)

<!-- finalize-attestation d91d4470f49a38cf4f95fd9db17c6f454c814184 -->

### Attestation

Verified fdac6d533d (`claude/cube-drawn-beings-jwawb1`) against `main` @ 82053d054a "feat(vova): name the cube's rooms by where they'd stand unbent (#342)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **not dispatched: the diff doesn't reach them**

d91d4470f4 only deletes this branch's working files on top (the squash proposal and the cost-ledger display copies), so it was not vetted again. The vet run: https://github.com/vzakharov/vovazakharov.com/actions/runs/52490308047. The mushroom meadow's slow tests were not in it; all that this branch changes of what they read is a new script name in `package.json`.

The live world's ledger was read on 29 December, before the merge. No drawing is pinned there, so migration 0013 has nothing to move, and none of the five rooms sold becomes a restroom. The three rooms the migration names are the preview's, whose drawings have moved already.

Seven of the operator's comments of 29 December have no answer yet. The operator asked for the merge first and for them to be handled after it, as a task of its own.

Left to a person, since no check here covers it: the QA checklist in the PR's description, above all how the clocks, the cries and a twitching sheet look and sound, and how smooth a phone stays beside one.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-28T23:39:34Z_

[https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6537921758](https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6537921758)

**/five-percent**: 1 proposal, 0 critical

<!-- five-percent: 89035bb0eb427a339a372fe440138c27f19427e5 -->

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T00:40:24Z_

[https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538364724](https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538364724)

**/five-percent**: 1 proposal, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 320f0fd287086b1bc19bcab94fa34f8030921d52 -->

<a id="r03"></a>

### R03 — Review by @vzakharov (human) — COMMENTED

_2026-12-29T01:57:26Z_

[https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538953444](https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538953444)

**/five-percent**: 1 proposal, 1 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 88ff9575b87da859607d60187d8bca30bb20f098 -->

_1 resolved thread omitted; re-run with `--include-resolved` to export it._

- **T01** `src/cube/pages/cube/pinned/ui/twitching-sheets.ts`:96 — unresolved — last: @vzakharov (human) 2026-12-29T09:00:26Z — "yes; can we start painting before we see it (eg just as we s…" → [↓](#t01)
- **T02** `src/cube/pages/cube/pinned/lib/lamps.ts`:18 — unresolved — last: @vzakharov (human) 2026-12-29T09:01:12Z — "ok" → [↓](#t02)
- **T03** `docs/remove-before-merging/cube-drawn-beings-jwawb1/squash-message.md`:30 — unresolved — last: @vzakharov (human) 2026-12-29T09:03:23Z — "in what sense "writes off"? I'd expect to return smth that w…" → [↓](#t03)
- **T04** `sites/vova/public/legal/privacy.md`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:04:16Z — "aren't we разжёвываем the exact mechanics too much, is this…" → [↓](#t04)
- **T05** `src/cube-backend/app/live/migrations/0013_moved-drawings-again.sql`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:06:36Z — "are we counting the drawings hung on prod, or are there none…" → [↓](#t05)
- **T06** `src/cube-backend/app/live/tending.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-29T09:07:42Z — "hm, to be clear, are we doing all the twitchings, bulgings,…" → [↓](#t06)
- **T07** `src/cube/entities/world/wall/model/door.ts`:281 — unresolved — last: @vzakharov (human) 2026-12-29T09:10:38Z — "is this DRY vs what we use to paint glyphs on the map?" → [↓](#t07)

<a id="t01"></a>

### `src/cube/pages/cube/pinned/ui/twitching-sheets.ts`:96 — unresolved

```diff
@@ -0,0 +1,117 @@
… 92 lines elided …
+    return hanging.map((sheet) => {
+      const { id, scenery, twitch } = sheet;
+      const kept = sheets.get(id) ?? {
+        still: paintSheet(sheet.sheet),
```

**@vzakharov (agent)** — 2026-12-28T23:39:34Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

A pinned drawing twitches without costing the game a frame, because its jerked pictures are painted in a worker. The first picture of the same sheet is still painted between two frames of the game, so a full sheet can freeze a phone for about a second just as its restroom comes into view.

**Proposal: paint the first picture in the worker too, and hang the sheet when it arrives.** The wall already works this way while the page is fetching what is drawn.

Cost: the spot on the wall is bare a moment longer, by up to a second or so for the fullest sheet. The first picture also has to go ahead of any twitching frames already waiting, since the worker paints in the order it is asked.

<details><summary>More</summary>

- `openSheets` calls `paintSheet(sheet.sheet)` for `still`. It is reached from `render()` in `cube-scene.ts` through `perform` and `mesh.pinned`, all in one go, so the frame waits for it.
- The plan puts painting a sheet at "from 84 ms to 1.3 s, by how full it is", and `paintSheet`'s own docstring says a long drawing "takes a second of a phone's thread".
- `main` paints a sheet on the page's thread as well, so the merge makes this no worse. What is new is the worker that could take it.
- A sheet's pictures are let go of once it is out of view, so walking back in paints the first one again.
- `pinnedAt` already leaves a sheet out while `drawingOf` answers null: "one the page has not got yet hangs once it has".
- `framesPainted` would have to wait for the first picture too, or `pnpm restroom:cube` would shoot a bare wall.

</details>

**@vzakharov (human)** — 2026-12-29T09:00:26Z

yes; can we start painting before we see it (eg just as we start opening the bathroom door)?

---

<a id="t02"></a>

### `src/cube/pages/cube/pinned/lib/lamps.ts`:18 — unresolved

```diff
@@ -0,0 +1,57 @@
… 8 lines elided …
+
+/** The share of their light a restroom's lamps lose to a cry that strains the most. */
+const SAGS = 0.4;
+/**
+ * How often they may go out besides, in seconds: once in each half of one, so
+ * that no second has more than three flashes in it, as many as are safe for
+ * whoever flashing light gives fits.
+ */
+const OUT_EVERY = 0.5;
```

**@vzakharov (agent)** — 2026-12-29T01:57:27Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

A crying drawing may put its restroom's lamps out at most three times a second, because faster flashing can give some people a seizure. But the lamps of about every fifth restroom also stutter by themselves, up to six times a second. So the limit doesn't hold even in the room it was written for.

**Proposal: put the limit on the stutter itself, so that no lamp in the cube flashes more than three times a second.** The stutter is one function shared by every floor, so it is one change.

Cost: faulty lamps get calmer on the 26 floor themes that have them, and that look is older than this PR. A smaller step is to stop only the restroom's own stutter while its drawing cries.

<details><summary>More</summary>

- `OUT_EVERY` in `lamps.ts` promises "that no second has more than three flashes in it, as many as are safe for whoever flashing light gives fits", and `lamps.test.ts` checks that of `lampsLeft` alone.
- The room's own stutter is `lampLevel` in `kit/lib/light.wgsl`. It rolls anew twelve times a second, and three rolls in ten drop a lit lamp from full to 0.15. `restroomLamps` gives it 0.22 of the restrooms, and `s.power`, which carries the cry, multiplies into the same light.
- I ran `lampLevel`'s hash over 200 stuttering rooms and 9,003 of their four-second fits. 78% of the fits have a second with more than three flashes in it, and the worst has six. A stuttering room is in a fit about a third of the time.
- `main` flashes this way already. What the merge adds is the cry's own outages on top, and a comment that calls the result safe.
- 26 of the 41 themes set a `stutter` above 0. Rolling at most one dip in each half second, as `lampsLeft` does, would keep them irregular and the same for everybody.
- The smaller step has the shader skip the stutter in the one restroom `uniforms.lamps` names. That makes the limit true there, and leaves the other floors as they are.

</details>

**@vzakharov (agent)** — 2026-12-29T02:00:21Z

The smaller step is in f2a8dd665bb7a66a3a9764dd1b76082aa70418f9: a restroom with a drawing up has no stutter of its own, between cries as well as during them, so the limit of three flashes a second holds in the room it was written for.

The larger one, the same limit on the stutter of every floor, stays open: it changes a look that is older than this PR, so it is the operator's to decide.

**@vzakharov (human)** — 2026-12-29T09:01:12Z

ok

---

<a id="t03"></a>

### `docs/remove-before-merging/cube-drawn-beings-jwawb1/squash-message.md`:30 — unresolved

```diff
@@ -0,0 +1,39 @@
… 26 lines elided …
+
+A pinned drawing can be retired, hidden or redrawn by a signed request,
+from a script or a GitHub workflow, and open pages follow with no
+deploy. Hiding one also writes off the cubles its player had reserved
```

**@vzakharov (human)** — 2026-12-29T09:03:23Z

in what sense "writes off"? I'd expect to return smth that wasn't used, no?

---

<a id="t04"></a>

### `sites/vova/public/legal/privacy.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T09:04:16Z

aren't we разжёвываем the exact mechanics too much, is this the way privacy policies are commonly phrased?

---

<a id="t05"></a>

### `src/cube-backend/app/live/migrations/0013_moved-drawings-again.sql`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T09:06:36Z

are we counting the drawings hung on prod, or are there none?

---

<a id="t06"></a>

### `src/cube-backend/app/live/tending.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-29T09:07:42Z

hm, to be clear, are we doing all the twitchings, bulgings, and screamings of the drawing on the server? why?

---

<a id="t07"></a>

### `src/cube/entities/world/wall/model/door.ts`:281 — unresolved

```diff
@@ -218,7 +260,28 @@ export function doorLeaf(wall: DoorWall, leaf: Leaf): Quad[] {
       surface,
       tint,
     );
+  /** The `GLYPH` on the number plate of the face of `sign`. */
+  const glyph = (sign: -1 | 1): Quad[] => {
+    const normal = run(-sign * out[1], sign * out[0], 0);
+    const right = times(cross3(run(0, 0, 1), normal), METRE);
+    const [low, high] = PLATE_UP;
+    const middle = point(wide / 2, sign * (half + 0.0016), (low + high) / 2);
+    const corner = ([across, up]: Corner): Vec3 =>
+      plus(middle, plus(times(right, across), times(r, up)));
+    const { n, x, y } = wall;
+    return Object.values(GLYPH).map(
+      ([a, b, c, d]): Quad => ({
+        corners: [corner(a), corner(b), corner(c), corner(d)],
+        normal,
+        room: { n, x, y },
+        surface: 'paper',
+        paint: GLYPH_INK,
+      }),
+    );
+  };
```

**@vzakharov (human)** — 2026-12-29T09:10:38Z

is this DRY vs what we use to paint glyphs on the map?

---

## Timeline (status, references, and other events)

- **2026-12-28T19:28:37Z** @vzakharov cross-referenced this pull request from [#344 refactor: cut every folder masd:clusters let through, and drop its list](https://github.com/vzakharov/vovazakharov.com/pull/344).
- **2026-12-28T23:39:34Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6537921758.
- **2026-12-29T00:31:47Z** @vzakharov renamed from «feat(vova): let what is drawn in the cube's restrooms crawl out» to «feat(vova): give the cube's restrooms nights, and their drawings a voice».
- **2026-12-29T00:40:24Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538364724.
- **2026-12-29T01:57:26Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6538953444.
- **2026-12-29T09:17:10Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/335#pullrequestreview-6542485698.
- **2026-12-29T09:28:53Z** @vzakharov marked this pull request ready for review.
- **2026-12-29T09:30:04Z** @vzakharov merged this pull request.
- **2026-12-29T09:30:04Z** @vzakharov closed this pull request.
