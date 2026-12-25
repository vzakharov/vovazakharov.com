"""Fret assignments and the portable tabs should reproduce the same notes."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree as ET

with patch.object(
    sys,
    "path",
    [str(Path(__file__).resolve().parents[1] / "songs" / "horizons"), *sys.path],
):
    from tabs import CS, DROP_A, E, engrave, fingering, material, musicxml


def pitch(node, prefix=""):
    steps = dict(zip("CDEFGAB", (0, 2, 4, 5, 7, 9, 11), strict=True))
    step = steps[node.findtext(prefix + "step")]
    shift = int(node.findtext(prefix + "alter", "0"))
    return step + shift + 12 * (int(node.findtext(prefix + "octave")) + 1)


class TestTabs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parts = material()

    def test_positions(self):
        for name, bars in self.parts.items():
            for tuning in [DROP_A] if name == "Bass" else [E, CS]:
                previous = {}
                for m in fingering(name, bars, tuning):
                    self.assertEqual(sum(row[0] for row in m), 24)
                    for _, chord, tied, _ in m:
                        self.assertEqual(len(chord), len(set(chord.values())))
                        for k in tied:
                            self.assertEqual(chord[k], previous[k])
                        frets = [p - tuning[s - 1] for p, s in chord.items()]
                        self.assertTrue(all(0 <= f <= 18 for f in frets))
                        pressed = [n for n in frets if n]
                        if pressed:
                            self.assertLessEqual(max(pressed) - min(pressed), 3)
                        previous = chord
                text = engrave(name, bars, tuning)
                self.assertIn("stringTunings", text)
                self.assertIn(r"\tabFullNotation", text)
                self.assertEqual(text.count(r"\new TabStaff"), 1)
                self.assertNotIn(r"\new Staff", text)
                self.assertIn("2:05", text)

    def test_notation(self):
        doc = ET.fromstring(musicxml(self.parts, None, "Notation"))
        self.assertEqual(len(doc.findall("part")), len(self.parts))
        self.assertIsNone(doc.find(".//technical"))
        for entry, part in zip(
            doc.findall("part-list/score-part"), doc.findall("part"), strict=True
        ):
            key = entry.findtext("part-name")
            text = engrave(key, self.parts[key], None)
            self.assertNotIn("TabStaff", text)
            self.assertEqual(text.count(r"\new Staff"), 1)
            self.assertIn("2:05", text)
            attrs = part.find("measure/attributes")
            self.assertEqual(attrs.findtext("clef/sign"), "F" if key == "Bass" else "G")
            self.assertEqual(attrs.findtext("transpose/octave-change"), "-1")
            for cells, measure in zip(
                self.parts[key], part.findall("measure"), strict=True
            ):
                heard = [
                    pitch(n.find("pitch")) - 12
                    for n in measure.findall("note[pitch]")
                    if n.find("tie[@type='stop']") is None
                ]
                self.assertEqual(
                    heard,
                    [k for _, ns, tied, _, _ in cells for k in ns if k not in tied],
                )

    def test_playback_pitch(self):
        for tuning in [E, CS, DROP_A]:
            doc = ET.fromstring(musicxml(self.parts, tuning, "Test"))
            for entry, part in zip(
                doc.findall("part-list/score-part"), doc.findall("part"), strict=True
            ):
                key = entry.findtext("part-name")
                expected = self.parts[key]
                opens = part.findall("measure/attributes/staff-details/staff-tuning")
                self.assertEqual(
                    tuple(pitch(n, "tuning-") for n in opens), tuning[::-1]
                )
                for cells, measure in zip(
                    expected, part.findall("measure"), strict=True
                ):
                    heard = []
                    for note in measure.findall("note[pitch]"):
                        tech = note.find("notations/technical")
                        k = pitch(note.find("pitch"))
                        string = int(tech.findtext("string"))
                        self.assertEqual(
                            tuning[string - 1] + int(tech.findtext("fret")), k
                        )
                        if note.find("tie[@type='stop']") is None:
                            heard.append(k)
                    self.assertEqual(
                        heard,
                        [k for _, ns, tied, _, _ in cells for k in ns if k not in tied],
                    )
