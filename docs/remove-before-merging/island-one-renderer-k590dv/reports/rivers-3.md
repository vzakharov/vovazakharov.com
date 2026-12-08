# rivers-3 — the third run's rivers

Branch `claude/island-rivers-banks`. Frames are under
`docs/remove-before-merging/frames/rivers-3/`. Poses are world 1, given as
`lat,lon,height[,heading,look]`.

| #   | Defect                         | Verdict | Fix                   | Pair                       |
| --- | ------------------------------ | ------- | --------------------- | -------------------------- |
| 1   | Banks torn into strips at rest | fixed   | d484047a0             | `banks-*` (516c7cc93)      |
| 2   | Slabs while tiles load         | fixed   | d484047a0 / b3be01d64 | `loading-*` (0f9df1920)    |
| 3   | Grey strip from a kilometre up | fixed   | b3be01d64             | `grey-strip-*` (db68cebf1) |
| 4   | Seam at a confluence           | fixed   | bf697f593, 23ad3d00e  | `confluence-*` (316c71993) |
| 5   | Hard elbow                     | fixed   | 3b6b07125             | `elbow-*` (6190a2e30)      |
| 6   | Lakes not drawn                | fixed   | 68e358d2b             | `lake-*`                   |
| 2'  | Flood-width rectangle          | fixed   | 784cc26e1             | `flood-rect-*`             |
| 6'  | Trees in a lake                | fixed   | cc6bd0871, 070b6ea71  | `trees-*` (138ee4c18)      |
| 6'' | Cloud bitten by lakes at orbit | finding | —                     | `lake-orbit-cloud-crop`    |

## 1. Banks torn into strips

Each level of detail cut a river's banks to its own resolution. Where two
levels met, the bank stepped, and at rest the steps read as strips. d484047a0
cuts the banks alike at every level, so neighbouring tiles agree. Pose
`banks-torn:9.51761,7.78774,64.5,33.0,7.8`.

## 2. Slabs while tiles load

The slabs are a mixed state: fine tiles beside stand-ins. A uniformly coarse
view never shows them, which is why holding back every tile finer than level
9 drew a clean frame. A diagnostic build, never committed, holds back the
tiles at level ≥ 10 whose x + y is odd. At pose
`river:-1.18493,6.13635,1063.1,76.4,17.2` base 4fb76d4b5 then shows the
operator's frame: pink upright slabs, dark purple patches, a flat blue-grey
slab. Head shows none of them. The cure is d484047a0 (a stand-in's banks
stand where a fine tile's do) together with b3be01d64. I did not bisect
between the two.

The residual, a flat grey rectangle of the ribbon's full flood width on a
stand-in square, came from `STAND_IN_PUSH`: the stand-in's land draws 3 %
behind where it lies, and the ribbon over it did not, so its shelf stood in
front of the banks. 784cc26e1 hands the rivers layer the frame's stand-ins
(their side planes, holes for the finer tiles drawn over them) and pushes the
water back by the same share over them. Pair `flood-rect-*`, same pose with
the half-held build; pixels change only inside the two rectangles. Cost: one
storage buffer, rewritten each frame, and a loop per ribbon fragment over the
stand-ins in view, empty once the view settles.

## 3. Grey strip

The ribbon's depth bias lifted the whole flood, including its shallow edges,
over the coarse land, and from a kilometre up those edges read as a grey
strip. b3be01d64 lifts only the channel, and only far off. Its cost is that
the fragment writes `frag_depth`, which turns off early depth testing for the
ribbons. Pose `valley-1500:-2.3006,-2.7891,1500,290`.

## 4. Seam at a confluence

Two ribbons overlapping at a confluence blended twice. The wedge between
them read as a seam. bf697f593 has ribbons write depth and draws segments by
flow, greatest first; a lesser arrival lies `SINK` under the river it joins,
so a covered pixel blends once. Pose
`confluence-466m:12.15963,0.15742,466.0,4.4,4.3`. A small tip and sliver
remain where the arrival stands over the joined water before it settles.

## 5. Hard elbow

The brief guessed that `along()` stopped short at a course's end. Paint and
a scan across world 1 point elsewhere. `along()` walked whole stations, so
each arm overshot by up to a full segment, and courses have legs over a
kilometre long. Between neighbouring stations an arm jumped from 620 to
1721 m, and `across` turned 150° and more in one segment. The ribbon folded
into a pale, stair-edged wedge, or cut straight across the water.
3b6b07125 lets the arm's end slide within the segment it reaches. The
sharpest turn of `across` between neighbours falls from 170° to 87°, and
turns over 90° go from 14 to 0. A test with close-set stations running into
a long leg fails on the old code with a 60° jump. Poses
`e2:4.35332,17.00961,300,0,-35` and `e3:19.59181,7.59674,300,0,-35`.

What remains:

- **Pale wedges where a course winds within its own flood.** The e2/e3
  water is not a lake (`waterAt` gives `lake: null`): it is one river, flow
  805 and 1424, whose course winds within 120 m, well inside its 690 m flood,
  so the ribbon lies over itself at one water height and strict `greater`
  kept whichever segment drew first. b3ad43078 draws deeper water nearer
  (`RIVER_DEEPER`), which took away the dark triangles and e3's stair strip
  (pair `overlap-e*`). Soft pale wedges remain, cut by straight lines where a
  segment ends, because the depth profile they compare is made up — deep in
  the middle, nothing at the reach.

  The cure is the depth of the real ground under the water: the land's depth
  read in the ribbon pass. Not started. Its cost: the scene pass splits after
  the trees, its 4× colour (rgba16float, about 66 MB at 1080p) stored and
  loaded again, and the 4× depth (about 33 MB) copied each frame for the
  ribbons to read, all in `shared/frame`'s stage.

- **One true cusp in a course** (16.20838,16.32481): the drainage course
  itself doubles back 172° over a 4 m step. Its raw path turns 180° between
  two cells' river points, and one pass of corner cutting leaves 179°. It is
  the only reach in the world turning over 120° after curving, and its
  ribbon now turns 87°.

## 6. Lakes

The real look drew no lake: no layer under `pages/` read `lakeCells`, so
world 1's 24 lakes (3617 cells) were dry land. 68e358d2b draws them in the
rivers layer, lakes first, then ribbons, both against the land's depth:

- **Where.** A sheet of 4×4 quads at the shore's height over every lake cell
  and every rim cell — a cell beside a lake whose ground stands strictly
  over the shore (`rimCells`). The outlet's ground equals the shore exactly,
  so strict `>` leaves it out with every other ring cell at or under the
  shore; those drain away and draw no water.
- **How much.** Each vertex blends its four nearest cell centres: a lake
  cell shows 1 with column shore − its ground, a rim cell shows 0 with
  column 0, a dry cell −1. Alpha fades 1 → 0 across the rim, times
  `smoothstep(0, RIVER_THIN, column)`, so the land's depth test draws the
  shoreline where the fine ground climbs out and the water thins out before
  the rim cell ends.
- **Shading.** The sea's `waterLight`, calm (spread only), over the column.

What leaks: about half the fine-ground samples inside kept rim cells lie
under the shore, most by over 20 m (lake 3: 1195 of 2048, 1018 of them
deeper). There the sheet stands over ground lower than the lake, faded by
the rim's alpha. No lake sample lies in the sea (0 of 57k); world 1 has no
coastal lake cell. No lake is perched at cell level; the highest stands at
854 m (24.300,-0.659).

Pairs `lake-*`, real look, before 19278d82e: `lake-300`
(7.64984,2.47607,300,0,-20), `lake-5k` (same, 5000,0,-40), `lake-high`
(24.300,-0.659,3000,0,-30), `lake-orbit` (8,6,1500000). The water lies level
and the fine ground draws its shore along the slopes' contours. None of the
four frames shows a faded sheet over a slope past a rim's crest, so the
water is not cut where the ground rises back over the shore. What they show
instead:

- **Trees stood in the water** (`lake-300`'s shoreline; the speckle past
  `lake-5k`'s shore). cc6bd0871 and 070b6ea71 keep a tree off ground under a
  lake's level wherever the sheet shows at least half: `lakeWaterAt` reads
  the level and the same four-centre blend `lakeSheets` draws, and the
  forest's cover, undergrowth and floor ask the same `wetAt(p, height)`.
  `lake-300` draws 873 trees → 312; `lake-5k` loses its speckle (2605
  pixels change, nothing else). The bare band past `lake-300`'s shore is the
  forest's own edge: a same-head before/after diff leaves it untouched.
- **A cloud's edge looks bitten** at `lake-orbit` (`lake-orbit-cloud-crop`,
  before over after): dark water blocks show through its thin lower-left
  edge. Not a depth fault: a paint (sheets solid green under `DECK_FLOOR`,
  red over) has all but two sheets green, and their green fades with the
  cloud's brightness over them (green excess 62, 50, 38, 27 as the no-lake
  frame's luminance runs <110, 110–140, 140–170, >170), so the clouds draw
  over the lakes. Thin cloud lets dark, sharp-cornered water through where
  it lets pale land through unnoticed; the cure, if wanted, is the sheets'
  orbit look, not the composite.
- **The orbit look — dark blocks with cell outlines — is the rim fade at cell
  size**: one sheet per ~9.8 km drainage cell, fading across a whole rim
  cell, so from orbit each lake is its cells' squares with soft edges.
- **In the fine look's own water colour a lake would most likely go as
  dark**: the real sheet is the real sea's `waterLight` over a column of
  tens of metres, and the fine sea's `seaColour` darkens with depth over its
  bed the same way. Untested: the fine look draws no lake, and settling it
  takes a lake sheet in that look.

Cost: the stand-ins' loop now runs per lake fragment too. It is bounded by
the stand-ins and holes in view, which the frustum already culls: at most
168 at `lake-300` (151–242 across the other poses, 32 at `slant300`), it
exits at the first plane that holds, and it is empty once the view settles.
If a real GPU ever shows the loading frame suffering, the cure is a
water-reach cull: hand over only the stand-ins whose tile holds lake, rim or
river cells.

## Far rivers over clouds

From orbit the channel's lift (§3) drew rivers in front of the clouds, which
composite by the depth test alone. 5403d0aa0 and 591db87fc cap the lift so
the water rises no higher than `RIVER_UNDER_DECK` under the deck's floor
(`DECK_FLOOR`, 600 m); 81c0da4a8 measures that cap along the ray, where a
lift L raises the water by L times the ray's share along the zenith, so the
cap is room ÷ that share. Pairs `deck-*` and `lift-*`, poses `orbit`,
`globe15k-h6`, `slant300`. Coarse land over river water at globe15k stands
184 m at the median and 341 m at p90, under the 550 m the cap allows a river
near the sea looking straight down; the last percent, up to 574 m, can hide.

## Hairlines over clouds — written up

From 700 km up a one-pixel line crosses the clouds (`globe8k`, x≈1098 from
y 466 to 767; faint at `wallpaper`). Two builds, the lead's time box, did not
name the cause; what they pin down:

- **It needs clouds over land.** The sky, land and clouds alone draw it; land
  and sky alone do not. With the cloud show pass's `depthCompare` set to
  `always` it is gone, so it is the depth test that lets the sky through.
- **It runs along a border between two land tiles.** A height − level paint
  puts the border exactly under it, with the ground flat across it (no skirt,
  no stand-in). The cloud front itself is smooth there.
- **It lives in the samples.** With MSAA off (`SAMPLES = 1`) the globe8k line
  is gone: darkened rows at its column fall from 394 to 157, other columns
  stay (209→211, 178→171), and the crop shows no line.
- **The tiles do not share an origin**: each carries its own float32
  camera-relative `piece.xyz`, about 0.06 m apart at 725 km — too little to
  matter against a cloud front hundreds of metres off.
- **It is not alpha-to-coverage.** With the land's
  `alphaToCoverageEnabled` off and MSAA on, the line stays at full strength
  (403 darkened rows against 379 on the reference frame).

Left open: per-sample depth at the border, which the |rasterized −
recomputed depth| paint would test. Not pursued: a one-pixel line seen only
from 700 km and more.

## Regressions

Shot on the final head:

- the poses in `tmp/rivers3/poses.txt`;
- `river` and `bank-straight` once more with `--look plain`.

Real look, at 2f7a9c9d0, all eleven frames read by eye: nothing new. Banks
hold at rest (`banks-torn`, `bank-straight`, `bank-sawtooth`), both
confluences draw one water, `river` and `valley-1500` keep their course,
`fragments` and `slant300` show no river or lake over a cloud, and
`lake-high` is pixel-identical to its `lake-high-after`. `e2` keeps the soft
pale wedges § 5 leaves open, no worse. The plain look draws no water;
`river` and `bank-straight` show the carved course alone, and nothing on
this branch reaches that look.

Gates green at the same head: typecheck, lint:files, format:check,
lint:fsd, check:masd, check:cycles, masd:clusters, check:poison,
type-overlap, knip, test.
