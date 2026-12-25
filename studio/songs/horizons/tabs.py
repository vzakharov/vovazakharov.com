"""Write separate tablature and standard notation parts in LilyPond and MusicXML."""

import argparse
from pathlib import Path

from scoredata import Performance, generate, marks, to_name
from tab_frets import CS, DROP_A, E, fingering
from tab_xml import musicxml, notation

ROOT = Path(__file__).resolve().parent
TUNINGS = {
    None: ("Notation", "Standard notation", "Sounds one octave lower"),
    E: ("TAB-E", "E standard", "E  A  D  G  B  E"),
    CS: ("TAB-Cs", "C♯ standard", "C♯  F♯  B  E  G♯  C♯"),
    DROP_A: ("TAB-Bass", "Drop A", "A  E  A  D  G"),
}
DURATION = {24: "1.", 12: "2.", 6: "4.", 4: "4", 3: "8.", 2: "8", 1: "16"}
PARTS = {
    "Guitar I": (
        "I    /    Picked guitar & lead",
        "Let the first 32 bars ring. The lead enters halfway through bar 65.",
    ),
    "Guitar II": (
        "II    /    Rhythm guitar",
        "Hold the first three chords through their barlines. Both rhythm takes follow this part.",
    ),
    "Low double": (
        "III    /    Low guitar double",
        "Enter with the tom at 2:05.26. Release each fifth before the next downstroke.",
    ),
    "Bass": (
        "Bass    /    Five strings",
        "Lower the B string to A. The open fifth string is A0, an octave below the third string.",
    ),
}
TURNS = {"Guitar I": 32, "Guitar II": 48, "Bass": 48}
BREAKS = {
    "Guitar I": (*range(4, 45, 4), 64, 66, 68, 70),
    "Guitar II": (16, 20, 24, 28, 32, 44, 52, 56, 60, 64, 68, 72),
    "Bass": (16, 20, 24, 28, 32, 44, 52, 56, 60, 64, 66, 68, 70),
    "Low double": (66, 68, 70),
}
HEADER = r"""\version "2.24.4"
#(set-global-staff-size 17)
#(set-default-paper-size "a4")
ink = #(rgb-color 0.06 0.19 0.24)
sea = #(rgb-color 0.04 0.40 0.40)
\header { title = "Horizons" composer = "Vova Zakharov" tagline = ##f }
\paper {
  left-margin = 16\mm
  right-margin = 16\mm
  top-margin = 12\mm
  bottom-margin = 13\mm
  print-first-page-number = ##t
  ragged-last-bottom = ##f
  ragged-right = ##f
  top-system-spacing.minimum-distance = #10
  last-bottom-spacing.minimum-distance = #12
  system-system-spacing.basic-distance = #16
  system-system-spacing.minimum-distance = #11
  system-system-spacing.padding = #2.5
  oddHeaderMarkup = \markup \unless \on-first-page \fill-line {
    \with-color #ink \sans \bold "HORIZONS  /  TITLE"
    \with-color #sea \sans \bold "TUNING"
  }
  evenHeaderMarkup = \oddHeaderMarkup
  oddFooterMarkup = \markup \fill-line {
    \with-color #sea \sans \small "VOVA ZAKHAROV"
    \with-color #sea \sans \bold "PART"
    \with-color #ink \sans \bold \fromproperty #'page:page-number-string
  }
  evenFooterMarkup = \oddFooterMarkup
  bookTitleMarkup = \markup \column {
    \fill-line {
      \with-color #ink \fontsize #6 \bold "Horizons"
      \with-color #sea \sans \bold \fontsize #1 "TITLE"
    }
    \vspace #0.55
    \with-color #sea \draw-hline
    \vspace #0.55
    \fill-line {
      \with-color #ink \sans \bold "A minor   /   TUNING"
      \with-color #ink \sans "PITCHES"
    }
    \vspace #0.4
    \sans \small "GUIDE"
    \vspace #0.9
  }
}
\layout {
  indent = 0\mm
  \context {
    \Score
    \override RehearsalMark.self-alignment-X = #LEFT
    \override RehearsalMark.break-align-symbols = #'(time-signature key-signature clef)
    \override RehearsalMark.padding = #2.2
    \override RehearsalMark.color = #sea
    \override BarNumber.color = #sea
    \override BarNumber.font-size = #-1
    \override BarNumber.padding = #2.5
    \override MetronomeMark.font-size = #-1
    \override MetronomeMark.padding = #2.2
  }
TAB_STYLE
}
"""
TAB_STYLE = r"""  \context {
    \TabStaff
    \override StaffSymbol.color = #(rgb-color 0.52 0.59 0.60)
    \override TabNoteHead.color = #ink
    \override TabNoteHead.font-size = #0
    \override Clef.color = #sea
    \override BarLine.color = #ink
  }"""


def pitch(n):
    return to_name[n % 12] + "'" * max(n // 12 - 4, 0) + "," * max(4 - n // 12, 0)


def token(row):
    length, fingers, _, ends = row
    dur = DURATION[length]
    if not fingers:
        return ("R" if length == 24 else "r") + dur
    if len(fingers) == 1:
        n, s = next(iter(fingers.items()))
        return pitch(n) + dur + (f"\\{s}" if s else "") + ("~" if ends else "")
    items = [
        pitch(n) + (f"\\{s}" if s else "") + ("~" if n in ends else "")
        for n, s in fingers.items()
    ]
    return "<" + " ".join(items) + ">" + dur


def material(source=None):
    if source:
        parts = Performance(source).parts
        return {
            k: generate(k, parts, ("Low guitar L",) if k == "Low double" else None)
            for k in PARTS
        }
    from offline.weight import notes

    song = Performance(ROOT, "Tight break")
    song.parts["drive"] = notes()
    return {
        k: generate(k, song.parts, ("drive",) if k == "Low double" else None)
        for k in PARTS
    }


def engrave(group, bars, tuning):
    _, label, names = TUNINGS[tuning]
    if tuning:
        names = "Low to high     " + names
    title, guide = PARTS[group]
    if group == "Guitar II" and tuning == CS:
        guide = "Mute string 3 in the low E chord. Both rhythm takes follow this part."
    text = (
        HEADER.replace("TITLE", title).replace("GUIDE", guide).replace("TUNING", label)
    )
    text = text.replace("PITCHES", names).replace("PART", group)
    text = text.replace("TAB_STYLE", TAB_STYLE if tuning else "")
    if group == "Low double":
        text = text.replace("staff-size 17", "staff-size 21")
    elif not tuning:
        text = text.replace("staff-size 17", "staff-size 18")
    start, stop = (65, 72) if group == "Low double" else (1, 86)
    lines = [
        text,
        r"music = {",
        r"\time 12/8 \set Score.skipBars = ##t",
        r"\set Score.currentBarNumber = #" + str(start),
        r"\tempo 4. = 123",
    ]
    cues = {
        1: "0:00",
        9: "0:16",
        17: "0:31",
        25: "0:47",
        33: "1:03",
        41: "1:18",
        49: "1:34",
        57: "1:50",
        65: "2:05",
        73: "2:21",
    }
    measures = fingering(group, bars, tuning) if tuning else notation(bars)
    skip = 0
    for i in range(start, stop + 1):
        m = measures[i - 1]
        if i <= skip:
            continue
        if i in marks:
            if i > start:
                lines.append(r'\bar "||"')
            lines.append(
                r'\mark \markup \sans \small \bold "' + marks[i] + f'    {cues[i]}"'
            )
        if not any(row[1] for row in m):
            skip = i
            while (
                skip < stop
                and skip + 1 not in marks
                and not any(row[1] for row in measures[skip])
            ):
                skip += 1
            lines.append("R1.*" + str(skip - i + 1) + " |")
        else:
            lines.append(" ".join(token(row) for row in m) + " |")
        end = max(skip, i)
        if end == stop:
            continue
        if end == TURNS.get(group):
            lines.append(r"\pageBreak")
        elif end in BREAKS[group]:
            lines.append(r"\break")
    lines += [r'\bar "|." }', r"\score {"]
    if tuning:
        strings = " ".join(pitch(n) for n in reversed(tuning))
        lines += [
            r"\new TabStaff \with {",
            r"stringTunings = \stringTuning <" + strings + ">",
            r"} { \tabFullNotation \music }",
        ]
    else:
        clef = "bass_8" if group == "Bass" else "treble_8"
        lines.append(r'\new Staff { \clef "' + clef + r'" \key a \minor \music }')
    lines.append("}")
    return "\n".join(lines) + "\n"


def write(folder, source=None):
    folder.mkdir(parents=True, exist_ok=True)
    data = material(source)
    for tuning, (tag, label, _) in TUNINGS.items():
        (folder / f"Horizons-{tag}.musicxml").write_bytes(musicxml(data, tuning, label))
        for i, group in enumerate(PARTS, 1):
            if tuning and (group == "Bass") != (tuning == DROP_A):
                continue
            path = folder / f"Horizons-{tag}-{i}.ly"
            path.write_text(engrave(group, data[group], tuning), encoding="utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("--source", type=Path, help="Fourteen-track band Source folder")
    args = cli.parse_args()
    write(args.folder, args.source)
