"""Protect the instrument/insert split, the print bypass and the empty starter."""

import json
import re
import tempfile
import unittest
from pathlib import Path

from hybrid import export, recording, volume
from plugins.catalog import NAMES
from session import Session

SONG = Path(__file__).resolve().parents[1] / "songs" / "horizons"


class Hybrid(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_blank(self):
        kit = self.root / "kit"
        export(SONG, kit, blank=True)
        project = (kit / "New song.RPP").read_text()
        self.assertTrue(all(name + ".vst3 " in project for name in NAMES))
        for token in ("<ITEM", "MARKER ", "RENDER_RANGE", "PROJOFFS"):
            self.assertNotIn(token, project)
        self.assertEqual(len(list(kit.glob("Track templates/*.RTrackTemplate"))), 11)
        self.assertEqual(len(list(kit.glob("FX chains/*.RfxChain"))), 11)
        self.assertIn("TEMPO 120.", project)

    def test_live_and_print_folders(self):
        src = self.root / "song"
        (src / "notes").mkdir(parents=True)
        cfg = json.loads((SONG / "song.json").read_text())
        cfg["tracks"] = {k: cfg["tracks"][k] for k in ("Bass", "Drums")}
        for key, part in cfg["tracks"].items():
            part["print"] = f"Print/{key}.flac"
            (src / "notes" / (key + ".jsonl")).write_text("[0.5, 1, 36, 90]\n")
        cfg["tracks"]["Bass"]["di"] = "Dry/Bass.flac"
        cfg["guide"] = {
            "name": "Guide",
            "file": "Dry/Guide.flac",
            "gain_db": [[0, 0], [1, 6]],
        }
        (src / "song.json").write_text(json.dumps(cfg))
        dest = self.root / "out"
        export(src, dest)
        self.assertTrue((dest / "switch.lua").is_file())
        Session(src).midi(self.root)
        self.assertEqual(
            (self.root / "Horizons.mid").read_bytes(),
            (dest / "Horizons.mid").read_bytes(),
        )
        live, hybrid = [
            (dest / name).read_text() for name in ("Live.RPP", "Hybrid.RPP")
        ]
        self.assertNotIn("<SOURCE FLAC", live)
        self.assertIn("PT 1.000000 1.995262", hybrid)
        for text in (live, hybrid):
            self.assertEqual(text.count("<SOURCE MIDI"), 2)
            self.assertEqual(text.count('<VST "VST3i:'), 2)
            self.assertEqual(text.count('<VST "VST3:'), 2)
            depth = 0
            for line in text.splitlines():
                if line.strip().startswith("ISBUS "):
                    depth += int(line.split()[-1])
                    self.assertGreaterEqual(depth, 0)
            self.assertEqual(depth, 0)
        self.assertEqual(hybrid.count("ISBUS 2 -2"), 2)
        tracks = re.findall(r"^  <TRACK .*?^  >$", hybrid, re.DOTALL | re.MULTILINE)
        self.assertEqual(len(tracks), 12)
        for track in tracks:
            if "  /  Print" in track:
                self.assertNotIn("<VST ", track)
                self.assertIn("MUTESOLO 0", track)
            if any(
                name in track for name in ("  /  Hz", "  /  Dry take", "  /  Live DI")
            ):
                self.assertIn("MUTESOLO 1", track)
        with self.assertRaises(FileExistsError):
            export(src, dest)

    def test_bad_paths_or_gain(self):
        for name in ("../a.flac", "/a.flac", 'a"b.flac', "a.mp3"):
            with self.assertRaises(ValueError):
                recording(name)
        for pts in [[(3, 0), (2, 0)], [(1, 100)], [(9, 0)]]:
            with self.assertRaises(ValueError):
                volume(pts, 5)
