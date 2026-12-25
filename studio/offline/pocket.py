"""Coordinate the bass release and the guitar hand with the toms at the break."""

import numpy as np

from .band import SR, contour, eq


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


def rhythm(dry, origin=0):
    """Ease the pick on the short upstroke and clear the strings before the toms."""
    start = round((125.1 - origin) * SR)
    stop = round((126.55 - origin) * SR)
    if start < 0 or stop > len(dry):
        return dry
    x = dry[start:stop]
    t = np.arange(len(x)) / SR + 125.1
    # Change picking position as the right hand comes over the bridge.
    bridge = eq(
        x,
        (82, 0),
        (113, 0.9),
        (170, -1.7),
        (221, 2),
        (334, -5),
        (450, -1.2),
        (664, 3.8),
        (960, 1.9),
        (1400, -0.7),
        (2050, 0.9),
        (3550, 1.9),
        (6000, 0.3),
    )
    weight = contour(t, [(125.205, 0), (125.25, 0.73), (126.3, 0.73), (126.45, 0)])
    mute = contour(
        t,
        [
            (125.177, 1),
            (125.249, 0.27),
            (125.273, 0.64),
            (125.367, 0.33),
            (125.397, 0.19),
            (125.44, 0.68),
            (125.543, 0.10),
            (125.574, 1.12),
            (125.801, 0.95),
            (125.886, 0.18),
            (125.913, 1.09),
            (126.125, 0.96),
            (126.23, 0.29),
            (126.33, 1),
        ],
    )
    y = dry.copy()
    y[start:stop] = (x + weight * (bridge - x)) * mute**1.49
    return y
