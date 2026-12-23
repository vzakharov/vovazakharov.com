# The operator's words

What the cube's beings were asked for in, and every steer since, verbatim, each
with what was made of it. The plan is `docs/plans/cube-beings.in-progress.md`.

## The brief, verbatim

> (but Opus, not Fable -- Fable isn't on 5.6 yet), most of it preparatory for
> the "main event"
>
> 1- shower happenings on the bathroom floor (13 -- it's bathroom right?)
>
> 2- holdable inventory for logged in users
>
> 3- one item, a matchbox with 100 matches, found rarely in crates and other
> such relevant places (see which ones fit)
>
> 4- the items are seeded like happenings, but they disappear from where they
> were stored once taken (hence this is the first "player changes the world"
> thing we're going to have)
>
> 5- cubles become /100 their current value (i.e. 100 cubles = 1 usd, roughly)
>
> 6- a logged in user gets 100 cubles at every first showup on a day, summing up
> to max. 500 total
>
> 7- taking a matchbox costs 10 cubles on lower floors (beneath the same
> threshold where we have fixed room cost), more on higher ones. The "top floor
> stuff more expensive" appreciation mechanic should be abstracted/DRY-ed out.
>
> 8- riding along, the lowest price of a room falls to 100 cubles (instead of
> 5=500 currently), but not on the same floor as now, but where the original
> formula would make it 100.
>
> 9- the player can die: "dying" brings you to the beginning of the game (from
> the starting sequence), OR your closest purchased room, if any.
>
> now, the main event:
>
> the player can light up a manequin with a match, incurring a fine for this
> (but the game must check whether their balance is enough, so it's not
> "post-fine" but "pre-fine", so to speak). The fine amount is to be discussed,
> but I imagine something like several tens on lower floors, appreciated
> respectively.
>
> The lighting-up mechanic should be simple: you see the match, make a
> scratching motion on a matchbox (the fact that you have never actually picked
> up a matchbox being an intentional bug-feature).
>
> The manequin starts burning. Not graphically, I imagine an almost
> papier-mache-like, discretely-colored flame props on its upper part, not
> smoothly running but, again, cartoon-like.
>
> It starts screaming (using our existing voicing mechanics) and flailing its
> hands in the air, as it starts running (with the same speed as the player).
> Running is animated (the animation should also be applied to other players'
> running in multiplayer, which I think is now not, but just faster walking).
>
> It runs as follows: randomly (but not like Brown's motion) if no open portal
> is around, to the portal if there is one. The player can follow it (which is
> part of why one would want to do that at all). Once across the portal, it
> repeats, and so on, until it finds floor 13, and the shower happening, under
> which it stands and extinguishes.
>
> The game must trace several jumps ahead, but not overdoing it, aiming to get
> either to 13 directly, or to any floor whose difference with 13 is divisible
> by 7 (cf. jumping probabilities).
>
> Once this is done, it starts following the player, its upper part
> non-graphically burnt, at slightly-higher-than-walking speed, until it reaches
> and kills him. Likewise, it can project several portal jumps ahead, in the
> same fashion.
>
> The player being offline doesn't stop them from being chased this way: the
> being's motions (I suggest reclassifying happenings as "beings" once they
> become part such, more active, part of the game) are tracked on the server, or
> rather in a Durable Object, so nothing can stop it (at least for now). Once
> the player is killed, it returns to its original position as a manequin, and
> stays there. Its charring doesn't stay (so we don't have to remember this).
>
> The killing should be scary, with a frightening face appearing on the
> mannequin's face (which was blank throughout) just moments before it contacts
> the player.
>
> If the player is offline at the moment of killing, the first thing they see
> when they "return" is the dying sequence -- so they can't just sit out the
> jumpscare.
>
> The mannequin being turned into a being is the second thing (besides the
> matches) that change the state of the world. Both have to go through the flow
> we discussed: first in cloudflare, synced to repo during the nightly.
>
> Movements etc. of the being should be DRY compared to how we track movements
> of the player.

## Questions asked, and what is built until he answers

1. **Where the showers are**: the bathroom stood on 43 and the attic on 13 when
   this run began. Answered: on 13 (below).
2. **Fine**: 50 cubles from floor 10 down, appreciating as rooms do.
3. **The day's gift**: asked as a lifetime total of 500, answered otherwise
   (below).
4. **Browser wallets are dropped**, balances and rooms move to the server, and
   `cube.giveCubles()` answers only on the preview Worker.
5. **The "bug-feature"**: the match is in the right hand and the box simply
   appears in the left. Asked with "a matchbox with matches left"; answered
   below.

He never saw the first asking, which went out in the middle of a turn: what he
is to answer goes at a turn's end.

On the money, the wallets and the matches:

> > The 500 cubles of daily gifts is a lifetime total per account, not a cap
> > that refills as you spend
>
> not sure I understand, but I think the mechanics is pretty simple: every new
> logon on a day, if balance <= 400, balance = balance+100. am I missing smth?

> > Wallets kept in the browser go away. Balances and rooms move to the server,
>
> yes; to the server and, on sync, to the repo. The
> taking-it-from-repo-or-if-overriden-by-server (for any thing held in both)
> part should be DRY

> > you need a real matchbox with matches left
>
> no need for "matches left" -- the matchbox is closed after all

Then, on being told what was made of it:

> > There are plenty of rooms down there, so I see no harm unless you do.
>
> yeah, this is, in a way, to encourage building and "expanding" your rooms
> (buying adjacent ones etc.).
>
> we can introduce something like "no more than 15 replenishments a month), so a
> person who's been playing for two weeks straight is encouraged to top-up for
> real this time

> > under each player's anonymous ID
>
> "pseudonymous", if I remember correctly; your predecessors were quite set on
> not calling them anonymous :)

> > Matches: there's no count anywhere
>
> hm; not, not really. you pick a match, you have exactly one match. You pick
> 100, you have 100. Every time you spend it, it depletes. (Later on we'll add
> more "spending" mechanics, the most obvious being providing light for a short
> time in a dark room)

To the `hands` session, first on whether a matchbox lies in view or is hidden in
what it is found in, then on what is in it:

> hmmm, I wonder if we want the match to be visible from the outside. there are
> arguments both pro and con. If visible, it can hypothetically lie on any
> surface, not just crates

> > and nobody has to open 190 crates
>
> well that's part of the "fun". But maybe you're right, at least to start with
>
> when taking the matchbox, the player should open it and see just one match
> inside. From then on (whenever a player has a matchbox), they will be seeing a
> single match instead of the matchbox, wherever the matchbox would be seen
> otherwise/for others

And on how a match is taken out and lit:

> how do you envision the "taking the match out" mechanics to work? also, there
> should be a clear (but unobtrusive) indication of the "price" somewhere

> no, I think we should have an inventory of sorts. You open it, pick the match,
> it appears in your hands. You can always light it up (it will slightly light
> up a dark room, too); but if you're in the vicinity of a mannequin, a price
> tag appears.

Then, there too, once he had seen it:

> let's see what using psychological pricing for all amounts would look like

> "Press E to set on fire" (no "the mannequin") should be a single action --
> there's no "now we strike, then we set on fire". So basically, if no mannequin
> in vicinity, it's just light up, no fine; if in vicinity, it's set on fire +
> fine. The setting-on fire sequence freezes the player in spot, so you can't
> light it up and run away

> Let's not say "Fine" but "Arson": every price tag should mention what it's for

So prices end in nines from 10 cubles up (99 a room, 49 a mannequin, 1 a match),
one press strikes the match and sets the mannequin on fire, and the tag reads
"Arson".

Later, there still:

> "Arson" or "Immolate", wdyt?

On the fine, asked whether 50 is right:

> let's artefact this with some dials; same for room price (all in one artefact)

The page is https://claude.ai/artifact/Q6rTu2Dz134FjB2qhZjDzN, its source
`docs/remove-before-merging/cube-beings-9eppm0/price-dials.artifact.html`. Its
answer:

> match: 1 (I forgot I planned a full matchbox first), the rest checks out
> nicely I think

So a find costs 1 cuble on the deep floors and not 10, that having been a
hundred matches' price; rooms and the fine stay as built, all three on the whole
of the one curve, though a fine on half the rise was recommended to him.

So:

- **The gift**: at the first logon of a UTC day, 100 cubles to a balance of 400
  or less, 15 times in any 30 days. Any 30 days and not a calendar month, or
  somebody who starts on the 20th plays four weeks on gifts.
- **Matches are counted, the box is not looked into**: what a player carries is
  so many of a thing, matches being the one thing there is; striking one spends
  it, wherever that is. The count stands in the inventory.
- **A find is one match.** The first a player takes is a matchbox, opened in the
  hand on a single match, and the box is theirs from then on; to whoever has a
  box, every other lies as a single match. So the box is carried beside the
  matches (`carries: { matchbox: 1, match: 3 }`) and never spent, and what
  somebody else sees lying there is still a matchbox.
- **One ledger**: everything held in both places is one kind of entry, overlaid
  one way (§ "Design").
- **A public ID is pseudonymous, never "anonymous"**, in the copy, the privacy
  policy and here: anonymous is only what is left once a player deletes their
  key.

To the `sound` session, on hearing the first takes of the scream:

> I want less high-pitched sounds; shift the formants too respectively, so it
> sounds uncannier

> actually give me a few options, without the ambience, just the scream itself,
> so I can pick from

Then, over the options he was sent:

> I like man + to throats, and the vowels sound more "o" than "a", so it sounds
> more like oy / yoyoyo

> is there any way to generate it all randomly/procedurally (with rollWith),
> without "prerecording"?

> no, I meant _yours_ sounded more "o" than "a"

> no, this is all getty pretty weird. I'm looking for primal, painful screams, if
> uncanny

> the first is the best, and ideally if it's procedural, so no two screams sound
> the same

And of the last one:

> yeah that's perfect

So the scream is settled: a gasp and one held cry that tears and breaks, with no
syllables, every one rolled anew from the mannequin, when it was lit and the
turn, in a throat that stays the mannequin's own. He has judged it dry, not yet
in the scene.

Then, there too, on what he remembered of an older build:

> btw... unrelated but.. at some point, we created a lot of "soundscapes" with
> babies crying, women wailing, etc. (just as background sounds); I never saw it
> in implementation -- was it just lost.

And, told that the calling, laughing, humming and number-reading voices are in
the live code with nothing that plays them, and that no crying or wailing was
found anywhere:

> let's place them on the ringing-phone happenings (you pick up the phone, hear
> this on the other side). they are not pre-rendered are they? we can come up
> with like a big-ish catalogue of what can be uttered?
>
> no need for new sounds besides those already implemented

To the `looks` session, on the run, twice, the second time with a photo of a
runner's high knees:

> I'm looking for a less anatomical kind of running, more minecraft-y one, you
> know?

> let's make the run more like this ("с высоким подниманием бедра")

And on the face:

> no smiling, it makes it look cheap

> the opened mouth is good, suggest its approaching the camera (face), zooming
> maximally

To the `world` session, on the signs of rooms:

> let's drastically decrease the sizes of plagues. One has to come close to even
> be able to read what's on them (this is pre-existing but still), and when sold
> they should say "property of <public hash>", and bordered in grey

On how that hash is spelled, "a question for the lead, perhaps", which `world`
answered:

> oh, speaking of fruvfruv 🙂 ages ago, I had this
> [little fun, pointless project](https://github.com/vzakharov/dahnencode)
>
> what would it take for us to have hashes used this way (without importing the
> package ofc, just implementing it inside)

> > One decision for you: your README's own example is mother-fucker, and here a
> > player would keep such a name for good, on a plaque everyone can see. I'd
> > skip a short list of rude syllables, but leaving them in is also a legitimate
> > choice.
>
> don't be that guy :)
>
> > Uniqueness: two words give 16 trillion names.
>
> what about 3+6 (mey-buzbof)?

And on numbering rooms:

> btw, while we're at it, let's number each room, so we can say "room #...,
> property of ..." (or for sale if not anyones), and it should follow the rule of
> rooms close to each other having closer numbers (to the feasible degree). is
> there any numbering system that would allow that?

> > Where it falls short: some neighbours will have very different numbers.
>
> unrelated but: isn't it also somehow correlating with our "most one door at a
> cross" principle, hence giving a clue when you meet two such rooms?

So a room's number is its place on a Hilbert curve through its floor, and a jump
in the numbers does mark a big cross.

Asked whether every room should then get a number, on a small plate where it has
no sign, his "yes" was read as every room and the plates were built; on seeing
them:

> why do we need the upper plaque?

> I must've misexplained: we do NOT want numbers/plaques on non-sellable rooms

So a number stands on a sale sign alone, for sale or sold, and in the offer.

On floors 13 and 43, with the board's grid of floors attached:

> 13/43: so this cube board part is outdated?

> was there any reasoning for swapping them?

> I feel like floor 13 would make more sense here, symbolically so to speak, you
> know?

The attic on 13 had been his own pick in the portals' PR, #290 («where what is a
pity to throw away is carried, over every house on the street»), the bathroom
going to 43 for want of its place. So the two trade back: the **bathroom is
13**, the attic 43, the garage stays on 7. The floors a multiple of 7 away are
then 6, 20, 27, 34, 41, 48, 55, 62 — 6 being the first floor with portals, where
random jumping gathers most, so a mannequin lit near the top is one likely jump
from its shower with a player still behind it.

To the lead, on being told that two cards of the cube board had been brought up
to date:

> put the interesting stuff on the board

Then, with the names and the phone both on it:

> let's have some of the phones pronounce (in context) our "dahnencoded" name

On the preview, before he had found a match:

> no immolation on preview yet?

> btw, once there is, if you can bruteforce it, give me a link where I can find
> both a matchbox and a mannequin in a vicinity so I don't have to go around
> looking. Also: any way to get cubles? :)

> also: are my mutations of the world permanent?

Told that mannequins come and go, so that a link is good for some minutes only:

> I thought they re-appear in more or less the same spots, no?

Told that the preview was up with the dying scene in it:

> lol sounds fun. do you record them, can you keep them as releases or smth?

Told that this had been taken for a wish and was being built, a mannequin coming
back to the same place:

> mate, no. and I never asked to do that

So a room is rolled afresh every ten minutes, as it was.
