# The `real` renderer: closing report

From `session_01WLCYzyBC6X23XW5L3Ne5hb`, branch `claude/island-real-renderer`, head 880022e9 at 09:28Z on 2026-12-03 (the belts in 5eb5b5e8, their pairs in 1d1b5642). The session's brief and its exchange with the lead are in `docs/remove-before-merging/island-one-renderer-k590dv/brief-real-renderer.md`.

## What stands

- **`real` is a look of its own on raw WebGPU**: the kit's HDR frame, lens and bloom; sky, sunlight and haze from the air tables; the land's tiles with the plain look's full colour in WGSL; a flat stand-in sea. The scene is split into `ui/scene-core.ts`, free of three.js, with two painters behind `ui/painter.ts`. Layers draw through the seam in `src/island/shared/frame/layer.ts`; per-tile tenants lodge through `TileLodge` in `ui/real/tile-tenants.ts`.
- **The land is coloured by climate belt.** `buildClimate` runs once per world in a worker of its own, about 5 s, and the page never blocks; until it lands the land draws as the temperate belt, which is the plain look. The belts are baked into a 360×180 three-layer table and read in the land's fragment by direction from the planet's centre, so no tile edge shows in them. Snow follows `snowLine` and the bands follow `treeLine`, both as shares of the temperate lines, because the worlds' heights are compressed.
- **World 0 from orbit reads as Earth**: a tan Sahara, a green Congo and Amazon, grey-green taiga, steppe, ice on the Arctic and Greenland. Greens read minty rather than dark because the air's haze adds blue over anything dark; a darker canopy only turned bluer.
- **The sea no longer draws over a stand-in tile** (debe66a3): a tile standing in for finer ones draws `STAND_IN_PUSH` behind itself, and `flat-sea.wgsl` keeps the same share behind itself.
- `island-scene.ts` is 399 lines.
- **Pairs**, `fine` before and `real` after, under `docs/remove-before-merging/frames/real-renderer/` with the command in its README: `belts-world0-orbit`, `belts-world1-orbit`, `belts-standing` (19.968265,4.750977 from 10 km). The older six pairs there are `plain` against `real` before the belts.

## The inlet's belt

World 1's inlet stands at 20°N and its climate is savanna, share 1.00, so with the belts it is no longer the plain look's green meadow. The lead's decision at 09:35Z: keep the opening where it is and retune the savanna row of `BELTS` (`src/island/pages/island/lib/climate-belts.ts`) to a green-gold grass that keeps most of its forest, since the tree meshes there ignore the belt.

Done at 264d62d4: the savanna row is ground `0x7c8c38`, `keeps` 0.8, `dry` 0.15, canopy and `closes` as before. `belts-inlet-30-after.jpg` shows green-gold grass under the leafy trees. One thing it leaves: from 10 km (`belts-standing-after.jpg`) the inlet reads as grassland with dark patches and no drawn canopy, because the expected forest times 0.8 stays under the far cover's threshold, so the same place is wooded near and bare from afar.

## Left, for a new session

1. **A hairline at tile edges shows from orbit** — vertical lines through the Sahara and central Africa in `belts-world0-orbit-after.jpg`. Ruled out: the far relief's normals (`FAR_RELIEF` at 0 keeps the lines) and the belts, which are per direction. Not tried: the coarser stand-in piece showing through at an edge; the skirt and edge-row geometry.
2. **Only the temperate belt has a ground recipe.** The other seven are one ground colour, one canopy colour and three numbers (`keeps`, `closes`, `dry`) in `BELTS`; near the eye a desert is the temperate surface tinted tan. Each belt wants its own near ground in `land-lowland.wgsl` and `land-bands.wgsl`.
3. **Tree meshes ignore the belt**: trees stand in desert near the eye. `Belt.keeps` is what should thin them; the seam is the trees'.
4. **A pale band hugs coasts from orbit** (West Africa): the beach's sand reads wide on coarse far tiles. It no longer parts closed canopy from afar; open-ground belts still show it.
5. **The climate puts desert over India and most of China** on world 0 — the solver's answer, not the renderer's.
6. `CLIMATE_CUT_METRES` in `lib/climate-worker.ts` repeats `TABLE_CUT_METRES` in `src/island/scripts/climate-maps.ts`; its home is the terrain entity's climate.
7. `/dry` and `/tend-prose` were not run as passes over this diff.
8. The film curve is copied into `lens.wgsl`; there is no eye adaptation; no frame time was measured on an M2.
