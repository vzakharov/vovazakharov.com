"""Motion of the string section and drum kit around the guitar break."""

import numpy as np

from .band import SR, contour, eq, high, hip, lop, room, side


def octave(y, origin=0):
    """Let the bridge pickup's octave bloom under the falling figure."""
    start = (127 - origin) * SR
    if start < 0 or len(y) < start + 3 * SR:
        return y
    x = y[start : start + 3 * SR]
    t = np.arange(len(x)) / SR + 127
    level = contour(t, [(128.38, 0), (128.54, 0.50), (128.59, 1), (129.11, 1), (129.18, 0.32), (129.22, 0)])
    # Keep a little weight behind the speaker as the fundamental recedes.
    z = high(x, 89, 6)
    return_amplitude = high(z, 178, 4)
    blend = z * 1.76 + 0.29 * x - 1.11 * return_amplitude
    y = y.copy()
    y[start : start + len(x)] += level[:, None] * (blend - x)
    return y


def bow(wet, t):
    # The upper counterline should arrive behind the plucked strings, then sustain
    # as the hand moves on. The very highest harmonics become diffuse as they decay.
    r = eq(
        wet,
        (110, -4),
        (350, -1),
        (525, 0.4),
        (768, 1.3),
        (990, 1.6),
        (1400, -1.7),
        (2060, -0.8),
        (3150, 2.1),
        (4600, 3.8),
        (8300, -1),
    )
    m = r.mean(axis=1)
    s = (r[:, 0] - r[:, 1]) * 0.5
    roomed = room(m, 1.74, 0.01, 16542) + 0.72 * room(s, 0.69, 0.012, 278)
    v = roomed * 0.39 + side(0.84 * m, 0.94 * s)
    amount = contour(t, [(125, 0), (126, 1), (141.3, 1), (142.96, 0)])
    ride = contour(
        t,
        [
            (126, 1),
            (127, 1.11),
            (128.22, 1.36),
            (128.49, 1.18),
            (129.35, 1.4),
            (130.18, 1.04),
            (130.63, 1.4),
            (130.88, 1.74),
            (131.11, 1.24),
            (132.12, 1.03),
            (133.4, 1.1),
            (134.4, 0.91),
            (134.64, 0.76),
            (135.5, 1.02),
            (135.91, 1.28),
            (136.52, 1.57),
            (136.96, 1.14),
            (137.23, 1),
            (138.66, 1.26),
            (139, 1.05),
            (140.45, 1.13),
            (141, 1),
        ],
    )
    return wet + (v * ride[:, None] - wet) * amount[:, None]


def breaks(wet, t, notes):
    # Shake from the other head and stick, especially as we move across the toms.
    rng = np.random.default_rng(945)
    heads = np.zeros(len(t))
    metal = np.zeros(len(t))
    for a, b, key, v in notes:
        if not 125 < a < 141:
            continue
        pos = round((a - 125) * SR)
        span = slice(pos, pos + SR)
        u = np.arange(len(t[span])) / SR
        if key in (43, 45, 41, 38, 49, 57):
            r = rng.normal(size=len(u))
            m = hip(lop(r, 16500), 4800)
            q = hip(lop(r, 9300), 1350)
            s = (v / 110) ** 1.92
            if key in (49, 57):
                metal[span] += s * (0.035 * m + 0.011 * q) * np.exp(-u / 0.06)
            else:
                s *= 0.81 if key == 38 else 1.24
                metal[span] += s * (0.037 * m + 0.018 * q) * np.exp(-u / 0.029)
                f = rng.uniform(156, 188) if key == 38 else rng.uniform(98, 132)
                heads[span] += (
                    s
                    * 0.032
                    * np.sin(2 * np.pi * f * (u + 0.0041 * (1 - np.exp(-u / 0.012))))
                    * np.exp(-u / 0.053)
                )
    air = room(metal, 0.82, 0.007, 845)
    x = wet + metal[:, None] + 0.63 * air + heads[:, None]
    x = eq(
        x,
        (38, -1.5),
        (65, -1.1),
        (94, 1.2),
        (132, 1.6),
        (180, 0.15),
        (320, 1.3),
        (740, 1.7),
        (1520, 1.5),
        (3300, 0.8),
        (5200, -0.26),
        (7800, -1.1),
        (10200, 1.05),
        (15600, 1.6),
    )
    # Ease the pressure of the insistent snare roll without losing its pulse.
    gain = contour(
        t,
        [
            (125, 1),
            (126.2, 0.95),
            (126.86, 1),
            (127.25, 0.84),
            (128, 1),
            (128.15, 0.975),
            (129, 0.92),
            (130, 1),
            (130.92, 0.88),
            (131.18, 0.81),
            (131.83, 0.81),
            (132.08, 0.94),
            (134, 1),
            (136, 0.93),
            (137.23, 1),
            (139, 0.97),
            (139.95, 0.93),
            (140.78, 0.78),
            (141.1, 1),
        ],
    )
    amount = contour(t, [(125, 0), (125.38, 1), (140.9, 1), (141.66, 0)])
    return wet + (x * gain[:, None] - wet) * amount[:, None]


def balance(key, wet, notes=None):
    if len(wet) < 144 * SR:
        return wet
    if key == "Bass":
        return octave(wet)
    part = wet[125 * SR : 144 * SR]
    t = np.arange(len(part)) / SR + 125
    if key == "Drums":
        part = breaks(part, t, notes)
    elif key == "Strings":
        part = bow(part, t)
    else:
        return wet
    wet[125 * SR : 144 * SR] = part
    return wet
