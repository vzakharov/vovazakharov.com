> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# The island from the ground to orbit

**Start with the ground, then change how clouds gather, then let water reflect
both.** Judge the three together on a descent from orbit and a low flight along
a wooded bank. The same headland should go from a break in the clouds to a
wooded slope to individual trunks, wet rocks and broken reflections. Keep the
camera free throughout.

This is a proposed next pass on the [shelved island](../island/plan.md). The
scope is the WebGPU look (`4`, `real`) in one PR. Keep the opening choice, other
looks, world seeds, terrain heights, camera and clock intact. The reference
gives us light, scale and movement to aim for. Adding a boat or choosing a more
flattering starting pose would make the comparison harder.

## Where the detail went

The useful turning point is
[#299](https://github.com/vzakharov/vovazakharov.com/pull/299). It put the
pieces of a planet into one renderer. Its [handover](../island/revive.md)
records a cut to get climate, rivers and trees on screen together. Several
visible shortcuts survived that cut. Switching libraries would leave the same
decisions to make.

### 1. Ground that takes light

[The land shader](../../src/island/pages/island/ui/real/land-layer.wgsl) passes
`LAND_OCTAVES_PLAIN` to `tellLand`. The CPU supplies
[ten scales](../../src/island/pages/island/lib/land-octaves.ts). The shader
keeps four, ending at 1,475 m. At two metres up the beach, the six finer inputs
to the sand, wrack, rock and grass patterns are still zero. The
[renderer report](../island/reports/real-renderer.md) also identifies a second
cut. Only temperate ground gets the meadow recipe. The inlet in world 1 is
savanna.

- First isolate the four-scale cutoff in a matched pair. Let pixel size decide
  which scales to evaluate, down to 11 cm. Skip finer reads once they can
  contribute nothing. Check the existing per-scale fade at grazing angles and
  across tile changes.
- Use the gradients the lattice already computes to vary the lit normal. Give
  mineral surfaces broken faces, dry sand fine wind ripples and damp ground a
  darker, smoother waterline. Vary exposed soil, grass and litter with slope,
  climate and tree cover. Keep the same patches as the camera rises. Watch the
  savanna clearing as closely as the beach.
- Compare a sunlit slope with its backlit side. Check tree contact against the
  existing crown and foot shadows. Carry woodland into the far ground using the
  same cover signal so a forest cannot vanish into a bare hillside as its last
  crowns fade.

### 2. Weather that reads from above

The [third run](../island/third-run.md) separated several failures. In
[the 133 km comparison](../island/frames/third-run/orbit-knee-before-after.jpg)
the softer density limit reduced heap pixels from 24.2% to 19.9% in the near
half. The eye still sees evenly scattered dots. At
[725 km](../island/frames/second-run/operator/operator-725km-wallpaper.webp) a
pattern follows the ground. The [8,000 km weave](../island/second-run.md) is a
separate, unresolved symptom.

- First draw coverage, heap density and the transition to distant cloud
  separately at all three heights. Compare the globe at 1,280 and 2,000 px wide.
  Measure whether stripe spacing scales with the globe or stays fixed in screen
  pixels. Check each of the density and lighting passes in isolation.
- Form irregular bands, broad clear gaps and clusters tens to hundreds of
  kilometres across in the spherical weather bake. Use that field to vary both
  the frequency and height of groups of clouds. Keep the gaps visible through
  the transition from individual heaps to distant cover and in the shadows
  below. Compare coverage in patches as well as over the whole view. The
  [previous density experiment](../island/reports/clouds-far.md) filled the gaps
  with haze.
- Trace remaining periodic detail to the offending sampling step before changing
  it. Compare a full march to the live four-by-four update during a pan and at
  rest. Check both above and below the deck, including the
  [dusk hillside](../island/frames/third-run/pins/hillside-dusk-cloud.webp).
  Reject a smoother orbit that turns the low sky into a ceiling.

### 3. Water that shows which bank you're beside

In the reference, trees darken one side of the water and the open sky lights the
other. The
[water shader](../../src/island/pages/island/ui/real/sea/sea-water.wgsl) has
waves, depth, Fresnel reflection and glitter. The reflection samples a clear
sky. No amount of wave tuning can put a tree in it.

- Keep a reduced-resolution view of lit land, trees and depth before drawing
  nearby water. Trace reflected rays against it and use the cloud layer for
  reflected sky where available. Preserve cloud occlusion above the deck and the
  existing sun and moon highlights.
- Filter by wave roughness. Fade misses and screen edges back to the sky. This
  approach can lose objects outside the view. Pan past a wooded bank to expose
  that limit. Keep shallow ripples, visible bed and broken foam where the water
  meets the material from step 1.
- Skip the capture beyond its useful distance. Check memory on resize and when
  switching looks. A second mirrored camera would have to select its own terrain
  and trees and handle rivers at many heights.

## How to judge the result

Compare the same places at the same hour on the base commit and after each
change. Keep the shot order, resolution and seeded clock fixed. Use
`pnpm shoot:island --world 1 --look real --backend webgpu` with these `--shot`
arguments, plus the world 0 dunes and alpine views from the existing beauty set.

| View       | Shot                                            | What to look for                                                              |
| ---------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| Shore      | `shore:19.968265,4.7460,2,270,0`                | Sand, wet edge, ripples and glare                                             |
| Forest     | `forest:17.99836,21.53461,25,50,8,18`           | Light under the canopy and across clearings                                   |
| River      | `bank:6.50770,-5.23946,57.2,230.3,11.4`         | Ground texture and the reflected bank while turning                           |
| Dusk       | `islets:17.98970,21.52376,90.5,77.8,14.9,0.438` | Preserve the [moonlit islets](../island/frames/third-run/pins/beach-dusk.jpg) |
| Orbit      | `orbit:8.02614,-5.23094,133462.9,172.3,37.9`    | Groups and clear lanes in place of uniform dots                               |
| High orbit | `wide:11.97849,8.60400,724811.6,17.1,14.9`      | No repeated diagonal shapes                                                   |
| Globe      | `globe:8.02614,-5.23094,8000000,0,0`            | Check the weave at both widths and look for seams                             |

Return paired frames and a short moving comparison, including the transitions
between scales. Include failures and performance costs beside the pictures.
Record draw calls, uploads and extra targets. Measure the live frame time
against the shelf's 60 fps target on an M2 Pro when available. Software
rasterisation verifies the picture only. Leave the default look alone until that
hardware check passes.

## DRY notes

Use the existing land anchors, gradients and footprint filtering. Share material
calculations with the cube where their inputs agree. Keep the weather field
common to cloud lighting, visible cloud and shade. Put the reflection lookup in
the island's shared water lighting path so the sea, rivers and lakes use one
projection and one fallback. Reuse the stage's reverse depth, air tables and
wave field. Check the cube's beach if shared code changes.

Regenerate shaders with `pnpm shaders:codegen`. Cover new pure calculations in
adjacent tests. Check affected tests, types, lint, formatting and the vova
export, then run the saved views in WebGPU. Keep the broader shelf intact for
work beyond this pass.
