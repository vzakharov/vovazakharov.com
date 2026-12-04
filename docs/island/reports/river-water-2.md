# River water 2: final report

Session `session_01WLCYzxqMVkujy5urqVGTgP`, branch `claude/island-river-water-2`, last merged with the lead at b6d80dd0. Frames: `docs/remove-before-merging/frames/river-water-2/`, `<shot>-before.jpg` from the lead's branch and `<shot>-after.jpg` from this branch's head, all `--look real`, world 1, 1280×800, WebGPU.

## What stands

- **A river's water lies on the ground it crosses.** A station's water was the filled surface of its coarse cell less the valley's depth, so over a coast's fine detail it could float metres over the grass — the beach pose's sheet. `settled()` (`drainage/model/settle.ts`) lowers each station's water to the fine ground under it, less `UNDER_GROUND`, sampled at the station, at its flood's two edges and along its segment, and never lets water run uphill downstream. A river reaching the sea comes down to sea level in its channel: the beach pose is now an estuary the sea fills.
- **Fractal banks.** Past its bank a river's carve runs on as a shelf a little under the water (`SHELF_DIP` of the channel's depth, `LEAST_DIP` at least), rising to the water's height over `SHELF_RUN` bank runs (`carve.ts`). The ribbon reaches out to the shelf's outer edge (`floodOf`), so the ground's own relief, wherever it stands over the shelf, decides where the water ends — the way it draws the sea's shore — and the ribbon's geometric edge lies under the land. Trees keep off the whole shelf: `waterAt` answers out to `floodOf`.
- **The course is a curve.** `curved()` (`course.ts`) subdivides every turn sharper than `TURN` with Catmull–Rom, up to `MOST_PIECES` pieces a segment, keeping the original points and their steps.
- **Ripples without a pattern.** The four sine trains are gone: `ripple()` in `rivers.wgsl` sums octaves of value noise, each turned and scrolled downstream, as slope where a pixel resolves it and as slope variance where it does not, so no ring or repeat shows at any distance. `RIVER_THIN` fades the water's column to nothing at the shore.

## Which frames to trust

`beach` is the strongest: the sheet of water that stood over the coastal grass is gone, and the river comes down into an estuary at sea level that the sea fills. `upstream` shows the rings gone — the ripples read as broken water at every distance — and the near bank no longer a ruled line, though its wander is gentle; the forest now stands back from the water across the whole shelf, which reads as a wide lawn along the river. `mouth` shows the river in its channel through the beach at sea level; the colour step to the sea stands. `bank` (after only, 20 m) shows the ripples close up: no tiling, no rings. `confluence` is mixed: the main river's banks are a little more ragged, but the tributary now runs in a trench whose dark cut walls show — settling lowered its water to the fine ground, and the carve's banks climb steeply from it — and the outer bank's corner at the junction stands.

## Cost

- **Build**: settling samples the fine ground about 455k times a world; the river build went from about 2.6 s to 4.3 s.
- **Stations**: about 150k → 195k from the curve, so the ribbon's vertices and the carve's segment lists grow by the same 30%.
- **Overdraw**: the ribbon reaches out to the shelf's edge, about three times its old width; most of that lies under the land and fails the depth test early, but it is fragment work the old ribbon did not do.

## Edits outside my files

- `src/island/entities/terrain/river/model/world-rivers.ts`: settles the network (`settled`, `SETTLE_CUT = 60`) before it is handed on.
- `src/island/entities/terrain/index.ts`: exports `floodOf` in place of `shoreOf`.

## The poses

World 1, as `lat,lon,height,heading,pitch`:

- `beach`: `11.02390,-0.63671,26.7,88.4,-0.4`
- `mouth`: `11.02598,-0.63811,133.4,96.8,-0.4`
- `upstream`: `11.02853,-0.61172,106.8,73.5,4.3`
- `confluence`: `14.87863,-1.84931,947.8,291.5,2.9`
- `bank` (after only): `11.02853,-0.61172,20,115,-12`

## Left

- **The shelf's wander is modest.** The carve scales the ground's relief down toward the river, so over the shelf there is less of it to wander by; a wilder bank wants the relief kept whole over the shelf, which raises the bank's own height too.
- **A tributary's trench at the confluence**: its cut walls show dark from 950 m; easing the bank where settling lowered the water well under the coarse ground would hide them.
- **A wide lawn along the river**: trees keep off the whole shelf, five bank runs past the bed; letting them stand where the shelf's ground is over the water would bring the forest back to the waterline.
- **No wet bank.** The ground beside the water is lit as dry land; darkening it wants the land shader, outside this brief.
- **The mouth's colour step** stands as it did.
- **Ponds past the flood.** Where the raw ground beyond `floodOf` lies under the river's water, nothing draws water there; not seen in the frames.
- **The 3% nudge past 1.5 km** stands.
