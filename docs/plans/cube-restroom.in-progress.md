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
   player._ — "for now, yes", below.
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

Asked again in the second report, with these three questions: one drawing to a
restroom for good, and any number of restrooms to a player; the pin on the usual
curve, 999 from floor 10 down and over a billion on floor 3; the log of spending
kept private.

> > one dead end per 512 rooms (portals are one per 480) on 16 public floors
>
> one of 512 dead ends? or one of 512 rooms, statistically? because the former
> would be _way_ too rare
>
> > It's called a "restroom" everywhere
>
> we never discussed naming btw
>
> 1-for now, yes
>
> 2 yes
>
> 3 all public. my only fear is that we'll overfill the repo if we price every
> teleport. and I don't think we have to. The ledger should be only for things
> that should be reversible (world state changed); teleporting/moving to a room
> isn't one of those things.

So there is no table of the server's own. The ledger's entry for a thing a
purchase changed says who paid, how much and when; teleports, trips home,
risings and gifts are written nowhere. The name was picked, as the first message
asked, and told rather than discussed: he may still change it.

Later, of the session leading `claude/cube-player-traces-8EhGS`
([vzakharov/vovazakharov.com#322](https://github.com/vzakharov/vovazakharov.com/pull/322)):

> btw wrt reversible-ledger thing, you might want to share the idea with this
> session: "Cube: own map per player, figures of those away, clean deletion",
> who's doing some other infrastructural changes rn. Such kind of changes might
> belong there too as a groundwork for any further cuble-spending activities

So receipts are a commit of their own here, which that branch can take without
the restrooms, and its session is written to. It put two things to the operator
and passed on what he said:

> depends on what you mean by "publicly". it shouldn't be advertised, but it's
> available on a public ledger, so?..

> I don't think it makes sense to postpone receipts

So a find's `receipt.by` stays in the ledger and the game shows it nowhere, and
receipts went into that pull request, ported from `ef9b553c5` under the same
names, and this branch has merged its head (`a76a9fe6fc`) and dropped its own
copy: **that one lands first**. Forgetting a deleted player's sheets, pens,
drawings and strokes is this branch's, on top of what that one forgets.

Then, once the sheet, the jotter and the pin were wired together:

> actually, correction, let us pick sheets separately and have pens scattered
> across desks, the very first (free) one on the first desk encountered on floor
> 2 (along with the matchbox). Pens but the first one are procedurally generated
> like matchboxes, each drawing in its own color. they're infinite for now,
> we'll come back to that at some future point.

So drawing takes two things found apart, paper and a pen, and § "Paper and pens"
is the design. Then:

> also, the sheet in the happening should be called magical (or maybe other such
> word, give me alternatives), as later on we might have sheets as objects like
> matchboxes and pens -- those won't lead to things being concocted (we'll think
> about the use for such ordinary sheets in future)

So everything that names it is to say which sheet it is: the ledger's entry, the
pocket, the tag, the copy. All of them say plain `sheet` until the operator
picks a word from those offered: "restless" is the lead's own pick, since it
says what one sees, paper that moves in a room with no wind, and promises the
rest. The rename has to come before the merge, since the first two are stored
for good.

Then, having seen the first frames of a restroom:

> some notes from looking at screenshots: 1- you must be able to draw whenever
> -- not just when you're in the restroom 2- restrooms should be marked, but
> inconspicuously 3- restrooms should be colored differently, not all-purple

So a key and a button of its own bring the sheet out anywhere (§ "Paper and
pens"), and each restroom rolls its colours. Then, at a frame of a pen on a
metro bench:

> let's make it desks (and desk-like things like lab tables) only

So a pen lies nowhere else, and § "Paper and pens" says which floors that
leaves. And two notes typed to the interior's own agent:

> not "restroom" literally, some glyph, and not on the door but beside it, and
> smaller (so you don't see it clearly from faraway)

> pinning must happen inside a stall, not just on the wall of the outer restroom

So a restroom is told by a small enamel plate with a toilet drawn on it, on the
wall by the door's jamb; and the place for a drawing is the tiled wall inside
one stall, whose door always stands open, offered only to whoever is in there.
Then, as the first cards of all this were about to go up:

> when building the board don't generate the artifact itself, as two sessions
> are working in parallel, you'll be stepping on each other's toes

So this branch adds cards to `src/cube-board/` and publishes no page: whoever
publishes the board next takes them along. Then, at the first pen lying right by
the matchbox:

> let the pen lie on the other side of the desk. are there two desks on the
> second floor currently? if yes let's make them lie on two different desks (but
> not by hardcoding)

There are four, one to a room, so the pen has a desk of its own (§ "Paper and
pens"), and the desk's other side is what a floor with one desk gets. Then,
while trying the preview:

> while we're at it: disable cube sounds on floor 2. we disabled on 1, but it
> permeates to 2

It is the hum the cube gives off on its island, which floors 2 to 4 heard
through the walls, each half as loud as the one above. None of them does now:
silent on 2 alone, it would have started again on 3. And, once the first pen was
in the pocket:

> there should be a "taking a pen and looking at it" animation, just as there is
> for matchboxes

> same for sheet

> and for viewing the sheet, both blank and already drawn-on, also, there should
> be a more "in-game" animation

> everything that can be DRY should be DRY ofc

> and now there are so many matchboxes I have, I suggest grouping items by type

> pinning, too, should be animated

> sheets shouldn't be that expensive, I think 20 per sheet and 5 per pen would
> do (on deep floors)
>
> also, let's make all kinds of pens: markers, pencils, crayons

And on the sheet's price again:

> re. sheet price.. although.. sheets are pretty rare, right, can't make them
> that cheap? wdyt?

And, while the sheet was being put in the hands:

> let's come up with a two-liner that would be a hint on how this can be used,
> but a subtle one, on the back side of the sheet (so when viewing we turn the
> back, see the inscription, and turn again)

And, with the inventory grouped under headings:

> let's have different kidns (matchboxes / paper / pens) as separate tabs in
> inventory

With the four kinds of pen merged:

> let's also think about creative placements such as crayons in
> childhood-related rooms, markers at whiteboards (if we have any), etc.

On "Hang what you draw where one sits all alone: / by morning it may have a life
of its own.", the first two lines written for the back:

> this is too in your face; it shouldn't read like an instruction, more like a
> fable, you know?

On what to call this paper, so that it stays apart from ordinary sheets, "I'd go
with restless; magical, stray, uneasy and hungry also work":

> from its moving when lying on the floor, to the very act of something becoming
> alive-ish out of it, it looks like a paper that has something inside it
> craving to get out. how'd you call that?

And on each player's first sheet being free, as their first pen is:

> nah, it'll devaluate it

On five tales for the back, each two lines of fourteen syllables:

> the lines are too long, we're looking for
>
> TAda-tada-tada-da TAda-tada-tada-da
>
> like a nursery rhyme you know

And on the name, out of occupied, unquiet, expectant, possessed, kicking and
haunted:

> "haunted" is fine I think

On seven rhymes in that metre, "Paper king upon his throne, / come the morning,
skin and bone." the lead's pick:

> Drawn at seven, hung at nine,\
> up by morning, thing of thine.
>
> Paper lady, pinned up tight,\
> went out walking in the night.
>
> Kitty, kitty, by the loo,\
> who was it that pencilled you?
>
> I like these three (with my correction in the first one), each gives a certain
> hint; let's use them for now until we figure out a way to have more

On which sheet has which:

> no, lines should be pinned to specific sheets as all things in the cube world
> do

On the page that leads to the next sheet by a restroom, which carried a list for
three days:

> for the artefact, it calculates on its own (like the fire finder) -- not via
> predefined set right?

On what a player already carries, where a matchbox can be looked at again and a
pen cannot:

> btw let's make pens "viewable" too

On how many pens lie about, one in 15 proposed for the desks and benches:

> let's have an artifact with projected counts per floor and in general; based
> on this we'll need to decide which kinds of pens are rarer and if we need to
> price some of them higher.
>
> also is there a more generic term for "pen" that doesn't imply ballpoint? or
> does "pen" not?

Then, of the same counts:

> btw... are our implements appreciated on top floors like the other stuff?

> for top floors, where it is calculible normally, calculate exact counts for
> our world

> I think the bigger question it revealed is why there are so many whiteboards
> on floor 63

On what the pens' tab is to be called:

> I was talking more about naming them in the codebase, not copy. But let's call
> the tab Drawing, and combine both pens & paper there

On fewer whiteboards on floor 63 and more on floor 26, he said yes. On one pen
in 15 rooms with a desk or a lab bench, mostly ballpoints, with markers the
rarest and at 15 cubles where the rest are at 5:

> why not pencils?

> ideally I'd like a configuration that makes all of them similarly valuable

On prices that rise with the floor:

> btw, is placing drawings appreciated too? we need some machinery to not forget
> do this for every new payable we add

> how do we handle stuff that has different mechanics like the various "taxes"?

On where else pens lie:

> ykw, let's make our pens appear, very rarely, on random surfaces too (that
> gives per-surface odds say 5 times lower than on a desk-like one)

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
- **One look on every floor, in colours of each restroom's own**: the room's
  surfaces are tiled by a stuff drawn alike everywhere, its fixtures replace the
  floor's furniture, and the stalls, the tiles, their band and the counter take
  one scheme rolled by place from a table of a dozen that go together.
- **Marked by a plate of 6 × 7 cm on the wall by the door**, a toilet in profile
  and no word, on the outside only: clear to whoever stands at the door and only
  a plate from farther off.
- **A drawing hangs inside a stall**, straight across from its way in. The pin
  reaches 2.4 m and through partitions, so it is offered only to a body standing
  between that stall's own. Its door is always wide open, so the paper is seen
  from the room as well.
- **The sheet**: a press on the paper within reach takes it,
  `about: 'haunted-sheet'` by room and beat in the ledger as a mannequin is, so
  it is gone for everyone. The paper plays longer than its gusts, so it can be
  caught. One sheet at a time, and none of them a gift.
- **The paper is haunted**, in the ledger, the pocket, the asks and the copy, so
  that a plain sheet can come later under its own name; code that would hold any
  sheet says `sheet`. His word for something inside it craving to get out; it
  beat "restless", "magical", "uneasy" and "hungry". Entries told as `sheet` are
  renamed by migration 0007, which only the preview's world needs: the live one
  never had a sheet.
- **Jotting** is done with the pens a player has: strokes as quantised polylines
  under a cap, undo, clear. They stay in the browser until pinned.
- **Pinning**: `pin {room, strokes}`. The server checks that the room is a
  restroom nobody owns, that nothing hangs there, that the player holds a sheet
  and can pay.
- **Reserved cubles** leave the balance and stay on the drawing's own entry
  until its happening is made, which writes them off. What a player has reserved
  is the sum over their drawings with nothing made of them yet, so there is no
  second number to drift. Nothing in Part I writes them off: Part II's run does.
- **Receipts**: an entry of a thing a purchase changed — a find, a room, a
  mannequin, a sheet, a drawing — carries `{by, paid, at}`, and a find how many
  matches it gave. Still one entry to a thing, so the repository grows by things
  changed and never by moves. What a later purchase changed again has nothing
  left to undo, so its earlier receipt goes with it. A mannequin that comes back
  keeps the receipt it was lit under. Beats an append-only list of purchases,
  which grows without end. An entry written before receipts has none.
- **A deleted player's drawing goes from the wall** with its strokes and its
  reserved cubles, and the sheets and pens they took lie in the world again. The
  restroom may then be drawn in by somebody else, so a page tells drawings of
  one room apart by the moment they were pinned.
- **The strokes stay out of the public ledger**, which every page load and every
  build carries whole and git keeps for good. The ledger says that a restroom
  has a drawing; its strokes are asked of the Worker by whoever comes near.
- **Prices**: the pin is 999, the sheet 50 and a pen 5, all on the usual curve,
  which puts 50 up as 49. He asked for 20, then whether a thing this rare may be
  that cheap. A sheet blows into sight every 11 minutes of walking on floor 10
  and every 20 on the deepest, and lies there for half a minute, so 50 is half a
  day's gift: a thing to want, and one a player still has on them when it turns
  up. Beats 99, which whoever has gone home twice that day has not got, and 20,
  under which it costs what two trips home do.
- **"Nothing authored" gains its one exception**: a pinned drawing is what a
  player drew, kept as strokes and drawn by a procedure, never as an image.

### Paper and pens

- **A pen is a thing of its own beside a room's find**, with its own roll, its
  own `about: 'pen'` entry and its own list in the pocket. Beats a third kind of
  `find`: a room has one find, the welcome's room must hold a matchbox and a
  pen, and a new kind would change what lies in rooms today.
- **A pen lies where its kind is used**: ballpoints and pencils on desks,
  markers with them on lab benches and alone in the trays of whiteboards,
  crayons strewn where children play. One in seven of the rooms with a desk or a
  bench has one, and one in three of those with a whiteboard. Desks and benches
  stand on 2, 5, 11, 17, 23, 29, 34, 53 and 63, whiteboards on 26 and 63.
- **And, five times as rarely, on anything else a find is left on**, a sofa, a
  crate, a restroom's sinks: one in 35 of the rooms with such a thing, of any of
  the four kinds. A floor with a kind strewn about has that kind alone there,
  and on its bare floor too: crayons on 3, 9, 15, 21, 33 and 57, pencils on 7
  and 22. Elsewhere none lies on the bare floor, or every room of the cube would
  have the odds of a furnished one.
- **The first pen is a gift like the first matchbox**: each player's own, gone
  from the room for whoever has it, written in no public entry. It lies on the
  desk nearest to where a body falls onto floor 2 that the matchbox is not on,
  and across the desk from it where the floor has no other. Rooms for sale are
  passed over, so nobody buys the room with everybody's gift in it: on today's
  floor 2 that puts the pen in the room between the landing and the hole.
- **A pen is 5 cubles on the usual curve, and all four kinds are about as
  common**: over all 66 floors one pencil in 229 rooms, one crayon in 212, one
  ballpoint in 244 and one marker in 247, and one of any kind in 58. Most lie on
  things nobody writes at, where all four are as likely, so a floor's furniture
  hardly tips the balance; `pen-worth.test` holds it. Beats a price for each
  kind, by how rare it happens to be.
- **Floor 63 has whiteboards in 6% of its rooms and floor 26 in 9%**, where it
  was 24% and 1.5%: the first asked for too many, and on the second the chairs
  stood first and took the walls. Both floors are live, and some of their rooms
  change.
- **Nothing can be sold at a price of its own making**: `Payable` is every kind
  of ledger entry with a receipt, one table gives each its base price, and the
  server charges for a `Purchase` — what, on which floor, how many — or a named
  tax, never for a number. So a new thing to sell does not compile without its
  base, and rises with the floors by itself. A test has every entry but a pocket
  and an undoing carry a receipt. Beats a checklist, which one may not read.
- **There are four kinds of pen**: ballpoint, marker, pencil, crayon, "pen"
  staying the word for any of them, each with a build, a size, a line and an
  icon of its own; the gift stays the blue ballpoint. Every ink is as light as
  any other of its depth, so none is illegible on paper.
- **Where two inks cross, each channel keeps the darker**, so a drawing looks
  the same whatever order its strokes are drawn in.
- **A pen's ink is rolled from the room it was found in**; the gift's is
  ballpoint blue. A player picks among the pens they carry, so one drawing can
  have several inks.
- **Each stroke keeps its pen's kind and its ink's colour, not its pen's name**:
  a drawing hangs for good, and must not change with the law that makes pens.
  The server lets only what the player's own pens draw through. A stroke that
  names no kind is a ballpoint's, as those kept before there were kinds are.
- **Pens never run out, a sheet does**: the cap on strokes is what a sheet has
  room for, and the dialog says so.
- **Taking a sheet or a pen puts it in the pocket and opens nothing.** A line
  then says what is still missing, or how to draw. By the place for a drawing,
  the press opens the sheet with the pin's button.
- **{J} brings the sheet out wherever the player stands**, and on a phone a
  button beside the matches' does, for as long as they hold one; the inventory's
  own button stays. Beats the inventory alone, which nothing on screen leads to.
- **The inventory has two tabs, by what the things are for**: matchboxes, and
  drawing, which holds the sheet and the pens. A drawing takes both, so they are
  looked for together. His word, over one tab for each kind.
- **Each pen in it has a View**, as an empty matchbox has: the pen comes up from
  the pocket and goes through the same look as one just taken, and gives way to
  whatever else the hands are wanted for. A button and no key: {V} is for the
  box in the hands, and no pen stays in them.
- **In the code all four kinds are a `pen`**, and none of them is ever called
  just that: its `kind` is `ballpoint`, `pencil`, `marker` or `crayon`. A pen is
  what leaves a line, as in a plotter or a browser's pointer events. Beats
  `implement`, which reads as a verb, and `marker` and `stylus`, one a kind of
  its own and the other without ink. The ledger's entries say `pen` too, so
  another word has to come before the merge.

### In the hands

- **One act takes everything.** What lies for the taking is one union told apart
  by `as` (`matchbox`, `matches`, `pen`, `haunted-sheet`); the aim, the hand,
  the question to the world, the look before the eyes and the pocket are one
  path, and only the table of how long a thing is looked at, how it is held and
  what it sounds like goes by `as`. Beats an act for each, of which there would
  be four.
- **A pen is looked at as a matchbox is**: brought before the eyes, its cap
  pulled off by the left hand, its tip seen and the cap put back. A pencil and a
  crayon have none, and are turned over.
- **A sheet is brought up in both hands**, blank and with its own creases, bent
  while it moves.
- **On its back, in faint pencil, a nursery rhyme**: one of the three he kept,
  each hinting at another part of it. Which one belongs to the sheet, by the
  room and the beat it blew through, as its creases do, so whoever turns that
  sheet over reads the same. They beat two lines that told the player what to
  do, and a tale of a king, whose lines were too long to be a rhyme.
- **Whoever takes a sheet sees its back then and there**: it comes up, is turned
  over, stays so long enough to read two lines, is turned back and goes in the
  pocket, the body walking on meanwhile. Brought out again it comes up face
  first, and a button turns it over, so that nobody waits for a riddle they have
  read each time they want to draw.
- **It is turned about its middle from foot to head**, the hands staying low on
  its edges, and what is on the back is written to be read that way up.
- **The sheet in the hands is a board of the scene's**, as the pinned one is:
  its face with the ink on it and its back are two textures over the same bent
  strips. In the dark it keeps a light of its own, just enough to draw by.
- **Drawing is that same act held open.** The sheet comes out of the pocket, or
  stays up if it has just been taken, and is held square to the eye for as long
  as it is drawn on, the room around it still going on. The dialog has no
  backdrop and draws no paper: its canvases lie exactly over the sheet in the
  hands, which the walk puts where the page says its own is. The ink stays the
  page's own canvas, so a line keeps up with the pointer whatever the scene's
  frame rate, and one can draw where no hands are drawn, outdoors or in the
  middle of an act, on the page's own paper and desk. Beats drawing into the
  scene's texture with a pen in the hand after the pointer, which would lag by a
  frame and blur at the scene's resolution.
- **What is told over the walk is hushed while the sheet is out**: the dialog is
  see-through, so the floor's name, the hints and the map would show under the
  pens.
- **Accepted**: on a tall phone with its player's nose to a wall, the wall cuts
  the paper; and the ink is not lit by the room while it is the page's.
- **Up and down are one clock run forwards and back**, and so are turning over
  and turning back, so whatever the player changes their mind about goes on from
  where it is.
- **Pinning is an act like lighting a mannequin**, the two sharing how a hand
  reaches, touches until the world answers and comes back: the gaze turns to the
  place, the hands carry the sheet to the wall, a thumb goes to the tack, and
  the world's own board takes over from the sheet in the frame it answers. The
  dialog is gone from the press on, so what the world has against it is said
  where every other refusal is, the sheet back in the pocket with the drawing on
  it. Beats the sheet coming back before the eyes, for which the dialog would
  have to open by itself.
- **The player's own drawing hangs with no word from the server of what it is**:
  the page has it, and hands it to the wall for the pinning it was granted. A
  drawing asked for would leave the board blank for a moment after the hands let
  go.

## Part II, for the shelf

- `docs/cube-pinned/plan.md`. Each made happening is a folder of its own behind
  one registry, played only while the drawing it came from says it is alive.
  Taking one out is a change in the ledger, at once and with no deploy; its code
  goes at leisure. No branches.

## Team

- Lead: this session, and by now the only one: the interior, the jotter, the
  inventory's tabs and the four pens were subagents' branches, all merged.

## State

- **Built, wired and tested**: all of § "Design". Every gate but the whole vet
  has passed on the head that holds the sheet open in the walk.
- **Walked in a browser** by `pnpm rehearse:drawing`, from the first pen to a
  second player looking at the drawing, against a server of its own.
- **[vzakharov/vovazakharov.com#329](https://github.com/vzakharov/vovazakharov.com/pull/329)
  is a draft stacked on `claude/cube-keeping-8EhGS`**
  ([vzakharov/vovazakharov.com#327](https://github.com/vzakharov/vovazakharov.com/pull/327)),
  merged in whole at `6eca6e1e5e`. That one keeps a preview's player keys apart
  from the live ones: a preview of this branch without it deletes the live key
  on "Delete my data". Each of the three preview slots has a Worker of its own,
  and this branch holds the first.
- **A page that leads to the next sheet by a restroom**, private to him, reckons
  the sheets in the browser from this branch's own code: a change to when or
  where they blow, or to what stands in the rooms, has it built anew.
- **Left**: frames of all of it for the board, unpublished from here;
  `restroomsOf(rolled, n, count)` in place of the `32n` and `16n` that four
  tests and `restroom-cube.ts` each walk a floor's blocks by; one home for
  `wallAcross` and `wallsAround`; the vet; `/finalize` on his word.
- **The pens of the top floors, counted room by room**: none on floor 2 but the
  free one, 1 crayon on 3; 1 ballpoint, 3 pencils and 3 markers on 5; 84 pencils
  on 7, 1,458 crayons on 9; 7,489 ballpoints, 5,241 pencils and 4,944 markers on
  11; none on 4, 6, 8 and 10. The school holds one pen whatever its kinds, so it
  stays with crayons alone. That crayon costs 6,299,999 cubles.
- **Asked and not answered**: whether to fix, in a PR of its own, that the tag
  of the teleport tax hides the price of what is in reach while E still buys it.
- **Not taken from the `/five-percent` review**: keeping an unpinned drawing in
  the player's Drive. It is minutes of work between finding a sheet and pinning
  it, and the file it would go into is another branch's, still unmerged.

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
