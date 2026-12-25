"""A separate pickup feed to the wide pair of amps as the band enters."""

import numpy as np
from scipy.ndimage import uniform_filter1d

from . import pick
from .band import SR, contour, eq, hip, lop, side


def double(dry, i):
    # Two short moving offsets approximate the slight differences of timing and
    # tuning between doubled phrases. A new pick can arrive before the first.
    rng = np.random.default_rng(344 + i)
    t = np.arange(len(dry)) / SR
    step = 0.327
    offsets = np.arange(-step, t[-1] + step, step)
    lag = np.interp(t, offsets, rng.normal(size=len(offsets))) * 0.00115
    lag += 0.00072 * np.cos(t * 2 * np.pi * (0.62 if i else 0.94) + 0.4 * i) + 0.00032 * np.sin(
        t * 2 * np.pi * (3.46 if i else 2.25)
    )
    lag += 0.016 if i else 0.002
    x = np.interp(t - lag, t, dry, left=0)
    # The comparatively clean center carries the fundamental. Secondary amps
    # emphasize low-order harmonics, compressing as the string rings out.
    x = hip(x, 145, 1)
    x = lop(x, 1680 if i else 2120, 2)
    x = eq(
        x,
        (120, -4),
        (255, -1.7),
        (345, 0.2),
        (405, 2.2),
        (540, 2.8),
        (670, 0.5),
        (960, -1.1),
        (1620, -2.5),
        (2740, -1.6),
    )
    pressure = uniform_filter1d(abs(x), 3175)
    x = x / (0.043 + 0.69 * pressure)
    h = np.tanh(x * 1.94 + 0.34) - np.tanh(0.34)
    x = hip(h, 192, 1)
    x = lop(x, 4000, 3)
    x = eq(
        x,
        (88, -14),
        (180, -3),
        (275, 0.7),
        (375, 1.8),
        (575, 2.7),
        (750, 3.8),
        (980, 1.6),
        (1700, 0.7),
        (2250, 1.8),
        (3100, 1.1),
        (5100, -4),
    )
    return x


def centered(c, t):
    # Angle of the microphone changes how the sharp attack spreads into the room
    dry = c.mean(axis=1)
    ref = np.interp(t - 0.0065, t, dry, left=0) * 0.099 - np.interp(t - 0.0021, t, dry, left=0) * 0.053
    s = (c[:, 0] - c[:, 1]) * 0.445
    y = side(dry, s + ref)
    return y


def reamp(dry):
    """Preserve the solo tone and open up the stereo image when the band joins."""
    t = np.arange(len(dry)) / SR
    c = pick.room(dry)
    w = np.stack([double(dry, 0), double(dry, 1)], axis=1)
    # Unobstructed room path before the band enters.
    roomed = centered(c, t)
    env = uniform_filter1d(abs(dry), 745)
    lift = np.clip((env - uniform_filter1d(abs(dry), 5721)) / 0.052, 0, 1)
    q = eq(
        roomed,
        (100, -1),
        (260, 0.9),
        (450, 0.8),
        (730, -0.52),
        (1140, -1.7),
        (1580, -1.6),
        (2650, -1),
        (3880, -2.5),
        (6950, -4),
    )
    gain = contour(
        t,
        [
            (0, 1),
            (15.58, 1),
            (15.74, 1.205),
            (30.9, 1.315),
            (31.4, 0.764),
            (46.5, 0.771),
            (47, 0.76),
            (62.16, 0.85),
            (62.64, 1),
        ],
    )
    k = contour(
        t,
        [
            (0, 0),
            (15.69, 0),
            (15.81, 0.011),
            (30.9, 0.012),
            (31.41, 0.0205),
            (39.1, 0.0205),
            (39.29, 0.0176),
            (46.7, 0.0176),
            (47, 0.016),
            (62.18, 0.016),
            (62.65, 0),
        ],
    )
    w = eq(
        w,
        (110, -3),
        (330, 0.5),
        (480, 1),
        (620, 0.65),
        (1020, -0.8),
        (1500, -1.1),
        (2200, -2),
        (3400, -2.7),
        (6900, -5),
    )
    ar = 0.55 * q * (gain * (1 - 0.38 * lift))[:, None] + w * (k * (1 - 0.20 * lift))[:, None]
    active = contour(t, [(15.63, 0), (15.76, 1), (62.2, 1), (62.7, 0)])
    return (ar - c * 0.55) * active[:, None] + c * 0.55
