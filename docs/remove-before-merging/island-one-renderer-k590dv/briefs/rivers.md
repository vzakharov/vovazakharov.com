# Brief: rivers — banks, the shelf, tiles while they load

Branch `claude/island-rivers-banks`, package name `rivers-3`. Read `common.md` beside this file first. Then `docs/island/reports/rivers.md`, `river-water.md`, `river-water-2.md`.

## Yours, and not yours

- **Yours**: `src/island/entities/terrain/drainage/**`, `src/island/entities/terrain/river/**`, `src/island/pages/island/ui/real/rivers/**`; for the loading defect only, `src/island/pages/island/ui/real/land-tiles.ts`, `ui/real/tile-tenants.ts`, `ui/tile-store.ts`, `entities/terrain/{tile,quadtree}/**`; and `src/island/scripts/**` for a way to shoot before tiles settle (tell the lead when it lands, the other packages may want it).
- **Not yours**: `ui/real/clouds/**` (two cloud sessions), `ui/real/sea/**`, `src/nature/**` and the air (the globe-light session). `rivers.wgsl` imports `waterLight` from `sea/sea-water.wgsl`: read it, do not edit it; ask that session through the lead.
- The carve is read by every look's land, the three three.js looks included: a change to `carve.ts` is checked once in `--look plain` too.

## How the pieces fit, as the lead read them

- `carved(network, p, ground, finest)` (`drainage/model/carve.ts`) lowers the land's height near a river. It depends on `finest`, the shortest relief the tile's level of detail draws, in three places: `strength` (a valley narrower than `finest` is left out), `core` (on coarse land, a strip `finest` wide is cut down to just under the water so the ribbon has somewhere to lie), and `wanderAt` (which octaves the banks wander by).
- `settled()` (`settle.ts`) lowers each station's water onto the fine ground, sampled at the station, at its flood's two edges and every 400 m along a segment.
- `riverRibbons()` (`ui/real/rivers/river-ribbons.ts`) draws each river as a level ribbon as wide as `floodOf(flow)`, far wider than the channel, and relies on the carved ground standing over the water to draw the shoreline. Past 1500 m (`RIVER_COARSE_FROM`) `rivers.wgsl` draws the ribbon nearer than it lies (`clip.z *= 1 + 0.03 * far`) because coarse land stands over the water there, and fades the ribbon down to its channel (`mix(1.0, channel, far)`).

## The defects, in order

### 1. Torn banks at rest — the operator: "the disappearing banks haven't gone"

Pose `banks:9.51761,7.78774,64.5,33.0,7.8`. Frames: `docs/island/frames/second-run/operator/operator-banks-torn-64m.webp`, `debug-banks-torn.jpg`, `closing/banks-torn.jpg`. Two things in it: the far ridge has a boxy notch with bare tan walls where the river crosses it, and thin strips of land float in the sky over the ridge.

**The lead's reading, to test before anything is changed.** The network runs on coarse cells and a segment is a straight chord between stations, so a course can cross a spur that stands a hundred metres over its water. There the three `finest`-dependent parts of `carved` disagree between levels of detail by the whole depth of the cut, not by metres:

- `strength` is judged from `least`, the least width a valley of that flow has, not from the width this cut actually has. A cut through high ground is wide (`rim` grows with `ground - water`), but it is judged as narrow, so a coarse level leaves it out and keeps the ridge whole.
- `core` then cuts a V into that whole ridge, `CORE_EASE * finest` either side, straight down to the water however high the ground stands. That is the boxy notch.
- Where `rim` is capped by `reach - half`, the fine level's canyon walls are steeper than `SIDE_SLOPE` allows: the bare walls.
- Two neighbouring tiles of different levels then stand a canyon's depth apart along their shared edge, and the stitch between them is the strip in the sky.

**Tests, with paint**: (a) colour the land by `ground - water` to the nearest river wherever it is over 20 m inside the flood's reach: is the notch exactly where the course crosses high ground? (b) colour tiles by level: does every floating strip lie on an edge between two levels? (c) shoot with `finest` forced to 0 inside `carved` (every level cut alike): if the strips go and the notch becomes one clean canyon, the level dependence is the cause.

**Fix, root first**:

1. **A course should not cross a spur.** Look at `course.ts` and at where stations are placed: before `settled()` runs, relax each station sideways onto the low line of the fine ground (sample across the course within the cell, move toward the lowest, smooth along the course so it does not zigzag, keep confluences' shared places shared). That shrinks `ground - water` along every course and removes most canyons where they come from. It is deterministic and runs in the builder worker; world 1's network builds in about 1.8 s today, keep it under 3 s and say what it costs.
2. **What is left must be the same cut at every level.** The invariant to hold, and to write as a unit test over world 1's courses wherever `ground - water > 30`: _the carved height at one place, at `finest = f` and at `finest = 2f`, differs by no more than relief of that size already differs, never by the depth of the cut._ Judge `strength` by the cut's own width at the point (`2 * (half + rim)`), so a deep wide cut is drawn by every level that can hold it and only narrow valleys fade out; bound how far `core` may lower ground that the finer level leaves standing.
3. A canyon that remains keeps its ground's relief on its walls (the valley already scales relief from the banks to the rim; check it does where `rim` is capped). Canyons as a designed river feature are not this run's.

### 2. Slabs and see-through ground while tiles load

The operator's frames `operator/operator-loading-{1,2}.jpg`: along a river, within a kilometre or two, while flying. `shoot:island` settles every tile first, so you need a frame taken before that: add a flag to the shoot script that takes the frame a given time after the move without waiting for the tiles (software raster loads slowly, which here helps), and shoot the banks pose and the river pose mid-load.

**Reading to test**: a tile still loading is stood in for by its coarser parent, drawn `STAND_IN_PUSH` (3% of the view's depth) behind itself. The parent is carved at a coarser `finest` (defect 1's disagreement: slabs), and the ribbon is biased 3% the other way, toward the eye, so over a stand-in the whole flood-wide sheet of water wins the depth test against ground that should hide it: the ground looks see-through because the water shows through it. The sea had the same fault and `git show debe66a3` is how it was cured there; read it. Paint stand-in tiles one colour and shoot mid-load to see whether every slab and every see-through patch is on one. The cure is likely the same idea (the water over a stand-in keeps the stand-in's share behind itself), plus defect 1's fix making parent and child agree.

### 3. The grey strip

`closing/river.jpg`, x≈400–480; pose `river:-1.18493,6.13635,1063.1,76.4,17.2`: a translucent band twice the water's width, trees showing through it.

**Reading**: between 1500 m and 5000 m two things fade together that must switch together. The vertex's depth bias lifts the whole ribbon, shelf included, over ground that stands above the water; the fragment's `mix(1.0, channel, far)` only half removes the shelf. So in that range the shelf is drawn over the ground and half transparent. Paint the ribbon red where `channel < 1.0 && far > 0.0`: it should be the strip.

**Fix**: the bias belongs to the channel alone. Either the fragment writes its own depth, biased by `channel`, so shelf fragments keep their true depth and the land hides them as it does near the eye; or the ribbon gets channel-edge vertices (five across) and only those and the middle are biased. Prefer the first unless the shoot's GPU cost shows it hurts. Whatever you do, the verdict's pose `rivers-fragments:6.54648,-5.24129,1791.9,197.1,24.1` must still show whole rivers from the air: the bias was added for that.

### 4. The confluence at 466 m

`operator/operator-confluence-466m.webp`, `closing/confluence-466m.jpg`: a pooled, translucent seam where the waters meet, and a flat navy foreground. Not analysed by the lead. Where to look: `river-ribbons.ts`'s `settled` and `pooled`, and `SINK` (a lesser arrival ends half a metre under the river it joins, so two alpha-blended sheets overlap and blend twice, which would draw as a seam); `column = depth * deepShores` making the water as deep at its shores as in its middle (navy, flat). Paint by `settled` and by `pooled` first. One sheet of water should cover any pixel once.

### 5. The hard elbow

`second-run.md` names it with "`along()`'s log", and the log is lost. `along()` in `river-ribbons.ts` measures a bend over a stretch one `shore` long each way and stops short at a course's end, so near an end the two arms are unequal and `across` can turn sharply between neighbouring stations. Find the worst case by script, not by eye: over world 1's ribbons, the largest turn of `across` between adjacent stations of one course; shoot it from 300 m; then fix what the frame shows.

### 6. The lake's staircase

A lake is as coarse as the network's cells (`waterAt`, `lakeCells`, `lakeShores`), so its shore is a staircase. Only after 1–5. Direction: a lake is level water, so it is drawn as the sea is, at its shore's height wherever the fine ground lies under that within the lake's basin (its cells and a ring around them), and the ground draws the shoreline.

## What must stay as it is

`closing/confluence-8km.jpg` (three waters meeting clean), `closing/valley.jpg` (no rows of trees), `closing/river.jpg` (but for the strip); the verdict's `bank-straight:6.50770,-5.23946,57.2,230.3,11.4` and `bank-sawtooth:8.86800,-5.90742,29.9,260.1,10.5`, which the second run cured (banks that wander, no sawtooth, water that moves as waves). The drainage tests stay green and the network is still built in the worker.

## The brief ends when

Defects 1–3 are closed with pairs on the board, 4–6 are closed or written up with what their paint showed, and the final report is sent.
