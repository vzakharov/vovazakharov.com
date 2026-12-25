# The cube's arcade: games nobody designed

The lead's memory for this run, under `/carte-blanche`. No approval gate runs on
it.

## The operator's words

> a crazy one: fully procedurally generated 80s-style games on arcade machines
> across the cube, no game like another. I want to test the limits of how far
> one can go in regards of procedural game generation, where on one end of the
> scale we have "look it's pacman but in different colours and shapes", and to
> the right are entirely new games, with their own goals, mechanics,
> presentation, logic, etc.
>
> surprise me!:)

Standing rules, from the skill: never merge to `main`, a preview is enough; no
outside services; a remark is not an order; MASD, the linters and the 400-line
cap hold; each wave ends merged, wired and published; archive sessions that are
done; chat in English.

On `/arcade` ("looking majestic btw"):

> does the one at /arcade (looking majestic btw) have in-game instruction
> sections?

> also: how various game titles are, and how are they constructed?

The card of instructions is in what a machine shows by itself, between its title
and its demo, and nowhere once somebody plays: who presses the button during the
demo never sees it, and a door or the next act is another game with no word of
its rules. So **a game's card stands before it the first time it comes up in a
play**, at the start, behind a door and at each act; the game waits, and the
button puts the card away. The session does it (`widgets/machine`), so the cube
has it as well.

Titles: 107 patterns, 60 settings of 1,200 nouns, 97 describing words. 4,536
drawn were 4,260 different ones, two alike once in 33,000 pairs, and at least
43,000 in all by Chao1. Rules, not titles, are what no two machines share.

On the link to volleyball, with a picture of machine No. 1 as it ever was:

> hm, not sure it worked?

His browser had the build before, whose page knew no `outplay`: a page may be
kept for ten minutes, and it passed over a sentence it could not read without a
word. So **a link the page cannot read says so**: which word it does not know,
and a button that loads the page anew.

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

On scores and on who plays, for after the first preview:

> re. high scores (implement after the first preview is live): playing is free,
> but recording your score costs say 9 cubles
>
> also: only one person can play at the same time (until we implement 2-player
> games -- we have none now do we?)
>
> also: when one person plays, will another player see their actual game being
> played?

So the shared table is on: a play stays free, and putting its score on the
machine for everybody costs 9 cubles, which keeps the rule that nothing changes
the world but a purchase. One player to a machine. No design has a second
player. Whoever walks up to a machine being played is to see that game.

How it is built (`claude/arcade-together`):

- **A seat is the server's to give**: first come, held in the live world and not
  in the ledger, let go on getting up, on leaving the room and when the socket
  closes. Whoever comes second is told that the machine is taken.
- **What crosses the wire is the player's hands, not the picture**: the game is
  the same to the bit in every browser, so a watcher runs it from the seed and
  the presses, a moment behind. Somebody who walks up later is given all the
  presses so far and catches up. So everything a play does goes by ticks, the
  card and the pauses between games too.
- **A recorded score is an entry of the ledger**: three letters, set with the
  stick and the button, for 9 cubles. It carries the sentence of its game, so a
  score made on some other game is dropped by every browser that knows what the
  machine holds. The server has the presses, and plays them through before it
  takes the money, if that turns out cheap enough to do there.
- **Two players** are for later. Pong and volleyball come first: the other side
  of those is already a body with moves of its own.

## Questions put to the operator, and what is built if no answer comes

1. Does a play cost cubles? — **Free.** What a player does at a machine is seen
   by them alone, so nothing in the world changes and nothing is owed.
2. A score table everybody shares? — **Not yet**: it would change the world, so
   it needs the Worker and a price. Best scores stay in the browser.
3. A page outside the cube, `/arcade`, a wall of machines to browse and play? —
   **Yes, and not indexed.** It is also how the generator is judged.
4. May a machine name its nearest real relative ("61% Qix")? — **Yes.**
5. Where on the scale do most machines stand? — **It goes with depth**: cousins
   of known games near the top, the never seen far down.

Steering since, verbatim:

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

> man that's so awesome. can you make it into its own minigame that can be
> played regardless of the cube?

Said of the page where a sentence is played. **Yes, and it goes before the
cube's machines**: `/arcade` stops being a wall to judge the generator by and
becomes a game to open and play, holding nothing of the cube. The bench becomes
that page, and the artifact is built from the same parts.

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
About two in three hold on the Arcade floor and early in the row, fewer the
deeper. The machine does not say which it is. As rolled, 45 of 86 held in the
first trial, so the ratio is also cheap: most machines need no search. What the
expert never beat and a player does is worth a mark of its own.

> which one is the arcades floor btw, how many arcades will we have across it?

Floor 10: 512 rooms a side, 262,144 rooms, and about one dead cabinet a room
today (sampled over 576 rooms). Aimed at: four a room, about a million.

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

On how floor 10 looks:

> let's make floor 10 slightly less artifact-y as it'll be the key place where
> people play games. not remove the glitchiness completely, but scale it down a
> bit

The floor keeps its tube — lines, a bent edge, colours a hair apart — at a part
of the strength, and what a machine's own glass shows has to be read from where
its player stands: the lettering first, since a card of rules nobody can read is
a wall. The floor's look is the cube's, so the lead turns it down and the cube
session looks at it seated and from across the room.

And on my having cut that tube to a third all over:

> I think we can try this mechanics: the outer view stays more or less the same
> (maybe just a tad subtler), but as you start playing the outer layer all but
> fades (not on-off though, there should be a transition) immersion and stuff,
> as if you "stop noticing" it

So the floor's tube is as it was, a tad subtler, and how much of it an eye sees
is the eye's own state: it goes to next to nothing over the first seconds of
play and comes back, slower, once the player has got up. It is attention rather
than the glide into the seat, so it goes on fading after the eye has arrived,
and dying brings a little of it back. Only the lens reads it, which is how one
player's eye presents the world, so two players still stand in the same room.
The cube session builds it.

On the review board:

> when building the board don't generate the artifact itself, as two sessions
> are working in parallel, you'll be stepping on each other's toes

So this branch only commits what a board is made of — frames under
`docs/remove-before-merging/frames/`, with what was said of each — and neither
the lead nor a child publishes or republishes a board artifact.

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

## The idea

**A game is a sentence in a language of laws, not a template with numbers.** The
language has genes: an _aim_, the _means_ by which the aim comes about, the
_peril_ against it, the _body_ the player has, the _laws_ of the place (space,
gravity, time, light), the _arena_. A genome compiles to a `Design`: kinds of
thing, rules for what happens when two of them meet, a goal, a control scheme.
One engine runs any design.

- **Backwards from the aim.** The aim needs an event; the means is a causal
  chain that ends in it and starts in something the player can do. So every kind
  and rule in a game has a reason, and the machine can explain itself: its
  instruction card is written from the same chain.
- **A critic plays every candidate** before a machine shows it: nobody at the
  stick, a held stick, random hands, and a planner that looks ahead. A game is
  kept when doing nothing loses, luck rarely wins, planning does, and every rule
  fired. The planner's best play is the machine's attract mode, so the demo is
  somebody really playing.
- **The operator's scale is a number.** Known games are written as genomes in
  the same language. They never stand on a floor; they are the stars a machine's
  position is measured from. Strangeness 0 is one of them with a gene or two
  changed; strangeness 1 is synthesized from nothing and rejected if it lands
  near any of them. Each machine shows its nearest relative and the distance.
- **Presentation is another axis**: the same world drawn by a raster chip, a
  vector tube, an LCD, a terminal, a perspective floor, a polar tunnel.

## Decisions

- **An app of its own, `src/arcade`**, knowing nothing of the cube, with the
  cube and the `/arcade` page as its two users. The alternative, a feature
  inside `cube`, would put a game engine where only the cube could reach it.
- **The simulation is deterministic to the bit**: IEEE arithmetic and `sqrt`
  only, sines from a table of our own, all state in one `ArrayBuffer`. The cube
  promises two players the same sight at the same moment, the critic's verdict
  decides which game a machine holds, and a copy for the planner is one memcpy.
- **30 ticks a second**, drawn at any rate by interpolating the last step: the
  critic pays for ticks, the eye for frames.
- **Every machine's game is found on the player's machine, in a worker**. A
  shipped list of good seeds would be finite, so two machines would hold one
  game. While the search runs the machine shows its boot screen.
- **Playing happens on the machine in the room**: the eye comes up to the glass,
  the room stays around it.

## The team

Each works in a worktree of its own from this branch, on a branch of its own,
and the lead merges `origin/<branch>`:

- **Lead** — the language, the engine, the grammar, the critic, the scale of
  strangeness (`kin/`, `slot/`), the `machine` widget that puts the parts
  together.
- **Page** — `claude/arcade-page`: `src/arcade/pages/arcade` and its route, the
  endless row at `/arcade`, in place of `scripts/bench`.
- **Laws** — `claude/arcade-laws`: `row`, `drop`, `outplay` and its rival,
  `bags`, and why the expert stands still in Digger.
- **Picture** — `claude/arcade-picture`: `src/arcade/features/picture`, painting
  a `Scene` onto a `Glass` in a look of the machine's own, and a contact sheet
  to judge it by. Merged up to larger bodies and cards read to their end; pages
  of a card, tests and gates to come.
- **Sound** — `claude/arcade-sound`: `src/arcade/features/sound`, a chip, its
  effects and a tune per machine, behind `Sound`. Merged; loudness and gates to
  come.
- **Words** — `claude/arcade-words`: `src/arcade/entities/game/words`, naming a
  design's kinds by what they do, its title, maker and instruction card. Merged;
  finishing.
- **Cube** — `claude/arcade-cube`, a session of its own
  (`session_016Z4TKn9Uu7h9dLPXQ4rS76`): cabinets, the live glass, walking up and
  playing. Merged at its first milestone, before it knew real machines.

## State

- [x] foundation: design language, world, engine
- [x] genes, compile, critic, kin, what a slot holds
- [x] picture, sound, words: first rounds in, second rounds under way
- [x] machines: found in workers, shown by the clock, played, called
- [ ] cube on real machines, with sound and its floors' lettering
- [ ] `/arcade`
- [ ] new laws
- [ ] a preview of both; lint, `type-overlap`, `knip`, `/dry`, `/tend-prose`,
      vet

**Census**, before the new laws (`Chao1` over 15,000 throws at strangeness 1, no
critic): at least 200,000 different sentences, 2,400 different trios of aim,
chain and control, 600 different ways to an aim. Over the whole scale, 45% of
machines are at least 0.65 like a known game and 22% less than 0.2. Of 16
machines each at strangeness 0, 0.3, 0.6 and 1, 14, 11, 12 and 6 can be won, and
one is found in about 1.3 s.

## DRY notes

- Rolls go through `@/dice/shared/roll`; the worker and IndexedDB pattern is
  `portals-near.ts`'s over `@/scene/shared/lib/indexed-db`.
- A live glass is a board: `createBoardTextures`' path, with a texture rewritten
  as frames come rather than painted once.
