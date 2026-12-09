# The second run, 2026-12-04 to 12-05

Taken off the shelf to answer `verdict.md`, and shelved again on the operator's
word: "finish what's finishable and then shelve". Its frames are under
`docs/island/frames/second-run/`: `closing/` holds one full pose set at a
single commit (0bba89c4, 1280x800, world 1), the frame a later shot of any of
these poses is matched against; `operator/` the operator's own frames, from
preview slot 2; the rest the evidence each item below cites. Poses are world 1,
`lat,lon,height[,heading[,look]]`.

## What it built

Each answers a point of `verdict.md`, from its frames:

- **Rivers whole from the air**: settled water and a carve whole down the
  valley (8dd22f44, 7c2e771a); from far off the ribbon keeps to its own channel
  (1f023286, a80e458c); confluences meet along one line, the lesser arrival
  settling into the joined water and the course through pooled shore to shore
  (0860aa6f, 5282cab0, a80e458c).
- **Banks with no trench or sawtooth**: banks wander at the river's width and
  over a longer wave (e5a3e3dc, af154e92); trees stand back from the shore
  (1dbfbd2f).
- **Water that moves as waves**: four octaves of ripples, each crossing its own
  way at its own pace and rolling into a new lattice (14a097d5, 3415eedd,
  cafe82b4).
- **A night**: moon, night sky and stars in the air tables (84623f46); the
  daylight table kept whole on Metal (cc7b5e09); bloom safe on a non-finite
  texel (f1ffc127).
- **Clouds that read as weather**: separate heaps under a baked weather map of
  regimes, fronts and storms (594e6e45, d8f4757d); scattered cells casting
  shadows (7b36bf9d); knobs from a detail volume, heaps keeping their size from
  every distance, towers and streets (956db0c5, 7e7dd5e7); the march entering
  the layer where the ray meets it and no longer stepping over low-angle clouds
  (251c445f, 697f4e75, acfab25b); far clouds without speckle (2403fbf6); lit
  white (fd56957e); forest without rows (5b0badad).

What a later change must keep, from the closing set: low-up's cloud solid and
white with no lobe, rings with no rings, valley with no rows, veil-b,
confluence-8km's three waters meeting clean, haze700's near heap.

## Left, with what each one's tests showed

**Globe** (`globe:8.02614,-5.23094,15000000,0,0`; `8000000` for 8 000 km):

- **The weave**, the operator's first complaint ("ugh",
  `operator/globe-weave-operator.webp`): diagonal ropes some 10 px apart over
  the whole disc from 8 000 km, their phase slipping along rings centred near
  the sun's glint. Headless draws it at the operator's 2000 px width
  (`globe-2000-8000km.jpg`), so it is the march, not their GPU. Ruled out: the
  jitter hash (pinned at 0.5, `debug-globe8k.jpg`, the same); the weather
  noises' mip level ignoring their stretch (counted in 486d05bf, reverted:
  `weave-*-stretch.jpg` beside `weave-*-before.jpg`, the weave the same and the
  725 km field rounder and more even); the streets (fully faded at these
  footprints); the weather cube (512 a face, too coarse). Unprobed: the stride
  lattice through the layer where no heap is told, and the light march's fixed
  lengths toward the sun, which the rings' centre points at. Its pitch keeps
  some 14 px from the disc's centre to its limb, where anything on the sphere
  would foreshorten, and a 1280-wide globe at 4758266b showed none. So the first
  probe comes before both: the same pose at 8 000 km, 1280 and 2000 wide
  (`closing/globe.jpg` is from 15 000 km and settles nothing). A pitch the
  same in pixels at both puts it in screen space (the half-resolution march and
  its upsampling); one that scales with the width keeps the stride lattice and
  the light march as suspects. The 725 km wallpaper foreshortens with the
  ground, so it is world-anchored and a separate defect.
- **Meridian seams**: hairlines straight down the disc (x≈890 and 1100 at
  8 000 km), likely a cube-face edge of the weather map or a far lookup
  filtered on one side only.
- From the operator's earlier list: the cover, sticker patches, glint oval,
  night sheen, pink rim and pale land.
- **The field repeating from 725 km** ("some more wallpaper beauty",
  `operator/operator-725km-wallpaper.webp`, `weave-wallpaper-before.jpg`,
  `11.97849,8.60400,724811.6,17.1,14.9`).

**Orbit** (`8.02614,-5.23094,133462.9,172.3,37.9`): the lattice (to test: jitter
off, width 1000) and heaps all of one size.

**Clouds near**:

- **The box cloud**: a vertical wall under a flat top, upright slivers, and an
  L at low-up's left (`closing/river.jpg` best: the wall at x≈690, the top
  ruled across at y≈235; `river-pool.jpg`, `low-up-white.jpg`; river
  `-1.18493,6.13635,1063.1,76.4,17.2`, low-up `6.54648,-5.24129,400,197.1,35`).
  Not the congestus heap's shoulder: swelling it from rim to centre (c433e1c8,
  reverted) drew the same frames (`*-shoulder.jpg`). Next suspect, the fill
  between heaps (`clouds-heaps.wgsl` `lift`), which raises a slab to the ceiling
  bounded by one weather texel; first test, paint `lift > 0.1` at the river
  pose, and if the box is painted, bend the weather lookup as the heaps are
  bent, or fade `lift` by the same noise.
- **The curtain at veil-a** (`12.01418,0.06117,562.0,18.5,23.5`,
  `operator/operator-562m-clear.webp`, `veil-a-shoulder.jpg`): a near cloud
  below eye level is translucent, because the base's fade
  (`clouds-deck.wgsl`, `smoothstep(0, 120, above)`) goes by height alone and a
  short downward path through it never goes opaque. Its straight edge is the
  heap's footprint carried straight down, so a fix tapers the body toward its
  base (a radius that grows with the rise), not only thickens it.
- **Specks in the sky from under the deck**, and the frame rate (7–8 fps): every
  ray from under the deck runs out of its 128 steps inside the layer
  (`debug-strafe.jpg`, red where steps ran out; strafe
  `12.00847,0.07859,562.0,18.5,23.5`). With the jitter pinned the specks become
  one horizontal slit through every cloud, the height where the steps end.
  Cause: `scatter`'s clear distance is zero at every half-cell plane, in every
  axis, the smallest scatter's included (a zero every 550 m), and the march
  halves toward each. First try: floor the open-sky step near 0.4 of the
  smallest ball's reach (about 130 m), or skip the small scatter's bound where
  it has no spare.
- **The high thin layer in ranks**: dashes in straight, evenly spaced rows
  converging on one vanishing point (`closing/haze700.jpg`'s upper half, milder
  in `closing/low-up.jpg`), a printed pattern rather than cirrus. Untested;
  first look at whatever lays that layer out on a lattice, likely the 725 km
  wallpaper seen from below.
- up20's sun-side slabs and the thin-edge term; grain in the bodies, which
  shows on white.

**Rivers**:

- **Torn banks** ("the disappearing banks haven't gone",
  `operator/operator-banks-torn-64m.webp`, `9.51761,7.78774,64.5,33.0,7.8`):
  two defects. At rest, a far ridge notched and boxy where the river crosses
  it, and a shard (`debug-banks-torn.jpg`, after every tile settled); while
  tiles load, slabs and see-through ground along the river within a km or two
  (`operator/operator-loading-{1,2}.jpg`).
- **The grey strip**: the flood shelf beyond the banks drawn over ground that
  did not sink under it, a translucent band twice the water's width with trees
  showing through (`closing/river.jpg`, x≈400–480).
- The hard elbow (`along()`'s log); the lake's staircase; the
  466 m confluence's pooled, translucent seam and the flat navy foreground
  (`operator/operator-confluence-466m.webp`); canyons as a river property.

**Forest**: variety; rows from above (fixed in 5b0badad, unchecked by the
operator: `closing/valley.jpg`).

## Ways of working that held

- Every change is judged on a before/after pair at one pose, committed before
  anyone is told; a change whose pair shows nothing is reverted, not kept.
- A diagnostic build paints the question (red where steps ran out, blue where
  a branch looped) and is never committed.
- `pnpm shoot:island` settles every tile before a frame, so a defect in its
  frame is at rest; one only the operator sees is a loading one.
