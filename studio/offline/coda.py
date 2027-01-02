"""A soft reed-like stop for the low notes under the closing line."""

import numpy as np

from .band import SR, db, hip, lop, room

# Relative amplitude, attack, decay, first four upper partials.
STOPS = {
    55: (0.90, 0.052, 0.71, (0.54, 0.21, 0.09, 0.03)),
    53: (1.18, 0.062, 1.62, (0.29, 0.28, 0.37, 0.058)),
    52: (0.74, 0.082, 1.51, (0.14, 0.08, 0.07, 0.03)),
    50: (0.82, 0.049, 2.61, (0.19, 0.14, 0.11, 0.02)),
    48: (0.99, 0.047, 1.35, (0.055, 0.023, 0.07, 0.012)),
    45: (0.59, 0.119, 3.6, (0.043, 0.04, 0.073, 0.011)),
}


def reed(notes, frames, origin):
    rng = np.random.default_rng(59)
    x = np.zeros(frames)
    for a, end, key, v in notes:
        if key not in STOPS or a < origin or a >= origin + frames / SR:
            continue
        level, attack, decay, partial = STOPS[key]
        start = round((a - origin) * SR)
        last = a >= 158
        note = x[start : start + round((end - a + 1.4) * SR)]
        t = np.arange(len(note)) / SR
        f = 440 * 2 ** ((key - 69) / 12)
        rate = 1 + 0.0039 * np.exp(-t / 0.075) + 0.0016 * np.sin(28.1 * t + key)
        phase = np.cumsum(rate) * (2 * np.pi * f / SR)
        y = np.sin(phase)
        for k, gain in enumerate(partial, 2):
            y += (
                gain
                * np.exp(-0.15 * k * t)
                * np.sin(k * phase + rng.uniform(-np.pi, np.pi))
            )
        contact = hip(lop(rng.normal(size=len(t)), 1500), 300)
        y += (0.019 + 0.075 * np.exp(-t / 0.092)) * contact
        length = end - a
        if key == 55:
            length = min(length, 0.53)
        if last:
            attack, decay = 0.12, 2.54
            level *= 0.68
        env = (1 - np.exp(-t / attack)) * np.exp(-t / decay)
        env *= np.exp(-np.maximum(t - length, 0) / (0.66 if last else 0.143))
        env *= 1 + 0.091 * np.sin(14.1 * t + key) + 0.049 * np.sin(25.1 * t)
        note += 0.067 * level * (v / 70) ** 1.38 * y * env
    return x


def halo(notes, frames, origin):
    """Two quiet high notes drift apart through a long stereo reflection."""
    airy = np.zeros(frames)
    rng = np.random.default_rng(907)
    for a, end, key, v in notes:
        if key < 78 or a < max(158, origin) or a >= origin + frames / SR:
            continue
        note = airy[round((a - origin) * SR) :]
        t = np.arange(len(note)) / SR
        freq = 440 * 2 ** ((key - 69) / 12) * 1.0102
        phase = 2 * np.pi * freq * (t + 0.000061 * np.sin(12 * t))
        length = end - a
        amp = (1 - np.exp(-t / 0.13)) * np.exp(-t / (1.3 if key > 84 else 2.2))
        amp *= np.exp(-np.maximum(0, t - length) / 0.42)
        pressure = 1 + 0.13 * np.sin(9.2 * t + key) + 0.11 * np.sin(17 * t)
        breath = hip(lop(rng.standard_normal(len(t)), 3450), 720)
        voice = np.sin(phase) * pressure + 0.27 * np.sin(phase * 0.501)
        voice += (0.12 + 0.42 * np.exp(-t / 0.46)) * breath
        note += (0.014 if key > 84 else 0.0086) * (v / 40) ** 1.4 * amp * voice
    return airy[:, None] + room(airy, 2.3, 0.013, 518) * 0.32


def perform(dry, notes, origin=0):
    """Blend a centered reed into Air. Let the high register leave a short halo."""
    start = max(0, round((142 - origin) * SR))
    if start >= len(dry):
        return dry
    t = np.arange(start, len(dry)) / SR + origin
    layer = reed(notes, len(t), origin + start / SR)
    out = dry.copy()
    # Dial back the pad when the high, quiet notes take over.
    pad = np.interp(
        t,
        [142, 142.68, 148, 148.7, 155, 156.3, 158.7, 159.3, 161, 163.5, 165],
        [0, -10, -11, -12, -12, -12, -10, -10, -13, -16, -18],
    )
    out[start:] *= db(pad)[:, None]
    out[start:] += layer[:, None] + halo(notes, len(t), origin + start / SR)
    return out
