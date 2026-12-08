# Brief: the clouds over frames — one ray in sixteen, the rest carried over

Branch `claude/island-clouds-temporal`, package name `clouds-temporal`. Read `common.md` beside this file first (the board keeper is now `session_01MZoAKACp9iVNFdYznKArs8`; your siblings are `clouds-far`, `session_01MZoAKAtLC6TbtN4Xsset5a`, and `clouds-walker`, `session_01MZoAKBMxMZ1tk1eA4sNDCF`), then `src/island/pages/island/ui/real/clouds/clouds-layer.ts` whole, `clouds-show.wgsl`, and `src/gpu/shared/temporal/` whole.

## The defect

The frame is too slow. The operator's HUD on his own machine: 116 ms a frame, 9 fps, at world 1 `op-far:10,0,121976.8,312,24`; the plan records 7–8 fps under the deck and 10–23 elsewhere against a target of 60. The clouds' march is the frame's heaviest pass, and it marches every pixel of a half-size frame every frame.

The cure is the one _Horizon Zero Dawn_'s clouds shipped with (Schneider, "The Real-time Volumetric Cloudscapes of Horizon Zero Dawn", SIGGRAPH 2015; "Nubis", 2017): march one pixel of each block a frame, and fill the others from the frames before, carried to where the view now sees them. The operator has allowed it "as a trial, without the drowsy" (plan, question 3): the cube's resolve trails on purpose, and the island's must not.

## What stands today

`cloudsLayer` marches into two half-size targets, `light` (`rgba16float`: premultiplied light, alpha what the cloud lets through) and `front` (`r32float`: metres to the nearest cloud), then `clouds-show.wgsl` lays them over the scene at the front's depth. No history is kept. `@/gpu/shared/temporal` holds the cube's resolve: `phases.ts` (`SHARES`, `jitterOf`, `lowSizeOf`, `shifted`: which pixel of a block a frame draws, and the view-projection moved to draw it) and `temporal-resolve.{ts,wgsl}` (history of light and trust, held to the fresh neighbourhood when its drowsiness is 0).

## The design, and what is open in it

1. **A low pass.** The march draws a frame of `half / share` pixels through the half frame's view moved by `shifted`, one pixel of each `share × share` block, in `jitterOf`'s order. `share` 2 marches a quarter of today's rays, 4 a sixteenth.
2. **A resolve into a history of the half frame**: two `light` and two `front` targets, one read while the other is written. For each half-frame pixel: where this frame's low pass drew it, take the fresh value; elsewhere take the history at the place that point was seen last frame, and hold it to the fresh neighbourhood. `clouds-show.wgsl` reads the newest history and does not change (it is `clouds-far`'s file).
3. **Carrying a pixel over** needs the point it shows. For cloud that is the eye plus the ray times `front`; for clear sky, the ray at infinity (turning only). The eye is float64 metres from the planet's centre: carry `eye − previous eye` over as a float32 difference computed on the CPU, never either eye. The deck's own drift (under 6 m/s) may be left out; say what that costs at the nearest cloud.
4. **When the history is wrong, the fresh neighbourhood wins.** Off the previous frame, or its front far from the fresh fronts around it (a heap's edge uncovered sky), or the first frame after a reset: no history. Otherwise clamp the history's light to the range of the fresh low pixels around it. That clamp is what "without the drowsy" means: a heap's edge may be soft for a frame, it may never leave a trail.
5. **A reset draws the frame whole.** On the first frame, a resize, a jump of the eye (the play hook's `moveTo`, a pasted link), a jump of the clock or the hour: drop the history and march the whole half frame that once, as today. Under `?play` the layer always draws whole unless the temporal path is asked for explicitly, so that every frame the shoot has ever taken, and every pair your siblings are shooting now, stays what it is. This is not negotiable: three sessions compare frames against yours.
6. **A switch the operator can reach**, since only his machine measures milliseconds: the share (1 = whole, 2, 4) settable on the live page without a rebuild. `installConsole` in `gpu/shared/temporal/settings.ts` is how the cube does it; a URL parameter is as good. Say in your report exactly what he types.

Open, yours to settle with a frame and say why:

- **Reuse or a resolve of its own.** `createTemporalResolve` resolves one scene-format target by scene depth. The clouds have two targets, a premultiplied light whose alpha is not coverage, and a distance instead of a depth. Reuse `phases.ts` as it is. Reuse the resolve if the clouds fit it without bending the cube; otherwise write the clouds' own beside the layer and say in the report what would not fit. Do not fork it and leave two near-copies: what both share goes to `gpu/shared/temporal`.
- **Which share.** Decide from the frames below, not by taste: the largest share whose still frame has converged within sixteen frames and whose pan leaves no trail.
- **The march's dither.** `marchDeck` jitters its first step by a hash of the pixel. With a low pass that pixel is the low frame's; decide whether the pattern should move with the phase so the history averages it, or stay so it does not shimmer. Any edit inside `clouds-march.wgsl` goes through `clouds-walker` by `send_message`: it is rewriting that file's air walk now.

## Yours, and not yours

- **Yours**: `clouds-layer.ts` (the passes, the targets, the frame block the march reads), a new resolve shader and its module beside it, what you add to `gpu/shared/temporal`, the switch, and what the shoot needs to test motion (below).
- **Not yours**: every other `clouds-*.wgsl` (`clouds-far`: field, weather, cirrus, deck, show, heaps' insides; `clouds-walker`: `scatter` and the march's air walk), `clouds-anchors.ts` and `clouds-numbers.ts` (the lead's and the walker's). Merge the lead before every shoot that makes a pair and before every push.

## How it is measured

The software shoot cannot time a GPU. It can count and it can compare:

- **Rays a frame**: the march's target size at each share, printed or stated; that is the saving, 4× or 16×.
- **Still frame**: at `veil-a:12.01418,0.06117,562.0,18.5,23.5`, `op-far` and `orbit:8.02614,-5.23094,133462.9,172.3,37.9`, the temporal path's frame after `share²` and after `2·share²` frames against the whole frame of the same pose: mean and worst channel difference, and the pair by eye. `--burst NxMS` already steps frames.
- **Moving frame**: the shoot cannot move the eye between a burst's frames. Add what it needs (a flag that turns the heading or the look by a fixed angle a burst frame, through the hook's `turnTo`/`lookTo`), then shoot a pan at `veil-a` (near heaps against sky: the worst case for trails) and at `op-far`, each frame against the whole frame at the same heading: the difference must stay at the heaps' edges and not grow from frame to frame. A trail is a failure whatever the saving.
- **The live clock**: one still frame at `--clock 1797354794` (today's magnitude with clock 0's sky; the lead's fix 828c35227 is why it matters).
- **The operator's milliseconds**: when the still and the pan pass, tell the lead; the lead publishes the preview and asks the operator to read his HUD at `op-far` with the switch at 1, 2 and 4.

Standing rules from this run: no `log`, division or `pow` whose argument can reach 0 or a denormal (a real GPU flushes where the software rasterizer does not: that was the black sheets); no float32 ever holds a place on the planet or a clock; a diagnostic build is never committed.

## The brief ends when

The still and moving frames are on the board with their numbers, the switch is on the live page, the regressions (`low-up`, `veil-a`, `haze700`, `orbit`, `globe8k:8.02614,-5.23094,8000000,0,0`, each whole and unchanged under play) are shot, the report is at `../reports/clouds-temporal.md`, and you have told the lead. If the carry-over cannot be made free of trails at any share, say so with the frames and stop: a whole march that is slow is better than a fast one that smears.
