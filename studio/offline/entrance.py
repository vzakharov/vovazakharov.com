"""Anchor the opening strums to the drums and carry ringing strings through chord changes."""

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

from .band import SR, contour, db, eq, hip, lop, room
from .strum import strings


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
            (84, -6),
            (85.14, -3.3),
            (85.28, -4),
            (85.97, -2.35),
            (86.13, -2.9),
            (86.55, -2.15),
            (87.7, -1.7),
            (88.1, -2.2),
            (89.1, -2.1),
            (90.23, -2.3),
            (90.74, -2.3),
            (91.58, -2.16),
            (91.77, -1.6),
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
    # Keep the close mic in through the fill, then release the chord under the vocal pickup.
    gain = level(
        (85, 0.65),
        (85.34, 0.57),
        (85.97, 0.81),
        (86.22, 0.80),
        (86.73, 0.91),
        (87.84, 1.02),
        (88.13, 0.9),
        (89.15, 0.99),
        (90, 0.93),
        (91.68, 0.92),
        (91.9, 0),
    )
    ring = bite * gain * (0.78 + hit * 0.72)[:, None]
    y = upper * 0.704 + ring * 0.524
    y += 0.22 * room(hip(wet.mean(axis=1), 460), 1.2, 0.007, 5731 + part)
    y = eq(
        y,
        (145, -1.6),
        (235, -1.9),
        (362, -1),
        (504, -2.1),
        (626, -3.3),
        (822, -1.2),
        (1280, 0.5),
        (2200, 0.5),
        (3400, 0.5),
        (5110, -0.5),
        (7900, -1.5),
    )
    y = sustain(y, t)
    return wet + level((84.95, 0), (85.11, 1), (91.92, 1), (92.22, 0)) * (y - wet)


def sustain(y, t):
    """Match the perceived weight of chords with different numbers of sounding strings."""
    # Read a quarter-second window, so the pick can move freely against the sustain.
    # A little extra weight on the upper partials catches brighter voicings.
    power = (y**2 + 1.8 * hip(y, 1580, 2) ** 2).mean(axis=1)
    env = np.sqrt(np.maximum(0, uniform_filter1d(power, round(0.236 * SR))))
    phrasing = contour(
        t,
        [
            (85.17, -32.1),
            (85.26, -32.3),
            (85.54, -31.0),
            (85.88, -30.8),
            (86.08, -28.3),
            (86.17, -31.1),
            (86.38, -29.4),
            (86.6, -28.1),
            (87.14, -28.4),
            (87.67, -27.1),
            (88.11, -27.8),
            (88.56, -27.0),
            (88.94, -26.44),
            (89.08, -28.1),
            (89.36, -26.65),
            (89.78, -26.42),
            (90.08, -28.0),
            (90.40, -27.2),
            (91.04, -27.84),
            (91.42, -27.24),
            (91.76, -27.0),
        ],
    )
    gain = np.clip((db(phrasing) + 0.002) / (env + 0.002), 0.62, 1.9)
    gain = uniform_filter1d(gain, round(0.046 * SR))
    # Let the first strike through. Back off again before the final choke
    # to avoid lifting residual noise on a replacement guitar recording.
    amount = contour(
        t,
        [
            (85.125, 0),
            (85.168, 0.42),
            (85.24, 0.81),
            (85.78, 0.86),
            (86.26, 0.83),
            (91.64, 0.86),
            (91.83, 0),
        ],
    )
    return y * (1 + amount * (gain - 1))[:, None]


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
