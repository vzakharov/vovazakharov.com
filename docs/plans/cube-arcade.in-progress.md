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

**All he has said since is in
`docs/remove-before-merging/cube-arcade-5e0u2h/`**, verbatim and with what was
decided on it: `steering-language.md` for the games themselves,
`steering-machines.md` for the page, the floor, the seats and the scores. A new
word of his goes there in a commit of its own before any code.

## Questions put to the operator, and what is built if no answer comes

1. Does a play cost cubles? — **Free.** What a player does at a machine is seen
   by them alone, so nothing in the world changes and nothing is owed.
2. A score table everybody shares? — **Yes, since he said so**: recording one
   costs 9 cubles, playing nothing.
3. A page outside the cube, `/arcade`, a wall of machines to browse and play? —
   **Yes, and not indexed.** It is also how the generator is judged.
4. May a machine name its nearest real relative ("61% Qix")? — **Yes.**
5. Where on the scale do most machines stand? — **It goes with depth**: cousins
   of known games near the top, the never seen far down.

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

Each works on a branch of its own from this one, and the lead merges
`origin/<branch>`:

- **Lead** — the language, the engine, the grammar, the critic, the scale of
  strangeness (`kin/`, `slot/`), what crosses packages, the previews.
- **Finished**, all merged: Page (`claude/arcade-page`), Picture
  (`claude/arcade-picture`), Sound (`claude/arcade-sound`), Words
  (`claude/arcade-words`), Laws (`claude/arcade-laws`), Together
  (`claude/arcade-together`), Cube (`claude/arcade-cube`), Accounts
  (`claude/arcade-accounts`), and the versions and empty tables.

## State

- [x] the language, the engine, the critic, what a slot holds; doors within
      doors, acts, twins by a rule, dice as long as the address
- [x] picture, sound, words
- [x] `/arcade`, and the cube's machines with sound, four to a room on floor 10
- [x] a card before each game; a link that cannot be read says so
- [x] the slope: pieces, bags and bodies fall whichever way is down
- [x] a machine coming into sight costs the page nothing: its game, its pictures
      and its sounds are each made in a worker
- [x] the fading tube: the room's lens goes in some 4 s of play and is back 6 s
      after getting up; a lost life brings back a quarter of it
- [x] a machine somebody plays is taken, and shows their game to whoever is near
- [ ] what a room on floor 10 costs: Vova is trying curves on the price dials,
      and nothing changes until one is named
- [x] recorded scores: 9 cubles, under the player's own public ID
- [x] the row one has just recorded stands out on the table
- [ ] for Vova: "Delete my data" leaves recorded scores under the old public ID,
      as it leaves rooms, and says so; `sites/vova/public/legal/privacy.md` does
      not say yet that a recorded score is public under that ID
- [ ] merging with `claude/cube-keeping-8EhGS` and
      `claude/cube-restroom-tomj6q`: they move `charged`, `Floor` and `Ready`
      from `app/live/orders.ts` to a `floor.ts`, which `recording.ts` imports,
      and a `scores` entry needs its case in their `thingOf` and `doerOf`
- [x] chords stay under the tune, and fewer machines go without one
- [x] a machine whose worker did not load says it is out of order
- [x] the player's own best on a machine of the cube, with the place it was won
- [x] the player's hands on the stick and the button as they play
- [ ] an idea, not asked for: a neighbour's figure with its hands on the panel.
      It takes the sitter's presence id in the `taken` message, a standing place
      at the panel told to the others, and the body drawn there, both arms out
- [x] darkness beside a rival who sends the ball back is refused
- [x] shared bases
- [x] names of sub-slices in `entities/game`
- [x] the laws are finished and the language stands still: a change to it moves
      the game of every machine
- [ ] sentences the critic turns down every time, which cost only search:
      `outplay by swap`, `balance` and `escort` by `row by drop`,
      `convert by     row by drop` with inward pull
- [x] tests for `kin`, `slot`, `mend`
- [x] eslint, `type-overlap`, `knip`, `/dry`, `/tend-prose`; vet green on
      `0a88e53dd7`; the PR is #331, a draft
- [x] a version for the language, kept beside every recorded score, and a test
      that tells whether old sentences still play as they did; it stands at
      `1.1`, which gave a game behind a door its way in and out
- [x] a machine's boards are its own, the same in every play, so that what the
      critic proved is what a player gets (`steering-language.md`)
- [x] no invented names on the score tables; a row is its player's public ID,
      said by `shownId`, and nobody signs with letters
- [x] the search goes through the machines of the rooms around the player,
      nearest first and one at a time, and what it finds is kept in the browser
      under the language's version
- **For later, his idea**: a computer in one's own room that loads any game with
  a recorded score, by its sentence and its version
- [x] `/arcade` on the cube's account, purse and recorded scores, one copy of
      each (`steering-machines.md`)
- [x] going into a game inside a game is seen, and the first card tells of all
      of them
- [x] getting up in the middle of a game asks about the score first; the server
      takes a play left there as it takes a lost one
- [ ] for Vova: 9 cubles open a public table for any sentence the language
      reads, typed ones included
- [x] boards larger than the glass, grip, and rivals who play the player's own
      aim, of which racing is one case (`steering-language.md`); one machine in
      thirty holds a race, and frames are in `frames/arcade-races.jpg`
- **Not now, on Vova's word**: games for two (`steering-machines.md`)
- [ ] nobody has judged the sound by ear but the operator

**Previews go to slot 2, whose Worker and world are its own**, since
`a0291a43e2` of `claude/cube-keeping-8EhGS` was brought in alone: other
sessions' ledgers and this branch's never meet.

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
