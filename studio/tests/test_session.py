"""Regression tests against the performance and the two independent exports."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

import mido
import numpy as np

from performance import double_take
from prints import check, confirmed, stem_project
from session import Session

SONG = Path(__file__).resolve().parents[1] / "songs" / "horizons"


class TestSession(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name)
        self.session = Session(SONG)

    def test_roundtrip(self):
        song = self.session
        song.export(self.out)
        project = (self.out / "Horizons.RPP").read_text()
        self.assertEqual(project.count("<SOURCE MIDI"), 11)
        self.assertNotIn("<SOURCE WAVE", project)
        self.assertNotIn("<SOURCE FLAC", project)
        self.assertNotIn(str(self.out), project)
        self.assertEqual(project.count("MUTESOLO 1 0 0"), 6)
        self.assertEqual(project.count('  /  Live DI"'), 6)
        self.assertEqual(project.count('<VST "VST3i:'), 11)
        self.assertEqual(project.count('<VST "VST3:'), 11)
        self.assertEqual(len(list((self.out / "FX chains").glob("*.RfxChain"))), 11)
        mid = mido.MidiFile(self.out / "Horizons.mid")
        self.assertAlmostEqual(mid.length, 168, delta=0.00014)
        tracks = project.split("<SOURCE MIDI")[1:]
        self.assertEqual(len(mid.tracks), 12)
        for text, track in zip(tracks, mid.tracks[1:], strict=True):
            group = track.name
            events = [m for m in track if not m.is_meta]
            lines = [line.split() for line in text.splitlines() if line.strip().startswith("E ")]
            channel = song.tracks[group]["channel"]
            for i, (line, msg) in enumerate(zip(lines, events, strict=True)):
                _, dt, op, key, vel = line
                self.assertEqual(msg.time, int(dt) + (0 if i else mid.ticks_per_beat // 4))
                self.assertEqual(msg.bytes(), [int(op, 16) + channel, int(key, 16), int(vel, 16)])
            self.assertEqual(sum(m.type == "note_on" for m in events), len(song.parts[group]))

    def test_alternates_and_default(self):
        original = self.session.parts
        self.assertEqual(sum(map(len, original.values())), 1927)
        for index in (42, 90, 138, 186):
            self.assertEqual([x[2] for x in original["Arpeggio"][index : index + 2]], [72, 71])

        def roots(notes):
            return [n for a, _, n, _ in notes if 93.96 < a < 95.91 and n < 52]

        self.assertEqual(roots(original["Rhythm"]), [45, 47, 48])
        for file in (SONG / "alternates").glob("*.json"):
            take = Session(SONG, file.stem)
            take.midi(self.out)
            changed = [k for k in original if original[k] != take.parts[k]]
            if file.stem == "Tight break":
                self.assertEqual(
                    set(changed), {"Lead", "Strings", "Rhythm", "Rhythm II", "Bass"}
                )
                for key in changed:
                    self.assertEqual(len(original[key]), len(take.parts[key]))
                    for before, after in zip(original[key], take.parts[key]):
                        if before != after:
                            self.assertTrue(126 < after[0] < before[0] < 127.4)
                            self.assertEqual(before[2], after[2])
            elif "Rhythm" in changed:
                self.assertEqual(changed, ["Rhythm", "Rhythm II"])
                for key in changed:
                    self.assertEqual(
                        [x for x in take.parts[key] if not 93.96 < x[0] < 95.91],
                        [x for x in original[key] if not 93.96 < x[0] < 95.91],
                    )
            else:
                self.assertEqual(changed, ["Arpeggio"])
        self.assertEqual(roots(Session(SONG, "Repeated A").parts["Rhythm"]), [45] * 4 + [47, 48])

    def test_double_is_a_repeatable_performance_of_the_same_chords(self):
        song = self.session
        original = song.parts["Rhythm"]
        second = song.parts["Rhythm II"]
        self.assertEqual(second, Session(SONG).parts["Rhythm II"])
        self.assertNotEqual(second, original)
        self.assertEqual(len(second), 507)
        delays = {}
        for (start, _, key, vel), (a, b, note, v) in zip(original, second, strict=True):
            self.assertEqual(note, key)
            self.assertLess(a, b)
            self.assertLessEqual(abs(vel - v), 7)
            self.assertLess(abs(start - a), 0.014)
            self.assertEqual(delays.setdefault(start, a), a)
        self.assertGreater(len(set(delays.values())), 100)
        self.assertLess(song.tracks["Rhythm"]["pan"], 0)
        self.assertGreater(song.tracks["Rhythm II"]["pan"], 0)
        self.assertEqual(
            sum(len(p) for k, p in song.parts.items() if "double_of" not in song.tracks[k]), 1420
        )

    def test_double_respects_short_retriggers_and_track_boundaries(self):
        source = [[0, 0.004, 40, 1], [0.004, 0.012, 40, 127], [0.005, 0.014, 45, 2]]
        for seed in range(25):
            notes = double_take(source, seed, 0, 0.014)
            self.assertTrue(all(0 <= a < b <= 0.014 and 1 <= v <= 127 for a, b, n, v in notes))
            self.assertLessEqual(notes[0][1], notes[1][0])
        with self.assertRaisesRegex(ValueError, "seed"):
            double_take(source, None, 0, 0.014)

    def test_dry_and_printed_paths(self):
        song = self.session
        song.project(self.out, solo="Rhythm", dry=True)
        text = (self.out / "Horizons.RPP").read_text()
        self.assertIn("HzBridge.vst3", text)
        self.assertNotIn("HzIron.vst3", text)
        self.assertIn("MASTER_VOLUME 1 ", text)
        for dry in (False, True):
            stem_project(song, self.out, dry)
            text = (self.out / "Horizons.RPP").read_text()
            self.assertEqual(text.count("<SOURCE FLAC"), 11)
            self.assertNotIn("HzBridge.vst3", text)
            self.assertEqual("HzIron.vst3" in text, dry)
            self.assertIn("MASTER_VOLUME 0.54 " if dry else "MASTER_VOLUME 1 ", text)

    def test_another_session_without_pickup(self):
        config = json.loads((SONG / "song.json").read_text())
        config.update(title="Guitar study", markers=[], tracks={"Solo": config["tracks"]["Lead"]}, pickup=0)
        (self.out / "song.json").write_text(json.dumps(config))
        (self.out / "notes").mkdir()
        (self.out / "notes/Solo.jsonl").write_bytes((SONG / "notes/Lead.jsonl").read_bytes())
        song = Session(self.out)
        song.export(self.out)
        self.assertNotIn("TEMPOENVEX", (self.out / "Guitar study.RPP").read_text())
        mid = mido.MidiFile(self.out / "Guitar study.mid")
        self.assertEqual(len(mid.tracks), 2)
        first = next(m for m in mid.tracks[1] if m.type == "note_on")
        self.assertEqual(first.time, song.ticks(song.parts["Solo"][0][0]))

    def test_reject_bad_inputs(self):
        song = self.session
        key = "Rhythm"
        note = song.parts[key][0]
        song.parts[key] = [note, note]
        with self.assertRaisesRegex(ValueError, "Overlapping"):
            list(song.events(key))
        for bad in ([0, *note[1:]], [*note[:3], 0], [*note[:3], 128], [note[0], *note[:1], *note[2:]]):
            song.parts[key] = [bad]
            with self.assertRaisesRegex(ValueError, "Invalid note"):
                list(song.events(key))
        for value in (0.0, 1.0, np.nan):
            with self.assertRaises(ValueError):
                check(np.full((441, 2), value), 44100, 0.01)

    def test_compare_samples_and_keep_only_a_matching_bounce(self):
        wav = self.out / "print.wav"

        def passes(values):
            for value in values:
                self.assertFalse(wav.exists())
                wav.write_bytes(bytes([value]))
                yield np.full((2, 2), value, dtype="float32")

        with (
            patch("prints.invoke", side_effect=passes([1, 2, 3])),
            self.assertRaisesRegex(ValueError, "No two"),
        ):
            confirmed("host", self.out, self.session, attempts=3)
        with patch("prints.invoke", side_effect=passes([2, 3, 2])):
            result = confirmed("host", self.out, self.session)
        self.assertTrue(np.all(result == 2))
        self.assertEqual(wav.read_bytes(), bytes([2]))

    def test_score(self):
        subprocess.run([sys.executable, SONG / "scorexml.py"], cwd=self.out, check=True)
        score = ElementTree.parse(self.out / "paper/Horizons.musicxml")
        self.assertEqual(len(score.findall("part")), 10)
        notes = [
            n
            for n in score.findall(".//note")
            if n.find("rest") is None and n.find('tie[@type="stop"]') is None
        ]
        self.assertEqual(len(notes), 1420)
        for bar, strings in [(9, 3), (11, 4), (13, 3)]:
            part = score.find('part[@id="P2"]')
            start = part.find(f'measure[@number="{bar}"]')
            end = part.find(f'measure[@number="{bar + 1}"]')
            self.assertEqual(len(start.findall('note/tie[@type="start"]')), strings)
            self.assertEqual(len(end.findall('note/tie[@type="stop"]')), strings)
