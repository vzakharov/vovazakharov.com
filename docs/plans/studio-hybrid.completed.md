# Editable Studio sessions

[Studio PR](https://github.com/vzakharov/vovazakharov.com/pull/326) ·
[Song PR](https://github.com/vovas-music/horizons/pull/1)

Add an empty REAPER starter and a project exporter here. Keep the 14-part
performance, vocal rides, session files and setup entry point in the song
repository. Use a pinned version of the tools. Keep existing projects and
release assets playable. Leave both main branches unchanged.

## Decisions

- A new hybrid project starts on the revised prints. Provide a MIDI-only
  instrument project as well. A printed child bypasses all amplification. MIDI
  instruments and replacement pickups share the amp on their own folder. Expose
  per-part switching and document an all-live path.
- Keep the two accepted listening changes. Use clip 26's sustained arpeggio and
  clip 27's guide fader rides. Keep dry audio intact. Render from the project to
  check the default mix.
- Make setup explicit, verifiable and safe to rerun. Stop on conflicting user
  files. Support existing archives, native platform selection and a manual
  install. Never install code merely on opening a project.
- Check every live instrument in REAPER, the source round trip, default routing,
  archives, checksums and the instructions from a fresh checkout.

## DRY notes

Use the existing Session writer for IDs, MIDI, plug-in state and tracks. Use the
same routing for starter templates and live folders. Share release media and
plug-in bundles across editions. The published vocal and instrumental masters
are listening references.

## Outcome

The
[Hybrid edition](https://github.com/vovas-music/horizons/releases/tag/studio-hybrid-v1)
uses song commit `4c2cd8b` and Studio commit `57db0c5f`. The two editable
projects, MIDI file and switch action rebuilt byte for byte from the pinned
source in a fresh checkout. The installer verified every supported bundle
layout. It skipped identical files, stopped on a modified recording or plug-in,
and rejected a corrupted archive. Git stayed clean after setup.

Linux REAPER played the default Hybrid tracking mix identically to Detail. With
the guide muted and all 14 parts switched to MIDI, the render matched Live
exactly. These two sound paths differ by design. The stand-alone kit keeps the
original timing in its MIDI. Both macOS targets and Windows x64 still need
native playback checks.

The chorus guide automation covers nine short passages. The first riff's clean
guitar rose from -28.71 to -25.88 LUFS, next to -25.90 for the repeat. The
revised clean print rebuilt from the released DI and previous print byte for
byte. Both listening masters measured -11.65 LUFS.

The new band score includes the extra kick, quiet pad and low guitar part. All
938 guitar and bass attacks, releases and positions compared equal across the
old and simplified player books. The shorter spelling removed 91 tied pitch
continuations. The dedicated drum chart uses two voices, a printed key and a
page turn in the rest after bar 33. All 396 strikes in its MusicXML matched the
quantized session data. The separate MIDI preserves the exact drum track and the
original clock.

The Studio suite passed 72 tests plus 9 player tests. All 19 release assets
passed verification. The two pull requests remain drafts.
