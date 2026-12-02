# The island on the cube's renderer

The lead's memory for a `/carte-blanche` run. Written for the lead and whoever
wakes after a compaction; no approval gate runs on it.

## The operator's standing rules

The task, verbatim:

> так, ну давай дальше украшать наш остров
>
> помимо тех вещей которые на доске с прошлого раза, мне ещё хочется понять две
> конкретно: 1- в стартовой сцене cube-а у нас всё -- и вода, и песок, и даже
> небо в каком-то смысле -- выглядит более реалистично чем здесь. мы используем
> какие-то разные методики для рендеринга? в идеале я хочу, конечно, всё свести
> к единому. 2- мы начали остров с three.js, потом перешли на "чистый" вариант
> (или нет?); а cube никогда и не делали на three.js. Мне хочется понять вообще
> разницу двух подходов. Есть, например, такое, что three.js будет работать
> быстрее, потому что там всякие оптимизации-шмоптимизации, или может будет
> выдавать лучшее качество, потому что там уже учтено всё то, что нам приходится
> придумывать с нуля? итд итп
>
> то есть в общем, итог этого карт-бланша -- и украсить, и оптимизировать, и
> свести воедино то, что сводится

Standing from earlier runs (`.claude/skills/carte-blanche/SKILL.md` § "What
stands without being said"): never merge to `main`, a preview slot is enough; no
outside services; a remark is not an order; MASD, the linters and the 400-line
cap are not negotiable; every wave ends merged, wired and on the preview.

From the island board, said by the operator in earlier runs and still standing:

- The target is "M2 Pro at 60 fps with no drowsy, not the phone; WebGL2 may go
  later".
- The cube's island will later be part of a seeded world, "so the two apps move
  toward one technology": a new thing is a pure WGSL function of place, clock
  and parameters, in an app both inherit.
- Board threads are never closed by the agent; a Russian comment is answered in
  Russian; cards are English.

## The batch of questions

Asked once, in the first reply; each default is what the run acts on.

1. The island leaves three.js for the cube's pipeline, three.js is removed at
   the end and the WebGL2 fallback goes with it. Default: yes.
2. The cube's beach is the reference for the island at 2 m. The cube's own
   frames stay the same to the eye while its code moves into shared apps, judged
   on before/after frames, pixel identity not promised. Default: yes.
3. Temporal accumulation (render below full size, resolve over frames) is
   allowed on the island as a quality rung, under the "60 fps, no drowsy"
   target. Default: yes — full size where it holds 60 fps, render scale plus
   temporal resolve where it does not.
4. The new renderer becomes the default once it looks better and holds 60 fps on
   the M2 Pro; the old looks stay reachable until three.js is removed. Default:
   yes.
5. The cube's beach as an actual place on the planet. Default: later — this run
   makes it the same code, not the same place.

Answers: none yet.

## What was found

- `/island` is three.js throughout: `three/webgpu` with a WebGL2 fallback, some
  5,450 lines of TSL under `src/island/pages/island/ui/` against 635 lines of
  WGSL, the sea's four functions, which it shares with the cube through
  `wgslFn`. 8-bit sRGB target, no tone mapping, no bloom, no shadows. The
  default look is `plain`.
- `/cube` is raw WebGPU and WGSL: an HDR `rgba16float` target, reverse-Z depth,
  bloom, a filmic lens, an FFT ocean (four cascades) with physical water optics,
  a fitted atmosphere, clouds marched at quarter size, sand with grains and
  ripples, and a temporal resolve ("drowsy eye").
- The island's cost is per-pixel shader arithmetic — 64 plane waves and noise
  per sea pixel, an analytic atmosphere per fragment, a full-size cloud march —
  which three.js neither causes nor cures. Measured on the M2 Pro at the dune
  place, 22 m, facing the sea: plain 13 ms, swift 159 ms, fine 203 ms.
- The container's newest Chromium (158) destroys a WebGPU device at the first
  canvas present; Chromium 151 (`chromium_headless_shell-1234`) works with the
  repo's flags. Every island frame shot in a container before this run was
  WebGL2, where the rippled sea is not drawn at all.

## Decisions

- **The island moves onto the cube's stack; nothing more is decorated in TSL.**
  The operator wants one technology, the cube's is the one that looks real, and
  FFT textures, lookup-table air and quarter-size clouds are both prettier and
  cheaper per pixel than what the island computes. Anything added to the TSL
  renderer would be written twice. Beaten: staying in three.js and pulling the
  cube's WGSL through `wgslFn` and three's post-processing — one shader source
  but still two frame pipelines and two scene codes, and no control over passes.
- **The new renderer is built beside the old one** as a fourth look, `real`,
  until it beats `fine`; three.js is removed only then. The page stays worth
  looking at whenever the run is cut.
- **Shared code goes down, not sideways.** `island` and `cube` are siblings
  under `nature`, `gpu`, `scene`, `dice`. The frame pipeline (HDR target, mips,
  bloom, lens, pass timer, temporal resolve) goes to `gpu`; outdoors (air and
  sky, sea state and water, sand, clouds) goes to `nature`.
- **Extraction first as a pure move, the cube's frames unchanged; generalising
  to a planet second**, by the package that owns each piece. A move that also
  changes behaviour cannot be judged on frames.
- **The air becomes lookup tables computed on the GPU** (transmittance, multiple
  scattering, sky view, aerial perspective) for any sun height and any altitude;
  the cube's fit holds one sun at 9°, and the island's analytic air is the
  per-fragment cost. Both apps take the tables.
- **Order of layers on the new renderer**: land tiles, then the beach at 2 m
  (sea, sand, sky — the cube's opening scene on the planet), then air at every
  height, trees, clouds, then the board's open items in WGSL.
- **Headless WebGPU picks its browser by probing** for a build whose device
  survives a canvas present, instead of taking the newest.

## The team

| Package             | Model | Session / agent             | Branch | State     |
| ------------------- | ----- | --------------------------- | ------ | --------- |
| WebGPU browser pick | Opus  | subagent in the lead's tree | —      | in flight |

## Built, in flight, left

- **Built**: nothing yet.
- **In flight**: the browser pick; baseline frames of the cube's beach and the
  island's beach on WebGPU for the board.
- **Left, wave 1**: the frame kit moved from `src/cube/pages/cube` into `gpu`;
  outdoors moved from `src/cube/widgets/outdoors` into `nature`; the island's
  raw-WebGPU renderer drawing land tiles as look `real`.
- **Left, wave 2** (parallel, on the new renderer): sea on the planet; air
  tables and sky; land materials with the cube's sand near the eye; trees;
  clouds; exposure, bloom and the temporal rung with a frame-time pass.
- **Left, wave 3**: the board's open items (straight coasts, forest from 300 m,
  meadow clearings, snow and alpine stripes, inside a cloud, the sea's 256 m
  repeat, swell heading from wind), then three.js removed.

## DRY notes

- One hash, one swell train, one shore level already live in `gpu` and `nature`;
  every piece moved there keeps a single home, and the cube imports it back
  rather than keeping a copy.
- The island's TSL sea, air and clouds are not ported: the cube's WGSL replaces
  them, generalised. Only what the cube has no counterpart for — tile land
  colour, trees, the coast field — is rewritten in WGSL.
- The tile quadtree, the worker-built meshes and the eye model are reused by the
  new renderer as they stand; only the drawing changes.
