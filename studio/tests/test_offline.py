"""Exercise the sample clock, learnable pickup, reamping and printed project."""

import tempfile
import unittest
from pathlib import Path

import mido
import numpy as np
import soundfile as sf

from offline import band, engine, horizons, session
from offline.horizons import DIRECT, SONG
from session import Session


class TestOffline(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name)
        self.song = Session(SONG)
        self.mid = self.out / "Horizons.mid"

    def test_roundtrip(self):
        session.write_project(self.song, self.out, DIRECT)
        project = (self.out / "Horizons.RPP").read_text()
        self.assertEqual(project.count("<SOURCE MIDI"), 11)
        self.assertEqual(project.count("<SOURCE FLAC"), 17)
        self.assertEqual(project.count("MUTESOLO 1 0 0"), 17)
        self.assertNotIn("<VST", project)
        self.assertNotIn(str(self.out), project)
        reread = session.import_midi(Session(SONG), self.mid)
        self.assertEqual(self.song.parts, reread.parts)
        self.assertEqual(engine.schedule(reread, "Rhythm")[0], (693984, 45, 103))
        self.assertEqual(engine.schedule(reread, "Rhythm")[6][0], 866790)

    def test_edit(self):
        self.song.midi(self.out)
        data = mido.MidiFile(self.mid)
        track = data.tracks[1]
        track.name += " notes"
        next(m for m in track if m.type == "note_on").velocity = 91
        data.save(self.mid)
        item = session.import_midi(Session(SONG), self.mid)
        self.assertEqual(item.parts["Arpeggio"][0][3], 91)
        self.assertEqual(item.parts["Rhythm II"], self.song.parts["Rhythm II"])
        track.name = "Bass"
        data.save(self.mid)
        with self.assertRaises(ValueError):
            session.import_midi(self.song, self.mid)

    def test_tempo(self):
        data = mido.MidiFile(ticks_per_beat=100)
        t = data.add_track("tempo")
        t.append(mido.MetaMessage("set_tempo", tempo=1000000, time=100))
        track = data.add_track("test")
        track.append(mido.Message("note_on", time=50, note=55, velocity=88))
        track.append(mido.Message("note_on", time=100, note=55, velocity=0))
        data.save(self.mid)
        np.testing.assert_array_equal(session.midi_events(self.mid, "test"), [[0.25, 1, 55, 88]])
        track.pop()
        data.save(self.mid)
        with self.assertRaises(ValueError):
            session.midi_events(self.mid, "test")

    def test_note_driven(self):
        notes = np.array([[0.075, 0.225, 59, 83]])

        def render():
            return horizons.clean(notes, 0.25, SONG / "pick.npz")

        dry = render()
        self.assertEqual(dry.shape, (11025,))
        self.assertTrue(np.all(dry[:1000] == 0))
        self.assertGreater(abs(dry).max(), 0.005)
        np.testing.assert_array_equal(render(), dry)
        notes[0, 3] = 116
        louder = render()
        self.assertGreater(np.std(louder - dry), 0.0001)
        notes[0, 2] = 67
        self.assertGreater(np.std(render() - louder), 0.005)
        path = self.out / "x.flac"
        np.testing.assert_array_equal(session.write24(path, dry), session.source_file(path, 11025, (1,)))
        with self.assertRaises(ValueError):
            session.source_file(path, 11025, (2,))
        with self.assertRaises(ValueError):
            session.write24(path, np.array([1.0]))
        self.assertEqual(sf.info(path).subtype, "PCM_24")

    def test_insert(self):
        data = np.zeros(4410)
        for key in ["Arpeggio", "Rhythm", "Lead"]:
            wet = horizons.reamp(key, data, self.song)
            self.assertEqual(wet.shape, (4410, 2))
            self.assertLess(abs(wet).max(), 1e-10)
        self.song.parts["Rhythm"] = [[0.1, 0.2, 45, 90]]
        direct = engine.instrument(self.song, "Rhythm", 11025)
        self.assertEqual(direct.shape, (11025,))
        self.assertGreater(abs(direct).max(), 0.005)
        self.assertTrue(np.all(direct[:4100] == 0))
        self.assertGreater(abs(band.amp(direct, 0)).max(), 0.005)
        self.assertGreater(abs(engine.insert(self.song, "Rhythm", direct)).max(), 0.005)
