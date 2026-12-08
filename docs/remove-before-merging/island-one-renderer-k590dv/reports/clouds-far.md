# clouds-far — the far clouds

Branch `claude/island-clouds-far`. Frames are under
`docs/remove-before-merging/frames/clouds-far/`. Poses are world 1, given as
`lat,lon,height,heading,look`.

| #   | Defect                  | Verdict    | Fix       | Pair                                    |
| --- | ----------------------- | ---------- | --------- | --------------------------------------- |
| 1   | Orbit lanes             | fixed      | 832ac92f6 | `lanes-*`                               |
| 2   | Specks at the far heaps | fixed      | bbe69e500 | `specks-*`                              |
| 3   | Stickers (the sheet)    | fixed      | e52bf1d6a | `stickers-*`                            |
| 4   | Orbit's woven patch     | written up | —         | `debug-{toldpaint,stepfull,hardtold}-*` |

## 4. Orbit's woven patch

Pose `orbit:8.02614,-5.23094,133462.9,172.3,37.9`, about x 1340–1460,
y 560–640: faint streaks running toward the horizon between the heaps, at a
pitch of a few pixels.

The cloud march draws it: it goes with the clouds off (`debug-noclouds-orbit`,
the march's light set to let everything through, so the sea and the clouds'
shadows stay). It sits where the heaps stop being told apart, `told` falling
from 1 (`debug-toldpaint-orbit`: red is `told` 1, grey and yellow the band
below it). Three removals, each leaving it in place
(`debug-woven-tests-orbit`: before, then the two last):

1. The small heaps gone (`debug-nosmall-orbit`).
2. The clear-stretch stepping only where `told` is 1, the stride elsewhere
   (`debug-stepfull-orbit`).
3. The `told` blend in `deckWater` a hard switch at 0.5
   (`debug-hardtold-orbit`).

Not painted: two causes that fit what is left.

- **The rays' step budget.** clouds-near found 9–17% of rays slanting through
  the heaps' band running out of their 128 steps; a run of pixels stopping
  short would draw as streaks down-ray. A paint of the step count at the ray's
  end settles it. The stepping is clouds-walker's.
- **A noise tile repeating.** a9f4a023a found the globe's weave to be the
  lumps noise's tile repeating, 110 km a period. A paint of the lumps' bend
  over the patch settles it.
