"""Mode A with the cube leaning on it: the speaker's mouth shapes pulled towards
the cube's own sounds, and those swapped as the floor swaps them.

Every frame is bent by itself, from nothing but its own numbers, so a live
version adds no delay. The one thing learnt is the speaker's range, as the
median pitch already is.
"""

import json
import subprocess

import numpy as np

import analyse as an

# How much a miss in each resonance counts, as the cube's table is searched.
WEIGHS = np.array([1.0, 1.4, 0.5])
# How far apart two sounds stop blending into each other, in weighed log-hertz.
BLUR = 0.16
MOUTH = ("w", "y", "r", "l")
NOSE = ("m", "n", "ng")
# Where the middle of what is heard above 1 kHz lands when each is hissed.
HISSES = {"s": 5400.0, "sh": 3500.0, "hh": 2000.0}
BANDS = {"s": (6000, 2600), "sh": (2700, 1300), "hh": (2100, 1000), "f": (4000, 5000), "th": (4500, 4500)}


def cube(floors):
    done = subprocess.run(["node", "--import", "tsx", "tmp/mic/floors.ts", *map(str, floors)],
                          cwd=an.ROOT, check=True, capture_output=True, text=True)
    return json.loads(done.stdout)


def place(specs, phones):
    return np.log(np.array([specs[p]["formants"] for p in phones], float))


def nearest(phone, among, specs):
    """The one of `among` made nearest `phone`, or `phone` where there is none."""
    if not among or phone in among:
        return phone
    far = np.abs(place(specs, among) - place(specs, [phone])) @ WEIGHS
    return among[int(np.argmin(far))]


def turned(floor, specs):
    """What each sound becomes on `floor`."""
    if "turns" in floor:
        return lambda p: floor["turns"][p]
    kept = {
        "vowel": floor["vowels"],
        "approximant": [p for p in floor["consonants"] if p in MOUTH],
        "nasal": [p for p in floor["consonants"] if p in NOSE],
    }
    hisses = [p for p in floor["consonants"] if p in BANDS]

    def to(p):
        if p in BANDS:
            at = {**HISSES, "f": 4300, "th": 4600}
            return p if not hisses or p in hisses else min(hisses, key=lambda q: abs(np.log(at[q] / at[p])))
        return nearest(p, kept[specs[p]["manner"]], specs)

    return to


def leant(far, blur=BLUR):
    """Shares of each anchor in each frame, the nearest taking nearly all."""
    share = np.exp(-(far - far.min(1, keepdims=True)) / blur * 2)
    return share / share.sum(1, keepdims=True)


def bend(curves, voiced, specs, to, pull, accent, hissing=None, blur=BLUR, glide=1):
    """`curves` pulled `pull` of the way to the cube's sounds, and `accent` of
    the way from each of those to what the floor makes of it."""
    form = np.log(np.stack([curves["f1"], curves["f2"], curves["f3"]], 1))
    # The speaker's closed and open mouth laid on the cube's.
    ends = np.log([[280, 850, 2200], [700, 2200, 2900]])
    own = np.percentile(form[voiced], [10, 90], axis=0)
    laid = ends[0] + (form - own[0]) * (ends[1] - ends[0]) / (own[1] - own[0])
    out = form.copy()
    vowels = [p for p, s in specs.items() if s["manner"] == "vowel" and "glide" not in s]
    nose = curves["damp"] > 2
    for frames, anchors in ((~nose, [*vowels, *MOUTH]), (nose, list(NOSE))):
        here, there = place(specs, anchors), place(specs, [to(p) for p in anchors])
        share = leant((np.abs(laid[frames][:, None] - here[None]) * WEIGHS).sum(2), blur)
        mine, theirs = share @ here, share @ there
        out[frames] = form[frames] + pull * (mine - form[frames]) + accent * (theirs - mine)
    if glide > 1:
        # The mouth glides between the cube's sounds rather than jumping.
        ends_held = np.pad(out - form, ((glide // 2, glide // 2), (0, 0)), mode="edge")
        moved = np.stack([np.convolve(ends_held[:, k], np.ones(glide) / glide, "valid") for k in range(3)], 1)
        out = form + moved
    # No two resonances may cross.
    out[:, 1] = np.maximum(out[:, 1], out[:, 0] + np.log(1.25))
    out[:, 2] = np.maximum(out[:, 2], out[:, 1] + np.log(1.12))
    centre = np.log(curves["hissCentre"])
    names = list(HISSES)
    share = leant(np.abs(centre[:, None] - np.log([HISSES[p] for p in names])[None]))
    band = lambda at: share @ np.log([at(p) for p in names])
    hiss, pulled = {}, pull if hissing is None else hissing
    for n, key in enumerate(("hissCentre", "hissWidth")):
        was = np.log(curves[key])
        mine, theirs = band(lambda p: BANDS[p][n]), band(lambda p: BANDS[to(p) if to(p) in BANDS else p][n])
        hiss[key] = np.exp(was + pulled * (mine - was) + accent * (theirs - mine))
    f = np.exp(out)
    return {**curves, "f1": f[:, 0], "f2": f[:, 1], "f3": f[:, 2], **hiss}


def pull_on(n):
    """How far floor `n` has the speaker: a little where players first meet, all of them by 40."""
    return float(np.clip(0.15 + 0.85 * (n - 7) / 33, 0.15, 1))
