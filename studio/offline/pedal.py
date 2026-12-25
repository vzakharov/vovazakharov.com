"""Alternate shell performance for the repeated riff. Leave the tom roll clear."""

import numpy as np
from scipy import signal

from .band import SR, hip, lop

TAU = np.pi * 2


def impact(t, rng, load, return_stroke):
    """The beater flexes in a different place on the head as the foot returns."""
    center = rng.uniform(0.94, 1.07)
    click = hip(lop(rng.normal(size=len(t)), 6370), 2480)
    leather = hip(lop(rng.normal(size=len(t)), 2440), 480)
    bend = 0.00155 * (1 - np.exp(-t / 0.009))
    q = TAU * center * (t + bend)
    slap = (
        np.cos(q * 344 + 0.6) + 0.67 * np.cos(q * 567) + 0.46 * np.cos(q * 893 + 2.01)
    )
    tip = 0.136 * click * np.exp(-t / 0.0065)
    tip += (0.111 * leather + 0.013 * slap) * np.exp(
        -t / (0.015 if return_stroke else 0.022)
    )
    top = 0.019 * np.sin(q * 181) + 0.010 * np.sin(q * 278 + 0.9)
    tip += top * np.exp(-t / rng.uniform(0.031, 0.048))
    # Sympathetic wire buzz. The quiet rattle bridges adjacent hits.
    wire = hip(lop(rng.normal(size=len(t)), 6200), 1620)
    tip += 0.014 * wire * (1 - np.exp(-t / 0.025)) * np.exp(-t / 0.08)
    # More wood on the open strokes, less stick when the beater is buried.
    ring = hip(lop(rng.normal(size=len(t)), 5450), 1800)
    tip += 0.10 * ring * np.exp(-abs(t - rng.uniform(0.003, 0.007)) / 0.0041)
    return tip * (1 - np.exp(-t / 0.0014)) * load


def short_impact(t, rng, load, return_stroke):
    """Shorter wood contact with less pitched sound from the head."""
    attack = impact(t, rng, load, return_stroke)
    upper = hip(attack, 2030)
    load = load**0.6 * rng.uniform(0.91, 1.08)
    body = lop(attack, 1220)
    x = 0.56 * attack + 0.34 * upper - 0.27 * body
    x *= np.exp(-t / 0.033)
    scrape = hip(lop(rng.standard_normal(len(t)), 8600), 2800)
    x += 0.063 * scrape * load * np.exp(-abs(t - rng.uniform(0.003, 0.007)) / 0.0046)
    return x


def rim(t, rng, load):
    """A slanted stroke catches the rim before the lower head moves."""
    delay = rng.uniform(0.0018, 0.0045)
    u = np.maximum(0, t - delay)
    stem = hip(lop(rng.standard_normal(len(t)), 4600), 680)
    p = TAU * (t + 0.0025 * (1 - np.exp(-t / 0.028))) * rng.uniform(0.96, 1.04)
    click = (0.085 * stem + 0.048 * np.sin(p * 728) + 0.059 * np.sin(p * 465)) * np.exp(
        -t / 0.014
    )
    click += 0.033 * np.sin(269 * p + 1.12) * np.exp(-t / 0.051)
    shell = np.sin(185 * p) * 0.051 + np.sin(331 * p) * 0.028
    click += shell * np.exp(-t / rng.uniform(0.058, 0.093))
    wires = hip(lop(rng.standard_normal(len(t)), 7550), 1350)
    rattle = 0.68 + 0.32 * np.sin(p * 182 + 1.31)
    click += 0.045 * wires * (1 - np.exp(-u / 0.004)) * rattle * np.exp(-u / 0.09)
    return click * load * (1 - np.exp(-t / 0.00084))


def shells(wet, notes, origin=0, *, tight=False):
    """Play the doubles as a lighter pickup and a firmer landing on the kick."""
    start = max(0, round((31.1 - origin) * SR))
    stop = min(len(wet), round((62.83 - origin) * SR))
    if stop - start <= 12 or not wet[start:stop].any():
        return wet
    frame = wet[start:stop]
    low = signal.sosfiltfilt(signal.butter(3, 205, fs=SR, output="sos"), frame, axis=0)
    fizz = signal.sosfiltfilt(
        signal.butter(3, 7350, btype="high", fs=SR, output="sos"), frame, axis=0
    )
    mid = frame - low - fizz
    y = np.zeros_like(frame)
    strike = short_impact if tight else impact
    rows = [(a, k) for a, _, k, _ in notes if k in (36, 38) and 31.32 < a < 62.46]
    for i, (a, k) in enumerate(rows):
        if 46.25 < a < 47.01 or 60.5 < a < 61.10:
            continue
        rng = np.random.default_rng(10892 + round(1000 * a))
        prev = rows[i - 1] if i else None
        after = rows[i + 1] if i + 1 < len(rows) else None
        kick = k == 36
        double = bool(kick and prev and prev[1] == 36 and a - prev[0] < 0.215)
        pickup = bool(kick and after and after[1] == 36 and after[0] - a < 0.215)
        beat = (a - 31.388) / 0.977778
        anchor = abs(beat - round(beat)) < 0.035
        aim = 1.11 if anchor else 0.79 if pickup else 1.03 if double else 0.93
        level = aim * rng.uniform(0.92, 1.07)
        pos = round((a - origin) * SR) - start
        count = round(SR * (0.31 if kick else 0.46))
        if pos + count < 0 or pos >= len(y):
            continue
        n = round(0.005 * SR)
        t = np.arange(count) / SR
        body = strike(t, rng, level, double) if kick else rim(t, rng, level)
        material = np.pad(body, (n, 0))
        u = np.arange(-n, count) / SR
        gate = np.interp(
            u, [-0.005, 0, 0.020, 0.073, 0.131, 0.155], [0, 1, 1, 0.92, 0.16, 0]
        )
        if kick:
            lf = level - 1
            body_gain = 0.97 * level - 1
            hf = -0.59
        else:
            lf = 0.02 if anchor else -0.07
            body_gain = -0.10
            hf = -0.14
        j = pos - n
        f = slice(max(j, 0), min(pos + count, len(y)))
        h = slice(max(-j, 0), min(count + n, len(y) - j))
        y[f] += material[h, None]
        y[f] += gate[h, None] * (lf * low[f] + body_gain * mid[f] + hf * fizz[f])
    out = wet.copy()
    if tight:
        # Keep the low end steady across the alternating beater strokes.
        y -= 0.53 * lop(y, 175, 3)
    out[start:stop] += y
    return out
