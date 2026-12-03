# Brief: river water, second pass

For the session on `claude/island-river-water-2`, branched from the lead's
`claude/island-one-renderer-k590dv`, which has the first pass merged. Read
first, in this order: the plan's § "For every team member"
(`docs/plans/island-one-renderer.in-progress.md`, read-only for you),
`brief-river-water.md` and `report-river-water.md` beside this file (its
"Left" list is yours too).

## The goal

**First, and above everything below** — the operator: "most importantly, the
river is still above the sea level", at world 1,
`11.02390,-0.63671,26.7,88.4,-0.4` (just off the beach at the mouth, 27 m up,
looking inland; `frames/river-water/above-sea-operator.webp`). In that frame the river is a rippled sheet hanging in the sky
behind the beach, tens of metres over the coastal plain, its lower edge level
with the far hills; the land under it is dry grass. Shoot that pose first and
find why the water stands there — the station heights near the mouth against
the fine ground, the carve, or the fade into the sea. Done means the river
reaches the sea at sea level, in its channel through the beach, from that pose
and from the mouth pose below.

The operator on the first pass, live on preview slot 2: "the river looks better
but this is still pretty bad (fixed pattern + abrupt edges)", with
`docs/remove-before-merging/frames/river-water/ripples-operator.png` — the
upstream pose (`11.02853,-0.61172,106.8,73.5,4.3`, world 1), close in:

- **Fixed pattern**: the four ripple trains are regular enough to read as a
  printed texture, and beat into concentric rings further off.
- **Abrupt edges**: the bank is a straight segment with a hard corner, and
  water meets land as a clean line with no shore.

Done means that pose, the confluence (`14.87863,-1.84931,947.8,291.5,2.9`)
and the mouth (`11.02598,-0.63811,133.4,96.8,-0.4`) show water with no
repeating pattern and no rings at any distance, banks that curve with the
river, and a shore where water thins onto the bank.

## What is decided

- **Ripples are not periodic**: the surface's normals come from something
  that does not repeat at the scales seen — the sea's FFT slope maps advected
  along the flow, or a rolled noise — and their amplitude falls with the
  pixel's footprint, so they never alias into rings. Which source is yours.
- **Banks are fractal, the way the sea's shore is** — the operator: "we need
  the same fractal approach to banks as we do for sea shore". The sea has no
  drawn coastline: its level surface meets the fine fractal ground, and the
  shore is wherever the ground crosses the level. A river's bank is made the
  same way: the water is a level surface wider than the channel, and the
  ground's own detail, cut by the carve, decides where the water ends by depth,
  so the edge wanders at every scale. The ribbon's geometric edge is never what
  the eye sees as the bank. The stations are still refined into a curve, so the
  channel underneath bends smoothly.
- **A shore**: the water's edge fades with its depth and the bank darkens
  where it is wet, so no hard line remains; the outer corner at a wide
  confluence goes with it.
- **Out**: lakes, orbit, the colour step between river and sea at the mouth
  unless it falls out of the shore work.

## Your files

As in `brief-river-water.md`. Another session, `claude/island-real-clouds`,
works on clouds and `src/nature/shared/sky`: stay out of those.

## Budget and ending

Two and a half hours, hard; the weekly budget is near its warning line. At two
hours, land what is presentable. The ending step: before/after pairs of the
three poses — before from the lead branch as you found it, after from yours,
both `--look real` — plus a close shot near the bank at about 20 m, committed
as JPEGs under `docs/remove-before-merging/frames/river-water-2/`; every gate
green; `report-river-water-2.md` beside this file in the other reports' shape;
one `send_message` to the lead, `session_01WLCYzx9AHgVwSKJhKGdUch`, with your
branch and head.
