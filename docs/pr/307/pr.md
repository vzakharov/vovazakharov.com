# PR #307: feat(vova): island ground, clouds, reflections and Codex cost imports

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/307
- **Author:** @vzakharov (human)
- **Base ← Head:** main ← codex/island-water
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-15T11:35:34Z
- **Updated:** 2026-12-15T14:16:53Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 7

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `src/island/shared/frame/stage.ts`:289 — unresolved — last: @vzakharov (human) 2026-12-15T14:16:43Z — "same here" → [↓](#t01)
- **T02** `src/island/pages/island/ui/real/clouds/clouds-march.wgsl`:206 — unresolved — last: @vzakharov (human) 2026-12-15T14:14:15Z — "i can't judge but see if relevant" → [↓](#t02)
- **T03** `.claude/costs/lib/ledger_branch.py`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:06:43Z — "Codex made some changes to how we count costs, I want you to…" → [↓](#t03)
- **T04** `docs/island/reports/coast-ascent.md`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:09:39Z — "is this (and the other one) needed to keep post-merge?" → [↓](#t04)
- **T05** `src/island-board/app/config/island/ascent-10500km.webp`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:11:27Z — "this looks great in comparison btw, worth a place in the boa…" → [↓](#t05)
- **R01** review by @vzakharov (human) — 2026-12-15T12:27:04Z → [↓](#r01)
- **C01** @vzakharov (human) — 2026-12-15T11:36:05Z — "Proposed squash body: ``` The WebGPU look cut off ground det…" → [↓](#c01)

---

## Body

## Summary

- Restore the six terrain scales that the combined island renderer skipped even at walking height. Sand, turf and bare ground now catch light differently in WebGPU look 4. The default stays the same.
- Give neighbouring clouds a shared base in damp air. The distant view uses the same bank thickness to estimate how much light gets through. [Nine pairs from the coast to orbit](https://github.com/vzakharov/vovazakharov.com/blob/codex/island-water/docs/island/reports/coast-ascent.md) compare the previous preview with this change. Cache the two cloud shadow maps independently so turning the camera can reuse them.
- Reflect nearby land, trees and sky in the water. The [seven comparisons on the island board](https://github.com/vzakharov/vovazakharov.com/blob/codex/island-water/docs/island/reports/ground-to-orbit.md) show the remaining globe line, sharp streaks near glare and the limits of screen-space reflections. The software captures use reduced shadow maps. Target hardware timing is open.
- Accept [hand-fed Codex usage](https://github.com/vzakharov/vovazakharov.com/blob/codex/island-water/.claude/costs/CLAUDE.md#import-a-codex-session) in the existing cost ledger. Preview the API estimate by default. Only `--append` publishes a row. A longer export updates the same thread.

![The same coast before on the left and after on the right](https://github.com/vzakharov/vovazakharov.com/blob/codex/island-water/src/island-board/app/config/island/fourth-coast.webp?raw=true)

## QA Checklist

- [ ] `ground` — Select look 4 on /island and descend to the inlet. Check that grass, bare soil and wet sand stay put as the camera moves. Check the dunes and alpine views in world 0.
- [ ] `clouds` — Compare the orbit, high orbit and globe shots at widths of 1280 and 2000. Look for varied groups, open stretches of sky and any surviving rows or weave.
- [ ] `bank` — Pan along a wooded bank near water level. Check the streaks beside the glare and how reflections fade as trees leave the view.
- [ ] `dusk` — Return to the moonlit islets and hillside. Compare the horizon, silhouette and path of moonlight with the saved frames.
- [ ] `descent` — Fly from orbit through the cloud layer toward the shore on an M2 Pro. Record frame times at the same viewport and look for jumps in cloud cover. Check allocations across resizes and look switches.
- [ ] `board` — Build the island board. Check the seven pairs in Ground to orbit and the nine in The climb from the coast below it. Follow the bank to the right of the island from 45 to 480 km and check the captions and before/after order.
- [ ] `ledger` — In a disposable repository preview a usage export, append it twice and extend it. Check the one updated row, cached input, reasoning and cost. Verify that the row contains no chat text.

| Item | Automatable | Covered? | Notes |
|---|---|---|---|
| `ground` | manual-only | — | Compare how the materials read under changing light and distance. |
| `clouds` | e2e | ❌ | Compare spacing of repeated peaks in cloud coverage at matched poses and two widths. |
| `bank` | manual-only | — | Judge the reflection in motion, including objects leaving the view. |
| `dusk` | manual-only | — | Compare the character of the two saved scenes. |
| `descent` | e2e | ❌ | Replay a fixed flight on the target hardware and compare frame times. |
| `board` | manual-only | — | Check the layout against the rest of the board. |
| `ledger` | integration | ✅ | `.claude/costs/test_import_codex.py` exercises usage accounting and a local bare remote. |

_Prepared with OpenAI Codex._

---

## Comments

- **C01** @vzakharov (human) — 2026-12-15T11:36:05Z — "Proposed squash body: ``` The WebGPU look cut off ground det…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (human) on 2026-12-15T11:36:05Z

[https://github.com/vzakharov/vovazakharov.com/pull/307#issuecomment-7733514975](https://github.com/vzakharov/vovazakharov.com/pull/307#issuecomment-7733514975)

Proposed squash body:

```
The WebGPU look cut off ground detail at 1,475 metres even underfoot.
It now picks the scale by pixel size, so sunlight brings out the
texture of sand, rock and grass as the eye descends.

Cloud towers share a base in damp air. Its thickness sets how much
light gets through from orbit. Turning the camera can reuse both
cloud shadow maps. Ripples break up reflections of the wooded shore.
The island board compares seven scenes and follows the clouds from
the same stretch of coast at nine heights.

The cost ledger accepts manual Codex usage exports. It prices new
tokens in each snapshot and updates one row per thread on request.

Co-authored-by: OpenAI Codex <codex@openai.com>
```

---

_Generated by [OpenAI Codex](https://openai.com/codex/)_

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-15T12:27:04Z_

[https://github.com/vzakharov/vovazakharov.com/pull/307#pullrequestreview-6350998615](https://github.com/vzakharov/vovazakharov.com/pull/307#pullrequestreview-6350998615)

**/five-percent** · Two proposals, both critical.

---
_Generated by [OpenAI Codex](https://openai.com/codex/)_
<!-- five-percent: 0ed839c0519a3dab62ee0e949fce90d0d5bd82b2 -->

- **T01** `src/island/shared/frame/stage.ts`:289 — unresolved — last: @vzakharov (human) 2026-12-15T14:16:43Z — "same here" → [↓](#t01)
- **T02** `src/island/pages/island/ui/real/clouds/clouds-march.wgsl`:206 — unresolved — last: @vzakharov (human) 2026-12-15T14:14:15Z — "i can't judge but see if relevant" → [↓](#t02)
- **T03** `.claude/costs/lib/ledger_branch.py`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:06:43Z — "Codex made some changes to how we count costs, I want you to…" → [↓](#t03)
- **T04** `docs/island/reports/coast-ascent.md`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:09:39Z — "is this (and the other one) needed to keep post-merge?" → [↓](#t04)
- **T05** `src/island-board/app/config/island/ascent-10500km.webp`:1 — unresolved — last: @vzakharov (human) 2026-12-15T14:11:27Z — "this looks great in comparison btw, worth a place in the boa…" → [↓](#t05)

<a id="t01"></a>

### `src/island/shared/frame/stage.ts`:289 — unresolved

```diff
@@ -270,20 +282,22 @@ export async function startStage(
… 14 lines elided …
+      counts.uploads += 1;
+      counts.uploadBytes += FRAME_BLOCK_BYTES;
+      const { views, colour, depth } = targetsFor(canvas.width, canvas.height);
+      if (view.height < REFLECT_BELOW && waters.length > 0) {
```

**@vzakharov (human)** — 2026-12-15T12:27:04Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

Reflection capture stops at 400 m above sea level. A camera skimming a mountain lake can lose the reflection of the entire shore.

**Gate capture by the distance to nearby water.** Keep clouds in front of water when the eye passes through the deck.

This adds a visibility check and more captures at altitude.

<details><summary>Where to check</summary>

World 1 has 204 lake cells and 822 river stations at or above the cutoff. The same sea-level height also drives the fade in `reflectedLight`.

</details>

---
_Generated by [OpenAI Codex](https://openai.com/codex/)_

**@vzakharov (human)** — 2026-12-15T14:16:43Z

same here

---

<a id="t02"></a>

### `src/island/pages/island/ui/real/clouds/clouds-march.wgsl`:206 — unresolved

```diff
@@ -196,6 +197,92 @@ fn marchDeck(dir: vec3f, span: vec2f, jitter: f32) -> Clouded {
… 6 lines elided …
+
+/// Fixed steps through a layer thinner than a pixel leave rings below
+/// the eye. Use the whole column's optical depth at that scale.
+fn distantDeck(dir: vec3f, span: vec2f, cosine: f32) -> Clouded {
… 5 lines elided …
```

**@vzakharov (human)** — 2026-12-15T12:27:04Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

Every distant column uses a height of 2,200 m for depth. That can put clouds on the wrong side of mountain peaks and lose high clouds at the planet's rim.

**Refine the ray intersection using the local weather layer.** Use the first sample to estimate cloud height and update the depth at that height.

This adds another intersection calculation and may require a second weather lookup.

<details><summary>Where to check</summary>

The weather includes decks topping out at 1,600 m and towers reaching 11,000 m. In `distantDeck` the local height affects lighting, while the initial crossing supplies the depth.

</details>

---
_Generated by [OpenAI Codex](https://openai.com/codex/)_

**@vzakharov (human)** — 2026-12-15T14:14:15Z

i can't judge but see if relevant

---

<a id="t03"></a>

### `.claude/costs/lib/ledger_branch.py`:1 — unresolved

**@vzakharov (human)** — 2026-12-15T14:06:43Z

Codex made some changes to how we count costs, I want you to take a look at it and make sure none of this messes with our standard flow. Also probably need a record in divergence.md

---

<a id="t04"></a>

### `docs/island/reports/coast-ascent.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-15T14:09:39Z

is this (and the other one) needed to keep post-merge?

---

<a id="t05"></a>

### `src/island-board/app/config/island/ascent-10500km.webp`:1 — unresolved

**@vzakharov (human)** — 2026-12-15T14:11:27Z

this looks great in comparison btw, worth a place in the board if not already

---

## Timeline (status, references, and other events)

- **2026-12-15T12:27:04Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/307#pullrequestreview-6350998615.
- **2026-12-15T12:28:55Z** @vzakharov renamed from «feat(vova): island ground detail, cloud fields and water reflections» to «feat(vova): island ground, clouds, reflections and Codex cost imports».
- **2026-12-15T14:16:53Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/307#pullrequestreview-6352658997.
