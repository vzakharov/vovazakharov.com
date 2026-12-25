"""Verify the guitar performances and the bounds of the section automation."""

import unittest

import numpy as np

from offline import accompaniment, entrance, legato, ring, strokes
from offline.band import SR


class TestPhrasing(unittest.TestCase):
    def test_lead_follows_midi(self):
        phrase = np.array([[126.46, 126.83, 72, 78], [126.84, 127.10, 71, 79]])
        dry = strokes.lead_di(phrase, 3 * SR)
        np.testing.assert_array_equal(dry, strokes.lead_di(phrase, 3 * SR))
        self.assertFalse(dry[:SR].any())
        self.assertGreater((dry[:, 0] - dry[:, 1]).std(), 0.001)
        self.assertFalse(strokes.lead_di(phrase[:0], 3 * SR).any())
        softer = phrase.copy()
        softer[:, 3] *= 0.5
        self.assertLess(strokes.lead_di(softer, 3 * SR).std(), dry.std() * 0.7)
        np.testing.assert_array_equal(phrase[:, 2], [72, 71])

    def test_lead_insert_has_no_performance_of_its_own(self):
        self.assertLess(abs(legato.reamp_lead(np.zeros((SR, 2)))).max(), 1e-10)

    def test_clean_sustain_is_local(self):
        t = np.arange(SR) / SR
        x = 0.1 * np.sin(2 * np.pi * 440 * t)
        pair = np.column_stack([x, x])
        for start in [14, 63]:
            np.testing.assert_array_equal(ring.swell(pair, t + start), pair)
        self.assertGreater(ring.swell(pair, t + 48).std(), pair.std() * 1.3)
        self.assertFalse(ring.swell(pair * 0, t + 48).any())

    def test_chord_players(self):
        notes = np.array([[a, a + 0.24, k, 75] for a in [86.1, 86.38] for k in [57, 62, 64]])
        left, right = [entrance.strings(notes, i, SR, 86) for i in [0, 1]]
        for player in [left, right]:
            self.assertGreater(player.std(), 0.001)
        self.assertGreater((left - right).std(), 0.001)
        self.assertFalse(entrance.strings(notes[:0], 0, SR, 86).any())

    def test_bass_octave_is_local(self):
        t = np.arange(3 * SR) / SR
        x = np.sin(2 * np.pi * 55 * t) + np.sin(2 * np.pi * 110 * t)
        dry = np.column_stack([x, x])
        wet = accompaniment.octave(dry, origin=127)
        outside = (t < 1.38) | (t > 2.22)
        np.testing.assert_array_equal(dry[outside], wet[outside])
        middle = (t >= 1.6) & (t < 2)
        spectrum = abs(np.fft.rfft(wet[middle, 0]))
        self.assertGreater(spectrum[44], spectrum[22])
