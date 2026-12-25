"""Coordinate the bass release and the guitar hand with the toms at the break."""

import numpy as np

from .band import SR, contour
from .strum import wave


def bass(dry, notes, origin=0):
    """Sustain the first low A through the middle tom and pluck again on the floor tom.

    Only shape the original three-note gesture. A rewritten phrase should play
    as entered without imposing this particular fingering on the new notes.
    """
    start = round((125.217 - origin) * SR)
    stop = round((127.075 - origin) * SR)
    if start < 0 or stop > len(dry):
        return dry
    phrase = [(a, b, k, v) for a, b, k, v in notes if 125.217 < b and a < 127.075]
    # The previous low E is still ringing when the first tom sounds.
    phrase = [row for row in phrase if not (row[0] < 125.217 and row[1] < 125.30)]
    if len(phrase) != 3:
        return dry
    line = np.zeros(stop - start)
    # Written start, release, key, anticipation, extra sustain, pressure and phase.
    figures = [
        (125.320, 125.605, 33, 0.049, 0.290, 0.17, 0.11),
        (126.030, 126.231, 33, 0.122, 0.050, 0.132, 1.15),
        (126.276, 126.719, 45, 0.031, 0.000, 0.159, 2.30),
    ]
    for (a, b, key, v), (strike, end, pitch, early, hold, level, angle) in zip(phrase, figures):
        if abs(a - strike) > 0.002 or abs(b - end) > 0.002 or key != pitch:
            return dry
        onset = a - early
        length = b + hold - onset
        i = round((onset - origin) * SR) - start
        t = np.arange(round((length + 0.21) * SR)) / SR
        f = 440 * 2 ** ((key - 69) / 12)
        rate = 1 + 0.024 * np.exp(-t / 0.037)
        rate -= 0.008 * np.sin(2 * np.pi * 2.7 * t) + 0.0037 * np.sin(2 * np.pi * 5.4 * t)
        osc = angle + np.cumsum(2 * np.pi * f / SR * rate)
        # Pluck toward the neck so the octave answers with its fundamental.
        harmonics = np.sin(osc) + 0.13 * np.exp(-t / 0.77) * np.sin(2.001 * osc + 0.9)
        harmonics += 0.071 * np.exp(-t / 0.9) * np.sin(3.004 * osc + 0.84)
        harmonics += 0.038 * np.exp(-t / 0.45) * np.sin(4.009 * osc + 0.44)
        harmonics += 0.022 * np.exp(-t / 0.13) * np.sin(5.014 * osc + 0.91)
        damping = np.exp(-np.maximum(0, t - length) / 0.021)
        attack = 1 - np.exp(-t / (0.014 if key == 33 else 0.024))
        swell = 0.86 + 0.14 * np.sin(2 * np.pi * 3 * t - 0.81)
        line[i : i + len(t)] += level * (v / 99) ** 1.22 * attack * damping * swell * harmonics
    region = (np.arange(len(line)) + start) / SR + origin
    mix = contour(region, [(125.22, 0), (125.301, 1), (126.93, 1), (127.07, 0)])
    y = dry.copy()
    y[start:stop] += mix * (line - y[start:stop])
    return y


def rhythm(dry, part, notes, origin=0):
    """Let the E string ring into the A chord as the hand crosses the tom fill."""
    start = round((124.6 - origin) * SR)
    stop = round((126.85 - origin) * SR)
    if start < 0 or stop > len(dry):
        return dry
    strokes = [(a, b, key, v) for a, b, key, v in notes if 124.70 < a < 126.09]
    # Only use this fingering for the original chord changes. On a rewritten
    # phrase, keep the player's own timing, voicing and releases.
    gestures = [
        (124.77, 125.216, (40, 47), 0, 0.83, 0.14),
        (125.253, 125.414, (52, 59), 0, 0.45 if part else 0.31, 0.24),
        (
            125.432,
            125.562,
            (45, 52, 57),
            -0.064 if part else -0.109,
            0.46 if part else 0.68,
            0.201,
        ),
        (125.589, 125.890, (45, 52, 57), 0, 0.85 if part else 0.51, 0.095),
        (125.923, 126.28, (45, 52, 57), 0, 0.57 if part else 0.83, 0.126),
    ]
    expected = [
        (a, b, k, shift, pressure, extra)
        for a, b, keys, shift, pressure, extra in gestures
        for k in keys
    ]
    if len(strokes) != len(expected):
        return dry
    rng = np.random.default_rng(1083 + part)
    y = np.zeros(stop - start)
    for (a, b, k, v), (on, end, pitch, shift, pressure, extra) in zip(strokes, expected):
        if abs(a - on) > 0.012 or abs(b - end) > 0.014 or k != pitch:
            return dry
        if a < 125:
            extra = 0.122 if k == 40 else 0.155
        length = b - a + extra
        pos = round((a + shift + rng.uniform(-0.004, 0.012) - origin) * SR) - start
        u = np.arange(min(len(y) - pos, round((length + 0.29) * SR))) / SR
        f = 440 * 2 ** ((k - 69) / 12)
        z = wave(u, f, rng, pressure, 17, length, 0)
        # A second plane of motion decays slowly as the pick glances off.
        phase = (
            2 * np.pi * f * (u * (1 + 0.002 * (2 * part - 1)) + 0.00043 * (1 - np.exp(-u / 0.025)))
        )
        z += 1.02 * np.sin(phase) * np.exp(-u * 1.65 - np.maximum(u - length, 0) * 19)
        z *= 1 - np.exp(-u / 0.008)
        y[pos : pos + len(u)] += pressure * (v / 105) ** 1.43 * 0.069 * z
    t = origin + (start + np.arange(len(y))) / SR
    active = contour(t, [(124.84, 0), (125.14, 1), (126.26, 1), (126.48, 0)])
    out = dry.copy()
    out[start:stop] += active * (0.78 * y - 0.51 * dry[start:stop])
    return out
