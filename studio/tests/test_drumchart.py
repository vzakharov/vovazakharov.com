"""Verify the standalone kit part against the performance rather than page geometry."""

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import mido

ROOT = Path(__file__).resolve().parents[1] / "songs" / "horizons"
with patch.object(sys, "path", [str(ROOT), *sys.path]):
    from drumchart import layers, performance_midi
    from scoredata import SIZE, scorebook, song, stamp


class Drums(unittest.TestCase):
    def test_onsets(self):
        actual = []
        for i, measure in enumerate(scorebook()[0]["Drums"]):
            for foot, layer in enumerate(layers(measure)):
                if layer:
                    self.assertEqual(sum(row[0] for row in layer), SIZE)
                for d, hits, _, _, pos in layer:
                    self.assertLessEqual(pos % 6 + d, 6)
                    for n in hits:
                        self.assertEqual(n == 36, bool(foot))
                        actual.append((i * SIZE + pos, n))
        expected = [(stamp("Drums", a), n) for a, _, n, _ in song.parts["Drums"]]
        self.assertCountEqual(actual, expected)

    def test_extract(self):
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work)
            song.midi(folder)
            src, dst = folder / "Horizons.mid", folder / "kit.mid"
            performance_midi(src, dst)
            full, kit = mido.MidiFile(src), mido.MidiFile(dst)
            self.assertEqual(kit.ticks_per_beat, full.ticks_per_beat)
            self.assertEqual(
                kit.tracks,
                [full.tracks[0], next(t for t in full.tracks if t.name == "Drums")],
            )
