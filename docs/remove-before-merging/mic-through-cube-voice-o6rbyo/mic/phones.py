"""Mode B: the mic as the cube's own forty sounds, each with the speaker's pitch,
length and loudness. Heard twice: by a neural net, and by plain rules."""

import json
import subprocess
import sys

import numpy as np

import analyse as an
import lookup

BEAT = 0.45
FRAME = 0.02

VOWELS = {
    "a": "aa", "aː": "aa", "ɑ": "aa", "ɑː": "aa", "æ": "ae", "ɐ": "ah", "ʌ": "ah", "ə": "ax", "i": "iy", "iː": "iy",
    "y": "ih", "yː": "ih", "ɨ": "ih", "ᵻ": "ih", "ɪ": "ih", "e": "eh", "eː": "eh", "ɛ": "eh", "ɛː": "eh", "o": "ao", "oː": "ao",
    "ɔ": "ao", "ɔː": "ao", "u": "uw", "uː": "uw", "ʉ": "uw", "ʊ": "uh", "aɪ": "ay", "eɪ": "ey", "oʊ": "ow", "aʊ": "aw",
    "ɔɪ": "oy", "ɚ": "er", "ɜː": "er", "œ": "eh", "ø": "eh",
}
CONSONANTS = {
    "n": "n", "m": "m", "ŋ": "ng", "ɲ": "n y", "p": "p", "b": "b", "t": "t", "d": "d", "k": "k", "ɡ": "g", "q": "k",
    "f": "f", "v": "v", "β": "v", "ʋ": "v", "w": "w", "s": "s", "z": "z", "ʃ": "sh", "ɕ": "sh", "ʂ": "sh", "s.": "sh",
    "ʒ": "zh", "ʐ": "zh", "ʑ": "zh", "x": "hh", "χ": "hh", "h": "hh", "ç": "hh", "ɣ": "g", "θ": "th", "ð": "dh",
    "l": "l", "ʎ": "l y", "ɭ": "l", "r": "r", "ɾ": "r", "ɹ": "r", "ʁ": "r", "j": "y", "ts": "t s", "ts.": "t s",
    "tʃ": "ch", "tɕ": "ch", "dʒ": "jh", "dʑ": "jh", "c": "k y", "ɟ": "g y",
}


def arpabet(token):
    if token in VOWELS:
        return [VOWELS[token]]
    if token in CONSONANTS:
        return CONSONANTS[token].split()
    if token.endswith("ʲ") and token[:-1] in CONSONANTS:
        return [*CONSONANTS[token[:-1]].split(), "y"]
    return []


def by_net(name, a):
    """The net's sounds as `(phone, from, to)`, each reaching halfway to its neighbours."""
    logits = np.load(an.SCRATCH / f"{name}-logits.npy")
    vocab = {i: t for t, i in json.loads((an.SCRATCH / "models/xlsr/vocab.json").read_text()).items()}
    ids = logits.argmax(1)
    hop = a["count"] * an.HOP / len(ids)
    spikes, prev = [], -1
    for f, i in enumerate(ids):
        if i != prev and (known := arpabet(vocab[i])):
            spikes.append((f * hop, known))
        elif i == prev and spikes and arpabet(vocab[i]):
            pass
        prev = i
    out = []
    for n, (at, known) in enumerate(spikes):
        reach = 0.16 if known[0] in VOWELS.values() else 0.09
        lo = max(at - reach, (spikes[n - 1][0] + at) / 2 if n else at - reach)
        hi = min(at + reach, (spikes[n + 1][0] + at) / 2 if n + 1 < len(spikes) else at + reach)
        each = (hi - lo) / len(known)
        out += [(p, lo + k * each, lo + (k + 1) * each) for k, p in enumerate(known)]
    return out


def specs():
    code = "import {SPECS} from '@/sound/shared/speech/index.test-only'; console.log(JSON.stringify(SPECS))"
    path = an.ROOT / "tmp/mic/specs.ts"
    path.write_text(code)
    return json.loads(subprocess.run(["node", "--import", "tsx", str(path)], cwd=an.ROOT, check=True, capture_output=True).stdout)


def by_rule(a):
    """No net: each moment is whichever sound of the table its curves sit nearest."""
    table = specs()
    steady = [p for p, s in table.items() if s["manner"] in ("vowel", "approximant", "nasal") and "glide" not in s]
    where = np.log(np.array([table[p]["formants"] for p in steady], float))
    nasal = np.array([table[p]["manner"] == "nasal" for p in steady])
    # The speaker's mouth stretched onto the table's: their closed and open ends on its own.
    ends = np.log([[280, 850, 2200], [700, 2200, 2900]])
    own = np.percentile(np.log(a["form"][a["voiced"]]), [10, 90], axis=0)
    form = ends[0] + (np.log(a["form"]) - own[0]) * (ends[1] - ends[0]) / (own[1] - own[0])
    damp = a["damp"]
    far = (np.abs(form[:, None] - where[None]) * [1.0, 1.4, 0.5]).sum(2) + 0.5 * (nasal[None] != (damp > 2)[:, None])
    voiced = a["voiced"]
    loud = voiced | (a["whole"] > 0.07 * np.percentile(a["whole"], 95))
    names = [*steady, "z", "zh", "s", "sh", "f", "hh", "-"]
    cost = np.full((a["count"], len(names)), 9.0)
    cost[:, : len(steady)] = np.where(voiced[:, None], far, 9)
    ratio, centre = a["high"] / (a["low"] + 1e-6), a["centre"]
    hissing = {"s": centre > 4800, "sh": (centre > 2600) & (centre <= 4800), "hh": centre <= 2600}
    for name, holds in hissing.items():
        cost[:, names.index(name)] = np.where(loud & ~voiced, np.where(holds, 0.4 if name == "hh" else 0, 0.8), 9)
    cost[:, names.index("z")] = np.where(voiced & (ratio > 0.5) & (centre > 4300), 0, 9)
    cost[:, names.index("zh")] = np.where(voiced & (ratio > 0.5) & (centre <= 4300), 0, 9)
    cost[:, names.index("-")] = np.where(loud, 9, 0)
    # Staying with a sound is free and changing it is not, or it would stutter.
    change, total, backs = 1.3, cost[0], []
    for row in cost[1:]:
        best = int(np.argmin(total))
        stay = total <= total[best] + change
        backs.append(np.where(stay, np.arange(len(names)), best))
        total = np.where(stay, total, total[best] + change) + row
    path = [int(np.argmin(total))]
    for back in reversed(backs):
        path.append(int(back[path[-1]]))
    path = path[::-1]
    runs, start = [], 0
    for t in range(1, len(path) + 1):
        if t == len(path) or path[t] != path[start]:
            runs.append([names[path[start]], start * an.HOP, t * an.HOP])
            start = t
    out = []
    for n, (p, lo, hi) in enumerate(runs):
        if p == "-":
            continue
        gap = lo - (runs[n - 1][1] if n and runs[n - 1][0] == "-" else lo)
        after = runs[n + 1][0] if n + 1 < len(runs) else "-"
        # A short hiss out of a short silence is a stop letting go.
        if p in ("s", "sh", "hh") and hi - lo < 0.06 and gap > 0:
            out.append(({"s": "t", "sh": "t", "hh": "k"}[p], lo - min(gap, 0.06), hi))
        elif 0 < gap < 0.13 and p in steady and after != p:
            out += [("d" if a["form"][int(lo / an.HOP), 1] > 1300 else "b", lo - gap, lo), (p, lo, hi)]
        else:
            out.append((p, lo, hi))
    return [(p, lo, hi) for p, lo, hi in out if hi - lo > 0.025]


RELEASE = {"p": 0.052, "t": 0.052, "k": 0.052, "b": 0.008, "d": 0.008, "g": 0.008, "ch": 0.075, "jh": 0.055}


def uttered(sounds, a):
    """The sounds as the cube takes them, in groups with silence between."""
    loudest = np.percentile(a["whole"], 95)
    at = lambda s, curve: float(curve[min(a["count"] - 1, max(0, int(s / an.HOP)))])
    groups, group, clock = [], [], 0.0
    for p, lo, hi in sounds:
        if lo - clock > 0.06:
            if group:
                groups.append(group)
            groups.append([{"phone": "pau", "beats": (lo - clock) / BEAT}])
            group = []
        else:
            lo = clock
        held = max(0.02, hi - lo - RELEASE.get(p, 0))
        clock = lo + held + RELEASE.get(p, 0)
        mean = a["whole"][int(lo / an.HOP) : int(hi / an.HOP) + 1].max(initial=0) / loudest
        group.append({
            "phone": p, "beats": round(held / BEAT, 4), "loud": round(float(np.clip(mean**0.5, 0.35, 1.2)), 3),
            "note": round(at(lo, a["semis"]), 2), "slide": round(at(hi, a["semis"]), 2),
        })
    return [*groups, group]


if __name__ == "__main__":
    for name in sys.argv[1:]:
        a = an.analyse(an.SCRATCH / "in" / f"{name}.wav")
        form = lookup.shaped(a, 8)
        a["form"], a["damp"] = form[:, :3], form[:, 3]
        for how, sounds in (("net", by_net(name, a)), ("rule", by_rule(a))):
            print(f"\n{name} {how}, {len(sounds) / (a['count'] * an.HOP):.0f} a second:\n ", " ".join(p for p, _, _ in sounds))
            (an.SCRATCH / f"{name}-{how}.phones.json").write_text(json.dumps(uttered(sounds, a)))
        curves = an.curves_of(a, 0.01)
        curves["hiss"] = curves["hiss"] * 3
        an.write_track(an.SCRATCH / f"{name}-A.json", curves, 0.01)
        an.write_track(an.SCRATCH / f"{name}-A20.json", curves, 0.02)
        # Over-articulated: every resonance pushed further from the middle of the mouth.
        for f, by in (("f1", 1.3), ("f2", 1.2)):
            mid = np.exp(np.median(np.log(curves[f][a["voiced"]])))
            curves[f] = mid * (curves[f] / mid) ** by * (1.1 if f == "f1" else 1)
        an.write_track(an.SCRATCH / f"{name}-Awide.json", curves, 0.01)
