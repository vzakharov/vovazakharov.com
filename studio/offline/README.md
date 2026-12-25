# Horizons · Studio 2.4

Open `Horizons.RPP` next to its `Media` folder. No plug-ins or downloads are
needed to play it. The eleven folders each play a processed stereo print at
unity. Their sum is the tracking mix. Use the WAV or MP3 master for listening.
The empty vocal track is ready to record.

Expand a folder to find its muted MIDI part. Five guitar folders and the bass
also have muted audio from before the amp. The lead is a stereo pair. The other
five are mono. Solo one dry track and unmute it to hear the pickup directly.
Leave the corresponding print muted while auditioning a replacement.

**Edits require a new render.** The 2.4 sounds run offline. The
[2.2 session](https://github.com/vzakharov/vovazakharov.com/releases/tag/horizons-studio-v2.2)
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
only the break. For real-time tracking with headphones, use the 2.2 inserts.
Reamp the dry performance here for the 2.4 mix.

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
  in the center. All three use the same replaceable DI.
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
- At 1:25 the rhythm pair brushes the upper strings, digs in as the fill ends,
  then stops for the vocal pickup. `entrance.py` creates the gestures on the dry
  side. The two amp paths and their levels remain usable on a live take.
  `mix.py` holds the section levels. Timing in these modules assumes the
  Horizons arrangement.
- The break uses two lead voices, four string players, separate room reflections
  and a ride on the final drum fill. The exact division of the upper notes and
  the articulation of the rhythm part remain estimates.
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

In a six-passage comparison with Studio 2.3, both AI reviewers identified the
hidden reference and matched the two pairs of duplicates. Both preferred the new
bass passage at 1:18. They split on the first half of the heavy riff, preferred
the previous chord attack after 0:39 and heard the guitar recede too far at
1:25. The final mix brings back the close microphone and more of the full strum.
These short tests with one model family guided the edits. They cannot establish
how real the instruments sound to a listener.
