"""Mode A, second try: the mouth shape by lookup rather than by tracking.

Every shape the cube's mouth can take has a known spectrum. Each frame of the
mic takes the shapes that sound nearest it, and a short-sighted path through
them, looking 50 ms ahead, keeps the mouth from teleporting.
"""

import sys

import numpy as np
from scipy.signal import resample_poly

import analyse as an

RATE = an.SYNTH_RATE
EDGES = np.concatenate([np.arange(100, 1000, 100), np.geomspace(1000, 5000, 19)])
WEIGHT = np.where(EDGES[:-1] < 3200, 1.0, 0.35)


def resonance(hertz, width, at):
    """What one of the synth's resonators does to a tone at `at`, in dB."""
    c = -np.exp(-2 * np.pi * width / RATE)
    b = 2 * np.exp(-np.pi * width / RATE) * np.cos(2 * np.pi * hertz / RATE)
    z = np.exp(-2j * np.pi * at / RATE)
    return 20 * np.log10(np.abs((1 - b - c) / (1 - b * z - c * z**2)))


def bands(x, rate, count, seconds=0.032):
    _, spec, hertz = an.band_rms(x, rate, count, 60, 5000, seconds)
    power = np.stack(
        [spec[:, (hertz >= lo - 20) & (hertz < hi + 20)].mean(1) for lo, hi in zip(EDGES[:-1], EDGES[1:])], 1
    )
    return 10 * np.log10(power + 1e-10)


DAMPS = (1.0, 3.0, 10.0)
DEEP = 28.0


def shapes():
    f1, f2, f3 = np.geomspace(230, 950, 20), np.geomspace(650, 2600, 28), np.geomspace(1700, 3300, 12)
    grid = np.array([(a, b, c, d) for a in f1 for b in f2 for c in f3 for d in DAMPS if b > 1.25 * a and c > 1.12 * b and (d == 1 or a < 420)])
    mid = np.sqrt(EDGES[:-1] * EDGES[1:])
    # Averaged over each band, not read at its middle: a peak may sit between.
    at = np.stack([np.linspace(lo, hi, 7) for lo, hi in zip(EDGES[:-1], EDGES[1:])])
    first = {v: resonance(v, 70, at) for v in f1}
    second = {(v, d): resonance(v, 100 * d, at) for v in f2 for d in DAMPS}
    third = {(v, d): resonance(v, 150 * d, at) for v in f3 for d in DAMPS}
    whole = np.stack([first[a] + second[b, d] + third[c, d] for a, b, c, d in grid])
    return grid, 10 * np.log10((10 ** (whole / 10)).mean(2)), mid


def source_spectrum():
    """The folds and the two fixed resonances, heard once through a known shape."""
    count = 200
    one, none = np.ones(count), np.zeros(count)
    curves = dict(f1=500 * one, f2=1500 * one, f3=2500 * one, damp=one, voicing=one, breath=none, hiss=none,
                  crackle=none, hissCentre=4000 * one, hissWidth=2000 * one, semitones=none)
    an.write_track(an.SCRATCH / "tone.json", curves, 0.02)
    an.render([dict(out=str(an.SCRATCH / "tone.f32"), raw=True, who=an.FLAT, curves=str(an.SCRATCH / "tone.json"))])
    y = np.fromfile(an.SCRATCH / "tone.f32", np.float32).astype(float)
    heard = bands(resample_poly(y, 2, 3), 16_000, count)[20:-20].mean(0)
    at = np.stack([np.linspace(lo, hi, 7) for lo, hi in zip(EDGES[:-1], EDGES[1:])])
    known = sum(resonance(f, w, at) for f, w in ((500, 70), (1500, 100), (2500, 150)))
    return heard - 10 * np.log10((10 ** (known / 10)).mean(1))


def shaped(a, stiff=60.0, ahead=5, equalise=True):
    count = a["count"]
    grid, model, mid = shapes()
    model = model + source_spectrum()
    seen = bands(a["x"], a["rate"], count)
    w = WEIGHT / WEIGHT.sum()
    level = lambda s: s - s.max(1, keepdims=True)
    model = level(model)
    # Past so far under the loudest band, how quiet it is no longer matters.
    centred = np.maximum(model, -DEEP)
    centred = centred - (centred @ w)[:, None]
    voiced = a["voiced"]
    room = np.zeros(len(w))
    for _ in range(3 if equalise else 1):
        now = np.maximum(level(seen - room), -DEEP)
        now = now - (now @ w)[:, None]
        dist = ((now**2) @ w)[:, None] + ((centred**2) @ w)[None] - 2 * (now * w) @ centred.T
        best = np.argmin(dist, 1)
        left = (now - centred[best])[voiced].mean(0)
        # The microphone and the room lean on the spectrum too, but smoothly.
        fit = np.polyfit(np.log(mid), left, 2, w=np.sqrt(w))
        if equalise:
            room = room + np.polyval(fit, np.log(mid))
    print("mean miss while voiced, dB:", round(float(np.sqrt(np.min(dist, 1)[voiced]).mean()), 1), "room", room.round(0)[::5])
    # The best shape in each corner of the mouth, so the path has real choices.
    cell = np.digitize(grid[:, 0], [320, 420, 550, 700]) * 6 + np.digitize(grid[:, 1], [900, 1200, 1500, 1800, 2150])
    cell = cell * 2 + (grid[:, 3] > 1)
    members = [np.where(cell == c)[0] for c in np.unique(cell)]
    options = np.stack([m[np.argmin(dist[:, m], 1)] for m in members], 1)
    miss = np.take_along_axis(dist, options, 1)
    logs = np.log(grid)
    steps, costs = [], miss[0]
    for t in range(count):
        if t:
            jump = np.abs(logs[options[t]][:, None] - logs[options[t - 1]][None]) @ np.array([1.0, 1.2, 0.6, 0.15])
            total = costs[None] + stiff * jump * (1.0 if voiced[t] and voiced[t - 1] else 0.25)
            back = np.argmin(total, 1)
            costs = total[np.arange(len(back)), back] + miss[t] * (1.0 if voiced[t] else 0.1)
            costs = costs - costs.min()
        else:
            back = np.zeros(options.shape[1], int)
        steps.append((back, costs))
    form = np.zeros((count, 4))
    for t in range(count):
        end = min(count - 1, t + ahead)
        at = int(np.argmin(steps[end][1]))
        for s in range(end, t, -1):
            at = steps[s][0][at]
        form[t] = grid[options[t, at]]
    return an.smooth(form, 3)


if __name__ == "__main__":
    name, *stiffs = sys.argv[1:]
    a = an.analyse(an.SCRATCH / "in" / f"{name}.wav")
    print("voiced", a["voiced"].mean().round(2), "median pitch", a["median"].round())
    an.write_track(an.SCRATCH / f"{name}-lpc.json", an.curves_of(a, 0.01), 0.01)
    for stiff in stiffs:
        form = shaped(a, float(stiff))
        a["form"], a["damp"] = form[:, :3], form[:, 3]
        print("medians", np.median(a["form"][a["voiced"]], 0).round(), "spread", a["form"][a["voiced"]].std(0).round())
        an.write_track(an.SCRATCH / f"{name}-s{stiff}.json", an.curves_of(a, 0.01), 0.01)
