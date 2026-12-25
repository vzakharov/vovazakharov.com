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
