"""Protect cymbal decay, drum timing and the pre-chorus groove."""

import unittest

import numpy as np

from offline import bronze, engine, entrance, pocket, shells
from offline.band import SR
from offline.horizons import SONG
from session import Session


class TestGroove(unittest.TestCase):
    def setUp(self):
        self.song = Session(SONG)

    def test_crash_opens_then_decays(self):
        crash = bronze.cymbal(49, 110, 0)
        np.testing.assert_array_equal(crash, bronze.cymbal(49, 110, 0))
        self.assertLess(np.corrcoef(crash.T)[0, 1], 0.9)
        self.assertLess(abs(crash[-1]).max(), 1e-14)
        self.assertGreater(crash.std(), bronze.cymbal(49, 70, 0).std())
        self.assertGreater((crash - bronze.cymbal(57, 110, 1)).std(), crash.std())

        def level(a, b):
            return crash[round(a * SR) : round(b * SR)].std()

        self.assertGreater(level(0.08, 0.20), 1.3 * level(0.021, 0.04))
        self.assertLess(level(1.2, 1.44), 0.09 * level(0.08, 0.20))

    def test_pedal_stops_the_hat_only(self):
        hits = [(0.01, 0.2, 46, 93), (0.18, 0.21, 49, 116), (0.236, 0.266, 44, 80)]
        out = bronze.overheads(hits, SR)
        open_pair = bronze.overheads(hits[:-1], SR)
        np.testing.assert_array_equal(out[: SR // 5], open_pair[: SR // 5])
        self.assertGreater((out - open_pair)[SR // 3 :].std(), 0.001)
        i = round(SR * 0.18)
        crash = bronze.cymbal(49, 116, 1)[: SR - i]
        np.testing.assert_allclose(out[i:][SR // 3 :], crash[SR // 3 :], atol=1e-10)

    def test_no_second_crash_from_the_shells(self):
        self.song.parts["Drums"] = [(1.0, 1.1, 49, 108)]
        self.assertTrue(engine.instrument(self.song, "Drums", 2 * SR).any())
        self.assertFalse(engine.instrument(self.song, "Drums", 2 * SR, bronze.PLATES).any())
        self.assertFalse(shells.heads(np.zeros((SR, 2)), [(0.1, 0.2, 49, 108)]).any())

    def test_first_downstroke(self):
        for part, key in enumerate(["Rhythm", "Rhythm II"]):
            dry = entrance.pickup(
                np.zeros(11 * SR), part, np.asarray(self.song.parts[key]), origin=84
            )
            onset = 84 + np.flatnonzero(abs(dry) > 0.002)[0] / SR
            self.assertAlmostEqual(onset, 85.169, delta=0.010)
            self.assertFalse(dry[round(8.7 * SR) : 9 * SR].any())

    def test_bass_follows_the_toms_and_respects_edits(self):
        notes = np.asarray(self.song.parts["Bass"])
        dry = np.zeros(4 * SR)
        x = pocket.bass(dry, notes, origin=124)
        self.assertFalse(x[:SR].any() or x[3 * SR :].any())
        self.assertGreater(x[round(1.70 * SR) : round(1.85 * SR)].std(), 0.07)
        answer = x[round(2.30 * SR) : round(2.63 * SR)]
        self.assertAlmostEqual(abs(np.fft.rfft(answer, SR)).argmax(), 110, delta=1)
        edited = notes[abs(notes[:, 0] - 125.32) > 0.001]
        np.testing.assert_array_equal(pocket.bass(dry, edited, origin=124), dry)

    def test_fill_leaves_room_for_ringing_strings(self):
        for part, key in enumerate(("Rhythm", "Rhythm II")):
            dry = np.zeros(4 * SR)
            notes = np.asarray(self.song.parts[key])
            y = pocket.rhythm(dry, part, notes, origin=124)
            for start in [1.32, 1.37, 1.51, 1.54, 1.86, 2.18]:
                i = round(start * SR)
                self.assertGreater(y[i : i + 1323].std(), 0.012)
            self.assertFalse(y[: round(0.84 * SR)].any() or y[round(2.48 * SR) :].any())
            notes[abs(notes[:, 0] - 125.432) < 0.01, 2] += 1
            np.testing.assert_array_equal(pocket.rhythm(dry, part, notes, origin=124), dry)

    def test_shells_keep_the_old_backbeat(self):
        x = np.random.default_rng(42).normal(size=(SR, 2))
        hits = [(0.1, 0.2, 36, 101), (0.5, 0.6, 38, 116)]
        np.testing.assert_array_equal(shells.heads(x, hits), x)
        hits.insert(1, (0.411, 0.43, 43, 98))
        heard = shells.heads(x, hits)
        self.assertFalse(np.array_equal(heard, x))
        np.testing.assert_array_equal(heard[SR // 2 : SR // 2 + 2400], x[SR // 2 : SR // 2 + 2400])

    def test_silent_plates_preserve_the_beater_and_wire_sequence(self):
        # The close and overhead microphones must add up to the exact original
        # instrument even with multiple active voices sharing a noise source.
        self.song.parts["Drums"] = [
            (1, 1.1, 49, 111),
            (1.2, 1.3, 36, 106),
            (1.27, 1.4, 46, 87),
            (1.42, 1.5, 38, 121),
            (1.42, 1.52, 42, 90),
        ]

        def stem(exclude):
            return engine.instrument(self.song, "Drums", 2 * SR, exclude).astype(float)

        whole = stem(())
        body = stem(bronze.PLATES)
        cymbals = stem((36, 38))
        self.assertGreater(body.std(), 0.001)
        self.assertGreater(cymbals.std(), 0.001)
        np.testing.assert_allclose(body + cymbals, whole, atol=2e-7)
