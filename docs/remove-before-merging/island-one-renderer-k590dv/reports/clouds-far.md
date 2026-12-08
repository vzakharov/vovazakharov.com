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
| 5   | Carpet (full crowd)     | failed     | —         | `debug-carpet-*`, `debug-crowdpaint-*`  |
| 6   | Cirrus lattice          | fixed      | e50c3ac52 | `lattice-*`                             |
| 7   | Far heaps dark at dusk  | fixed      | f5136aa25 | `farheaps-*`                            |
| 8   | Carpet: soft knee       | eased      | 3a3690fea | `knee-*`                                |
| 9   | Cirrus all one dapple   | not seen   | —         | —                                       |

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

clouds-walker has since ruled out the step budget: no ray in the rectangle
runs out of steps. The carpet attempt (§ 5) changed the lump's ramp and
`lumped`'s ceiling without moving a single streak (`debug-carpet-woven-orbit`),
so the repeating read is not downstream of the lump either.

## 5. Carpet: the heaps' crowd clipped at full

Pose `orbit`. The crowd paint (`debug-crowdpaint-{before,after}-orbit`: at the
first in-layer sample, R the lump, G 1 where `cover · lumped` beats the
pixel's jitter, B 1 where it reaches 1) shows the near half at full crowd
almost everywhere: the lump pinned by the field's ramp, then clipped again by
`lumped`'s 1.75 ceiling.

Tried and reverted: the field's lump ramped over `smoothstep(0.2, 1.0, …)`
with a far middle of 0.46, and
`lumped = 1.3 · g · (2 − g) · lanes`, `g = saturate((lump − 0.05) / 0.95)`.

| Orbit paint           | Before | After |
| --------------------- | ------ | ----- |
| Full share, frame     | 0.78   | 0.49  |
| Full share, near half | 0.995  | 0.66  |
| Mean crowd, frame     | 0.834  | 0.861 |
| Mean crowd, near half | 1.000  | 0.999 |

The mean held only by spreading crowd into the lanes: at `wallpaper` the dark
gaps between fields wash to haze, orbit's middle distance is salted evenly,
and at `haze700` the grey veil on the left comes back as a solid dome
(`debug-carpet-*`, before above, after below). § 8 bends the top instead.

## 6, 9. The cirrus

Poses `op-far:10,0,121976.8,312,24` (shot at `--clock 1796706900`),
`h076:-1.18493,6.13635,60000,76.4,-35`,
`oblique120:-1.18493,6.13635,120000,76.4,40`.

**6. The lattice.** From far the veil stood in a grid of dashes, from two
causes. The swell's mip was picked from the stretched axis, so the squeezed
axes read finer than a pixel; the level now follows the squeezed axes
(`blur = footprint · 6`). And a squeezed read repeats every few kilometres
across its streaks, so its dashes stood in rows; the weather's warp now slides
each of the two reads along its own streaks, differently across them, so no two
rows line up. Same reads, no new ones.

**9. One dapple everywhere.** Tried with no extra read: the coverage threshold
swung ±0.1 by the warp's wide bend, so the ice would thicken and thin over tens
of kilometres. Under 1% of pixels moved by more than 8 levels at op-far and
oblique120, and h076 only by noise. Reverted. Making the ice vary visibly needs
a read of its own, at a period the weather map does not carry yet.

## 7. Far heaps dark at dusk

Poses `beach:17.98970,21.52376,90.5,77.8,14.9` at hours 18 (day) and 0.438
(op-dusk), and the default. Far heaps on the horizon stood dark and reddish
against a pale sky. The sky behind them holds the night's dome as well as the
air's sunlit glow, and from dusk on the dome is most of the horizon's light;
the air between the eye and a cloud returned only the glow
(`debug-farheaps-glow-sky-reach`). `cloudAir` in `clouds-lit.wgsl` adds the
dome's share by the air's depth, for the deck and the cirrus alike.

| beach, far heaps | Before     | After       | Sky behind  |
| ---------------- | ---------- | ----------- | ----------- |
| default hour     | (37,36,42) | (76,81,119) | (88,87,119) |

At op-dusk they fade into the horizon; by day nothing changes. The land's own
air has the same gap; the night package is closed, so it stays.

## 8. Carpet: a soft knee

Pose `orbit`, with `wallpaper` and `haze700:10.15142,-0.35535,695.1,359.9,19.9`.
`softTop` in `clouds-heaps.wgsl` bends `cover · lumped` past 0.6 toward a
ceiling of 1.2 rather than clipping it, so zero crowd stays zero. Orbit's near
half goes from 24.2% to 19.9% heap pixels; haze700's grey veil becomes a clean
heap; wallpaper does not change.

**The open lever**: the carpet is eased, not gone. The next step is the ceiling
toward 1.0 or the knee toward 0.45; past that, a carpet wants structure at the
mesoscale (fields with gaps of tens of kilometres), which is a package of its
own.
