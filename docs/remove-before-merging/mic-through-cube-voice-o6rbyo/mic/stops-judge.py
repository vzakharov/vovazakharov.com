"""How often p, t and k can be told apart, as said and in the cube's voice: `stops-judge.py <dir>`.

Two judges. `nearest` compares the 120 ms round the release with every other
one of the same vowel from another take. `letters`, for the Russian row, asks a
speech recognizer which of the three spellings fits best.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, "src/kernel/scripts")
D = Path(sys.argv[1])
SLOT = 1.2


def bands(x, rate):
    n = int(0.016 * rate)
    hop = int(0.004 * rate)
    edges = np.geomspace(150, 7000, 25)
    f = np.fft.rfftfreq(1024, 1 / rate)
    w = np.stack([(f >= a) & (f < b) if ((f >= a) & (f < b)).any() else np.abs(f - (a + b) / 2) == np.abs(f - (a + b) / 2).min() for a, b in zip(edges, edges[1:])]).astype(float)
    w /= w.sum(1, keepdims=True)
    fr = np.stack([x[i : i + n] * np.hanning(n) for i in range(0, len(x) - n, hop)])
    return 10 * np.log10(np.abs(np.fft.rfft(fr, 1024)) ** 2 @ w.T + 1e-7)


def judged(name, version, rate, items):
    x = np.fromfile(D / f"{name}{version}.f32", np.float32).astype(float)
    x /= np.sqrt(np.mean(x**2)) * 10
    said = np.fromfile(D / f"{name}.f32", np.float32).astype(float)
    feats, slots = [], []
    for i in range(len(items)):
        # Where the stop is comes from the recording, so all versions are cut alike.
        s = said[int(i * SLOT * 16000) : int((i + 1) * SLOT * 16000)]
        e = np.sqrt(np.convolve(s**2, np.ones(160) / 160, "same"))[::16]
        on = np.flatnonzero(e > 0.15 * e.max())
        lo, hi = on[0] + 40, on[-1] - 60
        shut = lo + int(np.argmin(np.convolve(e, np.ones(20) / 20, "same")[lo:hi]))
        opens = shut + int(np.argmax(e[shut:] > 0.12 * e.max()))
        t0 = i * SLOT + opens / 1000
        a = int((t0 - 0.05) * rate)
        b = bands(x[a : a + int(0.14 * rate)], rate)
        feats.append(b)
        slots.append(x[int(i * SLOT * rate) : int((i + 1) * SLOT * rate)])
    n = min(len(f) for f in feats)
    F = np.stack([np.maximum(f[:n], f.max() - 45) for f in feats])
    vowel = np.array([it["vowel"] for it in items])
    stop = np.array([it["stop"] for it in items])
    take = np.arange(len(items)) // (len(set(vowel)) * 3)
    grid = np.zeros((3, 3), int)
    for i in range(len(items)):
        far = np.array([min(np.sqrt(np.mean((F[i, 6 + 0 : n - 6] - F[j, 6 + d : n - 6 + d]) ** 2)) for d in range(-6, 7, 2)) if take[j] != take[i] and vowel[j] == vowel[i] else np.inf for j in range(len(items))])
        near = np.argsort(far)[:3]
        votes = np.bincount(stop[near], weights=1 / far[near], minlength=3)
        grid[stop[i], votes.argmax()] += 1
    return grid, slots


def letters(slots, rate, items):
    from lib.ears import frames

    x = np.concatenate(slots)
    if rate != 16000:
        # Three samples of the cube's become two: cut above 8 kHz, then read between.
        f = np.fft.rfft(x)
        x = np.fft.irfft(f[: len(x) // 3 + 1], len(x) // 3 * 2) * 2 / 3
    probs, step, vocab = frames(x.astype(np.float32))
    blank = vocab["<blk>"]

    def fits(lp, spelled):
        ext = [blank]
        for c in spelled:
            ext += [vocab[c], blank]
        a = np.full(len(ext), -np.inf)
        a[0], a[1] = lp[0, blank], lp[0, ext[1]]
        for t in range(1, len(lp)):
            b = a.copy()
            b[1:] = np.logaddexp(b[1:], a[:-1])
            for k in range(3, len(ext), 2):
                if ext[k] != ext[k - 2]:
                    b[k] = np.logaddexp(b[k], a[k - 2])
            a = b + lp[t, ext]
        return np.logaddexp(a[-1], a[-2])

    grid = np.zeros((3, 3), int)
    for i, it in enumerate(items):
        lp = probs[round(i * SLOT / step) : round((i + 1) * SLOT / step)]
        v = it["vowel"]
        grid[it["stop"], int(np.argmax([fits(lp, v + c + v) for c in "птк"]))] += 1
    return grid


for name in sys.argv[2:]:
    items = json.loads((D / f"{name}.json").read_text())
    for version, rate in (("", 16000), ("-numbers", 24000), ("-signs", 24000)):
        grid, slots = judged(name, version, rate, items)
        line = f"{name} {version or '-said':9} nearest {np.trace(grid) / grid.sum():.0%} {grid.tolist()}"
        if name == "ru":
            g = letters(slots, rate, items)
            line += f"   letters {np.trace(g) / g.sum():.0%} {g.tolist()}"
        print(line, flush=True)
    W = json.loads((D / f"{name}-written.json").read_text())
    after = [{}, {}, {}]
    for i, it in enumerate(items):
        own = [s for s in W["signs"] if i * 120 + 8 <= s["at"] < (i + 1) * 120 - 8]
        while own and own[0]["sign"] == 0:
            own = own[1:]
        for a, b in zip(own, own[1:]):
            if a["sign"] == 0 and a["long"] < 30:
                key = W["names"][b["sign"]]
                key = key if key in ("h", "sh", "s", "zh", "z", "m", "n") else "straight to a mouth"
                after[it["stop"]][key] = after[it["stop"]].get(key, 0) + 1
                break
        else:
            after[it["stop"]]["no wall"] = after[it["stop"]].get("no wall", 0) + 1
    print(name, "what follows the wall:", dict(zip("ptk", after)))
