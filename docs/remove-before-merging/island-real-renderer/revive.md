Covers: b806ffad-d6cb-5d20-bc6e-7782524b95d0 through 2026-12-03T08:29:06.126Z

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

At 9b505361, pushed with every gate green, `real` draws land, a stand-in sea and the clear sky under the air, through the kit's bloom. The projection has its test, and `/dry` and `/tend-prose` have run over the branch's own work.

- Open: a faint one-pixel line along one tile edge at orbit, absent in `plain`. Disproved: centroid varyings; a skirt face's own footprint, twice — the second time by flagging skirt vertices in `pack-tile.ts` and giving them a pixel-wide footprint, which left the line where it was and was reverted. Untested: a coarser stand-in piece showing through, the edge row's normals under `FAR_RELIEF`.
- The judging shoot is half done, in `tmp/judge/`, uncommitted: all six `real` frames in `after/`, read and sane (terminator and limb from orbit, haze at 100 m, a rather plain lawn at 2 m); the `plain` half was still shooting into `before/` when the session ended, two frames in. Its command, the six poses on world 1 at 1280x800:
  `--shot orbit:19.968,4.751,20000000 --shot km1000:19.968,4.751,1000000 --shot km10:19.968,4.751,10000 --shot m100:19.968,4.751,100 --shot m2:19.968,4.751,2 --shot first-tile:19.968265,4.750977,10000,0,0`, with `--backend webgpu --look real` for `after/` and `--no-build --look plain` for `before/`, `PUPPETEER_EXECUTABLE_PATH` set to the pre-installed headless shell.
- Owed: the pairs committed; a test for the frame block if it has a pure function worth one; the final report to the lead.

## Next step

Once `tmp/judge/before/` holds six frames, read the pairs, commit them under `docs/remove-before-merging/frames/real-renderer/` as `<shot>-before.jpg` and `<shot>-after.jpg` with their commands, then the final report as the brief's § "Report" lists it.
