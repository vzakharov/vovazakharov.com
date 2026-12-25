"""Protect the bass pickup's timing, hand motion and audibility on small speakers."""

import unittest

import numpy as np

from offline.band import SR, hip
from offline.bass_hand import gesture, play
from offline.horizons import SONG, Session


class BassHand(unittest.TestCase):
    def setUp(self):
        self.notes = np.asarray(Session(SONG, "Tight break").parts["Bass"])

    def test_sustain_and_attack(self):
        x = play(np.zeros(2 * SR), self.notes, origin=93)
        onset = 93 + np.flatnonzero(abs(x) > 0.003)[0] / SR
        self.assertAlmostEqual(onset, 93.971, delta=0.003)
        note = x[round(0.971 * SR) : round(1.871 * SR)]
        self.assertAlmostEqual(np.argmax(abs(np.fft.rfft(note, SR))), 55, delta=1)
        self.assertGreater(hip(note, 190, 4).std(), 0.018)
        edge = hip(note, 1100, 4)
        self.assertGreater(edge[: SR // 24].std(), 3 * edge[len(note) // 2 :].std())
        self.assertLess(abs(x).max(), 0.6)

    def test_preview_includes_slide_and_release(self):
        x = play(np.zeros(2 * SR), self.notes, 48)
        preview = play(np.zeros(SR), self.notes, 48.5)
        np.testing.assert_array_equal(x[SR // 2 : 3 * SR // 2], preview)

    def test_break_follows_the_toms_and_keeps_midi_edits(self):
        self.assertAlmostEqual(gesture(125.320, 125.605, 33)[0], 125.271)
        self.assertAlmostEqual(gesture(126.030, 126.231, 33)[0], 125.908)
        self.assertAlmostEqual(gesture(126.276, 126.719, 45)[0], 126.245)
        self.assertEqual(gesture(125.341, 125.605, 33), (125.341, 125.605))

    def test_build_keeps_the_existing_pressure_pattern(self):
        original = np.random.default_rng(42).normal(0, 0.07, 3 * SR)
        np.testing.assert_array_equal(play(original, self.notes, 79), original)
