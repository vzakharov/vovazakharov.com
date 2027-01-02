"""Generate guitar audio from note events, weights and seeded oscillator phases."""

import numpy as np
from scipy import signal

from .model import KNOTS, partials, predict
from .touch import Stroke

SR = 44100


def tone_noise(g, n, low, high, order=3):
    white = g.standard_normal(n)
    out = signal.sosfilt(signal.butter(order, [low, high], btype="bandpass", fs=SR, output="sos"), white)
    return out / max(np.std(out), 1e-12)


def excitation(t, key, velocity, rng):
    """Model the brief scrape, release and reflected string pulse at the pickup."""
    force = np.clip((velocity - 80) / 32, 0.06, 1)
    treble = key >= 65
    wound = key <= 60
    # The short length of string between the pick and bridge rings on contact.
    # Moving the pick changes both the pitch of that ring and the reflection time.
    ring = rng.uniform(2700, 3600)
    speed = rng.uniform(0.82, 1.2) * (0.78 + 0.46 * force)
    dt = t - rng.uniform(0.00015, 0.0013)
    pulse = np.zeros_like(dt)
    for lag, gain in [(0, 1), (rng.uniform(0.8, 1.25) / ring, -0.46), (rng.uniform(0.0011, 0.0024), 0.43)]:
        u = np.maximum(0, dt - lag)
        wave = 2 * np.pi * u
        pulse += (
            gain
            * (1 - np.exp(-u / 0.00007))
            * (
                np.exp(-u / 0.00125) * np.sin(wave * ring)
                + 0.73 * np.exp(-u / 0.0018) * np.sin(wave * ring * 0.714)
                + 0.51 * np.exp(-u / 0.0007) * np.sin(wave * ring * 1.21)
            )
        )
    click = 0.127 if treble else 0.079 if wound else 0.056
    pulse *= speed * click * rng.choice([-1, 1])
    # Friction is strongest at release. The edge can catch again as it clears.
    rub = np.exp(-np.maximum(-dt, 0) / 0.00138 - np.maximum(dt, 0) / 0.0030)
    rub += rng.uniform(0.1, 0.52) * np.exp(-np.abs(dt - rng.uniform(0.002, 0.006)) / 0.0022)
    pulse += speed * (0.024 if treble else 0.019) * rub * tone_noise(rng, len(t), 1200, 4090, 5)
    pulse += (0.0018 + (0.034 if treble else 0.010) * force**3) * rub * tone_noise(rng, len(t), 4870, 9400)
    # Muting and touching the next string create quieter, less regular friction.
    drag = dt + rng.uniform(0.007, 0.031)
    contact = np.exp(-np.abs(drag) / rng.uniform(0.003, 0.012))
    grit = tone_noise(rng, len(t), 650, rng.uniform(2200, 3700))
    pulse += contact * grit * rng.uniform(0.0008, 0.0048) * np.clip((t + 0.04) / 0.005, 0, 1)
    return pulse


def guitar(notes, model, length, seed=9928):
    """Synthesize mono pickup from the entire ordered event list in seconds."""
    amp, deviation = predict(model, notes)
    freq = partials(notes)
    rng = np.random.default_rng(seed)
    hand = np.random.default_rng(seed + 1)
    stroke = Stroke(seed)
    dry = np.zeros(round(length * SR))
    for i, (start, end, key, velocity) in enumerate(notes):
        if start >= length:
            break
        t0 = round(start * SR)
        before = min(t0, int(0.05 * SR))
        after = min(len(dry) - t0, int(1.16 * SR))
        t = np.arange(-before, after) / SR
        arrival = rng.uniform(0.0040, 0.0080) + (0.00155 if 61 <= key <= 64 else 0)
        arrival += stroke.begin(notes, i)
        q = np.maximum(0, t - arrival)
        duration = end - start
        rise = 1 - np.exp(-q / rng.uniform(0.00055, 0.0013))
        release = np.exp(-np.maximum(q - duration, 0) / 0.060)
        tail = np.exp(-np.maximum(q - 0.68, 0) / 0.14)
        gliss = rng.uniform(0.008, 0.017) * np.exp(-q / 0.0033) + 0.0013 * np.exp(-q / 0.020)
        detune = rng.normal(0, 0.00077) + rng.normal(0, 0.0008) * np.sin(2 * np.pi * 4 * q)
        rise, shift = stroke.motion(q, rise)
        gliss += shift
        bridge = freq[i].copy()
        if key <= 61:
            # Reduce excess dispersion above the first seven partials of wound strings.
            h = np.arange(1, len(bridge) + 1)
            bridge -= 0.00009 * h * (h * h - 1) * bridge[0] * np.clip((h - 7) * 0.25, 0, 1)
        note = np.zeros_like(t)
        rough = np.interp(q, np.arange(0, 1.3, 0.011), rng.normal(size=len(np.arange(0, 1.3, 0.011))))
        detune += 0.00115 * rough - (0.0016 if key <= 60 else 0)
        # A pluck gives all partials an approximately common time origin.
        # The pickup and pick positions set relative modal polarities.
        pick = rng.uniform(0.081, 0.182)
        onset = np.searchsorted(t, arrival)
        direction = 0 if i % 2 else np.pi
        for k, f in enumerate(bridge):
            if f >= 0.45 * SR:
                continue
            seq = amp[i, :, k].copy()
            if key >= 67 and key < 71 and k == 0:
                seq *= 1.33
            if key >= 67 and key < 71 and k == 2:
                seq *= 0.84
            if 350 < f < 580:
                seq *= 1.11
            if 1680 < f < 2410:
                seq *= 1.09
            if 3410 < f < 4500:
                seq *= 1.25
            if key >= 65 and 2400 < f < 2900:
                seq *= 0.85
            if key >= 65 and 1200 < f < 1500:
                seq *= 1.17
            if key <= 60 and 2700 < f < 5100:
                seq *= 1.29
            if 61 <= key <= 64 and f < 580:
                seq *= 1.14
            if 61 <= key <= 64 and 2000 < f < 3200:
                seq *= 0.89
            for j in range(5, len(seq)):
                seq[j] = min(seq[j], seq[j - 1] * 1.055)
            envelope = np.interp(q, KNOTS, seq) * np.exp(rng.normal(0, 0.072))
            if 2200 < f < 4500:
                envelope *= 1 + 0.24 * np.exp(-q / 0.0036)
            drift = np.interp(q, KNOTS, deviation[i, :, k])
            pitch = (drift + gliss + detune) * f
            angle = np.cumsum(pitch) * (2 * np.pi / SR)
            factor, offset = stroke.partial(q, k + 1, f, key)
            envelope *= factor
            angle += offset
            polarity = np.sin(np.pi * pick * (k + 1)) * np.sin(np.pi * 0.195 * (k + 1))
            angle += (
                direction
                + (np.pi if polarity < 0 else 0)
                - angle[min(onset, len(t) - 1)]
                + rng.normal(0, 0.51)
            )
            note += envelope * (
                np.sin(angle)
                + 0.196 * np.sin(angle + 2 * np.pi * q * (0.00345 * f) + rng.uniform(-np.pi, np.pi))
            )
        impact = excitation(t - arrival, key, velocity, hand)
        texture = (
            0.0042 * tone_noise(rng, len(t), 420, 4530, 5) * np.exp(-q / 0.180)
            + 0.0042 * tone_noise(rng, len(t), 1200, 4450, 4) * (0.42 + 0.58 * np.exp(-q / 0.15))
            + 0.0021 * tone_noise(rng, len(t), 3900, 8900, 4) * (0.19 + 0.81 * np.exp(-q / 0.076))
        )
        texture *= 0.58
        impact = stroke.contact(t, arrival, bridge[0], impact, tone_noise)
        burst = np.exp(-q / 0.005)
        out = (rise * (note * (1 + 0.23 * burst) + texture) + impact) * release * tail
        dry[t0 - before : t0 + after] *= 1 - 0.05 * np.exp(-np.abs(t - arrival) / 0.010)
        if i == 0:
            out *= 1 + 0.32 * burst + 0.42 * np.exp(-q / 0.022)
        dry[t0 - before : t0 + after] += out
    return dry


def room(dry, seed=9218):
    """Stereo amplifier, modulation and ambience from a 44.1 kHz mono DI, about -27 dBFS RMS."""
    rng = np.random.default_rng(seed)
    n = round(0.98 * SR)
    t = np.arange(n) / SR

    def spread():
        decay = np.exp(-t / 0.256) * np.clip((t - 0.056) / 0.13, 0, 1)
        ir = tone_noise(rng, n, 200, 3950, 2) * decay
        wet = signal.fftconvolve(dry, ir / np.linalg.norm(ir))[: len(dry)]
        return wet

    y = dry * 6.5
    dry = (np.tanh(y + 0.12) - np.tanh(0.12)) / 6.92 + 0.061 * dry
    dry = signal.sosfilt(signal.butter(2, 155, fs=SR, btype="high", output="sos"), dry)
    dry = signal.sosfilt(signal.butter(3, 5150, fs=SR, btype="low", output="sos"), dry)
    index = np.arange(len(dry))
    shift = (
        0.013
        + 0.0016 * np.cos(2 * np.pi * 0.39 * index / SR)
        + 0.00065 * np.sin(2 * np.pi * 0.83 * index / SR)
    )
    d = np.interp(index - SR * shift, index, dry, left=0)
    d2 = np.interp(
        index - SR * (0.056 + 0.0019 * np.sin(2 * np.pi * 0.29 * index / SR)), index, dry, left=0
    )
    dry = 0.956 * dry + 0.293 * d + 0.173 * d2
    mid = dry + 0.151 * spread()
    air = tone_noise(np.random.default_rng(seed + 1), len(dry), 6500, 12600, 4)
    rms = np.sqrt(np.clip(signal.lfilter([0.005], [1, -0.995], dry * dry), 0, None))
    mid += 0.0045 * rms * air
    side = 0.120 * spread() + 0.072 * d2
    return np.column_stack((mid + side, mid - side))
