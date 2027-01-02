"""Check the playing gestures separately from the offline amplifiers."""

import unittest

import numpy as np

from offline import double, drive, entrance, pick, verse_bass
from offline.band import SR


class TestDynamics(unittest.TestCase):
    def test_strikes(self):
        basis = np.zeros(SR)
        chord = np.array([[0.10, 0.30, 45, 99], [0.10, 0.30, 52, 94], [0.31, 0.46, 45, 88]])
        layer = drive.scrape(basis.copy(), 0, chord)
        np.testing.assert_array_equal(drive.scrape(basis.copy(), 0, chord), layer)
        self.assertFalse(layer[:1500].any())
        self.assertFalse(layer[-5000:].any())
        self.assertGreater(layer.std(), 0.01)
        self.assertGreater((drive.scrape(basis.copy(), 1, chord) - layer).std(), 0.001)
        for part in (0, 1):
            wet = drive.amp(layer, part)
            self.assertGreater(wet[:, part].std(), 2 * wet[:, 1 - part].std())

    def test_band_entry(self):
        dry = 0.042 * np.sin(2 * np.pi * 440 * np.arange(SR * 18) / SR)
        clean = pick.room(dry) * 0.55
        wet = double.reamp(dry)
        np.testing.assert_array_equal(wet[: 15 * SR], clean[: 15 * SR])
        self.assertGreater(wet[-SR:].std(), clean[-SR:].std())

    def test_pickup_and_insert(self):
        dry = np.zeros(11 * SR)
        notes = np.array([[86.45, 86.99, 62, 70], [86.45, 86.99, 64, 67], [93.97, 94.2, 45, 101]])
        y = entrance.pickup(dry, 0, notes, origin=84)
        self.assertFalse(y[: 2 * SR].any())
        self.assertGreater(y[2 * SR : 3 * SR].std(), 0.001)
        self.assertGreater(y[9 * SR : 10 * SR].std(), 0.0001)
        self.assertFalse(entrance.pickup(dry, 0, notes[:0], origin=84).any())
        self.assertFalse(entrance.pickup(dry, 0, notes[:-1], origin=84)[9 * SR :].any())
        mute = np.zeros((len(dry), 2))
        self.assertLess(abs(entrance.process(mute, dry, 0, origin=84)).max(), 1e-10)
        self.assertGreater(entrance.process(mute, y, 0, origin=84).std(), 0.001)

    def test_held_bass(self):
        t = np.arange(2 * SR) / SR

        def sound(key, v):
            return verse_bass.sustain(t, key, v, 1.6, 0.16)

        fundamental = sound(33, 99)
        self.assertLess(abs(fundamental[-1000:]).max(), 1e-8)
        self.assertLess(sound(33, 49).std(), 0.6 * fundamental.std())

        def strongest(x):
            return np.fft.rfftfreq(len(x), 1 / SR)[abs(np.fft.rfft(x)).argmax()]

        self.assertAlmostEqual(strongest(sound(45, 99)) / strongest(fundamental), 2, delta=0.07)
        self.assertEqual(len(np.flatnonzero(np.diff(np.sign(np.diff(verse_bass.pressure(t)[0]))) < 0)), 12)
