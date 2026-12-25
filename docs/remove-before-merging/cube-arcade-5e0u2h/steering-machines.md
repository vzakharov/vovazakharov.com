# What the operator said of the machines, and what was made of it

Verbatim, each with the decision it led to, oldest first within a subject. The
language of the games has a file of its own, `steering-language.md`.

## The page, the cards, the links

> man that's so awesome. can you make it into its own minigame that can be
> played regardless of the cube?

Said of the page where a sentence is played. **Yes, and it goes before the
cube's machines**: `/arcade` stops being a wall to judge the generator by and
becomes a game to open and play, holding nothing of the cube. The bench becomes
that page, and the artifact is built from the same parts.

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

## Scores, seats, watching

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

## What a room on floor 10 costs

> I'm guessing (hoping) floor 10 would be quite popular, so let's recalibrate
> room prices so that new arrivees can't buy a floor there at just 99. we had an
> artifact for it but for some reason I can't seem to be able to open it rn

The artifact is [Cube price dials](https://claude.ai/artifact/Q6rTu2Dz134FjB2qhZjDzN).
The lead took that for an order and built 999 for floor 10. Vova:

> sorry, I had to say it was just a question. your suggestion is too much. let me
> play around and come back to you

> don't reset the artifact, let me play around

So the prices are as they were, 99 from floor 10 down, until Vova names a curve,
and nobody publishes over
[the dials](https://claude.ai/artifact/7Z3vAsVTvU6YP7L8MAEFFd) meanwhile.
What to weigh it by: a newcomer is given 400 cubles, no gift takes a balance past
400, and there is no way to pay for cubles yet, so a room over 400 is one nobody
can buy.

## Floor 10 and what it looks like

> which one is the arcades floor btw, how many arcades will we have across it?

Floor 10: 512 rooms a side, 262,144 rooms, and about one dead cabinet a room
today (sampled over 576 rooms). Aimed at: four a room, about a million.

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

## Lags as machines come into sight

> man that's so awesome. I feel like I'm getting short lags every time an arcade
> is loaded -- are they not doing it in a worker?

Half of it: the search for a game was in a worker, and all that followed was on
the page. Two things, measured in the cube's own profile:

- **The tune**, 200 to 500 ms at a time for each machine that came into earshot:
  by far the most of it. A composer in a worker makes the calls and the scores
  now (`compositions.ts`).
- **Making ready, the marquee and the first picture**, some 125 ms a machine. A
  painter in a worker does it, and the page puts up the last picture that came
  (`pictures.ts`), about 2 ms a machine.

The page still runs, paints and sounds the game somebody plays. Its first board
takes some 60 ms, once, at the press that puts the card away.

## Two players, and hands on the panel

On "bystanders will see and hear your actual game, a moment behind":

> how big of a deal would it be to introduce 2-player games? if too big, we can
> postpone this post-merge-to-main
>
> also: the player's "hands" should be on the buttons as we play

The hands are an order, with the cube's session. Two players is a question first:
of 3,968 machines drawn, 43 have a rival, about one in ninety, so a second seat
alone would mostly stand empty.

> let's not do multiplayer for now

So nothing is built towards a second seat. If he comes back to it: the presses
already carry a game between browsers, so the work is in the laws (more duels,
and games for two side by side), a second stick and seat, and the computer
taking over from whoever walks off.

## Versions of the language, and a table that starts empty

On the review's three suggestions
(https://github.com/vzakharov/vovazakharov.com/pull/331#pullrequestreview-6507309865).
On "Recorded scores can vanish":

> I think there are two issues here: a) old games become new games -- this isn't
> a problem per se, because we might have some mechanism to "load earlier game"
> (eg you can load any highscored game on a PC in your room -- not implemented
> yet of course); b) old games become unplayable due to language changes -- this
> needs to be solved by versioning; so any current games are versioned as 0.0;
> backward compatible changes become 0.1,0.2; non-backward compatible (ones where
> old language no longer works) change the major part. or some similar approach
> you'll find better fitting

On "Your browser searches for each machine's game itself":

> the time itself is not a problem as the machines show this in a way that makes
> sense (loading and stuff); what i don't understand though is what "your browser
> searches" means

On "Each machine's score table starts with eight made-up names":

> no; there should be no highscores in the beginning at all

What follows from it:

- **The language has a version, `0.0` today.** The minor part grows with what
  leaves every sentence said before the same game: new words, other odds, another
  critic. The major part grows when an old sentence plays otherwise or cannot be
  read. A test holds a fixed set of sentences to what they were, so nobody has to
  judge by eye which of the two a change is.
- **A recorded score keeps the version it was won under**, beside its sentence:
  that is all "load an earlier game" will need. The loading itself is for later,
  and is not built here.
- **No found games are shipped as a file.** The search stays where it is, behind
  the loading screen.
- **A machine's table holds only scores somebody won there**, and nothing until
  then. This takes the place of the third suggestion.

## A score carries its player's name

On "After that it only shows scores people really made":

> and the name is always the actual (dahnencoded) name of the player

The cube has one already: `shownId` says a player's public ID in three syllables
of [dahnencode](https://github.com/vzakharov/dahnencode), `mey-buzbof`, on the
board of a room they bought and in their account window. So:

- **A row keeps the player's public ID**, as a sold room does, and each page says
  it by `shownId`. The server writes it from who asks; a page sends no name.
- **Nobody signs with letters any more**: the machine asks whether to keep the
  score for its price, and one press answers.
- **In the cube the table is what is recorded and nothing else**, the same for
  everybody who looks. `/arcade` knows no player, so its one row is `YOU`.
- No score had been recorded on the preview when this was decided, so none is
  carried over.

## The search starts sooner, and is remembered

On "since you're fine with the wait, I'm leaving it as it is":

> I am; what we might want to do is start calculating whenever the browser finds
> an arcade in the player's vicinity
>
> btw is this cached?

It was kept for the length of one visit alone. So:

- **A search starts for every machine of the rooms around the player**, the
  nearest first, whichever way its glass faces. One whose room is left behind
  before its turn waits until somebody comes near again.
- **What was found is kept in the browser**, by the machine's number and the
  version of the language, so a machine once seen is on at once ever after.

## Racing, asked about again

> how big is it to fit here?

A question. The answer given: about as much as falling pieces and rivals
together, and better before the merge than after, since any new word deals the
machines' games anew. Not begun before his word.

### One at a time, from the nearest on

On "I'll start it for every machine in the rooms around you, nearest first":

> nearest first and no two at the same time -- we don't want to overload the CPU
> that much. so basically we go in order from the closest to the farthest, right?

So one critic searches, where there were two. A long search must not keep
whoever walks up to another machine waiting, so it is put aside where it stands
and goes on once nothing nearer is wanted. What was found on an earlier visit is
read by a worker of its own, which never searches.

## Accounts on /arcade

On "nobody is signed in there, so your best stays as YOU":

> can we use the same cloudflare machinery on arcade/ as we do in the game, in a
> DRY way?

Taken. `/arcade` gets the cube's account, purse and recorded scores, and no
second copy of any of them:

- **The page's end of the world is taken out of the cube's page** into slices
  below it: the link to the world, what tells it of a play, the recorded scores,
  the account window. Both pages stand on them.
- **`/arcade` becomes a page of the cube's app**, which inherits the arcade's:
  the arcade itself still knows no player and no server, and is handed whoever
  keeps its scores.
- **A game's table there is known by its sentence alone**, whichever machine of
  the row holds it or whoever types it in. A place on `/arcade` is nobody
  else's, as on the floors where players do not meet.
- `YOU` stays for whoever is not signed in.

## Going into a game inside a game

After playing one:

> hm, the transition from game to inner game is not superb; it shows
> instructions for the new game, which makes it feel as if you're lost; and
> there's no animation to show "going inside a new game"

Taken. Touching a door used to cut, within a frame, from the board to a whole
page of rules for a board nobody had seen yet, and cut the sound of going in off
as well. Now:

- **The glass goes into the very thing that was touched.** Time stops, the
  picture grows about that thing until it fills the glass, and the new board is
  what was seen in it, growing. Winning or losing in there is the same the other
  way about, back to the place it was entered from.
- **No page of rules.** The new board stands still and is seen, with a small
  window over it: what one is inside of, by picture and name, how to move where
  that is new, what to do. It comes up once for each game.
- **What one is inside of stays on the glass** as small pictures, one for each
  game further in.

While the passage was being built:

> can maybe the original instructions show the full nesting?

Taken: the card before the coin's game tells of every game inside it as well,
each under the picture of what it is inside of. So on the way in there is
nothing new to read, only a reminder.

## A score that never came up

> also, are highscores up? i raced [this one](/cube#igGsnKDCPfr-2JW3Ylg) again
> and again but never got to anything resembling high score logging

They are up, and the race never got there. It has three lives, a lost race takes
one and begins again without a word, and a won one goes on to the next; the
machine asks about a score only once the last life is gone, so after three lost
races, six minutes at the longest, and whoever gets up before that leaves the
score behind. So:

- **A round lost with lives to spare says so** on the glass, with how many are
  left.
- **Getting up with a score that has a place on the table asks about it first**,
  by the same question as at the end.

## What the privacy page says of a score

Asked whether the privacy page may say that a recorded score is public:

> okay -- but pseudonymous still (not trackable to google id)

Taken: the page says both, in a part of its own on the arcade.

Told that anyone can type a sentence on `/arcade` and put a score on a public
table for that game: "I don't understand". It was no question for him: every
sentence is a game with a table of its own, and stays so.

## The Cube board

> oh, btw, have we updated the board?

It had not been: his earlier "when building the board don't generate the
artifact itself" was read as said of the review board, and was said of the
Cube board, whose cards are files of this repo (`src/cube-board/`). So the
branch brings its own cards, and nobody here publishes the artifact.

## Who sees the scores on `/arcade`

> Shall I let everyone on /arcade see the high scores without signing in,
> before we merge?
>
> yes

So a table there shows every visitor what is kept on it, as the cube's does,
and signing in is only for adding a score.

## Six review comments on the finalized branch, and one on the squash message

> that's not needed

On the paragraph about links in his voice entry. Dropped.

> what relevance does "signed in or not" have here? we're just reading, no?

On the privacy page. Dropped there, and from the squash message.

> probably a controversial one, but: can we make `.test.` linguist-generated?

Done, the kits tests share included.

> "Log" sounds like so much more than this specific use

The type is `Replay` now.

> is this (no this specifically but all of the sound stuff) DRY vs our entire
> voicing machinery in the cube?

It was not: the speech was a second, cruder copy. What both need is an app of
its own, `sound`, below the cube and the arcade.

> does this belong here or in roll itself?

In roll itself, where it is now.

> A race is no genre of its own [...] is a polar bear

Reworded, in the PR's body too.
