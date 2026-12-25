"""Checks on the insert, stereo automation and master used for Studio 2.7."""

import unittest

import numpy as np
from scipy import signal

from offline import balance, band, coda, engine
from offline.band import SR


class TestBalance(unittest.TestCase):
    def test_width_is_independent_of_mono(self):
        x = np.random.default_rng(42).normal(size=(SR, 2))
        wet = x.copy()
        balance.sweep(
            wet, 1, 2, [(1.2, 1), (1.8, 1)], [(20, 0), (9999, 0)], -3, origin=1
        )
        np.testing.assert_allclose(wet.mean(axis=1), x.mean(axis=1), atol=1e-10)
        keep = slice(SR // 4, SR * 3 // 4)
        np.testing.assert_allclose(
            np.diff(wet[keep]), band.db(-3) * np.diff(x[keep]), atol=1e-10
        )

    def test_brighten_drums_only_in_the_band(self):
        y = np.sin(np.arange(SR) * (2 * np.pi * 6900 / SR))
        dry = np.column_stack((y, y))
        verse = balance.finish("Drums", dry.copy(), 71)
        chorus = balance.finish("Drums", dry.copy(), 96)
        np.testing.assert_array_equal(verse, dry)
        self.assertGreater(chorus.std(), 1.15 * dry.std())
        np.testing.assert_array_equal(chorus[:, 0], chorus[:, 1])

    def test_master_is_continuous_across_chunks(self):
        rng = np.random.default_rng(841)
        x = rng.normal(0, 0.39, (SR * 3 + 712, 2))
        u = signal.resample_poly(x, 4, 1, axis=0, window=("kaiser", 9.0))
        peaks = abs(u) > 0.62
        u[peaks] = np.sign(u[peaks]) * (
            0.62 + 0.38 * np.tanh((abs(u[peaks]) - 0.62) / 0.38)
        )
        direct = signal.resample_poly(u, 1, 4, axis=0, window=("kaiser", 9.0)) * 0.872
        np.testing.assert_allclose(band.ceiling(x), direct, atol=1e-12)
        y = band.master(x * 0.16)
        self.assertEqual(y.shape, x.shape)
        self.assertLess(abs(y).max(), 0.91)

    def test_reed_uses_velocity_and_note_off(self):
        def render(v, end):
            return coda.reed([(143, end, 55, v)], SR * 2, 143)

        early = render(72, 143.21)
        regular = render(72, 143.69)
        self.assertGreater(regular.std(), render(46, 143.69).std())
        self.assertLess(early[SR // 2 :].std(), 0.18 * regular[SR // 2 :].std())
        self.assertFalse(coda.reed([], SR, 143).any())

    def test_chorus_sustains_the_cabinet_without_lifting_rests(self):
        x = np.sin(np.arange(SR) * (2 * np.pi * 6600 / SR))
        dry = np.column_stack((x, x))
        middle = slice(SR // 4, SR * 3 // 4)

        def ratio(level):
            wet = dry * level
            balance.carry(wet, 104)
            return wet[middle].std() / (dry[middle].std() * level)

        self.assertGreater(ratio(0.003), 1.33)
        self.assertLess(ratio(0.05), 1.05)
        zero = dry * 0
        balance.carry(zero, 105)
        self.assertFalse(zero.any())

    def test_fast_low_air_releases_without_clipping_the_pad(self):
        notes = [(0, 38, 84), (SR // 2, 38, 0)]

        def tail(shape):
            y = engine.render("HzAir", [0.5, 0.05, shape, 0.5], SR, notes)
            return y[SR * 3 // 4 :].std() / y[SR // 4 : SR // 2].std()

        self.assertLess(tail(0.81), 0.01)
        self.assertGreater(tail(0.5), 0.1)
