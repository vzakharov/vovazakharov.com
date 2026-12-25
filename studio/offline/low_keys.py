"""Soft low-register keys. Keep the pedal note stable under overlapping strings."""

from typing import NamedTuple

import numpy as np
from scipy import signal

from .band import SR, db, hip, lop

TAU = 2 * np.pi


class Gesture(NamedTuple):
    onset: float
    key: int
    velocity: int
    early: float
    attack: float
    release: float
    level: float
    cents: float
    phase: float
    pressure: tuple  # elapsed seconds and relative dB
    second: tuple  # sustain, transient amplitude and decay time
    third: tuple


# The opening A2 and lower A1 are held together. Give each its own pressure
# curve without detuning a second oscillator against the sustained fundamental.
GESTURES = (
    Gesture(
        62.679,
        45,
        67,
        -0.037,
        0.101,
        0.031,
        0.0325,
        -8,
        0.23,
        (
            (0, 0.9),
            (0.46, 0.9),
            (1.6, -2.8),
            (3, -4.2),
            (4.5, -1.7),
            (5.3, -1.8),
            (6.1, -6.3),
            (7.7, -6.6),
        ),
        (0.081, 0.042, 0.92),
        (0.039, 0.014, 0.23),
    ),
    Gesture(
        64.681,
        40,
        48,
        0.011,
        0.106,
        0.096,
        0.0158,
        -7,
        1.3,
        ((0, 1), (0.38, 1), (0.77, 0), (1.36, -2.5)),
        (0.144, 0.174, 0.36),
        (0.044, 0.042, 0.29),
    ),
    Gesture(
        64.948,
        33,
        50,
        0.018,
        0.157,
        0.028,
        0.0229,
        -8,
        1.58,
        (
            (0, 0),
            (0.53, 0),
            (1.46, -5),
            (2.14, -3.3),
            (2.7, -9),
            (3.1, -7),
            (4.24, -10),
            (5, -4.8),
            (5.48, -2.4),
        ),
        (0.054, 0.025, 0.13),
        (0.026, 0.044, 0.45),
    ),
    Gesture(
        70.512,
        38,
        60,
        -0.002,
        0.040,
        0.021,
        0.0407,
        -7,
        2.1,
        ((0, 0.8), (0.29, 0.8), (1.2, -2.8), (2.46, -5.1), (2.95, -2), (3.68, -3.2)),
        (0.037, 0.32, 0.42),
        (0.097, 0.105, 2.4),
    ),
    Gesture(
        74.456,
        36,
        70,
        0.012,
        0.038,
        0.016,
        0.0426,
        -3.7,
        0.77,
        ((0, 0.25), (0.25, 0.25), (0.91, -1.5), (1.57, -1.2), (1.94, -0.5)),
        (0.105, 0.38, 0.49),
        (0.064, 0.074, 0.15),
    ),
    Gesture(
        76.431,
        40,
        68,
        0.034,
        0.039,
        0.037,
        0.0285,
        -4.1,
        4.0,
        ((0, 0.74), (0.20, 0.74), (0.72, -1.22), (1.14, -1.22), (1.8, 0.85)),
        (0.13, 0.51, 0.43),
        (0.057, 0.212, 0.55),
    ),
)


def voice(t, velocity, index, length):
    """The lower partials settle after contact. Let pressure vary through each held note."""
    g = GESTURES[index]
    rng = np.random.default_rng(9524 + index)
    f = 440 * 2 ** ((g.key - 69) / 12)
    rate = 2 ** (g.cents / 1200) + 0.0053 * np.exp(-t / 0.053)
    rate += 0.0012 * np.sin(TAU * (1.64 * t + index * 0.25)) + 0.00056 * np.sin(
        TAU * (5.2 * t + 0.36 * index)
    )
    theta = TAU * f * np.cumsum(rate) / SR + g.phase
    strength = db(np.interp(t, *zip(*g.pressure))) * (velocity / g.velocity) ** 1.25

    def partial(params):
        sustain, transient, decay = params
        return sustain + transient * np.exp(-t / decay)

    tone = np.sin(theta)
    tone += partial(g.second) * np.sin(2.0003 * theta + 0.71)
    tone += partial(g.third) * np.sin(3.001 * theta + 1.52)
    tone += (0.047 * np.exp(-t / 0.51) + 0.018) * np.sin(4.0016 * theta + 2.35)
    if index >= 3:
        tone += 0.046 * np.sin(5.0021 * theta - 0.43) * np.exp(-t / 0.5)
        tone += 0.041 * np.sin(6.004 * theta - 2.53) * np.exp(-t / 0.35)
    contact = hip(lop(rng.standard_normal(len(t)), 2900), 410)
    tone += contact * (0.007 + 0.061 * np.exp(-t / 0.048))
    env = (1 - np.exp(-t / g.attack)) * np.exp(-np.maximum(t - length, 0) / g.release)
    return g.level * strength * env * tone


def perform(dry, notes, origin=0):
    """Play the original bass line. Timing or pitch rewrites keep the ordinary Air voice."""
    start = round((62 - origin) * SR)
    end = round((80 - origin) * SR)
    if start < 0 or end > len(dry):
        return dry
    part = [(a, b, k, v) for a, b, k, v in notes if a < 80 and b > 62]
    if len(part) != len(GESTURES):
        return dry
    layer = np.zeros(end - start)
    for i, ((a, b, k, v), g) in enumerate(zip(part, GESTURES)):
        onset = a - g.early
        length = b - onset
        if abs(a - g.onset) > 0.002 or k != g.key or length <= 0 or b > 78.55:
            return dry
        pos = round((onset - origin) * SR) - start
        t = np.arange(min(len(layer) - pos, round((length + 1.25) * SR))) / SR
        layer[pos : pos + len(t)] += voice(t, v, i, length)
    mix = np.interp(
        np.arange(len(layer)) / SR + 62, [62, 62.63, 79.7, 80], [0, 1, 1, 0]
    )
    out = dry.copy()
    out[start:end] += mix[:, None] * (layer[:, None] - dry[start:end])
    return out


def narrow(wet):
    """Center the lower partials of the room return, preserving its mid signal exactly."""
    if len(wet) < 16:
        return wet
    side = (wet[:, 0] - wet[:, 1]) * 0.5
    diffuse = (
        signal.sosfiltfilt(signal.butter(4, 205, fs=SR, output="sos"), side) * 0.954
    )
    return wet - np.stack([diffuse, -diffuse], axis=1)
