# The sea on the planet: brief and handover

The package did not land in this run. This file is what a later sea session starts from: the lead's brief as it was given, the lead's later changes to it, and what the session that held it found and built.

## The brief, verbatim

You are a member of a team run by a lead session (`session_01WLCYzx9AHgVwSKJhKGdUch`). Your package: **the sea on the planet** — the cube's sea, which today lies on one flat plane around one beach, drawn on the island's sphere in the look `real`, from a swimmer's eye at the inlet to orbit.

Read first, in this order, with `Read`:

1. `docs/plans/island-one-renderer.in-progress.md` — the whole run; § "For every team member" binds you (English; your branch alone; gates; no PR; look at what you draw; a frame for the board is a before/after pair; report by `send_message` to the lead). § "The operator's standing rules" too: the target is an M2 Pro at 60 fps. (Read it on the lead branch after the merge below — the copy on your starting checkout is older.)
2. `src/cube/CLAUDE.md` and `.claude/rules/masd.md`.
3. `src/nature/shared/{seaface,sea,swell,shore,water,world}` — the sea as the cube draws it — and its worked consumer, `CUBE_WORLD` in `src/cube/widgets/outdoors/scene/lib/outdoor-shaders.ts`: the four world slots (`SUN_SHADOW`, `GROUND_SHAPE`, `GROUND_WETNESS`, `SHORE_WATER`) supplied through `worldSource(roots, world)` / `supplies(slot, listing, ...needs)`.
4. The renderer you draw in: `src/island/shared/frame/` (`Layer`, `Stage`, `PassShape`, the frame block), and `src/island/pages/island/ui/real/` — `layers.ts`, `tile-tenants.ts`, `stage.ts`, `slots/sea.ts`, `cover-layer.ts`, `flat-sea.wgsl`, the `land-*.wgsl`.

## Where you stand

Your branch is `claude/island-sea`, cut from `claude/island-real-renderer` (the renderer session's, `session_01WLCYzyBC6X23XW5L3Ne5hb`, still moving). Your checkout starts on that branch at 1afd0a5f, which does **not** yet contain the lead branch — and the lead branch (`origin/claude/island-one-renderer-k590dv`) is where `@/nature/shared/*`, the frame kit (`@/gpu/shared/*`), the air tables, the climate and the drainage live. So your first act is: create `claude/island-sea` from where you stand, then `git fetch origin claude/island-one-renderer-k590dv && git merge origin/claude/island-one-renderer-k590dv`. It conflicts in exactly one file, `src/island/scripts/shoot-island.ts` (both sides added to the shoot script); keep both sides' additions. The renderer session has been told to make the same merge on its own branch and then to present through the kit and put the air tables on the stage. When it pushes that, merge `origin/claude/island-real-renderer` into yours, and where its resolution of `shoot-island.ts` differs from yours, take its version whole. Check for its pushes before each of your steps — it owns the stage you stand on.

**Yours**: `src/island/pages/island/ui/real/slots/sea.ts`; a directory of your own beside it for the sea's layer and shaders (`ui/real/sea/`, or wherever MASD and the 400-line cap send it); and `src/nature/shared/{seaface,sea,swell,shore,water}` for exactly the generalising your package needs — on one condition: **the cube does not change by a pixel**. `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out` before your first edit there and after your last, differing pixels counted; the outdoors move before you held 0.000 % across six eyes, and that is your bar.

**Not yours**: `stage.ts`, `layer.ts`, `tile-tenants.ts`, `real-painter.ts`, the land shaders, the other slots. What you need changed there you ask the renderer session for by `send_message`, and name in your report to the lead; the one exception is an import line a move forces.

## What the sea has to become

The island's three.js sea (look `fine`) is what the operator sees today and is the "before" of every pair you shoot; the cube's sea (`pnpm outside:cube`) is the quality to carry over. `real` currently draws `flat-sea.wgsl`: the sphere in one colour. The operator looked at that frame and said both three.js looks beat it — your package is half of the answer (air and sky, on the renderer's side, are the other half).

What the session that moved the cube's outdoors into `nature` found will not survive a sphere as it stands — this list is your work, not a warning:

- `seaface` writes three colour targets plus fragment depth and reads its wave maps at bind group 1 — the cube's pass layout. In `real` a layer draws into whatever `PassShape` it is handed, and group 2 is being given to the air tables. The targets and the wave maps' group should become the consumer's choice.
- Distance from shore is `length(xz)` from an origin with `SHORE_RADIUS = 30`. On the planet the shore is wherever the land's height crosses sea level; that belongs behind `SHORE_WATER`.
- The sea is one flat tiled plane. On the planet it is a sphere of radius `R`: near the eye a displaced surface with the FFT cascades, farther out normals only, and from altitude no geometry at all — the waves' slope variance turned into the roughness of a glitter lobe, so the sun's path on the water and the glint from orbit come out of the same numbers as the chop at your feet. The wave maps need a mapping that shows neither a seam nor a pole: a tangent frame anchored near the eye, triplanar, cube-face — your call, justified by frames.
- `SWELL_COURSE` is one heading for one beach. Keep one for now if it must be one; say what a planet needs.
- The fitted sky the sea reflects assumes an eye at sea level and one sun height. The air tables (`@/nature/shared/air`: `airSky`, `airSunlight`, `airSkylight`, `airReach`) replace it; the renderer is putting them on the stage. Until that lands on your base, light from the frame block's lamps, behind one function you swap later.

Two facts about the pass that shape the design:

- Depth is `depth32float`, cleared to 0, compare `greater`, 4× MSAA, and is not readable by a later layer in the same pass. So the sea cannot ask the depth buffer how deep the bottom is. Two honest routes: the land fragment tints what lies under water (the renderer has been asked to leave a named WGSL call site in the land fragment for you — ask it for the name), with the sea drawn over it thin in the shallows; or the sea lodges on tiles through `tiles.lodge({ make, free, show })` and carries the seabed's depth per vertex from the tile it stands on. Or both. Choose by what the shore looks like at 2 m.
- `Layer.prepare(view)` gets no command encoder today. Your wave maps need a pass of their own each frame. The renderer has been asked whether `prepare` gains the frame's encoder; until it answers, make and submit your own.

## Steps, each ending in a pushed commit and a pair

Shoot with `pnpm shoot:island --world 1 --backend webgpu --look <look> --size 1280x800 --shot name:lat,lon,height[,headingDeg[,lookDeg[,hours]]]`; the inlet's beach is `19.968,4.751`. In this container the WebGPU adapter only appears with `CHROMIUM_FULL_AS_SHIPPED=1` in front of the command. A frame takes minutes on the software rasterizer; never two shoots at once.

1. **Open water near the eye.** The cube's surface, light and foam on the sphere, from 2 m to about 1 km up, facing out to sea from the inlet. Pair: `fine` before, `real` after, same pose, at 2 m and at 100 m.
2. **The shore.** Shallows that show the bottom, the colour deepening with depth, foam and wet sand where the swell meets the beach — at the inlet's beach from 2 m, looking along the waterline. Same pair.
3. **From height.** 10 km (the first-tile pose in the plan: `19.968265,4.750977,10000,0,0`) and from orbit with the sun low enough to lay a path on the water. No tiling visible, no seam, no popping band where displacement hands over to normals and normals to the lobe. Same pair.
4. **Cost.** What the sea costs per frame at each of the three heights — passes, draws, texture reads — and what you would cut first to hold 60 fps on an M2 Pro. Numbers, not adjectives.

Report to the lead after step 1 (branch, head, the pair's paths, what you asked of the renderer) and at the end, as the plan's § "For every team member" says. Commit frames as JPEGs under `docs/remove-before-merging/frames/sea/`. If a step turns out to be three steps, say so in a message rather than going silent: a half-built sea that is pushed and described beats a whole one nobody has seen.

## The lead's changes of 08:07Z, folded in

- **Base**: merge the lead branch `origin/claude/island-one-renderer-k590dv`, not the renderer's branch; it carries the renderer, the trees and the whole of `nature`.
- **The product is narrow**: the inlet in world 1 (`19.968265,4.750977`) seen from 2 m, 25 m and 10 km in `real`, with the cube's FFT sea on the sphere — depth colour over the shallows, foam at the shore, no visible 256 m repeat — beating `fine` in a before/after pair at each height. Orbit is a stretch: a sea that reads as water from 300 km without glitter is enough. The swimmer's eye under water is out.
- **The renderer owns `ui/real/` except `ui/real/sea/`**; agree the seam with it by `send_message`, merge its pushes, write colour that is right in linear HDR.
- **Budget is rationed**: a flat-patch sea that follows the eye and holds from 2 m to 10 km is an acceptable first landing if the sphere proper turns into a swamp.
- At 08:26Z the lead took the package off this run: the operator wants new things visible (climate, rivers, detailed trees) before the same scene redrawn. The sea waits for the next run.

## What this session found and built

### State of the branch

- Everything written is pushed and seen in frames at 2 m, 100 m, 10 km and 1500 km; the pairs are under `docs/remove-before-merging/frames/sea/`. "The second run" below says what the frames showed and what changed for them.
- The lead branch is merged at 0ed1486c. The ten gates and `lint:files` on the changed files are green.
- `ui/real/flat-sea.wgsl` and its generated file are deleted here; `slots/sea.ts` points at `ui/real/sea/sea-layer.ts`.
- The brief's 2 m pose faces forest, not water: at `19.968265,4.750977,2,0,0` `fine` shows tree trunks. From 100 m at the same place the inlet lies a few hundred metres to the west.
- `fine` does settle under `--backend webgpu` on the software rasterizer here (two frames, 12–15 ms each once loaded); the build before a shoot takes about five minutes.

### What in `nature`'s sea assumes a flat plane and an origin

- **The frame.** `sea.wgsl`, `sea-light.wgsl`, `sea-surface.wgsl`, `sea-foam.wgsl`, `sea-shore.wgsl` and `water-body.wgsl` import the cube's `outdoor_frame::frame` at group 0, which collides with the island's `frame`; the assembler concatenates whole modules, so importing one function from any of them drags the cube's frame in. What is frame-free and importable today: `sea-lobes.wgsl` (`Waves`, `facetsOf`, `glint`, `skyLod`, `upwelling`, `BED_SHOWS`, `SUN_SINKS`), `sea-lace.wgsl` (`FOAM`, `whitecaps`, `laceAt`, `frothed`), `water-light.wgsl` (`fresnel`, `kept`, `DROWNED`), `water-optics`, `sea_tables` (`CASCADES`, `SIDES`), `sea_numbers`. The first two were split out here, with the cube's arithmetic kept in its order.
- **The plane.** Slopes are a height's gradient along world x and z, y is up everywhere, and a wave-map texel is addressed by `xz / SIDES[i]` from a world origin. Lobe mathematics (`facetsOf`, `glint`) wants directions in a frame with y along the mean normal.
- **The shore.** `shoreAt`, `offshore`, `calm`, `groundHeight` and `sunShadow` read the cube's own ground and its one inlet; nothing of them carries over. The swell (`SWELL_COURSE`) is one heading on a plane.
- **The wave field itself is clean**: `createWaveField(device, SEAS)` gives `{shift, slope, moment}` 2d-array views and `run(encoder, {seconds})`, with no frame in it. Its tiles are 3200, 200, 25 and 3.2 m (`CASCADES[i].tileSide`).
- Codegen traps: a cross-slice WGSL import resolves through the target's `index.ts`, so a new module is exported from the barrel; codegen loads the barrels, so a barrel naming a file not yet generated breaks it (generate with the old barrel first); an unused import fails it.

### What is built, in `ui/real/sea/`

- `planet-waves.wgsl` — the wave maps laid **triplanar in the planet's axes**: a function of place alone, so no seam and no pole. Each cascade's phase comes from `eye mod tileSide` per axis, computed in float64 on the CPU (`sea-layer.ts`), plus the place about the eye. A plan gradient is carried into a local frame (east-ish, normal, north-ish) and its covariance with it. Where two layings meet, the sea is the mean of two seas; whether that shows is a frame's to say.
- `planet-sea.wgsl` — `seaLight(place, normal, across, down, column)`: mirrored sky, sun and moon glitter, body, whitecaps, the bed through `column` metres of water, the wind's waves stilled as it shoals, a surf band on the last 0.7 m. Also the sphere found per pixel (`seaSphereFragment`), a backdrop at the far plane.
- `tile-sea.wgsl` and `tile-sea.ts` — a tenant lodged with `tiles.lodge`: every tile already carries a `sea` mesh at level 0 and `floor`, the ground's height under each of its vertices (`lib/tile-worker.ts`), so the sheet is drawn with the bed per vertex and needs nothing from the land. Whole tiles are drawn before stand-ins, which are pushed back by `STAND_IN_PUSH`. The sheet is drawn up to 0.5 m of ground above the water and the depth test makes the shoreline.
- `sea-lamps.wgsl` — the one module that says what lights the sea: the air's tables, and the frame's moon.
- **No displaced geometry**: the surface is flat with normals from the slope maps at every height. The `shift` maps are bound and unread.

### What the renderer's seam offers today (lead branch at c57aebae, renderer 33859fc1)

Not merged here, and read only from the lead's message: `prepare(view, encoder)`, so the FFT passes can go into the frame's encoder; `underwater(colour, depth, about)` in `ui/real/slots/underwater.wgsl`, a call site in the land fragment for ground under water; `Stage.airLayout` at group 2 with the air tables; `matteInAir` and `throughAir` in `src/island/shared/frame/air-lit.wgsl`; an HDR frame. Three questions to the renderer went unanswered: the scene target's format and units, the functions for sky radiance along a way and the sun's transmittance, and whether aerial perspective is a later pass or each layer's own.

### The second run, 2026-12-03 from 09:38Z

- The shaders compiled at the first frame once two import paths were put right (`COVER`'s `coverVertex` with `rayThrough`; `super::super::land_constants`).
- **Lit from the air** (`sea-lamps.wgsl`): the sun is `airSunlight(0, lift) / π`, the fill `airSkylight(0, lift) / π`, the mirrored sky `airSky(way)` fading to the fill between 2 and 20 km of eye height because the sky table is the sky about the eye; every pixel goes out through `throughAir`. The pipeline layout is frame, the sea's own group, `airLayout`. `field.run` is in the encoder `prepare` is handed.
- **The shore pose** is `19.968265,4.7460,2,270,0`: the eye stands on the beach, the waterline runs away to the right. `4.7475` stands in the water, `4.7490` in forest.
- **The sphere is a backdrop.** Every tile whose lowest point is at or under the sea carries a sheet, all-sea tiles too (`lib/tile-worker.ts`), so the sheets are the sea wherever tiles are in hand. The sphere writes no depth, draws at the far plane after the sheets and passes only where nothing has drawn. The sea is drawn after the land (`layers.ts`), so water the land hides is never lit.
- The eye's line is held 0.004 above the mean surface before the lobes are asked (`LOWEST_EYE`); a sheet at the horizon sags under it otherwise.
- **The black block under the sun was the air's, not the sea's**: `air-reach-bake.wgsl` stores glow over the share of the ray's stretch, and for rays just over the horizon toward the sun that passes 65504, so the rgba16float texel is an infinity. A lookup that blends two of them gives no number, per channel and red first; far land at the sun's bearing came out NaN, and the bloom's coarse levels spread it into a block. Found by marking scene pixels over 30000, under 0 and non-finite in the lens with the glow off. The bake now stores at most 65504 (`glowStored`), which leaves those texels' glow short of true; a store that does not divide by the share where the stretch runs to the air's top would be the full answer.
- **The cube is unchanged, counted against a shoot that is not itself steady.** `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out --out <abs dir>` on the lead's 1d2ddd2f (a worktree with its own `node_modules`; a symlinked one fails the build) and on abd3ae9e, compared pixel by pixel. Two shoots of one tree differ by 110 to 300 thousand pixels in a frame, each frame landing in one of a few states, so a tree is compared across several shoots: `wake-cube`, `ladder-foot` and `doorway-out` are 0 pixels between the baseline's first shoot and the head's second, `wake-sea` 0 between the baseline's second and the head's first and third.
- **What the sea costs**, as the code counts it: one compute run of the wave field a frame, in the frame's encoder; one draw a shown sheet and one for the sphere; a sea pixel reads the wave maps eight times where one laying of the triplanar holds (four cascades, two maps each, up to three layings where axes blend), the sky table three times, the sun and sky light tables once each and the two reach tables once. At the inlet from 100 m: 1107 draws and 8 uploads of 20.7 kB for the whole frame, against 1015 and 6 with the flat sea. Frame time on an M2 Pro is not measured: this container draws on a software rasteriser.

### What is left

1. **A river mouth has not been looked at.** No frame here shows one and the rivers' notes record no pose; where a river's own water meets the sheet is unjudged.
2. **Frame time on an M2 Pro**, which only that machine can give.
3. **The air's glow store** past the 65504 cap: the texels for rays just over the horizon toward the sun hold less than the true glow.
4. Small pinkish specks at island edges in the shallows from 10 km, a pixel or two each; unexplained.
5. Displaced geometry near the eye: a ring mesh about the eye dropped onto the sphere, displaced by `shift`, fading out by a few hundred metres and with height.
