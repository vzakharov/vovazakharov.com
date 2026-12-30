> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Players talk in signs, and in the cube's mouth to those who ask

Hold a key and talk. A small comic book bubble over your head writes what your
mouth does in signs, and everyone near sees it. Nobody hears you until they turn
on the little loudspeaker by your bubble, and what they hear then is the cube's
mouth rather than yours. The page listens to the mic and works out what your
mouth is doing: eleven numbers, a hundred times a second. The signs are cut from
those on your own page, and the numbers themselves leave it only while somebody
near has yours on.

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
2. **Only signed-in players talk.** Everybody sees the signs, and everybody may
   turn a loudspeaker on, signed in or not.
3. **The sound is made from the numbers, not from the signs.**
4. **You see your own signs and do not hear yourself.** They run along the
   bottom of your screen, which also shows that the mic works.
5. **Hearing is a choice, made one person at a time.** Every voice starts off. A
   loudspeaker, crossed out, sits on the bubble's shoulder: look at it and press
   **E**, or tap it, and that person is heard; the same again turns them off.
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

12. **The choice to hear somebody lasts until it is undone**, over visits and on
    every device.
13. **Whoever talks sees whether anyone hears them.** The same loudspeaker
    stands by their own line of signs, crossed out until somebody near has it
    on. Nobody is told who.

And from the cube's own rules:

- **Everyone at one point reads the same, and hears the same once they choose
  to.** What is random in a voice is rolled from the speaker's id. The signs are
  cut once, on the speaker's page, since a listener who arrived mid-sentence
  would cut them differently. A loudspeaker turned on is the listener's own,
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
4. **Send the signs**, each as soon as it is told from the last, about 50 ms
   after it begins, and about 20 bytes a second in all. A sign lasts until the
   next one begins, so its length is never sent. Letting the key go is a message
   of its own, and the world says the same for whoever leaves or drops off with
   the key down, so no bubble is left hanging. The world gives them to everyone
   watching the speaker's room through `Rooms.tell`, as it does a step or a
   move. Whoever sees it runs the line a fixed third of a second behind the
   mouth, in step with the voice, so that a late message does not stop it.
5. **Send the numbers** every 100 ms, only while the world says that somebody
   hears: ten frames at a byte a number, as base64url, about 1.5 KB a second.
   They go to those listeners alone. Ten messages a second fit under the
   socket's limit of 30 beside the ten a walking body sends.
6. **Say**: an endless mouth on the listener's page, made a chunk at a time and
   placed at the speaker's mouth every frame, as an arcade machine's music is.
   It holds about 100 ms back to ride out late messages, and fades to silence
   when they stop coming.

From mouth to ear I expect 0.3 to 0.4 seconds, an estimate and not a
measurement. The second bite measures it. Turning somebody on mid-sentence
starts from the next message, so the first word is lost.

## This bite

**Signs**: whoever is near sees a player talk.

- **`src/cube/features/talk`**, a new slice. Its sub-slice `listening` turns
  samples into curves and `writing` cuts curves into signs, both in a worker;
  `model/signs.ts` is the one table of the 17. The neighbouring `voice` slice
  makes speech up; `talk` passes on a player's own.
- **`src/cube/shared/backend-protocol/talk.ts`**: what a page says and what it
  is told, both strict about length, modelled on `seat.ts`.
- **`src/cube-backend/widgets/world`**: one more branch in `hear`. It refuses a
  player who is signed out, one in no shared room, and more signs than time has
  passed for, so that nobody floods a room.
- **The bubble**: `pages/cube/boards` draws the oval, the tail and each sign
  once, as it does badges, and a bubble is a few quads fixed to the talker's
  facing: a printed face, a cardboard back and an edge about two centimetres
  thick. The back and the edge are drawn once, their ridges, crease and tape
  rolled from the talker's id. It reaches half a metre from the head, so where a
  wall stands that close on the talker's right it hangs on their left. It hides
  behind walls like any body.
- **The line on it**: one pure function gives, from the signs and the moment,
  where each sign begins and ends on the spiral, how far the trace runs, how big
  the bubble is and how far gone what is let go of. `moving.js` in the working
  files draws the film from such a function, and tests hold it: the speed never
  changes, a sign is as long as its sound, nothing comes apart inside while the
  key is held, and silence alone never pops it. The line is one ribbon laid
  along the spiral once. The shader draws each sign on it from where it begins
  and ends, so speech uploads a few numbers a sign and no textures. Dots and
  scraps are instances too, a fixed number per bubble. The outline keeps its
  thickness while the bubble grows.
- **Your own line of signs** along the bottom of the screen while you hold the
  key.
- **The key, the touch button and the hint** that names it, and what the page
  says when there is no mic, when it is refused, or when the player is signed
  out.
- **`sites/vova/public/legal/privacy.md`**: what is measured, that the sound
  itself never leaves the page, and that the signs pass through the server and
  are not kept.

**Tests**: the listener on a synthetic sentence the cube itself says, whose
curves are known; the cutter on the same, whole and live; the wire there and
back; the relay (signed out, out of range, flooding). No recording of anybody
goes into the repository. A `rehearse:talk` script joins two pages to a local
world, one with a fake mic, and takes a picture of the bubble.

**Done when** you have watched somebody talk, from a laptop and from a phone, on
a preview, and the bubble is neither in the way nor too small to notice.

## Rest of the elephant

- **Hearing.** The loudspeaker on the bubble's shoulder and the sound behind it.
  - `talk/saying`: the numbers packed for the wire and said at the other end.
  - `src/sound/shared/speech`: `utter.ts` levels a line by its highest peak,
    which needs the whole line. Beside it goes a mouth that is fed frames and
    never ends, on the same `mouthOf`, with a running DC blocker, a fixed gain
    and a soft ceiling. `uttering` keeps its sound to the sample, held by a
    test.
  - The world remembers, for as long as a page is connected, whom it hears; the
    numbers go to those pages, and the talker's page learns only whether there
    is one.
  - The loudspeaker answers **E** from behind the board as well, where only the
    hint says so, or somebody who turned their back could not be turned off. It
    goes through `at-hand.ts` and `aimFor` as a sign on a wall does, but from as
    far as a voice carries, and gives way to anything else the hand could take.
  - The choices are one more section of `shared/keeping`: a player's ID, on or
    off, and when. Signed out, they stay in the browser and join whoever signs
    in next, as the map does.
  - `src/cube/features/sound`: a `LAWS` entry for how a voice carries, near
    `cry` and tuned by ear. `walk/ui/hearing.ts`: an outlet per speaker heard.
  - The privacy policy gains the numbers: sent only while somebody near listens,
    not kept, and that whoever listens can record what they hear.
  - The rehearsal prints the delay from mouth to ear.
- **Kept ideas** as cards on the cube's board (§ "Ideas kept for later").

**What it waits for.** #357, #361, #362 and #363 change files this work shares:
the privacy policy, the sound laws, the wire and the world's `hear`. The new
slice and the new `talk.ts` are built first, and the edits to shared files are
made once those four are on `main`. The board's cards come last.

One PR in two bites. There is no separate bite for muting, because a voice
nobody asked for is never heard, and a banned account cannot sign in to talk.
The signs could go live alone, should you want them sooner: nobody hears a
stranger by them.

## DRY notes

- **The mouth is shared, not copied.** The endless one and `uttering` use one
  `mouthOf`; only the levelling differs, because one knows its ending and the
  other does not.
- **Reused as they are**: `Rooms.tell` for the relay, `Outlet` and `placedFrom`
  for a moving source, `reachOf` for walls, `seedOf` for the roll, `MOUTH` for
  the height it comes from, `openAsking` and the worker pattern, `base64url`,
  and `Boards` for the signs.
- **The Fourier transform moves rather than being written again.** The island
  has one, `island/entities/terrain/world/spectrum/model/fft.ts`, which the cube
  may not import. It and its test go down to `kernel/shared/lib/fft.ts`, and the
  spike's own is dropped.
- **The spike's Python and page are not ported.** They stay under
  `docs/remove-before-merging/` for comparison and go at `/finalize`.
- **The signs' table is one constant** holding each sign's mouth, sound and
  drawing. The cutter, the reader and the board derive from it, so a new sign is
  one row.
- **Two wire schemas, not one**: what a page says has no speaker, what it is
  told has one. They share their fields through one base, as `seat.ts` does.
- **One loudspeaker drawing for both ends**: the bubble's and the one by your
  own signs.

## Ideas kept for later

All of these run on the listening page today, so each can be heard there first:

- the pull towards the cube's own vowels, by a dial or by the floor;
- the floors' accents, down to the handful of vowels left below floor 20;
- other throats: a child, a whisper, a buzzer, a whistle, and mixes of them;
- speech read from the signs alone, a voice for places where the cube forgets;
- messages in signs: something said once and left on a wall, to be read, or read
  aloud, by whoever comes next. At 20 bytes a second it would cost the ledger
  next to nothing.

Two that were talked about and never built: over-articulated speech, and half
the frame rate.
