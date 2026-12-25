"""Export concert-pitch tablature or octave-transposing standard notation."""

from xml.etree import ElementTree as ET

from scoredata import BARS, marks, to_name
from tab_frets import DROP_A, fingering


def add(parent, name, text=None, **attrs):
    child = ET.SubElement(parent, name, attrs)
    if text is not None:
        child.text = str(text)
    return child


def pitch(parent, n, prefix=""):
    name = to_name[n % 12]
    add(parent, prefix + "step", name[0].upper())
    if len(name) > 1:
        add(parent, prefix + "alter", 1)
    add(parent, prefix + "octave", n // 12 - 1)


def notation(bars):
    """Use the same note groups as the tabs, with no assigned strings."""
    return [
        [
            (length, dict.fromkeys(notes), prior, ends)
            for length, notes, prior, ends, _ in bar
        ]
        for bar in bars
    ]


def setup(measure, tuning, bass):
    attrs = add(measure, "attributes")
    add(attrs, "divisions", 4)
    key = add(attrs, "key")
    add(key, "fifths", 0)
    add(key, "mode", "minor")
    meter = add(attrs, "time")
    add(meter, "beats", 12)
    add(meter, "beat-type", 8)
    clef = add(attrs, "clef")
    if not tuning:
        add(clef, "sign", "F" if bass else "G")
        add(clef, "line", 4 if bass else 2)
        transpose = add(attrs, "transpose")
        add(transpose, "diatonic", 0)
        add(transpose, "chromatic", 0)
        add(transpose, "octave-change", -1)
        return
    add(clef, "sign", "TAB")
    add(clef, "line", 5 if len(tuning) == 6 else 4)
    details = add(attrs, "staff-details")
    add(details, "staff-lines", len(tuning))
    for line, n in enumerate(reversed(tuning), 1):
        pitch(add(details, "staff-tuning", line=str(line)), n, "tuning-")


def row(m, cell, tuning):
    d, choices, prior, ends = cell
    types = {
        1: "16th",
        2: "eighth",
        3: "eighth",
        4: "quarter",
        6: "quarter",
        12: "half",
        24: "whole",
    }
    if not choices:
        n = add(m, "note")
        add(n, "rest", **({"measure": "yes"} if d == 24 else {}))
        add(n, "duration", d)
        add(n, "type", types[d])
        if d in (3, 6, 12, 24):
            add(n, "dot")
        return
    for j, (k, s) in enumerate(choices.items()):
        n = add(m, "note")
        if j:
            add(n, "chord")
        pitch(add(n, "pitch"), k if tuning else k + 12)
        add(n, "duration", d)
        ties = [
            kind for kind, pitches in [("stop", prior), ("start", ends)] if k in pitches
        ]
        for kind in ties:
            add(n, "tie", type=kind)
        add(n, "type", types[d])
        if d in (3, 6, 12, 24):
            add(n, "dot")
        if not (ties or tuning):
            continue
        annotations = add(n, "notations")
        for kind in ties:
            add(annotations, "tied", type=kind)
        if not tuning:
            continue
        technical = add(annotations, "technical")
        add(technical, "string", s)
        add(technical, "fret", k - tuning[s - 1])


def musicxml(data, tuning, label):
    root = ET.Element("score-partwise", version="4.0")
    add(root, "movement-title", f"Horizons · {label}")
    add(add(root, "identification"), "creator", "Vova Zakharov", type="composer")
    listing = add(root, "part-list")
    for number, (key, bars) in enumerate(data.items(), 1):
        if tuning and (key == "Bass") != (tuning == DROP_A):
            continue
        pid = f"P{number}"
        entry = add(listing, "score-part", id=pid)
        add(entry, "part-name", key)
        inst = add(entry, "score-instrument", id=pid + "-I1")
        add(
            inst,
            "instrument-name",
            "Electric bass" if key == "Bass" else "Electric guitar",
        )
        midi = add(entry, "midi-instrument", id=pid + "-I1")
        add(midi, "midi-channel", number)
        add(midi, "midi-program", [28, 30, 30, 34][number - 1])
        part = add(root, "part", id=pid)
        measures = fingering(key, bars, tuning) if tuning else notation(bars)
        for bar, cells in enumerate(measures, 1):
            m = add(part, "measure", number=str(bar))
            if bar == 1:
                setup(m, tuning, key == "Bass")
            if number == 1 or tuning == DROP_A:
                if bar in marks:
                    direction = add(m, "direction", placement="above")
                    add(add(direction, "direction-type"), "rehearsal", marks[bar])
                if bar == 1:
                    direction = add(m, "direction", placement="above")
                    tempo = add(add(direction, "direction-type"), "metronome")
                    add(tempo, "beat-unit", "quarter")
                    add(tempo, "beat-unit-dot")
                    add(tempo, "per-minute", 123)
                    add(direction, "sound", tempo="184.090867")
            for cell in cells:
                row(m, cell, tuning)
            if bar == BARS:
                add(add(m, "barline", location="right"), "bar-style", "light-heavy")
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)
