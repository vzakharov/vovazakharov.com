"""Punch in the five parts of the alternate break on a stock 2.7 session."""

import argparse
import shutil
from pathlib import Path

import numpy as np

from .band import SR, master
from .horizons import DIRECT, SONG, Session, backing, pickup, reamp
from .session import source_file, write24, write_project

# Seconds, including the two fades. Return to the original take before
# the next pick hits. A fresh synthesis can otherwise change later strokes
# because the voices draw a different amount of noise for a longer note.
CHORD = (126.13, 126.21, 127.15, 127.186)
PUNCHES = {
    "Rhythm": CHORD,
    "Rhythm II": CHORD,
    "Lead": (126.085, 126.18, 127.153, 127.178),
    "Strings": (125.91, 126.16, 127.88, 128.17),
    "Bass": (127.09, 127.17, 127.923, 127.94),
}


def punch(original, new, bounds):
    """Replace one gesture on a mono or stereo track, preserving all other samples."""
    start, stop = round(bounds[0] * SR), round(bounds[-1] * SR)
    if original.shape != new.shape or not 0 <= start < stop <= len(original):
        raise ValueError("Both takes must cover the same punch interval")
    t = np.arange(start, stop) / SR
    weight = np.interp(t, bounds, [0, 1, 1, 0])
    if original.ndim == 2:
        weight = weight[:, None]
    result = original.copy()
    result[start:stop] += weight * (new[start:stop] - original[start:stop])
    return result


def export(source, destination):
    """Retake the pickups before reamping, then print the complete new session."""
    if destination.resolve().is_relative_to(source.resolve()):
        raise ValueError("Choose a destination outside the source session")
    song = Session(SONG, "Tight break")
    frames = round(SR * song.duration)
    total = np.zeros((frames, 2))
    original = source / "Media"
    media = destination / "Media"
    destination.mkdir(parents=True, exist_ok=False)
    media.mkdir()
    for key in song.tracks:
        name = key + ".flac"
        if key not in PUNCHES:
            total += source_file(original / name, frames, (2,))
            shutil.copyfile(original / name, media / name)
            if key in DIRECT:
                di = key + " DI.flac"
                shutil.copyfile(original / di, media / di)
            continue
        if key in DIRECT:
            di = key + " DI.flac"
            dry = source_file(original / di, frames, (2,) if key == "Lead" else (1,))
            take = punch(dry, pickup(song, key, frames), PUNCHES[key])
            wet = reamp(key, write24(media / di, take), song)
        else:
            old = source_file(original / name, frames, (2,))
            wet = punch(old, backing(song, key, frames), PUNCHES[key])
        total += write24(media / name, wet)
    write24(destination / "Horizons-Tracking.wav", total)
    write24(destination / "Horizons.wav", master(total))
    write_project(song, destination, DIRECT)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("destination", type=Path)
    args = cli.parse_args()
    export(args.source, args.destination)
