"""Check the tom fill alignment, continuity between takes and matched mastering."""

import unittest

import numpy as np
import pyloudnorm as pyln

from offline.band import SR
from offline.horizons import SONG, Session
from offline.master_pair import matched
from offline.tight_break import PUNCHES, punch


class Takes(unittest.TestCase):
    def test_downbeats(self):
        song = Session(SONG, "Tight break")
        for key, (_, start, stop, _) in PUNCHES.items():
            beat = 127.213 if key == "Bass" else 126.237
            attacks = [a for a, b, _, _ in song.parts[key] if start < a < stop]
            self.assertTrue(attacks)
            self.assertLess(max(abs(a - beat) for a in attacks), 0.06)

    def test_crossfade(self):
        for shape in [(SR,), (SR, 2)]:
            x = np.zeros(shape)
            y = np.ones(shape)
            z = punch(x, y, (0.1, 0.2, 0.7, 0.8))
            self.assertFalse(x.any())
            self.assertFalse(z[: SR // 10].any() or z[4 * SR // 5 :].any())
            self.assertTrue((z[SR // 5 : 7 * SR // 10] == 1).all())
            self.assertLess(abs(np.diff(z, axis=0)).max(), 0.0003)

    def test_level_match_and_headroom(self):
        x = np.random.default_rng(42).standard_normal((SR, 2)) * 0.11
        x[1000] = 0.94
        a, b = matched(x)
        lu = pyln.Meter(SR).integrated_loudness
        self.assertAlmostEqual(lu(a), lu(b), places=4)
        self.assertLess(max(abs(a).max(), abs(b).max()), 0.892)
        self.assertGreater((a - b).std(), 0.001)
        with self.assertRaises(ValueError):
            matched(np.zeros_like(x))
