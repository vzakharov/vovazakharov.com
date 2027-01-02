"""Low-string overdubs and close microphones for the eight-bar instrumental break."""

import numpy as np

from . import drive, shells, strum
from .band import SR, db, eq, hip, lop, room

START = 124
END = 144
# Each row spans two bars. Positions and durations count quarter notes in 12/8.
# Short dyads let the upper guitar answer the low stroke. Lift before the snare.
BARS = [
    [
        (0, 3, 45, 122),
        (3, 2, 45, 91),
        (6, 1, 45, 110),
        (7, 1, 45, 90),
        (8, 1, 45, 96),
        (9, 2, 48, 113),
    ],
    [
        (0, 1, 40, 118),
        (1, 1, 40, 106),
        (2, 1, 40, 112),
        (3, 3, 40, 81),
        (6, 2, 40, 92),
        (9, 1, 48, 104),
        (10, 1, 47, 98),
        (11, 1, 43, 105),
    ],
    [
        (0, 1, 50, 119),
        (1, 1, 50, 108),
        (2, 1, 50, 111),
        (4, 2, 50, 91),
        (6, 1, 50, 116),
        (7, 1, 50, 106),
        (8, 1, 50, 111),
    ],
    [
        (0, 1, 48, 118),
        (1, 1, 48, 105),
        (2, 1, 48, 113),
        (3, 1, 48, 95),
        (4, 1, 48, 108),
        (5, 1, 48, 103),
        (6, 1, 40, 115),
        (7, 1, 40, 103),
        (8, 1, 40, 107),
        (9, 1, 40, 95),
        (10, 1, 50, 100),
        (11, 1, 47, 96),
    ],
]


def notes():
    events = []
    step = 0.488889 * 2 / 3
    for i, bar in enumerate(BARS):
        for beat, length, key, v in bar:
            a = 125.256 + (12 * i + beat) * step
            b = a + step * length - (0.068 if length == 1 else 0.052)
            for k, vel in [(key, v), (key + 7, v - 7)]:
                events.append([a, b, k, vel])
    return events


def pickup(events, part):
    """An independent palm and pick on each side. Let the first A ring."""
    frames = SR * (END - START)
    x = np.zeros(frames)
    rng = np.random.default_rng(9525 + part)
    for i, (a, b, k, v) in enumerate(events):
        if not START <= a < END:
            continue
        treble = i % 2
        offset = 0.006 * part - 0.005 + rng.uniform(-0.006, 0.005)
        offset += treble * rng.uniform(0.004, 0.013)
        onset = round((a + offset - START) * SR)
        # Lighter returns are damped by the edge of the picking hand.
        short = b - a < 0.32
        hold = b - a + rng.uniform(-0.043, 0.038)
        if short:
            hold *= rng.uniform(0.68, 0.87) if v <= 106 else 0.94
        palm = rng.uniform(33, 75) if short else 22
        f = 440 * 2 ** ((k - 69) / 12)
        t = np.arange(min(round((hold + 0.32) * SR), frames - onset)) / SR
        force = (v / 110) ** 1.65 * rng.uniform(0.87, 1.10)
        string = strum.wave(t, f, rng, force, palm, hold, 0.009)
        shift = t * (1 + (2 * part - 1) * 0.0016) + 0.00087 * (1 - np.exp(-t / 0.043))
        phase = 2 * np.pi * f * shift
        weight = (1 - np.exp(-t / 0.002)) * np.exp(-np.maximum(t - hold, 0) * palm)
        core = np.sin(phase) + 0.29 * np.sin(2.002 * phase + 1.2)
        string += weight * core * np.exp(-t * (4.8 if short else 1.4))
        friction = hip(lop(rng.normal(size=len(t)), 4800), 750)
        string += 0.67 * friction * np.exp(-abs(t - 0.009) / 0.011)
        string *= np.exp(-t * (3.4 if short else 0.52))
        string *= np.clip((t[-1] - t) / 0.024, 0, 1)
        x[onset : onset + len(t)] += (0.045 if treble else 0.068) * force * string
    return x


def cabinet(x, part):
    """One brighter mic and a low cone with a short, controlled decay."""
    y = drive.amp(x, part)
    y = eq(
        y,
        (45, -14),
        (86, 0),
        (124, 1.9),
        (195, 3.6),
        (336, 1.4),
        (590, -1.5),
        (1360, -2.5),
        (2330, -0.5),
        (3600, 0.4),
        (4900, 1.5),
        (11000, -2.6),
    )
    cone = lop(hip(x, 70), 271)
    cone = lop(np.tanh(cone * 17), 328)
    y -= 0.016 * np.column_stack((cone, 0.25 * cone))[:, :: 1 - 2 * part]
    t = START + np.arange(len(y)) / SR
    level = np.interp(
        t,
        [
            125.2,
            125.32,
            125.57,
            126.23,
            126.45,
            127.14,
            127.66,
            128.32,
            129.08,
            130.12,
            131.11,
            132.03,
            133.05,
            137,
            140.95,
        ],
        [
            1.01,
            1.01,
            0.8,
            0.74,
            0.51,
            0.65,
            0.68,
            0.76,
            0.74,
            0.73,
            0.46,
            0.55,
            0.73,
            0.71,
            0.59,
        ],
    )
    return y * level[:, None] * 1.06


def drums(wet, events):
    """Double the opening tom on the pedal and reinforce the beater on the accents."""
    kit = wet.copy()
    t = START + np.arange(len(kit)) / SR
    c = np.interp(t, [125.18, 125.249, 125.39, 125.56, 125.72], [0, 1, 1, 0.6, 0])
    kit -= (
        c[:, None]
        * 0.57
        * eq(wet, (54, -34), (93, -5), (115, 0), (154, -2), (225, -32))
    )
    close = np.zeros(len(kit))
    for on, _, k, v in events:
        if not 125.24 <= on < 140.87 or k != 36:
            continue
        first = on < 125.3
        i = round((on - START) * SR)
        rng = np.random.default_rng(53 + i)
        u = np.arange(round(0.36 * SR)) / SR
        phase = (
            2
            * np.pi
            * (
                50 * u
                + 1.44 * (1 - np.exp(-u / 0.016))
                + 0.32 * (1 - np.exp(-u / 0.002))
            )
        )
        knock = (0.245 * np.sin(phase) + 0.094 * np.sin(1.84 * phase)) * np.exp(
            -u / 0.061
        )
        knock += 0.123 * np.sin(2 * np.pi * 86 * u + 1.1) * np.exp(-u / 0.072)
        tap = shells.contact(u, rng, k, v, on)
        body = knock * np.clip(u * 770, 0, 1)
        sound = 0.79 * body + 1.07 * tap if first else 0.39 * tap + 0.11 * hip(body, 95)
        close[i : i + len(u)] += sound * np.clip((u[-1] - u) / 0.015, 0, 1)
    return kit + close[:, None] + 0.27 * room(hip(close, 250), 0.53, 0.007, 966)


def rhythm(wet, dry, part):
    """Keep the clang of the chorus cabinets through the first pinned chord."""
    t = START + np.arange(len(wet)) / SR
    amp = drive.amp(dry / 0.75, part)
    bright = eq(
        amp,
        (55, -16),
        (115, -10),
        (224, -6),
        (395, -3),
        (960, 0),
        (2150, 2),
        (3700, 1.3),
        (4850, 2.1),
        (6400, 4.6),
        (9600, 2),
    )
    edge = np.interp(
        t,
        [
            125.12,
            125.237,
            125.31,
            125.52,
            125.75,
            126.18,
            126.29,
            127.13,
            127.21,
            128.15,
            128.43,
            129.14,
            130.23,
            131.13,
            133.02,
            133.23,
            136.15,
            136.94,
            140.8,
            141.12,
        ],
        [
            0,
            0.27,
            0.70,
            0.66,
            0.52,
            0.54,
            0.31,
            0.23,
            0.39,
            0.35,
            0.24,
            0.32,
            0.21,
            0.20,
            0.24,
            0.31,
            0.24,
            0.29,
            0.26,
            0,
        ],
    )
    return wet + edge[:, None] * (bright - 0.64 * wet)


def bass_amp(wet, dry):
    """A parallel overdriven channel for the winding, with a clean low end."""
    t = np.arange(len(dry)) / SR
    amount = np.interp(
        t,
        [
            15.5,
            31.38,
            31.43,
            62.2,
            62.74,
            77.52,
            78.24,
            92.63,
            93.97,
            125.2,
            125.26,
            126.19,
            126.3,
            129,
            130,
            141,
        ],
        [
            0.96,
            1.16,
            1.08,
            1.08,
            0.66,
            0.52,
            0,
            0,
            1.13,
            1.13,
            1.24,
            1.18,
            0.58,
            0.72,
            0.67,
            0.64,
        ],
    )
    tone = hip(lop(dry, 2400), 125)
    body = hip(np.tanh(tone * 12.8), 245)
    y = eq(
        body,
        (175, -8),
        (225, -3),
        (350, -0.5),
        (660, 1.8),
        (950, 3),
        (1520, 4),
        (2250, 7),
        (3200, 6),
        (7600, -22),
    )
    touch = np.interp(
        t,
        [
            125.12,
            125.24,
            125.305,
            125.39,
            125.89,
            126.2,
            126.38,
            127.1,
            128.92,
            133.01,
            140.87,
            141.11,
        ],
        [0, 0, -0.55, 1.45, 0.85, 0.63, 0, 0, 0, -0.29, -0.29, 0],
    )
    return wet * db(touch)[:, None] + (amount * y * 0.065)[:, None]
