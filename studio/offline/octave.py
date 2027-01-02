"""Parallel guitar cabinets and microphone automation on the break lead."""

import numpy as np

from . import drive
from .band import SR, contour, eq, room
from .interlude import START, ride


def parallel(dry):
    """Reamp both dry tracks through the rhythm cabinets with the lead fader rides."""
    y = np.zeros_like(dry)
    for i in [0, 1]:
        y += drive.amp(dry[:, i] * 2.05, i)
    return ride(y, "Lead") * 0.68


def focus(wet):
    t = START + np.arange(len(wet)) / SR

    # A muted spot on the amplifier, hearing more of the room and a little
    # breakup around the voice coil.

    gain = contour(
        t,
        [
            (126, 1.14),
            (127.3, 0.96),
            (128.1, 1.28),
            (128.37, 1.31),
            (128.7, 1.32),
            (128.85, 1.36),
            (129, 1.31),
            (129.27, 0.85),
            (130.05, 0.81),
            (130.29, 1.34),
            (131.07, 1.28),
            (131.66, 0.97),
            (132.23, 1.15),
            (132.98, 0.91),
            (134.94, 0.83),
            (135.97, 0.91),
            (136.27, 0.8),
            (136.4, 0.94),
            (136.54, 0.87),
            (136.74, 0.81),
            (136.98, 0.91),
            (137.29, 0.89),
            (138.79, 0.93),
            (140.38, 0.83),
            (140.8, 0.93),
        ],
    )
    width = contour(t, [(135.95, 0), (136.1, 1), (136.92, 1), (137.14, 0)])
    z = eq(
        wet,
        (90, -34),
        (210, -21),
        (270, -10),
        (367, -1),
        (415, -1.7),
        (504, 4.1),
        (545, 3.4),
        (654, -1.2),
        (780, -0.55),
        (880, 0.6),
        (1020, 0.36),
        (1230, -1.19),
        (1480, -0.8),
        (1680, -2.5),
        (1920, -2.73),
        (2100, -2.64),
        (2390, -2.45),
        (2770, -3.3),
        (3200, -3.1),
        (4310, -1.6),
        (5980, -0.9),
    )
    m = z.mean(axis=1)
    taps = room(m, 1.04, 0.011, 2191)
    y = 0.92 * z + 0.56 * (taps - taps.mean(axis=1)[:, None])
    v = eq(
        y,
        (147, -17),
        (270, -4),
        (405, 0.3),
        (503, 1.4),
        (590, 0.2),
        (650, 0.7),
        (747, 0.4),
        (846, 1.1),
        (1060, 3.21),
        (1320, -1.1),
        (1500, -0.82),
        (1680, -3.6),
        (1810, -3.7),
        (2200, -2.92),
        (2830, -3.41),
        (3410, -3.77),
        (4800, -0.61),
        (6900, -1.7),
    )
    y += width[:, None] * (v - y)
    return y * gain[:, None]
