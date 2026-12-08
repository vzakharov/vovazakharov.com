# Brief: trees that keep their size, and crowns that stand on something

Branch `claude/island-trees-whole`, package name `trees-whole`. Read `common.md` beside this file first (the board keeper is now `session_01MZoAKACp9iVNFdYznKArs8`), then `src/island/pages/island/ui/real/trees/` whole — `tree-place.wgsl`, `tree-near.wgsl`, `canopy.wgsl`, `trees-layer.ts`, `canopy-layer.ts`, `tree-blocks-held.ts` — and `src/island/pages/island/ui/tree-nodes.ts`, the three.js look's answer to the same defect.

## The defects, in the operator's words and order

1. "The trees grow like mushrooms (as in literally they change height) when moving forward — we had the same problem with three.js trees at first, so you can look up how we fixed it there." Two crops of one beach a few metres of walking apart show the same palms a third taller in the second.
2. Seen in the same screenshots, not yet named by the operator: crowns with no trunk hang in the air over a small island some 300 m off, a visible gap of ground under them, and crowns lie over the water beside a shore (`op-dusk` below, by day: the islet at the frame's middle, and the shallows left of the near beach).

## The cause of 1, read from the code

`tree-place.wgsl` `placeTree`: `placed.shown = 1.0 - smoothstep(goneAt * 0.9, goneAt, placed.away)`, and `treePoint` multiplies the whole tree by `shown` ("A tree going sinks into its own foot"). So over the last tenth of its own distance — tens of metres of walking at a far tier — every tree is drawn at every size from nothing to its own. The three.js look had this and cured it: `tree-nodes.ts` `shown = step(away, foot.w)`, under the rule its doc states — "a tier thins out tree by tree, and no tree is ever drawn at another size than its own". The trees already go one by one, each at a distance of its own (`TREE_THINS_FROM`, `instance.foot.w`), so whole-or-gone is a one-line change here.

The same defect a second time, in `canopy.wgsl` `crownAt`: `grown` eases a far crown from nothing to whole over `GROWS_IN = 45` m of distance and scales both `top` and `wide` by it. A crown's size must not read `stand.away` at all.

## What is asked

- **No tree and no crown is drawn at a size other than its own, at any distance.** A tree is whole or absent. First choice is the three.js look's: `step`. If a whole tree appearing reads worse than you can accept on a frame pair, the one alternative allowed is a tree at its full size whose _coverage_ fades (the fragment already returns coverage as alpha; check how the pipeline resolves it before relying on it) — never its size. Say which you chose and show why.
- **The hand-over between the near meshes and the far canopy has no ring where both or neither stand.** Today the meshes thin between 65% and 100% of a tier's reach (`tierReach`, `TREE_THINS_FROM`) and the crowns stand from `GROWS_FROM = 170` m over `GROWS_OVER = 110` m. Read which tier's reach meets that band and state the numbers in your first report; tie the two to one quantity if they are two that merely coincide.
- **Defect 2: a crown the eye can see under stands on a trunk or is not drawn.** `canopySeen` already says "A crown here has no trunk, so one standing alone hangs in the air: only forest thick enough for crowns to touch is drawn", and the frame shows crowns hanging all the same from a low eye (90 m up, 17° down). Hypotheses to test with a paint, in this order: the cover gate (`smoothstep(0.35, 0.6, in.cover)`) passes thin stands on small islands; `steep` lets the walk start at so shallow an angle that the crowns found are a shell-height off their ground; the shell's `level < 0.5` discard misses the triangles spanning a shore because `level` is interpolated. A dark trunk-and-shade under the crowns, a lower gate from low eyes, or the near meshes reaching farther are all open to you; a hovering crown is not.

## Yours, and not yours

Yours: everything under `real/trees/`, `real/slots/trees.ts`, and `model/tree-blocks.ts` where the real look alone reads it. Not yours: the three.js look (`ui/tree-*.ts`, read-only, it is the reference), `model/tree-placing.ts`'s tiers (both looks read them), the land's shaders, anything under `real/clouds/`, `real/sea/`, `real/rivers/`, `shared/frame/`.

## How it is measured

- `op-dusk` by day: `--shot beach:17.98970,21.52376,90.5,77.8,14.9` and the same view from 25 m and 50 m further along its heading (heading 77.8°: +0.00005° of latitude and +0.00024° of longitude per 25 m). The same trees named in all three frames, their height in metres from pixels × distance: equal within a pixel after, a third apart before.
- One pose inside a forest at eye height walking 25 m, and one at 300–600 m above a forested coast, each as a three-frame walk: no tree changes size; the ring where meshes hand over to crowns is found in a frame and shows neither a bald band nor a doubled one.
- The islet of `op-dusk`: no crown with air under it; no crown over water.
- Cost: the HUD's frame time is not yours to worsen. If the cure draws more meshes, give the count of instances drawn before and after at the three poses.
- A test where a pure function carries the rule (if any of the placement moves to TypeScript); otherwise the pairs are the evidence.

Every frame goes to the board keeper as a before/after pair with its pose. Report at `../reports/trees-whole.md`; first message to the lead within the hour with the one-line fix of 1 pushed, its pair, and the hand-over numbers.
