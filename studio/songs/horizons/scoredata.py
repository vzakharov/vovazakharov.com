"""One quantized performance shared between engraved parts and MusicXML."""

import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from performance import Performance

song = Performance(Path(__file__).resolve().parent)
parts = song.parts

BARS = 86
SIZE = 24
END = SIZE * BARS
groups = {
    "Guitar I": ("Arpeggio", "Clean chords", "Lead"),
    "Guitar II": ("Rhythm",),
    "Bass": ("Bass",),
    "Drums": ("Drums",),
    "Chimes": ("Chimes",),
    "Strings": ("Strings",),
    "Low keys": ("Low keys",),
    "Coda": ("Coda",),
    "Lower strings": ("Strings",),
    "Coda bass": ("Coda",),
}
short = ["Gtr. I", "Gtr. II", "Bass", "Kit", "Keys", "Str. I", "Low", "Coda I", "Str. II", "Coda II"]
labels = [
    "Picked guitar and lead",
    "Rhythm guitar",
    "Bass guitar",
    "Drum kit",
    "Chimes",
    "Upper strings",
    "Low keys",
    "Coda upper",
    "Lower strings",
    "Coda lower",
]
clefs = [
    "treble_8",
    "treble_8",
    "bass_8",
    "percussion",
    "treble",
    "treble",
    "bass",
    "treble",
    "bass",
    "bass",
]
marks = {
    1: "A   Intro",
    9: "B   Band in",
    17: "C   Riff",
    25: "D   Repeat",
    33: "E   Drop",
    41: "F   Build",
    49: "G   Chorus",
    57: "H   Chorus II",
    65: "J   Break",
    73: "K   Coda",
}
drummap = {
    36: "bd",
    37: "ss",
    38: "sn",
    39: "hc",
    41: "tomfl",
    42: "hh",
    43: "tomfh",
    45: "toml",
    46: "hho",
    47: "tomml",
    48: "tommh",
    49: "cymca",
    57: "cymcb",
}
to_name = ["c", "cis", "d", "dis", "e", "f", "fis", "g", "gis", "a", "ais", "b"]


def stamp(part, t):
    v = (t - song.pickup) * 6e6 / song.tempo
    return max(0, round(v) if part == "Drums" else 2 * round(v / 2))


def include(group, n):
    if group == "Strings":
        return n >= 60
    if group == "Lower strings":
        return n < 60
    if group == "Coda":
        return n >= 60
    if group == "Coda bass":
        return n < 60
    return True


def generate(group, parts=parts, sources=None):
    if sources is None:
        sources = groups[group]
    # All performed attacks are preserved. For guitar we show the picking rhythm,
    # leaving releases to the recording. Pedal/strings retain overlapping holds.
    attacks = defaultdict(list)
    for k in sources:
        for a, b, n, v in parts[k]:
            if not include(group, n):
                continue
            t = stamp(k, a)
            attacks[t].append((n, max(t + 2, stamp(k, b)), k))
    playing = [{} for _ in range(END + 1)]
    ordered = sorted(attacks)
    for i, t in enumerate(ordered):
        after = ordered[i + 1] if i + 1 < len(ordered) else END
        for n, b, k in attacks[t]:
            if k == "Drums":
                b = min((t // 6 + 1) * 6, after)
            elif k == "Arpeggio":
                b = min(t + 4, after)
            elif k in ("drive", "Low guitar L", "Rhythm", "Lead", "Clean chords", "Chimes", "Bass"):
                b = min(b, after)
                if 0 < after - b <= 2:
                    b = after
            for u in range(t, min(END, b)):
                assert n not in playing[u], (k, n, u)
                playing[u][n] = t
    score = []
    for bar in range(BARS):
        cells = []
        a = bar * SIZE
        stop = a + SIZE
        while a < stop:
            s = playing[a]
            b = a + 1
            while b < stop and s == playing[b]:
                b += 1
            # A syncopated quarter or dotted quarter is a single gesture.
            # Preserve the beat divisions of longer holds and all distinct
            # attacks. At a voicing change the common tones still carry ties.
            if s and b - a in (4, 6) and (a % SIZE == 0 or playing[a - 1] != s):
                choices = [b - a]
            elif a % 6 == 0:
                choices = [
                    d
                    for d in (24, 12, 6, 4, 3, 2, 1)
                    if d <= 6 or (a % 24 == 0 or (a % 12 == 0 and d == 12))
                ]
            else:
                choices = [d for d in (4, 3, 2, 1) if d <= 6 - a % 6]
            length = next(d for d in choices if d <= b - a)
            starts = {n for n in s if s[n] < a}
            ends = {n for n in s if playing[a + length].get(n) == s[n]}
            cells.append((length, sorted(s), starts, ends, a % SIZE))
            a += length
        score.append(cells)
    check = Counter(n for m in score for _, notes, ties, _, _ in m for n in notes if n not in ties)
    target = Counter(n for k in sources for _, _, n, _ in parts[k] if include(group, n))
    assert check == target, (group, check - target, target - check)
    return score


def scorebook(source=None):
    """The original ten staves or the band edition with its two overdubs."""
    performance = Performance(source) if source else song
    channels = dict(groups)
    names, tags, signs = labels.copy(), short.copy(), clefs.copy()
    order = [0, 1, 2, 3, 4, 5, 8, 6, 7, 9]
    if source:
        channels.update({"Low double": ("Low guitar L",), "Intro pad": ("Intro pad",)})
        names.extend(["Low guitar double", "Intro pad"])
        tags.extend(["Gtr. III", "Pad"])
        signs.extend(["treble_8", "treble"])
        order = [0, 1, 10, 2, 3, 4, 11, 5, 8, 6, 7, 9]
    book = {k: generate(k, performance.parts, tracks) for k, tracks in channels.items()}
    return book, names, tags, signs, order
