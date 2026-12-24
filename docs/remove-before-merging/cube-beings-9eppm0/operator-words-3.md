# The operator's words, 24 December on

Continues `operator-words-2.md`, verbatim and in order.

> oh, let's make death cost too. "Resurrection tax". How much would be a fare
> price?

Answered: 50, on every floor. A match, the sin and the death then come to 100,
a day's gift, and the room that would have saved one costs 99. It has to be
above the teleportation tax, or dying is the cheapest way home.

To the welcome session, on one tax for arrivals and trips:

> just to be clear, I didn't mean any functional changes, just the
> implementation detail: basically going to your room is teleporting too, so we
> can use the asme mechanics for pricing it (halved)

So a trip out of the menu still answers "short" to one who cannot pay it. He
also picked the first of the six welcome labels there.

> btw, let's make "sign up bonus" 400 not 100, and the max 400 not 500 too, so
> that (a) you have more money to play around with once you sign up (buy a room,
> lit up a couple poor souls), while (b) it's not enough to buy you a room on
> floor 9 (477) without ever topping up with real money.

> let's not use exponential notation after all. E.g. on floor 65 the smallest
> scale is 100,000,000,000 -- which is readable (on 66 it would be twice as
> large if I understand correctly) (use the decimal separators though)

## 24 December, what a matchbox costs

> do matchboxes cost the same as matches? should be proportionally (to their
> probability) higher

> add matchbox price to the price dials artifact pls

## 24 December, every avenger burnt its own way

With a picture of two avengers side by side, burnt alike to the last patch:

> let's make the charring randomized, so they dno't look all the same

## 24 December, where the counter stands

With the desktop frame, the counter above the map:

> let's put the"ammo" on bottom left instead, otherwise too much vertical space
> is taken

## 24 December, a page that would not load

With Next's own "This page couldn’t load" on the preview, and a console telling
of a worker's script and a stylesheet the server no longer has:

> at some point -- not really sure which one (once happened while viewing rooms,
> not it happned while I was away)

> maybe just preview updated

It had: both files the console names went with the build before.

> small one: when "viewing the matchbox", no need to open it

## 24 December, no door twice

> can mannequins on fire use the same portal twice? I'd rather them not

> same for those who already killed a player

> when I say "same", I mean same door, regardless of where it leads

And to the count of doors used again at any time before the water:

> just to be clear, I didn't mean not using the same portal door _at all_, just
> not in a row

## 24 December, "your rooms" as a list of saved games

> also: with 12 rooms bought, the rendering of all is visibly laggy. I suggest a
> list with fixed images on the left, hovering on any shows its bigger preview
> on the right, moving as they do now. Imagine a "load saved game" dialogue from
> a usual game

## 24 December, how a box is looked at

Of a frame of the box held shut before the eyes:

> will the hand move/rotate it slightly hereto-thereto, for a more interesting
> view animation?

## 24 December, nothing shown before everything is there

> small one, but: when you open the page (say you're in your room), the
> surroundings are rendered before avengers (waiting "at the door") or "your
> room" green border are, so it's empty first, and then they appear on top. If
> it's easy to fix, I'd add a loading screen that doesn't show anything until
> everything is ready

To the line over the dark while a page loads:

> "Taking your bearings"? I'd go with a simple "Loading"; the humor in the game
> should be subtler than just "here's a funny wording for a usual task". (Cf.
> "Some doors are more equal than the others")

## 24 December, keys drawn as keys

Of a frame of the hint "Press Space to light a match, V to look at the box, [2]
to put it away":

> btw -- here 2 is shown as a key (which I think helps), while the others (Space
> and V) are just inline

## 24 December, a camera on one's rooms

On the live picture out of a room, a figure drawn by the far wall of the room in
front of it, looking back:

> let's try (currently under a flag, to be able to revert) show the rooms from
> the outside, as if shot from this point, with a slightly wider angle? imagine
> a cctv placed there. this will allow us to see both the room itself and its
> surroundings, in a way. having a "rec" label and slight artefacts (as in
> actual cctv footage) is a bonus.
>
> actually placing a camera in the spot where it is "shooting" from is a double
> bonus.
>
> (any purchased rooms are bound to have an empty room in front of them, if I
> understand correctly, so picking a place for the camera should be
> deterministically simple -- might be mistaken though)

To "there's always a neighbour in front of it, even if you own that one too":

> "coalesced" rooms should count as one room in terms of savings/returnings-to

> another idea re. avoiding packs of avengers: no two avengers can be in your
> line of sight at once. At any given moment, we figure out which rooms I can
> see; if there are several avengers in any of them, the closest one continues
> as usual while others calculate the path to the closest (in the walking sense,
> not crow-flies sense) room to me that is out of my sight (this can be behind a
> wall, behind a door, etc.)
>
> what I hope this would lead to: after loading in my room, I only see one
> avenger, others are hidden. As I scare the first one away with a match, I
> start running, but others are around the corner, behind the door, god knows
> where.
>
> but I might be missing some edge (or even non-edge) cases. wdyt?

To a frame of the camera's footage, stamped "2026-12-24 07:14:38":

> no real dates pls, better yet no dates (until we've figured out how time works
> in this weird world)

To the picture of two adjoining rooms on floor 33, a green line between them:

> here the borders seem to be indicating two adjacent rooms -- if that's the
> case, the borders should coalesce the same way they do on the map (I wonder if
> this can be DRY too)

To the word that his avenger idea is being built:

> can we build an artifact testing this idea on some real level map(s)?

While the page to try them on was being built:

> one case to consider: if you stay on a T-shaped crossroad, it _should_ be possible for them to stay on each side of you (as long as you don't see the other two when you look at one)

And right after:

> i.e. hiding shouldn't prevent circling

To the answer "they circle as before, one to a side, and only those left without
a side of their own hide":

> I don't think we should hardcode this though. "Walking to the closest square
> that's not occupied and not in the player's line of sight" seemingly works
> here. might be mistaken

On the page to try them on, of a picture where what the player sees is lit on
all sides of them:

> seems like your "sight" works backwards too -- it shouldn't

Of a picture of the old rule, taken to compare, where four crowd into one room:

> this does not seem to be the closest room -- remember, we're measuring walking
> distance, not crow-flies one

Of the picture of the rule at its work, five about a room of theirs, one coming
from the west and three waiting north, east and south:

> without knowing context, this seems to be the best example so far

Of the same picture of the old rule, with its four in one room:

> also, re this, they shouldn't all aim for the _same_ hidden room -- if one is
> taken by one, another should take another

Of a picture of the Hide and seek page, seven of them in a line behind the one
that comes, their ways parting only at the end:

> if you look here, you see that they are still following the same-ish path,
> diverging only closer to the endpoint. Is there a way to make it so no one can
> cross another's currently calculated path (as a switch for now, because idk if
> it will work)

Of the same page, where the room it starts in is his and open on two sides:

> also, a small one but still: owned rooms can't be located like this, they need
> to be closed on three sides (with no doors inside, too); ofc we can reproduce a
> "user logged on" mechanics even when they logged on other to their own room, but
> a checkbox to switch on off would help

Of the Hide and seek page:

> once done can you publish the minigame at its own subroute? it's hella fun to
> play (perhaps with a subsession to not get distracted from main work, if any)

Of a picture of himself at a portal on that page:

> let's make reaching the portal count as a "win" for the minigame

Of the same game, a minute later:

> and make matches limited (configurably)

Playing it on, two questions, answered in chat (any floor with portals would do;
a click whose release the browser's menu swallows, for which one plain click):

> have you counted only the said bunch of floors in the minigame, or can we
> hypothetically use one of them?

> also I clicked something, and now my mouse works as the direction setter, how
> do I turn it off?

To "Any floor from 6 to 66 will work", in place of the win:

> okay, then no "win for portal", you just teleport to wherever the portal leads
> (I understand this is all calculable from the browser?)

Of a picture of floor 8, begun in room #6,517, with two free rooms next to his
circled in green, the one west of him and the one south of him, behind the red
one:

> I don't understand why in this configuration no one when to be here and there
> (green circles) They are not in my sight, and they are unoccupied (btw it would
> help if _current_ room number showed somewhere, so I could share it with you for
> simulations; probably you could even "record" the entire path somehow so you
> could replay it entirely)

On the portals, once they led somewhere on that page:

> do portals work the same exact way as they do in the game for that timestamp?

> also didn't quite underestand "The avengers come after you through portals of their own"

Of a picture of that page's map, the box in its corner covering two rooms:

> the legend part could be smaller

Of the words in that box:

> not quite understand what "x coming, y waiting" means; looked like all were
> coming

Told that they mostly come through his portal, one at a time:

> also, is it intended that they do not go through the same portal as me? i don't
> think i ever requested this

Of a picture of the small game with nobody near him:

> what do the light purple (or whatever that color's called) squares represent?

On being told that he had asked for one portal to be one avenger's at a time:

> hmm, I asked that they do not go through the same portal two times in a row;
> where exactly did I request for them not to use ones _I_ went through?

Of the small game's first line, "A real floor of the game from above, and the
server's own avengers":

> "the server's own avengers" means these actually come from cloudflare, not
> calculated here in the browser?

Having played the small game at its own address:

> let's make always-running in the minigame

With a round of the small game copied as text, and a picture of its end: four
hide around him at a crossroad, one hunts from the north, the room to the south
is free. He has drawn a way there in green, from the one that hides to the
north-west, round the outside:

> why did none of them go here?

While I was measuring his round:

> I suspect the reason might be that it needs to path through the light-red
> square, and it says "One that hides, going from one hiding place to the next
> as you move: the nearest free room you can’t see into together with another of
> them"
>
> but I didn't mean that I shouldn't be able to see them at all, I meant that
> they should end up in a place that I don't see

On "They now look 40 rooms out, which is about two minutes of their walking":

> how far ahead do they look in the game?

On "Always running is on the preview now", with the page's address:

> keep updating the artifact too though. they're DRY are they?

With a picture from the preview: he stands in his own room, an avenger outside,
nothing in his hand, and the hint reads "Press Space to light a match, V to look
at the box, 1 to put it away":

> now and then (not always) this shows even when there's no matchbox in my hand
> (pressing said buttons does nothing in this case)

With a picture of the shut box held up before the eyes, and a line drawn over
it in green: down the front of the box, an arrowhead at either end, the ends
going round behind its upper and its lower edge:

> let's make the "view box" animation simpler: slightly here-there (not an
> "eight")

While that was on its way:

> one more thing: when you light up a mannequin, it seems you are looking
> diagonally down, is that so, if yes then why/

On my answer that the eyes are turned to the flame at its chest, and my offer to
have them go only half as far down and come up to its face once it catches:

> I don't see a reason for dipping at all? it's like, you can light a match
> while holding it in front of you? or at least make the dip much subtler (let's
> try say 10%)
>
> also, now came across a weird bug, too bad I didn't record it:
>
> 1- logged on to my "big" room (I bought four rooms around
> `qwGKe5zhIgx3BX5EUzBd3GgoYH4AAw`), the mannequin was standing there, waiting
>
> 2- I tried moving here-there while inside my space, it started walking towards
> me (inside the room), and stopped in one spot (without attacking)
>
> 3- as I exited my space, it attacked
>
> 3 is understandable, but 2 is a bug.

While those two were being built:

> btw:
>
> 1- can avengers not enter only the room of their avengee, or any purchased
> room?
>
> 2- do you think "avengers" is a fitting term? I know it must be too late to
> ask at this point, but I can't keep myself from the Marvel analogy

On the four questions that waited for him. "In the small game, avengers never
cross each other's way. Should the real game do the same?":

> yep, it worked nicely

"Show me those I can't see", on by default in the small game, which I would have
turned off for new players:

> let it be on

The CCTV view of the rooms, or the view out of the room again:

> yeah, super-nice, you can make it always on and ditch the env

The branch `ledger-preview`, which GitHub does not let me delete:

> i don't mind its being there

And, on "revenant" as the exact word for an avenger:

> how big a blast radius will it be to change avengers to revenants across the
> codebase?

On my saying that they walk through his own rooms while he is out, and that I
would keep it so, "otherwise any friend's room would be a free shelter":

> the second part yes, but I don't understand why they have to be allowed to
> walk inside mine at all
