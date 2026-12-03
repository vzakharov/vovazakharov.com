# Trees: final report

Session `session_01WLCYzxMpXsEPqwfD9YEGGg`, branch `claude/island-trees`, final head b1e27e18, merged into the lead branch at b79a7868. Frames: `docs/remove-before-merging/frames/trees/`.

## What stands

- **Near the eye (2 m)**: bark, limbs, twigs, leaves on the broadleaves and needles on the conifers, grown from a rolled skeleton. Code under `src/island/pages/island/ui/real/trees/`, behind `ui/real/slots/trees.ts` as two layers, the trees and the far canopy.
- **From 30 m**: full crowns; the conifers read thin.
- **Far**: a canopy shell over dense forest, drawn only over land above the sea and only when looked down on, which is what removed the floating patches.
- **Light**: the air's, through `treeLit` (`airSunlight`, `airSkylight`, `throughAir`).
- **Cost a frame**: 1026 / 1048 / 1085 / 822 draws at 2 m / 30 m / 300 m / 1000 m; six buffer writes, about 20 KB.

## Left

- **The far view loses its canopy** over sparse stands and at grazing angles. The fix is impostors baked on the GPU: an atlas of 9 shapes × 8 azimuths × 3 elevations.
- **Canopy patches still hang over the water along a shore** seen at a low angle (`frames/real-renderer/belts-inlet-30-after.jpg`, left of centre; the sea's first frame shows them too).
- **Canopy and trees are not one-to-one**: `crownAt` places the shell's crowns, `tree-placing` the trees, and they disagree.
- **The canopy has no trunks**, and its ray is coarse (14 stops over 70 m).
- **Conifers are thin, and their needles alias.**
- **Colour was not checked in linear HDR.**
- **Tree meshes ignore the climate belt**: `Belt.keeps` should thin them (also in `report-real-renderer.md`).
- **Gaps in the seam**: the tenant's key and `except`; private land vertex buffers; no height over the ground in `FrameView`; the depth-only pass cannot alpha-test leaf cards; the `TREE_GROWTH` table.
- `/dry` and `/tend-prose` were not run on this branch.
