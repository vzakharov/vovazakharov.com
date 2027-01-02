"""Protect the optional finger attack and avoid changing the rest of the verse."""

import unittest

import numpy as np

from offline.band import SR
from offline.soft_chords import brush, shade


class SoftChords(unittest.TestCase):
    def test_only_three_attacks(self):
        x = brush(np.ones(7 * SR), 72)
        self.assertEqual(len(np.flatnonzero(np.diff((x < 0.99).astype(int)) == 1)), 3)
        self.assertEqual(x[:SR].min(), 1)
        self.assertGreaterEqual(x.min(), 0.09)
        self.assertLess(x[round(2.416 * SR)], 0.10)
        self.assertTrue((x[5 * SR :] == 1).all())

    def test_top_end_rolls_off_after_first_answer(self):
        t = np.arange(SR * 8) / SR
        y = np.sin(t * (2 * np.pi * 2650))
        stereo = np.column_stack((y, y))
        soft = shade(stereo.copy(), 71)
        np.testing.assert_array_equal(stereo[: 2 * SR], soft[: 2 * SR])
        np.testing.assert_array_equal(stereo[-SR // 2 :], soft[-SR // 2 :])
        self.assertLess(soft[4 * SR : 5 * SR].std(), stereo.std() * 0.27)
        self.assertFalse(shade(stereo * 0, 71).any())
