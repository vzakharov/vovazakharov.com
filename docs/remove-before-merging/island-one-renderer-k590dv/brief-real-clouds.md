# Brief: clouds in `real`

For the session on `claude/island-real-clouds`, branched from the lead's
`claude/island-one-renderer-k590dv`. Read first, in this order: the plan's §
"For every team member" (`docs/plans/island-one-renderer.in-progress.md`, the
rules you work under, and its § "What gets prettier" item 6), then
`report-real-renderer.md`, `report-air-tables.md` and `report-sea.md` beside
this file.

## The goal

`real` has an empty slot where clouds go (`ui/real/slots/clouds.ts`), and the
operator asked for them in this run. Done means a cloud deck around the planet
in `real` that reads as clouds from the inlet's beach looking up, from 10 km,
and from orbit, lit by the same sun and sky as the land and the sea, at a frame
cost a 60 fps target on an M2 Pro can carry.

The operator's earlier words on the three.js clouds, which `real`'s must not
repeat: "трипофобные облака — добавить и правдоподобности, и разнообразия". No
regular pits; more than one kind.

## What is decided

- **The cube's clouds, generalised to a sphere.** The cube marches clouds over
  a flat world from `@/nature/shared/sky` (`cloud-body`, `cloud-noise`,
  `cloud-veil`, `clouds-wgsl`); `real` needs them as a shell between two radii
  around the planet, marched from the eye on the ground, inside the deck, and
  from orbit. What both apps can share goes there; the cube stays the same to
  the eye, proven by its pixel check (`report-sea.md` § "The cube" says how to
  read its noise).
- **Lit from the air tables** (`@/nature/shared/air`): sunlight through the
  air to each sample, the sky's ambient, and every pixel out through
  `throughAir`, so the deck hazes with distance like the land.
- **Drawn at half resolution** and upsampled with depth awareness against the
  land, because `real` has no temporal rung yet. A temporal resolve is allowed
  as a trial only with its drowsiness at 0 (the plan's § "The batch of
  questions", question 3), and only if half size alone does not look right.
- **At least two kinds**: a cumulus field and a stratus or cirrus layer, by a
  coverage field that varies across the planet. Reading the climate belts for
  where each kind goes is welcome if it is cheap; not required.
- **Out**: cloud shadows on land and sea, rain, weather fronts and spirals,
  wind animation beyond a slow drift. They stay on the plan's list.

## Your files

`src/island/pages/island/ui/real/clouds/**` (new) and
`ui/real/slots/clouds.ts`. Narrowly, and each named in your report:
`src/nature/shared/sky/**` where a piece moves down to be shared,
`ui/real/layers.ts` for the slot's place in the order. Another session,
`claude/island-river-water`, works on rivers, tiles, trees and the sea at the
same time: stay out of those files.

## Budget and ending

Four hours, hard; the budget is rationed this week. At three hours, land what
is presentable and stop adding. The ending step: before/after pairs — before
`--look fine`, after `--look real`, world 1 — of the inlet's beach looking up
(`19.968265,4.7460,2,270,25`), the inlet from 10 km facing the sun
(`19.968265,4.750977,10000,270,-10`) and from orbit
(`19.968265,4.750977,1500000,0,-90`), committed as JPEGs under
`docs/remove-before-merging/frames/real-clouds/`; the cube's pixel check if
you touched `src/nature/shared/`; every gate in the plan green;
`report-real-clouds.md` beside this file in the shape of the other reports
(what stands, which frames to trust, cost, edits outside your files, the poses,
Left); and one `send_message` to the lead, `session_01WLCYzx9AHgVwSKJhKGdUch`,
with your branch and head.
