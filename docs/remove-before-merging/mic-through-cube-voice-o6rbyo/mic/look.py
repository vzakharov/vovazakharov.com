"""Spectrograms of the recording and of what the mouth made of it, one over another."""

import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, spectrogram

out, start, end, *paths = sys.argv[1:]
start, end = float(start), float(end)
fig, axes = plt.subplots(len(paths), 1, figsize=(16, 3.2 * len(paths)), sharex=True)
for ax, path in zip(np.atleast_1d(axes), paths):
    if path.endswith(".f32"):
        x = resample_poly(np.fromfile(path, np.float32), 2, 3)
    else:
        x = wavfile.read(path)[1] / 32768
    x = x[int(start * 16000) : int(end * 16000)]
    f, t, s = spectrogram(x, 16000, "hann", 256, 224, 1024)
    s = 10 * np.log10(s + 1e-14)
    ax.pcolormesh(t + start, f, s, vmin=s.max() - 65, vmax=s.max(), cmap="magma", shading="auto")
    ax.set_title(path.split("/")[-1])
plt.tight_layout()
plt.savefig(out, dpi=70)
