"""The listening page as a folder to publish: `listen.py <clip>`, after `bent.py <clip> page`."""

import json
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys

import numpy as np

import analyse as an
import bend

M = an.SCRATCH
HERE = Path(__file__).parent
SITE = HERE / "site"
clip = sys.argv[1]
FLOORS = (7, 12, 16, 24, 30, 45, 60)
WORDS = {"iy": "beat", "ih": "bit", "eh": "bet", "ae": "bat", "aa": "bot", "ao": "bought", "uh": "book", "uw": "boot",
         "ah": "but", "ax": "about", "er": "bird", "ey": "bait", "ay": "bite", "ow": "boat", "aw": "bout", "oy": "boy"}
THROATS = {7: "a woman's throat", 12: "a big man's throat", 16: "a woman's throat", 24: "a man's throat",
           30: "a deep man's throat", 45: "a woman's throat", 60: "something that only whispers"}

shutil.rmtree(SITE, ignore_errors=True)
SITE.mkdir()
keys = ["pull0", "pull35", "pull70", "pull100"]
keys += [f"floor{n}-{how}{who}" for n in FLOORS for how in ("half", "full") for who in ("", "-throat") if n != 7 or how == "full"]


def mp3(key):
    source = M / "in" / f"{clip}.wav" if key == "you" else M / "out" / f"{clip}-{key}.f32"
    raw = [] if key == "you" else ["-f", "f32le", "-ar", "24000", "-ac", "1"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *raw, "-i", str(source), "-af", "loudnorm=I=-18:TP=-2",
                    "-ar", "24000", "-b:a", "64k", str(SITE / f"{key}.mp3")], check=True)


with ThreadPoolExecutor(4) as pool:
    list(pool.map(mp3, ["you", *keys]))

# Where the mouth is, 25 times a second: first and second resonance in hertz, and how loud the voice.
rows = []
for key in [k for k in keys if not k.endswith("-throat")]:
    curves = json.loads((M / f"{clip}-{key}.json").read_text())["curves"]
    f1, f2, loud = (np.array(curves[c])[::40] for c in ("f1", "f2", "voicing"))
    rows.append({"key": key, "f1": f1.round().astype(int).tolist(), "f2": f2.round().astype(int).tolist(),
                 "loud": np.clip(loud * 9, 0, 9).round().astype(int).tolist()})
(SITE / "mouths.json").write_text("[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows) + "\n]")

table = bend.cube(FLOORS)
specs = table["specs"]
vowels = [p for p, s in specs.items() if s["manner"] == "vowel" and "glide" not in s]
floors = {}
for n in FLOORS:
    to = bend.turned(table["floors"][str(n)], specs)
    floors[n] = {"pull": round(bend.pull_on(n) * 100), "throat": THROATS[n],
                 "own": n >= 20, "to": {p: to(p) for p in vowels}}
facts = {"at": {p: specs[p]["formants"][:2] for p in WORDS}, "words": WORDS, "vowels": vowels, "floors": floors}
page = (HERE / "listen.html").read_text().replace("/*FACTS*/", json.dumps(facts, separators=(",", ":")))
(SITE / "index.html").write_text(page)
print(len(list(SITE.iterdir())), "files", round(sum(f.stat().st_size for f in SITE.iterdir()) / 1e6, 1), "MB")
