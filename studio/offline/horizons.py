"""Build the offline edition from editable notes, oscillator weights and Studio's synth cores."""

import argparse
from pathlib import Path

import numpy as np

from session import Session

from . import band, engine, interlude, pick
from .band import SR
from .interlude import apply_break
from .session import import_midi, midi_events, source_file, write24, write_project

SONG = Path(__file__).resolve().parents[1] / "songs" / "horizons"
DIRECT = ("Arpeggio", "Clean chords", "Rhythm", "Rhythm II", "Lead", "Bass")
DI_SCALE = 0.75


def riff(seconds, pickup=False):
    """Use the leaner 2.2 voicing for four bars. Change playing style before switching amps."""
    times = (30.90, 31.25, 39.35, 39.55) if pickup else (31.25, 31.385, 39.16, 39.35)
    return np.interp(seconds, times, [0, 1, 1, 0])


def reamp(key, dry, song):
    """Return one post-fader stereo print from an aligned recording."""
    if key == "Arpeggio":
        t = np.arange(len(dry)) / SR
        level = band.contour(
            t, [(0, 1), (15.71, 1), (16, 0.94), (38, 0.93), (40, 0.60), (62.2, 0.6), (62.8, 1)]
        )
        return pick.room(dry) * (0.55 * level * (1 - 0.42 * riff(t)))[:, None]
    if key in ("Rhythm", "Rhythm II"):
        raw = dry / DI_SCALE
        wet = band.amp(raw, int(key == "Rhythm II"))
        n = min(len(raw), 40 * SR)
        classic = engine.insert(song, key, raw[:n])
        wet[:n] += (1.02 * classic - wet[:n]) * riff(np.arange(n) / SR)[:, None]
        return apply_break(key, wet, None)
    if key == "Lead":
        return apply_break(key, np.zeros((len(dry), 2)), None, live=dry)
    if key == "Bass":
        wet = engine.insert(song, key, dry)
        wet = band.eq(wet, (30, -1), (55, 0.7), (80, -0.5), (125, 1), (230, 1.5), (490, 2))
        return apply_break(key, wet, None)
    if key == "Clean chords":
        return engine.insert(song, key, dry)
    raise ValueError(key)


def clean(notes, length, weights):
    with np.load(weights, allow_pickle=False) as model:
        return pick.guitar(notes, model, length)


def pickup(song, key, frames):
    notes = np.asarray(song.parts[key])
    if key == "Arpeggio":
        return clean(notes, song.duration, SONG / "pick.npz")
    if key == "Lead":
        dry = np.zeros((frames, 2))
        region = slice(interlude.START * SR, interlude.END * SR)
        dry[region] = interlude.voices(notes, len(dry[region]), True)
        return dry
    original = engine.instrument(song, key, frames)
    if key in ("Rhythm", "Rhythm II"):
        # Keep each player's own MIDI for both the waveguide and the additional modal layer.
        layer = band.guitar_di(original, int(key == "Rhythm II"), notes)
        return DI_SCALE * (layer + (original - layer) * riff(np.arange(frames) / SR, pickup=True))
    return original


def backing(song, key, frames):
    notes = np.asarray(song.parts[key])
    wet = engine.insert(song, key, engine.instrument(song, key, frames))
    if key == "Drums":
        kit = band.kit(wet, notes)
        wet = kit + (wet - kit) * riff(np.arange(frames) / SR)[:, None]
    elif key == "Strings":
        wet = band.eq(wet, (90, 0.4), (400, 0.4), (760, -0.4), (1530, -2.6), (3200, -5.7), (6200, -5.8))
        wet *= band.contour(
            np.arange(frames) / SR,
            [(15, 0.63), (29, 0.63), (31, 0.75), (35, 0.75), (39, 0.98), (40, 1)],
        )[:, None]
    return apply_break(key, wet, notes)


def build(destination, midi=None):
    song = Session(SONG)
    if midi:
        import_midi(song, midi)
    frames = round(SR * song.duration)
    mix = np.zeros((frames, 2))
    media = destination / "Media"
    destination.mkdir(parents=True, exist_ok=False)
    for key in song.tracks:
        print(key, flush=True)
        if key in DIRECT:
            dry = write24(media / (key + " DI.flac"), pickup(song, key, frames))
            wet = reamp(key, dry, song)
        else:
            wet = backing(song, key, frames)
        mix += write24(media / (key + ".flac"), wet)
    write24(destination / "Horizons-Tracking.wav", mix)
    write24(destination / "Horizons.wav", band.master(mix))
    write_project(song, destination, DIRECT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="operation", required=True)
    for cmd in ("build", "reamp", "pick"):
        sub = subs.add_parser(cmd)
        if cmd != "build":
            sub.add_argument("source", type=Path)
        sub.add_argument("destination", type=Path)
        if cmd == "build":
            sub.add_argument("--midi", type=Path)
        if cmd == "reamp":
            sub.add_argument("part", choices=DIRECT)
        if cmd == "pick":
            sub.add_argument("--track", default="Arpeggio")
            sub.add_argument("--weights", type=Path, default=SONG / "pick.npz")
            sub.add_argument("--seconds", type=float, default=168.0)
    args = parser.parse_args()
    if args.operation == "build":
        build(args.destination, args.midi)
        return
    if args.destination.exists():
        raise FileExistsError(args.destination)
    if args.operation == "reamp":
        song = Session(SONG)
        channels = (1, 2) if args.part == "Lead" else (1,)
        dry = source_file(args.source, round(SR * song.duration), channels)
        result = reamp(args.part, dry, song)
    else:
        events = midi_events(args.source, args.track)
        if np.max(events[:, 1]) > args.seconds:
            raise ValueError("MIDI exceeds requested duration")
        result = clean(events, args.seconds, args.weights)
    write24(args.destination, result)


if __name__ == "__main__":
    main()
