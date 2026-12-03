Covers: b806ffad-d6cb-5d20-bc6e-7782524b95d0 through 2026-12-03T00:28:10.164Z

The real-renderer member of the `/carte-blanche` run led by `session_01WLCYzx9AHgVwSKJhKGdUch`. The brief and every message the lead sent before the first pause are verbatim in `docs/remove-before-merging/island-one-renderer-k590dv/brief-real-renderer.md`; the team's rules are `docs/plans/island-one-renderer.in-progress.md` § "For every team member". Read both first; this file carries only what they do not.

## Standing constraints

- Routed already: no `/task`, `/plan`, `/go`, no plan file, no pull request, no merge into `main`. Push only to `claude/island-real-renderer`, after every passing step.
- Mine: `src/island/**`, less `ui/real/slots/trees.ts` and the `ui/real/trees/` beside it, which the trees session (`session_01WLCYzxMpXsEPqwfD9YEGGg`, `claude/island-trees`) owns. Off limits: `src/cube/**`, `src/gpu/**`, `src/nature/**`, `docs/plans/**`; a need there goes into the final report.
- The tenant seam's types (`ui/real/tile-tenants.ts`, `Layer` in `src/island/shared/frame/layer.ts`) change only after telling the lead.
- The lead republishes preview slot 2 from this branch: one line to the lead after any push that changes what `real` shows.
- The board takes frames only as pairs from one pose: `<shot>-before.jpg` in `plain`, `<shot>-after.jpg` in `real`, with the command that reproduces them.
- Never two shoots at once; under software raster one takes minutes.

## What was asked

The island drawn in raw WebGPU as a fourth look, `real` (key 4, `setLook('real')`, `pnpm shoot:island --look real`), with no `three` import; the three.js looks unchanged and default. After the first tile the lead added, in order: several passes per layer; per-tile buffers a later layer hangs on a tile's lifetime; then, once the gpu kit and the air tables were on the lead's branch, presenting through the kit and lighting everything by the air tables.

The operator spoke here four times: "can you pause?", "commit and push the work in progress to claude/island-real-renderer", and two artifact reports on the board's frames — "interesting cross-shaped artifact" (orbit) and "this dashed line here(just posting in case you don't notice them yourself)" (100 m).

## Decisions

- **The renderer is three places.** `src/island/shared/frame/` holds the stage, the layer contract, the frame block, the projection, the lens and the air-lit surface; `src/island/pages/island/ui/real/` the painter, the land and the slots; `ui/painter.ts` and `ui/scene-core.ts` are what both renderers stand on.
- **Depth is reverse-Z `depth32float` with an infinite far plane**, positions about the eye subtracted in float64 on the CPU.
- **Ground under the sea is the sea layer's to draw.** The land's under-sea ground lies level with the sea and lost depth ties to the stand-in sea — both artifacts the operator reported. The land drops it by alpha-to-coverage (`ashore` in `land-layer.wgsl`), and the stand-in sea keeps its depth behind itself by the land's chord sag (`WIDEST_CELL` in `flat-sea.wgsl`).
- **The island keeps its own final pass** (`lens.wgsl`): the kit has bloom but no film curve, which lives only in the cube.
- **Radiance is in the air tables' units**: the sun above the air lays 8π on a face square to it, and the lens exposes by 0.3.

## State

Past this file's mark the same session went on; the branch's log is the record. At 33859fc1 `real` draws land, a stand-in sea and the clear sky under the air, through the kit's bloom.

- Open: a faint one-pixel line along one tile edge at orbit, absent in `plain`. Disproved: centroid varyings; a skirt face's own footprint. Untested: a coarser stand-in piece showing through, the edge row's normals under `FAR_RELIEF`.
- Owed: the paired judging frames at orbit, 1,000 km, 10 km, 100 m, 2 m and the first-tile pose; tests for the pure functions; `/dry` and `/tend-prose`; the final report to the lead.

## Next step

Shoot the pairs, commit them under `docs/remove-before-merging/frames/real-renderer/` with their commands, then the final report as the brief's § "Report" lists it.
