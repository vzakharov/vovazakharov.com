"""Check the visual analysis using generated test signals."""

import unittest
from base64 import b64decode

import numpy as np
from report import MAX_HZ, MIN_HZ, ROWS, envelopes, spectrogram, width


class TestReport(unittest.TestCase):
    def test_spectral_energy(self):
        for rate in [44100, 48000]:
            for hz in [90, 660, 6000]:
                wave = np.sin(np.arange(rate) * 2 * np.pi * hz / rate).astype("float32")
                stereo = np.column_stack((wave, -wave))
                powers = spectrogram(stereo, rate, np.array([0.5]))[0]
                self.assertAlmostEqual(powers.sum(), 0.5, places=4)
                peak = MIN_HZ * (MAX_HZ / MIN_HZ) ** ((powers.argmax() + 0.5) / ROWS)
                self.assertLess(abs(peak / hz - 1), 0.04)

    def test_width(self):
        x = np.zeros((44100, 2), dtype="float32")
        self.assertEqual(width(x, 44100, 7), [None] * 7)
        x[:, 0] = 0.75
        x[:, 1] = 0.25
        self.assertEqual(width(x, 44100, 7), [-6.0] * 7)

    def test_wave_extrema(self):
        x = np.zeros((90, 2), dtype="float32")
        x[0, 0] = -1
        x[87, 1] = 1
        x[89, 0] = 0.5
        samples = np.frombuffer(b64decode(envelopes(x, 44100)), dtype="<i2")
        self.assertEqual(samples.tolist(), [-32767, 32767, 0, 16384])
