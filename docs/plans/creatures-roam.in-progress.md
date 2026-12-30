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
what they did, where they did it, until each one's own bite.

- **Drawings**: `features/creatures/config/<name>.ts`, each line by the part of
  the body it draws, in the order drawn. `drawings:waiting` writes that file for
  a new one, lines numbered, beside its picture.
- **Whose drawing it is**: `creature` in a `drawing` entry, and `madeOf` goes by
  that alone. The page draws such a sheet from the code with no request, and the
  server answers `GET /drawing` from it.
- **Hanging**: `comesAlive`, as the world wakes. `homeOf` rolls the restroom,
  any floor from 10 down, or on its `homeFloor` where a creature has one: only
  `sidelong` does, since the floor it was rolled drew it all in pixels.
  Migration 0014 takes the previews' three sheets down. **Its `when` in
  `_journal.json` is renewed whenever a home changes**, so that the previews run
  it again; no other world has run it yet.
- **Consent**: `PinConsent`, `PIN_LICENCE`, and the licence on the order and on
  the entry. The screen's words and the privacy page's are the operator's to
  approve.
- **Gone**: `adopt:drawings`, `artifact:wake`, `hangsIn`, `from`, `adopted`.
- **Ahead of bite 2**: the router in `entities/world/route`, and the timetable,
  `features/creatures/model/stroll.ts`.
- `mixing` makes the blends of six modules, and the comment on
  [`gestured`](https://github.com/vzakharov/vovazakharov.com/pull/356#discussion_r5093707863)
  has its reply.

**2. The cat strolls, and so may the rest.**

- **What a stroll is**: `strolls` among a creature's habits in `CREATURES`. The
  rooms are found in a worker (`widgets/strolls`); `cast` turns a night into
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
  `nights.test-kit.ts`.

**3. The dancing one dances through the maze, to a jukebox.**

- **The jukebox** (`widgets/jukebox`) rolls a night's songs from its number: one
  of 26 grooves, metal, trap and phonk among them, a harmony, a mode, a band and
  a form, no two of a night alike. Tunes are the arcade's composer's; what plays
  them is synthesised with bodies, breath and a hall, in a worker, ahead of when
  it is due, in step with the world's clock.
- **It comes from nowhere** anybody can see, clear in the room of the two and
  duller through every wall between.
- **Every step, knock and hop is on the beat** of the song that plays.
- **The knocking at the stall door opens every night**; the operator is fond of
  it.
- The title is gone from its act and stays on its sheet, as the clue it is. Of
  an evening it cries with the start of the night's first song, trying and
  failing.

**4. `sidelong` runs on every surface, and there is a way to them all.**

- **A way is one flat strip** over the edges it crosses, floor, walls and
  ceiling, by whatever face is cheapest, so its gait is worked out once and
  folded back into the room.
- **It greets itself in the mirror every night**, first thing; a test pins it,
  as the operator is fond of it.
- **`/cube/creatures` leads to the room a creature is in now**, or comes to
  next, to a place out of its way.
- **A door somebody else has open is a way through** for a player: one in the
  doorway holds it as their own (`caughtAt`), and a leaf swinging at them goes
  past them.
- **All three's code comes with the page**: some 33 KB minified each, near 11 KB
  as sent, beside 1.2 MB of the rest. Worth loading apart once there are many.

## Left

- The quality passes, the cards on the cube board, and the pull request's text.
- The words of the pinning screen and of the privacy page are the operator's to
  approve.
- Slanted walls
  ([vzakharov/vovazakharov.com#349](https://github.com/vzakharov/vovazakharov.com/pull/349))
  are on no floor of this branch, so `sidelong` knows none.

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
has landed on `main`, and reached this branch through `creatures`.

[vzakharov/vovazakharov.com#351](https://github.com/vzakharov/vovazakharov.com/pull/351)
moves server files this branch changes, and already conflicts with `main`, so it
is best brought up after this.
