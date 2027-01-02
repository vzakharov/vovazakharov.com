"""Pressure, string travel and hand contact for the picked guitar."""

import numpy as np


def open_string(notes, i):
    """Find an accented E4 above a descending C4–B3 pair in a picked triplet."""
    if not i or i + 2 >= len(notes) or notes[i, 2] != 64:
        return None
    group = notes[i - 1 : i + 3]
    previous = group[0, 2]
    if previous not in (59, 60) or tuple(group[2:, 2]) != (60, 59):
        return None
    spacing = np.diff(group[:, 0])
    if min(spacing) < 0.1 or max(spacing) > 1.15 * min(spacing):
        return None
    # Soft accompaniment stays on the inner string. A stronger lead stroke
    # crosses to the thin open string, picked at a different point on the return.
    amount = np.clip((group[1, 3] - 82) / 8, 0, 1)
    if amount == 0:
        return None
    return previous == 59, amount


def top_response(q, h, repeated):
    """Modal excitation in dB relative to the pickup model's usual E4."""
    if repeated:
        # A shift toward the bridge on the return favors modes 3, 9 and 11.
        modes = (-8, 1, 13, 3, 0, 4, -4, 1, 14, 1, 9, 0)
        level = modes[h - 1] if h <= len(modes) else 3.8
        return level + np.interp(q, [0, 0.06, 0.22, 0.33, 0.51], [1.3, 1, 0.6, 1.3, 0])

    # The first stroke opens with a bright octave and a slower fundamental.
    modes = (-8, 1, 3, -4, -1, 4, 2, 3, 5, 0, 3)
    level = modes[h - 1] if h <= len(modes) else 0
    edge = {1: -7, 2: 4, 7: 2.7, 8: 2.5}.get(h, 0)
    level += edge * np.exp(-q / 0.081)
    if h >= 13:
        level += 4.5 * np.exp(-q / 0.068)
    return level + np.interp(
        q, [0, 0.04, 0.13, 0.21, 0.33, 0.51], [0, -1, -1.7, -0.5, 0.7, 0]
    )


class Stroke:
    """Track a player's pressure over consecutive picks and the release of each string."""

    def __init__(self, seed):
        self.player = np.random.default_rng(seed + 12)
        self.body = np.random.default_rng(seed + 891)
        self.position = 0.0

    def begin(self, notes, i):
        p = self.player
        _, _, key, velocity = notes[i]
        self.open_e = open_string(notes, i)
        self.lead = i == 0 or key > notes[i - 1, 2]
        self.first = i == 0
        # The picking hand changes angle over several notes of each sweep.
        self.position = 0.53 * self.position + p.uniform(-0.51, 0.51)
        self.pressure = np.clip(
            0.44
            + self.position * 0.27
            + (velocity - 90) * 0.0075
            + (0.20 if self.lead else 0.04)
            + p.uniform(-0.11, 0.12),
            0.11,
            0.96,
        )
        return (
            (0.00165 if self.lead else 0.0027) * self.position
            + p.normal(0, 0.0007)
            - (0.00135 if 61 <= key <= 64 else 0)
        )

    def motion(self, q, rise):
        p = self.player
        self.angle = p.normal(0, 0.23)
        self.flex = p.uniform(0.02, 0.08)
        self.lag = p.uniform(0.012, 0.029)
        self.edge = p.normal(0, 0.081)
        # When the pick bends, the winding slips off progressively.
        window = 0.00135 + (0.93 - self.pressure) ** 2 * 0.013
        offset = 0.014 * (self.pressure - 0.52) * np.exp(-q / 0.039) + 0.0017 * self.position * np.sin(
            q * 24
        )
        self.retard = np.exp(-q / self.lag)
        self.release = np.exp(-q / 0.023)
        self.damping = np.exp(-q / 0.085)
        self.bloom = (1 - np.exp(-q / 0.020)) * np.exp(-q / 0.137)
        return 0.5 * (rise + 1 - np.exp(-q / window)), offset

    def partial(self, q, h, f, key):
        """The pick's location excites each mode differently. High modes flex first."""
        angle = self.angle
        shape = 1 + np.clip(
            (abs(np.sin(np.pi * (0.14 + self.position * 0.023) * h)) - 0.56) * 0.33, -0.12, 0.15
        )
        scale = ((self.pressure - 0.51) * 0.43 + self.edge) * np.clip((f - 800) / 3000, 0.0, 1.22)
        amplitude = shape**0.76 * np.exp(scale) * (0.83 + self.pressure * 0.22)
        amplitude *= np.interp(
            f,
            [
                250,
                420,
                675,
                780,
                995,
                1150,
                1440,
                1610,
                1770,
                1930,
                2150,
                2400,
                2570,
                2890,
                3020,
                3700,
                4150,
                4780,
                6100,
                8200,
            ],
            [
                0.96,
                1.04,
                1.01,
                1.23,
                1.02,
                1.01,
                1.05,
                0.99,
                0.97,
                0.95,
                1.1,
                1.16,
                1.0,
                1.10,
                1.24,
                1.02,
                1.06,
                1.42,
                2.0,
                1.8,
            ],
        )
        if key >= 67:
            if h == 2:
                amplitude *= 0.92
            if h == 8 and key == 69:
                amplitude *= 1.24
            if 8 < h < 16:
                amplitude *= np.interp(f, [4000, 4750, 5900, 6300, 7500], [1.0, 1.24, 1.8, 2.1, 1.5])
        if key <= 60:
            if h == 3:
                amplitude *= 0.78
            if h in (7, 8):
                amplitude *= 1.12
            if h == 6:
                amplitude *= 1.18
        # Coupling between modes during release and the settling of the fret.
        shimmer = 1 + 0.12 * np.sin(q * (14 + 0.016 * f) + 0.44 * h + angle)
        level = amplitude * shimmer * (1 + (0.27 if h % 2 == 0 else -0.10) * self.release * angle)
        level *= 1 - np.clip((f - 1660) * 0.000067, 0.0, 0.22) * self.damping
        level *= 1 + 0.11 * np.sin(1.7 * h + angle + q * 63) * self.damping
        level *= 1 + self.bloom * (0.04 + self.body.normal(0, 0.15))
        if self.open_e is not None:
            repeated, amount = self.open_e
            level *= 10 ** (amount * top_response(q, h, repeated) / 20)
        phase = self.retard * np.sin(q * 63 + angle + 1.6 * h) * self.flex * h
        return level, phase

    def contact(self, t, arrival, frequency, impact, noise):
        """Rub against a neighbouring string, then lift with a short, pitched rattle."""
        p = self.player
        dt = t - arrival
        q = np.maximum(0, dt)
        f = frequency
        pre = p.uniform(0.004, 0.012)
        env = np.exp(-np.abs(dt + pre) / 0.0037)
        rub = noise(p, len(t), 310, 1800)
        clack = noise(p, len(t), 1800, 3900)
        rim = noise(p, len(t), 4400, 7800)
        vibr = np.sin(2 * np.pi * f * (dt + pre) * 2) * 0.66 + np.cos(2 * np.pi * f * dt * 3) * 0.44
        contact = env * (0.0072 * rub + 0.0035 * clack + 0.0004 * rim + 0.0045 * vibr)
        contact += np.exp(-q / 0.021) * (dt > 0) * (0.0055 * rub + 0.0047 * clack + 0.0012 * rim)
        contact *= p.uniform(-1.3, 1.3)
        b = self.body
        attack = b.uniform(0.011, 0.026)
        decay = b.uniform(0.026, 0.046)
        low = noise(b, len(t), 225, 1120)
        mid = noise(b, len(t), 1050, 2390)
        click = noise(b, len(t), 2100, 4500)
        g = np.cos(2 * np.pi * f * dt * 1.005 + b.uniform(-3, 3))
        other = b.uniform(130, 250)
        chord = 0
        for h in range(1, 7):
            chord += np.sin(
                2 * np.pi * other * h * (dt - 0.00044 * np.exp(-q / 0.023)) + b.uniform(-np.pi, np.pi)
            ) * np.exp(-h * 0.28)
        strength = (0.6 + self.pressure) * b.uniform(0.55, 1.24)
        if self.first:
            attack, decay, strength = 0.012, 0.025, 1.28
        push = np.exp(-np.maximum(0, -dt) / attack - q / decay)
        grain = (0.005 * low + 0.003 * mid + 0.0018 * click + 0.008 * g + 0.005 * chord) * push * strength
        grain += 0.0023 * noise(b, len(t), 370, 1120) * np.exp(-q / 0.23) * (1 - np.exp(-q / 0.005))
        edge = impact * (0.41 + self.pressure * 0.57) * (0.72 if self.lead else 1.10)
        return edge + (contact + grain) * np.clip((t + 0.05) / 0.010, 0, 1)
