"""Drummer's stand part. Separate the foot from the hands on the same kit staff."""

import mido
from scoredata import BARS, SIZE, marks, song

KEY = r"""
\markup \with-color #sea \sans \bold \small "KIT KEY"
\score {
  \new DrumStaff \with {
    \remove "Time_signature_engraver"
    \override TextScript.font-size = #-1
    \override TextScript.font-family = #'sans
    \override TextScript.color = #ink
    \override TextScript.staff-padding = #1.8
    \override TextScript.self-alignment-X = #CENTER
  } \drummode {
    \cadenzaOn \stemDown
    bd4_"Kick" \stemUp sn_"Snare" ss_"Rim" hc_"Clap" \bar "|"
    tommh_"Tom 1" tomml_"Tom 2" toml_"Tom 3" tomfh_"Floor 1" tomfl_"Floor 2" \bar "|"
    hh_"Hat" hho_"Open" cymca_"Crash L" cymcb_"Crash R" \bar "|"
  }
  \layout {
    indent = 0
    ragged-right = ##f
    \context { \Score \omit BarNumber }
  }
}
"""
BREAKS = (12, 16, 20, 24, 28, 32, 44, 48, 52, 56, 60, 64, 68, 72)


def layers(measure):
    """Regroup a quantized measure into two voices. Group by dotted beat."""
    result = []
    for kick in (False, True):
        layer = {}
        for _, notes, left, _, tick in measure:
            hit = [n for n in notes if (n == 36) == kick and n not in left]
            if hit:
                layer[tick] = hit
        if not layer:
            result.append([])
            continue
        cells = []
        for beat in range(0, SIZE, 6):
            at = beat
            while at < beat + 6:
                stop = min((n for n in layer if at < n < beat + 6), default=beat + 6)
                length = next(d for d in (6, 4, 3, 2, 1) if at + d <= stop)
                cells.append((length, layer.get(at, []), set(), set(), at))
                at += length
        result.append(cells)
    return result


def timecode(bar):
    seconds = round(song.pickup + (bar - 1) * 4 * song.tempo / 1e6)
    return f"{seconds // 60}:{seconds % 60:02}"


def chart(header, measures, symbol):
    header = (
        header.replace("SIZE", "18")
        .replace("LABEL", "Drum kit")
        .replace("INDENT", "0")
        .replace("SHORT", "0")
        .replace("CONTEXT", "")
        .replace(
            "A minor   /   Compound time",
            "12/8     /     Stems up for hands, down for kick",
        )
        .replace("ragged-last-bottom = ##t", "ragged-last-bottom = ##f")
        .replace("basic-distance = #17", "basic-distance = #14")
        .replace("minimum-distance = #13", "minimum-distance = #10")
        .replace("padding = #3.5", "padding = #2.2")
        .replace("top-margin = 13", "top-margin = 16")
        .replace("bottom-margin = 15", "bottom-margin = 17")
        .replace(
            "print-page-number = ##t",
            """print-page-number = ##t
  top-system-spacing.minimum-distance = #14
  last-bottom-spacing.padding = #3""",
        )
    )
    lines = [
        header,
        KEY,
        r"hands = \drummode {",
        r"\time 12/8 \set Score.skipBars = ##t \tempo 4. = 123",
        r"\set Timing.beatStructure = 3,3,3,3",
    ]
    feet = [r"foot = \drummode {"]
    skip = 0
    for bar, measure in enumerate(measures, 1):
        if bar <= skip:
            continue
        if bar in marks:
            if bar > 1:
                lines.append(r'\bar "||"')
            lines.append(
                r'\mark \markup \sans \small \bold "'
                + marks[bar]
                + "    "
                + timecode(bar)
                + '"'
            )
        upper, lower = layers(measure)
        if not upper and not lower:
            skip = bar
            while (
                skip < BARS
                and skip + 1 not in marks
                and not any(layers(measures[skip]))
            ):
                skip += 1
            lines.append(f"R1.*{skip - bar + 1} |")
            feet.append(f"s1.*{skip - bar + 1} |")
        else:
            for part, staff in [(upper, lines), (lower, feet)]:
                # A silent beat needs only one visible rest. Keep shorter
                # kick rests so that delayed entries still read precisely.
                text = (
                    " ".join(
                        "s4."
                        if staff is feet and not cell[1] and cell[0] == 6
                        else symbol(cell, True)
                        for cell in part
                    )
                    if part
                    else "s1."
                )
                staff.append(text + " |")
        if bar == 33:
            lines.append(r"\pageBreak")
        elif bar in BREAKS:
            lines.append(r"\break")
    lines += [
        r'\bar "|." }',
        *feet,
        r"}",
        r"""\score {
  \new DrumStaff <<
    \new DrumVoice { \voiceOne \hands }
    \new DrumVoice { \voiceTwo \foot }
  >>
}""",
    ]
    return "\n".join(line.rstrip() for line in "\n".join(lines).splitlines()) + "\n"


def performance_midi(midi, destination):
    """Keep the original tempo lead-in, microtiming, velocities and kit channel."""
    source = mido.MidiFile(midi, charset="utf8")
    (kit,) = [t for t in source.tracks if t.name == "Drums"]
    out = mido.MidiFile(type=1, ticks_per_beat=source.ticks_per_beat, charset="utf8")
    out.tracks.extend([source.tracks[0], kit])
    out.save(destination)
