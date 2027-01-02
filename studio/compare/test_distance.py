"""Check the spectral distance measure independently of the song."""

import unittest

import numpy as np
from distance import band_level, distance, profile


class TestDistance(unittest.TestCase):
    def test_equal_weight_and_reference_mask(self):
        reference = np.array([[-60.0, -52.0, -30.0]])
        candidate = np.array([[-20.0, -56.0, -28.0]])
        self.assertAlmostEqual(distance(reference, candidate), 3)
        with self.assertRaises(ValueError):
            distance(reference, candidate, floor=-10)

    def test_uniform_gain(self):
        for rate in [44100, 48000]:
            sine = np.sin(np.arange(rate * 2) * (2 * np.pi * 6000 / rate))
            x = np.column_stack((sine, -sine))
            self.assertAlmostEqual(band_level(x, rate), -3.0103, places=3)
            reference = profile(x, rate)
            self.assertEqual(reference.shape, (1, 28))
            self.assertAlmostEqual(
                distance(reference, profile(x * 0.5, rate)), 6.0206, places=3
            )
