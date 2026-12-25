"""Render the string section and lead in the break, then balance their backing.

The pickup section and its room are independent. Cue times are seconds on
the album clock. Only the short break and its tails are replaced.
"""

import numpy as np

from .band import SR, contour, db, eq, high, hip, lop, room, side

START = 125
END = 144

# Fader rides in dB. Pull the chords under the held melody at the end.
RIDES = {
    "Lead": [
        (125, -13),
        (126.75, -6),
        (127.23, -4),
        (127.44, -2),
        (127.61, -12),
        (128, -10),
        (128.2, 0),
        (128.55, -4),
        (129.1, -4),
        (129.77, -7),
        (130.14, -4),
        (130.65, -4),
        (131.12, -6),
        (131.43, -3),
        (132.78, -1.7),
        (133, -1),
        (133.5, -4),
        (134.38, -5),
        (135.5, -5),
        (136.05, 4.5),
        (136.84, 5),
        (137, -2),
        (138, -2),
        (139, 0.3),
        (140.8, 1),
        (141.08, -7),
        (141.62, -14),
    ],
    "Strings": [
        (125, -7),
        (126.66, -3),
        (127.1, -6),
        (128.23, -4),
        (128.98, -3),
        (129.93, -8),
        (130.24, -2),
        (130.44, 0.5),
        (130.81, -2.5),
        (131.08, -4),
        (131.44, -1),
        (132.11, -1.7),
        (132.54, -0.6),
        (133.1, 0.1),
        (133.94, 1.5),
        (134.35, 0.8),
        (135.48, 1.7),
        (136.05, -2),
        (136.94, 1.5),
        (137.43, -1),
        (138.1, 0.2),
        (138.81, 0.8),
        (139.28, 0.6),
        (139.67, 1),
        (140.46, -1),
        (141.3, -4),
    ],
    "Rhythm": [
        (125, 0),
        (126.21, 0),
        (126.32, -2),
        (126.86, -4),
        (127.1, -5),
        (127.21, -0.5),
        (128.2, 0),
        (129.98, 0),
        (130.32, -1),
        (131.11, -1.7),
        (132.1, -1.8),
        (132.8, -2.2),
        (133.75, -5.5),
        (134.3, -5),
        (135.88, -4.5),
        (136.2, -4),
        (137.05, -5.6),
        (138.47, -5.6),
        (139.47, -6.5),
        (140.81, -4.8),
        (141, -2.5),
    ],
    "Bass": [
        (125, 0),
        (126.42, 0),
        (126.83, -5),
        (127.2, 0),
        (127.9, 0),
        (128.4, 0.8),
        (129.98, 1.6),
        (130.1, 0),
        (131.02, 0.7),
        (132.5, 1.2),
        (136, 1.6),
        (139.13, 1.4),
        (140.8, 0.7),
    ],
    "Low drums": [
        (125, 0.5),
        (125.83, 0),
        (125.96, -1),
        (126.24, -1),
        (126.35, 1),
        (127.23, 1),
        (127.5, 0),
    ],
    "Drums": [
        (125, 0),
        (125.83, 0),
        (125.96, -4),
        (126.25, -3),
        (126.42, -0.5),
        (126.94, 1.8),
        (127.65, 0.3),
        (128.2, -1),
        (130.2, -1),
        (130.53, -3.8),
        (130.92, -4.6),
        (131.1, -1.5),
        (132.16, -0.6),
        (134.7, -0.9),
        (140.85, -0.9),
        (141, -3.8),
    ],
}


def drift(t, hz, seed):
    rng = np.random.default_rng(seed)
    knots = np.arange(0, t[-1] + 1 / hz, 1 / hz)
    return np.interp(t, knots, rng.normal(size=len(knots)))


def voices(notes, samples, lead, start=START):
    """Build dry stereo output from (onset, release, key, velocity) events."""
    rng = np.random.default_rng(99823 + int(lead))
    x = np.zeros((samples, 2))
    pans = (-0.69, 0.75) if lead else (-0.95, 0.89, -0.51, 0.64)
    release = 0.18 if lead else 0.24
    for index, (a, e, key, velocity) in enumerate(notes):
        if not start <= a < start + samples / SR:
            continue
        for i, pan in enumerate(pans):
            f = 440 * 2 ** ((key - 69) / 12)
            delay = rng.uniform(-0.01, 0.016) + 0.006 * i
            loc = max(0, round((a + delay) * SR) - round(start * SR))
            length = e - a - delay + 0.03
            t = np.arange(min(samples - loc, int((length + release * 5) * SR))) / SR
            if len(t) == 0:
                continue
            entry = (0.018 if lead else 0.036) * rng.uniform(0.78, 1.3)
            lift = np.exp(-np.maximum(0, t - length) / release)
            env = (1 - np.exp(-t / entry)) * lift * (1 + 0.17 * drift(t, 9, index * 17 + i))
            env *= np.exp(-t / (rng.uniform(0.54, 1.1) if lead else rng.uniform(1.7, 3.8)))
            if not lead:
                env *= 1 + 0.38 * np.sin(
                    2 * np.pi * rng.uniform(0.52, 1.23) * t + rng.uniform(-np.pi, np.pi)
                )
            # Vibrato grows after each attack. Slow tuning drift differs between players.
            vibrato = np.sin(2 * np.pi * t * rng.uniform(4.7, 6.1) + rng.uniform(-np.pi, np.pi))
            rate = 1.009 + rng.uniform(-0.010, 0.010) + 0.0065 * drift(t, 12, index * 58 + i)
            rate += 0.008 * vibrato * (1 - np.exp(-t / 0.12)) + rng.uniform(-0.018, 0.006) * np.exp(
                -t / 0.025
            )
            phase = np.cumsum(rate) * (2 * np.pi * f / SR)
            tone = np.zeros(len(t))
            for h in range(1, 13):
                hz = f * h
                amp = (1 / h**0.84) * (
                    1
                    + 0.44 * np.exp(-(((hz - 900) / 410) ** 2))
                    + 0.32 * np.exp(-(((hz - 2320) / 417) ** 2))
                )
                if lead and h == 2:
                    amp *= 1.24
                if h == 1 and lead:
                    amp *= 0.9
                amp *= np.exp(-((hz / 4200) ** 2))
                if amp < 0.002 or hz >= 0.45 * SR:
                    continue
                level = amp * (1 + 0.17 * drift(t, 17, index * 119 + i * 13 + h))
                tone += level * np.cos(h * phase + rng.uniform(-np.pi, np.pi))
            pressure = rng.normal(size=len(t))
            tone += 0.135 * lop(hip(pressure, 1050), 5600) * (1 + 2 * np.exp(-t / 0.023))
            y = env * (np.tanh(0.75 * tone) * 1.44 if lead else tone)
            amount = (0.023 if lead else 0.0108) * (velocity / 100) ** 1.85
            if key >= 80 and not lead:
                amount *= 1.32
            if key in (71, 72) and not lead:
                amount *= 0.82
            x[loc : loc + len(t)] += y[:, None] * amount * np.sqrt([1 - pan, 1 + pan])
    return x


def ride(x, name):
    seconds = START + np.arange(len(x)) / SR
    return x * db(contour(seconds, RIDES[name]))[:, None]


def hall(x):
    """Dense early reflections, saturation and a stereo modulated delay."""
    m = x.mean(axis=1)
    s = (x[:, 0] - x[:, 1]) * 0.5
    y = side(m * 0.55, s * 0.86)
    y += room(m, 1.42, 0.019, 9586) * 0.58
    y += room(m, 0.64, 0.011, 8952) * 0.42
    pre = hip(y, 340)
    harm = np.tanh(14 * pre + 0.15) - np.tanh(0.15)
    y = 0.62 * y + 0.040 * lop(harm, 4900)
    y = eq(
        y,
        (250, 0),
        (500, 0.8),
        (650, 0.7),
        (980, -1.2),
        (1300, 0.3),
        (1670, 2.4),
        (2360, 2.5),
        (3000, 0.6),
        (3900, -2),
        (6800, -10),
    )
    t = np.arange(len(y)) / SR
    wet = room(m, 0.78, 0.008, 387) * 0.31
    for i in [0, 1]:
        for j in [0, 1, 2]:
            phase = 2 * np.pi * t * (0.81 + i * 0.29 + j * 0.23) + 2.65 * (j + i)
            shift = 0.016 * (1 + j) + 0.0018 * np.sin(phase) + 0.00085 * drift(t, 9, i * 5 + j)
            wet[:, i] += 0.16 * np.interp(t - shift, t, y[:, 1 - i])
    y = y * 0.81 + wet
    s = (y[:, 0] - y[:, 1]) * 0.5
    return side(y.mean(axis=1) * 0.92, s * 1.12)


def reflections(x, player, t):
    """Scatter the two amplified takes across short and slowly moving acoustic paths."""
    mono = x.mean(axis=1)
    rng = np.random.default_rng(1284 + player)
    taps = np.zeros_like(mono)
    for i in range(7):
        dt = rng.uniform(0.012, 0.085) + 0.002 * drift(t - START, 4, 1261 + i + player * 117)
        taps += np.interp(t - dt, t, mono, left=0) * (-1) ** i / np.sqrt(7)
    early = room(mono, 1.14, 0.001, 1482 + player)
    late = room(taps, 0.52, 0.013, 1167 + player)
    cross = side(taps, (-1) ** player * taps * 0.65)
    spread = 0.40 * x + 0.55 * early + 0.30 * cross + 0.77 * late
    spread = eq(
        spread,
        (140, -4),
        (300, -2),
        (600, 1),
        (980, 0.3),
        (1780, 1.4),
        (2240, -1.7),
        (3300, -1.3),
        (4800, 0),
        (8700, -5),
    )
    amount = contour(
        t,
        [
            (125, 0),
            (126, 0.58),
            (127, 0.8),
            (128, 0.5),
            (129, 0.55),
            (130, 0.98),
            (133, 0.96),
            (134, 0.83),
            (135, 0.65),
            (136, 0.89),
            (137, 1),
            (141, 1),
            (141.6, 0),
        ],
    )
    return x + amount[:, None] * (spread * 1.0 - x)


def apply_break(key, y, notes, live=None):
    """Render a replacement for the break in a full-length stereo tracking stem."""
    role = "Rhythm" if key == "Rhythm II" else key
    if role not in ("Lead", "Strings", "Bass", "Drums", "Rhythm") or len(y) <= START * SR:
        return y
    section = slice(START * SR, END * SR)
    old = y[section]
    size = len(old)
    # Pad the processing window for filters and time-based effects on short previews.
    x = np.zeros(((END - START) * SR, 2))
    x[:size] = old
    t = START + np.arange(len(x)) / SR
    if role in ("Lead", "Strings"):
        if live is None:
            direct = voices(notes, len(x), role == "Lead")
        else:
            direct = np.zeros_like(x)
            direct[:size] = live[section] if live.ndim == 2 else live[section, None]
        x = ride(hall(direct), role) * (0.72 if role == "Lead" else 0.87)
        mid = x.mean(axis=1)
        stereo = side(mid * 0.64, (x[:, 0] - x[:, 1]) * 0.56)
        air = room(mid, 1.43, 0.008, 241 if role == "Lead" else 391)
        x = eq((stereo + 0.5 * air) * 0.76, (300, 0), (1030, 0.6), (1700, -1.1), (2900, -2.5), (5200, -3.3))
    elif role == "Rhythm":
        x = ride(x, role)
        x += 0.16 * room(x.mean(axis=1), 1.2, 0.015, 387)
        x = eq(
            x,
            (140, -0.9),
            (220, -0.9),
            (440, 1.5),
            (640, 1.4),
            (920, 1.1),
            (1400, 1.7),
            (2100, 0),
            (4400, 0),
        )
        x = reflections(x, int(key == "Rhythm II"), t)
    elif role == "Bass":
        x = ride(x, role) * 1.12
    else:
        upper = high(x, 160)
        x = upper + ride(x - upper, "Low drums")
        x = eq(x, (100, 0), (230, 0), (1100, 0), (4600, -2.6), (7500, -1.7), (9200, -0.8))
        x = ride(x, role)
        fill = contour(
            t,
            [
                (125, 0),
                (127, 0.6),
                (130, 1),
                (132, 0.9),
                (134, 0.9),
                (136, 1.2),
                (139, 0.7),
                (139.5, 2.2),
                (140.1, 2.8),
                (140.25, 4.7),
                (140.82, 5.7),
                (140.9, 0),
            ],
        )
        x *= db(fill)[:, None]
    # The cymbal and string releases extend into the next section.
    blend = contour(START + np.arange(size) / SR, [(START, 0), (125.18, 1), (142, 1), (143.95, 0)])[:, None]
    result = y.copy()
    result[section] = old + blend * (x[:size] * 1.08 - old)
    return result
