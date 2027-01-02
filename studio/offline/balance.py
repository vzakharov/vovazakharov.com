"""Post-insert automation for the Horizons stereo prints."""

import numpy as np
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, db, eq


def sweep(x, start, end, depth, points, width=0, gain=0, origin=0):
    """Blend a phase-aligned print into the mix. Times in seconds, levels in dB."""
    a = max(0, round((start - origin) * SR))
    b = min(len(x), round((end - origin) * SR))
    if a >= b:
        return
    original = x[a:b]
    # Extend the filter past both boundaries so trimming does not interrupt a sustained note.
    pad = min(a, 1024)
    wet = eq(x[a - pad : b + 1024], *points)[pad : pad + b - a]
    if width:
        side = (wet[:, 0] - wet[:, 1]) * (0.5 * (db(width) - 1))
        wet[:, 0] += side
        wet[:, 1] -= side
    t = np.arange(a, b) / SR + origin
    blend = contour(t, [(start, 0), *depth, (end, 0)])
    original += blend[:, None] * (wet * db(gain) - original)


def finish(key, wet, origin=0):
    """Process a newly rendered stereo track in place, before summing or mastering."""

    def ride(start, end, depth, points, width=0, gain=0):
        sweep(wet, start, end, depth, points, width, gain, origin)

    loud = [
        (15.73, 0.63),
        (61.8, 0.63),
        (63, 0),
        (93.67, 0),
        (94, 1),
        (125.1, 1),
        (125.32, 0.35),
        (141, 0.35),
    ]
    if key in ("Rhythm", "Rhythm II"):
        # Vary the cabinet presence as the band returns after the brush strokes.
        ride(
            15.4,
            141.5,
            loud,
            [
                (125, -0.5),
                (420, 0.5),
                (1050, 0),
                (2300, -0.8),
                (3700, 0.6),
                (5430, 4.1),
                (7200, 3.8),
                (9500, 1.5),
            ],
        )
        ride(
            83.8,
            93.94,
            [(85.25, 1), (93.55, 1)],
            [(190, 0), (440, 0.4), (1200, -1.6), (2250, -1.8), (4900, 0)],
            -2,
            -0.65,
        )
        ride(
            93.7,
            125.45,
            [(93.96, 1), (125.16, 1)],
            [(145, -0.6), (310, 0), (560, 0.6), (970, 0)],
            -1.25,
            0.1,
        )
        carry(wet, origin)
    elif key == "Drums":
        ride(
            15.4,
            141.5,
            loud,
            [
                (1900, 0),
                (4200, 0.4),
                (5800, 1.4),
                (7900, 1.8),
                (12400, 2.6),
                (16500, 1.6),
            ],
        )
    elif key == "Bass":
        ride(
            77.9,
            94.05,
            [(78.42, 1), (93.51, 1)],
            [(65, -0.9), (130, -0.9), (215, -1.7), (430, 0.3), (900, 0)],
            gain=-0.25,
        )
        ride(
            93.75,
            141.4,
            [(93.97, 1), (125.1, 1), (125.5, 0.4), (141, 0.4)],
            [(62, 1.6), (96, -0.6), (153, -0.8), (260, 0)],
        )
    elif key == "Lead":
        ride(
            125,
            143,
            [(125.26, 1), (141, 1)],
            [(125, 0), (320, 1.7), (740, 0), (1150, -0.55), (3100, 0.7), (4600, 1.7)],
            gain=-0.45,
        )
    elif key in ("Clean chords", "Chimes"):
        ride(
            62.1,
            85.4,
            [(62.65, 1), (78.1, 1), (78.58, 0.5), (84.8, 0.5)],
            [(175, 0), (330, 2.4), (530, 2), (830, 0.7), (1600, 1.3), (4500, 1.6)],
            -0.65,
        )
    elif key == "Coda":
        ride(
            141,
            165,
            [(142, 1), (154, 1), (157, 0), (158, -0.45), (163, -0.45)],
            [(170, -1.5), (340, 1.9), (650, 1.6), (1300, 2.1), (3300, 2), (6900, 0)],
            gain=1.6,
        )
    return wet


def carry(wet, origin=0):
    """Lift the cabinet edge between downstrokes. Preserve quiet rests and pick peaks."""
    a = max(0, round((93.65 - origin) * SR))
    b = min(len(wet), round((125.62 - origin) * SR))
    if a >= b:
        return
    x = wet[a:b]
    high = eq(
        x, (3800, -85), (5400, -6), (6400, 0), (8400, 0), (11500, -6), (16000, -36)
    )
    level = np.sqrt(
        np.maximum(0, uniform_filter1d(np.mean(high**2, axis=1), int(0.092 * SR)))
    )
    gain = np.interp(
        level,
        [0, 0.00048, 0.0014, 0.0025, 0.004, 0.007, 0.012],
        [0, 0.12, 0.58, 0.47, 0.30, 0.095, 0],
    )
    t = np.arange(a, b) / SR + origin
    gain *= np.interp(t, [93.65, 93.97, 125.19, 125.62], [0, 1, 1, 0])
    x += high * gain[:, None]
    sweep(
        wet,
        93.65,
        125.6,
        [(93.97, 1), (125.12, 1)],
        [(250, 0), (370, -0.48), (550, 1.17), (710, 0.46), (1300, 0)],
        0.36,
        0.16,
        origin,
    )
