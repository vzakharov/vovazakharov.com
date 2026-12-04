# The air tables' final report

Verbatim, as it reached the lead from `session_01WLCYzyf6PejuFueosEusUb` at 2026-12-02T23:02Z.

FINAL REPORT — air tables. Branch `claude/island-air-tables`, head 09c02e09 (origin/main merged in at fd079f10). No PR opened. Every gate passes on the head: typecheck, lint, format, lint:fsd, check:masd (no insignificant verdict, no masd-disable marker), check:cycles, masd:clusters, check:poison, type-overlap, knip, test. /dry and /tend-prose are done.

## What it is

Hillaire 2020 lookup tables in raw WebGPU/WGSL, in `src/nature/shared/air`, public API `@/nature/shared/air`. No fit, no per-fragment march, no noise. Everything is metres; a place is a height above the ground and a direction its cosine to up (never a radius — float grain). Directions are unit, in the scene's own frame.

## TypeScript API (`import { ... } from '@/nature/shared/air'`)

- `createAirTables(device, ground)` — `ground` is the planet's radius in metres. Returns `AirTables = { layout, group, refresh(encoder, view): boolean, dispose() }`.
- `AirView = Readonly<WithHeight> & { sun, up, light }` — `height`: eye above ground, metres; `sun`: unit, toward the sun; `up`: unit, straight up at the eye; `light`: RGB, the sun's irradiance above the air in scene units.
- `refresh` writes the uniform every frame and encodes a redraw of the two eye tables only when the sun's cosine to up moved > 2e-4 or the eye's height moved > 1/64 of (height + 16 m); returns whether it redrew. Turning the camera, or the planet under a fixed sun, redraws nothing.
- `AIR_GROUP = 2` — the bind group the tables take in every pipeline that reads them (a whole group; bind `tables.group` there, layout `tables.layout`).
- `AIR_LIGHT` — the shader module to assemble; `AIR` — the medium's numbers (`AIR.top` = 100 km).

## WGSL API (`import package::nature::shared::air::air_light::{...}`)

- `air` — uniform: `sun`, `height`, `up`, `ground`, `sunward`, `light`, `lift` (sun's cosine to up at the eye).
- `airSky(dir) -> vec3f` — clear-sky radiance down `dir` from the eye, scene units; no sun disc, no ground light.
- `airToGround(dir) -> f32` — metres from the eye to the ground; negative if the ray clears the planet.
- `airReach(dir, metres) -> AirReach { glow, kept }` — the air between the eye and a point: fragment shows `colour * kept + glow`.
- `airKept(height, cosine) -> vec3f` — what the whole air keeps of a beam running to space (sun disc, stars); zero where the planet is in the way.
- `airSunlight(height, sunCosine) -> vec3f` — sun's irradiance on a face square to it at that height; zero in the planet's shadow.
- `airSkylight(height, sunCosine) -> vec3f` — sky's irradiance on a level face.
- `airTurn(dir, cosine)` — the turn from the sun's bearing (helper).
  Light convention: everything is scaled by `air.light`, so a white matte face square to the sun above the air shows `air.light / π`. For the cube's look set `air.light = SUN_WHITE · π`; the harness uses 8π (the cube's sun peak 8).

## Tables (all rgba16float, scattered light stored × 4096 so deep twilight survives half floats)

- Per planet, drawn once: through 256×64, multiple scattering 32×32, daylight 64×16.
- Round the eye, redrawn on refresh: sky 192×112; reach 64×64×32 ×2 (glow, optical depth).
- Cost on SwiftShader (the only adapter here — real GPUs will be far faster, not measured): the planet's three 311–319 ms once; an eye redraw 48–71 ms.

## Aerial perspective: eye-centred volume, not a camera froxel volume

Two volumes in the sky dome's direction layout × distance along each ray's own stretch of air. Reason: they depend only on eye height and sun cosine, so a turning camera redraws nothing, and each ray's slices cover exactly its air, so one volume holds from 2 m to orbit with no far plane.

## Agreement with the cube's sky

- Sun 9°, eye 2 m: tables vs the cube's march — median 2.3 % brighter (p95 2.5, max 2.6); vs the cube's fit — median 2.2 % (max 3.2); chroma distance median 0.0003. Cause is on the cube's side: its coarse multiple-scattering table (8×24, 6×6 directions). With a finer one the cube rises about 3.5 % and the tables sit 1 % below it.
- Sun −3°: tables are 0.65× the cube's march at zenith. All of it is multiple scattering: the cube's table spans sun cosine −0.2..0.5 in 8 texels. With the cube's scratch table at 141×48 they agree — median 1.0 %, p95 6 %, max 11.6 % at the horizon row.
- The twilight purple is the shared 3-channel model, the same in both.

## Evidence

`pnpm shoot:air` (`src/nature/scripts/air-frames.ts`) renders 55 frames — 5 heights (2 m, 2 km, 30 km, 300 km, 20,000 km) × 5 suns (60°, 9°, 2°, −3°, −12°) as dome and panorama, plus ridges at 1/10/50/200 km — into `docs/remove-before-merging/frames/air-tables/` (README there). Launch needs `PUPPETEER_EXECUTABLE_PATH=/opt/pw-browsers/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell` in this container.

## Adoption

Cube and island alike:

1. `createAirTables(device, ground)` once; add `tables.layout` as bind group 2 of each pipeline that reads the air, and assemble `AIR_LIGHT` into its shader.
2. Each frame call `tables.refresh(encoder, { sun, up, height, light })` before the scene pass, with the same encoder; bind `tables.group` at `AIR_GROUP`.
3. Sky pixels: `airSky(dir)` plus your own sun disc × `air.light × airKept(air.height, dot(dir, air.up))`.
4. Surfaces: light with `airSunlight(h, sunCosine) * max(n·sun, 0) + airSkylight(h, sunCosine)` (skylight is for a level face), then `airReach(dir, metres)` → `colour * kept + glow`.
   The cube already uses bind group 2 or not — check its group numbering; that is the one likely collision.

## Changes I need outside my files (none made)

- `@/gpu/shared/shader`'s barrel pulls `node:vm` (a Node-side evaluator) into browser bundles; the harness stubs it. Split it behind a node-only barrel.
- The cube should take its sky from these tables and drop its fit and coarse multiple-scattering table — that removes both disagreements above.
- Island's `Elevated` and kernel's `WithHeight` declare the same member; one should go.
- Once the cube's sky lives in nature, the cube-vs-tables comparison can join the harness as a standing check (today it was run from scratch files, not committed).

## Known blemishes

- A small step at the geometric horizon row in 20,000 km panoramas, at the ends of the terminator.
- Up to about 11 % difference from the cube at the horizon row at −3° (above).

## Left undecided (duplication I did not merge)

- The same ray/span set-up in `air-sky-bake.wgsl` and `air-reach-bake.wgsl`.
- The lens numbers held both in `air-page.ts` (`KINDS`) and `air-shot.wgsl` (`SHOT_*`).
- π declared in the harness shader as well as the air's shell (the shell's is not exported from the unit).

Context for a successor: `docs/remove-before-merging/island-air-tables/revive.md`.
