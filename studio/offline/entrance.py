"""Loose strum over the tom roll. Allow open strings to ring under the chord changes."""

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, db, eq, hip, lop, room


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
    for idx, chord in enumerate(chords):
        if not len(chord):
            continue
        a, b = chord[0, :2]
        up = b - a < 0.4 and idx % 2 == part
        sweep = rng.uniform(0.008, 0.019) * spread
        offset = rng.uniform(-0.021, 0.009) * spread
        force = rng.uniform(0.67, 1.15)
        if b - a > 0.4:
            force *= 1.24
        for j, (a, b, k, v) in enumerate(chord[::-1] if up else chord):
            delay = sweep * j + offset
            p = round((a - start + delay) * SR)
            if p < 0 or p >= length:
                continue
            f = 440 * 2 ** ((k - 69) / 12)
            root = min(chord[:, 2])
            follows = idx + 1 < len(chords) and k in chords[idx + 1][:, 2]
            release = max(0.04, b - a - delay + rng.uniform(-0.067, 0.044))
            if follows:
                release += rng.uniform(0.026, 0.11)
            palm = 46 if b > 91.71 or b - a < 0.22 else 13
            if a < 85.38:
                release += 0.163
            if 90 < a < 90.26:
                release = max(0.043, release - 0.092)
                palm = 21
            t = np.arange(min(length - p, round((release + 0.4) * SR))) / SR
            hard = (v / 71) ** 1.37 * force
            bend = -0.026 if part == 0 and 86.43 < a < 86.67 and k == 62 else 0.002
            if a < 85.38:
                hard *= 1.43
            # Let one player favor D4 and the other E4 to avoid excessive
            # intermodulation while both notes ring out in this voicing.
            if k == 60:
                amount = 0.92
            elif k == 62:
                amount = 0.66 if part == 0 else 0.24
            elif k == 64:
                amount = 1.11 if part == 1 else 0.54
            else:
                amount = 0.55 if part == 1 else 0.90
            if k == 65:
                amount = 0.21
            pluck = wave(t, f, rng, hard, palm, release, bend) * amount
            # Fret hand moves audibly towards the next position.
            rub = hip(lop(rng.standard_normal(len(t)), 5270), 610)
            pluck += 0.31 * rub * np.exp(-t / 0.016) * force
            pluck += 0.12 * rub * np.exp(-abs(t - release) / 0.028)
            pluck += 0.085 * rub * np.exp(-t / 0.76)
            if follows and j % 2 == 0:
                pluck *= 1 - 0.73 * np.exp(-t / 0.078)
            if a < 85.38:
                pluck *= 1 - np.exp(-t / 0.115)
            pluck *= 1 - 0.36 * np.exp(-t / 0.062)
            if 87.0 < a < 89.25:
                pluck *= 0.88
            if 90.36 < a < 91.83:
                pluck *= 1 - 0.64 * np.exp(-t / 0.026)
            if k == root and k in (57, 60, 62):
                # Always consume the same random draws for the optional lower
                # course so changing its level never perturbs later strokes.
                lower = wave(t, 0.5 * f, rng, hard, palm, release, bend * 0.35)
                pluck += octave * (1 if k == 62 else 0.21) * (1 if part == 0 else 0.51) * lower
            y[p : p + len(t)] += pluck * hard * 0.037
    return y


def amp(x, part, drive=1):
    z = hip(lop(x, 5500), 123, 1) + 0.52 * hip(x, 1200, 1)
    env = uniform_filter1d(abs(z), size=2911)
    z *= drive * 26 / (1 + 3.1 * env)
    z += (
        0.46
        * hip(lop(np.random.default_rng(692 + part).standard_normal(len(z)), 4300), 980)
        * np.minimum(0.46, abs(z))
    )
    z = signal.resample_poly(z, 2, 1)
    z = np.tanh(z + 0.21) - np.tanh(0.21)
    z = np.tanh(hip(z, 73, 1) * 2.46 - 0.31) + np.tanh(0.31)
    z = signal.resample_poly(z, 1, 2)
    z = eq(
        hip(z, 132),
        (45, -23),
        (112, -4),
        (190, 0.4),
        (260, -5.7),
        (347, -4.4),
        (457, -1.5),
        (630, 0.3),
        (721, -1.2),
        (802, 1.35),
        (990, 1.2),
        (1160, 1.9),
        (1500, 2.6),
        (1860, 0.63),
        (2210, 4.1),
        (2390, 6.6),
        (2630, 3.8),
        (3000, 4.4),
        (3650, 3.62),
        (4310, 2),
        (5400, -2),
        (7400, -14),
        (12000, -36),
    )
    # Close and distant microphones hear the palm strike at different times.
    pan = np.array([1.0, 0.157])[:: 1 - 2 * part]
    reverb = room(z, 1.18, 0.024, 9566 + part) + room(z, 0.49, 0.009, 792 + part)
    direct = z[:, None] * pan
    v = direct[:, part]
    cloud = np.zeros(len(v))
    rng = np.random.default_rng(515 + part)
    t = np.arange(len(v)) / SR
    for i in range(7):
        off = rng.uniform(0.012, 0.062) + 0.00081 * np.sin(
            t * rng.uniform(13, 25) + rng.uniform(-np.pi, np.pi)
        )
        cloud += (-1) ** i * np.interp(t - off, t, v, left=0)
    y = 0.603 * direct + 0.123 * cloud[:, None] * pan + 0.298 * reverb
    return y


def print_chords(x, part, start, drive=1):
    t = start + np.arange(len(x)) / SR
    y = amp(x, part, drive)
    level = contour(
        t,
        [
            (84, -12),
            (85.14, -8),
            (85.51, -3.1),
            (86, -2.7),
            (86.13, -6.8),
            (86.3, -4.7),
            (86.51, -3.3),
            (86.73, 1),
            (86.87, -1.5),
            (87.02, -0.6),
            (87.2, -2.1),
            (87.61, -2.1),
            (88.14, -1.7),
            (88.39, -1.5),
            (89, -2.4),
            (89.34, 0.4),
            (89.46, -0.84),
            (90.29, -0.53),
            (90.59, -2.7),
            (90.93, 0.75),
            (91.16, 0.85),
            (91.63, -0.52),
            (91.76, -1.35),
            (91.91, -20),
            (92.3, -48),
        ],
    )
    return y * (0.071 * db(level))[:, None]


def scrape(rng, t):
    """Muted plectrum rubbing on a wound string. The ridges pass faster as the hand moves."""
    velocity = contour(
        t,
        [
            (93.04, 0.01),
            (93.26, 0.24),
            (93.46, 0.7),
            (93.59, 0.18),
            (93.77, 0.04),
            (93.9, 0.7),
            (93.967, 0.01),
        ],
    )
    phase = np.cumsum(2 * np.pi / SR * (250 + 1360 * velocity + 90 * noise(rng, len(t), 50, 250)))
    pressure = 0.63 * noise(rng, len(t), 1200, 4700)
    pressure += 0.46 * np.sin(phase) + 0.26 * np.sin(phase * 1.94) + 0.16 * np.sin(phase * 3.13)
    return velocity * pressure


def noise(rng, length, low, high):
    y = hip(lop(rng.standard_normal(length), high), low)
    return y / max(1e-8, np.std(y))


def pickup(dry, part, notes, origin=0, octave=0):
    """Replace the chord strokes with one dry mono guitar performance."""
    if origin > 84 or len(dry) < round((95 - origin) * SR):
        return dry
    sel = slice(round((84 - origin) * SR), round((95 - origin) * SR))
    dry = np.asarray(dry, dtype=np.float64).copy()
    y = dry[sel]
    z = strings(notes[(notes[:, 0] > 85) & (notes[:, 0] < 92)], part, len(y), 84, octave)
    t = 84 + np.arange(len(y)) / SR
    mix = contour(t, [(84.5, 0), (85, 1), (92, 1), (92.7, 0)])
    y += mix * (z - y)
    onset = notes[(notes[:, 0] > 93.9) & (notes[:, 0] < 94.1)]
    if len(onset):
        a = round(9 * SR)
        b = round((onset[0, 0] - 84) * SR)
        rng = np.random.default_rng(8951 + part)
        y[a:b] += 0.0031 * scrape(rng, t[a:b])
    return dry


def microphones(dry, wet, bite, t, part):
    """Blend the close amp with the verse reflections as the right hand digs in."""

    def level(*points):
        return contour(t, points)[:, None]

    upper = eq(
        wet,
        (90, -10),
        (175, 0.2),
        (275, 0.85),
        (320, -0.8),
        (545, -1),
        (724, -1.7),
        (868, -2.5),
        (1210, -0.8),
        (1650, 2.1),
        (2350, 1.3),
        (3640, 2.8),
        (4700, 1.6),
        (6300, 2.8),
        (9500, 1.1),
    )
    force = uniform_filter1d(abs(dry), size=647)
    drag = uniform_filter1d(force, size=6053)
    hit = np.clip((force - drag) / (0.015 + drag), 0, 1)
    gain = level(
        (85, 0),
        (85.32, 0.37),
        (86, 0.48),
        (86.13, 0.19),
        (86.51, 0.92),
        (87.2, 1.05),
        (88.1, 1.11),
        (89, 1.15),
        (89.58, 1.1),
        (90, 1.02),
        (91.03, 0.96),
        (91.67, 0.88),
        (91.89, 0.1),
        (92, 0),
    )
    ring = bite * gain * (0.83 + hit * 0.3)[:, None]
    inside = level(
        (85.03, 0),
        (85.38, 1.14),
        (86.9, 0.92),
        (87.2, 1.07),
        (89, 1.14),
        (89.48, 1),
        (90.84, 0.93),
        (91.62, 0.83),
        (91.94, 1),
    )
    layer = 0.51
    y = upper * inside * (1 - layer * 0.48) + ring * layer
    y += 0.19 * room(hip(wet.mean(axis=1), 460), 1.2, 0.007, 5731 + part)
    return wet + level((85.09, 0), (85.24, 1), (91.92, 1), (92.22, 0)) * (y - wet)


def process(wet, dry, part, origin=0, drive=1.74):
    """Reamp either pickup audio or a player through the verse rig."""
    if origin > 84 or len(wet) < round((95 - origin) * SR):
        return wet
    sel = slice(round((84 - origin) * SR), round((95 - origin) * SR))
    x = dry[sel]
    t = 84 + np.arange(len(x)) / SR
    y = print_chords(x, part, 84, drive)
    y = microphones(x, y, wet[sel], t, part)
    # Crossfade to the full amp as the pick rubs the wound strings.
    blend = contour(t, [(84.66, 0), (85, 1), (92.7, 1), (93.07, 0.862), (93.932, 0.862), (93.962, 0)])
    wet = wet.copy()
    wet[sel] += blend[:, None] * (y - wet[sel])
    return wet
