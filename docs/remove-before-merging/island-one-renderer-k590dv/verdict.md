# The operator's verdict, 2026-12-03 16:45Z

The run stopped here at the operator's word: "okay, let's wrap it up. the work
is useful but not usable". Their four points, verbatim, each with the frame it
came with under `docs/remove-before-merging/frames/operator-verdict/` and its
pose (world 1, from preview slot 2, built from 80285672):

1. "the clouds are just patterns, nothing near lifelike. Idk if there was an
   attempt to fix what we had with three.js (compare 1st vs 2nd screenshot), but
   it failed" — `clouds-orbit-real.webp` against `clouds-orbit-swift.webp`, both
   at `8.02614,-5.23094,133462.9,172.3,37.9`. In `real` the deck from 133 km is
   a fine, even speckle over the sea and no cloud at all. In `swift` (three.js)
   it shows banks and puffs, which the operator already called trypophobic. No
   attempt was made to fix the three.js clouds: the brief ported the cube's
   march to a sphere.
2. "rivers come and go" — `rivers-fragments.webp`,
   `6.54648,-5.24129,1791.9,197.1,24.1`: from 1.8 km a river shows as separate
   pieces of ribbon with land between them.
3. "the bank is completely straight, with no fractality we talked about, and
   the water surface is completely still" — `bank-straight.webp`,
   `6.50770,-5.23946,57.2,230.3,11.4`: from 57 m the right bank is a ruled line
   with a corner, and the water is flat.
4. "the night is missing moonlight or... anything for that matter" —
   `night.webp`, the same pose at `t 20.230`: the land is pure black, and the
   clouds are blue blobs against a black sky.
5. "another screenshot of river with weir sawlike bank. here, the surface moves
   as a whole but not as waves" — `bank-sawtooth.webp`,
   `8.86800,-5.90742,29.9,260.1,10.5`: the river runs dead straight in a
   trench whose cut walls stand bare, dark on the shaded side and tan on the
   lit one, with a regular sawtooth along their tops. The glitter slides as
   one sheet instead of moving as waves.

The operator, closing: "let's wrap it up but keep it as the starter for the
next run". The lead branch is that starter: the next run begins from it and
from this file.

## What the next session settles first

These are readings of the frames, not yet checked against the code:

- **Rivers coming and going** fits `settled()`
  (`drainage/model/settle.ts`). It lowers each station's water to the fine
  ground only at a few sample points, so between them the ground can stand over
  the water and hide the ribbon. A coarse tile whose land is not carved would
  do the same. Shoot that pose with the settling off to tell the two apart.
- **The straight bank** is what `report-river-water-2.md` § "Left" already
  admits: the carve scales the relief down toward the river, so the shelf has
  nothing to wander by. A level surface meeting the ground (the sea's way) only
  wanders where the ground keeps its full relief.
- **The sawtooth walls** fit the carve cutting the channel at the stations'
  spacing, with the bank's slope never smoothed between them. The bare walls
  are what settling leaves when it sinks the water well below the coarse
  ground: the "trench" in `report-river-water-2.md` § "Left".
- **The still water, or water moving as one sheet,** fits the ripples fading
  with the pixel's footprint too early, and their octaves all scrolling at a
  single speed, so they slide rather than evolve.
- **The night** has no moon, no stars and no ambient floor in the air tables,
  so the land is lit by nothing. The clouds' blue there is sky light that the
  night does not dim.
- **Clouds**: the orbit speckle is the half-resolution march's noise. A deck
  that reads as weather wants shapes at the scale of hundreds of kilometres
  (fronts, cells, belts), which the cube's flat-world noise never had.
