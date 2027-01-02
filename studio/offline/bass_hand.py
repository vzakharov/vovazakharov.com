"""Wound bass strings under a changing right hand, before the amp."""

import numpy as np
from scipy import signal

from .band import SR, hip, lop

TAU = np.pi * 2


def gesture(start, end, key):
    # Keep the three anticipated contacts from the 2.7 break.
    for a, b, note, early, hold in (
        (125.320, 125.605, 33, 0.049, 0.290),
        (126.030, 126.231, 33, 0.122, 0.050),
        (126.276, 126.719, 45, 0.031, 0.000),
    ):
        if abs(a - start) < 0.002 and abs(b - end) < 0.002 and key == note:
            return start - early, end + hold
    return start, end


def winding(t, angle, pressure, rng, move):
    """Buzz against a fret as the loose string crosses it on successive cycles."""
    contact = np.maximum(0, np.cos(angle) + 0.17 * np.cos(2.01 * angle + 1.6) - 0.80)
    strike = lop(hip(rng.normal(size=len(t)), 640, 1), 3900)
    burst = (0.25 + 6.3 * contact) * np.exp(-t / rng.uniform(0.073, 0.19))
    z = 0.142 * burst * strike
    # The short length of string between the fret and nut rings as the finger lands.
    z += 0.10 * np.sin(angle * rng.uniform(5.1, 10.4)) * np.exp(-t / 0.024)
    z += 0.43 * strike * np.exp(-abs(t - rng.uniform(0.002, 0.012)) / 0.009)
    if move:
        z += 0.062 * strike * np.exp(-t / 0.086)
    # High frets interrupt the vibration intermittently, with a much shorter
    # ring on a stopped note than an open string.
    hits = np.gradient(
        np.maximum(np.cos(angle) + 0.21 * np.cos(4.024 * angle + 0.4) - 0.89, 0)
    )
    rasp = signal.lfilter([1, -0.7], [1, -1.57, 0.79], hits)
    z += 13 * rasp * (0.22 + np.exp(-t / 0.11)) * np.exp(-t / 0.61)
    return z * pressure


def voice(t, key, vel, length, previous, following, finger, rng):
    f = 440 * 2 ** ((key - 69) / 12)
    strength = (vel / 100) ** 1.35
    pressure = rng.uniform(0.82, 1.26) * strength * (1 - 0.11 * finger)
    movement = 0 < abs(previous) <= 5
    slide = movement and rng.random() < 0.67
    cents = rng.uniform(-6, 8) + pressure * rng.uniform(25, 72) * np.exp(
        -t / rng.uniform(0.024, 0.060)
    )
    cents += (
        rng.uniform(3, 10)
        * np.sin(t * rng.uniform(19, 34) + 0.9)
        * (1 - np.exp(-t / 0.2))
    )
    knots = np.arange(0, len(t), 4321)
    cents += np.interp(np.arange(len(t)), knots, rng.normal(0, 5, size=len(knots)))
    if slide:
        cents += (
            previous
            * rng.uniform(28, 62)
            * np.maximum(0, 1 - t / rng.uniform(0.033, 0.082)) ** 2
        )
        pressure *= 0.77
    if 0 < abs(following) <= 5:
        cents += (
            following
            * rng.uniform(8, 29)
            * np.clip(1 + (t - length) / 0.064, 0, 1) ** 2
        )
    angle = TAU * f / SR * np.cumsum(2 ** (cents / 1200))
    pick = rng.uniform(0.133, 0.226) + finger * 0.021
    pickup = rng.uniform(0.085, 0.14)
    stiffness = rng.uniform(1.1e-5, 5.7e-5)
    body = np.zeros_like(t)
    low = key < 31
    third = np.clip(0.33 + (28 - key) * 0.093, 0.26, 0.87)
    base = [0.39, 1, third, 0.28] if low else [1, 0.56, 0.21, 0.16]
    for h in range(1, min(49, round(5100 / f))):
        phase = h * angle * np.sqrt(1 + h * h * stiffness)
        phase += rng.uniform(-0.15, 0.15) + 0.18 * h
        weight = np.sin(np.pi * pick * h) * np.sin(np.pi * pickup * h)
        if h <= 4:
            level = base[h - 1] * (1 if h < 3 else rng.uniform(0.71, 1.46))
        else:
            level = 1.83 * weight / h**1.05 * pressure
        # The second pickup brings back some of the string modes that fall
        # near nodes at the bridge. They carry the pitch on smaller speakers.
        if length > 0.47 and 3 <= h <= 12:
            width = np.clip((length - 0.47) * 1.6, 0, 1)
            tone = np.exp(-0.5 * (np.log(h * f / 247) / 0.49) ** 2)
            contribution = (0.145 if low and h % 2 == 0 else 0.084) * tone * width
            level = np.copysign(abs(level) + contribution, level)
        damping = (0.09 + 0.0041 * h**2 + (h * f / 1900) ** 2) * rng.uniform(0.87, 1.25)
        # Motion out of the pickup plane returns at a slightly different pitch.
        bead = np.cos(t * h * rng.uniform(0.42, 1.64) + rng.uniform(0, TAU))
        body += (
            level
            * (1 + bead * (0.12 if h < 4 else 0.39))
            * np.exp(-t * damping)
            * np.sin(phase)
        )
    body += winding(t, angle, pressure, rng, movement)
    # The palm changes the contact point when the note is stopped.
    rub = hip(lop(rng.normal(size=len(t)), 3100), 540)
    delay = rng.uniform(-0.027, 0.008)
    edge = t - length - delay
    damp = np.exp(-abs(edge) / rng.uniform(0.008, 0.025))
    rub = rub * damp * (0.046 + 0.074 * bool(following))
    ring = np.sin(angle * rng.uniform(3.2, 5.2)) * (0.047 + 0.058 * bool(following))
    body += rub + ring * damp
    body *= 1 + np.interp(t, knots / SR, rng.uniform(-0.105, 0.117, size=len(knots)))
    fast = rng.uniform(0.002, 0.008)
    decay = rng.uniform(0.017, 0.033)
    amp = (1 - np.exp(-t / fast)) * (1 + 0.29 * pressure * np.exp(-t / 0.073))
    amp *= np.exp(-np.maximum(t - length, 0) / decay)
    amp *= np.clip((t[-1] - t) / 0.032, 0, 1)
    return body * amp


def play(dry, notes, origin=0):
    """Render a mono pickup, keeping the input's phrasing through the build.

    Supply the whole performance in seconds even for excerpts. The existing
    dry track carries the player's triplet pressure from 78.26 to 92.58 s.
    """
    y = np.zeros_like(dry, dtype=float)
    events = [(*gesture(a, b, k), k, v) for a, b, k, v in notes]
    for i, (a, b, key, vel) in enumerate(events):
        # Include release tails and hand travel just outside a preview.
        if (
            b + 0.22 < origin
            or a >= origin + len(dry) / SR + 0.12
            or 78.26 <= a < 92.58
        ):
            continue
        rng = np.random.default_rng(5351 + round(a * 1000))
        prev = events[i - 1][2] - key if i and a - events[i - 1][1] < 0.17 else 0
        following = 0
        length = b - a
        if i + 1 < len(events):
            nxt = events[i + 1]
            if nxt[0] - b < 0.17:
                following = nxt[2] - key
                damp = (
                    rng.uniform(0.015, 0.047)
                    if not following
                    else rng.uniform(0.001, 0.032)
                )
                length = max(0.04, min(length + 0.02, nxt[0] - a - damp))
        t = np.arange(round((length + 0.19) * SR)) / SR
        string = voice(t, key, vel, length, prev, following, i % 2, rng)
        # Balance each pluck from its sustain. The brief string slap keeps its own level.
        level = 0.093 * (vel / 100) ** 1.29
        if 125.26 < a < 126.7:
            level *= 1.10
        sustain = string[: max(1, round(min(length, 0.68) * SR))]
        string *= level / max(0.4, sustain.std())
        start = round(a * SR) - round(origin * SR)
        # Run the left hand along the windings across short movements.
        scrape = i and a - events[i - 1][1] < 0.14 and abs(prev) > 0
        if scrape and rng.random() < 0.57:
            speed = rng.uniform(0.044, 0.109)
            n = round(speed * SR)
            st = np.arange(n) / SR
            glide = 0.45 + 0.55 * np.sin(np.pi * st / speed)
            phase = np.cumsum(
                TAU / SR * rng.uniform(580, 1440) * (glide + rng.normal(0, 0.21, n))
            )
            grain = hip(lop(rng.normal(size=n), 3700), 750)
            noise = np.sin(phase) + 0.3 * np.sin(phase * 1.94) + 2.1 * grain
            wind = np.hanning(n) * noise * rng.uniform(0.0015, 0.0058) * (vel / 100)
            k = start - n - round(0.001 * SR)
            lo, hi = max(0, k), min(len(y), k + n)
            if hi > lo:
                y[lo:hi] += wind[lo - k : hi - k]
        lo, hi = max(0, start), min(len(y), start + len(t))
        if hi > lo:
            y[lo:hi] += string[lo - start : hi - start]
    t = origin + np.arange(len(y)) / SR
    keep = np.interp(t, [78.1, 78.26, 92.58, 92.72], [0, 1, 1, 0])
    return y + keep * (dry - y)
