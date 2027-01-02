"""Generate unlabeled, loudness-matched PCM comparisons with a private answer key."""

import argparse
import json
import secrets
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf

from performance import label as safe_name

RATE = 44100
METER = pyln.Meter(RATE)


def cut(path, start, duration):
    a = round(start * RATE)
    n = round(duration * RATE)
    if a < 0 or duration < 0.4:
        raise ValueError("A trial must start at or after zero and cover at least 400 ms")
    x, sr = sf.read(path, start=a, frames=n, always_2d=True)
    if sr != RATE or x.shape != (n, 2) or not np.isfinite(x).all():
        raise ValueError(f"Expected {n} stereo frames at {RATE} Hz in {path}")
    # Minimize boundary clicks without concealing the first pick.
    ramp = np.sin(np.linspace(0, np.pi / 2, 200)) ** 2
    x[: len(ramp)] *= ramp[:, None]
    x[-len(ramp) :] *= ramp[::-1, None]
    level = METER.integrated_loudness(x)
    if not np.isfinite(level):
        raise ValueError(f"Silent excerpt in {path}")
    return x * 10 ** ((-17 - level) / 20)


def create(spec, destination, answers):
    if answers.resolve().is_relative_to(destination.resolve()):
        raise ValueError("Keep the key outside the listening directory")
    if answers.exists():
        raise FileExistsError(answers)
    destination.mkdir(parents=True, exist_ok=False)
    reports = {}
    for trial in spec:
        name = safe_name(trial["id"])
        if name in reports:
            raise ValueError("Duplicate trial ID")
        paths = trial["audio"]
        items = list(paths)
        items.remove("reference")
        if "repeat" in trial:
            items.append(trial["repeat"])
        secrets.SystemRandom().shuffle(items)
        choices = {"R": "reference", **dict(zip("ABCDEFGH", items))}
        if len(choices) != len(items) + 1:
            raise ValueError("Eight choices maximum")
        tracks = {k: cut(v, trial["start"], trial["duration"]) for k, v in paths.items()}
        gain = min(1.0, 0.85 / max(np.max(abs(x)) for x in tracks.values()))
        for label, key in choices.items():
            sf.write(destination / f"{name}-{label}.wav", gain * tracks[key], RATE, subtype="PCM_16")
        reports[name] = {
            "start": trial["start"],
            "duration": trial["duration"],
            "labels": choices,
            "lufs": round(-17 + 20 * np.log10(gain), 3),
        }
    answers.write_text(json.dumps(reports, indent=2) + "\n")
    for trial in spec:
        name = trial["id"]
        report = reports[name]
        levels = [
            METER.integrated_loudness(sf.read(destination / f"{name}-{k}.wav")[0]) for k in report["labels"]
        ]
        print(name, list(report["labels"]), round(min(levels), 3), round(max(levels), 3))
        if np.ptp(levels) > 0.05:
            raise ValueError("Loudness spread above 0.05 LU")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("spec", type=Path)
    cli.add_argument("destination", type=Path)
    cli.add_argument("answers", type=Path)
    args = cli.parse_args()
    create(json.loads(args.spec.read_text()), args.destination, args.answers)
