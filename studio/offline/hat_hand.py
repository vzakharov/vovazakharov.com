"""Shape the right hand, foot pressure and shared room of the opening riff."""

import numpy as np
from scipy.ndimage import uniform_filter1d

from . import balance, bronze
from .band import SR, contour, eq, hip, lop, room, side


def wash(wet):
    """Use one short, compressing room for both the shells and the plates."""
    mid = wet.mean(axis=1)
    send = hip(mid, 157) + 0.2 * hip(mid, 1050)
    v = send * (0.90 / (1 + uniform_filter1d(abs(send), 1300) * 14))
    pair = room(v, 0.91, 0.011, 8209) + 0.64 * room(v, 0.34, 0.005, 2334)
    for channel, length in enumerate([1.051, 0.939]):
        for delay, gain in [(6, 0.32), (9, -0.41), (14, 0.22), (18, 0.16), (28, -0.20)]:
            j = round((delay * length + 0.37 * channel) * 0.001 * SR)
            pair[j:, channel] += gain * v[:-j]
    return eq(
        pair,
        (90, -10),
        (260, -1),
        (420, 1),
        (1170, 0),
        (2500, -0.8),
        (6700, -2),
        (13000, -6),
    )


def rim(t, back, index, weight):
    """The same paired hat modes flex under changing pressure and stick angle."""
    rng = np.random.default_rng(1081 + index)
    d = t + 0.00047 * np.exp(-t / 0.033) + 0.00003 * np.sin(29 * t + 0.43 * index)
    base = [
        979,
        1383,
        1880,
        2228,
        2448,
        2752,
        3127,
        3594,
        3773,
        4251,
        4630,
        5467,
        6014,
        6439,
        7123,
    ]
    output = np.zeros_like(t)
    for j, f in enumerate(base):
        pressure = rng.uniform(-0.003, 0.003)
        delay = rng.uniform(0.003, 0.019)
        decay = rng.uniform(0.094, 0.27) * (1 if back else 1.15)
        w = f * (1 + pressure)
        phase = 2 * np.pi * d * w + rng.uniform(-2, 2)
        tone = np.cos(phase) + 0.47 * np.sin(2 * np.pi * d * (w + (j % 4 - 2) * 13.2))
        shade = 0.43 + 0.55 * np.cos(0.00091 * f + 0.4 * weight) ** 2
        output += shade * tone * np.exp(-t / decay) * (1 - np.exp(-t / delay))
    key = hip(lop(rng.normal(size=len(t)), 8500), 2200)
    attack = 0.044 * key * np.exp(-t / 0.006) * (1 - np.exp(-t / 0.00084))
    attack += (
        0.0081 * np.sin(d * 2 * np.pi * (2750 if back else 3210)) * np.exp(-t / 0.011)
    )
    note = output * 0.0020 + attack
    return side(note, 0.19 * note)


def stroke(y, beat, index, velocity, close, rebound):
    # The shoulder moves into the edge on the backbeat. A lighter tip
    # swings back toward the crown between accents. The pedal stops both.
    back = beat % 2 == 1
    lift = [1, 0.94, 0.76, 1.08, 0.94, 0.86, 0.92, 1.04][beat]
    lag = round((0.0055 if back else 0.0091) * SR)
    t = np.arange(len(y)) / SR
    choke = np.exp(-np.maximum(0, t - close) / 0.009)
    opening = 0.84 if back else 0.79
    taper = contour(
        t,
        [
            (0, 0.67),
            (0.012, 0.80),
            (0.094, 0.89),
            (0.25, 1.13),
            (0.36, 1.47),
            (0.50, 1.63),
            (0.70, 1.94),
            (0.85, 1.73),
            (1, 1.42),
            (1.2, 0.35),
        ],
    )
    new = y * (taper * lift * opening * 0.78)[:, None]
    new += rim(t, back, index, lift) * lift * (velocity / 90) ** 1.45
    if close > 0.6 and rebound:
        z = bronze.cymbal(46, 80, index + 301) * 0.83 + 0.73 * rim(
            t, not back, index + 301, lift
        )
        step = round(
            ((0.505 if back else 0.50) + (0.004 if beat in (3, 6) else 0)) * SR
        )
        shade = [0.87, 0.98, 0.98, 0.74, 0.98, 1.19, 0.97, 0.86][beat]
        drift = contour(
            t,
            [
                (0, 0.84),
                (0.009, 0.73),
                (0.018, 0.68),
                (0.12, 0.61),
                (0.30, 0.98),
                (0.39, 0.79),
                (0.45, 0.35),
                (0.51, 0.13),
                (0.6, 0),
            ],
        )
        new[step:] += (
            z[:-step] * (drift[:-step] * shade * (velocity / 90) ** 1.25)[:, None]
        )
    mid = new.mean(axis=1)
    stereo = (new[:, 0] - new[:, 1]) / 2
    played = side(mid * 0.98, stereo * 1.12 - 0.039 * mid)
    played = eq(
        played,
        (760, 2),
        (1350, 1.3),
        (2650, 0.4),
        (3990, -0.8),
        (6420, 1.1),
        (7800, 1.7),
        (9600, 0.36),
        (13000, -6.5),
        (17300, -11),
    )
    # Cancel only the existing open hat contribution from bronze.overheads.
    delta = -0.84 * y * choke[:, None]
    delta[lag:] += played[:-lag] * choke[lag:, None]
    return delta


def single(y, beat, index, velocity, close):
    """Leave the gap between beats open and let the metal ring."""
    t = np.arange(len(y)) / SR
    pressure = [0.93, 0.77, 0.89, 1.14, 0.90, 0.79, 1.09, 0.92][beat]
    curve = np.interp(
        t, [0, 0.09, 0.24, 0.46, 0.74, 0.98, 1.45], [1, 1, 1.12, 1.29, 1.47, 1.25, 1]
    )
    choke = np.exp(-np.maximum(t - close, 0) / 0.009)
    hit = stroke(y, beat, index, velocity, close, False)
    return hit + y * ((curve * pressure - 1) * choke * 0.93)[:, None]


def hand(notes, frames, origin, *, tight=False):
    hits = [(a, k, v) for a, _, k, v in notes if k in bronze.PLATES or k == 44]
    layer = np.zeros((frames, 2))
    for i, (a, k, v) in enumerate(hits):
        if k != 46 or not 31.7 < a < 60.2 or 45.8 < a < 47:
            continue
        pos = round(a * SR) - round(origin * SR)
        if pos <= -1.73 * SR or pos >= frames:
            continue
        beat = round((a - 31.388) / 0.97778) % 8
        close = next((b for b, key, _ in hits[i + 1 :] if key in (42, 44)), a + 2) - a
        y = bronze.cymbal(46, v, i)
        if tight:
            delta = single(y, beat, i, v, close)
        else:
            delta = stroke(y, beat, i, v, close, not 38.1 < a < 38.4)
        if pos < 0:
            delta = delta[-pos:]
            pos = 0
        segment = layer[pos : pos + len(delta)]
        segment += delta[: len(segment)]
    return balance.finish("Drums", layer, origin)


def perform(wet, notes, origin=0, *, tight=False):
    """Revoice a stock drum print. Leave the 0:46 tom fill and ending intact."""
    start = max(0, round((31 - origin) * SR))
    end = min(len(wet), round((62 - origin) * SR))
    if end <= start or not wet[start:end].any():
        return wet
    origin += start / SR
    current = wet[start:end]
    t = origin + np.arange(len(current)) / SR
    change = hand(notes, len(current), origin, tight=tight)
    if not change.any():
        return wet
    gain = contour(
        t,
        [
            (31.36, 0),
            (31.45, 1),
            (45.90, 1),
            (46.29, 0),
            (47.3, 0),
            (47.97, 1),
            (60.40, 1),
            (61.49, 0),
        ],
    )
    y = wet.copy()
    y[start:end] += (change + 0.41 * wash(current + change)) * gain[:, None]
    return y
