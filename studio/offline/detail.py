"""Reamp the clean DI for both statements of the riff in the Detail mix."""

import argparse
import io
from pathlib import Path

import numpy as np
import soundfile as sf

from . import band_eq, double, ring
from .band import SR, contour
from .session import source_file, write24

SUSTAIN = [
    (15.40, 0),
    (15.75, 0.28),
    (23.60, 0.29),
    (29.43, 0.30),
    (31.12, 0.28),
    (31.42, 0.84),
    (35.25, 0.84),
    (39.1, 0.78),
    (39.45, 0.82),
    (42.9, 0.76),
    (44.5, 0.76),
    (46.3, 0.80),
    (47, 0.89),
    (47.96, 1),
    (54, 1),
    (55, 0.72),
    (59, 0.8),
    (60.95, 1),
    (62.2, 0.9),
    (62.7, 0),
]
BLEND = [
    (15.37, 0),
    (15.52, 0.83),
    (30.75, 0.83),
    (31.385, 0.907),
    (39.1, 0.907),
    (39.45, 0.935),
    (46.55, 0.935),
    (47.05, 0),
]


def arpeggio(folder, destination):
    if destination.exists() or destination.suffix.lower() != ".flac":
        raise ValueError("Choose a fresh FLAC destination")
    original = source_file(folder / "Balanced/Arpeggio.flac", 168 * SR, (2,))
    dry = source_file(folder / "Media/Arpeggio DI.flac", 168 * SR, (1,))
    pre = double.reamp(dry[: 66 * SR])
    t = np.arange(len(pre)) / SR
    revised = ring.swell(pre, t, SUSTAIN)
    band_eq.part("Arpeggio", revised)
    # Retain the audition's 24-bit intermediate, including the short
    # crossfades into the existing pickup and the second riff.
    x = original[: len(pre)]
    fade = contour(t, [(15.37, 0), (15.42, 1), (46.98, 1), (47.05, 0)])
    with io.BytesIO() as intermediate:
        sf.write(
            intermediate, x + fade[:, None] * (revised - x), SR, "PCM_24", format="WAV"
        )
        intermediate.seek(0)
        take, _ = sf.read(intermediate)
    x += contour(t, BLEND)[:, None] * (take - x)
    write24(destination, original)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("session", type=Path)
    cli.add_argument("destination", type=Path)
    args = cli.parse_args()
    arpeggio(args.session, args.destination)
