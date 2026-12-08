# globe-light: final report

Branch `claude/island-globe-light`, head `fc90fd5ff`. All frames are world 1,
1280x800 unless said, under `docs/remove-before-merging/frames/globe-light/`.

## Built

- **The night side's flat black: the night fill was the eye's.**
  `nightSkylight()` took one number per frame, the daylight under the eye, so
  from over the day side the night side got no fill. The frame block now carries
  the sky's fill at full day and full night and the twilight's two sines
  (`skyByDay`, `skyByNight`, `twilight`; fields added, none changed), and
  `nightSkylightAt(lift)` takes the fill where the sun stands at the point lit,
  by the curve `daylight` in `day.ts` is. Over the eye it returns what the
  frame's number did. `matteInAir` and the sea's fill take it. de60062d1, pair
  `globe-before.jpg` / `globe-after.jpg` (ab2e0f20c).
- **The grey-white oval: the moon's glint exposed for a night-adapted eye.**
  The moon lamp is a sixteenth of the sun's, where a real full moon is about a
  400 000th. That ratio is right for an eye adapted to night on the ground, and
  wrong for one adapted to the day side that fills the frame. `nightSeenAt(lift)`
  dims the night's lamps (moon and night fill) by `NIGHT_ADAPTS` = 4000 for each
  whole day the eye stands in more than the point does. Where it is as dark as
  over the eye nothing changes. 53e5ea6bc, pair `globe-moon-before.jpg` /
  `globe-moon-after.jpg` (b3c92afa4). The oval is gone from the day-adapted
  frame.
- **Regression:** `low-up` and `haze700` came out pixel-identical. Dusk
  (`6.54648,-5.24129,30,270,5,1.55`) and night (`…,30,90,5,4`) kept their mean
  brightness (110.3, 79.4), differing only in leaf speckle. `globe-h12` changed
  by a mean of 0.08. `valley` was dropped on the lead's word.

## Closed without a change of mine

- **The pink band: physical in extent, no fault found.** Three paints:
  1. The air's glow is the source. With `throughAir`'s glow off, the band goes.
  2. The table's direction resolution is not the cause. The glow table's texels
     fall 6–8 px apart at the terminator, against a 40 px band.
  3. The glow ends where the physics says it should. The ground goes dark 20–29°
     of arc past the terminator and the glow ends about 4° later, within real
     twilight's 3–5°.

  The brief's 1° figure is for the band seen in a cloud's colour. The clouds'
  sunset light is clouds-near's.

- **The pale land: the cloud layer's veil.** Pair `globe-noclouds-before.jpg`
  (head) / `globe-noclouds-after.jpg` (cloud layer dropped), d192ce646.
  - Without clouds the sea is deep blue and the land distinct. With them a pale
    blue-white haze covers the whole lit disc, sea included.
  - The air's glow over lit land paints under 0.04 of the sun in green, as real
    air's path reflectance is.
  - The land's albedo from orbit is 0.1–0.2 in green, the upper range of real
    vegetation. Halving it from afar loses the land into the veil, so the land's
    colour is not what to change.
  - Handed to clouds-far. Its lead suspect is the far deck drawing the heaps'
    mean cover as an even haze.
- **The blocky day limb at 2000 px: the half-size cloud frame.** Pair
  `globe2000-noclouds-before.jpg` / `-after.jpg` (2000x1250), fc90fd5ff. Without
  clouds the limb is a smooth gradient. With them it steps in 2-px stairs and
  blobs. Handed to clouds-far.
- **The white bloom left of centre** is the sun's glint: it stands in the
  no-cloud frame too, softened there by nothing but the sea's roughness.

## Follow-ups after the lead's merge

- **The trees take the night per place**: `nightSkylightAt` and `moonlightAt`,
  f8e48b8a0. Pairs `trees-night-*`, `trees-dusk-*`: ground frames identical, as
  they should be, since over the eye the two lights are the same.
- **The night dome fades with the gas over the eye**, 5cee3b0ff. Pairs
  `dome-globe-h6-*`, `dome-night-*`: the sky around the globe at h6 goes from
  mean 168 to 15 (black space); the ground night moves by under 0.3 of mean.
- **The cloud hairlines are not the terrain's skirts.** With every tile's skirt
  dropped, globe8k at 2000x1308 is the same frame (mean diff 0.03, no column
  differs): `debug-skirts-globe8k.jpg` / `debug-noskirt-globe8k.jpg`, pose
  `--size 2000x1308 --shot globe8k:8.02614,-5.23094,8000000,0,0`. The depth that
  beats the deck, per clouds-far, stands 5 to ~800 km in front of it. The
  terrain is rivers-3's this run, so it goes no further here.

## Left

- **The clouds' night light** (`cloudNight`): clouds-near switches it to
  `nightSkylightAt`.
- **Not tested:**
  - the dark square in the oval (`tile-sea` against `planet-sea` under the moon),
    now invisible from a day-adapted eye;
  - the thin line of air at the dark limb.
- **The shoot clock trap** (a shot without hours inheriting the last one's
  clock) is fixed by the lead in e0e50a9e.
