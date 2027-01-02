"""The upper guitar pair and picked octave doubles in the instrumental break."""

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, eq, high, hip, lop, room, side
from .interlude import END, START, drift, ride
from .octave import focus, parallel
from .strokes import lead_di, play

__all__ = ["lead_di", "reamp", "shape_rhythm"]


def shape_rhythm(dry, part, notes):
    if len(dry) < END * SR:
        return dry
    local = dry[START * SR : END * SR]
    t = START + np.arange(len(local)) / SR
    pickup = play(notes, len(local), part, False)
    alt = contour(
        t,
        [
            (126.29, 0),
            (126.4, 0.74),
            (127.11, 0.79),
            (127.22, 0.36),
            (128.12, 0.38),
            (128.23, 0.74),
            (128.44, 0.74),
            (128.51, 1),
            (129.12, 1),
            (129.2, 0.46),
            (130.05, 0.41),
            (130.18, 0.79),
            (131.2, 0.86),
            (131.45, 0.64),
            (132.08, 0.72),
            (132.4, 0.87),
            (133, 0.7),
            (135.99, 0.64),
            (136.99, 0.81),
            (140.92, 0.8),
            (141.1, 0),
        ],
    )
    local += alt * (pickup - local)
    return dry


def amp(x, part):
    # A compressing single-coil pickup driving a pair of asymmetric stages.
    stem = hip(lop(x, 5890, 3), 211, 2) + 0.54 * hip(x, 1200, 1)
    power = uniform_filter1d(abs(stem), 2153)
    v = stem / (0.047 + 1.6 * power)
    v = signal.resample_poly(v, 2, 1)
    v = np.tanh(5.53 * v + 0.245) - np.tanh(0.245)
    v = hip(v, 103)
    v = np.tanh(3.76 * v - 1.6) + np.tanh(1.6)
    v = signal.resample_poly(v, 1, 2)
    rng = np.random.default_rng(34990 + part)
    buzz = hip(lop(rng.standard_normal(len(v)), 5100), 1030)
    v += 0.56 * uniform_filter1d(abs(v), 328) * buzz
    response = [
        (55, -40),
        (198, -20),
        (309, -9),
        (385, -2),
        (478, -3.2),
        (561, -0.8),
        (667, 2.1),
        (738, 5.2),
        (827, 4.9),
        (1008, 6.8),
        (1113, 3.8),
        (1370, 4.7),
        (1650, 4.2),
        (1850, 0.1),
        (2100, 2.1),
        (2370, 8.1),
        (2800, 4.3),
        (3300, 3.5),
        (3760, 0.7),
        (4870, -7.2),
        (5900, -14),
        (7100, -24),
        (8600, -30),
    ]
    return eq(v, *[(f * (0.987 + part * 0.025), g) for f, g in response])


def spread(x, part):
    # Early reflections with a small movement between the two cabinets.
    rng = np.random.default_rng(27113 + part)
    t = np.arange(len(x)) / SR
    y = np.zeros_like(x)
    for i in range(9):
        delay = rng.uniform(0.008, 0.066) + 0.00121 * drift(t, 4.7, i + part * 33)
        y += (-1) ** i / 3 * np.interp(t - delay, t, x, left=0)
    return y


def reamp_lead(dry):
    y = np.zeros_like(dry)
    for i in [0, 1]:
        body = amp(dry[:, i], i)
        early = spread(body, i)
        pan = np.array([1.0, 0.38])[:: 1 - i * 2]
        y += (
            (body * 0.49 + early * 0.65)[:, None] * pan
            + 0.49 * room(body, 0.79, 0.011, 4831 + i)
            + 0.37 * room(early, 1.45, 0.016, 8231 + i)
        )
    fund = lop(hip(dry, 366), 651, 3)
    v = lop(hip(np.tanh(fund * 36), 388), 589)
    y += 1.31 * v + 1.09 * room(v.mean(axis=1), 0.89, 0.01, 873)
    y = hip(y, 208)
    y = ride(y, "Lead")
    t = START + np.arange(len(y)) / SR
    swell = contour(
        t,
        [
            (126, 1.2),
            (127.4, 0.91),
            (128.2, 1.25),
            (128.4, 1.11),
            (128.53, 1.48),
            (129.02, 1.56),
            (129.25, 0.78),
            (130.05, 0.81),
            (130.32, 1.21),
            (131.1, 1.21),
            (131.87, 0.85),
            (132.2, 1.2),
            (133.4, 0.78),
            (135.99, 0.86),
            (136.1, 0.78),
            (136.92, 0.76),
            (137.3, 0.83),
            (140.8, 0.87),
        ],
    )
    body = contour(
        t,
        [
            (126.3, 1.3),
            (127.09, 1.2),
            (127.14, 1.05),
            (128.08, 1.1),
            (128.22, 1.42),
            (128.45, 1.31),
            (128.54, 0.8),
            (128.86, 0.8),
            (129.15, 0.85),
            (130.15, 1),
            (130.32, 1.68),
            (131, 1.56),
            (131.2, 1.26),
            (132.23, 0.99),
            (132.89, 1.28),
            (135.53, 1.42),
            (136.41, 1.63),
            (136.68, 1.44),
            (136.95, 1.19),
            (138.15, 1.05),
            (140.81, 1.29),
        ],
    )
    body = body[:, None] * (y - high(y, 570, 5))
    y += body * 0.34
    return width(y * 0.021 * swell[:, None], t)


def width(y, t):
    gain = contour(
        t,
        [
            (126.25, 0),
            (126.51, 0.9),
            (128.15, 0.92),
            (128.34, 1),
            (129.26, 0.59),
            (130.27, 0.83),
            (130.45, 1),
            (131.12, 0.64),
            (132.09, 1),
            (132.76, 0.86),
            (133.02, 0.96),
            (135.99, 1),
            (136.22, 1.18),
            (136.94, 1.02),
            (137.3, 0.89),
            (140.84, 0.85),
            (141.29, 0),
        ],
    )
    m = y.mean(axis=1)
    s = (y[:, 0] - y[:, 1]) * 0.5
    taps = room(m, 1.16, 0.007, 923)
    wide = side(m * 0.85, s * 1.04) + 0.65 * (taps - taps.mean(axis=1)[:, None])
    bright = eq(
        wide,
        (135, -2),
        (240, -3.3),
        (387, -1.7),
        (441, -1.7),
        (523, 0.94),
        (590, -0.7),
        (670, 0.55),
        (745, -0.43),
        (840, 0.46),
        (987, -0.47),
        (1120, -0.8),
        (1390, 1.1),
        (1580, 1.2),
        (1730, 0.4),
        (2010, 2.4),
        (2240, 3.4),
        (2460, 2.3),
        (2750, 2.4),
        (3570, 2.3),
        (4700, 1.4),
        (6200, -0.2),
        (7800, -2.4),
    )
    return y + gain[:, None] * (bright - y)


def reamp_rhythm(wet, dry, part):
    t = START + np.arange(len(wet)) / SR
    body = amp(dry, part)
    early = spread(body, part)
    pan = np.array([1, 0.105])[:: 1 - 2 * part]
    active = contour(
        t,
        [
            (126.26, 0),
            (126.42, 0.38),
            (127.13, 0.39),
            (127.3, 0.24),
            (128.13, 0.37),
            (128.43, 0.57),
            (128.53, 0.47),
            (129.1, 0.45),
            (129.19, 0.25),
            (130.21, 0.36),
            (131.15, 0.42),
            (131.44, 0.39),
            (132.1, 0.38),
            (132.87, 0.43),
            (133.12, 0.57),
            (135.99, 0.63),
            (136.99, 0.65),
            (140.81, 0.49),
            (141.18, 0),
        ],
    )
    alt = (
        (body * 0.42 + early * 0.62)[:, None] * pan
        + 0.48 * room(body, 0.61, 0.007, 3421 + part)
        + 0.50 * room(early, 1.17, 0.017, 1971 + part)
    )
    alt = ride(alt, "Rhythm") * 0.056
    blend = contour(
        t,
        [
            (126.3, 1),
            (126.5, 1.37),
            (126.95, 1.48),
            (127.11, 1.03),
            (127.4, 1.07),
            (128.12, 1.07),
            (128.27, 1.18),
            (128.52, 1.35),
            (129.09, 1.44),
            (129.21, 1),
            (130.17, 1),
            (130.25, 0.78),
            (131.1, 1.18),
            (132.05, 1.24),
            (132.57, 1.14),
            (133.61, 1.12),
            (134.12, 0.98),
            (137.04, 1.15),
            (138.8, 1.24),
            (140.05, 1.10),
            (141.3, 1),
        ],
    )
    return width(wet + active[:, None] * (alt * blend[:, None] - wet), t)


def reamp(key, dry, wet):
    """Use a fresh aligned DI as well as a generated pickup. Wet includes the rhythm rides."""
    section = slice(START * SR, END * SR)
    if len(dry) < END * SR:
        return wet
    if key == "Lead":
        x = dry[section]
        if x.ndim == 1:
            x = np.column_stack([x, x])
        played = 0.74 * focus(width(parallel(x), START + np.arange(len(x)) / SR)) + 0.66 * reamp_lead(x)
        t = START + np.arange(len(x)) / SR
        played *= contour(
            t,
            [
                (125, 1),
                (128.1, 1),
                (128.47, 1.10),
                (128.86, 1.03),
                (129.13, 1.02),
                (130, 1),
                (130.36, 0.97),
                (130.75, 1.18),
                (131.12, 0.96),
                (132, 1),
                (134, 1),
                (136, 0.93),
                (136.27, 1),
                (136.43, 1.1),
                (136.59, 1.12),
                (136.73, 0.85),
                (137, 0.86),
                (139.0, 0.90),
                (141, 1),
            ],
        )[:, None]
        wet[section] = played * contour(t, [(START, 0), (125.18, 1), (142, 1), (143.95, 0)])[:, None]
    else:
        wet[section] = reamp_rhythm(wet[section], dry[section], int(key == "Rhythm II"))
    return wet
