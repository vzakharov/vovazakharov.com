# The sea in `real`: final report

Session `session_01WLCYzzhyJM8Mad4Jxhw1GA`, branch `claude/island-sea`, final head 5c3d12af, merged into the lead branch at c8db3da1. Frames: `docs/remove-before-merging/frames/sea/`. The session's own brief and handover: `docs/remove-before-merging/island-sea/brief.md`.

## What stands

Seen in frames of world 1 at 2 m, 100 m, 10 km and 1500 km.

- **A water surface** from the FFT wave field's slope maps, laid triplanar on the sphere: the sky mirrored from the air's sky table, sun glitter from the air's sunlight, Fresnel, every pixel out through `throughAir`.
- **Shallows show the bed**: a turquoise ring at the coast from 10 km, sand through the water at 2 m. A surf band of foam at the beach; waves die as the water shoals.
- **No visible repeat or seam** at 2 m, 100 m or 10 km; from orbit a blue sea with a soft glint under the sun.
- **How it draws**: a sheet on every tile whose lowest point is at or under the sea, after the land; the sphere is a backdrop at the far plane and writes no depth. Layer order: sky, land, sea, trees, clouds. Code under `src/island/pages/island/ui/real/sea/`, behind `ui/real/slots/sea.ts`; `flat-sea.wgsl` is gone.
- **No displaced geometry**: the `shift` maps are bound and unread.

## The block under the sun

Every `real` frame facing the sun had a black block with blue fringes at the horizon, with or without the sea. `src/nature/shared/air/air-reach-bake.wgsl` stored glow over the stretch's share in `rgba16float`; for rays just over the horizon toward the sun the value passed 65504, the texel became +Inf, bilinear blends of it gave NaN on far land at the sun's bearing, and the bloom spread it into a block. The bake now caps what it stores at 65504 (`glowStored`, 10ef14ce). Pair: `sun-block-before.jpg` / `sun-block-after.jpg`. Those few texels hold less than the true glow; a store that does not divide by the share there would be the full answer.

## The cube

Zero differing pixels, with a caveat. `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out` is not steady from run to run: two shoots of one tree differ by 110–300 thousand pixels a frame, each frame landing in one of a few states. Compared across several shoots of the base and of the head, every eye has an exact match, and none has a difference that a reshoot of the same tree does not also show.

## Cost a frame

- One compute run of the wave field, in the frame's encoder; no extra render pass.
- One draw per shown sheet and one for the sphere. Whole-frame counts: 911 draws and 8 uploads (16.3 kB) at 2 m; 1107 draws and 8 uploads (20.7 kB) at 100 m, against 1015 and 6 with the flat sea; 162 draws and 7 uploads (3.2 kB) at 10 km.
- Per sea pixel: 8 wave-map reads for one triplanar laying, up to 24 where three axes blend; the sky table 3; the sun's and the sky's light 1 each; the two reach tables 1 each. Foam lace reads only where foam is thicker than 0.02.
- Frame time on an M2 Pro: not measured.

## Edits outside `ui/real/sea/`

- `src/nature/shared/air/air-reach-bake.wgsl`: the cap.
- `src/nature/shared/seaface/`: `sea-light.wgsl` and `sea-foam.wgsl` split into `sea-lobes.wgsl` and `sea-lace.wgsl`, so the planet's sea reads the lobes and the lace without the cube's surface.
- `ui/real/layers.ts`, `ui/real/slots/sea.ts`, `ui/real/land-tiles.ts` (`GpuMesh`), `ui/real/tile-tenants.ts`, `lib/tile-worker.ts` and the tile protocol: the sheet and its bed heights per tile, all-sea tiles included.

## The poses

Before is `--look fine`, after `--look real`, world 1:

- `shore-2m`: `19.968265,4.7460,2,270,0` — on the beach, along the waterline into the sun.
- `inlet-100m`: `19.968265,4.750977,100,270,-10` — into the sun.
- `first-tile`: `19.968265,4.750977,10000,0,0`.
- After only: `sun-10km` (`…,10000,270,-20`), `down-10km` (`…,10000,0,-60`), `orbit` (`…,1500000,0,-90`).

## Left

- **A river's mouth meeting the sea was not checked**: no frame shows one.
- **Frame time on an M2 Pro.**
- **The air's glow store past the cap.**
- **A few pinkish specks**, a pixel or two, at island edges in the shallows from 10 km; unexplained.
- **Displaced geometry.**
- **Canopy patches over the water along the shore** show in `inlet-100m-after.jpg`; they are the trees' far canopy (`report-trees.md`).
- `/dry` and `/tend-prose` were not run on this branch.
