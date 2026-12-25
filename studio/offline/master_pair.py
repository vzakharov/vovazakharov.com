"""Print the same stereo mix through both Horizons mastering chains."""

import argparse
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf

from .band import SR, db, eq, hip, master
from .session import write24


def earlier(x):
    """Studio 2.6.1 EQ and soft saturation at project rate."""
    x = hip(x, 26)
    x = eq(
        x,
        (40, 0),
        (74, 0.9),
        (215, 0.55),
        (400, 0.1),
        (670, 0.8),
        (960, -0.15),
        (1900, 0.85),
        (3300, 0.8),
        (4700, 0.35),
        (6480, 0.76),
        (9300, 1.2),
        (14900, -0.5),
        (18000, -4.5),
        (21000, -12),
    )
    x *= 1.96
    return (
        np.sign(x)
        * (
            0.62 * np.minimum(1, abs(x) / 0.62)
            + 0.38 * np.tanh(np.maximum(0, (abs(x) - 0.62) / 0.38))
        )
        * 0.89
    )


def matched(x):
    """One gain per take. Lower both levels together if a peak needs room."""
    if x.ndim != 2 or x.shape[1] != 2 or len(x) < SR or not np.isfinite(x).all():
        raise ValueError("Expected at least one second of finite stereo samples")
    takes = [earlier(x), master(x)]
    meter = pyln.Meter(SR)
    levels = [meter.integrated_loudness(y) for y in takes]
    if not np.isfinite(levels).all():
        raise ValueError("Mix is below the loudness gate")
    target = min(
        -11.65,
        *(loud - 1 - 20 * np.log10(abs(y).max()) for y, loud in zip(takes, levels)),
    )
    return [y * db(target - loud) for y, loud in zip(takes, levels)]


def export(source, destination):
    x, rate = sf.read(source, always_2d=True)
    if rate != SR:
        raise ValueError("Use the 44.1 kHz project rate")
    pair = matched(x)
    destination.mkdir(parents=True, exist_ok=False)
    for name, y in zip(("A-261.wav", "B-27.wav"), pair):
        write24(destination / name, y)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("destination", type=Path)
    args = cli.parse_args()
    export(args.source, args.destination)
