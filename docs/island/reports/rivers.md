# Rivers: final report

Session `session_01WLCZ111UWP7u4hHozNxAKA`, branch `claude/island-rivers`, final head e7e3eb1b, merged into the lead branch at 5174093a. Frames: `docs/remove-before-merging/frames/rivers/`.

## What stands

- **Rivers are drawn in `real`**, as ribbons draped on the ground: `src/island/pages/island/ui/real/rivers/` (`river-ribbons.ts`, `rivers.wgsl`, `rivers-layer.ts`, a test) behind `ui/real/slots/rivers.ts`. One static vertex buffer per world, built from `network.stations`; one indexed draw after the trees, no depth write, clip z pushed by 3%. A ribbon is never thinner than 1.5 px and fades in between 250 m and 600 m from the eye, so a river is not a hard stripe under the feet.
- **The valley carve stays** (`src/island/entities/terrain/drainage/model/carve.ts`). The first cut was a 255 m canyon; the rim is now widened by the real depth of the cut at a 0.2 side slope.
- **The seam**: `layers.ts`, `tile-tenants.ts` (`LayersWorld.rivers`, `NO_WORLD`), and the painter's `setLand`, which hands the ground the cover stands on and the rivers in one call (the lead folded `setRivers` into it at the merge, to keep `island-scene.ts` at 399 lines).
- **Cost**: one draw and one 48-byte write a frame; about 13.2 MB of vertices and 3.6 MB of indices per world; the network takes about 1.9 s to build in the worker.

## Which frames to trust

`valley-1500` and `valley-10km` (world 1) are the strong pair. `basin-100km` is a weak pose. On Earth from orbit (`earth-orbit`, `earth-1000km`) the rivers do not read: at 1.5 px they are below what the eye picks out.

## Left

- **Water height against fine ground**: the ribbon sits at the network's water level, the fine ground under it is not cut to match (`network.ts` `water()`, `carve.ts` `carved()`).
- **A wide river near its mouth shows both at once**, in the operator's frame at 12:41Z on 2026-12-03, `frames/rivers/mouth-operator.webp`, world 1, `https://preview2.vovazakharov.com/island#1@11.02598,-0.63811,133.4,96.8,-0.4,0.000`: a flat navy slab hundreds of metres wide, standing over the valley floor with crowns poking through it, cutting the banks in straight lines and ending above the beach. The operator's words: "loving it generally, all but rivers". This is the first thing to fix in the package. A second frame of the same river three kilometres upstream, `frames/rivers/upstream-operator.webp`, `…#1@11.02853,-0.61172,106.8,73.5,4.3,0.000`, adds two things: the near end of the slab dissolving into the forest canopy (the 250–600 m fade), and a bank drawn as straight segments with a visible corner.
- **A confluence draws a wedge past the junction**, in the operator's third frame, `frames/rivers/confluence-operator.webp`, `…#1@14.87863,-1.84931,947.8,291.5,2.9,0.000`: where a wide tributary from the west and a narrower one from the south meet the main river, the slab runs on past the join into a pointed spike with small teeth under it. The lead's reading of the code, not checked in a frame: a tributary's last station lies in the main river's cell rather than on its bent course (`network.ts`, "The last cell is another river's"), so its ribbon overshoots the main channel; and `river-ribbons.ts` spreads each station's banks along `p × (after − before)` with no limit at a sharp bend, so a ribbon wider than its bend's radius folds over itself.
- **A flat colour**: no shore blend, no light on the water, and trees are not cleared from the channel (`rivers.wgsl` `riverFragment`).
- **Lakes are not drawn.**
- **Rivers ending inland, and kinks at junctions** (`course.ts`).
- **Visibility from orbit** (`RIVER_LEAST_PIXELS`).
- **The worker**: about 2 s before the first tile; tile bounds assume uncarved ground.
- **The vertex buffer could be half its size.**
- `/dry` and `/tend-prose` were not run on this branch.
