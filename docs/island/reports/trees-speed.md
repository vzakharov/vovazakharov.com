# trees-speed — what the trees cost a frame, and what was cut

Branch `claude/island-trees-speed`, final. Frames are under
`docs/remove-before-merging/frames/trees-speed/`. `?trees=all|near|far|none`
(debug panel row `trees …`, shoot flag `--trees`) draws one half alone.

## Where the cost was

- **Near half: geometry.** Five tiers of instanced meshes (reaches
  305/611/1222/2443/4886 m), the same mesh at every tier: broadleaf 894
  triangles, conifer 896–960, palm 292–352, about 1,100 vertices each. Around
  the eye that came to about 10k instances and 9M triangles a frame. Every
  block round the eye was drawn whole unless wholly behind it, and about a
  third of the instances were past their thinning distance, folded to their
  foot by the vertex shader but shaded all the same.
- **Far half: the canopy walk.** Up to 14 stops and 4 halvings a pixel, each
  stop hashing four spots, with `frag_depth` written. Crowns stand only past
  198–305 m, yet nearer pixels walked in full.

## What changed (merged at 6ab62ea00)

1. **1badeea43, near.** A block is skipped when the ball round its feet,
   grown by 8 of its tallest tree's heights, is outside the view's side
   planes or past its tier's reach. Instances are packed by falling thinning
   share, so a draw takes only the prefix that can still stand at the block's
   nearest foot.
2. **c598041ec, far.** Canopy stops nearer than any crown can stand are taken
   as misses without reading spots. The 198–305 m band is untouched.
3. **b47fc7f0e.** The cull margin went from 4 heights to 8: a low sun throws
   the shade patch up to about 7.4 heights from the foot.

| Pose                                  | Max channel diff | Draws     |
| ------------------------------------- | ---------------- | --------- |
| forest0 `17.99836,21.53461,25,50,8`   | 4, none over 8   | 953 → 813 |
| band250 `17.99836,21.53461,250,50,8`  | 1, none over 8   | 954 → 791 |
| coast0 `17.98970,21.52376,450,50,25`  | after only       | 502       |
| beach `17.98970,21.52376,90.5,77.8,…` | after only       | 518       |

A shoot's frames depend on shot order: the same build's band250 differs by up
to 52 over the whole frame, sky included, when shot fourth rather than
second. Pairs are compared only shot in the same order. Frame times in the
container are SwiftShader's and the shoot's "ms" is script time, so the
operator's numbers judge the speed.

## Open levers, not pulled

- **Mesh LOD for tiers ≥ 2 — the largest left.** Those trees stand past
  about 794 m (0.65 × 1,222), where a whole tree spans a few pixels at
  1280 px, yet each still carries the near mesh's ~900 triangles. A far mesh
  of one or two crown masses and a trunk at ~50–100 triangles cuts those tiers'
  triangles by roughly 10×. `tree-meshes.ts` already builds a one-mass
  `FAR_CROWN` for the old look, a starting point. The silhouette changes, so
  it needs its own still check at coast0 and band250.
- **Leaf overdraw.** Leaves are alpha-tested (discard, alpha-to-coverage,
  cull none), and blocks are drawn in slot order, so hidden leaves are shaded
  before nearer ones cover them. Drawing the shown blocks nearest first lets
  the depth test reject more of them; it changes no still.
- **`frag_depth` on the canopy shell.** Writing depth from the fragment shader
  turns off early depth rejection for every shell pixel, so the walk runs even
  where land or near trees already cover it. Drawing the shell after the
  near trees, with a depth bound on its own geometry, would spare it.
- **Shade pass.** It still draws every instance of a shown block; trimming it
  needs one range over all shapes, which the per-shape packing does not give.
