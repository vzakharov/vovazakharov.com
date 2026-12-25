"""Loose handclaps and stick strikes for the build before the chorus."""

import numpy as np

from .band import SR, contour, eq, hip, lop, room, side


def burst(rng, t, soft):
    h = rng.uniform(0.9, 1.08)
    brush = hip(lop(rng.standard_normal(len(t)), h * 2400, 2), h * 610, 2)
    brush /= np.std(brush)
    high = hip(lop(rng.standard_normal(len(t)), 7400), 2100)
    body = hip(lop(rng.standard_normal(len(t)), 1650), 540)
    feel = 0.73 * brush + 0.51 * body + 0.51 * high
    count = 1 if soft else 4
    env = np.zeros_like(t)
    for i in range(count):
        u = t - i * rng.uniform(0.0045, 0.0085)
        env += np.exp(-np.maximum(0, u) * rng.uniform(85, 145)) * (u >= 0) * rng.uniform(0.7, 1.16)
    clap = feel * env
    decay = np.exp(-t / rng.uniform(0.034, 0.058))
    if soft:
        clap += 0.47 * decay * feel
        f = rng.uniform(890, 1220)
        clap += 0.06 * decay * np.sin(t * 2 * np.pi * f) * np.exp(-t / 0.021)
        clap += 0.075 * np.sin(t * 2 * np.pi * f * 0.455) * np.exp(-t / 0.023)
    else:
        clap += (0.78 * feel + 0.37 * high) * np.exp(-t / 0.046)
    return clap * (1 - np.exp(-t / 0.00068))


def build(wet, notes):
    a = 78 * SR
    b = min(87 * SR, len(wet))
    if b <= a:
        return wet
    close = np.zeros(b - a)
    sides = np.zeros_like(close)
    rng = np.random.default_rng(3291)
    t = np.arange(len(close)) / SR + 78
    for start, _, key, v in notes:
        if not (78.3 < start < 86.1):
            continue
        pos = round(start * SR) - a
        u = np.arange(min(round(SR * 0.38), len(t) - pos)) / SR
        if not len(u):
            continue
        span = slice(pos, pos + len(u))
        if key in (37, 39):
            soft = key == 37
            strength = (0.028 if soft else 0.030) * (v / (72 if soft else 99)) ** 1.8
            if start > 81.6:
                strength *= 0.63
            close[span] += strength * burst(rng, u, soft)
            sides[span] += strength * (0.365 if soft else 0.58) * burst(rng, u, soft)
        if key in (43, 45, 36):
            noise = hip(lop(rng.normal(size=len(u)), 4000), 450, 1)
            click = noise * np.exp(-u / 0.006)
            hit = np.cos(2 * np.pi * rng.uniform(590, 820) * u) * np.exp(-u / 0.009)
            close[span] += (hit * 0.007 + 0.077 * click) * (v / 112) ** 1.35
            if key == 36:
                # The skin initially flexes over a much smaller area than the
                # main vibrating mode. Let this short knock excite the room.
                phi = 2 * np.pi * (325 * u + 3.1 * (1 - np.exp(-u / 0.006)))
                knock = 0.020 * np.sin(phi) + 0.009 * np.cos(phi * 1.73) + 0.035 * noise
                close[span] += np.exp(-u / 0.027) * knock * (v / 112) ** 1.35
    acc = side(close, sides)
    acc += room(close, 1.32, 0.012, 673) * 0.88
    acc += room(close, 0.54, 0.017, 737) * 0.93
    acc = eq(
        acc,
        (60, -15),
        (270, -1),
        (470, -2.1),
        (1000, 1.15),
        (1870, -0.8),
        (3400, -2),
        (6600, -0.5),
        (14000, -3),
    )
    original = wet[a:b]
    gain = contour(t, [(78.28, 1), (78.33, 0.16), (81.59, 0.23), (82, 0.13), (85.14, 0.42), (85.25, 1)])
    out = wet.copy()
    upper = hip(original, 350, 2)
    out[a:b] += upper * (gain - 1)[:, None] + acc
    out[a:b] *= contour(t, [(85.15, 1), (85.19, 0.79), (85.29, 0.79), (85.33, 1)])[:, None]
    return out
