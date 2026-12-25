"""Listening master of the synthesized session print. Requires NumPy, SoundFile and SciPy."""

import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, iirpeak, resample_poly, sosfilt


def listen(src, dst):
    x, sr = sf.read(src)
    assert sr == 44100
    x = sosfilt(butter(2, 27, fs=sr, btype="high", output="sos"), x, axis=0)
    # Corrections apply to the entire recording, with a fixed input gain.
    for f, q, db in [
        (74, 1.0, 1.1),
        (239, 0.92, 2.1),
        (970, 0.81, -1.7),
        (1870, 1.0, -0.8),
        (4250, 1.1, 2.4),
        (6300, 0.86, 1.6),
    ]:
        b, a = iirpeak(f, q, fs=sr)
        x += (10 ** (db / 20) - 1) * sosfilt(np.array([np.r_[b, a]]), x, axis=0)
    x = sosfilt(butter(2, 15100, fs=sr, btype="low", output="sos"), x, axis=0)
    # Smooth the loudest transients at four times the project rate.
    for i in range(2):
        y = resample_poly(x[:, i], 4, 1)
        y *= 1.96
        a = np.abs(y)
        y = np.sign(y) * (np.minimum(a, 0.62) + 0.38 * np.tanh(np.maximum(a - 0.62, 0) / 0.38))
        x[:, i] = resample_poly(y, 1, 4)
    x *= 0.848 / max(np.abs(resample_poly(c, 4, 1)).max() for c in x.T)
    sf.write(dst, x, sr, subtype="PCM_24")


if __name__ == "__main__":
    listen(*sys.argv[1:3])
