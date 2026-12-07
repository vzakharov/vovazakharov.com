# Brief: clouds from far — the weave on the globe, seams, wallpaper, ranks

Branch `claude/island-clouds-far`, package name `clouds-far`. Read `common.md` beside this file first. Then `docs/island/reports/real-clouds.md`. The first item here is the operator's first complaint of the whole second run ("ugh"), and the run closed without curing it.

## Yours, and not yours

All paths under `src/island/pages/island/ui/real/clouds/`. The lead split the march's files before you started:

- **Yours**: `clouds-span.wgsl` (where a ray is inside the deck), `clouds-field.wgsl` (`weatherAt`, `noiseOn`), `clouds-cirrus.wgsl`, `clouds-weather.{wgsl,ts}` (the baked weather map), `clouds-show.wgsl` (the half-size frame laid over the full one), `clouds-noise.ts`, `clouds-numbers.ts`, `clouds-layer.ts`, and in `clouds-march.wgsl` everything about where the ray is and how high: the start of `marchDeck`, the block that sends a ray outside the layer on to its edge, and the fragment entry.
- **The near session's** (`claude/island-clouds-near`): `clouds-heaps.wgsl`, `clouds-deck.wgsl`, `clouds-lit.wgsl`, `clouds-shade.wgsl`, and in `clouds-march.wgsl` the stepping inside the layer and the light march (from `let lumps =` down).
- `clouds-march.wgsl` is the one shared file. Before every push that touches it: `git fetch origin claude/island-clouds-near && git merge FETCH_HEAD`, and keep your edit inside your half.
- The sea, the air and the land from orbit (glint, night side, rim, pale land) are the globe-light session's. If a globe frame of yours shows one of those, tell it; do not fix it.

## The defects, in order

### 1. The weave on the globe

`operator/globe-weave-operator.webp` (the operator's own screen, 2000 px wide), `globe-2000-8000km.jpg`, `debug-globe8k.jpg`. Pose `globe8k:8.02614,-5.23094,8000000,0,0`. A houndstooth of short diagonal dashes about 10–14 px apart over the whole disc, land and sea alike (so it is in the cloud, a thin layer of it), its phase slipping along rings. `second-run.md` lists what is ruled out: the jitter hash (pinned at 0.5: the same), the noises' mip level ignoring their stretch, the streets, the weather cube. It also says the pitch stays the same in pixels from the centre to the limb, which nothing fixed to the sphere would do.

**The lead's hypothesis: float32, not noise.** From 8 000 km the march works in metres about the eye with `t` near 8e6 and the eye's own radius near 1.4e7. A float there is 0.5–1 m apart, so `height = length(eye + dir * t) - PLANET_RADIUS` carries an error of a metre or two that depends on the pixel's ray and the step: a pattern fixed to the screen, with structure (bands where a mantissa rounds one way, then the other), which is what a weave is. The march then tests that height against the layer's edges with a margin of two metres: the block that sends a ray outside the layer to its edge lands it `2.0 / climb` past the crossing, "past where a float's height can still read outside". At this range it cannot, so some pixels' rays read as outside again after landing, are sent on (`crossingPast` then returns the sphere's far crossing, and the ray takes `most = t + 2.0 * stride`), and skip two strides of a layer only eight strides deep. Those pixels draw thinner cloud: the dark dashes. The hairline **meridian seams** (item 2) fit the same reading: a component of `dir * t` or of `eye + dir * t` crossing a power of two, where the float's spacing doubles, is a plane, which shows on the disc as a straight line.

**Probes, cheapest first, before changing behaviour**:

1. `second-run.md`'s own first probe: the pose at 1280 and at 2000 wide. A pitch the same in pixels at both says screen space.
2. Paint red every pixel whose ray takes the outside branch a second time after it has once been inside or landed at an edge. If the red is the weave, the hypothesis holds.
3. Set the landing margin to `50.0 / climb` for one shoot. If the weave goes (and the layer's top goes a little soft), same conclusion.

**The fix, if it holds**: the height along the ray must not be read off two large vectors.

- Take the height from the ray's own quadratic, about a crossing whose height is known exactly. At a crossing `t0` of the sphere of radius `r0` the radial speed is `±sqrt(d)` from the same discriminant `sphereCrossings` already computes; for `s = t - t0`, `height(s) = (r0 - PLANET_RADIUS) + (2.0 * b0 * s + s * s) / (r(s) + r0)`, with `b0` the signed root. Every term is small against its neighbours' error, and the height is good to millimetres at any range.
- Decide inside and outside by `t` against the crossings, never by reading the height back after landing. Once a ray has landed inside a layer it is inside until `t` passes the next crossing of that layer's top or base.
- `about` (the noise's coordinate) and `way` (the weather map's) can stay as they are: half a metre does not matter to noise whose texel is kilometres wide at this range. Say so only after checking that the anchors' wrap in `packAnchors` keeps them small.
- This is the near session's file too: tell it when the height's source changes, because `deckWater` takes `height` and `rise`.

If the hypothesis fails all three probes, the unprobed suspects `second-run.md` leaves are the stride lattice through the layer where no heap is told, and the light march's fixed lengths toward the sun (the near session's code: work it out with them). Then the show pass: four taps a texel apart over a half-size frame.

Regression for anything you change in the march: `closing/low-up.jpg`, `closing/rings.jpg` (the point under an eye high over the deck must stay free of rings: 251c445f, 697f4e75, acfab25b fixed three bugs in exactly this block; read their messages before you touch it), `closing/orbit.jpg`, `closing/veil-b.jpg`.

### 2. Meridian seams

Hairlines straight down the disc, at x≈890 and x≈1100 of the 2000-wide frame at 8 000 km. First see whether item 1's fix removes them. If not: paint the weather map's cube faces six colours (a face edge is a great circle, a curve on the disc unless it passes under the eye), and paint where any component of `about` crosses a power of two. `second-run.md`'s own guess was a cube-face edge of the weather map or a far lookup filtered on one side only; the bake writes texel centres and the sampler filters across faces only if the cube view is sampled as a cube, which it is, so the lead doubts it.

### 3. The field repeating from 725 km

The operator: "some more wallpaper beauty". `operator/operator-725km-wallpaper.webp`, `weave-wallpaper-before.jpg`; pose `wallpaper:11.97849,8.60400,724811.6,17.1,14.9`. Blocky camouflage shapes, every one about the same size and slant, with notched edges.

**Reading**: `weatherAt`'s `lump` is one channel of the 64³ shape volume sampled at `stretch = 10` on the `kind` anchor, so it repeats every 110 km along every axis, and it is thresholded hard (`smoothstep(0.3, 0.7, …)`, then `smoothstep(0.4, 0.6, lump)` in `heapsAt`). A hard threshold of a low-resolution tile is exactly a wallpaper of blocky shapes: 1.7 km texels, 110 km period. The `warp` (50 km and 16 km of push) is applied to the deck's detail noise only, not to this lookup. Also `noiseOn` picks its mip level from the unstretched period: the second run counted the stretch in (486d05bf) and reverted it because the weave did not change, but its own note says the 725 km field came out "rounder and more even". That change was right for this defect; bring it back for it.

**Fix directions**: the lumps that gather heaps over 50 km are weather, so they belong in the baked map, which does not tile: `layers`' fourth channel is unused, and `regimeAt` already has `noise3` at any scale (the map is 20 km a texel, enough for a 50 km lump's presence; its edge can then be roughened by the tile at a small amplitude, where a repeat cannot be told). If you keep a tile for it, sample it twice at periods with no common measure and turned against each other, and never threshold a single tile hard. Check the same pose and `closing/orbit.jpg`, `closing/globe.jpg`.

### 4. The orbit

Pose `orbit:8.02614,-5.23094,133462.9,172.3,37.9`; `closing/orbit.jpg`, `weave-orbit-before.jpg`. A lattice (test: jitter off, width 1000), and heaps all of one size. The lattice may be item 1 again at a shorter range (the float's spacing at 1.3e5 m is under a centimetre, so probably not) or item 3's tile. Heaps of one size is the scatter's size law (`mix(sizes.x, sizes.y, size * size)` in `clouds-heaps.wgsl`, the near session's file): agree the change with that session rather than editing it. From orbit the eye wants a range of sizes across fields (the weather's regimes giving small trade cumulus here and large heaps there), which is a number the weather map can carry.

### 5. The high thin layer standing in ranks

`closing/haze700.jpg`'s upper half and `closing/river.jpg`'s sky, milder in `closing/low-up.jpg`: dashes in straight, evenly spaced rows that converge on one vanishing point. `second-run.md` leaves it untested. **Reading**: it is `cirrusOn`. The streak is the shape volume on the `swell` anchor at `stretch = (1, 6, 6)`: a 41 km tile along x and 6.8 km across, read straight, with no bend at all (`weather.warp` is not applied here), aligned with the planet's axes everywhere, and thresholded (`smoothstep(0.48, 0.72, …)`). A repeat of 6.8 km seen from 10 km below is rows. Paint the sheet alone (the deck off) to confirm. **Fix**: bend the lookup at two scales as the deck's is bent; lay the streaks along the local wind, not along a planet axis, and let the direction turn slowly over hundreds of kilometres; make the patches come from the weather's `ice`, and vary the streaks' length and spacing by a second read at an unrelated period. Real cirrus is fibrous and hooked, thin enough that the blue shows through; it is not dashes. Shoot `haze700`, `low-up` and one frame looking straight up.

### 6. The cover and the sticker patches on the globe

From the operator's earlier list, with no frame of its own: on the globe the cloud cover reads as stickers, patches with an outline and one flat tone. Look at `closing/globe.jpg` and `globe-2000-15000km.jpg` after items 1–3, which change the globe more than anything; then judge what is left against a photograph of the Earth from that distance: cover should thin out at its edges, the fronts' commas should have texture along them, and no patch should have a ruled border (a border that follows a weather texel is the 20 km map showing: soften it in `regimeAt` or read the map with a wider filter from far).

## The brief ends when

Items 1–3 are closed with pairs on the board (the weave's pair at 2000 wide, as the operator saw it), 4–6 are closed or written up with what their paint showed, and the final report is sent.
