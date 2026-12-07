# Brief: clouds near the eye — walls, the curtain, steps that run out

Branch `claude/island-clouds-near`, package name `clouds-near`. Read `common.md` beside this file first. Then `docs/island/reports/real-clouds.md`.

## Yours, and not yours

All paths under `src/island/pages/island/ui/real/clouds/`. The lead split the march's files before you started, so each cloud session has its own:

- **Yours**: `clouds-heaps.wgsl` (the scatter of balls, `heapsAt`), `clouds-deck.wgsl` (`deckWater`), `clouds-lit.wgsl` (`deckLight`, `Clouded`), `clouds-shade.wgsl` (the shade map), and in `clouds-march.wgsl` the stepping inside the layer and the light march: from `let lumps =` down to the loop's end.
- **The far session's** (`claude/island-clouds-far`): `clouds-span.wgsl`, `clouds-field.wgsl` (`weatherAt`, `noiseOn`), `clouds-cirrus.wgsl`, `clouds-weather.{wgsl,ts}`, `clouds-show.wgsl`, `clouds-noise.ts`, `clouds-numbers.ts`, `clouds-layer.ts`, and in `clouds-march.wgsl` everything about where the ray is and how high (the start of `marchDeck`, the block that sends a ray outside the layer on to its edge, and the fragment entry).
- `clouds-march.wgsl` is the one shared file. Before every push that touches it: `git fetch origin claude/island-clouds-far && git merge FETCH_HEAD`, and keep your edit inside your half. If you need something in the other half, ask that session (its id from the lead).

## How the heaps are built, as the lead read them

`heapsAt` scatters balls on three lattices (clusters 9 km, heaps 2.6 km, small 1.1 km), all evaluated at `way * PLANET_RADIUS`: a point's heaps depend on its place over the ground only, not its height. Each ball has its own number `own`; it stands where `own < stands`, and `stands` is a field of the sample point (`crowd`, `spare`, `clusterShown`: products of the weather's cover, the 50 km lumps, the street lanes, the rim ring about a large heap, and whether a congestus stands there). `rise` is the tallest standing ball's dome over the point, and `deckWater` turns `rise` into a surface with knobs.

Two consequences matter for everything below:

- **Any jump of `rise` across the ground is a vertical wall from the base to the top**, because nothing varies with height.
- **`stands` is read at the sample, not at the ball.** A ball whose number lies between the values `stands` takes across its own footprint exists on one side of that contour and not on the other.

## The defects, in order

### 1. The box cloud, the upright slivers, the L

`closing/river.jpg` (the wall at x≈690, the top ruled across at y≈235), `river-pool.jpg`, `low-up-white.jpg`. Poses `river:-1.18493,6.13635,1063.1,76.4,17.2`, `low-up:6.54648,-5.24129,400,197.1,35`. Already ruled out: the congestus shoulder (c433e1c8, reverted). `second-run.md`'s next suspect is the fill between heaps (`lift`); test it, but the lead thinks it is not the cause, because `lift` comes from the weather map, which is bilinear over 20 km texels and cannot draw a wall on a cloud two kilometres wide.

**The lead's hypothesis**: the wall is a ball cut by a contour of `stands`. The box is half a dome, cut where `crowd` crosses the ball's number; the slivers and the L are small balls cut by the two edges of the rim ring (`rim = smoothstep(0.6, 1.0, heaps.w) * (1.0 - smoothstep(1.0, 1.4, heaps.w))`), which is narrow and steep, or by the congestus's edge (`smoothstep(0.0, 300.0, congestus)` takes `crowd` to 1 within metres).

**Test with paint**: in `scatter`, for the ball that gives the tallest rise at the sample, output how far `stands` is from its `own`; paint the cloud red where the sample is inside that ball (`section > 0`) and `stands - own < 0.05`. If the wall, the slivers and the L are red, that is the cause. Paint `lift > 0.1` blue in the same frame to close the other suspect.

**Fix directions** (choose by what the paint shows; state which you took and why):

- A ball's standing must not switch across its own body. Make it continuous: scale the ball by how far `stands` is over its number (`grown = smoothstep(0.0, w, stands - own)`, its height by `grown` and its reach by its root), so a ball at the edge of a field is small, not sliced. Where `stands` changes slowly (lumps, lanes) that is enough.
- Where `stands` changes fast on purpose (the rim ring, the congestus's edge), a soft switch is still a steep slope. There, change what the fast field multiplies: let the rim ring raise the small balls' height rather than decide their existence, and let the congestus lift the heaps inside it (it already does, through `HEAP_SHOULDER`) without also forcing `crowd` to 1 at its outline.
- `clear` (the distance a ray may go before any ball) must stay a true lower bound through whatever you change: it is measured to every ball `bound` lets stand. A bound that is too generous shows as heaps with holes or missing faces.

Regression: `closing/low-up.jpg` (the cloud solid and white with no lobe), `closing/rings.jpg` (no rings), `closing/veil-b.jpg`, `closing/haze700.jpg`'s near heap, `closing/up5.jpg`, `closing/up20.jpg`. Heaps keep their size from every distance (7e7dd5e7); check one pose from 5 km and from 50 km.

### 2. Specks under the deck, and the frame rate there (7–8 fps)

`debug-strafe.jpg` (red where the steps ran out); pose `strafe:12.00847,0.07859,562.0,18.5,23.5`. Every ray from under the deck spends its 128 steps inside the layer. `second-run.md` has the cause: `scatter`'s clear distance starts from `min(walls) - 0.5`, which is zero on every half-cell plane of every lattice (the block of two cells per axis moves there), the smallest lattice's every 550 m, and the march halves its step toward each plane.

**Fix directions**, cheapest first:

- Floor the open-sky step: where the sample holds no water, a step of about 0.4 of the smallest ball's reach (about 130 m) cannot pass through a ball, only enter one, and the march already steps back half a step and refines on first meeting cloud (`met`, `finer`). Check heaps' silhouettes at `low-up` and `up5` for missing faces afterwards.
- Or make the bound honest near the planes: a ball outside the block is at least `walls - most reach` away, and the most a ball of that scatter reaches is `sizes.y`, under the half cell the code assumes for all three (the clusters reach 0.3).
- Count steps before and after (paint by steps used, and read the GPU cost the shoot prints) at `strafe`, `low-up` and `haze700`. The aim is no ray running out at `strafe` and the cost at least halved. Say what the numbers were.

### 3. The curtain at veil-a

Pose `veil-a:12.01418,0.06117,562.0,18.5,23.5`; `operator/operator-562m-clear.webp`, `veil-a-shoulder.jpg`. A near cloud below eye level is translucent, with a straight edge. `second-run.md` has it: the base's fade goes by height alone (`rampMean(above, above + rise, 120.0)`, and `smoothstep(0.0, 150.0, above)` on the knobs), so a short downward path through the lowest hundred metres never goes opaque, and the edge is the heap's footprint carried straight down. Fix by shape, not by density: taper the body toward its base (a reach that grows with the rise over the first hundred metres or so, like a real cumulus's ragged flat bottom), so a ray through the low rim meets less cloud because the cloud is narrower there, and keep a thin fade only to hide the cut. `closing/veil-a.jpg` and `closing/veil-b.jpg` are the pair to beat and to keep.

### 4. Smaller, after the three above

- **up20's sun-side slabs and the thin-edge term** (`closing/up20.jpg`): look at `deckLight`'s `orders` and at the light march's four fixed lengths (40, 110, 300, 800 m): a slab of shade is one of those lengths showing. Paint the optical depth toward the sun.
- **Grain in the bodies**, which shows on white: the jitter's share of each step, and the knobs' filter (`blur = 3.0 * footprint`). The show pass's four-tap tent is the far session's; if the grain is its to cure, tell it what you measured.

## The brief ends when

Defects 1–3 are closed with pairs on the board, 4 is closed or written up with what its paint showed, and the final report is sent.
