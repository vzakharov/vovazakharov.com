# Studio

## Hybrid sessions and reusable tracks

[Horizons · Hybrid](https://github.com/vovas-music/horizons/tree/studio-hybrid-v1/Studio)
contains the performance, the session files and the one-command installer. The
[instrument and processor sources](plugins/) live here. The installer uses the
published 1.3.0 binaries from this repository's Studio 2.7 release.

From this directory, install Mido 1.3.3 and use fresh output directories.

```sh
python hybrid.py ../horizons/Studio/Source build/arrangement
python hybrid.py songs/horizons build/starter --starter
```

- **Hybrid.RPP** starts with stereo prints and the editable guide fader. Select
  a track and run [switch.lua](switch.lua) from REAPER's action list to toggle
  that part between the print and live folder. You can also mute one and unmute
  the other manually. A print already includes amplification. Only the MIDI
  instrument, recorded DI and live input feed the separate amp.
- **Live.RPP** plays the same embedded MIDI with no audio dependency. The
  real-time voices have their own tone and dynamics. The detailed offline
  performance adds articulations, rooms and section-specific processing.
- **New song.RPP** starts at 120 BPM with empty tracks. Import any individual
  track template or FX chain into another project. The blank export uses track
  definitions only and omits notes, markers, recordings and automation.

The two arrangement files come from `song.json` and `notes/<track>.jsonl`. Rows
contain start and end in seconds, MIDI pitch and velocity. Each track specifies
its print path and each recordable track has a DI path. The optional guide has a
file and an envelope of time and dB pairs. The offline media stay separate. Copy
the projects alongside the relative media directories to hear the prints.
Editing the MIDI changes the live performance only.

To rebuild the revised clean guitar from the Band edition with the offline
dependencies installed, use a fresh destination.

```sh
python -m offline.detail ../horizons/Studio build/Detail/Arpeggio.flac
```

## Band edition

[Horizons · Band edition](https://github.com/vovas-music/horizons/releases/tag/studio-band-v1)
includes four related REAPER projects, vocal and instrumental mixes, editable
MIDI and separate staff and TAB books. Open `Balanced.RPP` for the
[revised mix](offline/README.md#balanced-mix). The
[song files](https://github.com/vovas-music/horizons/tree/studio-band-v1/Studio)
belong to the original recording repository. The instruments, effect chains,
[band renderer](offline/README.md#heavier-band-arrangement),
[engraving tools](songs/horizons/README.md#separate-guitar-and-bass-parts) and
[listening tools](compare/README.md) live here.

## Earlier offline and live projects

[Horizons · Studio 2.7](https://github.com/vzakharov/vovazakharov.com/releases/tag/horizons-studio-v2.7)
has two REAPER projects. Both include the same eleven MIDI parts and work with
the same [sheet music](songs/horizons/README.md).

- **Horizons-Offline.zip** plays the detailed listening arrangement as stems. It
  includes six dry tracks and works without plug-ins. Use the
  [offline guide](offline/README.md) to edit, reamp or master the song.
- **Horizons-Live.zip** plays MIDI through the real-time VST3s. Use this version
  to track instruments or play new parts. It sounds different. The offline build
  adds detailed guitar articulation, modeled cymbal pairs, a verse-specific
  keyboard performance and mix automation.

To compare three aligned mixes by ear and inspect the waveforms, spectra and
stereo image, build a [private listening page](compare/README.md).

## Real-time edition

Plug-in version 1.3.0 adjusts the high E in HzPick, adds damping to low HzAir
notes at low Tone and high Attack speed, and reshapes the cabinet response in
HzGlass and HzIron. The part names and plug-in IDs are unchanged.

## Play or record

Open `Studio/Horizons.RPP` after installing the 12 bundles for your platform.
The MIDI is embedded. The separate type 1 MIDI file carries the same notes,
clock and markers. Loading both at once will double every part. For playback
without plug-ins, use the offline project.

| Computer             | Bundle directory   | VST3 location                        |
| -------------------- | ------------------ | ------------------------------------ |
| Apple Silicon        | aarch64-macos      | `~/Library/Audio/Plug-Ins/VST3`      |
| Intel Mac or Rosetta | x86_64-macos       | `~/Library/Audio/Plug-Ins/VST3`      |
| Linux x86-64         | x86_64-linux       | `~/.vst3`                            |
| Windows x64          | x86_64-windows-gnu | `C:\Program Files\Common Files\VST3` |

Keep each .vst3 bundle intact. Rescan in REAPER under Preferences → Plug-ins →
VST. Search the FX browser for Horizons. The builds share class IDs with the
previous version. Keep a backup of the old bundles if you need the earlier tone.
Load only one version at a time. Linux x86-64 was tested in REAPER 7.86. The
Windows and macOS bundles are untested on native hosts. They have no publisher
signature or Apple notarization. On a Mac the native build below also performs
local ad hoc signing.

Each folder has a source child and a separate processor on the parent. For
example, to replace the rhythm part, mute **Rhythm / MIDI**, unmute **Rhythm /
Live DI**, choose a mono instrument input and arm just that child. Leave
**Rhythm / HzIron** on. Match the input gain before adjusting the amp, then use
the folder fader for balance. The same setup works for arpeggio, clean chords,
lead and bass. The empty vocal track sits outside all folders. The FX chains
directory contains one reusable parent preset per part.

Rhythm and Rhythm II are separate performances panned left and right. You can
replace one at a time. Record two different takes for the wide sound. If you
only want one guitar, mute the other folder and centre the one you keep.

| Source   | Dry signal                            | Suggested insert                    |
| -------- | ------------------------------------- | ----------------------------------- |
| HzPick   | Plucked guitar pickup                 | HzGlass clean amp and modulation    |
| HzBridge | Rhythm guitar bridge pickup           | HzIron overdrive and stereo cabinet |
| HzNeck   | Lead pickup                           | HzSolo lead amp and stereo cabinet  |
| HzBass   | Bass pickup                           | HzBassAmp parallel drive            |
| HzKit    | Drum heads, shells, wires and cymbals | HzSpace room                        |
| HzKeys   | Struck resonators                     | HzSpace                             |
| HzAir    | Sustained oscillator pairs            | HzSpace                             |

All controls use REAPER's own UI. Output is unity at 50%. Tone, touch and
sustain shape new strikes. On HzAir, turn Tone above 50% to bring in a second
bowed voice. HzGlass has a Compression control. The other processors offer gain
or decay. Each has a room send. The pickups produce dual mono. All amp, cabinet
and room processing is downstream. The instruments accept MIDI note events and
velocity. There is no album audio, sample library, vocal mask or backing track
in the project.

## How the sound was built

HzBridge and HzNeck model a string vibrating in two planes. Pick position and
the distance to the pickup change which harmonics survive as you move up the
neck. Lower velocities damp the rhythm strings. The drive stages run at four
times the host rate. HzPick uses decaying partials shaped by the exposed intro.
The kit synthesizes the drum heads and the snare wires separately.

Useful references include Julius Smith on
[string motion](https://www.dsprelated.com/freebooks/pasp/Coupled_Horizontal_Vertical_Waves.html)
and
[nonlinear processing](https://www.dsprelated.com/freebooks/pasp/Memoryless_Nonlinearities.html),
J. Donald Tillman on
[pickup position](https://www.till.com/articles/PickupResponse/) and Gordon Reid
on
[snare](https://www.soundonsound.com/techniques/synthesizing-drums-snare-drum)
and [kick](https://www.soundonsound.com/techniques/synthesizing-drums-bass-drum)
synthesis. We compared [STK Twang](https://github.com/thestk/stk) on the same
intro notes and [Guitarix](https://guitarix.org/) on the same dry guitar. We
kept HzPick and HzIron for this song. Both comparisons are independent of the
build.

## Build and test

Run these commands from this directory with Python 3.10+ and a C11 compiler. The
Python session exporter needs only Mido. NumPy, SoundFile and SciPy support the
print checks and listening master.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python plugins/build.py
python session.py songs/horizons build/Horizons --alternates
python -m unittest discover -s tests
```

The build verifies a pinned [Steinberg C interface](plugins/sdk.py) header using
SHA-256. It downloads the header on the first build, or reads it from
`build/sdk/vst3_c_api.h` for offline builds. Keep the
[Steinberg license](plugins/Steinberg-LICENSE.txt) with redistributed bundles.
Native builds use `CC` or `cc` with GCC-style flags. For cross builds install
`ziglang==0.14.1` and pass a target from the table, for example
`python plugins/build.py aarch64-macos`. The output is under `build/<target>`.
The VST3 class order in `plugins/catalog.py` is persistent across sessions.

## Reuse the setup for another performance

1. Make a folder with a `song.json` and a `notes/` directory, following
   [the Horizons settings](songs/horizons/song.json). The exporter accepts
   fixed-tempo 4/4 with an optional sixteenth-note alignment bar. Tempo is
   microseconds per quarter, pickup and duration are seconds, and master is a
   linear gain. Use zero pickup for an immediate start.
2. Use a unique track name for each lane. Set its source, insert, fader in dB,
   pan from −1 to +1, RGB color, zero-based MIDI channel and optional live input
   path (`live`). The four normalized values in `controls` and `insert` follow
   the plug-in UI order. Each defaults to 0.5.
3. Put the existing performance for each lane in `notes/<track name>.jsonl`.
   Each line is a JSON array of start seconds, end seconds, MIDI key and
   velocity. Times include the lead-in. End a note by the next attack of the
   same key. Alternate files replace onsets in half-open time ranges. To double
   a part, give the second track `"double_of": "Rhythm"` and an integer
   `"seed": 1703` in place of its own note file. The exporter applies alternate
   edits first, then varies attack timing, accents and releases for the double.
   Both MIDI tracks can be edited independently in REAPER.
4. Run `python session.py songs/<folder> build/<session> --alternates`. The
   1,920 PPQ MIDI and REAPER exports use the same event list. The session
   exporter writes no recorded audio. Keep generated files under `build/`.

## Print an existing session

With the bundles installed and scanned, pass the path to the REAPER executable.
Use a fresh destination. The print script renders the tracking mix and each
source in isolation. It checks the dry and processed projects against the
tracking print. Some offline bounces briefly change one channel on panned
tracks. The exporter requires two sample-identical passes of the tracking mix,
panned stems and reamped project. Silence, clipping, inconsistent renders or a
failed null check stop the export.

```sh
python prints.py songs/horizons build/prints --reaper /path/to/reaper
python master.py build/prints/Horizons-Tracking.wav build/Horizons.wav
```

Dry recordings are 24-bit FLAC, mono for DI and stereo elsewhere. Their project
restores the inserts and mixer settings. The stereo printed stems already
include the master fader and add at unity. Both use 44.1 kHz. The listening WAV
adds fixed equalization, gain and peak shaping. Use the tracking WAV for
overdubs.
