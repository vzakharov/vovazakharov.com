# River water: final report

Session `session_01WLCYzw7Vo1TTER9UtswK4c`, branch `claude/island-river-water`, branched from the lead's head 0e341a2e. Frames: `docs/remove-before-merging/frames/river-water/`, `<shot>-before.jpg` from 0e341a2e and `<shot>-after.jpg` from this branch's head, all `--look real`, world 1, 1280×800, WebGPU.

## What stands

- **The water lies in its channel.** The ribbon is three vertices a station — a shore, the middle, the other shore — reaching out to `shoreOf(flow)` (`drainage/model/carve.ts`: the river's half width plus the bank's run up to the water), so the carved banks climb out of it and the land's own depth draws the shoreline. No near fade: a narrow river keeps 1.5 px and covers its pixels by its share of them. Past 1.5 km the ribbon is drawn up to 3% nearer than it lies, where the land is drawn coarser than its valleys are cut.
- **The channel is always cut whole.** `carved()` cut every river by `smoothstep(0, full, flow)`, so a river short of the network's `full` flow stood under a few metres of uncut ground — the confluence frame's southern tributary vanished that way once the slab stopped standing over everything. The channel out to its shore is now cut to the full wherever the river flows; only the valley's sides still fade in from the head.
- **Lit as the sea is lit.** The sea's recipe — sky mirrored through the facets of the air's sky table, sun and moon glitter, Fresnel, upwelling, the bed through the shallows — moved out of `planet-sea.wgsl` into `ui/real/sea/sea-water.wgsl` (`waterLight`, `WaterLit`, `WATER_BRIGHTEST`); the sea and the rivers both import it, the sea keeping its FFT waves, foam and seabed. A river brings four sine ripple trains running down its flow at 0.8 m/s, as slope where a pixel resolves them and as slope variance (`Waves.spread`) where it does not, a silt bed, and its column (channel depth in the middle, nothing at the shores). Out through `throughAir`.
- **No trees in the channel.** `TreeGround.wetAt` (`waterAt(rivers, p).river > 0`, out to the shore) keeps trees, undergrowth and logs out; the far canopy reads each tile's forest-cover attribute rather than the placed trees, so `tileCover` takes the same test (`wetOf` in `lib/world-ground.ts`).
- **Confluences and bends.** The largest river arriving at a confluence runs on into the leaving reach: both stations there take one line across. A bank on the inside of a bend is held to 0.9 of the bend's radius, measured over a stretch of the course as long as the river is wide either side — across a confluence too — so a wide river turning at a junction does not fold its inner bank into a wedge. A smaller tributary ends square to its own course inside the main river's water.
- **The mouth** fades the river's water out between 0.6 m and 0.05 m over the sea, where the sea's own surface takes over.

## Which frames to trust

`valley-1500` is the strongest: water in its channel, the shallows showing their silt bed at the shores, no crowns. `upstream` shows the water lying against its banks with the trees standing back, but its ripples read as regular rings near the eye — four sine trains beat into a visible pattern (see Left) — and the near bank is a straight green wall where the carve's bank meets the coarse tile. `confluence` shows the tributary back, cut into its valley and ending inside the main river; the main river's outer bank turns a sharp corner at the junction and a small flap of water shows there. `mouth` shows the river meeting the sea at sea level, but the river reads paler than the sea because the eye sees it at a grazing angle — a mirror of the pale horizon — and the sea steeply; the line where they meet is visible. The 10 km pose was not re-shot.

## Cost

- One draw, as before. Vertices: 156 B a station against 88 (three of 13 floats against two of 11), so about 23 MB a world against 13.2; indices double, about 7.2 MB against 3.6.
- The fragment runs four ripple trains and the sea's facet loop per river pixel; frame times in the shoot logs are within the noise of the before set.
- Building the ribbons walks the course a river-width either side of every station for the bend; not measured, linear in stations × stations-per-width.

## Edits outside my files

- `ui/real/sea/sea-water.wgsl` (new) and `ui/real/sea/planet-sea.wgsl`: the shared water light moved down; the sea's look is unchanged by construction (same code, same order), not pixel-checked against the cube — nothing under `src/nature/shared/` changed.
- Trees' placement where it reads the river: `model/tree-placing.ts` (`wetAt` on `Grounded`), `model/undergrowth.ts`, `model/forest-floor.ts`, `model/forest-cover.ts` (`tileCover`'s `wetAt`), and their tests' fixtures.
- `lib/world-ground.ts` (`wetOf`) and `lib/tile-worker.ts` (passes it to `tileCover`).
- `entities/terrain/index.ts`: exports `channelDepth`, `shoreOf`, `waterAt`.

## The poses

World 1, as `lat,lon,height,heading,pitch`:

- `mouth`: `11.02598,-0.63811,133.4,96.8,-0.4`
- `upstream`: `11.02853,-0.61172,106.8,73.5,4.3`
- `confluence`: `14.87863,-1.84931,947.8,291.5,2.9`
- `valley-1500`: `-2.3006,-2.7891,1500,290`

## Left

- **The outer bank of a sharp turn is a corner.** The course turns at a station, so a river wider than its turn shows a mitred outer bank; rounding it wants the course itself bent (`course.ts`), not the ribbon.
- **Regular ripples near the eye**: four sine trains of fixed direction beat into rings a viewer can see from a hundred metres; they want more trains of spread directions, or a scrolled noise normal.
- **The mouth's colour step**: river and sea are lit alike, but seen at different angles they differ, and the hand-over is a fade over half a metre of height rather than a blend of the two surfaces.
- **Water over a hollow**: a station's water is the filled surface less the valley's depth, and where the ground under it lies lower still (a station 47 m over its ground in the confluence pose's tributary) the ribbon stands in the air; not seen in the four frames.
- **The 3% nudge past 1.5 km** is a depth fudge for coarse land; a ribbon there can show a little up the bank.
- Lakes, rivers from orbit, displaced waves and flow beyond scrolling ripples, as briefed.
