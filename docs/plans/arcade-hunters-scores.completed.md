# Arcade: hunters that spread out, a new address, initials, and a list of your scores

The ask, in the operator's words:

1. "make hunters follow you better. currently they all often merge into a single
   sprite because they all share the same spot. check out pacman ghost behavior
   on the web, that'll give some clues"
2. "let's put /arcade under /cube/arcade"
3. "let's have the highscores named by three consonants that the "name" is made
   of, e.g. Som Nahmen = SNM"
4. "let's have /arcade list the games you have highscores on in the cube (the
   backend is the same right?)"

And while it was being built:

5. "for the chasing rules, we might want to generalize and/or roll them too, I
   guess"
6. On the old address forwarding to the new one: "don't bother; no one shared
   them yet"

Taken whole, in one PR: 1 changes what a recorded score was won against, 3 and 4
both read the score tables, and 2 moves the page 4 is on.

## 1. Hunters

**Why they merge.** Every chaser heads for the player's exact cell, by the same
rule, at the same speed. Once two of them are in one spot nothing ever parts
them. Measured on 40 games with hunters, played by the critic's beginner: a pair
of hunters is within half a cell 17% of the time (31% where they go freely, 9%
where they go cell by cell).

**What Pac-Man does.** Each ghost has a target of its own: one the player's
cell, one four cells ahead of them, one the far side of the player from the
first ghost, one the player only while far away. Nothing keeps two ghosts out of
one cell; the different targets do it.

**What is built.** Pac-Man's four ghosts are one way for a pack to go about it,
so the way is rolled for each game rather than written once (`grammar/pack/`),
and a design says it of a kind of body, for whatever is after the player and for
every foe that is after something else:

- **The side each comes from**, by its number among its kind: at its prey, ahead
  of it, behind it, from the side it is on, across from the first of the pack,
  or from a corner of the board.
- **How far off those sides are**, and **how near** one forgets its own and goes
  straight in.
- **Waves**, for some: they take their sides for some seconds, and then all go
  straight in for some more. A pack whose first does not go straight for its
  prey always has them, so that whoever keeps still is caught.

The card tells of a pack in waves where all of it holds back, since a player can
use that. The engine (`engine/drive/`) sends each to its side:

- **By the ways that are open.** Where walls are between, the way is by
  `stepsTo`'s counts rather than as the crow flies, for cells and for those who
  go freely; those who pass through walls, or fall, go straight as now.
- **No two in one spot.** Going cell by cell, one does not set off into a cell
  another of its kind has or is making for, and waits where there is no other
  way; the one that came first never waits, so none are ever stuck. Going
  freely, they push each other apart within about a cell and a half.

The last holds for every `chase`, whomever it is of, since thieves pile up too,
and for all who run away, by the same code.

Four hunters who close in from four sides are harder than four in one sprite, so
the critic's verdicts are compared before and after on the same games. Where far
fewer can be won, the hunters get slower, not dumber.

**The version.** Old sentences still say the games they said, and only play
otherwise, so `LANGUAGE_VERSION` goes to 1.2: "if a game just became smarter,
it's a day as usual". Its major part, which score tables are kept by, is for
sentences that say another game, and `version.test.ts` tells the two apart by
the designs, a pack left aside. A table is of one sentence to the letter, so a
machine whose game was tuned anew, as the one with the live ledger's two scores
is, starts another; the old one stays in its player's list.

## 2. The address

- The route moves to `sites/vova/app/(game)/cube/arcade/page.tsx`, beside
  `cube/hide-and-seek`.
- Nothing is left at the old address.
- The places that say `/arcade` follow: the privacy page, the rehearsal script,
  the board card, `src/cube/CLAUDE.md`.

## 3. Initials

`initialsOf(id)`, beside `shownId`: the first consonant of each of the name's
syllables, `Foc Muqwib` → `FMW`. The tables of `recordsOf` show it, at
`/cube/arcade` and on the machines in the cube alike. Badges, signs and the
account corner keep the full name. About one player in 2000 has a name of fewer
syllables, and fewer letters.

`dahnencode` begins the trigrams it avoids with a `j`; three initials that are
as bad get the same.

## 4. The games you hold a score in

Yes, the backend is the same: the page is told every table of the cube.

- `recordsOf` gains `heldBy(player)`: the games a player has a score in,
  wherever the machine is, their best and its place on the table, the best
  first.
- The `Keeper` passes them on as `own()`, and how to hear of a change, since the
  world tells of tables after the page has opened.
- The drawer of tickets gets a second part, "Your high scores", over the games
  played in this browser. A card has the game's title, the score and its place,
  and where: the arcade, or the floor in the cube. Pressing it has the machine
  in front hold that game.
- A table has no titles, so a title is made of the sentence, as a machine's is.
  One whose sentence no longer says a game is left out.

## DRY notes

- **Ways round walls** — reuse `stepsTo` and `onward` of `world/model/ways.ts`,
  which those who vie go by. No second search.
- **Splitting a name into syllables** — `syllablesOf` in
  `cube/features/voice/words/model/name.ts` does it; it moves to `shown-id.ts`,
  below both readers, rather than being written twice.
- **Tables** — `heldBy` goes in `recordsOf`, which already turns entries into
  rows, and reads `scoresAt`'s entries rather than a new index.
- **The card** — the two parts of the drawer share the ticket's markup and
  styles through one small component, since only their lines differ.
- **The title of a sentence** — taken from whatever `machine`'s holding makes it
  by, not made a second way.
- **Taking sides** — one function finds the cell for every side, and the two
  gaits both ask it; only how a body is moved there differs.

## Checks

- Tests: hunters part, surround, catch one who stands still, never stop for
  good, and go round a wall, whatever pack is rolled; the same play twice to the
  byte; initials; `heldBy`; the keeper's `own`.
- The harness in `tmp/` again, on the same games: share of time in one spot, how
  often they are won, time per tick.
- The page itself: the drawer with and without scores, on a wide screen and a
  phone.
