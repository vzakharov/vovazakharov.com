"""Add two optional performances to an existing Horizons band session."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from . import hat_hand, pedal, pull
from .band import SR
from .band_take import amplify, arrangement
from .interlude import END, START
from .session import source_file, write24


def routes(text):
    """Reuse the original media and MIDI except for the three new recordings."""
    for name in ("Lead", "Lead DI", "Drums"):
        old = f'FILE "Media/{name}.flac"'
        if text.count(old) != 1:
            raise ValueError(f"Expected one original {name} recording")
        text = text.replace(old, f'FILE "Alternates/{name}.flac"')
    return text


def drums(source, song, *, tight=False):
    frames = round(SR * song.duration)
    notes = np.asarray(song.parts["Drums"])
    kit = source_file(source / "Drums.flac", frames, (2,))
    shells = pedal.shells(kit, notes, tight=tight)
    return hat_hand.perform(shells, notes, tight=tight)


def perform(source, dest, song):
    frames = round(SR * song.duration)
    write24(dest / "Drums.flac", drums(source, song))
    section = slice(START * SR, END * SR)
    dry = source_file(source / "Lead DI.flac", frames, (2,))
    dry[section] = pull.play(dry[section], song.parts["Lead"])
    dry = write24(dest / "Lead DI.flac", dry)
    wet = source_file(source / "Lead.flac", frames, (2,))
    wet[section] = amplify("Lead", dry, song)[section]
    write24(dest / "Lead.flac", wet)


def export(session):
    output = session / "Alternate.RPP"
    media = session / "Alternates"
    for path in (output, media):
        if path.exists():
            raise FileExistsError(path)
    text = routes((session / "Horizons.RPP").read_text())
    with TemporaryDirectory(dir=session) as tmp:
        folder = Path(tmp)
        perform(session / "Media", folder, arrangement())
        folder.rename(media)
    with output.open("x") as f:
        f.write(text)


def tight_kit(session):
    """Add the short kick and single hat strokes, reusing the pull-off leads."""
    output = session / "Tight kit.RPP"
    media = session / "Alternates" / "Tight drums.flac"
    for path in (output, media):
        if path.exists():
            raise FileExistsError(path)
    text = (session / "Alternate.RPP").read_text()
    old = 'FILE "Alternates/Drums.flac"'
    if text.count(old) != 1:
        raise ValueError("Expected the alternate drum recording")
    write24(media, drums(session / "Media", arrangement(), tight=True))
    with output.open("x") as f:
        f.write(text.replace(old, 'FILE "Alternates/Tight drums.flac"'))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("session", type=Path)
    cli.add_argument(
        "--tight-kit",
        action="store_true",
        help="Add a third project after rendering Alternate.RPP",
    )
    args = cli.parse_args()
    if args.tight_kit:
        tight_kit(args.session)
    else:
        export(args.session)
