"""Stick and head motion for the descending fill at the end of the opening riff."""

import numpy as np
from scipy import signal

from .band import SR, hip, lop, room

# Onset, key, settled head frequency, stick level, decay, body level and pan.
# The opening hat only needs its stick. The two pedals are already in the print.
HITS = (
    (46.384, 42, 0, 0.146, 0, 0, -0.17),
    (46.463, 48, 152, 0.105, 0.085, 0.070, -0.23),
    (46.708, 45, 124, 0.129, 0.093, 0.130, -0.10),
    (46.789, 45, 118, 0.129, 0.098, 0.153, 0.02),
    (46.874, 45, 111, 0.109, 0.095, 0.135, 0.12),
    (46.951, 43, 104, 0.131, 0.129, 0.109, 0.25),
)


def strike(t, rng, pitch, attack, decay, level):
    """Strike the head off center, then damp its modes as the other hand lands."""
    cutoff = 6400 if pitch == 104 else 8350
    stick = hip(lop(rng.normal(size=len(t)), cutoff, 4), 3100, 3)
    knock = hip(lop(rng.normal(size=len(t)), 3700), 430)
    tip = (stick + 0.27 * knock) * (1 - np.exp(-t / 0.0007)) * np.exp(-t / 0.007)
    x = attack * (1.60 * tip + 0.17 * knock * np.exp(-t / 0.017))
    if not pitch:
        return x, np.zeros_like(t)
    phase = 2 * np.pi * pitch * (t + 0.0035 * (1 - np.exp(-t / 0.017)))
    body = np.sin(phase + 0.3) * np.exp(-t / decay)
    body += 0.36 * np.sin(phase * 1.61 + 0.82) * np.exp(-t / 0.044)
    body += 0.32 * np.sin(phase * 2.08 + 1.94) * np.exp(-t / 0.022)
    body += 0.19 * np.sin(phase * 2.52 + 1.24) * np.exp(-t / 0.020)
    # The high tom and floor tom both give way to the kick before the next stroke.
    hold = 0.036 if pitch > 140 else 0.071 if pitch < 105 else 0.091
    stop = np.maximum(t - hold, 0)
    x += level * body * (1 - np.exp(-t / 0.002)) * np.clip(1 - stop / 0.026, 0, 1)
    replace = (1 - np.exp(-t / 0.004)) * (0.46 if pitch > 140 else 0.94)
    return x, replace * np.clip(1 - stop / 0.033, 0, 1)


def perform(wet, notes, origin=0):
    """Revoice the original drum print only where the written fill is still present."""
    start = round((46.30 - origin) * SR)
    stop = round((47.60 - origin) * SR)
    if start < 0 or stop > len(wet):
        return wet
    frame = wet[start:stop]
    t = np.arange(len(frame)) / SR + 46.30
    rng = np.random.default_rng(5351)
    layer = np.zeros_like(frame)
    heads = np.zeros(len(t))
    pedals = np.zeros(len(t))
    for on, _, key, v in notes:
        if key == 36 and 46.54 <= on <= 46.63:
            contour = np.interp(t - on, [-0.004, 0.0002, 0.028, 0.065], [0, 1, 1, 0])
            pedals = np.maximum(pedals, contour)
        hit = next((h for h in HITS if h[1] == key and abs(on - h[0]) < 0.003), None)
        if hit is None:
            continue
        _, _, pitch, attack, decay, level, pan = hit
        pos = round((on - 46.30) * SR)
        region = slice(pos, pos + round(0.52 * SR))
        u = np.arange(len(t[region])) / SR
        x, mask = strike(u, rng, pitch, attack, decay, level)
        heads[region] = np.maximum(heads[region], mask)
        layer[region] += x[:, None] * np.sqrt([1 - pan, 1 + pan]) * (v / 90) ** 1.35
    if not heads.any():
        return wet
    # In the stock print the double kick holds the tom mic down through 46.708.
    # Preserve the beater and sub, and leave the room around the original kit.
    core = signal.butter(4, [74, 440], fs=SR, btype="bandpass", output="sos")
    glare = signal.butter(4, 7900, fs=SR, btype="high", output="sos")
    layer += 0.33 * room(hip(layer.mean(axis=1), 240), 0.46, 0.008, 951)
    layer -= heads[:, None] * signal.sosfiltfilt(core, frame, axis=0)
    layer -= 0.57 * pedals[:, None] * signal.sosfiltfilt(glare, frame, axis=0)
    out = wet.copy()
    out[start:stop] += layer
    return out
