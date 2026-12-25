"""Check that each comparison describes the audio it embeds."""

import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import report


class BandReport(unittest.TestCase):
    def generate(self, seconds, *options):
        with TemporaryDirectory() as tmp:
            out = Path(tmp) / "player.html"
            args = ["report", "first", "second", "third", str(out), *options]
            info = {"rate": 44100, "frames": 44100 * seconds, "lufs": -12, "peak": -1}
            with (
                patch.object(sys, "argv", args),
                patch.object(report, "probe", return_value=info),
                patch.object(report, "analyse", return_value={}) as encode,
            ):
                report.main()
            return out.read_text(), [c.args for c in encode.call_args_list]

    def test_band(self):
        page, calls = self.generate(168, "--band")
        self.assertIn("Pull-offs", page)
        self.assertIn("separated guide vocal", page)
        self.assertNotIn("A uses the album", page)
        self.assertEqual(
            [c[1] for c in calls], ["2.6.1 master", "2.7 master", "New band"]
        )
        self.assertEqual([c[-1] for c in calls], [320, 320, 320])

    def test_original(self):
        page, calls = self.generate(168)
        self.assertIn("A uses the album", page)
        self.assertEqual([c[-1] for c in calls], [192, 192, 192])

    def test_wrong_duration(self):
        with self.assertRaises(SystemExit), patch("sys.stderr"):
            self.generate(167, "--band")

    def test_caption(self):
        page, _ = self.generate(168, "--band", "--reference-note", "New <test> & old")
        self.assertIn("New &lt;test&gt; &amp; old", page)
        self.assertNotIn("A and B use the same earlier performance", page)
