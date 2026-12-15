# The climb from the coast

Find **The climb from the coast** below **Ground to orbit** on the island
board. Each pair shows the previous preview on the left and the new weather
on the right. Read across each row. The eye starts at the same two islets
in world 1, facing 77° with 2° of tilt and the sun 16 hours past opening.
Only the height changes. The camera looks down automatically as it climbs.

## What to look for

Start with [95 km](../../../src/island-board/app/config/island/ascent-95km.webp).
The earlier view has little white dots almost everywhere. Now scattered
clouds on the left give way to a bank on the right, with a channel of blue
water between them. The bank still shows up at
[230 km](../../../src/island-board/app/config/island/ascent-230km.webp)
as the island shrinks. The glare washes out part of it. At
[45 km](../../../src/island-board/app/config/island/ascent-45km.webp)
many individual clouds still look like dots. Check the first patches
joining up around the glare on the right.

In the trade winds the old near view could draw clusters of towers
but could never join their bases. The distant view thickened the cloud
with its own pattern. Towers now share a base in damp air. Dry air
breaks up the edges along the same lines as the towers.
The height and density of that base determine how much light gets
through it, even when it fits inside one pixel. The renderer still draws
individual towers in the gaps.

The [whole planet](../../../src/island-board/app/config/island/ascent-10500km.webp)
has clearer stretches of ocean. The bright hook on the left still looks
too solid. This is a procedural approximation. A single sample at 2,200 m
locates the distant column, so high cloud can shift against the coast at
a shallow angle.

## Replay the climb

Build each revision with `pnpm build vova`. The two frame sizes exercise
different levels of cloud detail at a given altitude.

```sh
pnpm shoot:island --world 1 --look real --backend webgpu --no-build --size 576x324 \
  --shot coast12m:17.98970,21.52376,12,77,2,16 \
  --shot coast8km:17.98970,21.52376,8000,77,2,16 \
  --shot coast45km:17.98970,21.52376,45000,77,2,16 \
  --shot coast160km:17.98970,21.52376,160000,77,2,16 \
  --shot coast480km:17.98970,21.52376,480000,77,2,16 \
  --shot coast1500km:17.98970,21.52376,1500000,77,2,16

pnpm shoot:island --world 1 --look real --backend webgpu --no-build --size 1152x648 \
  --shot coast95km:17.98970,21.52376,95000,77,2,16 \
  --shot coast230km:17.98970,21.52376,230000,77,2,16 \
  --shot coast10500km:17.98970,21.52376,10500000,77,2,16
```

For these stills the capture harness used the same exported app
(`bea7cfa5`) on both sides, with the original cloud shaders on the left
and the cloud shaders from `dabf3cdc1` on the right. The intervening
review up to `85a6fb5b` factored out constants. Both sides ran on
SwiftShader in Chromium with the clock held still, both cloud shadow maps
reduced from 1,024 to 128 texels a side and intermediate draws skipped
while tiles settled. The harness read the selected frame directly from
WebGPU. The commands above use full shadow maps. Check the transition
in motion and frame times on a hardware GPU.

## What changed with the renderer

The [Three.js cloud model](../../../src/island/pages/island/ui/cloud-cover.ts)
shaped the edges of cells into rings and cut channels between them.
In the WebGPU port the [rule for joining towers](../../../src/island/pages/island/ui/real/clouds/clouds-heaps.wgsl)
used to multiply by how flat their tops were. In the trades that factor
could be zero for an entire field. That explains why the dots survived
even in a thick bank.

The [dune measurements](../../../src/island-board/app/config/island/beauty-swift.yaml)
on the M2 Pro already put Three.js Fine at 203 ms toward the sea and
79 ms inland, well above the 16.7 ms budget. To compare the two looks,
open `/island?measure#1@17.98970,21.52376,12,77,2,16` on WebGPU. Keep the
tab visible and the camera and window still. Compare the `fine` and
`real` rows with a dash in the second column. That measures the cost of
each complete look, including its choice of effects.
