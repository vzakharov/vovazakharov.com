"""Soft overlapping upper voices underneath the clean guitar introduction."""

import numpy as np

from .band import SR, hip, lop, room, side


def notes():
    # Keep common tones through the change. The last two voices yield to
    # the full band while the earlier notes still hang in the room.
    return [
        [0.19, 3.93, 69, 65],
        [0.56, 7.61, 64, 69],
        [0.89, 7.34, 59, 65],
        [1.32, 3.63, 72, 52],
        [4.08, 7.6, 67, 63],
        [5.26, 6.81, 71, 51],
        [7.89, 11.59, 65, 63],
        [8.14, 11.48, 62, 72],
        [8.44, 13.5, 60, 70],
        [8.94, 10.02, 69, 47],
        [11.77, 15.38, 64, 63],
        [12.42, 15.53, 59, 67],
        [13.77, 14.56, 72, 49],
        [14.44, 15.49, 67, 60],
    ]


def pad(events, frames):
    """A diffuse unison with a soft breath, slow tuning drift and a long decay."""
    y = np.zeros((frames, 2))
    t = np.arange(frames) / SR
    for i, (a, b, k, v) in enumerate(events):
        start = round(a * SR)
        stop = min(frames, round((b + 3.9) * SR))
        if start >= stop:
            continue
        rng = np.random.default_rng(41342 + i)
        u = t[start:stop] - a
        f = 440 * 2 ** ((k - 69) / 12)
        age = np.maximum(0, u - (b - a))
        env = (1 - np.exp(-u / rng.uniform(0.35, 0.63))) ** 2 * np.exp(-age / 0.64)
        env *= (v / 70) ** 1.65
        for pan in (-0.9, 0.61, -0.34, 0.95):
            drift = np.sin(u * rng.uniform(1, 3.2) + rng.uniform(0, 6))
            glide = rng.uniform(-0.005, 0.005) + 0.0026 * drift
            phase = np.cumsum(2 * np.pi * f / SR * (1 + glide)) + rng.uniform(0, 6)
            breath = lop(rng.normal(size=len(u)), 35)
            color = 0.77 + 0.23 * drift
            voice = np.sin(phase) + color * (
                0.52 * np.sin(2 * phase)
                + 0.31 * np.cos(3 * phase)
                + 0.14 * np.sin(5 * phase)
            )
            voice = (
                (voice + 2.9 * breath * np.sin(phase * 2)) * env * (1 + 0.19 * drift)
            )
            y[start:stop] += voice[:, None] * np.sqrt([1 - pan, 1 + pan])
    tail = room(y.mean(axis=1), 3.0, 0.039, 622) + 0.5 * room(y[:, 1], 2.7, 0.061, 107)
    bed = 0.47 * y + tail
    bed = side(0.77 * bed.mean(axis=1), (bed[:, 0] - bed[:, 1]) * 0.64)
    fade = np.interp(t, [14.9, 15.72, 17.45], [1, 0.88, 0])
    return hip(bed, 175) * (fade * 0.001065)[:, None]
