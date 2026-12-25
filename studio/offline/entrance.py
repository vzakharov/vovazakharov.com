"""Soft brushed chords and an anticipatory pick scrape before the chorus."""

import numpy as np
from scipy import signal

from .band import SR, contour, db, eq, hip, lop, room


def noise(rng, length, low, high):
    burst = hip(lop(rng.normal(size=length), high), low)
    return burst / max(np.std(burst), 1e-8)


def brush(notes, part, length, start):
    """Brush across each MIDI chord. Vary pressure, attack and the slide into accents."""
    rng = np.random.default_rng(95231 + part)
    y = np.zeros(length)
    ticks = np.unique(notes[:, 0], return_index=True)[1]
    for index, chord in enumerate(np.split(notes, ticks[1:])):
        if not len(chord):
            continue
        a, b = chord[0, :2]
        gap = b - a
        spacing = rng.uniform(0.007, 0.019)
        down = index % 2 == 0 or gap > 0.42
        jitter = rng.uniform(-0.021, 0.009)
        for j, (a, b, key, v) in enumerate(chord if down else chord[::-1]):
            offset = jitter + spacing * j + rng.uniform(-0.003, 0.003)
            loc = round((a + offset - start) * SR)
            duration = max(0.035, b - a - offset + rng.uniform(-0.035, 0.068))
            if loc < 0 or loc >= length:
                continue
            t = np.arange(min(length - loc, round((duration + 0.36) * SR))) / SR
            attack = rng.uniform(0.004, 0.012) * (1.7 if j == 0 else 0.92)
            envelope = (1 - np.exp(-t / attack)) * np.exp(-t / rng.uniform(0.18, 0.42))
            envelope *= np.exp(-np.maximum(t - duration, 0) / rng.uniform(0.048, 0.089))
            f = 440 * 2 ** ((key - 69) / 12)
            shift = rng.uniform(-0.034, 0.044) * np.exp(-t / 0.033)
            shift += rng.uniform(0.002, 0.01) * np.sin(t * rng.uniform(24, 39) + rng.uniform(-np.pi, np.pi))
            shift += rng.uniform(-0.007, 0.01)
            if index in (2, 8, 13):
                shift -= rng.uniform(0.048, 0.103) * np.exp(-t / 0.063)
            phase = np.cumsum((1 + shift) * (2 * np.pi * f / SR))
            bend = rng.uniform(0.000025, 0.0001)
            strike = rng.uniform(0.068, 0.165)
            angle = rng.uniform(-0.18, 0.18)
            string = np.zeros(len(t))
            for h in range(1, min(25, int(7600 / f))):
                amplitude = np.sin(np.pi * h * strike) * np.sin(0.096 * np.pi * h) / h**1.19
                amplitude += [0, 0.18, 0.04, -0.04][h] if h < 4 else 0
                damping = np.exp(-(h * 0.14 + (h * f / 2900) ** 2) * t)
                string += amplitude * damping * np.sin(phase * h * np.sqrt(1 + bend * h * h) + h * angle)
            string += 0.15 * noise(rng, len(t), 1800, 6500) * np.exp(-t / 0.027)
            string += 0.043 * noise(rng, len(t), 550, 5600)
            y[loc : loc + len(t)] += string * envelope * (0.069 * (v / 70) ** 1.55)
    return y


def scrape(rng, t):
    """Muted plectrum rubbing on a wound string. The ridges pass faster as the hand moves."""
    velocity = contour(
        t,
        [
            (93.04, 0.01),
            (93.26, 0.24),
            (93.46, 0.7),
            (93.59, 0.18),
            (93.77, 0.04),
            (93.9, 0.7),
            (93.967, 0.01),
        ],
    )
    phase = np.cumsum(2 * np.pi / SR * (250 + 1360 * velocity + 90 * noise(rng, len(t), 50, 250)))
    pressure = 0.63 * noise(rng, len(t), 1200, 4700)
    pressure += 0.46 * np.sin(phase) + 0.26 * np.sin(phase * 1.94) + 0.16 * np.sin(phase * 3.13)
    return velocity * pressure


def pickup(dry, part, notes, origin=0):
    """Change the dry performance, preserving the original releases and MIDI pitches."""
    if origin > 84 or len(dry) < round((95 - origin) * SR):
        return dry
    sel = slice(round((84 - origin) * SR), round((95 - origin) * SR))
    dry = np.asarray(dry, dtype=np.float64).copy()
    y = dry[sel]
    z = brush(notes[(notes[:, 0] > 85) & (notes[:, 0] < 92)], part, len(y), 84)
    t = 84 + np.arange(len(y)) / SR
    mix = contour(t, [(84.5, 0), (85, 1), (92, 1), (92.7, 0)])
    # As the fill ends, dig back in with the normal strum under the brushed one.
    depth = contour(t, [(85.3, 0), (86.13, 0.14), (86.41, 0.46), (91.8, 0.46), (92, 0)])
    y += mix * (1 - depth) * (z - y * 0.81)
    onset = notes[(notes[:, 0] > 93.9) & (notes[:, 0] < 94.1)]
    if len(onset):
        a = round(9 * SR)
        b = round((onset[0, 0] - 84) * SR)
        rng = np.random.default_rng(8951 + part)
        y[a:b] += 0.0031 * scrape(rng, t[a:b])
    return dry


def cabinet(x):
    z = hip(lop(x, 7200), 160)
    z = signal.resample_poly(z, 2, 1)
    z = np.tanh(32 * z + 0.095) - np.tanh(0.095)
    # Filters here run at twice the project rate. A nominal 92.5 Hz becomes 185 Hz.
    z = hip(z, 92.5)
    z = np.tanh(2.3 * z - 0.21) + np.tanh(0.21)
    z = signal.resample_poly(z, 1, 2)
    return eq(
        z,
        (110, -14),
        (270, 2.5),
        (460, 1.5),
        (650, -1.8),
        (920, -0.5),
        (1210, 3.8),
        (1560, 1.8),
        (1950, 2.9),
        (2290, 8.4),
        (2790, 1.4),
        (3700, 3.7),
        (4500, -3),
        (6100, -16),
        (8300, -33),
    )


def process(wet, dry, part, origin=0):
    """Reamp either the synthesized part or a player through the quieter verse rig."""
    if origin > 84 or len(wet) < round((95 - origin) * SR):
        return wet
    sel = slice(round((84 - origin) * SR), round((95 - origin) * SR))
    x = dry[sel]
    t = 84 + np.arange(len(x)) / SR
    g = cabinet(x)
    pan = np.array([1.0, 0.085])[:: 1 - 2 * part]
    early = room(g, 0.61, 0.006, 6722 + part)
    wash = room(g, 1.28, 0.032, 2031 + part)
    y = g[:, None] * pan * 0.49 + 0.50 * early + 0.27 * wash
    level = contour(
        t,
        [
            (84, -25),
            (85.14, -15),
            (85.47, -6),
            (85.94, -6),
            (86.13, -17),
            (86.36, -11),
            (86.66, 1),
            (86.81, -2),
            (87.03, -1),
            (87.35, -4.5),
            (87.61, -4),
            (87.87, -7),
            (88.23, -4),
            (88.48, -4.6),
            (88.97, -7),
            (89.18, -5),
            (89.52, -2.3),
            (89.81, -3.2),
            (90.2, -2.3),
            (90.55, -6),
            (90.85, -1),
            (91.16, 1.7),
            (91.44, 0.6),
            (91.67, 0.6),
            (91.78, -6),
            (91.97, -24),
            (92.2, -30),
            (93, -11),
            (93.94, -10),
        ],
    )
    blend = contour(t, [(84.66, 0), (85, 1), (93.932, 1), (93.962, 0)])
    wet = wet.copy()
    # Bring in the main amp as the player digs in. Keep the pause clear
    # so that the last brush of the muted strings is still audible.
    swell = contour(
        t,
        [
            (84, 0),
            (85.14, 0.6),
            (85.88, 0.8),
            (86.13, 0.52),
            (86.57, 1),
            (91.52, 1),
            (91.91, 0.54),
            (92.3, 0),
        ],
    )
    main = contour(
        t,
        [
            (85, 0),
            (85.45, 0.18),
            (85.92, 0.17),
            (86.13, 0.05),
            (86.46, 0.47),
            (90, 0.52),
            (91.58, 0.59),
            (91.85, 0.16),
            (91.98, 0),
        ],
    )
    y *= (0.023 * db(level) * (1 + 0.72 * swell))[:, None]
    wet[sel] += (y - wet[sel] * (1 - main[:, None])) * blend[:, None]
    return wet
