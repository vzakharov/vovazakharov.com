# sea-swell — the patterned waves on the open sea, seen from the air

Branch `claude/island-sea-swell`, final. Frames are under
`docs/remove-before-merging/frames/sea-swell/`.

## What was wrong, and what changed

1. **The 3.2 km swell tile repeated in rows.** The diagnostic paint proved it
   (`op-sea-diagnostic.jpg`): with the swell cascade zeroed on alternate
   half-tiles, the ripple rows vanish exactly there. The fix reads cascade 0 in
   patches: 1.6 km equilateral triangles, one hashed tile offset per corner,
   and a blend whose weights' squares sum to 1. That keeps the variance, so the
   glitter keeps its width (`planet-waves.wgsl`, `swell-patches.ts`). Merged
   at 791da64f4.
2. **The swell itself was near a single sine.** With JONSWAP sharpness 8 and
   cos^2s narrowness 40, even an untiled sea reads from the air as ruled
   parallel ripples. The candidate a98096d62 widens it to sharpness 3.3 and
   narrowness 12 in `src/nature/shared/sea/sea-state.ts`. The pairs are
   `wide-*`. The island's fine look does not read `SEAS`, so its pairs are
   byte-identical. The file's other reader is the cube's outdoors
   (`src/cube/widgets/outdoors/scene/ui/sea-layer.ts`, and `sea-height.ts`,
   whose `seaHeightAt` only its own test calls). Seen from the beach at eye
   level (`cube-outside-*`, the `wake-sea` eye, same clock), the cube's sea
   looks the same: 1,349 of 1,024,000 pixels move by more than 3 levels, all
   in the far band. Its tests pass.

## Open levers, not pulled

- **Scope the widening to the air.** Today the widening reaches the beach too.
  A narrow swell near the eye and a broad one from the air would take two
  spectra in cascade 0, i.e. a second sea state, and the lead ruled that out.
- **A slow gust field over tens of km**, scaling the swell's amplitude by
  about 0.6–1.4. The lost variance would go into spread, so the glitter width
  holds. It gives the cat's-paw lanes a real sea has. It costs one value-noise
  lookup a pixel and one more anchor set in the sea block.
- **Patch size.** `PATCH_SIDE` is 1600 m, half a tile. A smaller side breaks
  crests sooner, a larger one shows longer runs of one stretch of tile.
  It is untuned beyond one value.
- **GPU timing.** The shoot reports only the browser's script time. The
  patches' cost (2–6 swell reads a laying instead of 2) has not been measured
  on real hardware.
