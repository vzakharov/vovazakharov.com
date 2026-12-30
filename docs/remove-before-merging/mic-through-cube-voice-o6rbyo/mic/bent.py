"""Bent versions of a clip, rendered: `bent.py <clip> why|page`.

`why` renders one version per suspect, to find which part of the bend costs the
words; `page` renders what is worth listening to.
"""

import json
import sys

import numpy as np

import analyse as an
import bend
import lookup

M = an.SCRATCH
PLAIN = {"floor": 7, "seed": 1, "kind": "man",
         "over": {"hertz": 115, "tract": 1, "tempo": 1, "airy": 0.1, "unsteady": 0.3, "source": "throat"}}
FLOORS = (7, 12, 16, 24, 30, 45, 60)
SEEDS = {7: 7, 12: 12, 16: 16, 24: 24, 30: 30, 45: 45, 60: 60}

name, what = sys.argv[1:]
a = an.analyse(M / "in" / f"{name}.wav")
form = lookup.shaped(a, 8)
a["form"], a["damp"] = form[:, :3], form[:, 3]
plain = an.curves_of(a, 0.01)
plain["hiss"] = plain["hiss"] * 3
table = bend.cube(FLOORS)
specs = table["specs"]
same = lambda p: p
on = lambda n: bend.turned(table["floors"][str(n)], specs)
jobs = []


def version(key, curves, who=PLAIN):
    path = M / f"{name}-{key}.json"
    an.write_track(path, curves, 0.01)
    jobs.append(dict(out=str(M / "out" / f"{name}-{key}.f32"), who=who, curves=str(path)))


def bent(to, pull, accent, **knobs):
    return bend.bend(plain, a["voiced"], specs, to, pull, accent, **knobs)


if what == "why":
    version("vowels70", bent(same, 0.7, 0, hissing=0))
    version("hiss70", bent(same, 0, 0, hissing=0.7))
    version("glide70", bent(same, 0.7, 0, hissing=0, glide=5))
    version("blur70", bent(same, 0.7, 0, hissing=0, blur=0.5))
    version("pull50", bent(same, 0.5, 0))
    for n in (12, 16, 30):
        version(f"accent{n}", bent(on(n), 0, 1))
        version(f"accent{n}-vowels", {**bent(on(n), 0, 1), **{k: plain[k] for k in ("hissCentre", "hissWidth")}})
    version("accent16-blur", bent(on(16), 0, 1, blur=0.5))
if what == "glide":
    for glide in (5, 9):
        for pull in (0.7, 1):
            version(f"pull{round(pull * 100)}-g{glide}", bent(same, pull, 0, glide=glide))
        for n in FLOORS if glide == 5 else (12, 16, 30):
            version(f"floor{n}-g{glide}", bent(on(n), bend.pull_on(n), 1, glide=glide))
if what == "page":
    version("pull0", plain)
    for pull in (0.35, 0.7, 1):
        version(f"pull{round(pull * 100)}", bent(same, pull, 0, glide=9))
    for n in FLOORS:
        # Seeds picked so a man, a woman and a child are all met on the way down.
        throat = {"floor": n, "seed": SEEDS[n]}
        for key, accent in (("half", 0.5), ("full", 1)):
            curves = bent(on(n), bend.pull_on(n), accent, glide=9)
            version(f"floor{n}-{key}", curves)
            version(f"floor{n}-{key}-throat", curves, throat)
(M / f"bent-{what}.json").write_text(json.dumps(jobs))
an.render(jobs)
