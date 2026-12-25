"""The tom roll into the pre-chorus and a quiet, suspended hat on the stop."""

import numpy as np
from scipy import signal

from .band import SR, contour, hip, lop, room


def shell(t, rng, low, high, strike):
    # At high pressure the resonant head and shell respond to the batter.
    # The upper mode recedes first, leaving the low head ringing.
    phase = 2 * np.pi * t
    bend = (1 - np.exp(-t / 0.031)) * 0.031
    base = low + rng.uniform(-1.6, 1.6)
    top = high + rng.uniform(-2.2, 2.2)
    clamped = low > 94
    y = (
        (0.066 if clamped else 0.125)
        * np.sin(phase * base + 2 * np.pi * 10 * bend)
        * np.exp(-t / (0.085 if clamped else 0.168))
    )
    y += (
        (0.18 if clamped else 0.124)
        * np.sin(phase * top + 2 * np.pi * 16 * bend + 0.51)
        * np.exp(-t / 0.073)
    )
    y += 0.050 * np.sin(phase * top * 1.58 + 2 * np.pi * 14 * bend + 1.5) * np.exp(-t / 0.056)
    y += 0.039 * np.sin(phase * top * 1.96 + 2 * np.pi * 37 * bend + 0.13) * np.exp(-t / 0.034)
    y += 0.028 * np.sin(phase * top * 2.83 + 0.41) * np.exp(-t / 0.025)
    wood = hip(lop(rng.normal(size=len(t)), 2000), 340)
    y += 0.067 * wood * np.exp(-t / 0.023)
    y += 0.035 * hip(lop(rng.normal(size=len(t)), 7800), 2200) * np.exp(-t / 0.021)
    return y * strike * (1 - np.exp(-t / 0.0013))


def build(wet, notes):
    if len(wet) < 95 * SR:
        return wet
    frame = slice(85 * SR, 95 * SR)
    original = wet[frame]
    t = 85 + np.arange(len(original)) / SR
    layer = np.zeros(len(t))
    rng = np.random.default_rng(4130)
    mask = np.zeros(len(t))
    for onset, _, key, velocity in notes:
        if not (85.29 < onset < 86.10 and key in (43, 45)):
            continue
        i = round((onset - 85) * SR)
        u = np.arange(round(SR * 0.46)) / SR
        span = slice(i, i + len(u))
        # Increasingly rimward strikes weight the overtone in the final two hits.
        low = 72 if key == 45 else 79
        if 85.74 < onset < 85.94:
            low = 99
        high = 107 if key == 45 else 113
        strength = (velocity / 107) ** 1.25
        if key == 45:
            strength *= 0.81
        elif onset < 85.4:
            low, high = 69, 95
        elif onset > 85.92:
            low, high = 83, 107
            strength *= 0.80
        layer[span] += shell(u, rng, low, high, strength)
        mask[span] = np.maximum(mask[span], contour(u, [(0, 0.2), (0.003, 0.9), (0.14, 0.9), (0.19, 0)]))
    low = signal.sosfiltfilt(signal.butter(4, 320, fs=SR, output="sos"), original, axis=0)
    gate = contour(t, [(86.08, 1), (86.14, 0)])
    x = original + gate[:, None] * (layer[:, None] - low * mask[:, None])
    x += 0.35 * room(hip(layer, 300), 0.62, 0.007, 999)
    for onset, _, key, v in notes:
        if key != 42 or not 91.96 < onset < 92.10:
            continue
        i = round((onset - 85) * SR)
        u = np.arange(round(2.2 * SR)) / SR
        brush = hip(lop(rng.normal(size=len(u)), 11500), 4250)
        flex = 0.92 + 0.12 * np.sin(2 * np.pi * 6.49 * u) + 0.07 * np.sin(2 * np.pi * 2.29 * u)
        tail = (
            0.016
            * (v / 62)
            * brush
            * flex
            * (1 - np.exp(-u / 0.06))
            * np.exp(-u / 0.78)
            * np.clip((2.2 - u) * 12, 0, 1)
        )
        x[i : i + len(u)] += 0.48 * tail[:, None] + 0.47 * room(tail, 1.69, 0.019, 5848)
    x = original + (x - original) * np.clip((94.71 - t) * 4, 0, 1)[:, None]
    y = wet.copy()
    y[frame] = x
    return y
