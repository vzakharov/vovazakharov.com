"""Write the quantized score in MusicXML 4.0."""

import argparse
from pathlib import Path
from xml.etree import ElementTree as ET

from drumchart import layers, performance_midi
from scoredata import BARS, drummap, marks, scorebook, to_name

cli = argparse.ArgumentParser()
cli.add_argument("--source", type=Path, help="Fourteen-track band Source folder")
cli.add_argument("--midi", type=Path, help="Also extract a drum performance from this session MIDI")
cli.add_argument("--drums", action="store_true", help="Separate kit part with hands and foot")
args = cli.parse_args()
scores, labels, short, clefs, order = scorebook(args.source)
if args.drums:
    order = [3]
groups = list(scores)


def add(parent, name, text=None, **attrs):
    child = ET.SubElement(parent, name, attrs)
    if text is not None:
        child.text = str(text)
    return child


types = {1: "16th", 2: "eighth", 3: "eighth", 4: "quarter", 6: "quarter", 12: "half", 24: "whole"}
drumpos = {
    36: "F4",
    37: "C5",
    38: "C5",
    39: "C5",
    41: "E4",
    42: "E5",
    43: "G4",
    45: "A4",
    46: "E5",
    47: "B4",
    48: "D5",
    49: "G5",
    57: "G5",
}
drumnames = [
    "Kick",
    "Rim",
    "Snare",
    "Clap",
    "Low floor tom",
    "Closed hat",
    "High floor tom",
    "Low tom",
    "Open hat",
    "Low mid tom",
    "High mid tom",
    "Crash left",
    "Crash right",
]
root = ET.Element("score-partwise", version="4.0")
work = add(root, "work")
add(work, "work-title", "Horizons")
add(root, "movement-title", "Horizons")
ident = add(root, "identification")
add(ident, "creator", "Vova Zakharov", type="composer")
listing = add(root, "part-list")
for i in order:
    pid = f"P{i + 1}"
    part = add(listing, "score-part", id=pid)
    add(part, "part-name", labels[i])
    add(part, "part-abbreviation", short[i])
    ids = dict(zip(drummap, drumnames)) if i == 3 else {1: labels[i]}
    for n, name in ids.items():
        spec = add(part, "score-instrument", id=f"{pid}-I{n}")
        add(spec, "instrument-name", name)
    for n in ids:
        spec = add(part, "midi-instrument", id=f"{pid}-I{n}")
        add(spec, "midi-channel", 10 if i == 3 else i + 2 if i >= 9 else i + 1)
        add(spec, "midi-program", [28, 30, 34, 1, 11, 49, 89, 89, 49, 89, 30, 89][i])
        if i == 3:
            add(spec, "midi-unpitched", n + 1)


def setup(m, i):
    a = add(m, "attributes")
    add(a, "divisions", 4)
    if i != 3:
        key = add(a, "key")
        add(key, "fifths", 0)
        add(key, "mode", "minor")
    time = add(a, "time")
    add(time, "beats", 12)
    add(time, "beat-type", 8)
    clef = add(a, "clef")
    bass = "bass" in clefs[i]
    add(clef, "sign", "percussion" if i == 3 else "F" if bass else "G")
    add(clef, "line", 3 if i == 3 else 4 if bass else 2)
    if clefs[i].endswith("_8"):
        transpose = add(a, "transpose")
        add(transpose, "diatonic", 0)
        add(transpose, "chromatic", 0)
        add(transpose, "octave-change", -1)


def instructions(m, bar):
    if bar in marks:
        direction = add(m, "direction", placement="above")
        add(add(direction, "direction-type"), "rehearsal", marks[bar])
    if bar == 1:
        direction = add(m, "direction", placement="above")
        met = add(add(direction, "direction-type"), "metronome")
        add(met, "beat-unit", "quarter")
        add(met, "beat-unit-dot")
        add(met, "per-minute", 123)
        add(direction, "sound", tempo="184.090867")


def events(measure, rows):
    if not args.drums:
        for d, notes, starts, ends, _ in rows:
            yield 1, d, notes, starts, ends
        return
    hands, feet = layers(rows)
    if not hands and not feet:
        yield 1, 24, [], set(), set()
        return
    for voice, layer in enumerate((hands, feet), 1):
        if voice == 2 and hands and feet:
            add(add(measure, "backup"), "duration", 24)
        for d, notes, starts, ends, _ in layer:
            yield voice, d, notes, starts, ends


for i in order:
    pid = f"P{i + 1}"
    part = add(root, "part", id=pid)
    for bar, rows in enumerate(scores[groups[i]], 1):
        m = add(part, "measure", number=str(bar))
        if bar == 1:
            setup(m, i)
        if i == 0 or args.drums:
            instructions(m, bar)
        assert sum(c[0] for c in rows) == 24
        for voice, d, notes, starts, ends in events(m, rows):
            for j, n in enumerate(notes or [None]):
                note = add(m, "note")
                if j:
                    add(note, "chord")
                if n is None:
                    add(note, "rest", **({"measure": "yes"} if d == 24 else {}))
                elif i == 3:
                    pos = drumpos[n]
                    un = add(note, "unpitched")
                    add(un, "display-step", pos[0])
                    add(un, "display-octave", pos[1])
                else:
                    pitch = add(note, "pitch")
                    name = to_name[n % 12]
                    add(pitch, "step", name[0].upper())
                    if len(name) > 1:
                        add(pitch, "alter", 1)
                    add(pitch, "octave", n // 12 - 1 + (clefs[i].endswith("_8")))
                add(note, "duration", d)
                ties = []
                if n in starts:
                    ties.append("stop")
                if n in ends:
                    ties.append("start")
                for t in ties:
                    add(note, "tie", type=t)
                if i == 3 and n is not None:
                    add(note, "instrument", id=f"{pid}-I{n}")
                add(note, "voice", voice)
                add(note, "type", types[d])
                if d in [3, 6, 12, 24]:
                    add(note, "dot")
                if args.drums and n is not None:
                    add(note, "stem", "up" if voice == 1 else "down")
                if i == 3 and n in (37, 39, 42, 46, 49, 57):
                    add(note, "notehead", {39: "triangle", 46: "circle-x", 49: "circle-x"}.get(n, "x"))
                if ties:
                    nt = add(note, "notations")
                    for t in ties:
                        add(nt, "tied", type=t)
        if bar == BARS or bar + 1 in marks:
            add(
                add(m, "barline", location="right"),
                "bar-style",
                "light-heavy" if bar == BARS else "light-light",
            )
ET.indent(root)
path = Path("paper") / ("Horizons-Drums.musicxml" if args.drums else "Horizons.musicxml")
path.parent.mkdir(exist_ok=True, parents=True)
if args.midi:
    performance_midi(args.midi, path.parent / "Horizons-Drums.mid")
path.write_bytes(
    b'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
    + ET.tostring(root, encoding="utf-8")
)
