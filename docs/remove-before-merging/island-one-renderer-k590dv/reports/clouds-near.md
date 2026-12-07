# clouds-near — the third run's near clouds

Branch `claude/island-clouds-near`, head 02775d532. Frames are under
`docs/remove-before-merging/frames/clouds-near/`. Poses are world 1, given as
`lat,lon,height,heading,look[,hour]`.

| #   | Defect                     | Verdict         | Fix                  | Pair                                    |
| --- | -------------------------- | --------------- | -------------------- | --------------------------------------- |
| 1   | Box clouds, slivers, the L | fixed           | 7ae48a6e8, de5217823 | `low-up-*`, `river-*`, `*-centred`      |
| 2   | Specks and runaway steps   | fixed, residual | 4c2cc539e, f527ae598 | `strafe-*`, `haze700-*` (3e245a9ef)     |
| 3   | The curtain                | written up      | —                    | `curtain-*`, `debug-stem-*` (e013094a5) |
| 4a  | up20's sun-side slabs      | fixed           | 7c275c66a            | `slabs-*` (e67966b80)                   |
| 4b  | Grain in the bodies        | cause found     | outside my lines     | `debug-grain-*` (6ca3de302)             |
| 5   | Clouds' night light        | fixed           | 4c6d03453            | `night-*` (9d9e015cc)                   |

## 1. Box clouds

Each ball stood where its own number fell under the field read at the sample.
Where that field crossed the number inside a ball, half a dome stood from base
to top and the other half was gone. `debug-cut-*` puts every box, sliver and
the L on such a ball. 7ae48a6e8 grows a ball across a band of the field, so it
shrinks toward an edge instead of being cut there. de5217823 centres that band
on the threshold, so the field's mean cover is unchanged. Poses
`low-up:6.54648,-5.24129,400,197.1,35` and `river`.

## 2. Specks and runaway steps

Rays ran out of their 128 steps and stopped short, inside cloud or just
before it: specks among the heaps, heaps cut off far away. 4c2cc539e measures
the clear stretch over a heap as well as beside it, so steep rays into open
sky finish. f527ae598 steps off a heap's dome by at least a third of the
smallest heap's reach, so rays slanting through the heaps' band finish too.
Pose `strafe:12.00847,0.07859,562.0,18.5,23.5`.

**Residual**: 9–17% of rays still run out. By the step paints
(`debug-steps-*`), they are the rays that slant through the heaps' band, which
on screen is the strip just over the horizon among the far heaps. I did not
re-paint them at head to say which of them a viewer can see.

**Open from the keeper**: at strafe-after the horizon's heaps join into one
wall up to x≈1020. Unsettled: either the field's own spacing (heaps that used
to run out of steps) or the wider step merging neighbours. A paint of heap ids
along that row would decide it.

## 3. The curtain — written up

The curtain is the heaps' base seen edge-on from inside its height band. At
veil-a (eye 562 m) the horizon runs through the lowest 150 m of every heap.
`debug-stem-veil-a` shows that layer as a flat plate as wide as the heap's
body or wider, so this is no stem under an overhanging body. Its 120 m
fade-in (`rampMean` in `deckWater`) reads as a translucent band with a
straight bottom. haze700's flat tongue at the big left heap's foot is the
same plate. Narrowing the base horizontally (76a00e682, reverted in
f36a2290f) changed 1.6% of the frame.

Untested lever: shorten that fade to about 25 m, so seen edge-on the base
draws as a line.

## 4a. Sun-side slabs

The light march read the view point's heaps at every light sample. A sun ray
therefore never left a heap through its sunward side, and stayed in cloud
for its full 800 m (`debug-slabs-exit-*`). 7c275c66a re-reads the heaps at the
300 m and 800 m samples. The backlit heap at sunward-low no longer reads as a
lit box, and side heaps get shaded flanks with lit rims. Poses
`sunward-low:12.00847,0.07859,562.0,270,15` and
`sunward-high:12.01418,0.06117,1416,270,8`; regressions low-up and veil-b.
Reading the far samples at mid-stretch (219d1b942, reverted 11fffe4aa)
changed nothing.

The seam inside sunward-high's near heap is unchanged by the fix and survives
pinned jitter, so it is structural, not lighting. It is still open.

## 4b. Grain in the bodies

Pinning the march's jitter to 0.5 for every pixel removes the grain and
strafe's white specks on lit heaps, and brings back the step lattice the
jitter hides. The grain is per-pixel white jitter that nothing filters
afterwards.

## 5. Clouds' night light

A cloud took the eye's night for the whole frame. From orbit, with the eye
over the night side, the day side's clouds near the terminator borrowed its
night fill. 4c6d03453 takes the sun's lift at the cloud, through
`nightSkylightAt` and `moonlightAt`, for the deck and the cirrus. The change
is faint (0.14% of the terminator frame). The ground dusk frame is identical
to the bit.

## What I need changed outside my files

- **The grain (4b)**, in clouds-far's files: either a jitter neighbouring
  pixels average out (interleaved gradient or blue noise in place of
  `pointHash` in `cloudsMarchFragment`), or an edge-aware filter over the
  cloud frame in `clouds-show.wgsl`.
