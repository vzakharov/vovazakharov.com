"""Plucked, slurred and octave-doubled string voices in the instrumental break."""

import numpy as np

from .band import SR, hip, lop
from .interlude import END, START, drift

TAU = 2 * np.pi


def split(notes):
    return [
        chord for chord in np.split(notes, np.unique(notes[:, 0], return_index=True)[1][1:]) if len(chord)
    ]


def stroke(t, key, strength, rng, pressure, delta, energy, lead):
    """Strike a stiff string under changing tension at the fret and follow the pickup poles."""
    f = 440 * 2 ** ((key - 69) / 12)
    strength = (strength / 104) ** 1.37
    # Lower string on the outside of a stop, catching a bit of the adjacent fret.
    cents = rng.uniform(-7, 9) + (10.7 if lead else 13.8) + pressure
    cents += rng.uniform(7, 22) * np.exp(-t / 0.065)
    cents += rng.uniform(3.5, 8) * drift(t, 18, rng.integers(100000))
    cents += rng.uniform(3.5, 7) * drift(t, 5, rng.integers(100000))
    wiggle = np.sin(
        TAU * (rng.uniform(4.5, 5.9) * t + 0.12 * drift(t, 3, rng.integers(100000))) + rng.uniform(0, 6)
    )
    cents += wiggle * (rng.uniform(6, 14) if lead else rng.uniform(8.5, 19)) * (1 - np.exp(-t / 0.14))
    if delta:
        # A continuous movement through a pulled-off note
        bend = (1 - np.clip(t / rng.uniform(0.016, 0.047), 0, 1)) ** 2
        cents += bend * delta * (rng.uniform(21, 61) if lead else rng.uniform(45, 99))
    elif rng.random() < 0.30:
        cents -= rng.uniform(40, 93) * np.exp(-t / 0.018)
    if lead:
        pressure = 38 * np.exp(-t / 0.037) * np.sin(t * 90 + energy * 3)
        cents += pressure
        flex = (1 - np.exp(-t / 0.053)) * np.exp(-t / 0.19)
        cents += flex * (wiggle * 31 - 11 * np.sin(t * 23.4))
        cents += 23 * np.exp(-t / 0.022)
    angle = np.cumsum(TAU / SR * f * 2 ** (cents / 1200))
    pick = rng.uniform(0.086, 0.192)
    sense = rng.uniform(0.073, 0.128)
    tilt = rng.uniform(-0.27, 0.23)
    stretch = rng.uniform(1.7e-5, 6.6e-5)
    y = np.zeros_like(t)
    for h in range(1, min(27, round(7950 / f))):
        amp = np.sin(np.pi * h * pick) * np.sin(np.pi * h * sense) / h**1.03
        amp += [0, 0.31, 0.16, 0.042][h] if h < 4 else 0
        if h > 2:
            amp *= 0.48 + 0.55 * energy
        slope = h * 0.108 + (f * h / 3070) ** 2
        phase = angle * h * np.sqrt(1 + stretch * (h * h - 1)) + tilt * h + rng.uniform(-0.42, 0.42)
        y += amp * np.exp(-slope * t) * np.sin(phase)
    if lead:
        # A clipped octave double on the low string. The harmonic at 3f/2 gives
        # the guitar its fifth even when the fundamental is damped by the hand.
        sub = np.sin(0.501 * angle + tilt) * 0.26 + np.sin(1.502 * angle + 3 * tilt) * 0.31
        sub += 0.12 * np.sin(2.506 * angle + tilt) + 0.076 * np.sin(3.488 * angle)
        y += sub * (0.92 + 0.32 * np.sin(t * 22 + tilt)) * np.exp(-t * 0.97)
        harmonic = np.sin(angle * 2.005 - 0.13 + tilt)
        y += harmonic * np.exp(-t / 0.283) * 0.23
        y += 0.21 * np.cos(angle + tilt + np.pi * 0.25) * np.exp(-t / 0.671)
    # Plectrum contact and a brief rattle where the string clears the fret.
    pressure = hip(lop(rng.standard_normal(len(y)), 5300), 1120)
    y += energy * (0.26 * np.exp(-t / 0.018) + 0.025) * pressure
    y += 0.24 * np.maximum(0, np.cos(angle) - 0.61) * np.exp(-t / 0.046)
    weight = (1 - np.exp(-t / rng.uniform(0.0015, 0.0085))) * np.exp(-t / rng.uniform(0.98, 1.94))
    weight *= 1 + 0.068 * drift(t, 8, rng.integers(100000))
    return y * weight * strength * (0.046 if lead else 0.091) * energy


def play(notes, frames, player, lead):
    rng = np.random.default_rng(43335 + player + 113 * int(lead))
    groups = split(notes[(notes[:, 0] >= START) & (notes[:, 0] < END)])
    dry = np.zeros(frames)
    last = 0
    e = 0
    for i, group in enumerate(groups):
        a, b, key, v = group[-1]
        previous = last - key if 0 < abs(key - last) <= 4 and (a - e) < 0.144 else 0
        # The second take catches the next string slightly later
        connected = previous and (rng.random() < 0.73 or 128.4 < a < 129.1)
        motion = np.sin((a - START) * 1.9 + player) * 0.011
        dt = motion + rng.uniform(-0.015, 0.014) + player * 0.011
        if lead:
            # Approach the exposed runs early so both octaves fall together.
            if 128.14 < a < 128.5:
                dt += 0.008
            elif 128.6 < a < 128.84:
                dt -= 0.162 if a < 128.8 else 0.047
            elif 128.84 < a < 129.11:
                dt -= 0.063
            elif 129.98 < a < 130.3:
                dt += 0.062
            elif 135.99 < a < 137.11:
                dt -= 0.061 + player * 0.007 - 0.027 * (a < 136.2)
        touch = rng.uniform(0.83, 1.18) * (0.69 if connected else 1)
        if 128.48 < a < 129.1 and not lead and player:
            touch *= 0.62
        sweep = rng.uniform(0.0045, 0.014) * (1.26 if dt > 0 else 1)
        ordered = group if i % 2 == 0 else group[::-1]
        for j, (a, b, k, v) in enumerate(ordered):
            offset = dt + sweep * j
            loc = max(0, round((a - START + offset) * SR))
            length = max(0.047, b - a - offset + rng.uniform(0.003, 0.051))
            if i + 1 < len(groups) and groups[i + 1][0, 0] < b + 0.15:
                length = min(length, groups[i + 1][0, 0] - a - offset + rng.uniform(-0.022, 0.025))
            release = rng.uniform(0.025, 0.062) if connected else rng.uniform(0.040, 0.101)
            t = np.arange(min(frames - loc, round((length + release * 7) * SR))) / SR
            if len(t) < 3:
                continue
            delta = previous if connected and k == key else 0
            x = stroke(t, k, v, rng, player * 4 - 2, delta, touch, lead)
            if lead:
                stop = 0.036
                if 128.12 < a < 128.46:
                    stop = 0.158
                elif 128.6 < a < 128.85:
                    stop = 0.079
                elif 136 < a < 137:
                    stop = 0.066
                length = max(0.042, length - stop)
                release *= 0.93
                if 136.29 < a < 136.41:
                    length -= 0.042
                    release *= 1.33
                if 136.54 < a < 136.83:
                    length += 0.023
                # Pick friction and rebound depend on pressure and the direction of the stroke.
                edge = np.random.default_rng(i * 11 + j + player * 307)
                tight = edge.uniform(0.78, 1.14)
                rake = hip(lop(edge.normal(size=len(t)), 5600), 1200)
                contact = hip(lop(edge.normal(size=len(t)), 4500), 900)
                h = t - tight * 0.012
                x += 0.023 * touch * rake * np.exp(-abs(h) / 0.009)
                x += 0.0052 * contact * np.exp(-t / 0.11)
                delay = edge.uniform(0.009, 0.028)
                x *= 1 - 0.62 * np.exp(-abs(t - delay) / 0.004)
                x += (
                    0.007
                    * np.sin(2 * np.pi * t * edge.uniform(1750, 2400))
                    * np.exp(-abs(t - delay) / 0.0054)
                )
                amp = (1 - np.exp(-t / 0.0013)) * (1 + 0.35 * np.exp(-t / 0.041))
                x *= amp
                x *= 0.68 + 0.46 * np.exp(-t / 0.084) + 0.25 * np.sin(9 * t + i)
                if 136.29 < a < 136.41:
                    x *= 1.29 - 0.67 * np.clip((t - 0.05) / 0.21, 0, 1)
                if 136.54 < a < 136.83:
                    x *= 0.51 + 0.42 * np.clip((t - 0.035) / 0.072, 0, 1)
                x += 0.006 * touch * rake * np.exp(-t / 0.104)
            x *= np.exp(-np.maximum(0, t - length) / release)
            dry[loc : loc + len(t)] += x
        last = key
        e = b if len(group) == 1 else group[-1, 1]
    return dry


def lead_di(notes, frames):
    """Octave double the MIDI line on another set of strings before the amp."""
    lower = notes.copy()
    lower[:, 2] -= 12
    tracks = []
    for i in [0, 1]:
        upper = play(notes, frames, i, True)
        bass = play(lower, frames, i, True)
        tracks.append(0.60 * upper + 0.65 * bass)
    return np.column_stack(tracks)
