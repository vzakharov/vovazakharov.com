# Brief: the globe's light — the night-side oval, the pink rim, the pale land

Branch `claude/island-globe-light`, package name `globe-light`. Read `common.md` beside this file first, then `docs/island/reports/air-tables.md` and `docs/island/reports/sea.md`.

The operator's list from the second run names these in five words each and nothing more: "the glint oval, night sheen, pink rim and pale land". No frame was shot for them alone, so your first hour is making the frames that show each, and writing down under each what a photograph of the Earth from that distance shows instead. Everything here is the planet seen whole or from high orbit; nothing you change may alter a frame from the ground, and the regression set proves it.

## Yours, and not yours

- **Yours**: `src/island/pages/island/ui/real/sea/**`, `src/island/pages/island/ui/real/air-sky.wgsl`, the land's colour from far in `src/island/pages/island/ui/real/land-*.wgsl`, `src/island/shared/frame/**` (the lamps, `air-lit.wgsl`, the frame block), and the island's use of the air tables.
- **Shared code you may change only with proof**: `src/nature/**` (the air tables, the sea's lobes) is another app that other sites draw with; `src/masd.json` says who. Prefer a change on the island's side. A change there needs a before/after of one frame of each consumer, and a line to the lead before it lands.
- **Not yours**: everything under `ui/real/clouds/` (two sessions, `claude/island-clouds-far` and `claude/island-clouds-near`). The weave of dashes over the disc, the hairline meridians and the white patches with ruled borders are the far session's. The clouds' own night light (`cloudNight` in `clouds-lit.wgsl`) is the near session's: if the night side's sheen turns out to be cloud, hand it the finding with your paint frame.
- The frame block (`frame-block.ts`) is read by every shader. Adding a field is fine; changing what an existing one means is a message to the lead and both cloud sessions first.

## What the frames show today

`docs/island/frames/second-run/closing/globe.jpg` (pose `globe:8.02614,-5.23094,15000000,0,0`), `globe-2000-8000km.jpg`, `operator/globe-weave-operator.webp`:

1. **A grey-white oval on the night side**, a third of the way from the terminator to the dark limb, soft-edged, with a small dark square nicked out of it.
2. **A pink-orange band** along the terminator and at the day side's upper and lower limb, wider and more saturated than the Earth's twilight band, which from this distance is a hairline.
3. **The land is pale mint**, lighter than the sea beside it and without any of the greens, browns and ochres it has from 100 km.
4. **The night side is otherwise flat black** to the limb: no moonlit sea, no faint cloud, no thin blue line of air at the dark limb.
5. A broad white bloom left of centre on the day side, where the sun's glint would be: check that it is the glint seen through cloud and not the cloud lit twice.

## Readings to test, per defect

Paint before you change, as `common.md` says. For this package the cheapest paint is turning terms off one at a time: the moon's glint, the sun's glint, the night fill, the air's glow, the cloud layer.

### 1. The oval on the night side

**Reading**: it is the moon's glitter on the sea. `sea-water.wgsl` adds `moon * glint(waves, eyeward, frame.moon.xyz * lobes, shown)` wherever the moon's mirror direction meets the eye, and `risen(normal, frame.moon.xyz)` lets it through where the moon is up. A full moon stands opposite the sun, so from over the terminator its mirror point lies on the night side: an oval. That much is physics; what is wrong is its size and brightness. From 15 000 km the roughness the glint is spread by is the whole ocean's (`facetsOf` at the pixel's footprint), so the lobe is wide, and the moon's lamp is exposed by a lens set for the day side that fills the frame. The real moon's glint on the night ocean is some 400 000 times fainter than the sun's and cannot be seen in a frame exposed for daylight.

**Tests**: turn the moon's glint off (the oval goes: confirmed). Print `frame.moonLamp` against the sun's lamp: the ratio the frame carries. Shoot the same pose at midnight for the island, where the eye is over the night side and the lens opens up: there the oval should be the brightest thing on the sea, and should stay.

**Fix direction**: the ratio of the lamps is a choice made for a night on the ground, where the eye has adapted. From orbit the lens is exposing for the day side, so either the lens's exposure already accounts for it and the moon's lamp is too strong against the sun's (fix the lamp; check a ground night frame still reads), or the lamps are right and the exposure must follow what fills the frame. Find out which by the numbers, not by taste. The dark square in the oval is a tile's sea drawn by another path (`tile-sea.wgsl` against `planet-sea.wgsl`): the island's own tiles on the night side disagreeing with the planet's sea about the moon; they must agree to the last bit, as they do by day.

### 2. The night side, and the night's fill being one number for the planet

**Reading**: `nightSkylight()` in `air-lit.wgsl` is `frame.skyLamp.rgb * (1.0 - frame.sun.w)`, and `frame.sun.w` is the day at the eye: one number a frame. `nightSky` uses `frame.zenith`, the eye's own up. On the ground that is right. From orbit both a day and a night are in the frame, and every point takes the eye's: with the eye over the day side the night side gets no night fill at all (flat black), and with the eye over the terminator the day side gets half a night's. The same holds for anything else read per frame that is really per place: check `sunThrough`, the lamps' colours, and the clouds' `cloudNight`.

**Fix direction**: night is a property of the point lit, from `dot(up at the point, sun)`, with the same curve the frame's `day` is made by (find it where the frame block is packed, `frame-block.ts`, and keep one definition: the frame's number becomes that function evaluated at the eye). A function of the local zenith's lift, taken by `matteInAir`, the sea's lamps and the sky. On the ground it must return what the frame's number returns now, to the bit: prove it with a ground frame at dusk before and after.

Then the night side from orbit: a moonlit ocean is dark blue-grey, not black; cloud shows faintly; the dark limb has a thin line of air where the sun still reaches the high atmosphere past the terminator. `air-tables.md` says what the tables give past the terminator and names "a small step at the geometric horizon row in 20,000 km panoramas, at the ends of the terminator": that is in this band and yours.

### 3. The pink rim

**Reading**: three candidates, told apart by turning the cloud layer off and then the land and sea's own air (`throughAir`):

- The clouds near the terminator lit by a sunset-coloured sun (`airSunlight` at a low lift is red, which is right) but with too much of them standing in that light: the band's width is the range of lifts over which the sun's colour is red and the cloud still bright. On the Earth that band is about 1° of arc, 100 km: a hairline on a globe. If ours is 5–8°, the tables' sunlight is dimming too slowly below the horizon for the cloud's height, or the cloud takes the sun's colour at the sea's level while standing at 10 km. The fix would then be in the near session's `clouds-lit.wgsl`: give them the frame.
- The air's own glow along the limb (`reach.glow`) carrying the sunset's colour into the day side's limb, where the path through the air is long. On the Earth the day limb is blue-white.
- The show pass or the lens: a bloom or a tone curve turning a bright white rim pink at half resolution. Shoot at the full size and compare.

Measure the band's width in degrees from the frame before and after, and write the number down.

### 4. The pale land

**Reading**: from 15 000 km the land is drawn by the coarsest tiles under the whole column of air. Candidates: the far land's albedo is an average that comes out lighter than the near land's (the colour of a coarse tile should be the mean of its fine tiles' colours, in linear light: check what `land-layer.wgsl` and its `land-*.wgsl` parts return for a 20 km footprint against the mean of a 100 km frame's pixels over the same ground); the air's glow added over land as over a black sea makes it pale where its own albedo is high (correct physics, and then the land is right and the sea is too dark, so check the sea's body colour against the Earth's, which from orbit is a deep blue of about 0.06 albedo against vegetation's 0.1–0.2 in the visible, darker in the blue); or the night fill of item 2 is being added to it. Paint the albedo alone, with no light and no air, from 15 000 km and from 100 km over the same ground, side by side.

What it should look like: from orbit the Earth's land is darker than its clouds and of about the sea's brightness or a little above, olive and brown, with the green only showing in the densest forest; deserts pale ochre; snow white.

### 5. The limb

At 2000 px the day limb's edge steps in blocks (the half-size cloud frame, or the air's shell). Whichever layer it is, find it by turning layers off; if it is the cloud frame it is the far session's (`clouds-show.wgsl`).

## Order

Item 2 first: it changes what every other item's frame looks like. Then 1, 3, 4, 5.

## Poses

- `globe:8.02614,-5.23094,15000000,0,0` and `globe8k:8.02614,-5.23094,8000000,0,0` (the operator's two).
- The same two with the hour set so the eye is over the night side, and so the terminator runs down the middle (the sixth field is the hour).
- One at 400 km (the height of a space station) looking at the horizon across the terminator: the frame where the air's colours are judged against the best-known photographs there are.
- Regression, from the ground, each to come out the same to the eye: `closing/low-up.jpg`, `closing/valley.jpg`, `closing/haze700.jpg`, and a ground frame at dusk and one at night of your own, shot before your first change.

Globe frames take the software rasterizer longest of all. Shoot at 1280 wide while diagnosing and at 2000 only for the pair that goes on the board.

## The brief ends when

Each of the five has a pair on the board or a written finding handed to the session whose code it is, the ground frames are unchanged, and the final report is sent.
