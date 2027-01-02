"""Drum head motion and stick impacts heard by the close microphones and the room."""

import numpy as np

from .band import SR, contour, eq, high, hip, lop, room, side

TAU = 2 * np.pi


def contact(t, rng, key, v, beat):
    """The stick tip, the short shell response, then the lower resonant head."""
    bass = key == 36
    snare = key in (38, 40)
    noise = rng.normal(size=len(t))
    noise2 = rng.normal(size=len(t))
    impact = hip(lop(noise, 7250, 3), 2160)
    hand = rng.uniform(0.87, 1.14)
    thump = hip(lop(noise, 2200), 525)
    press = (v / 111) ** 1.68
    if bass:
        # The beater flexes the skin locally before the entire head moves.
        bend = TAU * (t + 0.0019 * (1 - np.exp(-t / 0.008)))
        knock = 0.036 * np.sin(bend * 298 * hand) + 0.041 * np.sin(bend * 163 * hand)
        knock += 0.124 * thump + 0.069 * hip(lop(noise2, 5850), 3400)
        knock *= np.exp(-t / 0.012)
        knock += 0.160 * impact * np.exp(-(((t - 0.0056) / 0.0048) ** 2))
        knock += (
            0.059 * np.cos(TAU * (105 * t + 0.13 * (1 - np.exp(-t / 0.022)))) * np.exp(-t / 0.029)
        )
        knock += 0.028 * np.sin(bend * 2018) * np.exp(-t / 0.0053)
        return press * knock * hand * (1 - np.exp(-t / 0.00084))
    pitch = {38: 196, 40: 200, 41: 62, 43: 88, 45: 117, 47: 136, 48: 159, 50: 174}[key]
    if 85.25 < beat < 86.1:
        pitch = 108 if beat < 85.6 else 94 if beat < 85.91 else 84
    phase = TAU * (t + 0.004 * hand * (1 - np.exp(-t / 0.021)))
    strike = hip(lop(noise, 8000), 3910)
    if snare:
        head = 0.114 * np.sin(phase * 193 + rng.uniform(-0.26, 0.26)) * np.exp(-t / 0.035)
        head += 0.056 * np.sin(phase * 392 * hand) * np.exp(-t / 0.022)
        head += 0.021 * np.sin(phase * 698 * hand) * np.exp(-t / 0.037)
        rim = hip(lop(noise2, 2900), 890)
        head += (0.25 * rim + 0.39 * strike + 0.105 * impact) * np.exp(-t / (0.0036 * hand))
        head += 0.079 * np.sin(phase * 1442 * hand) * np.exp(-t / 0.003)
        # Loose wires rebound against the lower head in closely spaced clusters.
        wire = hip(lop(noise2, 8310), 2460)
        rattle = (0.43 + np.clip(abs(13 * head), 0, 0.87)) * (1 - np.exp(-t / 0.008))
        head += 0.059 * wire * rattle * np.exp(-t / 0.049)
    else:
        phase = TAU * (t + 0.0041 * hand * (1 - np.exp(-t / 0.019)))
        head = np.zeros_like(t)
        for f, level, damp in [
            (1, 0.088, 0.12),
            (1.57, 0.070, 0.075),
            (2.09, 0.046, 0.054),
            (2.6, 0.035, 0.038),
            (3.38, 0.024, 0.044),
            (4.27, 0.019, 0.039),
            (5.14, 0.017, 0.024),
            (7.7, 0.010, 0.025),
            (12.3, 0.018, 0.02),
        ]:
            head += (
                np.sin(phase * f * pitch * rng.uniform(0.988, 1.012) + rng.uniform(-1.3, 1.3))
                * level
                * np.exp(-t / damp)
            )
        if 125.2 < beat < 126.1:
            head += (
                0.078
                * np.sin(phase * (55 if key == 45 else 89 if key == 43 else 119))
                * np.exp(-t / 0.11)
            )
        head += 0.083 * thump * np.exp(-t / 0.022) + (0.101 * impact + 0.024 * strike) * np.exp(
            -t / 0.011
        )
        head += 0.023 * hip(lop(noise2, 7330), 1440) * np.exp(-t / 0.036)
        head += 0.091 * hip(lop(noise2, 11700), 5870) * np.exp(-t / 0.0061)
    return head * press * hand * (1 - np.exp(-t / 0.00063))


def close_mics(x, events, origin=0):
    close = np.zeros(len(x))
    off = np.zeros_like(close)
    tail = np.zeros_like(close)
    sn = np.zeros_like(close)
    for i, (a, _, k, v) in enumerate(events):
        if k not in [36, 38, 40, 41, 43, 45, 47, 48, 50] or 78.26 < a < 85.12:
            continue
        pos = round((a - origin) * SR)
        if pos < 0 or pos >= len(x):
            continue
        rng = np.random.default_rng(1284 + i * 37)
        sl = slice(pos, pos + round((0.24 if k == 36 else 0.56) * SR))
        u = np.arange(len(close[sl])) / SR
        new = contact(u, rng, k, v, a)
        if k == 36:
            pan = 0
            new *= 0.79
            if 85 < a < 85.2:
                new *= 1.12
            tail[sl] = np.maximum(
                tail[sl],
                contour(
                    u,
                    [(0, 0.16), (0.009, 0.34), (0.023, 0.53), (0.14, 0.57), (0.205, 0)],
                ),
            )
        elif k in [38, 40]:
            pan = -0.04
            new *= 0.67
            sn[sl] = np.maximum(
                sn[sl],
                contour(
                    u,
                    [
                        (0, 0.17),
                        (0.009, 0.27),
                        (0.016, 0.44),
                        (0.07, 0.53),
                        (0.124, 0.64),
                        (0.222, 0.15),
                        (0.28, 0),
                    ],
                ),
            )
        else:
            pan = (45 - k) * 0.112
            if 85.29 < a < 86.1:
                new *= 1.04 if a > 85.8 else 0.74
            elif 125.1 < a < 126.2:
                new *= 0.66
            else:
                new *= 0.79
        close[sl] += new
        off[sl] += new * pan
    # Shorten the close-mic ring separately from the space around the shells.
    upper = high(x, 720, 3)
    air = high(x, 3650, 2)
    hiss = high(x, 7600, 2)
    wash = upper * 0.39 + air * 0.34 + hiss * 0.27
    wet = x - 0.32 * air - 0.236 * hiss - 0.118 * upper
    wet -= sn[:, None] * (x - 0.33 * air - 0.32 * high(x, 275, 2))
    wet -= tail[:, None] * (1 - 0.4 * sn[:, None]) * wash
    # Room shared by the kit. Let the early reflections follow the position of each tom.
    send = hip(close, 267)
    direct = side(close, off)
    sent = 0.32 * room(send, 0.58, 0.008, 951) + 0.21 * room(send, 1.19, 0.018, 238)
    air = hip(lop(close, 9200), 2540)
    sent += 0.21 * room(air, 0.27, 0.005, 430)
    direct += sent
    direct = eq(
        direct,
        (38, -8),
        (90, -3),
        (145, -2),
        (190, -1),
        (345, -3),
        (515, -3),
        (920, -1.7),
        (1520, -0.8),
        (2500, -0.25),
        (3650, -0.5),
        (4900, 0.9),
        (6380, 1.3),
        (9200, -1.1),
        (14000, -10),
    )
    direct *= contour(
        np.arange(len(x)) / SR + origin,
        [
            (0, 1.08),
            (23, 1.08),
            (31, 0.96),
            (61, 0.96),
            (62.66, 1.05),
            (85, 1.04),
            (94, 0.94),
            (125, 1),
            (141, 1),
        ],
    )[:, None]
    return wet + direct


TOMS = (41, 43, 45, 47, 48, 50)


def heads(x, events, origin=0):
    """Use the tom microphones during fills. Leave the kick and snare open."""
    mask = np.zeros(len(x))
    for a, _, key, _ in events:
        if key not in TOMS:
            continue
        i = round((a - origin) * SR)
        lo = max(0, i - round(0.013 * SR))
        hi = min(len(x), i + round(0.27 * SR))
        if hi <= lo:
            continue
        t = (np.arange(lo, hi) - i) / SR
        env = contour(t, [(-0.013, 0), (0, 1), (0.083, 1), (0.27, 0)])
        mask[lo:hi] = np.maximum(mask[lo:hi], env)
    if not mask.any():
        return x
    # Rolls can go straight into a snare accent. Give that strike the full
    # bandwidth of the original microphones even if the tom is still ringing.
    for a, _, key, _ in events:
        if key not in (36, 38, 40):
            continue
        i = round((a - origin) * SR)
        lo = max(0, i - round(0.024 * SR))
        hi = min(len(x), i + round(0.126 * SR))
        if hi > lo:
            t = (np.arange(lo, hi) - i) / SR
            mask[lo:hi] *= contour(t, [(-0.024, 1), (0, 0), (0.064, 0), (0.126, 1)])
    return x + mask[:, None] * (close_mics(x, events, origin) - x)
