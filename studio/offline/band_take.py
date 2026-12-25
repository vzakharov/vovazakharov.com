"""Make the heavier band arrangement from the Tight break session."""

import argparse
import shutil
from pathlib import Path

import numpy as np

from . import air, bass_hand, fill, weight
from .band import SR
from .horizons import DIRECT, SONG, Session, reamp
from .master_pair import earlier
from .session import source_file, write24, write_project

LOW = ("Low guitar L", "Low guitar R")
PAD = "Intro pad"
VOCAL = "Guide vocal"
WINDOW = slice(weight.START * SR, weight.END * SR)


def arrangement():
    song = Session(SONG, "Tight break")
    # Keep a separate MIDI lane and dry recording for each double.
    for i, key in enumerate(LOW):
        song.tracks[key] = dict(song.tracks[("Rhythm", "Rhythm II")[i]], channel=11 + i)
        song.tracks[key].pop("double_of", None)
        song.parts[key] = weight.notes()
    song.tracks[PAD] = dict(song.tracks["Strings"], channel=13)
    song.parts[PAD] = air.notes()
    song.parts["Drums"] = sorted(song.parts["Drums"] + [[125.259, 125.299, 36, 117]])
    return song


def amplify(key, dry, song):
    """The same cabinets for an aligned live DI. No notes are generated here."""
    if key in LOW:
        wet = np.zeros((len(dry), 2))
        wet[WINDOW] = weight.cabinet(dry[WINDOW], LOW.index(key))
        return wet
    wet = reamp(key, dry, song)
    if key == "Bass":
        return weight.bass_amp(wet, dry)
    if key in ("Rhythm", "Rhythm II"):
        wet[WINDOW] = weight.rhythm(wet[WINDOW], dry[WINDOW], int(key == "Rhythm II"))
    return wet


def instrument(key, song, source, media, frames):
    name = key + ".flac"
    di = key + " DI.flac"
    if key == PAD:
        result = np.zeros((frames, 2))
        result[: 18 * SR] = air.pad(song.parts[key], 18 * SR)
    elif key in LOW:
        dry = np.zeros(frames)
        dry[WINDOW] = weight.pickup(song.parts[key], LOW.index(key))
        result = amplify(key, write24(media / di, dry), song)
    elif key == "Bass":
        dry = source_file(source / di, frames, (1,))
        retake = bass_hand.play(dry, song.parts[key])
        result = amplify(key, write24(media / di, retake), song)
    else:
        result = source_file(source / name, frames, (2,))
        if key in DIRECT:
            shutil.copyfile(source / di, media / di)
        if key == "Drums":
            result = fill.perform(result, song.parts[key])
            result[WINDOW] = weight.drums(result[WINDOW], song.parts[key])
        elif key in ("Rhythm", "Rhythm II"):
            dry = source_file(source / di, frames, (1,))
            part = int(key == "Rhythm II")
            result[WINDOW] = weight.rhythm(result[WINDOW], dry[WINDOW], part)
        else:
            shutil.copyfile(source / name, media / name)
            return result
    return write24(media / name, result)


def export(source, destination, vocal=None):
    """Use only the original instrumental media and an optional aligned vocal."""
    if destination.resolve().is_relative_to(source.resolve()):
        raise ValueError("Choose a destination outside the source session")
    song = arrangement()
    frames = round(SR * song.duration)
    media = destination / "Media"
    destination.mkdir(parents=True, exist_ok=False)
    media.mkdir()
    total = np.zeros((frames, 2))
    for key in song.tracks:
        print(key, flush=True)
        total += instrument(key, song, source / "Media", media, frames)
    write24(destination / "Instrumental.wav", earlier(total))
    if vocal is not None:
        guide = source_file(vocal, frames, (1, 2))
        if guide.ndim == 1:
            guide = np.column_stack((guide, guide))
        total += write24(media / (VOCAL + ".flac"), guide)
    write24(destination / "Horizons-Tracking.wav", total)
    write_project(song, destination, (*DIRECT, *LOW), (VOCAL,) if vocal else ())


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("destination", type=Path)
    cli.add_argument(
        "--vocal", type=Path, help="Optional mix-ready vocal aligned to time zero"
    )
    cli.add_argument(
        "--reamp",
        choices=(*DIRECT, *LOW),
        help="Read a full-length DI and write a stereo file instead",
    )
    args = cli.parse_args()
    if args.reamp:
        if args.destination.exists():
            raise FileExistsError(args.destination)
        song = arrangement()
        channels = (1, 2) if args.reamp == "Lead" else (1,)
        dry = source_file(args.source, round(song.duration * SR), channels)
        write24(args.destination, amplify(args.reamp, dry, song))
    else:
        export(args.source, args.destination, args.vocal)
