# Clouds in `real`: final report

Session `session_01WLCYzwwRqtkDqsgcfCE49k`, branch `claude/island-real-clouds`, off the lead branch at 5176a22e; the head is the commit that adds this report. Frames: `docs/remove-before-merging/frames/real-clouds/`. Brief: `docs/remove-before-merging/island-one-renderer-k590dv/brief-real-clouds.md`.

## What stands

Seen in frames of world 1 from the beach (2 m), 10 km and orbit (1500 km).

- **A deck around the planet**: cumulus and stratus between two spheres (floor 800 m, roof 6000 m over the sea) and an ice cloud's sheet at 9 km, marched from the eye wherever it stands — under, in or over the deck.
- **Kinds by weather that varies across the planet**: a wide cover map leaves patches of clear sky and patches of cloud; within the cloud a second map sets belts of flat stratus (0.8–1.7 km) against heaped cumulus from 1.5 km, whose tops rise from 2.8 to 6 km where the cover is fullest; cirrus streaks in patches of their own.
- **No pits**: the noise is gradient noise folded into billows, never cellular, baked once into two tiling 3D volumes (64³ shape, 32³ detail). The deck's noise is pushed aside by two scales of the weather (≈50 km and ≈16 km), so its 14–41 km tiles never line up into a lattice from orbit.
- **Lit from the air's tables** (`@/nature/shared/air`): sunlight and skylight at the cloud's height, a dual-lobe phase (moved from the cube's sky into `cloud-phase.wgsl`, shared), Wrenninge's multiple-scattering orders, a 4-step march toward the sun, and the air between the cloud and the eye from `airReach`.
- **Half size, set among the land at full**: the march writes light, what passes, and metres to the nearest cloud at half the frame's size; the show pass lays it over the scene at that depth, so land in front hides it per full-size pixel.
- **From far**: the filtered noise's threshold and thickness follow the footprint on the eye's ray only, so a field of heaps stays white from orbit and is not shaded by its own thickening.
- Code under `src/island/pages/island/ui/real/clouds/`, behind `ui/real/slots/clouds.ts`.

Which frames to trust: `beach-after.jpg` (cirrus overhead, heaped and flat cloud to the right) and `orbit-after.jpg` (a field with frayed edges, clear gaps, no lattice). `ten-km-after.jpg` reads as clouds from above, but their contours are straight-edged — see Left.

## The cube

Zero differing pixels. `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out`, shot three times on the base (5176a22e) and three on the head: every eye of the third head shoot equals all three base shoots pixel for pixel. The first two head shoots landed in the other state the run-to-run noise gives (90–300 thousand pixels a frame), and differ from the base by exactly what they differ from the third head shoot by.

## Cost a frame

- Two passes, two draws: the half-size march in the frame's `prepare`, the full-size show in the scene. Two uploads: the march's own frame block and 80 B of drift anchors. The volumes are baked once, at start.
- Whole-frame counts with clouds: 915 draws and 10 uploads (16.7 kB) at 2 m; 87 draws and 9 uploads (2.5 kB) at 10 km; 159 draws and 8 uploads (3.4 kB) from orbit.
- Per half-size texel, worst case: up to 72 steps, each with 4 weather reads, 2–3 deck reads and a 4-stride sun march of 2 deck reads each — some 15 volume reads a step where cloud stands; clear weather skips at double stride.
- Frame time on an M2 Pro: not measured. The march is the heaviest thing in the frame and the first place to cut — fewer steps, or a temporal resolve over several frames.

## Edits outside `ui/real/clouds/`

- `src/island/shared/frame/layer.ts`, `stage.ts`: the stage carries `airGroup`, the air's bind group, so a layer's own pass can read the air.
- `src/island/shared/frame/index.ts`: exports `FRAME_BLOCK_BYTES` and `packFrame`, so the march packs its half-size frame block.
- `src/nature/shared/sky/cloud-phase.wgsl` (new), `cloud-veil.wgsl`, `clouds-wgsl.wgsl`, `index.ts`: the cube's `henyeyCloud` and `cloudPhase` moved into a module of their own that both renderers import. The cube's code is otherwise untouched.
- `ui/real/slots/clouds.ts`: the slot fills with the layer. `ui/real/layers.ts` is unchanged.

## The poses

Before is `--look fine`, after `--look real`, world 1, 1280×800:

- `beach`: `19.968265,4.7460,2,270,25`.
- `ten-km`: `19.968265,4.750977,10000,270,-10`.
- `orbit`: `19.968265,4.750977,1500000,0,-90`.

## Left

- **Frame time on an M2 Pro**, and with it whether the 72-step march holds 60 fps.
- **Straight-edged contours from 10 km**: at that footprint the shape volume's texels (~640 m) show as polygons. Likely a finer octave or a cubic read of the volume at mid footprints.
- **The march ignores the land**: a cloud behind a hill adds into a texel whose front is a nearer cloud; the show's depth test holds only the front.
- **No temporal resolve**: the march's jitter is a fixed hash per texel.
- **The climate's belts are not read**: the weather is noise alone.
- **Haze from `airReach`**, not `throughAir`, so it may not match the land's haze exactly.
- **Shared, not merged by `/dry`**: the wrap `into(value, period)` stands in the clouds' layer, the frame block and the sea's two files, and sharing it trips `vova/no-export-namesake`; `sphereCrossings` in the march repeats the air shell's `shellCrossings`, which the air's public API does not export.
