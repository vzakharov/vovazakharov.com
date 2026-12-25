"""Read a performance in seconds and express it on one high-resolution MIDI clock."""

import json
import math
import re
from itertools import groupby
from pathlib import Path
from random import Random

import mido

PPQ = 1920
DEFAULT = (0.5,) * 4


def label(text):
    if not re.fullmatch(r"[\w][\w .()-]*", text) or text.endswith((".", " ")):
        raise ValueError(f"Unsafe track or file name {text!r}")
    return text


def double_take(notes, seed, pickup, end):
    """Move the pick as a unit across a chord, preserving repeated note boundaries."""
    # Give each stroke its own random stream. Editing a single bar should
    # leave subsequent MIDI events exactly where the player put them.
    if type(seed) is not int:
        raise ValueError("A double needs an integer seed")
    result = []
    last = {}
    groups = [(a, list(group)) for a, group in groupby(sorted(notes), key=lambda n: n[0])]
    for i, (a, chord) in enumerate(groups):
        rng = Random(f"{seed}/{float(a).hex()}")
        before = a - groups[i - 1][0] if i else a - pickup
        after = groups[i + 1][0] - a if i + 1 < len(groups) else end - a
        slack = min(after, min(b - a for _, b, _, _ in chord)) / 3
        delay = max(-before / 3, min(slack, rng.uniform(-0.006, 0.013)))
        accent = rng.randint(-7, 5)
        for _, b, key, v in chord:
            onset = a + delay
            lift = max(-slack, rng.uniform(-0.009, 0.009))
            release = min(end, b + delay + lift)
            if key in last:
                previous = last[key]
                previous[1] = min(previous[1], onset)
            note = [onset, release, key, max(1, min(127, v + accent))]
            result.append(note)
            last[key] = note
    return result


def load_notes(folder, config, alternate=None):
    parts = {}
    for key, track in config["tracks"].items():
        if "double_of" in track:
            continue
        lines = (folder / "notes" / (label(key) + ".jsonl")).read_text(encoding="utf-8").splitlines()
        parts[key] = [json.loads(row) for row in lines if row.strip()]
    if alternate:
        changes = json.loads(
            (folder / "alternates" / (label(alternate) + ".json")).read_text(encoding="utf-8")
        )
        for edit in changes:
            key = edit["track"]

            def inside(n, edit=edit):
                return edit["start"] <= n[0] < edit["stop"]

            if not all(map(inside, edit["notes"])):
                raise ValueError(f"Out-of-range edit in {alternate}")
            parts[key] = sorted([n for n in parts[key] if not inside(n)] + edit["notes"])
    for key, track in config["tracks"].items():
        if "double_of" in track:
            source = track["double_of"]
            if source not in parts or "double_of" in config["tracks"][source]:
                raise ValueError(f"Unknown or nested source {source}")
            parts[label(key)] = double_take(
                parts[source], track.get("seed"), config["pickup"], config["duration"]
            )
    return parts


class Performance:
    def __init__(self, folder, alternate=None):
        folder = Path(folder)
        cfg = json.loads((folder / "song.json").read_text(encoding="utf-8"))
        self.title = label(cfg["title"])
        self.key = cfg["key"]
        self.tempo = cfg["tempo"]
        self.pickup = cfg["pickup"]
        self.duration = cfg["duration"]
        self.master = cfg["master"]
        self.markers = cfg["markers"]
        self.tracks = cfg["tracks"]
        self.parts = load_notes(folder, cfg, alternate)
        if not (
            0 <= self.pickup < self.duration
            and math.isfinite(self.duration)
            and (not self.pickup or 1 <= self.pickup_tempo <= 0xFFFFFF)
            and isinstance(self.tempo, int)
            and 1 <= self.tempo <= 0xFFFFFF
            and math.isfinite(self.master)
            and self.master >= 0
        ):
            raise ValueError("Invalid clock or master gain")
        previous = self.pickup
        for t, name in self.markers:
            if not previous <= t <= self.duration or any(c in name for c in '"\r\n'):
                raise ValueError(f"Invalid marker {name!r}")
            previous = t
        for k, track in self.tracks.items():
            for field in ("insert", "controls"):
                values = track.get(field, DEFAULT)
                if len(values) != 4 or not all(0 <= v <= 1 for v in values):
                    raise ValueError(f"Invalid controls for {k}")
            if not (
                track["channel"] in range(16)
                and -1 <= track["pan"] <= 1
                and math.isfinite(track["db"])
                and re.fullmatch("[a-fA-F0-9]{6}", track["color"])
            ):
                raise ValueError(f"Invalid mixer settings for {k}")

    @property
    def pickup_tempo(self):
        # The lead-in is exactly one sixteenth at a different tempo.
        return round(self.pickup * 4e6)

    def ticks(self, seconds):
        return round((seconds - self.pickup) * PPQ * 1e6 / self.tempo)

    def events(self, key):
        events = []
        for a, b, n, v in self.parts[key]:
            if not (
                self.pickup <= a < b <= self.duration
                and self.ticks(a) < self.ticks(b)
                and isinstance(n, int)
                and 0 <= n < 128
                and isinstance(v, int)
                and 0 < v < 128
            ):
                raise ValueError(f"Invalid note in {key} at {a}")
            events.extend([(self.ticks(a), 144, n, v), (self.ticks(b), 128, n, 0)])
        last = 0
        active = set()
        # At a shared tick release a pitch before a fresh attack.
        for t, op, n, v in sorted(events):
            if op == 144:
                if n in active:
                    raise ValueError(f"Overlapping note {n} in {key} at tick {t}")
                active.add(n)
            else:
                active.remove(n)
            yield t - last, op, n, v
            last = t
        yield self.ticks(self.duration) - last, 176, 123, 0

    def midi(self, out):
        song = mido.MidiFile(type=1, ticks_per_beat=PPQ, charset="utf8")
        meta = song.add_track(self.title)
        meta.append(mido.MetaMessage("key_signature", key=self.key))
        lead = PPQ // 4 if self.pickup else 0
        if lead:
            meta.append(mido.MetaMessage("set_tempo", tempo=self.pickup_tempo))
            meta.append(mido.MetaMessage("time_signature", numerator=1, denominator=16))
        meta.append(mido.MetaMessage("set_tempo", tempo=self.tempo, time=lead))
        meta.append(mido.MetaMessage("time_signature", numerator=4, denominator=4))
        last = 0
        for a, name in self.markers:
            meta.append(mido.MetaMessage("marker", text=name, time=self.ticks(a) - last))
            last = self.ticks(a)
        for key, track in self.tracks.items():
            tr = song.add_track(key)
            for i, (dt, op, n, v) in enumerate(self.events(key)):
                msg = mido.Message.from_bytes([op + track["channel"], n, v])
                tr.append(msg.copy(time=dt + (0 if i else lead)))
        song.save(out / (self.title + ".mid"))
