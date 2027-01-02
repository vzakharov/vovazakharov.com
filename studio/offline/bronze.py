"""Struck plates heard through a spaced overhead pair."""

import numpy as np
from scipy import fft, signal

from .band import SR
from .band import contour as curve

TAU = np.pi * 2


def partials(k, t, rng, weight, flex):
    """Split pairs of bending modes around the bell, bow and thin edge of one plate."""
    hat = k in (42, 46)
    n = fft.next_fast_len(len(t), real=True)
    # A thin plate has roughly constant modal density per Hz. Introduce doublets
    # to account for the two nodal axes and the asymmetry from hammering.
    plate = np.random.default_rng(728 + (42 if hat else k))
    count = 1050 if hat else 2080
    low = 740 if hat else 260
    f = np.sort(plate.uniform(low, 18200, count))
    f = np.r_[f, f + plate.uniform(1.2, 19.2, len(f))]
    bond = plate.lognormal(0, 0.346, len(f))
    size = 1.067 if hat else 0.972 if k == 57 else 1
    # Relative amplitudes of modal families in dB. The bell, thinner bow
    # and edge have different radiation efficiencies in the upper octaves.
    response = curve(
        f / size,
        [
            (200, -23),
            (340, -15),
            (700, -10),
            (990, -6),
            (1340, -6),
            (1450, -10),
            (1790, -11),
            (2040, -10),
            (2290, -14),
            (2740, -9),
            (2960, -6),
            (3150, -5),
            (3330, -8),
            (3660, -2),
            (3920, -4),
            (4300, -3),
            (4720, -5),
            (5050, -2),
            (5480, -3),
            (5980, 0),
            (6530, -2),
            (7190, 0),
            (7600, -1),
            (8160, -3),
            (8820, -2),
            (9560, -4),
            (11020, -4),
            (12000, -5),
            (13200, -5),
            (14700, -6),
            (15500, -7),
            (16200, -11),
            (17500, -18),
            (18200, -27),
        ],
    )
    if hat:
        response += curve(f, [(910, -5), (2800, -3), (4600, -0.8), (6700, 0), (9000, -1), (15300, 0)])
    a = 10 ** (response / 20) * bond
    # Distance of contact from the edge and changing stick angle suppress some modes.
    a *= (0.76 + 0.18 * np.cos(rng.uniform(0.39, 2.1) * np.sqrt(f))) * rng.uniform(0.56, 1.30, len(f))
    a *= np.exp((weight - 1) * f / 11600)
    freq = f * (1 + rng.normal(0, 0.00048, len(f)))
    angle = rng.uniform(-np.pi, np.pi, len(f))
    m = a * np.exp(1j * angle)
    # Position-dependent high frequency lobes radiate different pressures toward each ear.
    lobe = plate.uniform(-1.32, 1.39, len(f))
    s = m * lobe * rng.uniform(0.45, 1.29, len(f)) * np.exp(1j * rng.uniform(-1.85, 1.85, len(f)))
    y = np.zeros((len(t), 2))
    tap = 0.0048 if hat else 0.015
    age = t * (14.8 if k == 42 else 1.14 if k == 46 else 1)
    # Modes exchange energy through the initial buckle, developing increasingly
    # stable beats as the vibration recedes.
    for i, (low, high, start, sustain) in enumerate(
        ((0, 3300, 0.006, 0.49), (3300, 8760, 0.046, 0.48), (8760, 22050, 0.059, 0.36))
    ):
        take = (freq >= low) & (freq < high)
        bins = np.rint(freq[take] * n / SR).astype(int)
        spec = np.zeros((n // 2 + 1, 2), dtype=complex)
        np.add.at(spec[:, 0], bins, m[take])
        np.add.at(spec[:, 1], bins, s[take])
        x = fft.irfft(spec, n, axis=0)[: len(t)] * n
        # The two kinds of flexing are a short, fast ripple and a long,
        # slowly damping swing on the stand.
        phase = rng.uniform(0, TAU)
        swing = TAU * rng.uniform(3.2, 5.63) * age + phase
        flash = TAU * rng.uniform(8.8, 11.4) * age + phase
        lag = (np.sin(swing) * 0.00014 + np.sin(flash) * 0.000046) * np.exp(-2.2 * age)
        lag += 0.00011 * np.sin(351 * age) * np.exp(-20 * age)
        p = t + (lag * 1.17 + flex) * (1.0 if not hat else 0.22)
        p = np.clip(p * SR, 1, len(t) - 3.001)
        ix = p.astype(int)
        h = (p - ix)[:, None]
        # Cubic interpolation makes the Doppler modulation less lossy near Nyquist.
        u, v, w, z = x[ix - 1], x[ix], x[ix + 1], x[ix + 2]
        ring = v + 0.5 * h * (w - u + h * (2 * u - 5 * v + 4 * w - z + h * (3 * (v - w) + z - u)))
        sustain *= rng.uniform(0.91, 1.14) * (0.82 + 0.18 * weight)
        rise = 1 - np.exp(-age / start)
        release = np.exp(-age / sustain - 0.64 * age**2)
        env = rise * release
        env += (0.51 if i == 0 else 0.20) * np.exp(-t / tap)
        env *= 1 + 0.187 * np.sin(swing) + 0.147 * np.sin(flash) * np.exp(-1.2 * age)
        y += ring * env[:, None]
    return y


def cymbal(key, velocity, index):
    """Render a 44.1 kHz stereo crash (49/57) or hat (42/46) at MIDI velocity."""
    k = int(key)
    if k not in (42, 46, 49, 57):
        raise ValueError(f"Unknown cymbal {key}")
    rng = np.random.default_rng(67324 + int(index) * 19 + k)
    hat = k in (42, 46)
    duration = 0.41 if k == 42 else 1.73 if hat else 2.64
    t = np.arange(round(duration * SR)) / SR
    weight = velocity / (74 if k == 42 else 93 if k == 46 else 110)
    flex = -0.00032 * np.exp(-t / 0.071) * weight
    p = partials(k, t, rng, weight, flex)
    couple(p, t)
    bell(p, t, k, rng)
    return microphones(p, t, k, rng, weight)


def couple(p, t):
    """Simulate coupling between the crown and outer lip, broadening the bending modes."""
    c = p[:, 0] / p[:, 0].std()
    b = p[:, 1] / p[:, 1].std()
    hub = signal.sosfilt(signal.butter(2, [380, 2740], fs=SR, output="sos", btype="bandpass"), c)
    other = signal.sosfilt(signal.butter(2, [430, 1950], fs=SR, output="sos", btype="bandpass"), b)
    q = np.tanh(0.25 * c + 1.64 * hub)
    g = np.tanh(0.26 * b + 1.33 * other)
    spin = 0.47 + 0.58 * np.exp(-t / 0.49)

    def spread(y):
        return signal.sosfilt(signal.butter(3, [4290, 14700], fs=SR, output="sos", btype="bandpass"), y)

    x = p.std() * np.column_stack((spread(b * q), spread(c * g)))
    p += spin[:, None] * x


def bell(p, t, k, rng):
    """Lower modes of the bell and bow speak into the initial stick contact."""
    hat = k in (42, 46)
    waves = np.zeros_like(p)
    for partial in [
        1287,
        1667,
        1892,
        2988,
        3310,
        3650,
        3776,
        3901,
        4212,
        4733,
        4890,
        5030,
        5197,
        5420,
        6520,
        6776,
        7130,
        7927,
    ]:
        freq = partial * (0.936 if k == 57 else 1.29 if hat else 1) * rng.uniform(0.991, 1.005)
        w = TAU * freq * (t + 0.0005 * np.exp(-t / 0.045)) + rng.uniform(0, TAU)
        swing = np.sin(TAU * t * rng.uniform(3.5, 9.3) + rng.uniform(-1, 1))
        ring = (
            0.11
            * (1 + 0.61 * swing)
            * np.exp(-t / (rng.uniform(0.12, 0.42) * (0.14 if k == 42 else 0.59 if hat else 0.91)))
        )
        waves[:, 0] += ring * np.sin(w)
        waves[:, 1] += 0.56 * ring * np.sin(w + TAU * t * rng.uniform(3, 14))
    p += p[:4400, 0].std() * waves
    if hat:
        # The second plate catches the first on the rebound.
        gap = round(SR * rng.uniform(0.010, 0.029))
        p[gap:] += rng.uniform(0.26, 0.65) * p[:-gap, ::-1].copy()


def microphones(p, t, k, rng, weight):
    hat = k in (42, 46)
    duration = len(t) / SR
    # Stick contact arrives before the full plate radiates.
    p /= max(np.std(p[: round(0.085 * SR), 0]), 1e-12)
    tap = rng.standard_normal(len(t))
    stick = signal.sosfilt(signal.butter(2, [1470, 8800], fs=SR, output="sos", btype="bandpass"), tap)
    wood = 0.44 * np.sin(TAU * t * rng.uniform(1520, 2020)) + 0.29 * np.cos(
        TAU * t * rng.uniform(2550, 3530)
    )
    contact = ((1.63 if k == 42 else 3.25 if hat else 3.5) * stick + wood) * np.exp(-t / 0.0075)
    centre = p[:, 0] + contact
    s = p[:, 1] * (0.39 if hat else 0.662)
    pan = 0.24 if k == 57 else -0.16 if hat else -0.22
    y = np.column_stack(((1 - pan) * centre + s, (1 + pan) * centre - s))
    y *= (1 - np.exp(-t / 0.00055))[:, None]

    r = rng.normal(size=(round(0.62 * SR), 2))
    age = np.arange(len(r)) / SR
    r *= ((1 - np.exp(-age / 0.018)) * np.exp(-age / 0.077))[:, None]
    r = signal.sosfilt(signal.butter(1, [3200, 13200], fs=SR, output="sos", btype="bandpass"), r, axis=0)
    r /= ((r * r).sum() / 2) ** 0.5
    room = signal.oaconvolve(centre[:, None], r, axes=0)[: len(y)]
    y += (0.22 if hat else 0.333) * room
    y *= np.clip((duration - t - 1 / SR) * 25, 0, 1)[:, None]
    sustain = y[round(0.057 * SR) : round(0.197 * SR)] if k != 42 else y[: round(0.032 * SR)]
    target = 0.0086 if k == 42 else 0.0101 if k == 46 else 0.0179
    if not hat:
        # Keep the dip between stick rebound and the onset of the main wash.
        y *= curve(
            t,
            [
                (0, 1.07),
                (0.009, 1.0),
                (0.03, 0.65),
                (0.055, 0.81),
                (0.104, 1),
                (0.26, 1),
                (0.39, 1.03),
                (0.75, 1.16),
                (1.2, 0.89),
            ],
        )[:, None]
    y *= target * weight**1.46 / sustain.std()
    return y


PLATES = (42, 46, 49, 57)


def overheads(notes, frames, origin=0):
    """Render the plate events separately from the close microphones."""
    out = np.zeros((frames, 2))
    hits = [(a, k, v) for a, _, k, v in notes if k in PLATES or k == 44]
    for i, (a, k, v) in enumerate(hits):
        start = round((a - origin) * SR)
        if k == 44 or start >= frames or start < -3 * SR:
            continue
        x = cymbal(k, v, i)
        # A pedal stroke or the next closed hat silences an open pair, even
        # when another crash intervenes. The cymbals on stands keep ringing.
        if k == 46:
            # A lighter foot in the chorus lets the two plates shimmer
            # between hits. The next pedal closure still kills their tails.
            if 93.9 <= a < 125.26:
                age = np.arange(len(x)) / SR
                x *= np.minimum(2.42, 1.10 * np.exp(1.48 * age))[:, None]
            choke = next((t for t, key, _ in hits[i + 1 :] if key in (42, 44)), None)
            if choke is not None and (choke - a) * SR < len(x):
                x *= np.exp(-np.maximum(0, np.arange(len(x)) / SR + a - choke) / 0.009)[:, None]
        if start < 0:
            x = x[-start:]
            start = 0
        target = out[start : start + len(x)]
        level = 0.84 if 31 <= a < 62.44 else 1.0
        target += level * x[: len(target)]
    return out
