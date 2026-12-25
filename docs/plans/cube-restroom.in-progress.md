# The cube's restrooms, and what is pinned in them

Held by the lead session of `claude/cube-restroom-tomj6q` in carte-blanche mode
(`.claude/skills/carte-blanche/SKILL.md`). Part I ships to `main` on Vova's
word; Part II is shelved in `docs/cube-pinned/`.

## Standing rules, verbatim

> an insane challenge for the cube: remember that paper-sheet-on-the-floor
> happening? I want the user to be able to pick it up, jot something on it, put
> it on a bathroom wall, and overnight it... becomes alive (cf. the old soviet
> страшилка about пиковая дама coming for you if you put its card in the
> toilet).

> for the first part, we'll need a new kind of room, namely the restroom
> (bathroom? lavatory? wc? john? we need to pick a name we'll be using
> throughout). These should be placed on floors where you'd expect a public
> restroom to make sense, if you know what I mean. We won't bother with
> customizing their looks based on the floor for now. It should pick spots where
> a purchasable room would usually go (enclosed on 3 sides). It would then add a
> fourth wall with an entrance, and inside would be a procedurally generated
> public restroom configuration (sinks, stalls, etc. no gender division for now
> lol). We need them to be +- as frequent as portals. (Ofc, if there's a
> restroom in a spot, this room can't be purchased. We should skip already
> purchased rooms ofc -- which are none at this point, but we'll keep things
> pre-reliable.)

> You can pin your drawing on the wall for cubles (picking and jotting is for
> cubles as well; those are separate, the latter one being much more expensive,
> think 1000-ish cubles, but you give me your idea of what you think a fair
> price would be.)

> so that's Part I of the ask, which we'll ship first to main (shelving the
> overall task), because Part II is unbelievable in its размах.

> what I want: a nightly run of... you, that literally checks whatever drawings
> were put on bathroom stalls, and... creates actual happenings based on them.
> However you decide to turn the drawing into a happening, to keep it in line
> with the games' visual and narrative language, is entirely up to you. The
> happening will be initially bound to the restroom where it was created. Not in
> the sense "it can only stay" there, but in some vicinity. No two happenings
> can be created (or drawings pinned).

> here's the part I haven't figured out: how to make happenings removable
> (moderation, just "I think it doesn't fit", etc.). I was thinking keeping them
> on individual branches, built together with main -- but it's not like it's
> just a json to import, it's literal code, so... maybe we can think of it when
> we come to Part II.

> the generation ("pinning") cubles should be "reserved" rather than written off
> at once: they can't be spent in the game, but they're written off only once
> the happening is created.

## Answers to the batch of questions

1. _Pin price: 399 now, 999 once cubles can be bought; a sheet 9._ —

   > no; we won't be releasing the game before cubles can be bought

   So 999 from the first day, and no word anywhere of a cheaper beginning.

2. _One drawing per restroom until it is removed, any number of restrooms per
   player._ — unanswered; the default stands.
3. _A drawing is seen by everyone the moment it is pinned, and a take-down with
   a refund ships in Part I._ —

   > nope; all changes are permanent unless there's an additional mechanic
   > making them not so. the question of refunds is from another layer, because
   > people don't buy (for real money) "pinning a drawing", they buy cubles. How
   > we will handle cuble refunds, and what happens to stuff they were used for
   > is a different story.

   So a drawing hangs for good, one to a restroom. No take-down, no refund and
   no `refused` verdict in this branch.

   And then:

   > but it brings an important detail: any cuble spend should be logged in the
   > ledger very precisely, to be able to know what to revert whenever it
   > becomes a thing.

## Design

- **The name is `restroom`**, on the door as well. Floor 13 is already the
  BATHROOM theme, so "bathroom" would name two things.
- **The floors** are the themes a public restroom belongs to: 3 school, 4 pool,
  10 arcade, 16 cinema, 20 metro, 22 glow golf, 25 supermarket, 26 conference
  hotel, 27 underpass, 28 aquarium, 32 airport, 33 ball pit, 39 gymnasium, 45
  mall, 51 ice rink, 58 casino. Held in the world as floor numbers, the way
  happenings hold `SHOWER_FLOOR`, with a test in the page that reads the themes'
  names.
- **Placement**: a floor falls into blocks of 16 × 32 rooms (512, a portal being
  one in 480), or is one block where smaller. In each the rooms are tried in a
  rolled order and the first dead end with no door and no portal is the
  restroom. Beats an independent chance per room, which leaves shallow floors
  with none. Judged on the raw kinds, so a restroom's own door never enters its
  own law.
- **Its one opening becomes a door** of the kind the world already has: the
  leaf, sight, sound, beings' routes and "never for sale" come with it.
- **Sold before it was a restroom**: the door is the law's, the restroom is not
  — the owner keeps the room, and neither fixtures nor pins come into it.
  Nothing in the walls reads the ledger.
- **One look on every floor**: the room's own surfaces are tiled by a stuff
  drawn alike everywhere, and its fixtures replace the floor's furniture.
- **The sheet**: a press on the paper within reach takes it, `about: 'sheet'` by
  room and beat in the ledger as a mannequin is, so it is gone for everyone. The
  paper plays longer than its gusts, so it can be caught. One sheet at a time.
- **Jotting** is a dialog with one ballpoint: strokes as quantised polylines
  under a cap, undo, clear. They stay in the browser until pinned.
- **Pinning**: `pin {room, strokes}`. The server checks that the room is a
  restroom nobody owns, that nothing hangs there, that the player holds a sheet
  and can pay.
- **Reserved cubles** leave the balance and stay on the drawing's own row until
  its happening is made, which writes them off. What a player has reserved is
  the sum over their drawings with nothing made of them yet, so there is no
  second number to drift. Nothing in Part I writes them off: Part II's run does.
- **The journal**: an append-only table of every movement of cubles, spends and
  gains alike — whose, when, how many, on exactly what (the thing, and what of
  it: a mannequin's beat, how many matches, which tax), and the balance after.
  Gains are in it because which spend used up which bought cubles takes both
  sides. Until now a charge left only the new balance. It is the server's own
  table, never the published ledger: a tax tells where a player went and when
  they died. `charged` and its counterpart for gains are the only two ways a
  balance moves, so nothing can move one unlogged.
- **The strokes stay out of the public ledger**, which every page load and every
  build carries whole and git keeps for good. The ledger says that a restroom
  has a drawing; its strokes are asked of the Worker by whoever comes near.
- **Prices**: the pin is 999 and the sheet 9, both on the usual curve.
- **"Nothing authored" gains its one exception**: a pinned drawing is what a
  player drew, kept as strokes and drawn by a procedure, never as an image.

## Part II, for the shelf

- Each made happening is a folder of its own behind one registry, played only
  while the drawing it came from says it is alive. Taking one out is a change in
  the ledger, at once and with no deploy; its code goes at leisure. No branches.

## Team

- Lead: this session. World law, protocol, sheet, pin, server, wiring, board.
- Interior (subagent, local branch `claude/cube-restroom-interior`): the layout,
  the pin spot, the tiles, the RESTROOM sign, `pnpm restroom:cube`.
- Jotter (subagent, local branch `claude/cube-restroom-jotter`): the ink, the
  pen, the dialog, keeping the drawing in the browser.

## State

- **Built**: nothing.
- **In flight**: the restroom's law in the world.
- **Left**: the journal; the interior and its tiles; the sheet; the dialog; the
  pin and its reservation; privacy and About copy; the board; the preview; the
  shelf doc.

## DRY notes

- The door is `doorways.ts`' own `'door'`, not a new opening kind: everything
  that reads kinds already knows it.
- The rolled order over a block reuses `rollWith`; the memo is `@/dice`'s.
- The sheet's offer, asking and refusal go through `world-hand.ts` and the
  mannequin's verification through `playing`, as lighting does.
- Boards on walls reuse `mount.ts` and `board-textures.ts`; a pinned drawing is
  a board whose canvas is drawn from strokes, by the same function the dialog
  draws with.
- Prices go through `appreciated`.
- Not shared: the dialog's pointer handling, which has one consumer.
