# What Vova asked for and answered, verbatim

The plan built on it is `docs/plans/cube-restroom.in-progress.md`.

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

On how many sheets one may hold, with a screenshot of a second one refused:

> we must be able to hold as many sheets as we want; the ones we have are
> grouped if blank, separate if not

On how often one comes across a pen, told that a portal's door is in one room of
240, any pen in one of 58 with random surfaces and in one of 140 before them:

> let's chart all per-floor

> yeah i've got the feeling. not necessarily "too", but we'll need to play to
> understand. if we make pens endable, this becomes more reasonable

On whether each kind of pen is to have a set of colours of its own (ballpoints
mostly blue and black, now and then red or green; markers black, blue, red and
green, with a rare odd one; pencils mostly graphite, some coloured; crayons a
full box, yellow included) or stay any hue at all:

> yeah let's do this

With a picture of floor 13's mirror and the shelf under it:

> let's add lipstick!
