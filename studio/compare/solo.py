"""Build a portable switcher for short passages from the offline multitrack."""

import argparse
import base64
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pyloudnorm as pyln
import soundfile as sf

RATE = 44100
# Name of the stereo print, listening cue, start and stop in seconds.
CUES = [
    ("Lead", "Descending run", 127.91, 134.76),
    ("Lead", "Long note and answer", 134.23, 141.6),
    ("Clean chords", "Verse", 62.43, 69.8),
    ("Clean chords", "Three attacks", 70.35, 78.26),
    ("Rhythm", "Into the chorus", 84.86, 91.74),
    ("Rhythm", "Chorus", 93.7, 101.9),
    ("Rhythm II", "Main riff", 31.18, 38.93),
    ("Rhythm II", "Under the lead", 125.06, 132.4),
    ("Arpeggio", "Opening", 0, 7.98),
    ("Arpeggio", "High C and B", 8.37, 15.77),
    ("Arpeggio", "After the fill", 46.86, 54.83),
    ("Drums", "Main riff", 31.29, 37.42),
    ("Drums", "Toms", 43.46, 49.05),
    ("Drums", "Crash and roll", 124.55, 132.97),
    ("Low guitar L", "Left double", 132.85, 140.94),
    ("Low guitar R", "Right double", 125.12, 132.92),
    ("Strings", "Against the riff", 38.92, 46.18),
    ("Strings", "High answer", 133.6, 140.88),
    ("Chimes", "Verse", 66.34, 72.6),
    ("Low keys", "Last two notes", 72.22, 78.53),
    ("Coda", "Reed tone", 142.41, 150.71),
    ("Intro pad", "Under the picking", 0.1, 15.78),
    ("Bass", "Main riff", 31.29, 37.42),
    ("Bass", "Pulsing build", 78.15, 86.26),
    ("Bass", "Break", 125.02, 133.35),
]


def excerpt(path, a, b):
    x, rate = sf.read(path, start=round(a * RATE), stop=round(b * RATE), always_2d=True)
    if (
        rate != RATE
        or len(x) != round(b * RATE) - round(a * RATE)
        or x.shape[1] not in (1, 2)
    ):
        raise ValueError(f"Check the clock or channels of {path}")
    return x


def encode(x, folder):
    """Match audition levels only. Do not write into the session."""
    loudness = pyln.Meter(RATE).integrated_loudness(x)
    if not np.isfinite(loudness):
        raise ValueError("Selected an empty passage")
    y = x * min(10 ** ((-18 - loudness) / 20), 0.83 / abs(x).max())
    y[:256] *= np.linspace(0, 1, 256)[:, None]
    y[-660:] *= np.linspace(1, 0, 660)[:, None]
    wav, mp3 = folder / "cue.wav", folder / "cue.mp3"
    sf.write(wav, y, RATE, subtype="PCM_24")
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-nostdin",
            "-y",
            "-i",
            str(wav),
            "-b:a",
            "256k",
            str(mp3),
        ],
        check=True,
    )
    return base64.b64encode(mp3.read_bytes()).decode("ascii")


def build(source, dest):
    media = source / "Media"
    settings = json.loads(
        (Path(__file__).parents[1] / "songs/horizons/song.json").read_text()
    )
    band = list(settings["tracks"]) + ["Intro pad", "Low guitar L", "Low guitar R"]
    data = []
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for key, label, a, b in CUES:
            layers = {k: excerpt(media / f"{k}.flac", a, b) for k in band}
            takes = {"Solo": layers[key], "Band": sum(layers.values())}
            dry = media / f"{key} DI.flac"
            if dry.exists():
                takes["Dry"] = excerpt(dry, a, b)
            audio = {k: encode(x, folder) for k, x in takes.items()}
            alt = source / "Alternates"
            extra = {}
            if (key, label) in {
                ("Lead", "Descending run"),
                ("Drums", "Main riff"),
            } and alt.is_dir():
                new = excerpt(alt / f"{key}.flac", a, b)
                changed = {"Solo": new, "Band": takes["Band"] - layers[key] + new}
                if dry.exists():
                    changed["Dry"] = excerpt(alt / dry.name, a, b)
                extra = {"Alt" + k: encode(x, folder) for k, x in changed.items()}
                tight = alt / "Tight drums.flac"
                if key == "Drums" and tight.exists():
                    new = excerpt(tight, a, b)
                    extra["TightSolo"] = encode(new, folder)
                    extra["TightBand"] = encode(
                        takes["Band"] - layers[key] + new, folder
                    )
            data.append(
                {"key": key, "name": label, "a": a, "b": b, "audio": {**audio, **extra}}
            )
    template = Path(__file__).with_name("solo.html").read_text()
    template = template.replace(
        "/* css */", Path(__file__).with_name("solo.css").read_text()
    )
    template = template.replace(
        "<!-- player -->", Path(__file__).with_name("solo-player.html").read_text()
    )
    dest.write_text(
        template.replace("/* recordings */", json.dumps(data)), encoding="utf-8"
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    if args.output.exists() or args.output.suffix.lower() != ".html":
        cli.error("Supply a new .html file")
    build(args.source, args.output)
