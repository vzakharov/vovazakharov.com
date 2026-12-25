"""Feed the same MIDI and signal chain as the real-time project to Studio's C synthesis cores."""

import os
import struct
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from performance import DEFAULT, PPQ
from plugins.catalog import NAMES

from .band import SR


def schedule(song, key):
    # REAPER aligns the beginning of a MIDI item to a whole sample first.
    zero = round(song.pickup * SR)
    ticks = 0
    events = []
    for delta, opcode, pitch, velocity in song.events(key):
        ticks += delta
        if opcode != 176:
            sample = zero + round(ticks * song.tempo * SR / (PPQ * 1e6))
            events.append((sample, pitch, velocity))
    return events


def render(name, params, frames, events=(), audio=None):
    """Compile one voice in a private directory. No plug-in installation or user cache."""
    src = Path(__file__).resolve()
    data = struct.pack("=4d3i", *params, SR, frames, len(events))
    data += np.asarray(events, dtype=np.int32).tobytes()
    if audio is not None:
        if audio.ndim == 1:
            audio = np.column_stack((audio, audio))
        if audio.shape != (frames, 2):
            raise ValueError("Expected mono or stereo input")
        data += np.asarray(audio, dtype=np.float32).tobytes()
    with TemporaryDirectory() as tmp:
        exe = Path(tmp) / ("synth.exe" if os.name == "nt" else "synth")
        subprocess.run(
            [
                os.environ.get("CC", "cc"),
                "-O3",
                "-std=c11",
                "-ffp-contract=off",
                f"-DVOICE={NAMES.index(name)}",
                src.with_suffix(".c"),
                src.parents[1] / "plugins/Synth.c",
                "-o",
                exe,
                "-lm",
            ],
            check=True,
        )
        result = subprocess.run([exe], input=data, stdout=subprocess.PIPE, check=True)
    return np.frombuffer(result.stdout, dtype=np.float32).reshape(frames, 2)


def instrument(song, key, frames, exclude=()):
    track = song.tracks[key]
    # Keep the kit's voice allocation and noise sequence when replacing the
    # cymbals. Removing their MIDI events changes the beater and wire sounds.
    events = [
        (at, -1 - pitch if pitch in exclude else pitch, velocity)
        for at, pitch, velocity in schedule(song, key)
    ]
    audio = render(track["instrument"], track.get("controls", DEFAULT), frames, events)
    if track["live"]:
        if not np.array_equal(audio[:, 0], audio[:, 1]):
            raise ValueError(f"Expected a mono pickup for {key}")
        return audio[:, 0]
    return audio


def insert(song, key, dry):
    track = song.tracks[key]
    wet = render(track["effect"], track.get("insert", DEFAULT), len(dry), audio=dry)
    pan = track["pan"]
    return wet * (song.master * 10 ** (track["db"] / 20) * np.clip([1 - pan, 1 + pan], 0, 1))
