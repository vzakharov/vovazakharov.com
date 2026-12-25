"""Model successive passes of a pick over ringing chord tones."""

import numpy as np
from scipy import signal

from .band import SR, hip, lop


def release_pick(t, pluck, finger, part, stroke, index, down, shared, speed):
    """Press against a string before release. If it is already ringing the finger can carry it."""
    rng = np.random.default_rng(9456 + stroke * 13 + part * 73 + index * 123)
    # The pick spends less time on the first string of a downstroke.
    weight = (0.55 + 0.45 * finger) * (1 if down else 0.78)
    width = rng.uniform(0.004, 0.012) * speed * (1.15 if shared else 0.9)
    gate = 0.016 * speed if down and index == 0 else 0.03 * speed
    amount = rng.uniform(0.16, 0.33) if down else rng.uniform(0.26, 0.64)
    if shared:
        amount += 0.18
        gate *= 1.28
    # Twisting the pick away from the string changes the high end of its first excursion.
    squeeze = 1 - np.exp(-((t / width) ** 1.43))
    loose = np.exp(-t / rng.uniform(0.021, 0.071))
    principal = lop(pluck, 1550, 1)
    held = (1 - 0.85 * loose) * pluck + 0.85 * loose * principal
    y = held * squeeze * (1 - amount * np.exp(-t / gate))
    edge = hip(lop(rng.standard_normal(len(t)), 6800), 970)
    movement = hip(lop(rng.standard_normal(len(t)), 3200), 270)
    flip = rng.uniform(0.005, 0.028)
    approach = np.exp(-abs(t - flip) / (0.012 + 0.015 * finger))
    y += (0.088 * edge + 0.158 * movement) * approach * weight
    if shared:
        y *= 1 - rng.uniform(0.04, 0.31) * np.exp(-t / 0.18)
    flight = t + rng.uniform(-0.00011, 0.00026) * (1 - np.exp(-t / 0.025))
    return np.interp(flight, t, y) * rng.uniform(0.86, 1.10)


def wave(t, f, rng, v, palm, release, bend):
    """Excite a damped delay loop and read the motion at the pickup."""
    # A finite-width pick excites neighboring modes for a short time.
    samples = max(4, round(SR / (f * 0.98)))
    y = np.zeros(max(samples * 3, len(t) + len(t) // 16))
    x = np.arange(samples)
    contact = rng.uniform(0.076, 0.179)
    sense = rng.uniform(0.039, 0.099)
    for k in range(5):
        h = rng.uniform(0.002, 0.016)
        shape = contact + k / 130.0
        # Release against both sides of the pick, high strings respond first.
        y[:samples] += np.exp(-0.5 * ((x - shape * samples) / (h * samples)) ** 2)
    y[:samples] += rng.normal(size=samples) * 0.19
    y[:samples] -= np.mean(y[:samples])
    y = lop(y, rng.uniform(3400, 7000))
    feedback = np.zeros(samples + 1)
    feedback[0] = 1
    feedback[-1] = feedback[-2] = -0.4979
    y = signal.lfilter([1], feedback, y)
    y = np.cumsum(y)
    lag = max(1, round(sense * samples))
    y[lag:] -= y[:-lag].copy()
    # Model the pickup position by subtracting a delayed copy of the wave.
    y = lop(y, 2550, 1) * 0.69 + hip(y, 1800, 2) * 0.43 + lop(y, 415, 2) * 0.18
    y /= max(np.std(y[: samples * 3]), 0.001)
    y[:20] *= np.linspace(0, 1, min(20, len(y)))
    # Pitch relaxes as the finger reaches the fret.
    shift = rng.uniform(0.995, 1.005) + rng.uniform(0.008, 0.015) * np.exp(-t / rng.uniform(0.018, 0.056))
    shift += rng.uniform(0.002, 0.0045) * np.sin(t * rng.uniform(21, 37) + rng.uniform(0, 6.3))
    shift += bend * np.exp(-t / 0.063)
    loc = np.cumsum((samples - 0.5) * shift * f / SR)
    y = np.interp(loc, np.arange(len(y)), y, left=0, right=0)
    # Impact and final damping against fret.
    impulse = hip(lop(rng.standard_normal(len(t)), 5800), 510)
    y += v * (0.72 * impulse + 0.29) * np.exp(-t / 0.013)
    y += np.maximum(0, y - 1.42) * 0.34 * impulse * np.exp(-t / 0.121)
    y *= 1 - np.exp(-t / 0.001)
    y *= np.exp(-t * 0.39 - np.maximum(0, t - release) * palm)
    return y + 0.039 * impulse * np.exp(-abs(t - release) / 0.013)


def strings(notes, part, length, start, octave=0, spread=1):
    y = np.zeros(length)
    rng = np.random.default_rng(44553 + part)
    ix = np.unique(notes[:, 0], return_index=True)[1]
    chords = np.split(notes, ix[1:])
    hand = np.random.default_rng(174 + part)
    lean = 0.52
    for idx, chord in enumerate(chords):
        if not len(chord):
            continue
        a, b = chord[0, :2]
        up = b - a < 0.4 and idx % 2 == part
        sweep = rng.uniform(0.008, 0.019) * spread
        offset = rng.uniform(-0.021, 0.009) * spread
        force = rng.uniform(0.79, 1.08)
        if b - a > 0.4:
            force *= 1.24
        lean = 0.36 * lean + 0.64 * hand.uniform(0.26, 1)
        if a > 86.25:
            up = idx % 2 != part if b - a < 0.40 else (idx in (3, 10) and part == 1)
        for j, (a, b, k, v) in enumerate(chord[::-1] if up else chord):
            # The fretting hand releases on its own clock even when a downstroke
            # anticipates the beat.
            fret_delay = sweep * j + offset
            shift = fret_delay
            if a < 85.38:
                # The first string lands with the kick. Roll the high string across the beat.
                shift = -0.024 + part * 0.003 + j * 0.011
            elif 86.13 < a < 86.25:
                shift = -0.024 + part * 0.005 + j * 0.008
            if a > 86.25:
                shift += hand.uniform(-0.007, 0.006) + (j - 0.5) * (0.012 * (1 - lean))
            p = round((a - start + shift) * SR)
            if p < 0 or p >= length:
                continue
            f = 440 * 2 ** ((k - 69) / 12)
            root = min(chord[:, 2])
            follows = idx + 1 < len(chords) and k in chords[idx + 1][:, 2]
            release = max(0.04, b - a - fret_delay + rng.uniform(-0.067, 0.044))
            if follows:
                release += rng.uniform(0.026, 0.11)
            palm = 46 if b > 91.71 else 10
            if a < 85.38:
                release += 0.14
            if 90 < a < 90.26:
                palm = 14
            t = np.arange(min(length - p, round((release + 0.4) * SR))) / SR
            hard = (v / 71) ** 1.37 * force
            bend = -0.026 if part == 0 and 86.43 < a < 86.67 and k == 62 else 0.002
            if a < 85.38:
                hard *= 1.44
            if 86.13 < a < 86.25:
                hard *= 1.25
            # Let one player favor D4 and the other E4 to avoid excessive
            # intermodulation while both notes ring out in this voicing.
            if k == 60:
                amount = 0.92
            elif k == 62:
                amount = 0.96 if part == 0 else 0.18
            elif k == 64:
                amount = 1.24 if part == 1 else 0.29
            else:
                amount = 0.57 if part == 1 else 0.84
            if a < 85.38 and k == 57:
                amount *= 0.5
            if k == 65:
                amount = 0.21
            pluck = wave(t, f, rng, hard, palm, release, bend) * amount
            if a > 86.24:
                # The pick brushes the next string and briefly arrests its motion.
                brush = np.random.default_rng(idx * 61 + part * 307 + j)
                scrape = hip(lop(brush.standard_normal(len(t)), 6000), 1220)
                pluck += 0.41 * scrape * np.exp(-np.abs(t - brush.uniform(0.007, 0.03)) / 0.016)
                pluck *= 1 - 0.53 * np.exp(-np.abs(t - brush.uniform(0.009, 0.034)) / 0.003)
                flutter = np.sin(2 * np.pi * (6.14 * t + k * 0.77 + a * 1.86))
                pluck *= 1 + 0.16 * flutter * np.clip(t / 0.082, 0, 1)
            # Fret hand moves audibly towards the next position.
            rub = hip(lop(rng.standard_normal(len(t)), 5270), 610)
            pluck += 0.31 * rub * np.exp(-t / 0.016) * force
            pluck += 0.12 * rub * np.exp(-abs(t - release) / 0.028)
            pluck += 0.085 * rub * np.exp(-t / 0.76)
            if follows and j % 2 == 0 and a > 86.24:
                pluck *= 1 - 0.48 * np.exp(-t / 0.033)
            if a < 85.38:
                pluck *= 1 + 0.31 * np.exp(-t / 0.029)
            else:
                pluck += 0.76 * rub * np.exp(-t / 0.009)
                pluck += 0.16 * rub * np.exp(-t / 0.075)
            pluck *= 1 - 0.25 * np.exp(-t / 0.03)
            if 87.0 < a < 88.05:
                pluck *= 1.17
            if 90.36 < a < 91.83:
                pluck *= 1 - 0.36 * np.exp(-t / 0.013)
            if k == root and k in (57, 60, 62):
                # Always consume the same random draws for the optional lower
                # course so changing its level never perturbs later strokes.
                lower = wave(t, 0.5 * f, rng, hard, palm, release, bend * 0.35)
                pluck += octave * (1 if k == 62 else 0.21) * (1 if part == 0 else 0.51) * lower
            if a > 86.25:
                shared = idx > 0 and k in chords[idx - 1][:, 2] and a - chords[idx - 1][0, 1] < 0.136
                pluck = release_pick(t, pluck, lean, part, idx, j, not up, shared, 1.0)
            elif a < 85.38:
                pluck *= 1 - 0.15 * np.exp(-t / (0.003 + 0.003 * j))
            y[p : p + len(t)] += pluck * hard * 0.037
    return y
