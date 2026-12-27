# PR #339: feat(vova): lay the cube's floors by the Bent maze

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/339
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/clever-feynman-2p34i0
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-27T09:48:23Z
- **Updated:** 2026-12-27T13:13:31Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 3

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `src/cube/entities/world/config/world.json`:3 — unresolved — last: @vzakharov (human) 2026-12-27T11:43:25Z — "> so everyone else sees them stroll through wall We’ll embra…" → [↓](#t01)
- **T02** `docs/remove-before-merging/clever-feynman-2p34i0/squash-message.md`:6 — unresolved — last: @vzakharov (human) 2026-12-27T11:45:03Z — "We talk about “bent maze” as if a reader would have any idea…" → [↓](#t02)
- **T03** `src/cube-board/app/config/cube/maze.yaml`:1 — unresolved — last: @vzakharov (human) 2026-12-27T11:50:22Z — "I’d like to also see some of the variants we considered and…" → [↓](#t03)

---

## Body

## Summary

- Every floor of the cube is laid by the **Bent** maze in place of squares cut in four, whose straight borders showed on the map: regions inside bigger regions, borders bent at every size. Each floor is one connected maze without a loop, by proof (the argument opens `maze-lens.ts`), and every wall is still told from its own place alone, down to floor 66.
- The maze is picked by one field, `maze` in `world.json`: **2568062**, laid together with the world's own number. Reseeding is changing that number; drawing a new world with `plant.ts` voids the pick, and it says so.
- Floors 1 to 5 keep their logic: floor 2 as it is, floor 3's hole three steps round one corner. Floor 6's two portals stand on adjacent walls of one room in the bottom left quarter, the plaque beside the signed one.
- Portals stand one to a 4×4 tile of rooms, and the beings find their way region by region, then room by room.
- A worker lays the rooms ahead of the walker and past the portals near them, so a step costs the page under a millisecond where a fresh region costs tens.
- A player's map outlives the maze: the path walked runs through the new walls, and only doors and portals that still stand are drawn.
- `mulberry32` moves from the mushrooms to `kernel`, which is most of the files touched.
- The cube board gains a zone on the maze: squares against Bent, the borders, the proof, and floor 6's corner of portals.

Walls are checked against the page the maze was picked on: 237,226 of them for each of three seeds, and 54 portals on floors 6, 7, 20 and 66, none different.

**Not to be merged before Vova has walked it on the preview.** Merging changes every room of the live cube.

## QA Checklist

- [ ] `floors-2-5` — Walk floors 2 to 5: floor 2 as before, floor 3's hole three steps round one corner, no straight border across the map of floors 4 and 5
- [ ] `floor-6` — From the landing of floor 6, find the plaque in the bottom left quarter: the signed portal beside it, the second portal on the next wall of the same room
- [ ] `through-portal` — Open a portal, look at the far rooms, walk through and back
- [ ] `walk-smooth` — On a phone, walk a floor from 10 down and step out of a portal: no hitch as new rooms come into view
- [ ] `stuck` — Walk floor 7 without the map: leaving a region takes finding its gate or a door
- [ ] `chase` — Get chased by a revenant on a floor from 6 down, through doors and a portal
- [ ] `old-map` — Open the map in a browser that walked the old maze: the old path is there, running through the new walls, with no door drawn where none stands
- [ ] `whole-map` — Reload on a floor walked at length and open its whole map: the walls fill in within a second or two, with no freeze

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `floors-2-5` | unit | ✅ | `planted-maze.test` holds floors 2 and 3 to the pick; the look of the map is for a person |
| `floor-6` | unit | ✅ | `planted-maze.test`, `hint.test` |
| `through-portal` | unit | ✅ | `portals.test`, `portal.test`; shot by `portal:cube` |
| `walk-smooth` | manual-only | — | a person's phone; `told-walls.test` and `squares-about.test` hold the answers, not the feel |
| `stuck` | manual-only | — | how hard a floor feels |
| `chase` | unit | ✅ | `route.test`, `homing.test`; the feel is for a person |
| `old-map` | manual-only | — | needs a browser holding an old map |
| `whole-map` | manual-only | — | the canvas is drawn by no test |

https://claude.ai/code/session_016Z4TKm2r244mcLr1J3HNRP

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-27T11:03:34Z — "Proposed squash body: ``` The cube's floors were cut into sq…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-27T11:03:34Z

[https://github.com/vzakharov/vovazakharov.com/pull/339#issuecomment-8118769088](https://github.com/vzakharov/vovazakharov.com/pull/339#issuecomment-8118769088)

Proposed squash body:

```
The cube's floors were cut into squares of 2^n rooms, and the straight
borders between them showed on any map walked for long enough. The
Bent maze keeps what made a floor hard, a region inside a bigger region
with few ways out of each, and bends the borders at every size.

Every wall is still told from its own place and two numbers alone,
down to floor 66. A room is put on a grid of 16x16 cells through a run
of shears whose stretch is bounded, so neighbouring cells always touch
and every floor is one connected maze without a loop: proven, not
sampled. Portals stand at most one to a 4x4 tile, and the beings find
their way by cells first, then by rooms.

The maze is one number beside the world's seed in world.json. 2568062
was picked for floor 2 staying as it was, floor 3's hole just round the
corner from the landing, floor 6's two portals sharing a corner, and
floor 7 taking a detour to leave. Tests hold it to these. Drawing a new
world resets the number, since the pick means nothing there.

A region takes tens of milliseconds to lay, so a worker lays the rooms
ahead of the walker and past the portals near them. A player's map
outlives the change: the path walked in the old maze runs through the
walls of the new one, and only doors that still stand are drawn. Rooms
bought before it are kept in the ledger at the places they were bought.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-27T10:57:40Z_

[https://github.com/vzakharov/vovazakharov.com/pull/339#pullrequestreview-6520831884](https://github.com/vzakharov/vovazakharov.com/pull/339#pullrequestreview-6520831884)

**/five-percent**: 1 proposal, 0 critical

---
_Generated by [Claude Code](https://claude.ai/code)_

<!-- five-percent: 16e6961e8212054031cd49231554af93336806be -->

- **T01** `src/cube/entities/world/config/world.json`:3 — unresolved — last: @vzakharov (human) 2026-12-27T11:43:25Z — "> so everyone else sees them stroll through wall We’ll embra…" → [↓](#t01)
- **T02** `docs/remove-before-merging/clever-feynman-2p34i0/squash-message.md`:6 — unresolved — last: @vzakharov (human) 2026-12-27T11:45:03Z — "We talk about “bent maze” as if a reader would have any idea…" → [↓](#t02)
- **T03** `src/cube-board/app/config/cube/maze.yaml`:1 — unresolved — last: @vzakharov (human) 2026-12-27T11:50:22Z — "I’d like to also see some of the variants we considered and…" → [↓](#t03)

<a id="t01"></a>

### `src/cube/entities/world/config/world.json`:3 — unresolved

```diff
@@ -1,5 +1,6 @@
 {
   "seed": "13628364118019185653",
+  "maze": 2568062,
```

**@vzakharov (agent)** — 2026-12-27T10:57:40Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Reseeding is now one number, but a tab that was already open never hears that it changed. Whoever sits in that tab goes on walking the old maze, so everyone else sees them stroll through walls, and a mannequin that chases them comes through theirs.

**Proposal: have the server tell every page its maze number as the page connects.** A page with another number reloads itself, and its URL brings the player back to the same room.

Cost: one new message, plus a guard so that a page doesn't reload in circles, because a deploy updates the server some minutes before the site. It does nothing for tabs open when this PR merges, since those run code from before it: it pays off from the first reseed after that.

<details><summary>More</summary>

- The change takes it as given that a page and the server hold the same maze. Both read it from the `world.json` they were built with: the page in `features/player/body/model/walls.ts`, the server in `cube-backend/app/live/floor.ts`.
- No message in `NEWS` (`shared/backend-protocol/world.ts`) names the seed or the maze, and nothing on the cube's page reloads it after a deploy.
- `welcome` won't do as the carrier: `cube-backend/app/live/world.ts` sends it to signed-in players only.
- In `deploy.yml`, `build-vova` waits for `deploy-cube-worker`, so for a while even a freshly loaded page has the older maze. Hence the guard: reload once for a given number, then wait.
- `src/cube/CLAUDE.md` asks that “nothing depends on when the page opened”. The gap is older than this PR, but until now the maze had no number meant to be changed.

</details>

**@vzakharov (human)** — 2026-12-27T11:43:25Z

> so everyone else sees them stroll through wall

We’ll embrace the bugfeature:)

> and a mannequin that chases them comes through theirs

How’s that? Doesn’t the mannequin use the server map?

---

<a id="t02"></a>

### `docs/remove-before-merging/clever-feynman-2p34i0/squash-message.md`:6 — unresolved

```diff
@@ -0,0 +1,33 @@
… 2 lines elided …
+```
+The cube's floors were cut into squares of 2^n rooms, and the straight
+borders between them showed on any map walked for long enough. The
+Bent maze keeps what made a floor hard, a region inside a bigger region
```

**@vzakharov (human)** — 2026-12-27T11:45:03Z

We talk about “bent maze” as if a reader would have any idea about what it means (knowledge fallacy)

---

<a id="t03"></a>

### `src/cube-board/app/config/cube/maze.yaml`:1 — unresolved

**@vzakharov (human)** — 2026-12-27T11:50:22Z

I’d like to also see some of the variants we considered and discarded (growing regions, southward waterfalls, etc.)

---

## Timeline (status, references, and other events)

- **2026-12-27T10:57:40Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/339#pullrequestreview-6520831884.
- **2026-12-27T13:13:31Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/339#pullrequestreview-6521055158.
