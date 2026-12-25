"""Export a live MIDI project, a print/live project or reusable blank REAPER tracks."""

import argparse
import json
import math
import shutil
from pathlib import Path

from performance import label
from session import Session, audio_item, write_chunks


def recording(path):
    if not isinstance(path, str) or not path.endswith(".flac"):
        raise ValueError("Expected a relative FLAC path")
    for name in path.split("/"):
        label(name)
    return path


def volume(points, duration):
    """Use linear interpolation in amplitude between the specified dB values."""
    lines = [
        "<VOLENV2",
        "ACT 1 -1",
        "VIS 1 1 1",
        "LANEHEIGHT 90 0",
        "ARM 0",
        "DEFSHAPE 0 -1 -1",
        "VOLTYPE 0",
    ]
    last = -1
    for time, gain in points:
        if not (0 <= time <= duration and time > last and -150 <= gain <= 12):
            raise ValueError("Invalid guide envelope")
        lines.append(f"PT {time:.6f} {10 ** (gain / 20):.12f} 0")
        last = time
    return lines + [">"]


def project(song, folder, guide=None, *, hybrid=False):
    """Each printed track feeds unity. Its parallel live folder owns the amp."""
    if song.master <= 0:
        raise ValueError("Positive master gain required for live folder trims")
    lines = song.header(folder, unity=True)
    for key, track in song.tracks.items():
        color = track["color"]
        if hybrid:
            lines += song.track(key, 0, 0, color, "start") + [">"]
            lines += song.track(key + "  /  Print", 0, 0, color)
            lines += audio_item(song, key, recording(track["print"])) + [">"]
        gain = track["db"] + 20 * math.log10(song.master)
        di = recording(track["di"]) if hybrid and track["live"] else None
        lines += song.instrument_folder(
            key, gain=gain, muted=hybrid, nested=hybrid, di=di
        )
    if hybrid and guide:
        name = label(guide["name"])
        lines += song.track(name, 0, 0, "DA8959")
        if guide.get("gain_db"):
            lines += volume(guide["gain_db"], song.duration)
        lines += audio_item(song, name, recording(guide["file"])) + [">"]
    lines += song.track("New vocal", 0, 0, "B54969") + [">", ">"]
    write_chunks(folder / ("Hybrid.RPP" if hybrid else "Live.RPP"), lines)


def starter(song, folder):
    """Use a song's signal chains without its timeline, markers or recordings."""
    templates = folder / "Track templates"
    presets = folder / "FX chains"
    templates.mkdir(parents=True)
    presets.mkdir()
    song.title = "New song"
    song.markers = []
    song.tempo = 500000
    song.pickup = 0
    lines = [
        line for line in song.header(folder) if not line.startswith("RENDER_RANGE ")
    ]
    for key in song.tracks:
        lines += song.instrument_folder(key, empty=True)
        write_chunks(
            templates / (key + ".RTrackTemplate"),
            song.instrument_folder(key, empty=True, pan=0),
        )
        song.preset(key, presets)
    song.save(lines, folder)


def export(source, folder, *, blank=False):
    song = Session(source)
    folder.mkdir(exist_ok=False, parents=True)
    if blank:
        starter(song, folder)
        return
    config = json.loads((source / "song.json").read_text(encoding="utf-8"))
    shutil.copyfile(Path(__file__).with_name("switch.lua"), folder / "switch.lua")
    song.midi(folder)
    project(song, folder)
    project(song, folder, config.get("guide"), hybrid=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("destination", type=Path)
    cli.add_argument("--starter", action="store_true")
    args = cli.parse_args()
    export(args.source, args.destination, blank=args.starter)
