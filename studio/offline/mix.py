"""Song-specific automation for the clean details and heavy arrangement."""

import numpy as np

from . import band, drive, entrance
from .band import SR, contour, eq, high


def rhythm_pickup(raw, part, notes):
    layer = band.guitar_di(raw, part, notes).astype(np.float64)
    t = np.arange(len(raw)) / SR
    # Keep the quieter brushed chords in the verse and the original break.
    amount = contour(t, [(62.9, 1), (64, 0), (93.88, 0), (93.958, 1), (125, 1), (125.24, 0)])
    struck = drive.scrape(layer.copy(), part, notes)
    return entrance.pickup(layer + (struck - layer) * amount, part, notes)


def rhythm_print(raw, part):
    t = np.arange(len(raw)) / SR
    wet = drive.amp(raw, part)
    gain = contour(
        t,
        [
            (0, 1),
            (15.4, 0.937),
            (18, 0.936),
            (26, 0.93),
            (31, 0.92),
            (31.38, 1.061),
            (39.1, 1.041),
            (39.2, 0.982),
            (62.44, 0.975),
            (90, 1),
            (93.8, 1.14),
            (124, 1.14),
            (125, 1),
        ],
    )
    # tame the front of the five held chords and bring up their sustain
    gain *= contour(
        t,
        [
            (15.7, 0.91),
            (16.08, 1.01),
            (16.56, 1.11),
            (19.53, 1.09),
            (19.66, 0.88),
            (20.22, 0.96),
            (20.88, 1.09),
            (23.43, 1.12),
            (23.57, 0.92),
            (24.13, 1),
            (25.1, 1.09),
            (27.41, 1.1),
            (27.5, 0.96),
            (28.1, 1.06),
            (29.32, 1.1),
            (29.43, 0.92),
            (30.1, 1.035),
            (31.2, 1),
        ],
    )
    wet *= gain[:, None]
    wet = entrance.process(wet, raw, part)
    # Start the older cabinet early enough for its reflections to build.
    start = 122 * SR
    if len(raw) > 125 * SR:
        previous = band.amp(raw[start:], part)
        fade = contour(t[start:], [(125, 0), (125.24, 1)])
        wet[start:] += fade[:, None] * (previous - wet[start:])
    return wet


def clean_chords(wet):
    t = np.arange(len(wet)) / SR
    # Bring the isolated upper notes in on a swell over the low triplets.
    gain = contour(
        t,
        [
            (78, 1),
            (80.26, 0.24),
            (80.38, 0.29),
            (80.72, 0.92),
            (81.34, 0.73),
            (81.52, 0.38),
            (83.8, 0.59),
            (84.6, 0.65),
            (85.3, 0.52),
            (86.13, 0.53),
            (87, 1),
        ],
    )
    soft = eq(wet, (70, -1), (260, 0), (545, 3.8), (670, 0), (1300, -4), (2500, -11), (6200, -14))
    amount = contour(t, [(78, 0), (80, 1), (81.9, 1), (83.9, 0.51), (86.12, 0.51), (87, 0)])
    # Let the high C answer the first downstroke over the toms.
    gain *= contour(t, [(85.38, 1), (85.526, 4.35), (85.95, 4.03), (86.115, 2.14), (86.19, 1)])
    return (wet + amount[:, None] * (soft - wet)) * gain[:, None]


def kitmix(x, t):
    # Separate stick impact from the metallic hiss and let the cymbal sustain carry.
    y = eq(
        x,
        (95, 0),
        (155, 1.0),
        (320, 1.25),
        (500, 0.25),
        (1100, 0),
        (2300, -1),
        (3600, -0.7),
        (5000, -1.3),
        (6300, -2.4),
        (8300, -1.4),
        (10200, 1.2),
        (13600, 2),
        (17700, 1.2),
    )
    dynamics = contour(
        t,
        [
            (15.66, 1),
            (15.74, 0.73),
            (15.91, 0.62),
            (16.43, 0.74),
            (17.16, 0.89),
            (19.6, 0.78),
            (29.45, 0.78),
            (29.74, 1),
        ],
    )
    y += high(y, 3400, 2) * (dynamics - 1)[:, None]
    amount = contour(
        t, [(15.51, 0), (15.68, 1), (62.46, 1), (63, 0), (85.99, 0), (86.15, 1), (125.05, 1), (125.24, 0)]
    )
    return x + amount[:, None] * (y - x)


def bassmix(x, t):
    return (
        x
        * contour(
            t,
            [
                (15.6, 1),
                (15.7, 1.22),
                (29.41, 1.19),
                (31.39, 0.97),
                (34.5, 0.97),
                (35.36, 0.91),
                (38.98, 0.91),
                (39.21, 1),
                (93, 1),
                (93.97, 1.08),
                (124, 1.08),
                (125, 1),
            ],
        )[:, None]
    )
