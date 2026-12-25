# Studio and the Horizons song repository

PR #326 already contains the renderer, plug-ins, score exporters and the band
arrangement through `9db3cdaa`. This follow-up covers delivery and a separate
mix revision. Preserve the catalogue and the original song files.

## Delivery

- Keep the reusable tools in this repository. Link the Studio documentation and
  PR to the playable edition. Preserve the release history through 2.7.
- Add a self-contained directory to a branch of `vovas-music/horizons` based on
  its original main commit `133a2722`. Include the four REAPER projects, MIDI,
  editable parts, performance choice and a path to the matching media. Open a
  draft PR. Keep both main branches unchanged.
- Put the playable session, mixes and parts on a prerelease of the song
  repository. Include the separated guide and both vocal mixes as requested.
  Exclude analysis, work prints and the private album comparison.
- Verify relative paths, the guide configuration, MIDI, the standalone parts,
  REAPER playback, the download checksums and both remote heads.

## DRY notes

The existing session writer and the band and alternate arrangement modules own
track ordering, media names and routing. Reuse those names in the song package.
Share one set of media between projects and keep each alternate print once. Keep
the renderer and its tests here. Pin the source revision from the song
repository so the package stays reproducible without a fork of the tools. Keep
the existing song definition here as the build fixture.

## Balance follow-up

Preserve the earlier A/B vocal masters and the wide band take as C in one
comparison. Add a separate, reversible pass for the requested EQ and dynamics
changes. Compare the album, band and revision at matched loudness. Keep the
original audio out of the instrumental. Use the existing band takes and master
chain. Preserve all MIDI, direct recordings and the guide vocal.

## Verification

The [song branch](https://github.com/vovas-music/horizons/pull/1) has four
projects, 14 shared MIDI parts and separate TAB and staff books. All four
tracking mixes matched their unmuted track sums in Linux REAPER. Both revised
masters reproduced exactly from the 24-bit tracking renders.

Comparisons use one full-song gain per mix. Across 0:15.75–2:36, the mean
absolute difference from the album in 400 ms windows at 100 ms intervals fell
from 0.57 to 0.37 LU for the vocal mix. The opening of the break retains about
2.5 dB extra at 110–180 Hz. The instrumental build reads no vocal or album
samples. A separated reference can miss the pre-chorus guitars and parts of the
coda, so the complete mix guided those faders.

The listening pages passed switching checks in Chromium. The private page
compares the album, previous band mix and revision. The public page keeps the
earlier two masters and the wide band performance.

The
[prerelease](https://github.com/vovas-music/horizons/releases/tag/studio-band-v1)
points to `07b7d1f`. The 22 downloads passed SHA-256 verification. All six WAV
masters matched the local samples and every file in the REAPER archive matched
the checked session. The source pin is `d4e506a8`. Both pull requests are
drafts.
