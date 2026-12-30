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

## Rest of the elephant

**2. The cat, and the stroll itself.** The router moves down from `cube-backend`
to where both apps reach it; on it the timetable, its worker, the doors, the
drawing by whereabouts and the sound that follows a body through walls. The cat
proves them at its slow walk.

- Out: the head comes up over the edge of the sheet and looks round, and its
  lines go with it; then the paws, then the mug, hauled after.
- Away: it looks into rooms, naps and offers its water. It fills up at any
  restroom it passes, not only its own.
- Sounds: water rising in the mug, the pitch climbing as it fills; and in the
  evening a mew from inside something ceramic, with knocks on the rim.
- A creature's code loads once its home is in reach, so that the page does not
  grow with every drawing.

**3. The dancing one.**

- Out: the music starts in the empty stall; the feet hop off the sheet one at a
  time, on the beat, and the big one dances out after them.
- Away: it dances from room to room, a number in some of them. The title it
  writes on the floor goes, and `title.ts` with it.
- **The music is a jukebox**: song after song all night, each of a genre, a
  mode, harmonies, a tempo and players rolled for it, and no two alike. The feet
  keep each song's beat in place of their own fixed one. What a song is made of
  comes from the arcade's composer (`scoreOf`) where that fits; its sound does
  not, being a chip's, and is played on instruments of its own.
- It comes from nowhere: no direction, no walls, louder the nearer it is, and in
  the same bar for everybody.
- In the evening: the night's first song, trying to start under the paper and
  losing the beat.

**4. `sidelong`, and the way to them all.**

- Out: headfirst over the top edge of the sheet, straight onto the wall and up.
- Away: fast, over floor, walls and ceiling. An open side has no lintel, so it
  runs on along the ceiling into the next room; at a door it comes down. Its
  ground is today the floor and the north wall unrolled into one sheet, and
  becomes every surface the room has, slanted walls
  ([vzakharov/vovazakharov.com#349](https://github.com/vzakharov/vovazakharov.com/pull/349))
  included.
- Sounds: many dry feet, on plaster or on tiles, and in the evening the same
  feet scrabbling at the paper. A cry is now cut off above 800 Hz, which would
  swallow them, so each creature's voice says how the paper muffles it.
- The link to a creature on `/cube/creatures`
  ([vzakharov/vovazakharov.com#354](https://github.com/vzakharov/vovazakharov.com/pull/354))
  leads to the room it is in, and to its sheet while it is on it.

## This bite

**1. The drawings into the code, the homes into the ledger.** The three do what
they do now, where they do it now: each keeps its old restroom, by a `keepsTo`
beside its line in `CREATURES`, until its own bite frees its act from it.

- **Strokes**: each creature's, fetched from the world it was drawn in, go
  beside `CREATURES` as `Drawing` with the name of a body part on every line, in
  the order drawn. `drawings:waiting` writes that file for a new one. Where a
  figure repeats a line's points by hand (`sidelong/lib/drawn.ts`, the dancing
  one's `body.ts`, the cat's `head.ts`), it takes them from there.
- **Ledger**: `creature` on `HUNG_DRAWING` and `Pinned`; `madeOf` goes by it;
  `openDrawings` answers from the code for such an entry. New strokes sent to
  one are refused, since its strokes change in the code.
- **Server**: hanging what is missing takes the place of `comesAlive`, and
  writes off what was reserved, as that does. It survives `POST /reset`, which a
  migration's rows would not.
- **Gone**: `adopt:drawings` and its step in `preview.yml`, `hangsIn`, `adopted`
  in a `Tending` and `from` in an entry.
- **Finding a home**: `restroomSomewhere(rolled, n, rolls)` starts
  `restroomsFrom` at a rolled room, not at the floor's corner. The page the old
  restrooms were found with, “The next sheet, right by a restroom”, is an
  artifact on another account with no source here, and is left as it is.
- **The review comment** on
  [`gestured`](https://github.com/vzakharov/vovazakharov.com/pull/356#discussion_r5093707863):
  yes, the pattern is common, in seven places. One `mixing({ field: how })` in
  `cube/shared/lib` makes the blend from a list of fields, and all seven use it.
  The thread gets its reply with the commit.
- **Consent**: with a sheet in hand at the pin, a screen says what pinning it
  means and links to CC0, and only agreeing pins it. The order to the server
  carries the licence, and so does the entry. `drawings:waiting` lists a drawing
  without one apart, as not to be made anything of.
- **The privacy page** says that the strokes of a drawing a creature is made of
  go into the public repository for good, and hang without a name wherever the
  cube runs, and that pinning gives up the rights to it. The wording is the
  operator's to approve, as the screen's is.

Tests: a world wakes with all three hung, and wakes again changing nothing; a
taken restroom sends a creature to its next roll; a drawing pinned in its own
world stays; a page that does not know the field still reads the ledger; a
hidden creature leaves the world deep-equal to one without it, as now; an order
to pin without the licence is refused and costs nothing.

## DRY notes

- **Moved down, not copied**: `route`, `roomsTo`, `likelyRooms` and `firstOf`
  leave `cube-backend/features/beings/course` for a slice of `cube` that both
  use. Their only imports are `dice` and `entities/world`.
- **Reused**: `pushedOpen` for doors; `restroomPlan`, exported from `decor`, for
  where fixtures stand; the maze's worker for laying nights; `reachOf`,
  `Follower` and `piecework` for a sound that moves; `scoreOf` and the chips'
  voices for the music.
- **Shared by the three**: the timetable, whereabouts, doors, the sheet losing
  lines by part, and `mixing`. Each has three users from the start.
- **One copy where there were two**: a drawing's points, now in the ledger's
  store and typed again into the figures.
- **Not shared**: how a creature crosses a room, climbs out and cries. A common
  walker with settings would make them move alike, which the review asks
  against.
- **Not merged with the mannequins' `threaded` and `sampled`**: a course is one
  body's line at eye height, which none of these three keeps to.

## Other branches

[vzakharov/vovazakharov.com#354](https://github.com/vzakharov/vovazakharov.com/pull/354)
is about to land on `main` and moves files that bite 1 changes. Until it does,
the bite goes through what it does not touch: `mixing` and the consent. Then
`main` is merged into `creatures`, `creatures` into this branch, and the rest
follows.

[vzakharov/vovazakharov.com#351](https://github.com/vzakharov/vovazakharov.com/pull/351)
moves the server files this bite changes, and already conflicts with `main`, so
it is best brought up after this.
