"""Protect the stick landing after the double kick and the descending tom heads."""

import unittest

import numpy as np

from offline.band import SR
from offline.fill import perform
from offline.horizons import SONG, Session


class Fill(unittest.TestCase):
    def setUp(self):
        self.notes = np.asarray(Session(SONG, "Tight break").parts["Drums"])

    def test_roll_and_midi_edits(self):
        wet = np.zeros((2 * SR, 2))
        x = perform(wet, self.notes, 46)
        self.assertFalse(wet.any())
        for a, frequency in zip([0.708, 0.789, 0.874, 0.951], [127, 120, 113, 107]):
            start = round(a * SR)
            self.assertGreater(x[start : start + 440].std(), 0.045)
            body = x[start + 530 : start + 3200].mean(axis=1)
            freq = abs(np.fft.rfft(body * np.hanning(len(body)), SR)).argmax()
            self.assertAlmostEqual(freq, frequency, delta=3)
        edited = self.notes[abs(self.notes[:, 0] - 46.708) > 0.003]
        without = perform(wet, edited, 46)
        i = round(0.709 * SR)
        self.assertLess(without[i : i + 735].std(), x[i : i + 735].std() * 0.1)

    def test_local_and_repeatable(self):
        wet = np.random.default_rng(42).normal(size=(3 * SR, 2)) * 0.05
        x = perform(wet, self.notes, 45)
        np.testing.assert_array_equal(x[:SR], wet[:SR])
        np.testing.assert_array_equal(x[SR:], perform(wet[SR:], self.notes, 46))
        np.testing.assert_array_equal(x[round(2.6 * SR) :], wet[round(2.6 * SR) :])
        no_toms = self.notes[~np.isin(self.notes[:, 2], [43, 45, 48])]
        np.testing.assert_array_equal(perform(wet, no_toms, 45), wet)
