"""Add a balanced band mix to a Horizons session or master a unity-gain bounce."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pyloudnorm as pyln

from .band import SR, db
from .band_eq import guitars, part
from .band_take import arrangement
from .dynamics import fader, linked
from .master_pair import earlier
from .session import source_file, write24

PAIR = ("Rhythm", "Rhythm II")
PARTS = (
    "Arpeggio",
    "Clean chords",
    "Bass",
    "Lead",
    "Low guitar L",
    "Low guitar R",
    "Coda",
    "Drums",
)


def master(x):
    """Compress the loud sections and feed the 2.6.1 chain with a level ride."""
    y = x.copy()
    linked(
        (y,),
        [
            (15.72, 62.64, -18.68, 1.66, 0.35),
            (93.86, 125.22, -18.58, 2.29, 0.53),
            (125.22, 141.04, -18.65, 1.31, 0.27),
        ],
        0.018,
        0.12,
        0.11,
        0.09,
    )
    fader(
        y,
        [
            (0, 0.02),
            (15.46, 0.02),
            (15.81, -0.38),
            (17.65, -0.34),
            (18.30, 0.72),
            (19.17, 0.68),
            (19.79, -0.29),
            (20.55, -0.25),
            (21.22, 0.45),
            (22.55, 0.42),
            (23.73, -0.19),
            (24.5, 0.49),
            (26.87, 0.65),
            (27.68, -0.52),
            (29.2, -0.42),
            (30.62, -0.76),
            (31.24, -0.58),
            (31.38, 0.03),
            (39.1, 0.03),
            (39.4, -0.17),
            (46.6, -0.17),
            (47, -0.02),
            (60.55, -0.14),
            (61.97, 0.64),
            (63.28, 1.51),
            (64.65, 0.91),
            (65.11, -0.68),
            (66.99, -0.67),
            (67.81, -1.69),
            (68.74, -1.55),
            (69.33, 0.11),
            (70.35, 0.06),
            (78.3, 0.04),
            (80.25, 0.04),
            (80.64, -0.51),
            (81.07, -0.41),
            (81.65, 0.17),
            (85.67, 0.51),
            (86.13, 0.61),
            (89.1, 0.42),
            (91.43, 0.68),
            (93.65, 0.41),
            (94.1, -0.28),
            (99.69, -0.32),
            (101, -0.46),
            (101.79, -0.24),
            (105.7, -0.21),
            (107.61, -0.48),
            (109.11, 0.16),
            (109.65, -0.18),
            (112, -0.09),
            (116.57, 0.09),
            (117.58, -0.23),
            (123.39, -0.31),
            (125.14, 0),
            (125.26, 0.51),
            (125.39, 0.51),
            (125.65, 0.24),
            (126.07, 0.3),
            (127.18, -0.34),
            (128.19, -0.25),
            (128.59, -0.23),
            (131, 0.11),
            (132.71, 0.12),
            (133.19, -0.42),
            (135.97, -0.35),
            (137.11, -0.26),
            (139.04, -0.05),
            (140.0, -0.87),
            (140.74, -0.85),
            (141.3, 0.51),
            (143, 0.55),
            (151, 0.44),
            (157, 0.21),
            (162, 0),
        ],
    )
    y = earlier(y)
    loud = pyln.Meter(SR).integrated_loudness(y)
    if not np.isfinite(loud):
        raise ValueError("Mix is below the loudness gate")
    return y * db(min(-11.65 - loud, -1 - 20 * np.log10(abs(y).max())))


def recording(name):
    folder = "Alternates" if name in ("Lead", "Drums") else "Media"
    return f"{folder}/{name}.flac"


def routes(text):
    """Change only the prints. Retain the alternate DI, MIDI and optional guide."""
    for name in PAIR + PARTS:
        old = f'FILE "{recording(name)}"'
        if text.count(old) != 1:
            raise ValueError(f"Expected one {name} recording from Alternate.RPP")
        text = text.replace(old, f'FILE "Balanced/{name}.flac"')
    return text


def export(session):
    output = session / "Balanced.RPP"
    media = session / "Balanced"
    for path in (output, media):
        if path.exists():
            raise FileExistsError(path)
    text = routes((session / "Alternate.RPP").read_text())
    frames = round(SR * arrangement().duration)

    def read(name):
        return source_file(session / recording(name), frames, (2,))

    with TemporaryDirectory(dir=session) as tmp:
        folder = Path(tmp)
        pair = [read(k) for k in PAIR]
        guitars(*pair)
        for key, x in zip(PAIR, pair):
            write24(folder / f"{key}.flac", x)
        del pair
        for key in PARTS:
            x = read(key)
            part(key, x)
            write24(folder / f"{key}.flac", x)
        folder.rename(media)
    with output.open("x") as f:
        f.write(text)


def bounce(source, destination):
    if destination.exists():
        raise FileExistsError(destination)
    if destination.suffix.lower() != ".wav":
        raise ValueError("Use a WAV destination")
    frames = round(SR * arrangement().duration)
    x = source_file(source, frames, (2,))
    write24(destination, master(x))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "source", type=Path, help="Session directory, or the stereo REAPER print with --master"
    )
    cli.add_argument("--master", metavar="OUTPUT.wav", type=Path)
    args = cli.parse_args()
    if args.master:
        bounce(args.source, args.master)
    else:
        export(args.source)
