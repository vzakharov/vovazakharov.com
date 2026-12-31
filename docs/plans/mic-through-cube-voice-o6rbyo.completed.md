# Players talk in signs, and in the cube's mouth

Hold a key and talk. A small comic book bubble over your head writes what your
mouth does in signs, and everyone near sees it. They hear it too, unless they
have muted you, and what they hear is the cube's mouth rather than yours. The
page listens to the mic and works out what your mouth is doing: eleven numbers,
a hundred times a second. The signs are cut from those on your own page, and the
numbers themselves leave it only while somebody near hears you.

It is the plain version A of the listening page: no pull towards the cube's
vowels, no floor accents, your own pitch.

## What is known, and what is not

Measured on one speaker, one 22-second clip, on the cloud container's CPU:

- **Listening live is fast enough here.** Ten milliseconds of speech take 0.9 ms
  to measure, and one in a hundred takes 2.2 ms.
- **Live sounds nearly like the version you approved**, 1.2 dB apart. For scale,
  your recording is 2.7 dB from that version, and a 70% pull is 2.1 dB from it.
- **The signs can be cut live.** Settled 50 ms late, 97% of the sound gets the
  sign it gets when the whole clip is known. That run knew the speaker's range
  from the start; in the game it is learnt in the first seconds, so the first
  few signs will be worse.
- **The signs hold enough to be read back**, 2.7 dB from the approved version,
  on about 20 bytes a second against 1,100 for the numbers.

- **P, t and k stay apart, mostly.** Of 90 said by each of two synthetic voices,
  the cube's version from the numbers was told right 92% and 89% of the time,
  against 98% and 91% as said and 33% by guessing. That is one sound compared
  with another. A recognizer trained on people got 56% from the cube against 77%
  as said, so expect it to be harder by ear.

Not known: how fast a phone does it, what a noisy room or a laptop's own
speakers do to it, how other voices come out, and whether anybody understands a
word. Each bite ends on real devices, because each of these could change what is
worth building next.

## Decisions in force

Settled with the operator:

1. **Hold to talk.** The mic is off until you hold **R**, or a button under the
   right thumb on a touch screen. The browser asks for the mic on the first
   hold. Letting go stops the capture itself, so the browser's own mic light
   goes out.
2. **Only signed-in players talk.** Everybody sees the signs and hears the
   voice, and everybody may mute anyone, signed in or not.
3. **The sound is made from the numbers, not from the signs.**
4. **You see your own signs and do not hear yourself.** They run along the
   bottom of your screen, which also shows that the mic works.
5. **Everybody is heard until they are muted.** While somebody talks, a line
   says who, and that **X** mutes them; on a touch screen a tap on the line
   does. It names whoever is looked at, or else the loudest, and stays on one
   name long enough that it cannot change under the finger. It stands over their
   bubble, or at the foot of the screen where that is out of view, so that
   somebody heard through a wall can be muted without being looked for. For a
   few seconds X undoes it; later, a look at the bubble and X. X held mutes
   everybody, and held again has them back as they were. Whoever is muted never
   brings the line up. The loudspeaker on the bubble's shoulder is crossed out
   while its talker is muted.
6. **A standard comic book bubble, and a small one**: white, one black outline,
   a stub of a tail curling to the talker. It is about one and a half of their
   heads wide when full and never over two. It hangs beside the head, its foot
   level with the crown, so that it covers neither the body nor much of the
   room, with the loudspeaker small on its far shoulder.
7. **The bubble is a thing in the room, cut out of cardboard.** It faces
   wherever its talker faces, on their right, and turns with them. Whoever they
   talk to reads it squarely. From the side it is the edge of the board, with
   the wave showing between two brown sheets. From behind it is plain brown box,
   ridged and creased, the loudspeaker's disc held on with parcel tape, and no
   sign shows. It shrinks with distance as its talker does.
8. **What is said is one line, unrolled from the middle of the bubble in a
   spiral.** It comes out of the middle at one steady speed, like tape. Each
   sign is drawn for as long as its sound lasts, so a held vowel is a long mouth
   and a quick one a narrow one. Signs stand on the line with their tops
   outwards and bend with it, so they are upside down along the bottom. The line
   leaves over the bubble's top, clear of the talker's face, and comes apart
   into tiny dots only once it is outside.
9. **Silence is on the line too, as a flat trace, fainter than the signs.** It
   is as long as the silence was, at the same speed. A "p", "t" or "k" is a
   moment of it ended by an upright stroke, as dark as any sign.
10. **The bubble starts small and grows as the line fills it**, held by the tip
    of its tail. It comes up with the first sound, so a key held in silence
    shows nothing.
11. **It pops when the talker lets the key go, never by itself.** Through a
    pause it stays, though nothing but the trace may be left on it. The board
    flies apart in scraps of cardboard, and what was written on it hangs in the
    air for a fifth of a second and then comes apart into dots where it is.

The bubble is full after about two seconds of talk and holds the last two
seconds of it, some seventeen signs. It is there to show that somebody talks and
how, not to be read back.

Two recommendations of mine, taken until you say otherwise:

12. **A mute lasts until it is undone**, over visits and on every device, the
    one of everybody too.
13. **Whoever talks sees whether anyone hears them.** The same loudspeaker
    stands by their own line of signs, crossed out while nobody near hears them.
    Nobody is told who.

And from the cube's own rules:

- **Everyone at one point reads the same, and hears the same but for whom they
  muted.** What is random in a voice is rolled from the speaker's id. The signs
  are cut once, on the speaker's page, since a listener who arrived mid-sentence
  would cut them differently. A loudspeaker crossed out is the listener's own,
  like the page's sound switch: nobody else sees it.
- **Talking costs nothing and leaves nothing**: it is what a body does. The
  server passes it to whoever watches the room and stores none of it, so there
  is no migration.
- **Same floor only.** The server tells of players up to three rooms away, on
  the floors players share, so a voice carries no further.

## How it goes from mouth to ear

1. **Capture**: the mic, with the browser's echo cancelling and noise
   suppression on, tapped by a small `AudioWorklet` and handed to a worker.
2. **Listen**, in the worker: the spike's `streamed.js` in TypeScript. It looks
   up to 100 ms ahead.
3. **Write**, in the same worker: the numbers become signs.
4. **Send the signs**, each told from the last at most 160 ms after it begins,
   gathered into about twelve messages a second. A sign lasts until the next one
   begins, so its length is never sent. Letting the key go is a message of its
   own; whoever leaves takes their bubble with them. The world gives them to
   everyone watching the speaker's room through `Rooms.tell`, as it does a step
   or a move. Whoever sees it runs the line about a third of a second behind the
   mouth, so that a late message does not stop it.
5. **Send the numbers** every 80 ms, only while the world says that somebody
   hears: eight frames at a byte a number, as base64url, about 1.2 KB a second.
   They go to those listeners alone. They ride in the signs' own messages: a
   walking body sends ten a second and its signs twelve, and ten more would pass
   the socket's limit of thirty.
6. **Say**: an endless mouth on the listener's page, made a chunk at a time and
   placed at the speaker's mouth every frame, as an arcade machine's music is.
   It holds about 100 ms back to ride out late messages, and fades to silence
   when they stop coming.

From mouth to ear it takes under a third of a second: 280 and 279 ms in two
rehearsals, between two pages on one machine. Writing it down takes 173 of them,
and 105 are held back against late messages. What the microphone, the
loudspeaker and a real network add comes on top. Unmuting somebody mid-sentence
starts from the next message, so the word they are at is lost.

## Eaten so far

**Signs.** Whoever is near sees a player talk.

- **`src/cube/features/talk`** holds the whole of it. `mic` opens the microphone
  while the key is held and has a worker write down what it hears (`scribe`):
  `listening` turns samples into the curves of the cube's mouth, `writing` cuts
  curves into `signs`, the one table of the 17. `line` is the spiral and what a
  page knows of a press, `ink` the strokes and the dots they come apart into,
  `drawing` the bubble's page, and `bubble` hangs that page in a room as a card.
  The curves the second bite sends are `Heard`, which `listening` gives out ten
  milliseconds at a time.
- **On the wire** a page says `Talking` and is told `Talked`
  (`backend-protocol/talk.ts`). The world passes it on
  (`presence/model/talking.ts`), refusing a player who is signed out or in no
  shared room, and signs that come faster than time.
- **In the rooms** the card is lit faces among a body's own, and its ink a
  program of its own, one for every floor (`pages/cube/painter/ink`), which
  draws each stroke as a soft-edged strip that takes light away. A bubble
  between a wall and its talker's head swings over the head to the other side
  and never leaps. From across the room a card is drawn with neither ridges nor
  creases.
- **On the player's own screen** (`pages/cube/play/talk`) are their own line of
  signs, the button on a touch screen, and what the page says when it cannot be
  done. A guest who holds the key is asked to sign in. The worker starts for
  every signed-in player on a floor players share, so that the first word is not
  lost to the second it takes to get ready.
- **Two scripts look at it**: `pnpm talk:cube` shoots stills of the bubble from
  all round, and `pnpm rehearse:talk` has one page talk to another through a
  world of their own, with the cube's own announcement for a microphone.

**Hearing.** Whoever is near hears a player talk, and mutes them with **X** or a
tap on the line that says who talks.

- **The mouth** (`src/sound/shared/speech/endless.ts`) is fed moments and never
  ends. It makes the samples the finished line's mouth makes, and a test holds
  the two to each other; in place of levelling by the highest peak, which needs
  the whole line, it has a running DC blocker, a fixed gain and a soft ceiling.
- **The numbers** (`talk/saying`) are nine to a frame, a byte each, in the
  message that carries the signs. The talker's page takes them out before it
  sends, unless the world says that somebody hears.
- **Being on time** is `talk/saying`'s too. A press is said 100 ms after its
  first message, each stretch joined to the last by a fade of a few
  milliseconds, so that one that never comes is a fade to silence. A late
  stretch moves the rest back, and what that adds is taken out of the next
  silence.
- **Whom a page hears**: it tells the world the bodies it hears, which are those
  near enough to be more than a murmur and not muted. The world gives the
  numbers to those pages alone, and tells a talker's page whether anybody hears
  them as that changes.
- **The mutes** are a section of `shared/keeping`: the name on a player's badge,
  on or off, and when. That of everybody is one of its switches. Signed out,
  they stay in the browser and join whoever signs in next, as the map does. A
  page asks for no voice before it has read them.
- **The loudspeaker** is one figure (`talk/drawing`), drawn on the bubble's
  shoulder in the room, and on the page beside the player's own signs and in the
  short form of the line.
- **Whom X mutes** is `play/reach`'s: whose name the line has, for how long, and
  what it says after a press. After three readings in full it is only the name,
  the loudspeaker and X. The line and its key are `play/prompts`', and a tap is
  told from a hold in the player's `input`.
- **Wireless headphones keep their sound.** Bluetooth has no room for a
  microphone beside good sound, so opening theirs turns the whole page into a
  phone call. Where they are the system's choice and the computer has a
  microphone of its own, the page asks for that one (`talk/mic`). A browser
  tells it the names only once it has been let hear, so the very first hold
  still opens theirs. A phone gives a page no such choice.
- **A voice has half the echo of any other sound.** Floor 20 rings for 3.2
  seconds, and with all of it the words ran together: speech clarity at talking
  distance there goes from 0.80 to 0.97 by the reckoning of the speech
  transmission index, noise left out.
- **The sound** (`play/hearing/ui/voices.ts`) comes out of the talker's mouth
  through an outlet of its own, under `LAWS.voice`. Saying 80 ms of somebody
  takes the page 0.7 ms on the cloud container's CPU.
- **`pnpm rehearse:talk`** mutes the talker, undoes it, mutes everybody, and
  prints how long it takes from mouth to ear.
- **`cube.echo()`** in the browser's console is somebody to try it on alone: a
  player who stands before you, is seen by your page only, and says back what
  you say, 0.8 seconds after you let the key go. `cube.echo(false)` sends them
  away. The page takes them for a player like any other, so their bubble, their
  loudspeaker and their voice are the real ones (`link/model/echo.ts`), and they
  are muted as anybody is; and since they hear you, your own loudspeaker is
  green. What it leaves out is the way through the world: the signs and the
  numbers never leave the page for it. It works on the live site as well, by the
  operator's word, and nothing in the game mentions it.

`LAWS.voice` and the fixed gain were set by reckoning, beside the other sounds
of a body. The operator has listened once, by `cube.echo()` into a laptop's
microphone: hard to make out, more so on floor 20 and less on 42, which rings
for 0.3 seconds. The voice had all of the echo then.

A vowel held for several seconds fades, being taken for the room's own hum.

## Rest of the elephant

- **A try on real devices**: the levels, the delay, and whether anybody
  understands a word.

**Its neighbours.** #361, #362, #367 and #369 are to land first, and `main` has
moved under nine files this branch changes. #367 is the one it needs: today a
page that stalls for a second while its player talks sends what it held back in
one go, passes the socket's limit and is cut off until it connects again.

One PR in two bites. A banned account cannot sign in to talk. The signs could go
live alone, should you want them sooner: nobody hears a stranger by them.

## DRY notes

- **The mouth is shared, not copied.** The endless one and `uttering` use one
  `mouthOf`; only the levelling differs, because one knows its ending and the
  other does not.
- **Reused as they are**: `Rooms.tell` for the relay, `Outlet` and `placedFrom`
  for a moving source, `reachOf` for walls, `seedOf` for the roll, `MOUTH` for
  the height it comes from, `openAsking` and `base64url`.
- **The Fourier transform is the island's**, moved down to where the cube can
  reach it.
- **The spike's Python and page are not ported.** They stay under
  `docs/remove-before-merging/` for comparison and go at `/finalize`.
- **The signs' table is one constant** holding each sign's mouth, sound and
  drawing. The cutter, the reader and the board derive from it, so a new sign is
  one row.
- **The messages of each direction are listed once**, in the protocol's
  `socket.ts`: the page, the server and the rehearsal read and type them by it.
  Talk as a page is told of it is talk as another says it, and an `id`.
- **One loudspeaker drawing for all three places**: the bubble's, the one by
  your own signs and the one in the short line.
- **One hold for both keys**: R and X, and their buttons on a touch screen, go
  down and come up by the player's `input`.

## Ideas kept for later

All of these run on the listening page today, so each can be heard there first:

- the pull towards the cube's own vowels, by a dial or by the floor;
- the floors' accents, down to the handful of vowels left below floor 20;
- other throats: a child, a whisper, a buzzer, a whistle, and mixes of them;
- speech read from the signs alone, a voice for places where the cube forgets;
- messages in signs: something said once and left on a wall, to be read, or read
  aloud, by whoever comes next. At 20 bytes a second it would cost the ledger
  next to nothing.

One came with `cube.echo()`, and is the operator's: a mirror in the cube that
says back what is said to it. Two players before one mirror have to hear the
same thing, so unlike the console's echo it would answer through the world.

Two that were talked about and never built: over-articulated speech, and half
the frame rate.
