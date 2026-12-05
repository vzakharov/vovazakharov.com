> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Cube portals: a family's active floor, and a plaque when it is yours

## The ask

1. No more one hub and many spokes: a portal family is a list of floors, the
   hub's floor just one of them.
2. At any moment a family has one active floor; passing any of its portals, from
   whatever floor, lands on the active one.
3. A portal whose active floor is the floor it stands on shows a comically
   mundane notice — "under maintenance, come back in …" — on a plain wooden
   plaque hanging from the top of the door frame, the message scrawled on it.
4. Where the reset moment is computable, "…" is a live countdown, still
   scrawled; where it is not, "come back shortly".

## How it works today

- `portal-counts.ts` builds the network: floor `n`'s portals split into hubs
  (lead down) and spokes (lead up), with hub counts solved so a random portal
  moves a player down as far as up, and spokes banded by the jump-by-7 law.
- `portals.ts`: a hub's target re-rolls every `PORTALS.periodMs` (one minute),
  first a floor below by `jumpWeight`, then one of its spokes on it; a spoke
  always leads to its one hub. `familyOf` names the hub a portal hangs from,
  which `doorLook` uses to paint both ends one colour.
- `portal.ts`'s `farSideOf` is the one answer the scene asks (`walk.ts`
  crossing, `portal-view.ts` looking through, `scripts/portal-cube.ts`).

## The design

### Families stay; direction goes

A family is today's hub plus every spoke that leads to it — `spokesOf` and
`hubOf` already find each other by arithmetic, so no portal is listed. Its
**floors** are the hub's floor and every floor holding one of its spokes. The
network solver in `portal-counts.ts` stays as the thing that _groups_ portals
into families; "hub" is renamed to **head** (the family's member on its
shallowest floor, whose wall still rolls the family's paint) and `isHub` drops
out of `Portal`.

### The active floor, per minute

Each epoch, each family rolls its active floor once (`rolled.portal.hub`'s
draws, renamed to `portal.family`, keyed `{ n, head, epoch }`):

- **The head's floor weighs as much as all the others together**; the others
  share the rest by `jumpWeight(m − head floor)`, as a hub's drop does today. So
  half the minutes a family points up to its head and half down into it —
  today's flow, a spoke always rising and a hub always falling, carried over as
  odds. § "The odds" shows this is the weight that keeps today's long-run
  spread.
- On the active floor, the member arrived at is rolled among the family's
  portals there (today's `spokesOf` + `drawBelow`); on the head's floor it is
  the head.

Every member of the family, on every floor, leads to that one portal this
minute. That makes the **member arrived at always shut** — it stands on the
active floor — so a trip is one-way until the floor moves on: the old "turn
round and cross back to the room first left" holds no longer. That is the joke
working, not a bug, and the plaque says so to the arriving player's back.

### A shut portal

`farSideOf` returns null for a portal whose family's active floor is its own
floor, and a new `shutUntil(door, epochMs)` gives the moment it reopens:

- **The door stays shut and does not open**: no view is built through it, the
  walk treats it as a wall, the atlas still counts it discovered.
- **The plaque hangs on both faces**, since a portal is gone through from either
  side — a board in the `hint.ts` / `mount.ts` sense, hung by two cords from the
  lintel over the leaf rather than screwed to a wall: plank-coloured, slightly
  askew by a rolled tilt, its lettering in the floor's script through
  `cube/shared/lettering`, inked with a rolled wobble on the stroke polylines so
  it reads as scrawled rather than set.
- **The text**: two lines, "Closed for maintenance" / "Back in 3:42", the second
  re-lettered once a second while the plaque is in view.

### The countdown is always computable

The active floor is a pure function of the epoch, so when a portal reopens is
not a guess: it is the first later epoch whose roll lands on another floor. The
countdown scans forward epoch by epoch from now. A floor holds a family's active
slot with odds of at most one half a minute, so the scan almost always ends in a
step or two; it stops at **60 epochs**, past which (odds under 2⁻⁶⁰) the plaque
says "Back shortly". So rule 4's fallback exists only as that cap.

A countdown under a minute reads `0:42`; over one, `3:42`; the scrawl is the
same either way.

## Steps

1. **Model** (`entities/world/model/`): rename hub → head through
   `portal-counts.ts` (`headCount`, `headOf`, `membersOf`), drop `isHub` from
   `Portal`, replace `hubTarget`/`spokeTarget` with `activeOf(family, epoch)`
   and a single `portalTarget`; add `shutUntil`. `farSideOf` returns null when
   shut. Rewrite the target tests (`portals.test.ts`, `portal.test.ts`,
   `door.test.ts`) to the new law: every member of one family agrees on the
   target in one epoch; the target's own floor is shut; the head's floor is
   drawn about half the epochs over many; `shutUntil` is the first epoch with a
   different floor.
2. **Plaque** (`entities/world/model/`): `plaquesOf(wall)` beside `hintsBeside`,
   a board shape and a lintel mount in `mount.ts`, the cords as two thin facets;
   collected where `hintsSeen` is, for every shut portal in view.
3. **Scene** (`pages/cube/ui/`): `portal-view.ts` builds nothing through a shut
   portal; `walk.ts` stops at it; a plaque canvas in `board-canvas.ts`'s manner
   with the wobble, re-lettered each second while visible.
4. **Script and atlas**: `scripts/portal-cube.ts` and `hint-cube.ts` follow the
   renames; the atlas changes nothing but names.
5. `/preview` both faces of a shut portal, an arrival through one, and a
   countdown rolling over to open.

## DRY notes

- **Families reuse the solved network** rather than a new grouping: `spokesOf`
  and `hubOf` already pair a head with its members by arithmetic, and a second
  grouping would be a second answer to "who belongs together".
- **The active-floor roll reuses `jumpWeight` and `drawBelow`**, the way
  `floorBelow` does today; `floorBelow` becomes it rather than living beside it.
- **The plaque is a board**: `boardFacets`, `letteredBoard` and the lettering
  are reused; only the mount (hung from a lintel) and the wobble are new. The
  wobble goes into `cube/shared/lettering` as an option on `paintStrokes`, not
  into the plaque, since any future hand-lettered board wants it.
- **`shutUntil` and `portalTarget` share one `activeOf`**; the countdown is that
  function stepped forward, not a second law.

## The odds

Worked out exactly over every portal of the live network — the families
`spokesOf` and `hubOf` define, under each law — for a player who starts on floor
6 and opens portals at random, a shut one counting as no crossing:
https://claude.ai/artifact/9Uh9mbjWoKmocp1wEFxpZV. Today's law reproduces the
board's magnets (floor 6 7.3%, 66 4.1%, 13 3.2%, 7 3.0%), which is what makes
the rest worth reading.

- **2a keeps today's spread.** In the long run 66 holds 4.3%, 6 3.1%, 13 2.6%;
  after five jumps the mean floor is 22.5 against today's 20.9. The cost is shut
  doors: half of floor 6's, all of them heads, and 27–29% between floors 20
  and 40.
- **2b and 2c sink everyone.** With the head's floor never active (2b), or every
  floor alike (2c), 66 alone holds 22% or 19% in the long run, and floors 61–66
  most of the rest: the deep floors outnumber the head's in every family, so
  nothing pulls a player back up.
- **The head's weight has one balance point.** Half the rest sinks the long run
  to 66 (10.7%); twice or three times piles it on floor 6 (11.6%, 17.3%) and
  shuts two to three in four of its portals. Equal is where the two pulls
  cancel, and it is 2a.

## Open questions

Each has its recommendation in force above; the odds bear both out.

1. **Who belongs to a family?**
   - a. Today's hub and its spokes, the network solver kept as the grouping.
     _(recommended)_
   - b. A fresh grouping. Deep floors hold exponentially more portals than
     shallow ones, so any grouping that covers them has many members per deep
     floor, which is (a) rebuilt; no numbers for it, as there is no such network
     to count.
2. **How is the active floor drawn?**
   - a. The head's floor weighs as all the others together; the rest by the jump
     law from the head. _(recommended — the only law of the three that keeps
     today's long-run spread)_
   - b. The jump law alone: the head's floor is never active, so heads never
     shut and the long run piles onto 61–66.
   - c. Every family floor alike: the jump-by-7 law stops shaping where a family
     leads, and the long run piles onto 61–66 as in (b).

Settled: a shut portal's door stays shut, the plaque hanging in front of the
leaf; the plaque reads "Closed for maintenance / Back in 3:42", in the floor's
script. The alternative — the door opening onto bare wall — was ruled out.
