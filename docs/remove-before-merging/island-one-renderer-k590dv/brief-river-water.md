# Brief: rivers as water, seated in the land

For the session on `claude/island-river-water`, branched from the lead's
`claude/island-one-renderer-k590dv`. Read first, in this order: the plan's §
"For every team member" (`docs/plans/island-one-renderer.in-progress.md`, the
rules you work under), `report-rivers.md` and `report-sea.md` beside this file.

## The goal

The operator, on the rivers in `real` today: "loving it generally, all but
rivers". Three frames of theirs show why, each committed with its pose under
`docs/remove-before-merging/frames/rivers/`:

- `mouth-operator.webp`, world 1, `11.02598,-0.63811,133.4,96.8,-0.4` — a flat
  navy slab hundreds of metres wide standing over the valley floor, crowns
  poking through it, banks cut in straight lines, ending above the beach
  instead of meeting the sea.
- `upstream-operator.webp`, `11.02853,-0.61172,106.8,73.5,4.3` — the slab's
  near end dissolving into the canopy (the 250–600 m fade), a bank drawn as
  straight segments with a visible corner.
- `confluence-operator.webp`, `14.87863,-1.84931,947.8,291.5,2.9` — the slab
  running past the join into a pointed spike with teeth under it.

Done means those three poses and the existing `valley-1500` read as a river: water
lying in its channel below the banks, lit like water, meeting the sea at the
mouth and the main river at a junction without a spike, no crowns in the
channel, and still visible from 1500 m and 10 km as it is now.

## What is decided

- **The water sits in the land, not on it.** Either the fine ground is cut
  below the water along the channel or the water is drawn where the fine ground
  is below it; which one, and whether the ribbon stays, is yours once you have
  read `carve.ts`, `network.ts` (`water()`) and how tiles take their heights.
  The test is the frames: no slab edge over a bank, no fade into the canopy at
  the near end.
- **It is lit as water from what is already on the stage**: the sky mirrored
  from the air's sky table, sun glitter, Fresnel, the bed showing where it is
  shallow, out through `throughAir` — the sea's recipe (`ui/real/sea/`,
  `@/nature/shared/seaface`), with ripples along the flow instead of the FFT
  field. Reuse, do not copy: a piece both need goes where both import it.
- **Trees leave the channel**: their placement reads the river, so no crown
  stands in the water.
- **Junctions and bends**: a tributary stops at the main channel's edge; a
  ribbon's banks are limited at a bend tighter than its width, so it never
  folds.
- **The mouth meets the sea at sea level**, the river's water blending into
  the sea's.
- **Out**: lakes, rivers seen from orbit, displaced waves, flow animation beyond
  scrolling normals. They stay on the rivers' "Left" list.

## Your files

`src/island/pages/island/ui/real/rivers/**` and
`src/island/entities/terrain/drainage/**`. Narrowly, and each named in your
report: the trees' placement where it reads the river, the sea's files where a
piece moves down to be shared, `ui/real/tile-tenants.ts` and the tile worker
where the land needs the channel. Anything under `src/nature/shared/` that the
cube imports owes the cube's pixel check (`report-sea.md` § "The cube" says how
to read its noise).

## Budget and ending

Four hours, hard; the budget is rationed this week. At three hours, land what
is presentable and stop adding. The ending step: before/after pairs of the
three operator poses and `valley-1500` — before from the lead branch's head as
you found it, after from yours, both `--look real` — committed as JPEGs under
`docs/remove-before-merging/frames/river-water/`, every gate in the plan green,
`report-river-water.md` beside this file in the shape of the other reports
(what stands, which frames to trust, cost, edits outside your files, the poses,
Left), and one `send_message` to the lead, `session_01WLCYzx9AHgVwSKJhKGdUch`,
with your branch and head.
