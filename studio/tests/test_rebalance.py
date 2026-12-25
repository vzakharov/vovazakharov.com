"""Protect the balanced mix, its linked gain and the source session."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from offline import alternate, dynamics, rebalance
from offline.band import SR
from offline.band_take import LOW, VOCAL, arrangement
from offline.horizons import DIRECT
from offline.session import write_project


class Rebalance(unittest.TestCase):
    def test_project_with_and_without_vocal(self):
        for vocals in [(), (VOCAL,)]:
            with TemporaryDirectory() as tmp:
                project = Path(tmp)
                write_project(arrangement(), project, (*DIRECT, *LOW), vocals)
                text = alternate.routes((project / "Horizons.RPP").read_text())
                revised = rebalance.routes(text)
                self.assertEqual(revised.count('FILE "Balanced/'), 10)
                for key in rebalance.PAIR + rebalance.PARTS:
                    revised = revised.replace(
                        f'FILE "Balanced/{key}.flac"', f'FILE "{rebalance.recording(key)}"'
                    )
                self.assertEqual(text, revised)
                with self.assertRaises(ValueError):
                    rebalance.routes(rebalance.routes(text))
                (project / "Balanced.RPP").touch()
                with self.assertRaises(FileExistsError):
                    rebalance.export(project)

    def test_linked_takes_keep_stereo_ratio_and_edges(self):
        wave = np.sin(np.arange(SR) * (2 * np.pi * 440 / SR))
        dry = np.column_stack((wave, 0.1 * wave))
        left, right = dry.copy(), 0.4 * dry[:, ::-1]
        dynamics.linked((left, right), [(0.1, 0.9, -22, 3, 0)], 0.015, 0.1, 0.08, 0.08)
        self.assertLess(left[SR // 2 : SR * 3 // 4].std(), dry.std() / 2)
        np.testing.assert_allclose(left[:, ::-1] * 0.4, right, atol=1e-14)
        np.testing.assert_array_equal(left[: SR // 10], dry[: SR // 10])
        np.testing.assert_array_equal(left[-SR // 10 :], dry[-SR // 10 :])

    def test_quiet_bypass_and_silence(self):
        quiet = np.random.default_rng(42).normal(size=(SR, 2)) * 1e-4
        self.assertFalse(dynamics.reduction(quiet, -22, 2, 0.02, 0.08).any())
        self.assertFalse(dynamics.reduction(quiet * 90, -40, 1, 0.02, 0.08).any())
        with self.assertRaises(ValueError):
            rebalance.bounce(Path("missing.wav"), Path("invalid.mp3"))
