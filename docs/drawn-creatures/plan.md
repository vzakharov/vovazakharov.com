# What is drawn in a restroom crawls out of the paper

Part II of the cube's restrooms. Part I lets a player pick up a haunted sheet,
draw on it and pin it in a stall for 999 cubles, which stay reserved. This part
gives every restroom a clock that runs too fast, gives the thing on the paper
that clock's nights to be out in, and adds a runbook: a session told in one line
to follow it, by hand or on a nightly schedule, writes the creature for each new
drawing and brings it to a pull request ready to merge.

The clocks, the twitching and the cries are on the site, and the runbook is
drafted: `src/cube/features/happenings/creatures/RUNBOOK.md`. Trying it out, and
the creatures, are what is left.

## The ask, verbatim

> build a skill that, when invoked with a single call (on a nightly scheduled
> run), does all the things needed to merge it into main. It should _not_ use
> the three papers as examples (or otherwise point at them), because that'd be
> skewing what we expect of it.

> each restroom gets its clock inside, it has a random speed (1-1.5 orders of
> magnitude faster than a usual clock); whenever it's "night" according to it,
> the thing crawls out of the paper (closer to this time it might twitch as you
> said)

> the game only becomes dangerous if it's a conscious choice by you, and just
> drawing something doesn't seem to be. On the other hand, if the paper
> literally says "it can kill you" -- that's a rule pleading to be broken. idk.

> I expect us to keep building until it doesn't ruin the game. But if we figure
> it out in the long run, indeed I think we might want to retire; in that case I
> think it makes sense to return it to the user's inventory, not the wall (and
> mark it as "retired" in the inventory, with an in-game note that the repo will
> provide), as in we literally need to devise such a note for any creature we
> "retire". This can go with a complimentary gift of say 100 cubles

> I think we're good with just instruction-level guarding for now, let's see if
> agents actually try and break it (they shouldn't)

> i'd also not go too far here. Example: we may devise a creature someone can do
> something bad to (like they do to mannequins); in that case that wrongdoer
> becomes a valid target in line with the "the only monsters are the one you
> create" philosophy.

> let's already draft the runbook/rulebook, and then we'll dogfood it with the
> creatures me & my sons made in the preview db

> it's a haunted paper with something that wants to break free. it's unlikely
> that it's something that doesn't qualify as a "being".

> I don't think it should be a skill, rather a runbook (so it doesn't bloat the
> context for something very niche). And I'm not talking about building the
> actual creatures -- rather than building a runbook _for_ building creatures --
> it will be dogfed on a completely new session that gets nothing but a one-line
> reference to said runbook. btw I think "creatures" is the right way to refer
> to them in code, as they are literally created

> In my idea, we just had the runbook/rulebook; the executing session would be
> following it to keep in line with what it generally requires.

> some clocks have to go backwards, the more likely the lower the floor

> there should be a 1/X probability that any dead end is a restroom, same across
> al[l] floors. most likely floors 1-3 (and maybe 4 and 5) will get none

> let it make various (procedurally generated) ungodly sounds, in no fixed
> timbre or pitch or color -- as if creature still deciding on what it'll be

And from Part I, still in force:

> The happening will be initially bound to the restroom where it was created.
> Not in the sense "it can only stay" there, but in some vicinity.

> the generation ("pinning") cubles should be "reserved" rather than written off
> at once […] they're written off only once the happening is created.

No cap on how many a night. The whole range is open to the agent: "proper code
[…] properly implemented", a change to the cube's rules included.

**Whoever works on the runbook does not look at the drawings already pinned on a
preview, and neither it nor any test mentions them**: they are what it is tried
out on. Tests and rehearsals draw scribbles of their own.

## What a player sees

- **A clock on the wall of every restroom**, drawn on or not, each with looks of
  its own: round or square, its case, dial, marks and hands rolled. A dial has
  twelve hours, so the player tells evening from morning by what the drawing
  does. One in six is digital and says 19:42 outright. It runs between 10 and 32
  times too fast, each restroom's at its own rate and from its own hour: a day
  of it takes 46 to 144 minutes, and its second hand goes round every few
  seconds. Some go backwards, one in seven on floor 20 and every other one at
  the bottom, and their nights come from the far end.
- **A restroom may be behind any door**, and the map marks those whose door the
  player has opened. One dead end in a hundred is one, whatever the floor, so
  that about one room in 470 is. The first four floors have none, being small,
  and the fifth has one.
- **The drawing cries as the evening comes.** From two hours before nightfall by
  that clock something in it heaves against the paper, seldom at first and every
  dozen seconds or so towards the end, in a voice that has not settled whose it
  is and comes muffled, from behind the sheet. With every heave the lines jerk,
  the paper bulges and the lamps falter, the more the harder the voice strains,
  and all of it rests while the voice gasps for breath. The pin holds.
- **At nightfall it leaves the paper**, still to come. The lines go off the
  sheet one after another as the creature climbs out of them, and the sheet
  hangs blank until it is back, before dawn. Night is eight hours of that clock,
  15 to 48 minutes.
- **While it is out it is somewhere**, still to come: one body in one room at a
  time, walking the rooms about its restroom. Everybody on the floor may meet
  it.
- **A drawing nobody has made a creature of yet** heaves and cries all the
  same, all night, and does not get out. Whoever pinned it finds out within the
  hour that something is in there.

## Standing decisions

The runbook holds what a run does, what a creature has to be and whom it may
kill. Besides:

- **The restroom's clock is what wakes a creature, and nothing else is.** No
  ledger entry says `alive`, and no one flips one after a deploy: a page that
  carries the creature's code lets it out at night, and an older page shows the
  drawing.
- **Hidden is a word in the ledger**: the `drawing` entry's `fate`. Open pages
  hear it as they hear a purchase, with no build and no deploy, and taking it
  back is the same write. It stops a creature at once, too, as long as the
  creature's own code asks first, which the runbook has it do and show in a
  test. **Nothing outside the creature holds it to that, nor to whom it may
  kill**: instructions are tried first, and code waits for one that broke them.
- **A creature that ruins the game is worked on until it does not, and retired
  only where that fails**, still to come: nothing in the ledger says `retired`
  yet, and the first creature retired brings the word with it. Its drawing
  leaves the wall for its player's inventory, marked "retired", with a note to
  the player about that very creature, kept in the repository, so that none is
  retired without one being written. A gift of about 100 cubles goes with it;
  the 999 are written off by then, as for any creature that has lived.
- **The reserved cubles are written off by the server itself**, the first time
  it wakes with that creature's code in its bundle. No session needs a
  credential for it. The nightly copy of the ledger wakes it at the latest.

## Eaten so far

Everything of the above that needs no creature.

- **Where restrooms are**, `entities/world/wall/model/restroom.ts`: a dead end
  is one by a roll of its own, one in a hundred on every floor. `restroomsFrom`
  walks a floor for them, which is what a creature's shoot finds one by. The
  roll's path is one that turns no room anybody owns into a restroom, and
  migration 0013 takes the drawings pinned before it to the nearest new one.
- **The time of a restroom**, `restroomPace` and `restroomTime`, read by the
  wall, the paper and the server, and by the creatures when there are any.
- **The clock on the wall**, `decor/clock` for its looks and `restroomClockIn`
  for where it hangs. Its hands are among what moves by itself, so they turn
  through an open door and a portal too.
- **The paper**, `pages/cube/pinned`: `strainingAt` is how hard a drawing's cry
  strains at an instant, and all that is seen of it goes by that: `twitchAt`,
  which frame its sheet shows; `bulgeAt`, how far the paper is off the wall;
  `lampsLeft`, what light the room has. There is also `firstOf`, the drawing
  with only its first strokes left. **Nothing in the game calls `firstOf` yet**;
  the creature climbing out is what will.
- **Its voice**, `voice/undecided`, and `cryAt` in `pages/cube/pinned` for when
  it is heard: 2.5 to 7.5 seconds of slow heaves out of a throat whose size,
  pitch, vowel and faults are rolled and turn over each heave, with up to four
  more pairs of folds in it at times. It is what a drawing sounds like _before_
  anybody has made something of it. A creature has made up its mind, and has one
  voice of its own.
- **What the entry says**: `fate` and `redrawn` on the `drawing` entry, in
  `Altered.drawings` as `Tended`. The server keeps new strokes beside the
  player's own, `GET /drawing` answers with what hangs now, and `hidden` also
  gives the player the reserved cubles back.
- **The switch**: `POST /drawing`, signed and bound to the entry's `seq`, so
  that one request changes it once; `pnpm tend:drawing` sends it, and the
  workflow `cube-drawing.yml` runs that, from the default branch only. A full
  sheet of 4,000 points fits in what a workflow can be given.
- **The privacy page** says what becomes of a drawing, before there is a
  creature, and `src/cube/CLAUDE.md` has the one exception to a player's drawing
  being theirs.
- **`pnpm restroom:cube`** shoots all of it, by view: `clocks`, `hours`,
  `evening`, `cry`, `aside`, `leaving`. `scripts/lib/cube-page.ts` is its
  staging. `pnpm sound:cube --only cues` renders six cries to listen to.
- **The runbook, and `pnpm drawings:waiting`**, which opens every run: what
  nothing has been made of in a world, each drawing as a picture painted the way
  the wall's is. `CREATURES`, beside the runbook, is the list it checks against,
  empty so far.

**To restart**: `/shelve take drawn-creatures`. An earlier wording of this plan
goes into more detail on the game code, which it has built before any creature:
`git show bdd9f69d7:docs/plans/cube-drawn-beings.paused.md`, once
`git fetch origin refs/pull/335/head` has brought that commit in. The commit
that completes the plan `git rm -r`s `docs/drawn-creatures/`; a session pausing
it again before a merge runs `/shelve drawn-creatures` first, since the taken
plan sits under `docs/plans/` again.

## Rest of the elephant

1. **Try the runbook out on the preview's drawings.** It has to be on `main`
   first, where a fresh session finds it. That session has read nothing of this
   one, and its whole prompt is "Follow
   `src/cube/features/happenings/creatures/RUNBOOK.md` on `preview`". What it
   gets wrong is fixed in the runbook, and what of its creatures lands on the
   live site, where their drawings do not hang, is the operator's to say.
2. **The first night on the live site**, once somebody has pinned a drawing
   there: the same line without the slot.
3. **The schedule**, when a night holds up: a scheduled task, after the ledger's
   nightly copy at 03:23 UTC, with that line as its whole prompt and a fresh
   session each time.

### Beside the elephant

- **A restroom's looks per floor**, which now are the same on every one: "we'll
  figure out a way to customize their looks per floor later on".
- **What a player is owed when a living creature is hidden.** Its cubles are
  spent by then, so nothing comes back, and hiding is only a pause while it is
  mended: "let's figure this out if/when we ever come to this".

## DRY notes

- **Reused as it is**: `drawSheet` and `drawInk` for the wall, the twitching and
  the pictures a run starts from; `drawInPage` for painting those outside the
  game; `/polish`, `/pr` and `/finalize` for the end of a night. What a creature
  reuses is the runbook's § "What it is made with".
- **Shared, with one home**: the restroom's time in `entities/world`, read by
  the wall, the paper, the creatures and the server; `PinnedThere` in
  `entities/ledger`, by which a drawing and its creature know each other.
- **No shared code ahead of the first creature.** What creatures have in common
  is cut out of the first one and proved by the second; cut before either, it
  would be a guess that every creature then has to fit.
- **Not merged with the mannequins' code**: theirs is a life on the server that
  senses and chases, where a creature's night is computed from the clock.
