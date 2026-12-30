> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Players talk, in the cube's own mouth

Hold a key and whoever is near hears you, but out of the cube's mouth rather
than yours. The page listens to the mic and works out what your mouth is doing:
eleven numbers, a hundred times a second. Only those numbers leave the page.
Each listener's page has the cube's synthesizer say them, from where you stand.
A bubble over your head writes the same speech in signs.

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

Not known: how fast a phone does it, what a noisy room or a laptop's own
speakers do to it, how other voices come out, and whether anybody understands a
word. The first bite ends with all four tried on real devices, because each of
them could change what is worth building next.

## Decisions in force

Each is a recommendation taken until you say otherwise; the PR's questions carry
the alternatives.

1. **Hold to talk.** The mic is off until you hold **R**, or a button under the
   right thumb on a touch screen. The browser asks for the mic on the first
   hold. Letting go stops the capture itself, so the browser's own mic light
   goes out.
2. **Only signed-in players talk; everybody hears.** A mute has to have somebody
   to stick to, and a signed-out player is a stranger again on every reload.
3. **The sound is made from the numbers, not from the signs.** Reading the signs
   aloud is fifty times cheaper but rougher.
4. **You see your own signs and do not hear yourself.** A voice that comes back
   a third of a second late trips the tongue. Your signs run along the bottom of
   your screen instead, which also shows that the mic works.

And from the cube's own rules:

- **Everyone at one point hears and reads the same.** What is random in a voice
  is rolled from the speaker's id. The signs are cut once, on the speaker's
  page, and travel with the numbers, since a listener who arrived mid-sentence
  would cut them differently.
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
4. **Send** every 100 ms: ten frames at a byte a number, as base64url, with the
   signs settled since. About 1.5 KB a second. Ten messages a second fit under
   the socket's limit of 30 beside the ten a walking body sends.
5. **Relay**: `Rooms.tell` gives it to everyone watching the speaker's room,
   which is what it does for a step or a move.
6. **Say**: an endless mouth on the listener's page, made a chunk at a time and
   placed at the speaker's mouth every frame, as an arcade machine's music is.
   It holds about 100 ms back to ride out late messages, and fades to silence
   when they stop coming.

End to end I expect 0.3 to 0.4 seconds, an estimate and not a measurement. The
first bite measures it.

## This bite

**Talking**: two signed-in players in one room hear each other.

- **`src/sound/shared/speech`**: `utter.ts` levels a line by its highest peak,
  which needs the whole line. Beside it goes a mouth that is fed frames and
  never ends, on the same `mouthOf`, with a running DC blocker, a fixed gain and
  a soft ceiling. `uttering` keeps its sound to the sample, held by a test.
- **`src/cube/features/talk`**, a new slice with two sub-slices. `listening`
  turns samples into curves, `saying` packs curves for the wire and says them at
  the other end. The neighbouring `voice` slice makes speech up; `talk` passes
  on a player's own.
- **`src/cube/shared/backend-protocol/talk.ts`**: `talkingSchema` for what a
  page says and `talkedSchema` for what it is told, both strict about length,
  modelled on `seat.ts`.
- **`src/cube-backend/widgets/world`**: one more branch in `hear`. It refuses a
  player who is signed out, one in no shared room, and more talk than time has
  passed for, so that nobody floods a room.
- **`src/cube/features/sound`**: a `LAWS` entry for how a voice carries, near
  `cry` and tuned by ear.
- **`src/cube/pages/cube/play/walk/ui/hearing.ts`**: an outlet per speaker,
  opened on their first words and let go once they fall silent.
- **The key, the touch button and the hint** that names it, and what the page
  says when there is no mic, when it is refused, or when the player is signed
  out.
- **`sites/vova/public/legal/privacy.md`**: what is measured, that the sound
  itself never leaves the page, that the numbers pass through the server and are
  not kept, and that whoever is near can record what they hear.

**Tests**: the listener on a synthetic sentence the cube itself says, whose
curves are known; the wire there and back; the relay (signed out, out of range,
flooding, never back to the speaker); the endless mouth in chunks of any size
giving one and the same sound. No recording of anybody goes into the repository.
A `rehearse:talk` script joins two pages to a local world, one with a fake mic,
and prints the delay.

**Done when** you have talked to somebody from a laptop and from a phone, on a
preview.

## Rest of the elephant

- **The bubble.** The signs ride the same messages. A third sub-slice of `talk`,
  `writing`, cuts them. `pages/cube/boards` draws each sign's texture once, as
  it does badges, and a bubble is a few quads over the head, turned to the eye,
  so speech uploads nothing to the GPU. It fades some seconds after the last
  word, hides behind walls like any body, and shows with the sound off. This is
  also where you get your own line of signs.
- **Manners.** Muting one person, from where you look at them, takes away their
  voice and their bubble, and holds for that player ID on every device through
  `shared/keeping`. A switch in the menu turns everybody's voices off. Whether a
  ban on an account needs anything more than it does today.
- **Kept ideas** as cards on the cube's board (§ "Ideas kept for later").

**What it waits for.** #357, #361, #362 and #363 change files this work shares:
the privacy policy, the sound laws, the wire and the world's `hear`. The new
slice and the new `talk.ts` are built first, and the edits to shared files are
made once those four are on `main`. The board's cards come last.

One PR in three bites, because no bite is fit to ship alone: voices without a
mute should not reach strangers, and merging is deploying.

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
