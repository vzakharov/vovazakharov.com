# The operator's words, continued

`operator-words.md` beside this file holds everything before.

On the preview with the dying scene in it, by a match, signed out:

> viewing now: "Sign in to take it" distracts; let it be the usual "take it",
> but once clicking it requires to sign in

The first death by a mannequin on a live server, on the preview:

> I got killed, can you believe it? 🙂 can you reset all the data on preview so I
> can try again? Also, let the bathroom finder find spots where the shower is
> reasonably far away (say within a half-minute's run), so we can watch the
> animations.

After more of it:

> played some more -- really cool, a few more notes: 1- I'm not sure how to put
> down the match, but I think it'd make sense for us to throw it away once we've
> set it on fire (and, when we are just lighting up -- for it to wear out in some
> reasonable time) 2- once we lit it, it disappears from the view quickly because
> it starts running right away, give it some time to flail in spot 3- when it
> starts attacking, we should not freeze in spot, we should be able to keep
> moving, if for a very short time (because from that point on it moves much
> faster than us) 4- the animation shouldn't go like "face closer, then retracts,
> then zooms to completion again" -- it should be a single motion, otherwise the
> jumpscare doesn't work. 5- for the bathroom finder, let's have it find a spot
> on another floor, but one where a portal to the bathroom is nearby -- this way
> we can watch the entire sequence of it running. Unless it's exorbitantly hard,
> of course.

With a screenshot of the sign-in dialog over a match:

> small one, but pressing Escape here opens the menu

After a hunt with two players on the preview:

> played with a friend. after eating the friend, the mannequin stayed in spot for
> a while and then disappeared, instead of walking to its original location

To the `world` session, on what a room is called:

> just curious, if we were to "dahnencode" room numbers too, what'd we get?

> imagine finding the "mother-fucker" room 🙂 or a room with the same name as you
> (bug-feature, remember?)
>
> but I don't like the numbers-here-words-there dichotomy. either this or that.
> also, "make that obvious" isn't exactly a value (neither an anti-value).

> let's make it an env switch so we don't have to scratch what we've built
> currently

> but words by default

To the same, on copying the preview's ledger to a branch once, as a test:

> what's the copy workflow? but yes you may

> hm, so do you want the preview slot to also save to repo?

And on that one copy being enough, its branch deleted after:

> ah, yes, that's fine

On the preview with the flailing in it, by a mannequin alight on floor 10:

> currently on preview, it runs around the portal and never enters it

> entered finally

> but the portal was open, or was it open to the wrong floor? in that case, I
> expect it to run at least somewhat here-there, not just in circle on spot

And how that one ended, his verdict on the attack as one motion:

> also, I went to the bathroom floor via another floor and lost track of it
> (apparently the portal switched or whatever), and then I heard steps, didn't
> figure out where it was and it lounged and I was scared shitless. Successs, I
> guess

On the finder's button counting down to its next room:

> what does "next one in..." means? can't it always find it?

To the `brain` session, on being killed from behind:

> if I'm standing with my back to it, I won't even see the jumpscare?

After more play, with the thrown match and the dashing on the preview:

> fuuuuck it's so scary (and fun) to play, I even find out new mechanics, like
> e.g. entering a door the mannequin circles but not enters (knowing that it's a
> portal), hence separating myself from it.
>
> BUT IT COMES BACK!
>
> then, for example, you run away but realize you're cornered.
>
> some suggestions:
>
> 1- the mannequin shouldn't reveal the portal it can't yet enter so overtly,
> let it run in the vicinity but never approaching intentionally (neither
> avoiding)
>
> 2- figured out a better death mechanics for those who disconnect: if you're
> still, the mannequin approaches you just enough to not lounge (and not reveal
> its face); in a way that any further movement makes you doomed. thus, if you
> disconnect, you just return with the mannequin standing in your vicinity.
>
> 3- let's introduce the 1-2-3-4 mechanics for matchboxes, i.e. matchbox is a
> "weapon". using same key to put down weapons as is usual for the industry
>
> 4- let's have macthbox and matches separate, i.e. you can find matchboxes with
> a different (usually small, 1-10) number of "ammo", and separately matches
> that you can fill (but not above the limit of 40 per matchboxes). Also let's
> paint matchboxes differently (in our signature procedural ways); thus you can
> "collect" matchboxes; later on we'll make some of them "rare", "legenadry",
> etc.
>
> implement 1-2 for now, send to preview, and then (without waiting for preview
> to finish) 3-4

> question: if I'm on the same floor as a hunter, but very far away, will it be
> going to me on the same floor, or seeking ways via portals?

(Answered: on foot up to 200 rooms' walk, past that by a portal, coming out of
the one nearest them where nobody watches it go in.)

> also a thought, for the board maybe: I love how what we created explores the
> topic of consequences. There are no monsters in the labyrinth (at least not
> currently) -- but you create ones with your actions.

> oh, one more question: if one hunter kills me, will others (if any) still be
> following me?

(Answered: no, one death answers for all that hunt; one still burning is not
hunting yet, and will come.)

> side question: on `main`, if I open the game, does "continue" return me to
> where I've finished?

(Answered: no, it only skips the waking and starts on the beach; the page's
address is what remembers.)

> > Every hunter already chasing you will stop at once, since one death clears
> > all debts
>
> let's change this; make them wander aimlessly until you're within their reach,
> e.g. on floor 6 or below (because they can't get to 5)

(They can get to 5 today, by the holes; told, and asked whether floors 1 to 5
are to be safe from them.)

> let's make matches more frequent: they're so hard to spot with naked eye that
> I guess I"m just missing most. Let's make it once in 16 or so

> another "btw", does deploying a new preview delete existing hunters?

(Answered: no, only a reset of the world does.)

> a small side one: let's mark purchased rooms on the map somehow

> anther small one: when cubles are spent, there should be some visual
> indication showing this as usually in games

> > Every hunter already chasing you will stop at once
>
> and (before we implement differently), what will they do next? just stop?
>
> side question, in "cheated_to" mode, does any of this work?

> btw, I just "died", and I don't think the game started, I just popped up in a random location (this is unrelated to cheated_to, I wasn't using it)

> btw, what will happen with already frozen "hunters" (assuming they freeze in spot but remain "beings") once the "keep chasing" deploy rolls out? do they start chasing?

> > a hunter now vanishes about six seconds after death
>
> hm, not sure what this means, but they were supposed to walk back to their original positions, no?

> yes, I was just confused by the word "vanishes"

> how far are we wrt the preview?

> will it include more frequent matches?

> nvm my earlier request about appearing amidst a floor after dying -- i just forgot I bought a room

> is other-hunters-keep-hunting-after-death deploy already live?

On rooms to go back to, on 23 December:

> somewhere along the way, let's add "your rooms" to the menu (with live rendered previews of the rooms), so you can switch between them.

> each switch to a room should cost something, suggest what you think is fair

> also, wdyt, do we need to log somewhere the number of "it"s chasing you?

> "sins to atone" lol

> btw, when it's a "sin", as opposed to say just picking a match, let the price tag show differently

To "yours show in brass, others' in pale grey", of bought rooms on the map:

> I somehow think green is a more fitting color

> hm, I did cheated_to, and I think I appeared right on the edge of the box, is that intended?

On a room of one's own as a refuge, on 23 December:

> two more changes wrt rooms:
>
> 1- make them border-highlighted the same way they are on the map (green-ish)
>
> 2- it's impossible to kill you in the room: the hunter stops in front of it and does nothing (even if you are close to it, its face is not revealed).
>
> 3- as you light a match, while it burns, the hunter doesn't approach you (PTSD). this way you can both exit the room (provide you have matches of course), and avoid being attacked by a real hunter if it approached

> (also let's refer to hunters as "avengers" from now on, it's more fitting right?)

On 24 December, after more play and the draft PR:

> > You thought they couldn't get above floor 6, but today they can, through the holes.
>
> hm, how do they grow? but no, I'd say we don't want them, neither to go through holes, nor to follow above floor 6

> > Can I add the exemption comment to src/cube/features/happenings/staging/index.ts?
>
> exemption from what?

> a few modifications:
>
> 1- matchboxes are way too frequent; let's make them at least twice less so. to make sure anyone has a matchbox, let's pre-seed the first, "welcome" one, at the first available surface on floor >1. It should have the cube logo, the words "welcome / your friends at cubeworks" (see if we can manage to make it fit), and one match inside. as floors below 6 (?) are non-multiplayer, this one matchbox's availability is not written anywhere in the ledger and instead just remembered as a player's property (or in another similar manner you might find fit)
>
> 2- let's make them also only appear on surfaces (not on the floor), unlike matches
>
> 3- matches cannot appear in groups
>
> 4- an empty matchbox doesn't attach itself to numeric keys; it still shows up in the inventory, but after ones that have matches
>
> 5- once a matchbox empties (after its last match is used), it is automatically replaced with the next non-empty one
>
> 6- the button for lighting a match (and generally, going forward, "firing"), should be different -- otherwise it's impossible to open doors with a lit match. I suggest space on the keyboard, and idk about mobile (not that anyone would play it on mobile given how much of a battery hog it is, but anyway)
>
> 7- once you pick up a matchbox, you must be able to continue moving (while the animation is playing), so that you can keep running away from an avenger. clicking a numeric key (to get a matchbox) in the meantime should quickly stop the animation and come into effect.
>
> 8- there should be a button for "viewing" the matchbox (think "view weapon" in games); the same animation should work when you click on an empty matchbox from inventory (but then switched to the pre-animation matchbox/weapon in hand)
>
> 9- avengers should not horde (whether on fire or extinguished): if one has picked a portal to go through, said portal should become unavailable for another one (until it's used). when following on the floor, they should not pick the same route to the player (bonus: it will allow them to "circle" you). when they try to avoid a match, make them move in different directions, (thus making it harder to choose an escape path when there's many of them)
>
> 10- for the finder, do you really need to pre-calculate all of it? won't just having a "find a room" button in the artifact itself, with an in-browser calculation, work (make sure it's either non-blocking or time-limited though)?
>
> ship improvements to preview as they arrive, don't wait for them all to be done before shipping.
>
> all in all, this is super-fun, and I get scared every time even when I know it's coming.
>
> P.S. oh, and "sins to atone" should be "sins to atone for", right? going forward, tell me if the copy I suggest in the game has to be improved, i'm not a native English speaker.

> oh; in inventory, each matchbox should show the count of matches inside

> oh, and let's get back to numeric room numbers

> oh, and there was this bug. could be that I'm seeing rooms that an avenger has
> seen?

(With a screenshot of the map: north of the rooms he had been in, a piece of
wall by itself with an orange doorway in it, and no room on either side.)

> oh, and let's introduce a "teleportation tax" (2x the price of moving to a
> different room) whenever a (signed-up) player arrives at a location they
> couldn't possible arrive at by normal walking/moving through holes/portal.
> I.e., if I click "back", or just enter a url I know or have bookmarked. If I
> don't have enough money, I can do that for free, so there should be no
> "prevention" mechanism

> > in plain words: a checker makes sure our code folders stay tidy. It wants the
> > file that decides where mannequins and showers are at a given moment moved
> > into a folder of its own. It can't move, because its neighbours use it and
> > separate folders there aren't allowed to use each other.
>
> I didn't ask in plain words. I came up with MASD so I know how it works :) who's
> using whom? if it's about that "just this part of this slice is used, move it
> out" -- then most likely the answer is yes, the rule has to be rethought. if
> it's another thing, let's think
>
> one more request: previews of rooms in the picker must show the view _out_ of
> the room, not inside it
>
> oh, and what currently happens if a buy a room at a moment a hunting avenger is
> within that room (say, it follows me, I stop at the far side of the room so it
> can't attack, it approaches within that room, I buy it)?

> > On your copy: "welcome / your friends at cubeworks" reads as an order to
> > welcome your friends
>
> I meant "your friends" as a signature, you know?
>
> > The tax will be 20 cubles from floor 10 down.
>
> hm, I'm not sure we want "from floor 10 down" (i.e. appreciation for top floors)
> to apply in this case, neither for traveling to said rooms, wdyt?

> > If you meant something else, tell me.
>
> no that's ok, didn't realize that. I think what we want to do is also show some
> counter the way they do with ammo in games (match symbol, X/Y for current
> matchbox/total)
>
> > that searches in your browser for 20 seconds at most.
>
> can artifacts use workers?
>
> > V is for viewing, since F already shows the frame rate.
>
> I don't mind putting F elsewhere if it's usually used for viewing -- although V
> for View does seem to make sense

Of the rooms in the picker:

> let's also show a small minimap with the room centered at each room

> btw I think the "teleportation tax" and "price to go to the room" can be
> expressed as just the teleportation tax, halved if the destination is your room?

Of the first frame of the maps in the picker, 84 pixels a side:

> these maps are way too large -- should be half in size, and the scale should be
> even less than the rightmost one; also ofc the known rooms around should be
> visible as usual (I'm assuming there's just none in this preview)

> btw, on the map, let's make the rooms bordered green not filled green, otherwise
> it looks a bit too screamy

> lest I forget: let's add a scale indicator to the (big) map like they do on
> usual maps; it shows a 1 cm-ish length and undersigns it with the time it takes
> to traverse such a distance (in a straight line), using the appropriate unit
> (minutes/hours/days/weeks/months/years, exponential notation for the last one if
> too large)
>
> (I thought using distances instead of times, but that would confuse because
> there are "real" distances and "player-sized" distances)

Of a picture of the corner map with two of one's own rooms side by side, each in
an outline of its own:

> several adjacent rooms should coalesce into one bordered area

> is the new finder artifact live?

Of a frame of the walk with a box in the hands and eight in the top row:

> idk if this is being fixed already, but here the top row doesn't show match
> count
