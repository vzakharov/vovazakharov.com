"""Reamp the dry rhythm pair and rebuild kick body from the drum event list."""

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

SR = 44100


def db(x):
    return np.power(10.0, np.asarray(x) * 0.05)


def contour(t, points):
    return np.interp(t, *zip(*points))


def lop(x, hz, n=2):
    return signal.sosfilt(signal.butter(n, hz, fs=SR, output="sos"), x, axis=0)


def hip(x, hz, n=2):
    return signal.sosfilt(signal.butter(n, hz, fs=SR, output="sos", btype="highpass"), x, axis=0)


def high(x, hz, n=2):
    return signal.sosfiltfilt(signal.butter(n, hz, fs=SR, output="sos", btype="highpass"), x, axis=0)


def eq(x, *points):
    # Smooth broad pressure response on log frequency scale.
    taps = 1537
    f = np.linspace(0, SR / 2, taps)
    shape = db(contour(np.log(f + 1), [(np.log(h + 1), a) for h, a in points]))
    ir = signal.firwin2(taps, f, shape, fs=SR)
    return signal.oaconvolve(x, ir.reshape((-1,) + (1,) * (x.ndim - 1)), mode="same", axes=0)


def side(m, s):
    return np.stack((m + s, m - s), axis=1)


def room(x, decay, delay, seed):
    rng = np.random.default_rng(seed)
    t = np.arange(int(decay * SR)) / SR
    tail = rng.normal(size=(len(t), 2)) * np.exp(-6.9 * t[:, None] / decay)
    tail *= np.clip((t[:, None] - delay) * 180, 0, 1)
    tail = lop(hip(tail, 200), 7200)
    for i in [0, 1]:
        for dt in [0.002, 0.009, 0.017, 0.024]:
            tail[round((delay + dt + rng.uniform(-0.002, 0.002)) * SR), i] += rng.normal(3, 2)
    tail /= np.sqrt((tail**2).sum() / 2)
    return signal.oaconvolve(x[:, None], tail, axes=0)[: len(x)]


def kit(x, notes):
    """Rebuild the kick body and snare impact, retaining the synthesized kit overheads."""
    size = len(x)
    atten = np.zeros(size)
    body = np.zeros(size)

    gate = np.zeros(size)
    rng = np.random.default_rng(349)
    t = np.arange(round(SR * 0.38)) / SR
    for a, _, key, v in notes:
        i = round(a * SR)
        if i >= size:
            break
        sl = slice(i, i + len(t))
        n = len(body[sl])
        if key == 36:
            pitch = contour(
                t,
                [
                    (0, 163),
                    (0.006, 107),
                    (0.010, 100),
                    (0.02, 77),
                    (0.03, 60),
                    (0.05, 47),
                    (0.07, 46),
                    (0.10, 43),
                    (0.16, 41),
                ],
            )
            pitch *= rng.uniform(0.976, 1.022)
            env = db(
                contour(
                    t,
                    [
                        (0, -26),
                        (0.005, -18),
                        (0.010, -11),
                        (0.015, -9),
                        (0.026, -9),
                        (0.05, -12),
                        (0.064, -12),
                        (0.085, -16),
                        (0.15, -29),
                        (0.26, -54),
                        (0.38, -120),
                    ],
                )
            )
            pressure = np.sin(np.cumsum(pitch) * (2 * np.pi / SR))
            hit = pressure * env * np.clip(t * 550, 0, 1)
            click = lop(hip(rng.normal(size=len(t)), 1150), 8100)
            hit += 0.075 * click * np.exp(-t * 143)
            body[sl] += (hit * 0.55 * (v / 112) ** 1.5)[:n]
            atten[sl] = np.maximum(atten[sl], contour(t, [(0, 1), (0.1, 1), (0.154, 0)])[:n])
        if key in (38, 40):
            smack = lop(hip(rng.normal(size=len(t)), 340), 920)
            hit = smack * np.exp(-t * 290) * 0.62
            hit += 0.113 * np.sin(2 * np.pi * t * 537 * rng.uniform(0.96, 1.04)) * np.exp(-t * 240)
            body[sl] += (hit * np.clip(t * 4500, 0, 1) * (v / 118) ** 1.45)[:n]
            gate[sl] = np.maximum(
                gate[sl], contour(t, [(0, 0.04), (0.013, 0.24), (0.08, 0.14), (0.17, 0.0)])[:n]
            )
    atten = uniform_filter1d(atten, round(SR * 0.004))
    mid = x.mean(axis=1)
    s = (x[:, 0] - x[:, 1]) * 0.5
    mid += atten * (high(mid, 290, 3) * 0.74 - mid)
    mid = mid * (1 - gate) + body
    # Keep low energy in the center while opening cymbal tails.
    s = high(s, 66) * 0.42 + high(s, 3500) * 0.78
    y = side(mid, s)
    y = eq(
        y,
        (30, 0),
        (110, 0),
        (200, -0.2),
        (450, -0.6),
        (1200, -1.2),
        (3300, -2.8),
        (6400, -2.8),
        (8300, -2.6),
        (10100, -4.6),
        (15300, -4.9),
    )
    y += 0.16 * room(hip(mid, 260), 0.68, 0.012, 777)
    ambience = hip(mid, 4100, 3)
    y += 0.40 * room(ambience, 0.32, 0.003, 389)
    y += 0.8 * room(ambience, 1.45, 0.027, 1531)
    return y


def pickups(track, N, part):
    """Synthesize each stroke separately, anticipating whether the next chord rings through."""
    rng = np.random.default_rng(4113 + part)
    audio = np.zeros(N)
    n = np.unique(track[:, 0], return_index=True)[1]
    chords = np.split(track, n[1:])
    for index, notes in enumerate(chords):
        following = chords[index + 1] if index + 1 < len(chords) else np.empty((0, 4))
        a, e, _k, _v = notes[0]
        if a >= N / SR:
            break
        dt = rng.uniform(-0.007, 0.010)
        tight = e - a < 0.19
        down = not tight or rng.random() < 0.20
        spacing = rng.uniform(0.0018, 0.005)
        for j, (_, _, key, vel) in enumerate(notes if down else notes[::-1]):
            entry = round((a + dt + spacing * j) * SR)
            if entry < 0 or entry >= N:
                continue
            connected = len(following) > 0 and following[0, 2] == notes[0, 2] and following[0, 0] < e + 0.1
            length = e - a + rng.uniform(-0.010, 0.018) + (0.044 if connected else 0.014)

            t = np.arange(min(N - entry, round((length + 0.114) * SR))) / SR
            freq = 440 * 2 ** ((key - 69) / 12) * rng.uniform(0.990, 1.010)
            angle = rng.uniform(-0.4, 0.4)
            pick = rng.uniform(0.086, 0.181)
            sense = rng.uniform(0.043, 0.085)
            tau = rng.uniform(0.014, 0.047)
            sweep = rng.uniform(0.004, 0.020)
            f0 = freq * (t + sweep * tau * (1 - np.exp(-t / tau)))
            dispersion = rng.uniform(0.000027, 0.000134)
            tone = np.zeros(len(t))
            tones = np.arange(1, min(39, 5350 / freq))
            amplitudes = np.sin(np.pi * tones * pick) * np.sin(np.pi * tones * sense) * tones ** (-1.04)
            # Low wound strings have additional loading from the pickup.
            if len(amplitudes) < 2:
                raise ValueError("Pitch above the rhythm guitar range")
            amplitudes[:2] += rng.uniform(0.11, 0.24, 2)
            amplitudes /= np.linalg.norm(amplitudes)
            for h, amplitude in zip(tones, amplitudes):
                harmonic = h * np.sqrt(1 + dispersion * (h * h - 1))
                phase = 2 * np.pi * f0 * harmonic + angle * h + (0.2 * rng.normal())
                decay = 0.000000028 * (h * freq) ** 2 + 0.013 * h
                tone += amplitude * np.cos(phase) * np.exp(-decay * t)
            burst = hip(lop(rng.normal(size=len(t)), 5400), 2000)
            tone += 0.095 * burst * np.exp(-t / 0.022)
            tone *= np.clip(t / 0.00056, 0, 1) * np.exp(-t / (0.21 if tight else rng.uniform(1.0, 2.6)))
            tone *= np.exp(-np.maximum(t - length, 0) / 0.017)
            audio[entry : entry + len(t)] += 0.085 * (vel / 108) ** 1.8 * tone
    return audio


def force_di(di, x, notes):
    sustain = np.ones(len(di))
    bite = np.zeros(len(di))
    mix = np.zeros(len(di))
    for a, e, k, v in notes[np.unique(notes[:, 0], return_index=True)[1]]:
        i = round(a * SR)
        j = min(len(di), round((e + 0.085) * SR))
        if j <= i:
            continue
        t = np.arange(j - i) / SR
        if e - a > 1.8:
            sustain[i:j] = db(
                contour(t, [(0, 1.3), (0.06, 0.8), (0.55, 2), (1.2, 3.8), (2.2, 6), (3.3, 8.5), (4, 9)])
            )
            mix[i:j] = 0.72
            bite[i:j] = contour(t, [(0, 0.47), (0.023, 0.66), (0.061, 0.34), (0.18, 0.15), (0.55, 0)])
    mix = uniform_filter1d(mix, 330)
    sustain = uniform_filter1d(sustain, 364)
    bite = uniform_filter1d(bite, 210)
    return ((di * (1 - mix) + x * mix + hip(x, 1200, 1) * bite) * sustain).astype(np.float32)


def articulation(x, y):
    # Follow rapid changes in picking strength independently of the slower body of the note.
    strength = uniform_filter1d(abs(x), 480)
    change = strength - uniform_filter1d(abs(x), 4040)
    pressure = np.minimum(1, strength * 11)
    pick = np.clip(change * 3.4, 0, 0.24)
    return y * (0.89 + 0.14 * pressure + pick)


def guitar_di(x, part, notes):
    original = x
    x = 0.82 * pickups(notes, len(x), part) + 0.37 * x

    rng = np.random.default_rng(157 + part)
    env = np.ones(len(x))
    n = np.unique(notes[:, 0], return_index=True)[1]
    for a, e, k, v in notes[n]:
        begin = round(a * SR)
        end = round(min(a + 0.55, e + 0.055) * SR)
        if begin >= len(x):
            break
        t = np.arange(end - begin) / SR
        gain = rng.uniform(-1.1, 1.1)
        shape = contour(
            t, [(0, -2), (0.013, 1.3 + gain), (0.06, 0.7 + gain), (0.15, 0), (0.275, -0.6), (0.55, 0)]
        )
        if e - a < 0.19:
            shape += contour(t, [(0, 0), (0.055, -0.5), (0.12, -3.5), (0.2, -3.8)])
        env[begin:end] = db(shape[: len(env[begin:end])])
    env = uniform_filter1d(env, round(SR * 0.026)) ** 0.19
    return force_di((x * env**1.5).astype(np.float32), original, notes)


def amp(x, part):
    """Reamp one mono performance. Part 0 and 1 have different drive and cabinet position."""
    input_di = x
    x = hip(x, 137, 1) + 0.24 * hip(x, 1450, 1)
    x = lop(x, 8700)
    x = signal.resample_poly(x, 2, 1)
    a = np.tanh(x * (27 + 5 * part) + 0.18) - np.tanh(0.18)
    b = signal.lfilter([1, -0.99999], [1, -0.99], a)
    z = np.tanh((4.4 + 0.7 * part) * b - 0.19) + np.tanh(0.19)
    z = signal.resample_poly(z, 1, 2)
    z = lop(hip(z, 68, 2), 6200, 4)
    axis = 1 + 0.016 * (1 - 2 * part)
    z = eq(
        z,
        *[
            (f * axis, g)
            for f, g in [
                (50, -18),
                (79, -2),
                (110, 4.2),
                (152, 3.8),
                (218, -0.38),
                (325, 1.25),
                (441, -2.3),
                (530, -2.3),
                (665, 3.38),
                (770, 2.1),
                (860, 0),
                (1020, 1.0),
                (1100, -2.2),
                (1310, 1.6),
                (1680, 3.5),
                (1910, -0.3),
                (2060, 3.4),
                (2160, 3.6),
                (2330, 8.0),
                (2450, 6.2),
                (2670, 5.3),
                (2910, 2.5),
                (3530, 2.0),
                (3980, 1.5),
                (4480, 0.45),
                (5080, -2.5),
                (5670, -5),
                (6490, -10),
                (7350, -19),
                (8900, -26),
                (15000, -34),
            ]
        ],
    )
    z = articulation(input_di, z) * 0.061
    y = np.column_stack((z, z * 0.025))[:, :: 1 - 2 * part]
    return y + room(z, 0.56, 0.005, 250 + part) * 0.16


def master(x):
    x = hip(x, 26)
    x = eq(
        x,
        (40, 0),
        (69, 1.19),
        (144, 0.25),
        (230, 0.5),
        (440, 0.62),
        (670, 0.8),
        (960, -0.15),
        (1900, 0.85),
        (3300, 0.8),
        (4700, 1.13),
        (6480, 2.28),
        (9300, 2.35),
        (14900, 0.5),
        (18000, -4.5),
        (21000, -12),
    )
    return ceiling(x * 2.042)


def ceiling(x):
    """Oversample only the nonlinear stage. Overlap covers both FIR half lengths."""
    y = np.empty_like(x)
    for i in range(0, len(x), SR * 3):
        j = min(len(x), i + SR * 3)
        a = max(0, i - 48)
        u = signal.resample_poly(x[a : j + 48], 4, 1, axis=0, window=("kaiser", 9.0))
        peaks = abs(u) > 0.62
        u[peaks] = np.sign(u[peaks]) * (0.62 + 0.38 * np.tanh((abs(u[peaks]) - 0.62) / 0.38))
        v = signal.resample_poly(u, 1, 4, axis=0, window=("kaiser", 9.0))
        y[i:j] = v[i - a : j - a]
    return y * 0.872
