# From the grass to the globe

The main loss on the ground came when [#299](https://github.com/vzakharov/vovazakharov.com/pull/299)
combined the planet's layers. Even at walking height the renderer stopped at
the fourth terrain scale, about 1.5 km. Grass and rock patterns that depended
on finer scales got zeroes. The new material follows the pixel footprint down
to the tenth scale. Slopes turn the light, damp sand catches the sky and the
smallest flecks fade with distance. The silhouette stays the same.

## Seven pairs on the island board

Look for **Ground to orbit** below the third run. Left is `c7895912` and
right is `bea7cfa5`, before the review factored out shared constants.
Both use world 1, the WebGPU look and the same camera and hour per pair.

- [Globe](../../../src/island-board/app/config/island/fourth-globe.webp) at 8,000 km. The thin line just right of centre survives both passes. Cloud groups break up the milky cover, but much of the land is still hard to read.
- [High orbit](../../../src/island-board/app/config/island/fourth-wide.webp) at 725 km. Look at the gaps over the water. Smaller clusters break up the broad, soft patches. A faint diagonal line survives.
- [Orbit](../../../src/island-board/app/config/island/fourth-orbit.webp) at 133 km. The water and coastline emerge under the clouds on the left. Faint diagonal texture remains on the right.
- [Coast](../../../src/island-board/app/config/island/fourth-coast.webp) at 12 m. Look just below the nearest trees. The wave faces catch pieces of the trunks and sky.
- [Shore](../../../src/island-board/app/config/island/fourth-shore.webp) at 2 m. Wet sand picks up the sky. Surf breaks into threads in the shallows. The far bank reflects in the water, with some very sharp streaks beside the glare.
- [River](../../../src/island-board/app/config/island/fourth-bank.webp) at 57 m. Ripples split the glare and patches of ground show through the green. There is still a sharp edge where the trees stop. This high view catches little of the bank in reflection.
- [Grass](../../../src/island-board/app/config/island/fourth-grass.webp) at 3 m. The plain green slope now has clumps and short bright strands. These are patterns in the material. From here they still look painted.

Build each revision with `pnpm build vova`. Replay the poses on a GPU with
the following command. The last number, when present, is hours past the
opening sun.

```sh
pnpm shoot:island --world 1 --look real --backend webgpu --no-build --size 640x360 \
  --shot globe:8.02614,-5.23094,8000000,0,0 \
  --shot wide:11.97849,8.60400,724811.6,17.1,14.9 \
  --shot orbit:8.02614,-5.23094,133462.9,172.3,37.9 \
  --shot grass:12.01418,0.06117,3,18,-20,20 \
  --shot bank:6.50770,-5.23946,57.2,230.3,11.4 \
  --shot shore:19.968265,4.746,2,270,0 \
  --shot coast:17.98970,21.52376,12,77,2,16
```

The board uses a software capture of those poses in headless Chromium on
SwiftShader. To get through the run on four CPUs, the capture harness reduced
both cloud shadow maps from 1024 to 128 texels a side, skipped intermediate
scene draws as tiles settled and read the selected frame straight from WebGPU.
The command above uses the normal shadow maps. The board cannot tell us how
fine shadow edges look in production or how the live cloud history holds up
as the eye turns.

## What a frame costs

These are draw calls and queue uploads on the selected frame. Each run
visited the poses in a different order. The baseline shore came first and
includes startup uploads, so its upload counts are not comparable.

| View       | Draws before → after | Uploads before → after | Bytes before → after |
| ---------- | -------------------- | ---------------------- | -------------------- |
| Globe      | 107 → 105            | 9 → 9                  | 2,784 → 2,784        |
| High orbit | 181 → 179            | 9 → 9                  | 3,968 → 3,968        |
| Orbit      | 202 → 200            | 9 → 9                  | 4,304 → 4,304        |
| Grass      | 585 → 584            | 10 → 10                | 14,448 → 14,448      |
| River      | 551 → 550            | 10 → 10                | 13,488 → 13,488      |
| Shore      | 731 → 730            | 149 → 11               | 8,567,840 → 17,360   |
| Coast      | 516 → 517            | 11 → 11                | 16,720 → 16,720      |

The two shadow squares now refresh independently when their centres or axes
change, a second elapses or the camera climbs or drops 150 m. A turn in place
can reuse both. Below 400 m a single draw copies the lit scene and reverse
depth into one half-width, half-height RGBA16Float target. At 1920 × 1080 it
uses 3.96 MiB plus eight bytes for the fallback. Climbing stops the copy. A
resize or disposal releases the scene target. Keeping multisampled colour
and depth across the split adds bandwidth. Each reflected ray can take twelve
steps and four refinements, and it can only see what the camera sees.

From high orbit a pixel can cover kilometres. A single column through the
weather field takes over as the footprint grows. The stepped descent uses the
orbit latitude, longitude and heading above, heights in km of 8000, 4800,
3000, 1850, 1100, 675, 395, 235 and 133.463, and pitch in degrees of
`37.9 × (frame / 8)²` starting at frame zero. It samples broad changes in
cover at 320 × 180. It stops above the deck.

## Still to check on hardware

Measure the same flight against 16.7 ms per frame on the M2 Pro, including
the live 4 × 4 cloud update. Pan past trees at water level and watch the
screen edge. Compare the globe at widths 1280 and 2000 to separate the
remaining lines from sampling artefacts. Check the moonlit islets, world 0
dunes and alpine ground, then profile resize and switching looks. Keep the
opening look unchanged while those checks are open.

Two limits stay as they are, with the alternatives in
[the review](https://github.com/vzakharov/vovazakharov.com/pull/307#pullrequestreview-6350998615).
A camera skimming a lake above 400 m gets no reflection of its banks. The
distant column uses local height for lighting but puts the cloud at 2,200 m
for depth, which can hide towers along the planet's rim.
