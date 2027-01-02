"""Write a plug-in-free REAPER project with linked prints, muted DI and source MIDI."""

from pathlib import Path

import mido
import numpy as np
import soundfile as sf

from performance import label
from session import audio_item

from .band import SR


def write24(path, data):
    if not np.isfinite(data).all() or np.max(abs(data)) >= 1:
        raise ValueError(f"Clipping or invalid samples in {path}")
    samples = np.rint(np.asarray(data, dtype=np.float64) * 8388608)
    if np.max(samples) >= 8388608:
        raise ValueError(f"24-bit overflow in {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(path, samples / 8388608, SR, subtype="PCM_24")
    return samples / 8388608


def source_file(path, frames, channels):
    x, rate = sf.read(path, always_2d=True)
    if rate != SR or len(x) != frames or x.shape[1] not in channels or not np.isfinite(x).all():
        raise ValueError(f"Expected {frames} frames, {channels} channels at {SR} Hz in {path}")
    return x[:, 0] if x.shape[1] == 1 else x


def write_project(song, destination, dry_tracks, audio_tracks=()):
    lines = song.header(destination, unity=True)
    for key, settings in song.tracks.items():
        color = settings["color"]
        lines += song.track(key, 0, 0, color, "start")
        lines.append(">")
        lines += song.track(key + " print", 0, 0, color)
        lines += audio_item(song, key) + [">"]
        if key in dry_tracks:
            di = key + " DI"
            lines += song.track(di, 0, 0, color, muted=True)
            lines += audio_item(song, di) + [">"]
        lines += song.track(key + " notes", 0, 0, color, "end", True)
        lines += song.item(key) + [">"]
    for key in audio_tracks:
        lines += song.track(label(key), 0, 0, "DA8959")
        lines += audio_item(song, key) + [">"]
    song.save(lines, destination)
    song.midi(destination)


def midi_events(path, name):
    """Read one uniquely named track on a shared MIDI tempo map, retaining chords and note-offs."""
    data = mido.MidiFile(Path(path))
    if data.type == 2:
        raise ValueError("A single shared timeline is required")
    choices = [track for track in data.tracks if track.name in (name, name + " notes")]
    if len(choices) != 1:
        raise ValueError(f"Expected one MIDI track named {label(name)}")
    changes = []
    for track in data.tracks:
        ticks = 0
        for message in track:
            ticks += message.time
            if message.type == "set_tempo" or (
                track is choices[0] and message.type in ("note_on", "note_off")
            ):
                changes.append((ticks, message))
    last, now, tempo = 0, 0.0, 500000
    active = {}
    notes = []
    for tick, msg in sorted(changes, key=lambda x: x[0]):
        now += mido.tick2second(tick - last, data.ticks_per_beat, tempo)
        last = tick
        if msg.type == "set_tempo":
            tempo = msg.tempo
            continue
        key = msg.channel, msg.note
        if msg.type == "note_on" and msg.velocity:
            if key in active:
                raise ValueError(f"Overlapping note at {tick}")
            active[key] = (now, msg.velocity)
        else:
            if key not in active:
                raise ValueError(f"Unmatched release at {tick}")
            start, velocity = active.pop(key)
            notes.append((start, now, msg.note, velocity))
    if active or not notes:
        raise ValueError("Incomplete or empty MIDI performance")
    return np.array(sorted(notes))


def import_midi(song, path):
    """Keep authored sub-tick timing on unchanged parts. Update changed tracks on the song clock."""
    for name in song.tracks:
        notes = midi_events(path, name)
        decoded = [[max(song.pickup, a), min(song.duration, b), int(k), int(v)] for a, b, k, v in notes]
        if notes[:, 0].min() < song.pickup - 1e-6 or notes[:, 1].max() > song.duration + 0.00015:
            raise ValueError(f"{name} extends outside the song timeline")
        if name == "Lead" and (notes[:, 0].min() < 125 or notes[:, 1].max() > 142):
            raise ValueError("Lead automation covers only the break at 125–142 seconds")
        old = song.parts[name]
        original = list(song.events(name))
        song.parts[name] = decoded
        if list(song.events(name)) == original:
            song.parts[name] = old
    return song
