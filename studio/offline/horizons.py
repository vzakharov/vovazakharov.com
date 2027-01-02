"""Build the offline edition from editable notes, oscillator weights and Studio's synth cores."""

import argparse
from pathlib import Path

import numpy as np

from session import Session

from . import (
    accompaniment,
    balance,
    band,
    bronze,
    coda,
    double,
    engine,
    hands,
    interlude,
    legato,
    low_keys,
    mix,
    pick,
    pocket,
    ring,
    roll,
    shells,
    verse_bass,
)
from .band import SR
from .interlude import apply_break
from .session import import_midi, midi_events, source_file, write24, write_project

SONG = Path(__file__).resolve().parents[1] / "songs" / "horizons"
DIRECT = ("Arpeggio", "Clean chords", "Rhythm", "Rhythm II", "Lead", "Bass")
DI_SCALE = 0.75


def reamp(key, dry, song):
    """Return one post-fader stereo print from an aligned recording."""
    return balance.finish(key, chain(key, dry, song))


def chain(key, dry, song):
    if key == "Arpeggio":
        return ring.swell(double.reamp(dry), np.arange(len(dry)) / SR)
    if key in ("Rhythm", "Rhythm II"):
        wet = mix.rhythm_print(dry / DI_SCALE, int(key == "Rhythm II"))
        return legato.reamp(key, dry / DI_SCALE, apply_break(key, wet, None))
    if key == "Lead":
        return legato.reamp(key, dry, np.zeros((len(dry), 2)))
    if key == "Bass":
        wet = engine.insert(song, key, dry)
        wet = band.eq(wet, (30, -1), (55, 0.7), (80, -0.5), (125, 1), (230, 1.5), (490, 2))
        return accompaniment.balance(
            key, apply_break(key, mix.bassmix(wet, np.arange(len(dry)) / SR), None)
        )
    if key == "Clean chords":
        return mix.clean_chords(engine.insert(song, key, dry))
    raise ValueError(key)


def clean(notes, length, weights):
    with np.load(weights, allow_pickle=False) as model:
        return pick.guitar(notes, model, length)


def pickup(song, key, frames):
    notes = np.asarray(song.parts[key])
    if key == "Arpeggio":
        return ring.upper(clean(notes, song.duration, SONG / "pick.npz"), notes)
    if key == "Lead":
        dry = np.zeros((frames, 2))
        region = slice(interlude.START * SR, interlude.END * SR)
        dry[region] = legato.lead_di(notes, len(dry[region]))
        return dry
    original = engine.instrument(song, key, frames)
    if key in ("Rhythm", "Rhythm II"):
        part = int(key == "Rhythm II")
        dry = legato.shape_rhythm(mix.rhythm_pickup(original, part, notes), part, notes)
        return DI_SCALE * pocket.rhythm(dry, part, notes)
    if key == "Bass":
        return pocket.bass(verse_bass.pickup(original, notes), notes)
    return original


def backing(song, key, frames):
    notes = np.asarray(song.parts[key])
    exclude = bronze.PLATES if key == "Drums" else ()
    dry = engine.instrument(song, key, frames, exclude)
    if key == "Low keys":
        dry = low_keys.perform(dry, notes)
    if key == "Coda":
        dry = coda.perform(dry, notes)
    wet = engine.insert(song, key, dry)
    if key == "Low keys":
        wet = low_keys.narrow(wet)
    if key == "Drums":
        kit = band.kit(wet, notes)
        wet = mix.kitmix(kit, np.arange(frames) / SR)
        wet = verse_bass.drum_body(wet, notes)
        wet = hands.build(wet, notes)
        wet = roll.build(wet, notes)
        wet = accompaniment.balance(key, apply_break(key, wet, notes), notes)
        return balance.finish(key, shells.heads(wet, notes) + bronze.overheads(notes, frames))
    elif key == "Strings":
        wet = band.eq(wet, (90, 0.4), (400, 0.4), (760, -0.4), (1530, -2.6), (3200, -5.7), (6200, -5.8))
        wet *= band.contour(
            np.arange(frames) / SR,
            [(15, 0.63), (29, 0.63), (31, 0.75), (35, 0.75), (39, 0.98), (40, 1)],
        )[:, None]
    return balance.finish(key, accompaniment.balance(key, apply_break(key, wet, notes), notes))


def build(destination, midi=None):
    song = Session(SONG)
    if midi:
        import_midi(song, midi)
    frames = round(SR * song.duration)
    total = np.zeros((frames, 2))
    media = destination / "Media"
    destination.mkdir(parents=True, exist_ok=False)
    for key in song.tracks:
        print(key, flush=True)
        if key in DIRECT:
            dry = write24(media / (key + " DI.flac"), pickup(song, key, frames))
            wet = reamp(key, dry, song)
        else:
            wet = backing(song, key, frames)
        total += write24(media / (key + ".flac"), wet)
    write24(destination / "Horizons-Tracking.wav", total)
    write24(destination / "Horizons.wav", band.master(total))
    write_project(song, destination, DIRECT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="operation", required=True)
    for cmd in ("build", "reamp", "pick", "master"):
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
    if args.operation == "master":
        result = band.master(source_file(args.source, round(SR * Session(SONG).duration), (2,)))
    elif args.operation == "reamp":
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
