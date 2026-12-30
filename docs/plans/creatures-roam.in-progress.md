# Creatures climb out as an act, and roam the maze

The review of the first three creatures (`sidelong`, `dancing-one`,
`cat-in-a-mug`), taken as one task whose pull request goes into `creatures`, not
`main`. An elephant of four bites: the drawings and the homes first, then one
creature a bite.

**The bites follow one another with no pause for review**: "don't stop for my
approval in-between slices, keep working (do deploy to preview at reasonable
milestones though -- without waiting for it to deploy)". Each ends folded into
this plan and published to a preview slot, and the next begins at once.

## The ask, verbatim

> 1- the dancing one's crawling out is anticlimactic, there's no motion to it.
> for the cat (which is generally good), it might be just a bit glitchy: for a
> few moments, the head exists both on paper and in 3D (see screenshot). didn't
> see sidelong's, but the general rule of thumb is that the appearance should be
> an act in itself.

> 2- textual scribblings on the page should be generally treated as a clue to
> what the creature does, not something to actually scribble out ("the dancing
> one" in this case)

> 3- all creatures should have much more freedom walking around, and should not
> be confined to the restroom they're spawned in. These shouldn't be hardcoded
> to the current maze either -- they should roam around the maze, enter rooms,
> etc. People should be able to encounter them outside the restroom. How long
> they can stroll depends on how much time they have, of course. I see a
> challenge in making this statelessly -- so lmk if I'm asking for too much.
> They shouldn't all do it in the same fashion either: the dancing one can dance
> around, the cat walk slowly as it does, and the sidelong, given its insectial
> vibes, can critter around quickly, attaching to walls and ceilings.

> 4- the sounds of trying to get out should be adapted to the specific creature
> -- that we now know of. Also, as we'll be merging this to main, I think any
> drawing itself should migrate from json (or however it's stored in the ledger)
> to code, so that it, just like the creature itself, becomes an inseparable
> part of the world, regardless of which deployment we are in. (This does not
> pertain _placement_ of the drawing in a specific restroom should not.) This
> will also allow DRY'ing up drawing vs 3d model, where such drying up makes
> sense.

> 5- creatures can generate sounds unrelated to their own; for example we can
> put "background music" for the dancing one, even though there's no place
> emitting this music specifically. For the mug-cat we can have a sound when
> it's filling the mug from the tap.

> for these creatures specifically: all of them are currently in border-adjacent
> regions of the map -- I think that is a fault of the restroom finding artifact
> […] This should be fixed, and the creatures themselves should be moved to
> different restrooms, spread randomly in the maze.

> I don't think we have to codify all of the above in the skill

And on the plan:

> we don't want these to be the same rooms every night though, right?

> we also need to add a consent screen before the act of pinning up ascribing a
> certain license to said UGC. which one, we need to think about, but let's
> start with the most lenient possible (no attribution etc.), because we
> obviously can't put a name under a creation when we don't even know that name

> [the music] shouldn't sound chiptune though (but reuse what can be). Ideally,
> we have new music genres, harmonies, etc. rolled every night, maybe several
> times a night (a jukebox with a different song every time)

And what stays as it is: `sidelong`'s "sack", really its own hands locked over
its head; the dancing one's "feet", really notes above it; and the look of a
literal drawing walking about, "the weirder the better".

## Is it too much? No

The mannequins' router (`route`, in `cube-backend`) finds a way between any two
rooms without searching the floor, and is a pure function of the maze. A
throwaway script laid whole nights with it, out and home, on floors 12, 22, 40
and 60, at three speeds, 72 nights in all:

- no step went through a wall, and every walk ended at home;
- a night of 15 to 44 minutes takes a walker at the cat's pace 5 to 25 rooms
  away, and one at four times that 12 to 84;
- laying one took 17 to 1,230 ms in this container, the maze itself not worked
  out beforehand.

So **a night is laid once, ahead, in a worker**, and any instant of it is then a
lookup. Not measured: a phone, and furniture.

A floor is up to millions of rooms wide, so a creature is met through its link
on `/cube/creatures`, which therefore has to lead to where it is now (bite 4).

## Standing decisions

**The stroll**

- **A stroll is a timetable**: which room the creature is in from when to when,
  and by which wall it comes and goes. Errands are rolled one after another, and
  each is taken only if the way home from it still fits the night. Every night
  rolls its own, so no two take a creature to the same rooms.
- **How it crosses a room is the creature's own code**, worked out when that
  room is near an eye and fitted to the timetable's instants. That is where the
  three differ, and it keeps furniture out of the laying.
- **It hangs on the maze, the creature's name, the night and its restroom's
  clock, never on who has bought what.** The page knows no moment of purchase,
  so a way round sold rooms would jump when somebody buys one. They walk through
  sold rooms, as mannequins do, and touch nothing there.
- **They go through doors, not portals, and never into the holed room.** A door
  opens for everybody by the path a mannequin's does (`pushedOpen`), with a
  swing as slow as whoever pushes it.
- **One is laid only for an eye that could meet it**: on its floor, within the
  farthest its night allows.
- **It is drawn wherever it is**: `goingOn` asks which creatures are in the
  rooms in view, not which restrooms are, and a view through a portal shows them
  too.
- **Hidden still means never there**: no stroll, no door, no sound.
- They stay harmless, and follow nobody.

**The act**

- **No place is a number measured in one restroom.** Today the taps, the dryer
  and the stalls are such numbers. Each creature reads the room it is in
  (`restroomPlan`, `furnish`) and does an errand only where the thing for it
  stands. A test runs each night in 40 rolled restrooms.
- **A line leaves the sheet with the part of the body it draws**, so no part is
  ever in both places, which a test holds all through the climb. The cat's two
  heads came of the sheet losing its lines in the order they were drawn,
  whatever part had left by then.
- **Each says how long its climb takes**, in place of the 24 seconds they share.
- **Words on a drawing tell what the creature does.** It neither writes nor says
  them.

**Homes**

- **The strokes are in the code, and where they hang is in the ledger**: a
  `drawing` entry may say `creature: <name>`, and a page then draws that
  creature's strokes with no request for them. The field is optional, not an
  entry of a new kind, since pages open during a deploy fail on a kind they do
  not know.
- **The server hangs what is missing as it wakes**, in every world, the live one
  included. A drawing pinned in that very world stays where its maker pinned it.
  Any other gets a restroom rolled by the creature's name, floor included, and
  the next roll where that one is taken. Nobody's name is on an entry it makes.
- **The three get such rolled restrooms**, and a migration takes their old
  sheets down in the preview worlds.
- **A drawing is pinned under CC0**, the most lenient licence there is: whoever
  drew it gives up every right to it, and nobody has to be named. A screen asks
  for that before the sheet goes up, and the server refuses to hang one without
  it. The entry says so, and a run makes creatures only of drawings whose entry
  does, for only those may go into a public repository.

**Everything contradicted changes with it**: in the runbook, "never far from
it", `hangsIn`, the copies and what may enter the repository, with a line on
words being a clue; the matching decisions in `docs/drawn-creatures/plan.md`;
the drawing clause of `src/cube/CLAUDE.md`; the cards on the cube board. Nothing
else of the review goes into the runbook.

## Eaten so far

**1. The drawings are in the code, the homes in the ledger.** The three still do
what they did, where they did it: `keepsTo` in `CREATURES` holds each to its old
restroom until its own bite frees its act from it.

- **Drawings**: `happenings/creatures/config/<name>.ts`, each line by the part
  of the body it draws, in the order drawn. `drawings:waiting` writes that file
  for a new one, lines numbered, beside its picture.
- **Whose drawing it is**: `creature` in a `drawing` entry, and `madeOf` goes by
  that alone. The page draws such a sheet from the code with no request, and the
  server answers `GET /drawing` from it.
- **Hanging**: `comesAlive`, as the world wakes. `homeOf` rolls the restroom,
  any floor from 10 down. Migration 0014 takes the previews' three sheets down.
  **Bump its `when` in `_journal.json` whenever a `keepsTo` goes**, so that the
  previews run it again and the creature moves; no other world has run it yet.
- **Consent**: `PinConsent`, `PIN_LICENCE`, and the licence on the order and on
  the entry. The screen's words and the privacy page's are the operator's to
  approve.
- **Gone**: `adopt:drawings`, `artifact:wake`, `hangsIn`, `from`, `adopted`.
- **Ahead of bite 2**: the router in `entities/world/route`, and the timetable,
  `happenings/creatures/model/stroll.ts`, which nothing calls yet.
- `mixing` makes the blends of six modules, and the comment on
  [`gestured`](https://github.com/vzakharov/vovazakharov.com/pull/356#discussion_r5093707863)
  has its reply.

**2. The cat strolls, and so may the rest.**

- **What a stroll is**: `strolls` among a creature's habits in `CREATURES`, null
  for one that stays home, whose act `stayingHome` then plays as before. The
  rooms are found in a worker (`pages/cube/strolls`); `cast` turns a night into
  stays, and puts each creature on stage in the room it is in, with its doors.
- **What a creature asks of a room** is in `creatures/roam`: a grid of its floor
  clear of furniture, for whatever girth; ways over it at a speed; free places;
  spots by a thing; the way through a doorway and the swing of its leaf.
- **An act** is a pure function of the scene. `act` gives quads and short
  sounds; `lasting` tells of long ones a few seconds ahead, and one player
  (`play/hearing`) follows them from room to room.
- **A cry of its own** is an entry in `voice/shut-in`; a drawing with none
  heaves as they all did.
- **The climb** goes line by line: `climbsLineByLine` in `acts.test-kit.ts`
  holds that no part is on paper and off it at once.
- Checked over 40 rolled restrooms and the rooms of their strolls, by
  `nights.test-kit.ts`. Nobody has listened to the tap or to the mews yet.
- **Not done**: a creature's code comes with the page, not once its home is in
  reach. To be weighed when all three have theirs, in bite 4.

The other two figures still carry their points as numbers of their own. Each
takes them from its drawing in its own bite, with the climb, since there a drawn
line is what peels off the paper and turns into the part.

## This bite

**3. The dancing one.**

- **Songs are cut to the stays**: a stay is one song or a few, laid end to end,
  the tempo eased so that whole bars fill it. So a door is where one song ends
  and the next begins, and a number is as long as its song.
- **A genre is rolled, not picked**: the groove of one style, the harmony of
  another and the band of a third, with a tempo, a swing, a metre and a mode of
  its own. A night has a few of them, a song each time a new one.
- **No chip**: struck, plucked, blown and bowed instruments, worked out sample
  by sample in a worker, in stereo, with a room round them. The composer's
  harmony and tunes are the arcade's (`scoreOf`) where they fit.
- **It comes from nowhere**: no direction, no walls, louder the nearer the
  dancing one is, and in the same bar for everybody.
- **The beat is the song's**: every step, number and stroke is told in its
  beats, in place of 0.44 s for all.
- **Out**: the music starts in the empty stall; the feet leave the sheet one at
  a time, on the beat, then the big one, a part at a time, and dances its way
  over the pan and out through the door of the stall.
- **Away**: the feet lead and the big one follows, dancing all the way, under
  the lintel with its trousers bent; a number on the free floor of each room.
- **The knocking at the stall opens every night**, right after they are out: the
  small one shuts itself in, the big one knocks. The operator is fond of it, so
  whoever comes to watch is sure to see it. The mirrors are for the way home,
  and both are done in any restroom a stroll leads through.
- The words stay on the sheet, as the clue they are: `title.ts` goes.
- **In the evening**: the night's first song trying to start under the paper,
  and losing the beat.
- `keepsTo` goes, and `when` of migration 0014 with it.

Tests: songs that fill their stays to the bar, no two of a night alike, none
silent or clipped; steps that land on the song's beat; the climb line by line;
both of them clear of the furniture in every room of 40 nights, and with no
jump.

## Rest of the elephant

**4. `sidelong`, and the way to them all.**

- Out: headfirst over the top edge of the sheet, straight onto the wall and up.
- Away: fast, over floor, walls and ceiling. An open side has no lintel, so it
  runs on along the ceiling into the next room; at a door it comes down. Its
  ground is today the floor and the north wall unrolled into one sheet, and
  becomes every surface the room has, slanted walls
  ([vzakharov/vovazakharov.com#349](https://github.com/vzakharov/vovazakharov.com/pull/349))
  included.
- **It greets itself in the mirror, still**: up on its toes at the basins,
  leaning over until it falls off its feet. The operator is fond of it, so it
  stays, and is done at whatever mirrors a night leads it past.
- Sounds: many dry feet, on plaster or on tiles, and in the evening the same
  feet scrabbling at the paper. A cry is now cut off above 800 Hz, which would
  swallow them, so each creature's voice says how the paper muffles it.
- The link to a creature on `/cube/creatures`
  ([vzakharov/vovazakharov.com#354](https://github.com/vzakharov/vovazakharov.com/pull/354))
  leads to the room it is in, and to its sheet while it is on it.

## DRY notes

- **Moved down, not copied**: the mannequins' router, now in
  `entities/world/route`, which the server and the page both use.
- **Reused**: `pushedOpen` for doors; `restroomPlan`, exported from `decor`, for
  where fixtures stand; the maze's worker for laying nights; `reachOf`,
  `Follower` and `piecework` for a sound that moves; `scoreOf` and the chips'
  voices for the music.
- **Shared by the three**: the timetable, whereabouts, doors, the sheet losing
  lines by part, and `mixing`. Each has three users from the start.
- **One copy where there were two**: a drawing's points, in the code once and
  read by the figure from there.
- **Not shared**: how a creature crosses a room, climbs out and cries. A common
  walker with settings would make them move alike, which the review asks
  against.
- **Not merged with the mannequins' `threaded` and `sampled`**: a course is one
  body's line at eye height, which none of these three keeps to.

## Other branches

[vzakharov/vovazakharov.com#354](https://github.com/vzakharov/vovazakharov.com/pull/354)
is about to land on `main` and moves files this branch changes. Once it does,
`main` is merged into `creatures` and `creatures` into this branch. Its page
finds a creature by restroom and moment, and has to go by the entry's `creature`
from then on.

[vzakharov/vovazakharov.com#351](https://github.com/vzakharov/vovazakharov.com/pull/351)
moves server files this branch changes, and already conflicts with `main`, so it
is best brought up after this.
