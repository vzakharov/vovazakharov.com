# The air's tables, as `pnpm shoot:air` draws them

Every frame reads `@/nature/shared/air` through `air-light.wgsl` and nothing
else, on the cube's planet (radius 6,360 km), tone-mapped with the cube's lens
curve. Headless Chromium draws them on SwiftShader, so the timings the script
prints are a software rasteriser's.

- `dome-<eye>-sun-<sun>.jpg` — a fisheye. From inside the air it looks straight
  up and reaches 3° past the horizon; from above the air (300 km, 20,000 km) it
  looks straight down at the planet and its limb. The sun's bearing is to the
  right.
- `panorama-<eye>-sun-<sun>.jpg` — all 360° of bearing, centred on the sun and
  on the horizon's own dip, as tall as the air's whole depth looks from that
  height (30° at most).
- `ridges-2m-sun-<sun>.jpg` — one dark ridge (albedo 0.03) at 1, 10, 50 and 200
  km, left to right, looking 90° off the sun, with the sky behind and the ground
  in front.

Eyes: `2m`, `2km`, `30km`, `300km`, `20000km`. Suns, degrees above level at the
eye: `p60`, `p09`, `p02`, `m03` (−3°), `m12` (−12°).

The sun's irradiance above the air is 8π, the cube's sun. Exposure is the cube's
daylight 0.3 times a gain per sun — 1, 2, 5, 60, 20,000 in the order above — as
a camera opens up toward dusk. An eye above the air keeps gain 1 whatever the
sun, since the planet's sunlit side is in its view.
