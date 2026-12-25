# Horizons · Studio 2.7

Open `Horizons.RPP` next to its `Media` folder. No plug-ins or downloads are
needed to play it. The eleven folders each play a processed stereo print at
unity. Their sum is the tracking mix. Use the WAV or MP3 master for listening.
The empty vocal track is ready to record.

Expand a folder to find its muted MIDI part. Five guitar folders and the bass
also have muted audio from before the amp. The lead is a stereo pair. The other
five are mono. Solo one dry track and unmute it to hear the pickup directly.
Leave the corresponding print muted while auditioning a replacement.

**Edits require a new render.** The 2.7 sounds run offline. The
[live project](https://github.com/vzakharov/vovazakharov.com/releases/tag/horizons-studio-v2.7)
has the real-time VST3 instruments, inserts and alternative performances. The
written notes are identical in both editions. Use the same score and parts. The
C5–B4 turn is at 0:13.78 and bar 49 lets A ring into B–C.

## Rebuild or change the notes

Start in `studio/` in the repository or `Horizons/Rebuild/` in the download. Use
Python 3.11 or 3.12 and a C11 compiler such as GCC or Clang on PATH as `cc`. Set
`CC` to a different compiler executable if needed. Tested on Linux. Allow
several minutes and a few GB of memory. Each build creates a new folder.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests
python -m offline.horizons build ../Take1
python -m offline.horizons build ../Take2 --midi ../Edited.mid
```

For the last command, edit a copy of `Horizons.mid` in a sequencer. Keep the
lead-in, shared tempo map, eleven named nonempty tracks and 168-second timeline.
An optional space and `notes` suffix on a track name is accepted. Use separate
tracks for the two rhythm takes. Both can be edited independently. The renderer
reads note on, velocity and release. It ignores controllers, bends and plug-in
state. It preserves the original sub-tick timing on unchanged tracks. Lead notes
belong in 2:05–2:22, with effects trailing into 2:24. The mix automation is
specific to this arrangement. The score exporter reads the source in
`songs/horizons/` and does not follow edits to a separate MIDI file.

For a new song, try the clean instrument on a named part of a standard MIDI
file. This writes a mono pickup. Adjust the duration to allow the last note to
decay. For a different performance, use `offline.pick.room` or
`offline.drive.amp` directly to avoid Horizons-specific fader moves.

```sh
python -m offline.horizons pick ../Take1/Horizons.mid ../Clean.wav --track Arpeggio --seconds 64
```

## Replace a guitar or bass

Record without amp, cab or room effects. Export a full-length, aligned 44.1 kHz
mono file, including silence, starting at project time zero. Lead also accepts
stereo. Match the input gain to the dry track by ear before driving the amp. Use
two performances for the rhythm pair. The part names are `Arpeggio`,
`Clean chords`, `Rhythm`, `Rhythm II`, `Lead` and `Bass`.

```sh
python -m offline.horizons reamp ../MyDI.wav ../Right.wav "Rhythm II"
```

Import the resulting stereo print at zero in the corresponding folder with its
fader centered at unity. Mute the old print and the dry recording. The new print
includes the amp, panning, ambience and fader moves. The lead chain processes
only the break. For real-time tracking with headphones, use the live inserts.
Reamp the dry performance here for the 2.7 mix. To match the break on guitar,
play the lead with its lower octave or record the lower line separately and
combine the takes before reamping. The octave is part of the synthesized dry
performance. The amp will leave the choice to you.

## Master a replacement mix

Export the 168-second stereo tracking mix including the tail, at 44.1 kHz. Leave
the master bus at unity. Match the gain of the supplied tracking WAV before
running the following command. This chain uses fixed gain.

```sh
python -m offline.horizons master ../Tracking.wav ../Listening.wav
```

The command applies the same broad EQ and 4× oversampled soft saturation as the
listening WAV. Check peaks again after changing the mix.

## Compare masters or try the tighter break

The branch includes two optional commands. Use a fresh destination for each. To
compare the mastering chains on the same performance, export the stereo mix as
above, including any vocal or live tracks you want to hear.

```sh
python -m offline.master_pair ../Tracking.wav ../Masters
```

`A-261.wav` uses the 2.6.1 chain and `B-27.wav` uses 2.7. Each gets one constant
output trim to match integrated loudness. The target is −11.65 LUFS or lower if
either version needs more room for sample peaks. Check true peaks separately
after encoding.

To try the earlier entries at 2:06–2:07, start with the unpacked stock 2.7
offline session and run the following command.

```sh
python -m offline.tight_break ../Horizons ../Tight
```

The alternate brings the lead and rhythm guitars in with the snare, starts the
string swell earlier and moves the next low A onto the tom. It replaces only the
affected passages in the four dry takes and strings, then reamps the guitars and
bass. The new folder includes the alternate MIDI and project. Use the unedited
source session because this command assumes stock routing and MIDI. The album
and vocal are unnecessary for either instrumental build.

## Heavier band arrangement

Use the Tight break session above as the source. These commands create the band
arrangement, add a second REAPER project and build a private listening page. The
last step requires FFmpeg.

```sh
python -m offline.band_take ../Tight ../Band
python -m offline.alternate ../Band
python compare/solo.py ../Band ../Solo.html
```

The band take adds a soft sustained intro, a new plucked bass, four tom landings
and two low guitar doubles at bar 65. It includes 14 source MIDI tracks, eight
direct recordings and a stereo print per instrument. This is a separate
arrangement. The eleven-track MIDI importer above is for the original edition.
To change the band parts, edit the source events and rebuild. See the
[separate printed parts](../songs/horizons/README.md).

For a guide track add `--vocal ../Aligned.wav` to the first command. Supply 168
seconds of mono or stereo audio at 44.1 kHz from time zero at mix level. The
guide gets its own fader in both projects. It is included in
`Horizons-Tracking.wav` and excluded from `Instrumental.wav`. The latter already
has the 2.6.1 chain. For a live pickup, use the following command with a
full-length recording and the part name. Low guitar L and R only sound during
the break.

```sh
python -m offline.band_take --reamp "Low guitar L" ../MyDI.wav ../Print.wav
```

`Alternate.RPP` shares all but three recordings with `Horizons.RPP`. It changes
the drum performance in the riff and plays the descending C–B–A at 2:08 with one
attack and two pull-offs. On each release the vibration of the shorter string is
projected onto the longer one. The underlying MIDI stays the same. Render the
desired project at unity before applying `offline.master_pair` above. Keep both
projects beside `Media` and `Alternates`. The extra project is optional.

To compare a third drum performance, run
`python -m offline.alternate ../Band --tight-kit` after the alternate project
has been built. `Tight kit.RPP` keeps the wider pull-off lead, shortens beater
contact, holds the low end of the kick steadier and leaves more space between
open hat strokes.

### Balanced mix

After building `Alternate.RPP`, run this once. Skip this step if you downloaded
the four-project session.

```sh
python -m offline.rebalance ../Band
```

Open `Balanced.RPP` next to `Media`, `Alternates` and `Balanced`. Mute the guide
for an instrumental. Render the whole timeline to a fresh `Tracking.wav` at 44.1
kHz stereo with normalization off. Then master that render.

```sh
python -m offline.rebalance ../Tracking.wav --master ../Balanced.wav
```

The last stage rides the mix, compresses the loud sections and applies the 2.6.1
chain. Output targets −11.65 LUFS with a −1 dB sample peak ceiling. Check true
peaks separately.

The ten new prints share the original MIDI, dry performances and optional vocal.
Both rhythms follow one compressor to keep the stereo image steady. The low
doubles ease back after the first attack at 2:05. The timing and EQ curves in
`band_eq.py` and `rebalance.py` belong to this arrangement. `dynamics.py`
supplies the linked detector and gain automation.

To replace a guitar, copy only `Alternate.RPP`, `Media` and `Alternates` into a
new folder. Reamp the performance as above. Replace the stereo print in `Media`
(or `Alternates` for the lead) in your copy. Run the first command on this
folder to rebuild the mix. Both rhythm prints depend on both takes.

## Changes in 2.7

- The accented high E at 0:12 and the repeat excite the thinner string. The
  higher C–B turn at 0:13.78 is unchanged.
- `low_keys.py` plays the low verse notes with independent release times and
  pressure curves. Changing the pitches or moving the attacks switches this
  phrase back to the general HzAir voice. The low end of the return is centered.
- `balance.py` automates the cabinet tone, stereo width, cymbal detail and bass
  weight before summing. The open hats sustain longer in the chorus. The 2.6.1
  kick, snare and crash models are unchanged.
- `coda.py` adds a soft reed tone to the last low notes. The timbre is an
  interpretation, since the singing covers much of this line on the album.
- Use the [comparison tool](../compare/README.md) for private A/B/C playback. It
  runs separately from synthesis. Vocal reduction can remove instruments from a
  comparison track, especially through the pre-chorus.

## How it works

The inputs are notes, the song's mixer settings, oscillator parameters and fixed
random seeds. All audio is synthesized. The original recording was used during
transcription, model fitting and listening tests. No album samples, vocal
extraction or time-varying mask from a recording enter the render.

- The clean instrument estimates the amplitude and tuning of 20 partials at
  eleven points in each note. A small network uses pitch, velocity, spacing and
  adjacent pitches. Oscillators, a pick scrape and string contact produce the
  mono signal. The stereo amp, delay and room are separate. At the band entrance
  `double.py` adds two slightly detuned amp feeds while keeping the clean line
  in the center. All three use the same replaceable DI. `touch.py` varies the
  pressure and angle of successive picks. `ring.py` adds a second plane of
  string vibration on high notes before the amp. Its `swell` function lifts the
  sustain after the amp from 0:39 to 1:03, particularly after 0:47.
- `songs/horizons/pick.npz` holds nine key numbers and 27,936 network
  parameters. Training used the first 11.75 seconds, 36 attacks. The next four
  seconds were withheld from fitting and used for listening. The model learned
  from a finished mix, so the dry tone can carry some of its coloration. It
  works best on short, exposed notes near the training range B3–C5. Long
  sustains, polyphonic gestures and remote registers are outside that small
  example.
- The two rhythm pickups combine waveguides, plucked string modes, contact with
  the frets and the sound of the pick sliding across the windings. `drive.py`
  separates pickup generation from an oversampled amplifier, speaker response,
  close microphones and early reflections. Both halves of the riff at 0:31 and
  0:39 now use the same instruments and amps.
- From 1:18 the bass plays one long A. The pick pressure, pitch and partials
  change in groups of three against two ringing kick heads. Edit the note in the
  MIDI or change the accents in `verse_bass.py`. The claps, beater, tom roll and
  cymbal releases follow the drum events in `hands.py` and `roll.py`.
- The C kit plays the 2.5 kick and snare. Its cymbal voices run silently so they
  leave the randomness of the other drums intact. `shells.py` blends in close
  microphones over the toms and opens the full bandwidth for the kick and snare.
  `bronze.py` plays the two crashes and the open and closed hats in stereo.
  Thousands of inharmonic modes radiate in pairs, with a different rise and
  decay for each frequency band. Pedal closures damp the open hat. For a
  separate stereo stem use `bronze.overheads(notes, frames)` with the drum note
  array and the project length in samples. Its level is already included in the
  Drums print.
- The first strum at 1:25 lands around the kick. `strum.py` models the string,
  pick pressure, direction and release. A string shared by two chords can keep
  vibrating through the next strum. `entrance.py` rides the two amps over a 236
  ms window, keeping the pick and the final choke audible. `mix.py` brings out
  the clean high C. The bass sustains through the tom roll.
- At 2:05, `pocket.py` brings the bass attacks toward the toms and lets the
  first low A ring into the next. The two guitarists let the open strings carry
  across the fill and brush the A at slightly different times. These changes are
  part of the dry performance. The special bass fingering switches off when the
  pitches or timing of the three notes change. These gestures and mixer moves
  follow the Horizons arrangement.
- In the 2:05–2:24 break, `strokes.py` connects neighboring notes, doubles the
  lead an octave below and brings the falling notes forward by up to 162 ms near
  2:08. These are performance choices in the renderer. The score and MIDI retain
  the written melody. `legato.py` and `octave.py` process the two takes through
  parallel cabinets. `accompaniment.py` shapes the bass, strings and drum fill
  around them. The division between the rhythm guitars, lead and strings remains
  an estimate.
- `engine.c` drives the same C instrument and insert cores as the live project.
  No VST SDK, previous renders, external samples, model service or DAW is needed
  to build. The compiler runs in a temporary directory.

### Optional fitting and blind comparisons

For fitting, install PyTorch separately. Use an aligned local recording you have
permission to use and matching JSON Lines notes. Each row gives the start and
end in seconds, MIDI key and velocity. Keep the output separate from the shipped
weights and pass it to the `pick` command with `--weights`.

```sh
python -m offline.fit ../Exposed.wav songs/horizons/notes/Arpeggio.jsonl ../Fit.npz --duration 11.75
```

For a blind test, install `pyloudnorm` and save a list like this in
`trials.json`. Supply aligned 44.1 kHz stereo files. Use at least 0.4 seconds
per trial.

```json
[
  {
    "id": "turn",
    "start": 11.77,
    "duration": 3.94,
    "audio": {
      "reference": "../Reference.wav",
      "first": "../First.wav",
      "second": "../Second.wav"
    },
    "repeat": "second"
  }
]
```

```sh
python -m offline.panel trials.json ../Listening ../key.json
```

Give the reviewer just the listening folder. R is the reference. Randomized
letters denote alternatives. A repeat can hide the reference or duplicate a
candidate. The script checks loudness after writing the WAV files to within 0.05
LU. Compare the answers with the private key after the reviewer commits to a
ranking. Keep private recordings and test excerpts out of git.

In 2.6, two AI listeners compared short level-matched excerpts against Studio
2.5. Both preferred the new strums, the accents at the break and the shorter
crash in isolation. They could barely distinguish the first crash versions under
the guitars. The two lighter strumming variants tied. The final mix uses the one
with a little more pick definition and a further bass adjustment on the floor
tom. These tests cover a few passages with one model family.

## Optional softer verse take

The 2.7 release keeps the brighter clean chords. The branch also offers a
rounder version with gentler attacks at 1:13–1:17. From the branch's `studio/`
directory, point the command at the unpacked offline project or a fresh 2.7
build. Choose a separate folder for the result.

```sh
python -m offline.soft_chords ../Horizons ../Soft
```

Open `Soft/Horizons.RPP` to play the new tracking mix. The command keeps all
other tracks intact, changes the clean guitar DI and amp voicing, and writes the
listening master alongside the project. It uses the project audio and standard
Horizons routing. It does not import custom edits from a DAW mixer. For a
replacement live DI, use `soft_chords.shade` on the clean reamp output to keep
the tone and your own picking dynamics.
