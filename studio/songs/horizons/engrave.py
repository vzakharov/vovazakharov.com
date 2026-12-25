import argparse
from pathlib import Path

from scoredata import BARS, drummap, marks, scorebook, to_name

cli = argparse.ArgumentParser()
cli.add_argument("--source", type=Path, help="Fourteen-track band Source folder")
scores, labels, short, clefs, order = scorebook(cli.parse_args().source)
groups = list(scores)

p = Path("paper/sources")
p.mkdir(exist_ok=True, parents=True)
dur = {24: "1.", 12: "2.", 6: "4.", 4: "4", 3: "8.", 2: "8", 1: "16"}


def pitch(n, d):
    if d:
        return drummap[n]
    return to_name[n % 12] + ("'" * max(n // 12 - 4, 0)) + ("," * max(4 - n // 12, 0))


def symbol(row, d):
    l, notes, _, ends, _ = row
    if not notes:
        return ("R" if l == 24 else "r") + dur[l]
    names = [pitch(n, d) for n in notes]
    if len(notes) == 1:
        return names[0] + dur[l] + ("~" if ends else "")
    return "<" + " ".join(s + ("~" if n in ends else "") for n, s in zip(notes, names)) + ">" + dur[l]


header = r"""\version "2.24.4"
#(set-global-staff-size SIZE)
#(set-default-paper-size "a4")
ink = #(rgb-color 0.06 0.19 0.24)
sea = #(rgb-color 0.04 0.40 0.40)
\paper {
  left-margin = 17\mm
  right-margin = 15\mm
  top-margin = 13\mm
  bottom-margin = 15\mm
  print-page-number = ##t
  print-first-page-number = ##t
  ragged-last-bottom = ##t
  ragged-right = ##f
  last-bottom-spacing.minimum-distance = #9
  system-system-spacing.basic-distance = #17
  system-system-spacing.minimum-distance = #13
  system-system-spacing.padding = #3.5
  markup-system-spacing.padding = #4
  score-markup-spacing.padding = #4
  oddHeaderMarkup = \markup \unless \on-first-page \fill-line {
    \with-color #ink \sans \bold "HORIZONS"
    \with-color #sea \sans "LABEL"
  }
  evenHeaderMarkup = \oddHeaderMarkup
  oddFooterMarkup = \markup \fill-line {
    \with-color #sea \sans \fontsize #-1 "GHOSTS OF FLESH     /     10"
    \with-color #ink \sans \fontsize #-1 "VOVA ZAKHAROV"
    \with-color #ink \sans \bold \fromproperty #'page:page-number-string
  }
  evenFooterMarkup = \oddFooterMarkup
  bookTitleMarkup = \markup \column {
    \fill-line {
      \with-color #ink \fontsize #7 \bold "Horizons"
      \with-color #sea \sans \bold \fontsize #1 "LABEL"
    }
    \vspace #0.65
    \with-color #sea \draw-hline
    \vspace #0.6
    \fill-line {
      \with-color #ink \sans "A minor   /   Compound time"
      \with-color #ink \sans "Vova Zakharov"
    }
    \vspace #1.4
  }
}
\header { title = "Horizons" composer = "Vova Zakharov" tagline = ##f }
\layout {
  indent = INDENT\mm
  short-indent = SHORT\mm
  \context {
    \Score
    \override RehearsalMark.self-alignment-X = #LEFT
    \override RehearsalMark.break-align-symbols = #'(time-signature key-signature clef)
    \override RehearsalMark.padding = #1.9
    \override RehearsalMark.color = #sea
    \override BarNumber.color = #sea
    \override BarNumber.font-size = #-1
    \override MetronomeMark.font-size = #-1
    \override MetronomeMark.padding = #2.5
    \override InstrumentName.color = #ink
    \override InstrumentName.font-size = #-1
  }
  CONTEXT
}
"""


def write(indices, tag, label):
    full = len(indices) > 2
    duet = len(indices) == 2
    skeleton = header.replace("SIZE", "15.0" if full else "18").replace("LABEL", label)
    skeleton = skeleton.replace("INDENT", "18" if full or duet else "0").replace(
        "SHORT", "16" if full or duet else "0"
    )
    skeleton = skeleton.replace(
        "CONTEXT",
        r"\context { \Staff \RemoveAllEmptyStaves } \context { \DrumStaff \RemoveAllEmptyStaves }"
        if full
        else "",
    )
    lines = [skeleton, r"\score {", r"\new StaffGroup <<" if full or duet else "<<"]
    for i in indices:
        key = groups[i]
        drum = i == 3
        name = short[i]
        lines.append(r"\new " + ("DrumStaff" if drum else "Staff") + " ")
        if full or duet:
            lines.append(
                r'\with { instrumentName = \markup \sans \bold "'
                + name
                + r'" shortInstrumentName = \markup \sans "'
                + name
                + '" }'
            )
        lines.append(r"\drummode {" if drum else "{")
        lines.append(r'\clef "' + clefs[i] + r'" \time 12/8 ')
        if not full:
            lines.append(r"\set Score.skipBars = ##t")
        if not drum:
            lines.append(r"\key a \minor")
        if i == indices[0]:
            lines.append(r"\tempo 4. = 123")
        skip = 0
        for n, m in enumerate(scores[key], 1):
            if n <= skip:
                continue
            if n in marks and i == indices[0]:
                if n > 1:
                    lines.append(r'\bar "||"')
                lines.append(r'\mark \markup \sans \fontsize #-1 \bold "' + marks[n] + '"')
            if not full and all(
                len(scores[groups[u]][n - 1]) == 1 and not scores[groups[u]][n - 1][0][1]
                for u in indices
            ):
                skip = n
                while (
                    skip < BARS
                    and skip + 1 not in marks
                    and all(
                        len(scores[groups[u]][skip]) == 1 and not scores[groups[u]][skip][0][1]
                        for u in indices
                    )
                ):
                    skip += 1
                lines.append("R1.*" + str(skip + 1 - n) + " |")
                if i == 1 and skip == 48:
                    lines.append(r"\pageBreak")
                continue
            if i == 0 and n == 1:
                lines.append(r"\once \override TextScript.color = #ink")
            s = " ".join(symbol(cell, drum) for cell in m)
            if i == 0 and n in (1, 33, 65):
                prefix = symbol(m[0], drum)
                s = (
                    prefix
                    + r' ^\markup \small \italic "'
                    + {1: "let ring", 33: "clean", 65: "lead"}[n]
                    + '"'
                    + s[len(prefix) :]
                )
            lines.append(s + " |")
            if (full or duet) and i == indices[0] and n % 4 == 0 and n < BARS - 1:
                lines.append(r"\break")
            if not full and i == 0 and n % 4 == 0 and n < 32:
                lines.append(r"\break")
            if not full and n == 32 and i == 0:
                lines.append(r"\pageBreak")
            elif (
                not full
                and n in (8, 16, 24, 32, 40, 48, 56, 64, 72)
                and any(t[1] for t in m)
                and i == indices[0]
            ):
                lines.append(r"\break")
        lines.append(r'\bar "|." }')
    lines += [">>", "}"]
    if 3 in indices and not full:
        lines.append(r"""\markup \column {
          \vspace #1.2
          \with-color #sea \sans \bold "DRUM KEY"
          \vspace #0.4
          \sans \small "Cross on the snare line = rim. Triangle = clap. Hat with circle = open."
          \sans \small "The two crashes share the top space. The MIDI file retains their assignments."
        }""")
    (p / (tag + ".ly")).write_text("\n".join(lines) + "\n")


write(order, "00-Score", "Full score")
parts = [[0], [1], [2], [3], [4], [5, 8], [6], [7, 9]]
if len(order) > 10:
    parts.extend([[10], [11]])
for j, indices in enumerate(parts):
    name = {5: "Strings", 7: "Coda"}.get(j, labels[indices[0]])
    write(indices, f"{j + 1:02d}-" + name.replace(" ", "-"), name)
