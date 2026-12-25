"""Fretting pressure and clean guitar sustain over the second statement of the riff."""

import numpy as np
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, eq, side


def upper(dry, notes):
    """Model the second plane of motion as the fretting hand leans into the high notes."""
    y = dry.copy()
    rng = np.random.default_rng(10843)
    for a, b, key, v in notes:
        if not 30.98 <= a < 62.6 or key < 59:
            continue
        depth = contour(
            a,
            [
                (30.98, 0.49),
                (38.9, 0.61),
                (39.2, 0.56),
                (42.34, 0.62),
                (43, 0.38),
                (46.55, 0.39),
                (47.01, 0.71),
                (47.91, 1),
                (54.9, 1.08),
                (56.4, 0.88),
                (60.5, 0.87),
                (61, 0.68),
                (62.32, 0.42),
            ],
        )
        t0 = round((a + rng.uniform(0.003, 0.018)) * SR)
        t = np.arange(min(len(y) - t0, round((b - a + 0.52) * SR))) / SR
        if not len(t):
            continue
        f = 440 * 2 ** ((key - 69) / 12)
        rate = 1.0036 + rng.uniform(-0.0025, 0.0017)
        rate = rate + rng.uniform(0.003, 0.015) * np.exp(-t / 0.033)
        rate += (
            rng.uniform(0.0015, 0.0044)
            * np.sin(2 * np.pi * rng.uniform(4.1, 5.9) * t + rng.uniform(-np.pi, np.pi))
            * (1 - np.exp(-t / 0.16))
        )
        phase = 2 * np.pi * f * np.cumsum(rate) / SR
        length = b - a
        amp = (0.55 + 0.45 * v / 78) * depth * (1 if key >= 65 else 0.70 if key == 64 else 0.38)
        pick = rng.uniform(0.089, 0.138)
        env = (1 - np.exp(-t / rng.uniform(0.010, 0.026))) * np.exp(-t / rng.uniform(0.41, 0.70))
        env *= np.exp(-np.maximum(t - length, 0) / rng.uniform(0.063, 0.126))
        env *= 1 + 0.17 * np.sin(2 * np.pi * rng.uniform(3, 5) * t + rng.uniform(0, 6))
        body = np.zeros_like(t)
        for h, gain in enumerate([0.043, 0.056, 0.017, 0.0078, 0.005, 0.0046, 0.0032, 0.0027, 0.0011], 1):
            offset = rng.uniform(-0.24, 0.24)
            pluck = np.sin(np.pi * pick * h)
            base = gain * (0.77 + 0.30 * abs(pluck)) * rng.uniform(0.83, 1.18) * np.sign(pluck)
            body += (
                base * np.cos(phase * h * (1 + 0.000036 * h * h) + offset) * np.exp(-t * (h * 0.22) ** 1.37)
            )
        y[t0 : t0 + len(t)] += env * amp * body
    return y


def swell(x, t, depth=None):
    a = uniform_filter1d(abs(x.mean(axis=1)), 460)
    b = uniform_filter1d(a, 6240)
    attack = np.clip((a - b) / (0.007 + b), 0, 1.3)
    mix = contour(
        t,
        depth if depth is not None else [
            (39.15, 0),
            (39.45, 0.22),
            (42.9, 0.18),
            (46.3, 0.28),
            (47, 0.89),
            (47.96, 1),
            (54, 1),
            (55, 0.72),
            (59, 0.8),
            (60.95, 1),
            (62.2, 0.9),
            (62.7, 0),
        ],
    )[:, None]
    y = eq(
        x,
        (120, -8),
        (270, -5),
        (355, -2),
        (440, 2),
        (530, 3),
        (640, 1.8),
        (880, 2.4),
        (1080, 2.1),
        (1620, 0),
        (2700, -3),
        (4500, -7),
    )
    c = y.mean(axis=1)
    sides = (y[:, 0] - y[:, 1]) * 0.5
    add = side(c, sides * 1.3)
    off = (1 - 0.68 * attack)[:, None]
    return x + mix * (add * 0.50 * off + x * 0.06)
