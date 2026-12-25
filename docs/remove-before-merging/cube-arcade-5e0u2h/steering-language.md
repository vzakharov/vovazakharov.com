# What the operator said of the games' language, and what was made of it

Verbatim, each with the decision it led to. The page, the cube's floor and the
scores have a file of their own, `steering-machines.md`.

> as your turn never ended, the harness is only giving me summaries, and it
> never reported the questions verbatim. perhaps makes sense to also make that
> clarification in the carte-blanche skill itself

> (side question, we're using rolledWith for any randomized stuff throughout,
> right?)

Designs, looks, tunes and words roll through `shared/rolls`, which is `rollWith`
a leaf at a time. A game under way had a generator of its own, until:

> why? can't we have the primitives it uses use our deterministic mechanics?

It now throws the same dice by number, `worldHash(seed)(nth)`, with only the
count in its state.

> btw you never stopped to tell me your idea on how you went with it, and what
> "how far you can take" entailed in that case.
>
> in parallel, I started wondering if every 80s game (ok maybe the top N ones)
> can be represented via a single procedural language, so basically that _some_
> combination gives you said game (not pixel-perfect of course, but the overall
> look, feel and idea)

Answered in chat with the idea, and with a first try at the second: 26 known
games are written in the language (`kin/config/ancestors.ts`), and all 26
compile. They take 56 of its 115 words, 3 to 6 a game, and later ones cost fewer
new words than early ones. Whether each _feels_ like its original is unjudged
until somebody plays them. What the language has no words for: a world that
scrolls, a piece of several cells (Tetris), move sets (fighting games), a view
from behind (racing), levels written by an author. A page of the classics as the
language says them would be the answer he can play; the lead picks the moment.

> if you can share these "games" as an artifact where I can paste the "sentence"
> to play, that'd be rad

**Now**, before the critic: it is the answer he can play, and the bench the
generator is judged on by hand. A sentence gets a spelling a person can write
(`gather by touch against hunters with power as glide in maze #3`), read and
spelled by the grammar itself, so the bench, the trial's output and a machine's
card all say a game the same way. The bench is built from `src/arcade/scripts/`
into one HTML file: the box, the words that could come next, the classics, a die
that throws a new number, and what the critic makes of the game. It is
republished as each package lands.

Built: `npx tsx src/arcade/scripts/bench/build.ts`, published as the artifact
"Say a game", slug `1faa85d3-4ab8-4428-9e7a-5c3c18b393f3`,
https://claude.ai/artifact/4uo8jrTn1f3k2HVSCLYahQ. Its words are stand-ins until
`words` lands.

> btw; assuming language is a large part of what those games were, to avoid the
> need to implement an llm lol, we can go for some made-up script/languge -- so
> that while it all _looks_ true, there's really no meaning to whatever's
> written (think playing a game in an unknown script/language)

**Taken, for every machine** at first (below, for some). A machine comes from a
country that does not exist: `src/arcade/shared/tongue` rolls a script (its
letters' strokes on the same net the picture's Latin is written on), a sound
system and a word for every word. What follows from it:

- **The same word is always the same word** in a language, and a handful of
  languages come up again and again across the cube, so what means nothing at
  first can be deciphered by somebody who plays enough: `GAME OVER` is learnt by
  dying. It costs nothing over random letters, which is what it beat.
- **The English stays underneath** as what is being said, so `words` keeps its
  work: names still choose what a kind is drawn as, and the bench can lay the
  translation under the glass.
- **How to play is told in pictures.** A card's line is a rebus — the stick, the
  button, this and that, what comes of it — beside words nobody can read, as on
  a cabinet shipped abroad.
- Digits stay ours: a score has to be read.

> ngl I like the english being there
>
> how did you come up with them

Said over the first frames, whose words were placeholders. **So English is what
most machines speak, and the scripts are for the strangest**: a language nobody
knows becomes one more thing that goes with depth, which keeps both of his ideas
and gives each its place. A machine's `tongue` is null for English. The rebus
stays for all, since a card read at a glance is worth having in any language.

> the english works perfectly, I don't think we need my "non-existing language"
> idea, apart from mangling the script on lower levels (provided there are
> arcades there at all, we're _not_ talking about the arcades floor itself)

**The made-up languages go** (`shared/tongue`, its script and its sheets, and
the `tongue` of a picture). Every machine speaks English. What stays is the
script, and it is the building's own: the cube already writes its signs so
(`cube/shared/lettering/script.ts` — Latin to floor 8, each letter an invented
glyph of that floor's with a chance that rises to certainty at floor 40, strokes
coming loose from 53), so a machine on a lower floor has its glass lettered in
its floor's script, and `/arcade` and the Arcade floor in plain Latin.

> also, unwinnable games are part of the story. ideally of course we want a
> healthy ratio of them to be playable, but "finding a game that's actually
> playable" would be a dopamine kick in itself, I imagine.

**The critic no longer turns a game down; it sees to the ratio.** A machine's
dice say first whether it is to be one that holds, and only then does the search
throw until the critic agrees; the rest hold whatever their first throw was.
About three in five hold on the Arcade floor and early in the row, fewer the
deeper. The machine does not say which it is. As rolled, 45 of 86 held in the
first trial, so the ratio is also cheap: most machines need no search. What the
expert never beat and a player does is worth a mark of its own.

> btw, among the known games, is there the following (fond memories, not sure
> they were from arcades actually, I know them from DOS): digger, alley cat,
> arcade volleyball, livingstone
>
> and.. there's no tetris among them :)

None of the five is among the 26. What each lacks, and so what the language gets
next:

- **Tetris**: two laws. A thing made of several cells that falls and is turned
  (a control, `drop`), and a row that goes when it is full (a link, `row`).
- **Arcade Volleyball**, and Pong with it: somebody who wants the opposite of
  what you want and bats the ball back (`rival`).
- **Digger**: sayable,
  `gather by touch against hunters with power as walk in solid`, but no number
  tried holds yet; the bags that fall are missing.
- **Alley Cat, Livingstone**: one room of each is sayable. Several screens with
  a door between them are not, nor a pole to vault with.

On my having said that joining several rooms into one game is a bigger job:

> you sure? can't it be expressed idiomatically as smth like if you do this
> stuff rebuilds like this (i'm thinking out loud, but you might find an
> idiomatic way better)

He is right: a room is a sentence, so a game of several rooms is a sentence with
sentences in it, and needs no map. Two words:

- **`then`**: winning rebuilds the place as the next sentence, score and lives
  carried over. Donkey Kong's screens; Livingstone.
- **`enter`**, a change link whose cause is a whole sentence in brackets: a
  thing wanted is a door, touching it sets the place aside and builds the one
  inside, winning there does to the door what the link was to do, losing costs a
  life and puts the player back out. Alley Cat's windows:
  `gather by enter (gather by touch against hunters as run in rooms) against hunters and drifters as run in ledges`.

The world becomes a stack of worlds in the one buffer, so the planner's copy
stays a copy; every room is a whole game, so the critic can judge each by itself
before the lot. Not said by it: a chase that goes on through a door. The lead
builds it, beside the laws agent.

> btw, how much is the variety (or whatever the right term is) of the games?
> like we can have a million games (I don't think you answered how many there
> will be in total btw?), but will these be actually different, or like those
> "1000 in 1" cartridges?

Measured as somebody walking from machine to machine, over 20,000 throws before
the critic and before the new laws; "the same job" is aim, way to it and body
alike, "the same sentence" is all but the numbers, which is what a "1000 in 1"
cartridge sells:

| machines tried | same job as an earlier one, whole scale | at strangeness 1 | same sentence, whole scale | at strangeness 1 |
| -------------- | --------------------------------------- | ---------------- | -------------------------- | ---------------- |
| 30             | 14%                                     | 8%               | 3%                         | 0%               |
| 100            | 32%                                     | 15%              | 8%                         | 0.1%             |
| 1000           | 64%                                     | 48%              | 27%                        | 0.6%             |

In the cube as it stands there are about 4.5 × 10^37 machines, one in forty of
1.8 × 10^39 rooms. What the count does not see is how alike all of them feel for
being one engine: one screen, things that meet. So a new law counts for more
than any number of new games, and the repeats at the known end are the 26 known
games being few.

On the falling pieces Tetris needs:

> Falling pieces
>
> might also make sense to generalize "falling", as in introduce something that
> "falling" is a subset off

He is right, and the engine had three fallings that knew nothing of each other:
a heavy body's, a loose tile's, a piece's, two of them with a "down" of their
own. The law above them is a **slope**: every cell has a height, and whatever is
loose goes to the lower cell beside it. Falling is the slope whose height is the
row. The others:

- **to a side, or up**: wind, a river, a place lying on its side;
- **to the middle**: pieces come in from all four edges and pile up round a
  core;
- **out from the middle**: everything slides to the walls;
- **to the player**: rocks that come after whoever dug them loose.

And a full `row` is all the cells of one height, so round a core it is a ring.
The slope is one function that bodies, tiles and pieces read, and a twist says
which it is (`inward`, `turning` and `flip` already do for bodies alone). The
laws agent builds it, after Tetris holds with the plain fall.

> so roughly 4.5 × 10³⁷ machines.
>
> what about the overall possible (combinatorial) quantity given the language?

Counted by writing sentences at random into the grammar and keeping those it
holds to be games (200,000 samples):

| what is counted                                             | how many   |
| ----------------------------------------------------------- | ---------- |
| aims with a whole way to them                               | 911        |
| sentences of one act, up to two perils and two twists       | 5.8 × 10^7 |
| the same with as many perils and twists as fit              | ~10^10     |
| three acts steered alike, as the machines have them at most | 7 × 10^21  |
| by hand, `then` and doors without end                       | no limit   |

Each has 999,999 numbers, a layout and a cast each. **The cube has far more
machines than dice to tell them apart**: a machine's number comes of its room's
`grain`, one 32-bit word, so a floor holds at most about 4 billion rooms' worth
of different machines and then repeats.

On which, and on my having said I leave it so:

> but what about "nestings"? first, they can be virtually unlimited (we can have
> nestings within nestings), second even with a fixed number I guess we can
> quickly reach a 10e37 (or more)?

> on the other hand -- "finding an exact twin" could be an achievement in itself

Right about the language: 565,000 of the one-act sentences have doors, so each
door deeper multiplies by that. Six deep passes 10^37, and so do three acts with
a door each. The machines had doors one deep and never in a game of several
acts, for no reason but that nobody had written it: now any act may have them,
and what is behind one may too.

On which, and on my having said that the dice are the limit that is left:

> how so? can't we rollWith for each subsequent word/token (parentheses
> included), thus resulting in mathematically unlimited number of possibilities?

Each word is rolled for itself already, but all of a machine's rolls are read
off its room's `grain`, one 32-bit word, and `pathHash` keeps 32 bits of
whatever number it is given: four billion rows of words, however long each row.
From floor 17 down there are more rooms than rows, so every game there would
have copies, some 3 × 10^29 of each on the lowest floor: against "no game like
another". So:

- **A machine is numbered by its place**, floor, room and which cabinet, no two
  alike, and its dice keep the whole of a long number (`rollsOf`, a lane of 32
  bits for each nine digits). A number of up to nine digits rolls as it did.
- **A game's own number is as long as its machine's**, by sixes of digits: with
  six for all, a floor of millions has games alike in every word by chance.
- **Twins stand by a rule instead of by accident**: of the machines on a floor,
  one in 24 shares its dice with the same cabinet of the room across the
  diagonal, `(x, y)` and `(y, x)`. It can be worked out from one pair, and near
  where bodies arrive it is a short walk.

**A twin is found by one's own score**: bests are kept by sentence in the
player's browser, so a machine never touched already has their name on its
table. On that:

> that's cool; later on we will have an actual "achievements" mechanism that
> will detect such things on its own

So the arcade builds no achievement and no line that points a twin out. It keeps
what such a mechanism reads: of each game played, where in the cube it was.

## Nesting

On nesting, after a round of Pong #7, which has the court round the inside of a
tube ("definitely feels like a different game than other "dice" so there' sit"):

> where are we with the nestings discussion now?

> i don't want to overdo or underdo, ykwim?

What makes nesting too much is not depth but what a win takes: an act has two to
four doors, each a whole game to win, so three games at one deep are nine at two
and twenty-seven at three. Measured on 16 games with doors: at one deep the
expert takes from 23 to 237 seconds in all, mostly about 50. So:

- **How often stays**: one game in 20 has doors near the known ones, one in six
  at the strangest; two deep is one machine in 80 on floor 10, a find.
- **The whole of an act with doors takes the expert four minutes at most**, all
  it leads to counted, so the deeper a game goes the shorter each part of it is,
  and the machines stop by themselves at about three deep. A sentence somebody
  writes may go as deep as they like.
- **A life lost puts the player outside the door they were behind, and no
  further.** It put them out of all of them, with all of it to do again.
- **All the doors of an act open on one game**, laid out anew behind each. A
  game of its own behind every door would be more to learn than a sitting has
  room for; not built.

## Racing out of general laws

On "What's missing is a track longer than one screen, a car that steers, rivals
that follow the road, and winning by place":

> this sounds as if we're hardcoding it instead of generalizing (remember
> "falling" as something that "falling" is a subset of)?

Right, and none of the four is a word of its own any more:

- **A board may be larger than the glass**, and the view goes with the player.
  Any plan may be: a long maze, a long shooter, a run of platforms, a track.
- **Grip**, from none to all, is how much of its way a body keeps as it turns.
  The skid and the ship of today are two points on it, and a car is a third.
- **A rival plays the player's own aim**, whichever it is, where today only a
  net or a board is played for. Whoever is done first wins, and that is a race.
- **Laps are `order`** as it stands: gates to be passed in their turn.

So a race is `order` against `rivals` on a long board with much grip, and the
same words give what nobody asked for: a race through a maze, a rival who
gathers, a long shooter.

On "A rival goes for the same goal as you, whatever it is":

> isn't this how we came up with pong-like games already?

> and yes let's build racing

**It is built into this PR.** And yes: Pong is where a rival with the player's
own goal first stood, but written as an aim of its own, `outplay`, whose rival
(`rally`) knows nothing but how to get a ball back. The law goes above it as the
slope went above falling: whoever has a goal has it by the same rules as the
player, and `outplay` is the case where the goal is a place of the other's.
Sentences with `outplay` go on playing to the bit as they did.

## A machine's boards are its own

The lead's decision, after racing: every play used to deal the board anew, while
the critic always tried the same one deal. So a verdict of "can be won" was
about a board no player got: of 120 levels of the Sokoban sentence three can be
won, and the machine passed on one of them. All demos of one size of maze or
road showed one and the same maze or road.

A design has a `seed` of its own now. Its boards are laid by it, the same in
every play and another for each round and behind each door; the critic plays that
very board, and only the luck in motion is thrown from the play's seed. So what
was proven is what a player gets, a level can be learned, and everybody's
recorded scores are of one level. Every old sentence plays otherwise, which by
Vova's rule is a major version: `1.0`.
