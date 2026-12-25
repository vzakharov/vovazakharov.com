"""Linked compression and level automation for 44.1 kHz stereo tracks."""

import numpy as np
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, db, hip


def reduction(x, threshold, ratio, attack, release, knee=4):
    """Stereo-linked short RMS detector, soft knee and separate attack/release."""
    level = np.mean(hip(x, 105, 2) ** 2, axis=1)
    # Work in 1 ms blocks. A short integration time leaves pick and kick edges.
    stride = 44
    blocks = np.pad(level, (0, -len(level) % stride)).reshape(-1, stride).mean(axis=1)
    rms = 10 * np.log10(1e-14 + np.maximum(0, uniform_filter1d(blocks, 18)))
    delta = rms - threshold
    target = np.where(delta > knee / 2, delta, np.maximum(0, delta + knee / 2) ** 2 / (2 * knee))
    target *= 1 - 1 / ratio
    a, b = np.exp(-stride / SR / np.array([attack, release]))
    envelope = np.zeros(len(blocks))
    current = 0
    for i, desired in enumerate(target):
        current = desired + (a if desired > current else b) * (current - desired)
        envelope[i] = current
    return np.interp(np.arange(len(level)), (np.arange(len(blocks)) + 0.5) * stride, envelope)


def fader(x, points):
    """Apply a piecewise-linear gain curve in dB. Times are in seconds."""
    t = np.arange(len(x)) / SR
    x *= db(contour(t, points))[:, None]


def linked(tracks, windows, attack, release, fade_in, fade_out):
    """Treat the sum as the detector and apply one gain to all channels in place."""
    for begin, end, threshold, ratio, makeup in windows:
        section = slice(round(begin * SR), round(end * SR))
        mix = sum(x[section] for x in tracks)
        gain = makeup - reduction(mix, threshold, ratio, attack, release)
        t = np.arange(len(gain)) / SR
        blend = np.interp(t, [0, fade_in, t[-1] - fade_out, t[-1]], [0, 1, 1, 0])
        change = db(gain * blend)[:, None]
        for x in tracks:
            x[section] *= change
