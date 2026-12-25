"""Protect the kick clock, hat pedal and fill in the right-hand take."""

import unittest

import numpy as np

from offline.band import SR
from offline.hat_hand import hand, perform


class HatHand(unittest.TestCase):
    def test_pedal_stops_both_strokes(self):
        notes = [(32.367, 32.406, 46, 93)]
        pedal = [(32.71, 32.75, 44, 72)]
        loose = hand(notes, SR, 32)
        closed = hand(notes + pedal, SR, 32)
        self.assertGreater(loose[round(0.9 * SR) :].std(), 0.002)
        self.assertLess(closed[round(0.9 * SR) :].std(), 1e-8)
        np.testing.assert_allclose(
            loose[: round(0.68 * SR)], closed[: round(0.68 * SR)], atol=1e-14
        )

    def test_protect_fill_and_unrelated_sections(self):
        notes = [
            (45.080, 45.119, 46, 92),
            (46.058, 46.097, 46, 96),
            (46.384, 46.423, 42, 74),
        ]
        wet = np.random.default_rng(42).normal(size=(3 * SR, 2)) * 0.05
        retake = perform(wet, notes, 45)
        self.assertGreater((retake[:SR] - wet[:SR]).std(), 0.004)
        region = slice(round(1.3 * SR), round(2.3 * SR))
        np.testing.assert_array_equal(retake[region], wet[region])
        np.testing.assert_array_equal(perform(wet, notes, 45), retake)
        self.assertIs(perform(wet, [], 45), wet)
        self.assertIs(perform(wet, notes, 120), wet)

    def test_single_stroke_changes_the_rebound(self):
        notes = [(32.367, 32.406, 46, 93)]
        normal = hand(notes, 2 * SR, 32)
        single = hand(notes, 2 * SR, 32, tight=True)
        section = slice(round(0.87 * SR), round(0.92 * SR))
        self.assertGreater((normal[section] - single[section]).std(), 0.001)
        self.assertFalse(single[: SR // 4].any())
