# Editable Studio sessions

[Studio PR](https://github.com/vzakharov/vovazakharov.com/pull/326) ·
[Song PR](https://github.com/vovas-music/horizons/pull/1)

Add an empty REAPER starter and a project exporter here. Keep the 14-part
performance, vocal rides, session files and setup entry point in the song
repository. Use a pinned version of the tools. Keep existing projects and
release assets playable. Leave both main branches unchanged.

## Decisions

- A new hybrid project starts on the revised prints. Provide a MIDI-only
  instrument project as well. A printed child bypasses all amplification.
  MIDI instruments and replacement pickups share the amp on their own folder.
  Expose per-part switching and document an all-live path.
- Keep the two accepted listening changes. Use clip 26's sustained arpeggio
  and clip 27's guide fader rides. Keep dry audio intact. Render from the
  project to check the default mix.
- Make setup explicit, verifiable and safe to rerun. Stop on conflicting
  user files. Support existing archives, native platform selection and a
  manual install. Never install code merely on opening a project.
- Check every live instrument in REAPER, the source round trip, default
  routing, archives, checksums and the instructions from a fresh checkout.

## DRY notes

Use the existing Session writer for IDs, MIDI, plug-in state and tracks.
Use the same routing for starter templates and live folders. Share release
media and plug-in bundles across editions. The published vocal and instrumental
masters are listening references.
