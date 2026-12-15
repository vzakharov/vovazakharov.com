> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Give the island's water its surroundings

The trees on the left of the reference darken the water all the way to the
camera. The open sky to the right leaves a bright path across the same waves. In
`real`, two such banks can have identical reflections. In #299 the sea got a
wave simulation and a clear sky to mirror. The stage draws the trees and clouds
later, and `seaSky` has no view of them or of the land. The
[sea report](../island/reports/sea.md) records the cut. The
[later work](../island/reports/sea-swell.md) fixed repeats from the air. Neither
treatment could put a tree in the water.

## One change to judge at water level

Take this in one pass of work on the WebGPU look (key 4). Keep the other three
looks, camera, world seeds, clock, and opening choice intact. Use a real
crossing in the procedural world as the comparison. A boat, wake, new landscape
and a different opening shot would each change what we're judging.

1. Capture the lit banks, trees and sky in the current frame before drawing
   water. Use a reduced resolution colour and depth buffer. Keep cloud depth
   ordering correct when flying through or above the deck. Skip the capture when
   it can no longer contribute. Release its resources on resize and when leaving
   the look.
2. Follow the reflected ray through that depth from the water surface. Use the
   wave slopes and their unresolved spread to break up reflections. Fade misses,
   screen edges and distant water back to the existing sky. Preserve the sun and
   moon highlights without reflecting their discs twice. Objects outside the
   camera view can be missing. A second mirrored camera would also need a second
   set of visible tiles and trees, and a different plane for each reach of
   river.
3. Check how the bright bed and foam read beside the reflection. Keep ripples in
   shallow water and let the bed show through them. Judge changes to absorption,
   bed detail and foam against the same shore at noon and dusk.

## DRY notes

Use the stage's multisampled colour and reverse depth, the frame's projection,
and the existing air tables, waves and Fresnel weights. Put the lookup in the
island's shared water lighting path for sea, rivers and lakes. Keep the cube's
lighting and the shared wave simulation unchanged. Regenerate shader modules
with `pnpm shaders:codegen`.

## Evidence

Use `pnpm shoot:island --world 1 --look real --backend webgpu` with the same
clock, size and shot order on both sides. Start at the inlet
(`19.968265,4.7460,2,270,0`) and the islets
(`17.98970,21.52376,90.5,77.8,14.9,0.438`). Include an inland bank, open water
and an orbital control. Compare a moving view for popping, trails, halos and
reflections that follow the camera. Record draw and upload counts and
distinguish software rendering from hardware timing. Check shader generation,
affected tests, types, lint, formatting and the vova export.
