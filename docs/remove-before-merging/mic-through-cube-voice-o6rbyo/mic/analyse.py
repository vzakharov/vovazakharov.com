"""A mic's worth of speech as the eleven curves the cube's mouth is steered by.

Only what a browser could do live: windows of 25-40 ms, a resonance tracker
that looks 50 ms ahead, nothing that needs the whole recording but the median
pitch (which a live version would learn in the first seconds).
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfiltfilt

SCRATCH = Path("/tmp/claude-0/s/233858509174/scratchpad/mic")
ROOT = Path("/home/user/vovazakharov.com")
HOP = 0.010
SYNTH_RATE = 24_000


def load(path):
    rate, x = wavfile.read(path)
    x = x.astype(float) / 32768
    return rate, x / np.max(np.abs(x))


def frames(x, rate, seconds, count):
    """Windows of `seconds` centred on every hop."""
    n = int(seconds * rate)
    padded = np.pad(x, (n // 2, n))
    return np.stack([padded[int(i * HOP * rate) :][:n] for i in range(count)])


def pitch(x, rate, count):
    """Hertz and how periodic it is, by normalised autocorrelation."""
    low = sosfiltfilt(butter(4, 900, fs=rate, output="sos"), x)
    win = frames(low, rate, 0.04, count)
    win = (win - win.mean(1, keepdims=True)) * np.hanning(win.shape[1])
    size = 4096
    ac = np.fft.irfft(np.abs(np.fft.rfft(win, size)) ** 2)[:, : win.shape[1]]
    w = np.hanning(win.shape[1])
    wac = np.fft.irfft(np.abs(np.fft.rfft(w, size)) ** 2)[: win.shape[1]]
    ac = ac / (ac[:, :1] + 1e-9) / (wac / wac[0] + 1e-3)
    lo, hi = int(rate / 280), int(rate / 65)
    lags = np.arange(lo, hi)
    # Short lags win ties, or every voice drops an octave.
    score = ac[:, lo:hi] - 0.08 * np.log2(lags / lo)
    best = lags[np.argmax(score, 1)]
    return rate / best, ac[np.arange(count), best]


def burg(windows, order):
    """LPC by Burg's method, every window at once: steadier on short windows."""
    f, b = windows[:, 1:].copy(), windows[:, :-1].copy()
    a = np.ones((len(windows), 1))
    for _ in range(order):
        k = -2 * (f * b).sum(1) / ((f * f + b * b).sum(1) + 1e-12)
        grown = np.pad(a, ((0, 0), (0, 1)))
        a = grown + k[:, None] * grown[:, ::-1]
        f, b = (f + k[:, None] * b)[:, 1:], (b + k[:, None] * f)[:, :-1]
    return a


NEUTRAL = np.array([500.0, 1500.0, 2500.0])
REACH = ((180, 1000), (600, 2700), (1500, 3800))
MISSED = 1.2


def formants(x, rate, count, ahead=5, order=10, seconds=0.05, stiff=1.5, leans=(0.4, 0.4, 1.0), missed=2.5):
    """Three resonances a frame: the cheapest path through LPC's candidates,
    where any resonance may go missing for a while and is then held."""
    ten = resample_poly(x, 10_000, rate)
    ten = np.append(ten[0], ten[1:] - 0.97 * ten[:-1])
    at = np.linspace(-1, 1, int(seconds * 10_000))
    win = frames(ten, 10_000, seconds, count) * (np.exp(-12 * at**2) - np.exp(-12))
    options = []
    for a in burg(win, order):
        roots = np.roots(a)
        roots = roots[np.imag(roots) > 0]
        hertz = np.angle(roots) * 10_000 / (2 * np.pi)
        width = -np.log(np.abs(roots) + 1e-9) * 10_000 / np.pi
        cand = [(h, w) for h, w in sorted(zip(hertz, width)) if w < 900 and h > 180]
        per = [[(h, w) for h, w in cand if lo < h < hi] + [(np.nan, 0)] for lo, hi in REACH]
        picks = []
        for f1 in per[0]:
            for f2 in per[1]:
                for f3 in per[2]:
                    known = [p[0] for p in (f1, f2, f3) if p[0] == p[0]]
                    if known != sorted(set(known)):
                        continue
                    cost = sum(missed if p[0] != p[0] else p[1] / 700 for p in (f1, f2, f3))
                    picks.append(((f1[0], f2[0], f3[0]), cost))
        options.append(picks)
    steps, prior, costs = [], NEUTRAL[None], np.zeros(1)
    for picks in options:
        f = np.array([p[0] for p in picks])
        own = np.array([p[1] for p in picks])
        lean = np.nan_to_num(np.abs(np.log(f / NEUTRAL))) @ np.array(leans)
        jump = np.nan_to_num(np.abs(np.log(f[:, None] / prior[None]))).sum(2) * stiff
        total = costs[None] + jump
        back = np.argmin(total, 1)
        costs = own + lean + total[np.arange(len(picks)), back]
        costs -= costs.min()
        # A missed resonance stays where the path had it.
        prior = np.where(np.isnan(f), prior[back], f)
        steps.append((prior, back, costs))
    track = np.zeros((count, 3))
    for t in range(count):
        end = min(count - 1, t + ahead)
        best = int(np.argmin(steps[end][2]))
        for s in range(end, t, -1):
            best = steps[s][1][best]
        track[t] = steps[t][0][best]
    return track, None


def smooth(x, n):
    pad = n // 2
    grown = np.pad(x, [(pad, pad)] + [(0, 0)] * (x.ndim - 1), mode="edge")
    return np.stack([np.median(grown[i : i + n], 0) for i in range(len(x))])


def band_rms(x, rate, count, low, high, seconds=0.016):
    spec = np.abs(np.fft.rfft(frames(x, rate, seconds, count) * np.hanning(int(seconds * rate)), 1024)) ** 2
    hertz = np.fft.rfftfreq(1024, 1 / rate)
    spec = np.clip(spec - 1.5 * np.percentile(spec, 15, axis=0), 0.02 * spec, None)
    keep = (hertz >= low) & (hertz < high)
    return np.sqrt(spec[:, keep].sum(1) / int(seconds * rate) / 512), spec, hertz


def render(jobs):
    path = SCRATCH / "jobs.json"
    path.write_text(json.dumps(jobs))
    subprocess.run(
        ["node", "--import", "tsx", "tmp/mic/render.ts", str(path)], cwd=ROOT, check=True
    )


def sent(curve, step, low, high):
    """`curve` as it survives the wire: one byte every `step` seconds, then drawn through."""
    every = round(step / HOP)
    coarse = np.round((np.clip(curve[::every], low, high) - low) / (high - low) * 255) / 255 * (high - low) + low
    ticks = int(len(curve) * HOP * 1000)
    return np.interp(np.arange(ticks) / 1000, np.arange(len(coarse)) * step, coarse)


def write_track(path, curves, step):
    ranges = {
        "f1": (150, 1100), "f2": (500, 2800), "f3": (1400, 3800), "semitones": (-18, 18),
        "hissCentre": (500, 8000), "hissWidth": (300, 6000), "damp": (1, 14),
    }
    out = {}
    for name, curve in curves.items():
        if name in ranges:
            out[name] = sent(curve, step, *ranges[name])
        else:
            # Loudness goes over the wire on a square-root scale.
            top = 4
            out[name] = sent(np.sqrt(np.clip(curve, 0, top)), step, 0, np.sqrt(top)) ** 2
    ticks = len(next(iter(out.values())))
    path.write_text(json.dumps({"ticks": ticks, "curves": {k: np.round(v, 4).tolist() for k, v in out.items()}}))


FLAT = {"floor": 7, "seed": 1, "kind": "man", "over": {"hertz": 115, "tract": 1, "airy": 0.1, "unsteady": 0.3, "source": "throat"}}


def analyse(path):
    rate, x = load(path)
    count = int(len(x) / rate / HOP)
    f0, periodic = pitch(x, rate, count)
    form, _ = formants(x, rate, count)
    whole, spec, hertz = band_rms(x, rate, count, 60, 8000)
    low, _, _ = band_rms(x, rate, count, 60, 1000)
    high, _, _ = band_rms(x, rate, count, 3500, 8000)
    floor = np.percentile(whole, 95) * 0.03
    loud = whole > floor
    voiced = (periodic > 0.5) & loud & (low > 0.35 * high)
    voiced = smooth(voiced.astype(float), 5) > 0.5
    median = np.median(f0[voiced])
    semis = 12 * np.log2(f0 / median)
    # Pitch only where there is one; between, a straight line.
    at = np.arange(count)
    semis = np.interp(at, at[voiced], smooth(semis[voiced], 5))
    form = smooth(form, 3)
    # Where the hiss sits: the middle and the spread of what is above 1 kHz.
    up = hertz > 1000
    power = spec[:, up] + 1e-12
    centre = (power * hertz[up]).sum(1) / power.sum(1)
    spread = np.sqrt((power * (hertz[up] - centre[:, None]) ** 2).sum(1) / power.sum(1))
    return dict(rate=rate, x=x, count=count, f0=f0, periodic=periodic, form=form, whole=whole, low=low,
                high=high, loud=loud, voiced=voiced, semis=semis, median=median, centre=smooth(centre, 3),
                spread=smooth(np.clip(2.5 * spread, 500, 5000), 3))


def curves_of(a, step):
    """Levels by synthesis: play each source at 1, see how loud it is, scale."""
    count = a["count"]
    one, none = np.ones(count), np.zeros(count)
    base = dict(f1=a["form"][:, 0], f2=a["form"][:, 1], f3=a["form"][:, 2], damp=a.get("damp", one), voicing=none,
                breath=none, hiss=none, crackle=none, hissCentre=a["centre"], hissWidth=a["spread"],
                semitones=a["semis"])
    jobs = []
    for name in ("voicing", "hiss"):
        write_track(SCRATCH / f"unit-{name}.json", {**base, name: one}, step)
        jobs.append(dict(out=str(SCRATCH / f"unit-{name}.f32"), raw=True, who=FLAT, curves=str(SCRATCH / f"unit-{name}.json")))
    render(jobs)
    unit = {}
    for name in ("voicing", "hiss"):
        y = np.fromfile(SCRATCH / f"unit-{name}.f32", np.float32).astype(float)
        unit[name] = resample_poly(np.append(y, np.zeros(SYNTH_RATE)), 2, 3)
    said_low, _, _ = band_rms(a["x"], 16_000, count, 60, 3500)
    unit_low, _, _ = band_rms(unit["voicing"], 16_000, count, 60, 3500)
    voicing = np.where(a["voiced"], said_low / (unit_low + 1e-6), 0)
    unit_high, _, _ = band_rms(unit["voicing"], 16_000, count, 3500, 8000)
    said_noise, _, _ = band_rms(a["x"], 16_000, count, 1000, 8000)
    unit_noise, _, _ = band_rms(unit["hiss"], 16_000, count, 1000, 8000)
    left = np.sqrt(np.clip(a["high"] ** 2 - (voicing * unit_high) ** 2, 0, None))
    hiss = np.where(a["voiced"], np.where(left > 0.5 * a["low"], left, 0.3 * left), said_noise) / (unit_noise + 1e-6)
    hiss = np.where(a["loud"], hiss, 0)
    scale = 1 / np.percentile(voicing[a["voiced"]], 95)
    return {**base, "voicing": voicing * scale, "hiss": hiss * scale}


if __name__ == "__main__":
    a = analyse(sys.argv[1])
    print("frames", a["count"], "voiced", round(a["voiced"].mean(), 2), "median pitch", round(a["median"], 1))
    print("formant medians while voiced", np.median(a["form"][a["voiced"]], 0).round())
    for step in (0.01, 0.02):
        write_track(SCRATCH / f"curves-{int(step * 1000)}.json", curves_of(a, step), step)
