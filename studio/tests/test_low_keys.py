"""Protect first-verse note changes and the low register of the room return."""

import unittest

import numpy as np

from offline import low_keys
from offline.band import SR
from offline.horizons import SONG
from session import Session


class TestLowKeys(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.notes = np.asarray(Session(SONG).parts["Low keys"])
        cls.dry = np.zeros((18 * SR, 2), dtype=np.float32)
        cls.line = low_keys.perform(cls.dry, cls.notes, origin=62)

    def test_change_does_not_smear_the_next_note(self):
        def strength(start, pair):
            # Fit both tones at once. C2 and D2 are less than 9 Hz apart.
            t = np.arange(round(0.096 * SR)) / SR
            phases = 2 * np.pi * t[:, None] * np.asarray(pair)
            basis = np.column_stack((np.sin(phases), np.cos(phases)))
            i = round((start - 62) * SR)
            coeff = np.linalg.lstsq(basis, self.line[i : i + len(t), 0], rcond=None)[0]
            return np.hypot(coeff[:2], coeff[2:])

        for t, pair in [(74.456, (73.1, 65.27)), (76.431, (65.27, 82.22))]:
            old, new = strength(t - 0.145, pair)
            self.assertGreater(old, 0.02)
            self.assertGreater(old, 8 * new)
            old, new = strength(t + 0.046, pair)
            self.assertGreater(new, 0.02)
            self.assertGreater(new, 8 * old)

    def test_edits_and_stereo(self):
        self.assertFalse(self.dry.any())
        np.testing.assert_array_equal(self.line[:, 0], self.line[:, 1])
        edited = self.notes.copy()
        edited[-1, 2] += 1
        self.assertIs(low_keys.perform(self.dry, edited, origin=62), self.dry)
        edited = self.notes.copy()
        edited[0, 0] += 0.05
        self.assertIs(low_keys.perform(self.dry, edited, origin=62), self.dry)
        edited = self.notes.copy()
        edited[-1, 3] *= 0.5
        softer = low_keys.perform(self.dry, edited, origin=62)
        np.testing.assert_array_equal(softer[: 14 * SR], self.line[: 14 * SR])
        last = slice(15 * SR, 16 * SR)
        self.assertAlmostEqual(
            softer[last].std() / self.line[last].std(), 0.5**1.25, places=5
        )

    def test_room_keeps_high_width_and_mono_sum(self):
        t = np.arange(SR) / SR
        mid = np.sin(2 * np.pi * 73 * t)
        bass = np.sin(2 * np.pi * 80 * t)
        upper = np.sin(2 * np.pi * 650 * t)
        wet = np.column_stack((mid + bass + upper, mid - bass - upper))
        x = low_keys.narrow(wet)
        np.testing.assert_allclose(x.mean(axis=1), mid, atol=1e-14)
        residual = (x[:, 0] - x[:, 1]) * 0.5 - upper
        self.assertLess(residual[SR // 10 : -SR // 10].std(), 0.05)
