"""Model the answering bass and loose kick head in the build."""

import numpy as np
from scipy import signal

from .band import SR

STEP = 0.488889 / 3
FIRST = 78.326
TAU = 2 * np.pi


def pressure(t):
    """Accentuate the first note of each triplet, then two answering strokes."""
    # The long low notes keep oscillating through each change in touch.
    beat = t / STEP - 0.036 * np.sin(TAU * 0.67 * t) + 0.026 * np.sin(TAU * 2.85 * t)
    phase = beat % 3
    lift = np.interp(
        phase,
        [0, 0.15, 0.57, 0.91, 1.12, 1.57, 1.93, 2.1, 2.57, 2.96, 3],
        [0.17, 0.12, 1, 0.65, 0.29, 0.88, 0.51, 0.27, 0.87, 0.23, 0.17],
    )
    return lift, phase


def sustain(t, key, velocity, duration, offset):
    swell, phase = pressure(t + offset)
    accent = 0.63 + 0.37 * np.sin(TAU * (t + offset) / (STEP * 3) - 0.19)
    flare = np.interp(
        phase,
        [0, 0.13, 0.32, 0.49, 0.82, 1.02, 1.32, 1.53, 1.85, 2.1, 2.36, 2.62, 3],
        [0.03, 0.22, 1, 0.65, 0.24, 0.1, 0.79, 0.53, 0.28, 0.14, 0.67, 0.47, 0.03],
    )
    high = np.interp(
        phase, [0, 0.21, 0.56, 1, 1.47, 2, 2.51, 3], [0.21, 0.93, 0.84, 0.12, 0.87, 0.27, 0.73, 0.21]
    )
    f0 = 440 * 2 ** ((key - 69) / 12)
    rate = 0.9995 + 0.003 * np.sin(TAU * 2.15 * t)
    rate += (0.046 if offset < 7.72 else 0.010) * np.interp(
        phase, [0, 0.14, 0.53, 0.81, 1.24, 2.8, 3], [-0.65, -0.84, 0.91, 0.14, -0.38, -0.1, -0.65]
    )
    rate += 0.018 * np.exp(-t / 0.033)
    angle = TAU * f0 / SR * np.cumsum(rate)
    strength = (velocity / 98) ** 1.15
    release = np.exp(-np.maximum(0, t - duration) / 0.019)
    env = (1 - np.exp(-t / 0.024)) * release * strength
    if offset < 7.72:
        bar = ((t + offset) / (12 * STEP)) % 1
        # The kick briefly masks the lower register. Let the octave swell into the clap.
        weight = np.interp(
            bar,
            [0, 0.11, 0.21, 0.34, 0.47, 0.61, 0.8, 0.99, 1],
            [0.9, 0.46, 0.74, 0.99, 0.94, 1.22, 1.08, 0.94, 0.9],
        )
        body = np.interp(
            bar,
            [0, 0.1, 0.24, 0.43, 0.58, 0.7, 0.82, 0.97, 1],
            [0.8, 0.22, 0.85, 1.28, 0.6, 1.05, 1.35, 0.55, 0.8],
        )
        voice = 0.049 * body * np.sin(angle) + 0.094 * weight * np.sin(2 * angle + 0.8)
        voice += (0.32 + high) * (0.009 * np.sin(3 * angle + 0.35) + 0.009 * np.sin(4 * angle + 1.4))
        voice += 0.005 * high**2 * np.sin(6 * angle + 1)
        rasp = (
            0.012 * np.sin(5 * angle + 0.9)
            + 0.009 * np.sin(7 * angle + 1.6)
            + 0.006 * np.sin(8 * angle + 2.18)
        )
        voice += (0.031 * accent * np.sin(4 * angle + 1.2) + rasp) * flare**2
        voice += 0.004 * np.sin(3 * angle + 4) * swell
        env *= 1 + 0.058 * np.cos(TAU * 1.116 * t) + 0.079 * np.sin(TAU * 3.1 * t)
        return env * (0.29 + 1.11 * swell) * voice
    if key < 31:
        upper = 0.075 * np.exp(-t / 2.5) + 0.013
        voice = 0.009 * np.sin(angle) + 0.111 * np.sin(2 * angle) + upper * np.sin(3 * angle + 0.7)
        voice += 0.011 * np.sin(4 * angle + 1.2) + 0.004 * high * np.sin(6 * angle)
    else:
        upper = 0.015 + 0.034 * (0.5 + 0.5 * np.cos(TAU * 0.72 * (t - 0.135)))
        voice = 0.125 * np.sin(angle) + upper * np.sin(2 * angle + 1) + 0.007 * np.sin(3 * angle + 1.6)
    return env * (0.87 + 0.185 * swell) * voice


def pickup(dry, notes):
    """Regenerate the sustained notes before the chorus as a mono pickup."""
    y = dry.copy()
    lo = round(78.26 * SR)
    hi = min(len(y), round(92.58 * SR))
    if hi <= lo:
        return y
    # Crossfade on edits that sustain across a section boundary.
    region = np.arange(hi - lo) / SR
    blend = np.minimum(1, np.minimum(region, region[-1] - region) / 0.045)
    y[lo:hi] = 0
    for a, b, key, v in notes:
        if b < 78.26 or a >= 92.58:
            continue
        # Relax the fretting hand gradually through the tom roll. Respect a
        # different written release when the phrase is edited.
        hold = key == 33 and abs(a - 78.494) < 0.002 and abs(b - 85.831) < 0.002
        if hold:
            b += 0.274
        i = max(lo, round(a * SR))
        stop = min(len(y), hi, round((b + 0.16) * SR))
        if i >= stop:
            continue
        t = np.arange(i - round(a * SR), stop - round(a * SR)) / SR
        voice = sustain(t, key, v, b - a, a - FIRST)
        if hold:
            voice *= np.interp(t + a, [85.73, 85.87, 86.044, 86.125, 86.25], [1, 0.76, 0.88, 0.4, 0])
        y[i:stop] += voice
    y[lo:hi] = dry[lo:hi] * (1 - blend) + blend * y[lo:hi]
    return y


def head(t, strength):
    """Two coupled drumheads. A rising resonance returns after the first impact."""
    p = np.array(
        [0, 0.017, 0.041, 0.09, 0.16, 0.22, 0.29, 0.34, 0.44, 0.49, 0.59, 0.65, 0.76, 0.93, 1.12, 1.4]
    )
    hz = np.interp(t, p, [170, 94, 69, 55, 53, 49, 44, 52, 61, 64, 61, 72, 61, 48, 57, 51])
    env = np.interp(
        t,
        p,
        [
            0.0,
            0.133,
            0.119,
            0.099,
            0.154,
            0.101,
            0.063,
            0.078,
            0.054,
            0.084,
            0.052,
            0.059,
            0.047,
            0.021,
            0.013,
            0,
        ],
    )
    secondary = np.interp(t, p, [112, 95, 88, 84, 82, 85, 80, 89, 87, 72, 66, 65, 58, 66, 57, 55])
    level = np.interp(
        t,
        p,
        [
            0,
            0.049,
            0.093,
            0.092,
            0.03,
            0.046,
            0.039,
            0.048,
            0.039,
            0.031,
            0.021,
            0.023,
            0.013,
            0.012,
            0.007,
            0,
        ],
    )
    a = TAU / SR * np.cumsum(hz)
    b = TAU / SR * np.cumsum(secondary)
    # The beater pushes the taut head sharply upward in pitch for a few milliseconds.
    click = 0.091 * np.exp(-t / 0.037) * np.sin(TAU * (157 * t + 1.87 * (1 - np.exp(-t / 0.010))))
    return strength * (
        click
        + env * np.sin(a)
        + level * np.sin(b + 1.6)
        + 0.18 * env * np.sin(2 * a + 0.41)
        + 0.23 * level * np.sin(2 * b + 0.6)
    )


def drum_body(wet, notes):
    """Use a loose resonant kick on the four slower downbeats of the build."""
    start = round(78 * SR)
    end = min(len(wet), round(86.42 * SR))
    if end <= start + 1024:
        return wet
    layer = wet[start:end]
    tail = np.zeros(len(layer))
    for a, b, key, v in notes:
        if key != 36 or not 78.29 <= a < 85.22:
            continue
        i = round(a * SR) - start
        length = round((0.32 if a > 85 else 1.4) * SR)
        t = np.arange(min(length, len(tail) - i)) / SR
        if not len(t):
            continue
        mask = np.clip((t[-1] - t) * 15, 0, 1)
        tail[i : i + len(t)] += head(t, (v / 109) ** 1.12) * mask
    s = 78 + np.arange(len(layer)) / SR
    active = np.interp(s, [78.29, 78.324, 85.10, 85.28, 85.5], [0, 1, 1, 0.48, 0])
    old = signal.sosfiltfilt(signal.butter(4, 132, fs=SR, output="sos"), layer, axis=0)
    rng = np.random.default_rng(2029)
    ir = rng.normal(size=round(0.46 * SR)) * np.exp(-np.arange(round(0.46 * SR)) / (SR * 0.112))
    ir[: round(0.029 * SR)] *= 0.04
    ir /= np.linalg.norm(ir)
    cloud = signal.oaconvolve(tail, ir)[: len(layer)]
    tail += 0.33 * cloud
    y = wet.copy()
    y[start:end] += tail[:, None] - (active[:, None] * old * 0.82)
    return y
