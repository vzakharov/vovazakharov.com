# Brief: a night as dark as the fine look's

Branch `claude/island-night`, package name `night`. Read `common.md` beside this file first (the board keeper is now `session_01MZoAKACp9iVNFdYznKArs8`), then `src/island/shared/frame/lens.wgsl`, `air-lit.wgsl`, `frame-block.ts`, `src/island/pages/island/lib/lamps.ts` and `day.ts`, `real/air-sky.wgsl`, `real/sea/sea-lamps.wgsl` and `sea-water.wgsl`, and `docs/island/verdict.md` item 4 with `second-run.md`'s line on the night.

## The defect

The operator, with two screenshots of one view and hour, the fine look and the real one: "the night is too bright (compare screenshots 1 and 2)". Pose `op-dusk:17.98970,21.52376,90.5,77.8,14.9,0.438` (sun time 18:31; the sun is 7–8° under the horizon, so `daylight` is 0: this is full night by the code, with the full moon 7–8° up ahead).

- Fine look: a dark navy sky paling to an orange afterglow on the horizon, the moon a warm disc, the land a near-black silhouette, the sea dark teal with a faint sheen.
- Real look: a frame as bright as day in blue — a pale blue-white sky, a saturated white glitter path a sixth of the frame wide under the moon, green land, lilac sand, and no afterglow to be seen.

The first verdict found the opposite ("the night is missing moonlight or... anything", land pure black); 84623f46e lit it, and overshot. Neither is the target: the fine look's frame is.

## The cause, as far as reading the code goes

Both looks take the same lamps (`lampsAt`: moon `MOON_SHARE = 0.1` of the sun, night sky fill `0.35`, "level ground at midnight keeps about a quarter of its day light"). The real look then multiplies them: `LAMP_IN_AIR = 9` × `EXPOSURE = 0.3` returns a lamp to the screen's units, and `lens.wgsl` adds `NIGHT_GAIN = 6` on top by night. So every night lamp prints six times what the fine look prints of it. The dome suffers most: `nightSky` is `nightSkylight() / PI × horizon (to 1.6) × moon (to 3)`, which at the gain comes to a blue channel between 1 and 3 before the film — white. The sea mirrors that dome and adds the moon's glitter at the same gain; the afterglow, which the air's tables do hold, drowns under it.

Test that reading first, with numbers: mean linear luminance of four patches (sky 30° up, sky on the horizon away from the afterglow, open sea away from the glitter, level land) in both looks at `op-dusk`, by day at the same pose, and at midnight (`…,14.9,6`). The day's ratio real/fine says whether the two looks expose alike at all; the night's ratio over the day's is the overshoot.

## What is asked

- **At `op-dusk` and at midnight the real look's four patches are within a quarter of the fine look's, relative to how the two compare by day**, and the frame reads as night at a glance: dark sky, afterglow visible at dusk, land a silhouette that still has form, the moon's glitter a path and not a floodlight.
- **Not black.** The verdict's item 4 stands: by moonlight the land has form and the sea a sheen; with the moon down the stars and the sky's fill still leave the horizon readable.
- **The cure is in what the real look does to the lamps** — `NIGHT_GAIN`, the dome's radiance against its fill, the glitter's strength, `MOON_DISC`, the stars — never in `lamps.ts`'s values, which the fine look reads and the operator has just called right. If `NIGHT_GAIN` goes to 1, say so and delete it; `NIGHT_ADAPTS`'s doc names the gain and changes with it.
- **The twilight between is smooth**: a walk of the hour from 17:00 to 19:30 sun time in six frames shows no step in brightness and no hour brighter than the one before it.

## Yours, and not yours

Yours: `shared/frame/lens.wgsl` and `lens.ts`, the night's functions in `air-lit.wgsl` (`nightSkylight`, `nightSeenAt`, `nightSkylightAt`, `moonlightAt`, `nightSky`), the night's terms in `real/air-sky.wgsl`, `real/sea/sea-lamps.wgsl`, and the moon's glitter in `sea-water.wgsl` / `planet-sea.wgsl`. Not yours: `lamps.ts`, `day.ts` and anything the fine look reads; `real/clouds/**` (two sessions own it; clouds take their night through `air-lit.wgsl`'s functions, so they follow you — show one frame with clouds by night and tell the lead if they come out wrong rather than editing them); `real/trees/**`; the land's shaders.

## How it is measured

- The four patches' table at `op-dusk`, midnight and day, both looks, before and after.
- Pairs (real before / real after, with the fine frame beside them) at `op-dusk` and midnight; the six-frame twilight walk.
- Regressions, each a pair: by day `low-up:6.54648,-5.24129,400,197.1,35` and `haze700:10.15142,-0.35535,695.1,359.9,19.9` unchanged to the eye; `orbit:8.02614,-5.23094,133462.9,172.3,37.9` and `globe8k:8.02614,-5.23094,8000000,0,0` at an hour that puts the terminator in view — the night side dark and not black, no seam on the terminator (`de60062d1` and `53e5ea6bc` are what you must not undo: read them).
- The shoot takes the look as `--look real|fine` and the hour as the pose's sixth number.

Every frame goes to the board keeper as a before/after pair with its pose. Report at `../reports/night.md`; first message to the lead within the hour with the patches' table and the constant you mean to move.
