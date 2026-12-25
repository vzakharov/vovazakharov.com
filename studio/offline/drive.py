"""Variable plectrum noise and a dynamic two-channel cabinet."""

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

from .band import SR, eq, hip, lop, room


def scrape(x, part, notes):
    # The rough leading edge rolls off a string, catches a neighbouring winding
    # and rebounds as it clears the lower edge of the string.
    rng = np.random.default_rng(51541 + part)
    out = np.zeros(len(x))
    first = np.unique(notes[:, 0], return_index=True)[1]
    for i, idx in enumerate(first):
        a, e, key, velocity = notes[idx]
        start = round(a * SR)
        if start >= len(x):
            break
        begin = max(0, start - round(0.055 * SR))
        end = min(len(x), start + round(0.115 * SR))
        t = (np.arange(begin, end) - start) / SR
        last = notes[first[i - 1]] if i else None
        same = i and key == last[2] and last[1] > a - 0.05
        strong = e - a > 0.19
        pressure = (velocity / 108) ** 2 * rng.uniform(0.65, 1.3) * (1 if strong else 0.6)
        root = 440 * 2 ** ((key - 69) / 12)
        hand = rng.uniform(-0.003, 0.009)
        angle = rng.uniform(0.0018, 0.004)
        z = np.zeros_like(t)
        count = first[i + 1] - idx if i + 1 < len(first) else len(notes) - idx
        for j in range(count):
            u = t - (hand + j * angle)
            friction = np.exp(-np.abs(u) * rng.uniform(125, 215))
            contact = hip(lop(rng.normal(size=len(u)), 5400), 1100)
            motion = np.maximum(0, u)
            ringing = 2 * np.pi * rng.uniform(1850, 3500) * (motion - 0.21 * motion**2 / 0.02)
            pulse = np.cos(ringing) * np.exp(-motion / 0.0032) * (u >= 0)
            z += 0.018 * friction * contact + 0.011 * pulse
        # A wound string briefly collides with the frets on each hard stroke.
        pulse = np.maximum(0, t - hand)
        excursion = np.sin(2 * np.pi * root * pulse)
        rake = np.maximum(0, excursion - 0.35) * np.exp(-pulse / 0.028)
        z += 0.11 * rake + (0.007 * rake) * rng.normal(size=len(t))
        out[begin:end] += z * pressure * 1.08
        if not same:
            shake = np.exp(-np.abs(t + 0.021) / 0.010)
            out[begin:end] += 0.0034 * shake * hip(lop(rng.normal(size=len(t)), 4700), 740) * pressure
        if same:
            # Taper the next downstroke without fully muting the pickup.
            x[begin:end] *= 1 - 0.18 * np.exp(-np.abs(t - hand + 0.003) / 0.004)
    # Add the low transverse mode of the wound strings, with progressive
    # pitch relaxation and a small pitch perturbation from hand pressure.
    for a, e, key, v in notes:
        if key > 57 or a * SR >= len(x):
            continue
        f = 440 * 2 ** ((key - 69) / 12) * rng.uniform(0.996, 1.004)
        t0 = round((a + rng.uniform(-0.002, 0.007)) * SR)
        if t0 < 0:
            continue
        t = np.arange(min(round((e - a + 0.3) * SR), len(x) - t0)) / SR
        phase = 2 * np.pi * f * (t + 0.00071 * (1 - np.exp(-t / 0.044)) + 0.000041 * np.sin(29 * t))
        env = (1 - np.exp(-t / 0.0025)) * np.exp(-t / 2.6 - np.maximum(0, t - e + a) / 0.044)
        amount = (0.086 if key < 50 else 0.019) * (v / 108) ** 1.6
        out[t0 : t0 + len(t)] += amount * env * (np.sin(phase) + 0.14 * np.sin(3 * phase))
    return x + out


def drive(x, part):
    # Model input transformer and bright cap. Let the input stage recover
    # from high-current strikes over tens of milliseconds.
    hot = hip(x, 84, 1) + 0.42 * hip(x, 1220, 1)
    hot = lop(hot, 7380)
    fast = np.maximum(0, uniform_filter1d(abs(hot), 196))
    slow = np.maximum(0, uniform_filter1d(abs(hot), 3670))
    pick = np.clip((fast - slow) / (slow + 0.025), 0, 1)
    sag = 1 / (1 + 3.1 * slow)
    # Small irregular contact between string, fret and pickup grows
    # disproportionately at the peaks of an energetic stroke.
    rng = np.random.default_rng(9541 + part)
    grain = hip(lop(rng.standard_normal(len(hot)), 4580), 860)
    buzz = grain * np.minimum(0.22, abs(hot)) * (0.36 + 0.21 * pick)
    raw = signal.resample_poly((hot + buzz) * sag, 2, 1)
    a = np.tanh(raw * (29 + 5 * part) + 0.18) - np.tanh(0.18)
    cath = signal.lfilter([1, -0.99999], [1, -0.987], a)
    z = np.tanh((3.77 + 0.39 * part) * cath - 0.22) + np.tanh(0.22)
    z = signal.resample_poly(z, 1, 2)
    s = lop(hip(z, 79), 5980, 4)
    axis = 1 + 0.016 * (1 - 2 * part)
    points = [
        (42, -21),
        (72, -3),
        (109, 7.2),
        (131, 3.8),
        (174, -1.7),
        (227, -0.3),
        (323, 0),
        (396, -0.3),
        (487, 0.6),
        (582, 1.1),
        (643, 0.0),
        (718, -0.35),
        (797, 0.45),
        (985, 2.4),
        (1261, 1.9),
        (1550, 1.1),
        (1820, 1.7),
        (1940, -1.3),
        (2170, 3.6),
        (2270, 8.2),
        (2440, 6.8),
        (2710, 4.0),
        (2910, 2.5),
        (3520, 3.8),
        (3710, 3.1),
        (4010, 2.6),
        (4390, 0.6),
        (4770, -1.2),
        (5120, -3.3),
        (5780, -4.8),
        (6380, -9),
        (7720, -17),
        (8900, -21),
        (15000, -34),
    ]
    s = eq(s, *[(f * axis, g) for f, g in points])
    cone = s * (0.88 + 0.115 * np.minimum(1, 11 * slow) + 0.39 * pick) + 0.33 * hip(s, 2000) * pick
    # A slight bleed between the mics, plus stereo tail.
    cone *= 0.057
    # The low modes of the speaker survive the amp's asymmetric limiting.
    bass = lop(hip(x, 80), 211, 3)
    fundamental = lop(np.tanh(bass * 18), 192, 3)
    cone -= 0.033 * fundamental
    # Model early screen reflections and pickup bleed to the room mic.
    moving = np.arange(len(cone)) / SR
    scatter = np.zeros_like(cone)
    rng = np.random.default_rng(4118 + part)
    for i in range(5):
        d = rng.uniform(0.012, 0.065) + 0.00085 * np.sin(2 * np.pi * rng.uniform(0.5, 1.4) * moving)
        scatter += np.interp(moving - d, moving, cone, left=0) * (-1) ** i
    cone = 0.81 * cone + 0.178 * scatter
    close = np.column_stack((cone, cone * 0.032))[:, :: 1 - 2 * part]
    return close + room(cone, 0.56, 0.005, 250 + part) * 0.47


def reflections(x, part):
    # A bank of moving, irregular reflections smooths the exposed metallic resonances.
    t = np.arange(len(x)) / SR
    rng = np.random.default_rng(1168 + part)
    y = np.zeros_like(x)
    for i in range(13):
        b = rng.uniform(0.012, 0.087)
        g = np.arange(0, t[-1] + 0.067, 0.067)
        slow = np.interp(t, g, rng.uniform(-0.0014, 0.0014, len(g)))
        a = b + slow + 0.00032 * np.sin(rng.uniform(23, 69) * t)
        y += (-1) ** i * np.interp(t - a, t, x, left=0)
    y = y / np.sqrt(13)
    # broadband edge due to different nonlinearities of the two speaker cones
    touch = np.sqrt(np.clip(uniform_filter1d(x * x, 410), 0, None))
    exc = hip(lop(rng.standard_normal(len(y)), 8800, 4), 3300, 2)
    return y + 0.36 * touch * exc


def close_mic(v, part):
    """Short microphone path. Raise the pick edge only when the cone accelerates."""
    fast = uniform_filter1d(abs(v), 408)
    slow = uniform_filter1d(abs(v), 5804)
    pick = np.clip((fast - 0.98 * slow) / (slow + 0.006), 0, 1.25)
    mid = eq(
        v,
        (55, -15),
        (120, -7),
        (180, 1.5),
        (350, 1.4),
        (630, -1.7),
        (840, -1),
        (1550, 3.8),
        (2400, 3.4),
        (3200, 2.1),
        (4300, 2.5),
        (7200, -1.5),
        (13000, -6),
    )
    y = mid * (0.78 + pick * 1.25)
    return np.column_stack((y, 0.026 * y))[:, :: 1 - 2 * part]


def amp(x, part):
    w = drive(x, part)
    v = w[:, part]
    src = reflections(v, part)
    lo = lop(v, 355, 2)
    g = eq(
        src,
        (70, -20),
        (145, -10),
        (270, -1),
        (345, 0.5),
        (565, 2.1),
        (870, 1.3),
        (1100, 1.5),
        (1730, 1.6),
        (2140, -0.8),
        (2650, 0),
        (3270, -0.8),
        (5100, -1),
        (8400, -1),
        (12500, -4.5),
    )
    a = 0.63
    y = eq(
        v,
        (22, -8),
        (80, -7),
        (94, -1.3),
        (113, 0.9),
        (145, 0.6),
        (182, 2.1),
        (248, 2.4),
        (383, -0.8),
        (670, -0.5),
        (1040, -1.1),
        (1620, 0.15),
        (2270, -0.15),
        (3360, 0),
        (4700, 0.55),
        (6430, 0.12),
    )
    y = y * (1 - 0.64 * a) + g * a
    y += a * 0.3 * lo
    c = np.stack([y, 0.045 * y], axis=1)[:, :: 1 - 2 * part]
    spread = c + room(y, 0.49, 0.005, 398 + part) * 0.26 + w * 0.046
    return 0.747 * spread + 0.407 * close_mic(v, part)
