"""Generate an optional softer verse guitar from the 2.7 offline session."""

import argparse
import shutil
from pathlib import Path

import numpy as np

from .balance import sweep
from .band import SR, master
from .horizons import SONG, Session, reamp
from .session import source_file, write24


def brush(dry, origin=0):
    """Slow the three attacks without moving their starts or the keyboard notes."""
    for onset, attack in [(73.431, 0.014), (74.416, 0.048), (76.364, 0.046)]:
        a = max(0, round((onset - 0.008 - origin) * SR))
        b = min(len(dry), round((onset + 1.72 * attack - origin) * SR))
        if b <= a:
            continue
        t = np.arange(a, b) / SR + origin - onset
        dry[a:b] *= np.interp(
            t, [-0.008, 0, attack * 0.68, attack * 1.72], [1, 0.09, 0.38, 1]
        )
    return dry


def shade(wet, origin=0):
    """Use a rounder amp tone for the two replies and let the room carry them."""
    sweep(
        wet,
        73.43,
        74.435,
        [(73.48, 1), (74.2, 1)],
        [
            (320, 1),
            (570, -0.5),
            (860, 1.3),
            (1150, 3.8),
            (1560, 3.4),
            (2010, -0.7),
            (2540, -5),
            (4500, -6.5),
            (8100, -6),
        ],
        0.9,
        -0.5,
        origin,
    )
    sweep(
        wet,
        74.31,
        78.326,
        [(74.402, 1), (76.26, 1), (76.375, 0.81), (77.9, 0.85)],
        [
            (225, 4),
            (330, 3),
            (445, 1),
            (510, -2),
            (610, -2.5),
            (840, -3.3),
            (1100, -6),
            (1550, -11.2),
            (1900, -15),
            (3120, -16),
            (5300, -13),
        ],
        0,
        -1.7,
        origin,
    )
    sweep(
        wet,
        73.43,
        74.435,
        [(73.48, 1), (74.2, 1)],
        [
            (250, 0),
            (345, 7.5),
            (420, 4),
            (516, -3.6),
            (610, 0.5),
            (710, 0.66),
            (1100, 0),
            (1550, 0),
        ],
        2.3,
        -0.25,
        origin,
    )
    sweep(
        wet,
        74.33,
        78.326,
        [(74.406, 1), (76.17, 1), (76.375, 0.85), (77.9, 0.85)],
        [(225, -1), (325, 4.7), (445, 1), (510, -1), (650, 2.1), (780, 1), (2000, 1.4)],
        3.8,
        0.4,
        origin,
    )
    return wet


def export(source, destination):
    """Make an independent session. Keep the original DI and prints intact."""
    song = Session(SONG)
    frames = round(SR * song.duration)
    key = "Clean chords"
    if destination.resolve().is_relative_to(source.resolve()):
        raise ValueError("Choose a destination outside the source session")
    destination.mkdir(parents=True, exist_ok=False)
    for name in ("Horizons.RPP", "Horizons.mid"):
        shutil.copyfile(source / name, destination / name)
    media = destination / "Media"
    media.mkdir()
    for path in (source / "Media").glob("*.flac"):
        if path.stem not in (key, key + " DI"):
            shutil.copyfile(path, media / path.name)
    name = key + " DI.flac"
    dry = source_file(source / "Media" / name, frames, (1,))
    pickup = write24(media / name, brush(dry))
    total = write24(media / (key + ".flac"), shade(reamp(key, pickup, song)))
    for other in song.tracks:
        if other != key:
            total += source_file(media / (other + ".flac"), frames, (2,))
    write24(destination / "Horizons-Tracking.wav", total)
    write24(destination / "Horizons.wav", master(total))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("destination", type=Path)
    args = cli.parse_args()
    export(args.source, args.destination)
