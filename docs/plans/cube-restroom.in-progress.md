# The cube's restrooms, and what is pinned in them

Held by the lead session of `claude/cube-restroom-tomj6q` in carte-blanche mode
(`.claude/skills/carte-blanche/SKILL.md`). Part I ships to `main` on Vova's
word; Part II is shelved in `docs/cube-pinned/`.

**What he asked for and answered, verbatim, is
`docs/plans/cube-restroom/his-words.md`**; every new word of his that steers the
work is quoted there before any code changes.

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
  caught. A player holds as many as they like, and none of them is a gift.
- **The paper is haunted**, in the ledger, the pocket, the asks and the copy, so
  that a plain sheet can come later under its own name; code that would hold any
  sheet says `sheet`. His word for something inside it craving to get out; it
  beat "restless", "magical", "uneasy" and "hungry". Entries told as `sheet` are
  renamed by migration 0007, which only the preview's world needs: the live one
  never had a sheet.
- **Jotting** is done with the pens a player has: strokes as quantised polylines
  under a cap, undo, clear. They stay in the browser until pinned, by sheet, and
  are nowhere else: on another device the player's sheets are all blank. That is
  what the privacy page promises of them. Beats keeping them with what else a
  player's browser keeps and their Drive carries, which would have to change
  that promise.
- **Pinning**: `pin {room, sheet, strokes}`. The server checks that the room is
  a restroom nobody owns, that nothing hangs there, that the player holds that
  sheet and can pay.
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
- **A lipstick lies where one makes one's face up**: under one mirror in seven,
  and by the sinks of one restroom in seven. Mirrors stand on 5, 11, 12, 13, 26,
  37, 40, 43, 50, 53, 58 and 66; on 13, whose bathrooms he had in mind, that is
  one room in 12. A shelf that shallow takes a pen only along itself, which the
  tray of a whiteboard did already: laid any way at all, a third of those due
  under a mirror found no room there and were left out.
- **The hung basins of a restroom have a shelf over them**, plated as their
  pipes are, since a bowl has no flat top to put anything on. Beats lipsticks in
  the restrooms with a counter alone, a little over half of them.
- **A mirror's shelf is for pens and not for matchboxes**: letting a room's find
  lie there too would move those of twelve floors that are live.
- **And, five times as rarely, on anything else a find is left on**, a sofa, a
  crate, a bed: one in 35 of the rooms with such a thing, a lipstick once to six
  or so of each other kind, there being so many mirrors. A floor with a kind
  strewn about has that kind alone there, and on its bare floor too: crayons on
  3, 9, 15, 21, 33 and 57, pencils on 7 and 22. Elsewhere none lies on the bare
  floor, or every room of the cube would have the odds of a furnished one.
- **The first pen is a gift like the first matchbox**: each player's own, gone
  from the room for whoever has it, written in no public entry. It lies on the
  desk nearest to where a body falls onto floor 2 that the matchbox is not on,
  and across the desk from it where the floor has no other. Rooms for sale are
  passed over, so nobody buys the room with everybody's gift in it: on today's
  floor 2 that puts the pen in the room between the landing and the hole.
- **A pen is 5 cubles on the usual curve, and all five kinds are about as
  common**: over floors 7 to 66, one lipstick in 199 rooms, one pencil in 224,
  one crayon in 225, one ballpoint in 235 and one marker in 238, and one of any
  kind in 45. The shares of what is lost on other things are tuned until they
  come out even, and `pen-worth.test` holds it. Beats a price for each kind, by
  how rare it happens to be, and thinning the other four to keep the one in 58
  there was of any kind before the lipstick.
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
- **The taxes have a table of their own beside it**: what each takes the first
  time and the most it climbs to. The server names the tax and how many times it
  was paid lately, and the table alone makes a sum of that, so a new tax does
  not compile without its rate either. A trip home is the teleportation tax's
  first step, always, and no third tax: a row of its own would have to be kept
  equal to that step, and be shown under the same name.
- **There are five kinds of pen**: ballpoint, marker, pencil, crayon, lipstick,
  "pen" staying the word for any of them, each with a build, a size, a line and
  an icon of its own; the gift stays the blue ballpoint. A lipstick's line is
  the widest, a smear with soft sides and the stick's own streaks along it,
  hardly broken by the paper, where a crayon's is all grain.
- **Each kind has its own set of inks**, picked from by one roll: ballpoints are
  mostly blue and black, now and then red, seldom green, one in fifty violet;
  markers black, blue, red and green about evenly, one in twelve of some other
  colour; pencils graphite in four hardnesses more than half the time, else one
  of a box of twelve; crayons a box of 25, all as likely, a real yellow among
  them; lipsticks reds from coral to burgundy, plum, pinks and a nude, one in 35
  black. Beats a hue at random, by which every kind came in the same colours and
  none looked like a thing one knows.
- **An ink has to tell from the paper, not to be as light as the others**: every
  ink of every kind is held to a measured difference from the sheet, drawn
  slowly and fast, and to one from every other of its kind. Beats one lightness
  for all, which had no yellow in it.
- **Where two inks cross, each channel keeps the darker**, so a drawing looks
  the same whatever order its strokes are drawn in.
- **A pen's ink is rolled from the room it was found in**, by a roll of its own,
  so the sets can change and no pen moves for it; the gift's is ballpoint blue.
  A player picks among the pens they carry, so one drawing can have several
  inks.
- **Each stroke keeps its pen's kind and its ink's colour, not its pen's name**:
  a drawing hangs for good, and must not change with the law that makes pens.
  The server lets only what the player's own pens draw through. A stroke that
  names no kind is a ballpoint's, as those kept before there were kinds are.
- **Pens never run out, a sheet does**: the cap on strokes is what a sheet has
  room for, and the dialog says so.
- **Taking a sheet or a pen puts it in the pocket and opens nothing.** A line
  then says what is still missing, or how to draw. By the place for a drawing,
  the press opens the sheet with the pin's button.
- **The blank sheets a player holds are one pile, and each drawn on is one by
  itself**, the drawn ones first, in the order they were found. His word. A pile
  shows its top sheet and how many there are.
- **{J} brings a sheet out wherever the player stands**, and on a phone a button
  beside the matches' does, for as long as they hold one: the one that was out
  last, or the newest where one was found since. The inventory has a button by
  each pile. Beats the inventory alone, which nothing on screen leads to.
- **By the place for a drawing a sheet that is drawn on comes out**, if the
  player has one, since a blank one cannot be pinned.
- **With more than one sheet, a row of the piles stands over the pens**, and a
  press has another out: the one in the hands goes down first. The row is there
  for a single pile of blank ones too, or the first line drawn, which parts that
  sheet from its pile, would move the paper under the pen.
- **The inventory has two tabs, by what the things are for**: matchboxes, and
  drawing, which holds the sheet and the pens. A drawing takes both, so they are
  looked for together. His word, over one tab for each kind.
- **Each pen in it has a View**, as an empty matchbox has: the pen comes up from
  the pocket and goes through the same look as one just taken, and gives way to
  whatever else the hands are wanted for. A button and no key: {V} is for the
  box in the hands, and no pen stays in them.
- **In the code all five kinds are a `pen`**, and none of them is ever called
  just that: its `kind` is `ballpoint`, `pencil`, `marker`, `crayon` or
  `lipstick`. A pen is what leaves a line, as in a plotter or a browser's
  pointer events. Beats `implement`, which reads as a verb, and `marker` and
  `stylus`, one a kind of its own and the other without ink. The ledger's
  entries say `pen` too, so another word has to come before the merge.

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
  inventory's tabs, the pens and their inks were subagents' branches, all
  merged.

## State

- **Built, wired and tested**: all of § "Design". The whole vet passed on
  `35b0a599ce`, which has the five kinds of pen, their inks, any number of
  sheets and the taxes' table.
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
- **The board's group** has frames of all of it, below the groups that #327
  brought, and is unpublished from here.
- **The first preview slot is lent** to the session of #327, which gets his
  preview player back with a branch of its own there. Nothing is published to it
  from here until that session writes; then this branch goes up again.
- **Left**: `/finalize` on his word.
- **The pens of floors 2 to 11 are counted room by room** on a page private to
  him, "Pens on every floor", beside each deeper floor's odds. None lies on
  floor 2 but the free one; floor 3 has one, a crayon at 6,299,999 cubles, and
  would have one whatever its kinds, so it stays with crayons alone.
- **"Restrooms on every floor" is a third such page**: 14 floors have one to 512
  rooms, the nearest usually 21 rooms' walk away, and whoever wanders goes
  through about 440 before they come across one.
- **Asked and not answered**: whether to fix, in a PR of its own, that the tag
  of the teleport tax hides the price of what is in reach while E still buys it.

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
