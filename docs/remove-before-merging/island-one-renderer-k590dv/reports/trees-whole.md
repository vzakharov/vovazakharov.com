# trees-whole — trees and crowns whole or absent, crowns on trunks

Branch `claude/island-trees-whole`. Frames are under
`docs/remove-before-merging/frames/trees-whole/`. Poses are world 1, real look,
1280×800, given as `lat,lon,height,heading,look`. The beach pose is
`beach0:17.98970,21.52376,90.5,77.8,14.9`, stepping to `beach25` and `beach50`
(17.98975,21.52400 and 17.98980,21.52424). The islet pose is
`islet150:17.99000,21.52520`, at the same height, heading and look.

| #   | Defect                          | Verdict         | Fix       | Pair                          |
| --- | ------------------------------- | --------------- | --------- | ----------------------------- |
| 1   | Near trees drawn shrunk         | fixed           | ed556758c | `beach*` (8d4c0447c)          |
| 2   | Far crowns grown in; hand-over  | fixed           | 60bf27e4c | `crowns-*` (22b3da1b0)        |
| 3   | Crowns over the islet and water | fixed, residual | e6b121bf0 | `hover-*`, `bend-*`           |
| 4   | Walks: coast, forest; cost      | checked         | —         | `walk-coast*`, `walk-forest*` |

## 1. Near trees whole or gone

A tree going out of its tier shrank into its foot over the last 10% of its
distance (`1 − smoothstep(0.9·goneAt, goneAt, away)`), so the islet's trees
stood at half size. ed556758c makes it a step: a tree is drawn at its own size
up to its own `goneAt` and folded to nothing past it. The tier still thins out
gradually, because each tree's `goneAt` falls at its own share of the band.
`beach25-islet-compare` shows the islet's trees whole.

## 2. Far crowns and the hand-over

The canopy grew its crowns in from 170 m, each over 45 m, with its own start
spread over 110 m. So every crown between 170 and 325 m was drawn below its
size. 60bf27e4c removes the growing. A crown now stands whole wherever a tree
of the nearest tier would be gone, and is absent nearer. Both bands are tied to
one quantity, `treeGoneAt(reach, share)` in `tree-constants.ts`:

- Tier 0 reaches 305 m (`tierReach(0)`: 8 cells of 38.2 m) and thins from
  `THINS_FROM` = 0.65 of that. Its trees therefore leave between 198 and 305 m.
- The canopy's crowns arrive over the same 198–305 m band. Each one's distance
  is read at its own middle, so a crown is never cut across.
- At any distance in that band, the share of trees still drawn and the share of
  crowns already standing add to one. Below 198 m only trees are drawn; past
  305 m only crowns. That leaves no bald ring and no doubled one.

`crowns-beach50-compare` is the pair. The coast and forest walks (§ 4) show no
ring at either height.

## 3. Crowns hanging over the islet and the sea

**Ruled out: the canopy's cover gate.** Painting the gates
(`debug-crown-gates`) shows the hanging crowns pass them where they
legitimately stand.

**Cause:** the ray walk under the shell runs on the plane of the shell's
triangle. A grazing ray strays 40 m and more sideways along that plane
(`debug-crown-sideways`, `debug-crown-sideways-islet150`). The ground bends
away under it, so a crown found far along the walk hangs in the air past a
crest, or stands past the shore over water.

- **Superseded:** a fixed 20 m sideways bound (f8cf03358) cured the islet but
  stripped the far coast bald.
- **Kept:** e6b121bf0 bounds the walk by how far the ground can fall away from
  the plane. That is half the land normal's turn per metre, times the sideways
  metres squared, and the walk stops before it passes `SAGS_AT_MOST` = 1.5 m.
  A shore check also discards a crown whose ground, read off the triangle's own
  slope, lies under 0.5 m. The coast keeps its crowns; the islet loses its
  hanging ones (`bend-*`, `bend-beach0-three`).
- **Residual:** a few crown specks over the islet's crest remain at beach0.
  The coast's canopy is somewhat thinner from a low eye than before the bound.

## 4. Walks and cost

- **Coast**, from 450 m: `coast0:17.98970,21.52376,450,50,25`, stepping about
  20 m along the heading. No tree changes size, and there is no ring.
- **Forest**, at eye height 25 m: `forest0:17.99836,21.53461,25,50,8`, stepping
  about 25 m. Trees arrive and leave whole, and the ridge stays wooded across
  the hand-over.
- **Cost:** no extra meshes are drawn. Draw counts are unchanged across the
  pairs (716/711/704 at the beach walk). Frame times stay at 3–11 ms on the
  software rasterizer, within its noise.
- **Not checked:** the second run's closing regression poses are not recorded
  anywhere in the tree, so the beach and islet poses stood in for them.

## What I need changed outside my files

Nothing.
