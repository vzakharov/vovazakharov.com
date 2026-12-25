# Three-way listening comparison

Build one self-contained HTML file from three aligned stereo mixes. It embeds
all three recordings. Only distribute pages containing recordings you can share.
Keep generated pages out of Git.

Use the studio Python environment with `pyloudnorm>=0.2,<1` and FFmpeg with
`libmp3lame` on your path. From the repository root, run

```sh
python studio/compare/report.py bed.wav studio-261.wav studio-27.wav tmp/listen.html
```

All inputs must start at the same instant, have the same number of frames and
use the same sample rate (44.1 or 48 kHz). The tool checks the file dimensions.
It assumes you have aligned the performances. The default 168-second Horizons
preset expects an album introduction with vocal reduction starting at 0:56 in
input A. Separation can affect instruments, particularly during vocal phrases.

For the band edition, use the two older vocal masters and the featured mix as C.
The `--band` option supplies passage buttons, 320 kbps audio and a description
of the three versions. Each input must span 168 seconds.

```sh
python studio/compare/report.py A-261.wav B-27.wav Horizons-Full.wav tmp/Horizons-ABC.html \
  --band --title "Horizons · With vocals"
```

For a balance check, keep the same passage buttons and provide a new caption.
The following example embeds the full album. Keep that page private.

```sh
python studio/compare/report.py Album.flac Horizons-Full.wav Horizons-Balanced.wav tmp/Balance.html \
  --band --title "Horizons · Balance" --labels Album "Band mix" Rebalanced \
  --reference-note "A is the album. B and C use the same performance and guide vocal."
```

For a different song, supply your own title and source labels.

```sh
python studio/compare/report.py ref.wav before.wav after.wav tmp/listen.html \
  --generic --title "Mix review" --labels "Reference" "Before" "After"
```

## Audition

Open the saved file in a current desktop browser. It works offline with
JavaScript enabled. Press **Space** to play. Press **A**, **B** or **C** to
switch in place. The three decodes run on one Web Audio clock with a 12 ms
crossfade on switches. C is selected initially. The embedded MP3s use 320 kbps
with `--band` and 192 kbps otherwise. Use the WAVs for critical listening.

Select **Opening E** for 0:12 or **Low notes** for 1:13 and 1:15. Click a lane
to seek, drag horizontally to loop a selection, or use **+** and **−** to zoom
around the playhead. **Full song** restores the whole timeline. Hover a waveform
to compare loudness and width or a spectrogram to compare frequency bands.

## Measurements

- Buttons show original integrated LUFS. One gain per track matches the full
  song to −16 LUFS or lower for at least 3 dB of sample peak headroom before
  encoding. Differences in section dynamics remain audible.
- All plots use level-matched PCM. Waveforms show stereo extrema in roughly 2 ms
  intervals. The displayed vertical magnification is shared by all tracks.
- The spectrogram shows average channel power in 144 logarithmic bands from 30
  Hz to 18 kHz. Hann windows use 16,384 samples below 270 Hz, 4,096 through 1.75
  kHz and 1,024 above. The display interpolates bass and midrange power to 80
  frames per second. Bass transients will appear spread in time.
- The lower plots use 400 ms windows at 100 ms intervals. Stereo width is the
  RMS ratio of side to mid, in dB. Strongly out-of-phase material can read very
  wide. Silence leaves gaps.

## Quantify a change

From the repository root, run the following command to reproduce the tonal
comparison. Substitute any aligned stereo files. The optional time range in
seconds adds a separate 5–8 kHz level and stereo width check for a passage.

```sh
python studio/compare/distance.py bed.wav studio-261.wav studio-27.wav --passage 94 125
```

The script matches each whole file to −16 LUFS in floating point. For each
complete two-second interval it averages the stereo power spectrum using
8,192-sample Hann windows with 75% overlap. It sums power in third-octave bands
centered from 31.25 Hz through 16 kHz. A cell counts if the reference exceeds
−55 dBFS there. The result is the mean absolute difference in dB over those
cells, each weighted equally. It measures tonal balance, with limited
sensitivity to attack timing and no direct measure of realism. Inspect the
waveforms and listen as well.

## Solo room

After building the [band arrangement](../offline/README.md), run this command
from `studio/` with FFmpeg on the path.

```sh
python compare/solo.py ../Band ../Solo.html
```

The page embeds 25 excerpts across all 14 parts. It excludes the guide vocal.
Use D for a dry pickup where available, S for its stereo print and B for the
band. Each excerpt gets a constant listening gain for the selected source. Use
the session to judge the actual fader levels. When the alternate project is
present, A switches takes during the drum riff and the descending lead run. To
adapt the page to another session, change the track list and cue times in
`solo.py`. The source files must be aligned to the project clock at 44.1 kHz.
