"""Protect the separate dry tracks, stock routing and short alternate takes."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from offline import air, alternate, pedal, pull
from offline.band import SR
from offline.band_take import LOW, PAD, VOCAL, arrangement
from offline.horizons import DIRECT
from offline.session import midi_events, write_project


class BandTake(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.song = arrangement()

    def test_project_and_alternate(self):
        with TemporaryDirectory() as folder:
            dest = Path(folder)
            write_project(self.song, dest, (*DIRECT, *LOW), (VOCAL,))
            text = (dest / "Horizons.RPP").read_text()
            self.assertEqual(text.count("<SOURCE MIDI"), 14)
            self.assertEqual(text.count(' DI.flac"'), 8)
            self.assertEqual(text.count('FILE "Media/Guide vocal.flac"'), 1)
            alt = alternate.routes(text)
            self.assertEqual(alt.count('FILE "Alternates/'), 3)
            self.assertEqual(alt.replace('FILE "Alternates/', 'FILE "Media/'), text)
            with self.assertRaises(ValueError):
                alternate.routes(alt)
            for part in (*LOW, PAD):
                events = midi_events(dest / "Horizons.mid", part)
                np.testing.assert_allclose(
                    events, self.song.parts[part], rtol=0, atol=0.000128
                )

    def test_air_decays(self):
        bed = air.pad(self.song.parts[PAD], 18 * SR)
        self.assertGreater(bed[SR : 12 * SR].std(), 0.0001)
        self.assertFalse(bed[round(17.5 * SR) :].any())

    def test_pull_off_is_local_and_obeys_note_edits(self):
        dry = np.zeros((5 * SR, 2))
        part = self.song.parts["Lead"]
        retake = pull.play(dry, part)
        self.assertFalse(dry.any())
        self.assertFalse(retake[: 3 * SR].any())
        self.assertFalse(retake[round(4.2 * SR) :].any())
        self.assertGreater(retake[3 * SR : 4 * SR].std(), 0.002)
        self.assertFalse(pull.play(dry, [row for row in part if row[2] != 71]).any())

    def test_pedal_respects_tom_fill_and_silence(self):
        notes = self.song.parts["Drums"]
        wet = np.random.default_rng(42).normal(0, 0.03, (3 * SR, 2))
        self.assertFalse(pedal.shells(np.zeros_like(wet), notes, 45).any())
        short = wet[:7]
        self.assertIs(pedal.shells(short, notes, 45), short)
        y = pedal.shells(wet, notes, 45)
        self.assertGreater((y[:SR] - wet[:SR]).std(), 0.001)
        fill = slice(round(1.69 * SR), round(1.99 * SR))
        np.testing.assert_array_equal(y[fill], wet[fill])
        tight = pedal.shells(wet, notes, 45, tight=True)
        self.assertGreater((y[:SR] - tight[:SR]).std(), 0.001)
        np.testing.assert_array_equal(tight[fill], wet[fill])
