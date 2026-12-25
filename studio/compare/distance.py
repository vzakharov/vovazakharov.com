"""Measure average absolute band-level differences between aligned stereo files."""

import argparse
from pathlib import Path

import numpy as np
import soundfile as sf
from report import probe
from scipy import fft, signal


def edges():
    """One-third octave bands centered on 31.25 Hz through 16 kHz."""
    return np.power(2, np.arange(-15.5, 12.6) / 3) * 1000


def power_db(power):
    return 10 * np.log10(power + 1e-14)


def profile(x, rate):
    """Use complete two-second windows. No band normalization or per-window gain."""
    n = 8192
    w = np.hanning(n)
    bins = fft.rfftfreq(n, 1 / rate)
    scale = 2 / (n * (w * w).sum())
    result = []
    for pos in range(0, len(x) - 2 * rate + 1, 2 * rate):
        part = x[pos : pos + 2 * rate]
        frames = np.lib.stride_tricks.sliding_window_view(part, n, axis=0)[:: n // 4]
        p = (abs(fft.rfft(frames * w)) ** 2).mean(axis=(0, 1)) * scale
        result.append(power_db(np.histogram(bins, edges(), weights=p)[0]))
    return np.array(result)


def distance(reference, candidate, floor=-55):
    """Only the reference selects which cells are loud enough to compare."""
    valid = reference > floor
    if not valid.any():
        raise ValueError("No reference bands exceed the threshold")
    return float(np.mean(abs(candidate[valid] - reference[valid])))


def band_level(x, rate, lo=5000, hi=8000):
    freq, p = signal.welch(x.T, rate, nperseg=8192)
    power = np.histogram(freq, [lo, hi], weights=p.mean(axis=0) * freq[1])[0][0]
    return float(power_db(power))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("candidates", type=Path, nargs="+")
    parser.add_argument("--passage", nargs=2, type=float, metavar=("START", "END"))
    args = parser.parse_args()
    for i, path in enumerate([args.reference, *args.candidates]):
        info = probe(path)
        x, rate = sf.read(path)
        if i == 0:
            shape, sr = x.shape, rate
            if len(x) < 2 * rate:
                parser.error("Use a reference of at least two seconds")
            if args.passage and not (
                0 <= args.passage[0] < args.passage[1] <= len(x) / rate
            ):
                parser.error("Passage must be within the reference file")
        if x.shape != shape or rate != sr:
            parser.error("The inputs must be aligned with the same duration and rate")
        x *= 10 ** ((-16 - info["lufs"]) / 20)
        curves = profile(x, rate)
        if i == 0:
            reference = curves
        print(
            f"{path}   {info['lufs']:.2f} LUFS   mean absolute difference {distance(reference, curves):.2f} dB"
        )
        if args.passage:
            a, b = [round(t * rate) for t in args.passage]
            if b - a < 8192:
                parser.error("Passage must contain at least 8192 samples")
            section = x[a:b]
            level = band_level(section, rate)
            side = np.mean((section[:, 0] - section[:, 1]) ** 2)
            mid = np.mean((section[:, 0] + section[:, 1]) ** 2)
            if i == 0:
                target = level
            print(
                f"  5–8 kHz deviation {level - target:+.2f} dB   side/mid {power_db(side) - power_db(mid):.2f} dB"
            )


if __name__ == "__main__":
    main()
