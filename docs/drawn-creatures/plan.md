# What is drawn in a restroom crawls out of the paper

Part II of the cube's restrooms. Part I lets a player pick up a haunted sheet,
draw on it and pin it in a stall for 999 cubles, which stay reserved. This part
gives every restroom a clock that runs too fast, gives the thing on the paper
that clock's nights to be out in, and adds a runbook: a session told in one line
to follow it, by hand or on a nightly schedule, writes the creature for each new
drawing and brings them all to one pull request, to be played on a preview and
then merged.

The clocks, the twitching and the cries are on the site. The runbook,
`src/cube/features/creatures/RUNBOOK.md`, has had its first run, on
the drawings of `preview`: its creatures are on the branch `creatures`, to be
played and merged or not.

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

> we're fixing it temporarily, we can actually add smth like a gone on vacation
> note in place of the scribbled note while it's hidden

> how about "gon out. backson"?

> there's a separate `creatures` branch (targeting `main`), synced with main
> before any work starts. The new PR targets `creatures`; once done `creatures`
> is synced with main again, and the PR lands on `creatures`, as well as a
> preview slot […] Only once the operator comes, views all the code, and plays
> all the creatures (the runbook should provide urls to where the restrooms
> sit), along with a "when the drawings wake" artifact for the new ones, this
> can be merged to main. […] a preview must be able to somehow adopt the
> drawings of another preview (or prod).

> the game must not lean to the same kill mechanics for every creature; ideally
> no two kills should be the same (so "follow you slowly, wait until you move,
> and lunge" is now reserved for mannequins)

> if you're resurrected, you're in your room or on the shore. if you decided to
> go for it again, it's your fafo not game's

> it doesn't include id and why would we throw out our work

> sweep the runbook for something that an agent would've figured out on their own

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
- **At nightfall it leaves the paper**, which is an act in itself: each line
  goes with the part of the body it draws, and the sheet hangs blank until the
  creature is back, before dawn. Night is eight hours of that clock, 15 to 48
  minutes.
- **While it is out it strolls the maze**, to other rooms every night and as far
  as the night lets it get home from, and everybody meets the same thing going
  on in the same room.
- **A drawing nobody has made a creature of yet** heaves and cries all the
  same, all night, and does not get out. Whoever pinned it finds out within the
  hour that something is in there.

## Standing decisions

The runbook holds what a run does, what a creature has to be and whom it may
kill. Besides:

- **The restroom's clock is what wakes a creature, and nothing else is.** No
  one flips a switch after a deploy: a page that carries the creature's code
  lets it out at night, and an older page shows the drawing.
- **What is drawn is in the code, and where it hangs is in the ledger**, whose
  `drawing` entry names the `creature`. The server hangs what is missing as it
  wakes, in every world: a drawing pinned in that very world stays where it is,
  and any other goes to a restroom rolled by the creature's name, as nobody's.
- **A drawing is pinned under CC0**, which a screen asks for and the entry says.
  Only those may go into a public repository, so only of those is anything made.
- **Hidden is a word in the ledger**: the `drawing` entry's `fate`. Open pages
  hear it as they hear a purchase, with no build and no deploy, and taking it
  back is the same write. It is a pause and never an end: "we're fixing it
  temporarily". So what is reserved stays reserved, and a note that it has gone
  out and will be back soon hangs in the drawing's place. It stops a creature at
  once, too, as long as the creature's own code asks first, which the runbook
  has it do and show in a test. **Nothing outside the creature holds it to that,
  nor to whom it may kill**: instructions are tried first, and code waits for
  one that broke them.
- **A living drawing outlives its player's data.** Once that is deleted, the
  drawing stays on the wall as nobody's, as its creature stays in the code:
  neither says whose it was. One no creature climbs out of goes with everything
  else.
- **A creature that ruins the game is worked on until it does not, and retired
  only where that fails**, still to come: nothing in the ledger says `retired`
  yet, and the first creature retired brings the word with it. Its drawing
  leaves the wall for its player's inventory, marked "retired", with a note to
  the player about that very creature, kept in the repository, so that none is
  retired without one being written. A gift of about 100 cubles goes with it;
  the 999 are written off by then, as for any creature that has lived.
- **The reserved cubles are written off by the server itself**, as it wakes with
  that creature's code in its bundle: no session needs a credential for it.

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
  anybody has made something of it.
- **What the entry says**: `fate` and `redrawn` on the `drawing` entry, in
  `Altered.drawings` as `Tended`. The server keeps new strokes beside the
  player's own, and `GET /drawing` answers with what hangs now, or with nothing
  while it is `hidden`.
- **The note**, `awayNote` in `features/paper`: “gon out, backson, bisy,
  backson”, each drawing's in a hand and a pen of its own. It hangs still and
  makes no sound.
- **The switch**: `POST /drawing`, signed and bound to the entry's `seq`, so
  that one request changes it once; `pnpm tend:drawing` sends it to a world by
  name, and the workflow `cube-drawing.yml` runs that, from the default branch
  only. A full sheet of 4,000 points fits in what a workflow can be given.
<<<<<<< HEAD
- **The coming alive**, `app/live/alive.ts` on the server: the drawing of each of
  `CREATURES` hangs, and what is reserved for one goes to 0. `forgetting.ts`
  keeps such a drawing when its player's data goes.
=======
- **The coming alive**, `app/live/alive.ts` on the server: what is reserved goes
  to 0 for each drawing `CREATURES` names. `forgetting.ts` keeps such a drawing
  when its player's data goes.
- **The copies**, `pnpm adopt:drawings`: the last step of `preview.yml`, over the
  same switch. An entry with `from` is a copy, and says of which world.
>>>>>>> origin/creatures
- **The page `/cube/creatures`**, on the live site and every slot: “When the
  drawings wake”, the creatures by their drawings, their nights in the reader's
  own time, and a link into each one's stall.
- **The privacy page** says what becomes of a drawing, its player's deletion
  included, before there is a creature, and `src/cube/CLAUDE.md` has the one
  exception to a player's drawing being theirs.
- **`pnpm restroom:cube`** shoots all of it, by view: `clocks`, `hours`,
  `evening`, `cry`, `aside`, `leaving`. `scripts/lib/cube-page.ts` is its
  staging. `pnpm sound:cube --only cues` renders six cries to listen to.
- **The runbook, and `pnpm drawings:waiting`**, which opens every run: what
  nothing has been made of in a world, each drawing as a picture painted the way
  the wall's is. `CREATURES`, beside the runbook, is the list it checks against.

**To restart**: `/shelve take drawn-creatures`. An earlier wording of this plan
goes into more detail on the game code, which it has built before any creature:
`git show bdd9f69d7:docs/plans/cube-drawn-beings.paused.md`, once
`git fetch origin refs/pull/335/head` has brought that commit in. The commit
that completes the plan `git rm -r`s `docs/drawn-creatures/`; a session pausing
it again before a merge runs `/shelve drawn-creatures` first, since the taken
plan sits under `docs/plans/` again.

## Rest of the elephant

1. **Try the runbook out on a preview's drawings.** It has to be on `main`
   first, where a fresh session finds it. That session has read nothing of this
   one, and its whole prompt is "Follow
   `src/cube/features/creatures/RUNBOOK.md` on `preview`". What it
   gets wrong is fixed in the runbook. What of its creatures reaches the live
   site is the operator's to say at the pull request from `creatures`.
2. **The first night on the live site**, once somebody has pinned a drawing
   there: the same line without the slot.
3. **The schedule**, when a night holds up: a scheduled task, after the ledger's
   nightly copy at 03:23 UTC, with that line as its whole prompt and a fresh
   session each time.

### Beside the elephant

- **A restroom's looks per floor**, which now are the same on every one: "we'll
  figure out a way to customize their looks per floor later on".
- **A run for each drawing** instead of one for all that wait: "going forward we
  can think of how and whether to separate them, or e.g. introduce a claude
  workflow triggered on an added picture -- but that's a tomorrow problem".

## DRY notes

- **Reused as it is**: `drawSheet` and `drawInk` for the wall, the twitching and
  every picture of a drawing outside the game; `/polish`, `/pr`, `/sync-branch`
  and `/preview` for a run's landing.
- **Shared, with one home**: the restroom's time in `entities/world`, read by
  the wall, the paper, the creatures, the server and the page of their nights;
  `cube/scripts/lib/painted.ts` for a drawing's picture.
- **No shared code ahead of the first creature.** What creatures have in common
  is cut out of the first one and proved by the second; cut before either, it
  would be a guess that every creature then has to fit.
- **Not merged with the mannequins' code**: theirs is a life on the server that
  senses and chases, where a creature's night is computed from the clock.
