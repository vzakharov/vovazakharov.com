"""Export embedded MIDI, an editable multitrack REAPER session and reusable inserts."""

import argparse
import base64
import struct
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from performance import DEFAULT, PPQ, Performance
from plugins.catalog import EFFECTS, IDS, NAMES


def chunk(name):
    """REAPER's pin map, stereo output and length of the VST3 state below."""
    stereo = [2, 1, 0, 2, 0]
    inputs = stereo if name in EFFECTS else [0]
    values = [IDS[name], 0xFEED5EEE, *inputs, *stereo, 80, 1, 65535]
    return base64.b64encode(struct.pack(f"<{len(values)}I", *values)).decode()


def audio_item(song, key, path=None):
    if path is None:
        path = f"Media/{key}.flac"
    return [
        "<ITEM",
        "POSITION 0",
        f"LENGTH {song.duration}",
        "LOOP 0",
        "FADEIN 1 0 0 1 0 0 0",
        "FADEOUT 1 0 0 1 0 0 0",
        "IGUID " + song.ident(key + " print"),
        f'NAME "{key}"',
        "VOLPAN 1 0 1 -1",
        "SOFFS 0",
        "PLAYRATE 1 1 0 -1 0 0.0025",
        "GUID " + song.ident(key + " audio"),
        "<SOURCE FLAC",
        f'FILE "{path}"',
        ">",
        ">",
    ]


def write_chunks(path, lines):
    with path.open("w", encoding="utf8", newline="\n") as f:
        depth = 0
        for line in lines:
            depth -= line == ">"
            print("  " * depth + line, file=f)
            depth += line.startswith("<")
        assert depth == 0


class Session(Performance):
    def ident(self, name):
        return "{" + str(uuid5(NAMESPACE_URL, self.title + "/DI/" + name)).upper() + "}"

    def chain(self, key, name, values=DEFAULT):
        i = NAMES.index(name)
        kind = "VST3i" if name not in EFFECTS else "VST3"
        uid = f"{IDS[name]}{{485A4E53C6774A2199BC079A729132{i:02X}}}"
        state = base64.b64encode(
            b"".join(struct.pack("<II4d", 32, k, *values) for k in (1, 0))
        ).decode()
        return [
            "<FXCHAIN",
            "SHOW 0",
            "LASTSEL 0",
            "DOCKED 0",
            "BYPASS 0 0 0",
            f'<VST "{kind}: {name} (Horizons)" {name}.vst3 0 "" {uid} ""',
            chunk(name),
            state,
            "AAAAAAAA",
            ">",
            "FXID " + self.ident(key + " " + name),
            "WAK 0 0",
            ">",
        ]

    def track(self, key, gain, pan, color, folder="", muted=False):
        col = 16777216 + int.from_bytes(bytes.fromhex(color), "little")
        return [
            "<TRACK " + self.ident(key),
            f'NAME "{key}"',
            f"PEAKCOL {col}",
            f"VOLPAN {10 ** (gain / 20):.9f} {pan} -1 -1 1",
            f"MUTESOLO {int(muted)} 0 0",
            "NCHAN 2",
            "ISBUS " + {"": "0 0", "start": "1 1", "end": "2 -1", "end_pair": "2 -2"}[folder],
            "BUSCOMP 0 0 0 0 0",
            "TRACKHEIGHT 56 0 0 0 0 0 0",
            "TRACKID " + self.ident(key),
            "MAINSEND 1 0",
        ]

    def item(self, key):
        return [
            "<ITEM",
            f"POSITION {self.pickup}",
            f"LENGTH {self.duration - self.pickup:.12f}",
            "LOOP 0",
            "FADEIN 1 0 0 1 0 0 0",
            "FADEOUT 1 0 0 1 0 0 0",
            "MUTE 0 0",
            "IGUID " + self.ident("item " + key),
            f'NAME "{key}"',
            "VOLPAN 1 0 1 -1",
            "SOFFS 0",
            "PLAYRATE 1 1 0 -1 0 0.0025",
            "GUID " + self.ident("take " + key),
            "<SOURCE MIDI",
            f"HASDATA 1 {PPQ} QN",
            *[f"E {dt} {status:02x} {n:02x} {v:02x}" for dt, status, n, v in self.events(key)],
            "GUID " + self.ident("midi " + key),
            "IGNTEMPO 0 120 4 4",
            "VELLANE -1 64 0",
            ">",
            ">",
        ]

    def header(self, out, render="", unity=False):
        bpm = 60e6 / self.tempo
        lines = [
            '<REAPER_PROJECT 0.1 "7.86" 0',
            "RIPPLE 0",
            "PANLAW 1",
            "TIMELOCKMODE 1",
            "TIMEMODE 1 5 -1 30 0 0 -1",
            "SAMPLERATE 44100 1 0",
            f"TEMPO {bpm:.10f} 4 4",
        ]
        if self.pickup:
            lines += [
                "PROJOFFS 0 -1 0",
                "<TEMPOENVEX",
                "ACT 1 -1",
                "VIS 0 0 1",
                "LANEHEIGHT 0 0",
                "ARM 0",
                "DEFSHAPE 1 -1 -1",
                f'PT 0.000000000000 {60e6 / self.pickup_tempo:.10f} 1 1048577 0 1 0 "" 0 169 0 ABBB',
                f'PT {self.pickup:.12f} {bpm:.10f} 1 262148 0 1 0 "" 0 169 0 ABBB',
                ">",
            ]
        lines += [
            "CURSOR 0",
            "ZOOM 6.6 0 0",
            'RECORD_PATH "Media" ""',
            f"MASTER_VOLUME {1 if unity else self.master} 0 -1 -1 1",
            'RENDER_FILE "' + (str(out.resolve()) if render else "") + '"',
            f'RENDER_PATTERN "{render or self.title}"',
            "RENDER_FMT 0 2 44100",
            f"RENDER_RANGE 0 0 {self.duration} 18 1000",
            "RENDER_TAIL 0 0",
            "RENDER_DITHER 0",
            "<RENDER_CFG",
            "ZXZhdxgAAQ==",
            ">",
        ]
        for i, (t, name) in enumerate(self.markers, 1):
            lines += [f'MARKER {i} {t} "{name}" 0 0 1 B {self.ident(name)} 0']
        return lines

    def bus(self, key):
        t = self.tracks[key]
        return key + "  /  " + t["effect"]

    def insert(self, key):
        t = self.tracks[key]
        return self.chain(self.bus(key), t["effect"], t.get("insert", DEFAULT))

    def instrument_folder(
        self,
        key,
        *,
        dry=False,
        empty=False,
        gain=None,
        pan=None,
        muted=False,
        nested=False,
        di=None,
    ):
        """One instrument, its parent insert and optional dry input lanes."""
        t = self.tracks[key]
        inst, fx, color, live = t["instrument"], t["effect"], t["color"], t["live"]
        if inst in EFFECTS or inst not in IDS or fx not in EFFECTS:
            raise ValueError(f"Invalid plug-in routing for {key}")
        if gain is None:
            gain = 0 if dry else t["db"]
        if pan is None:
            pan = 0 if dry else t["pan"]
        lines = self.track(self.bus(key), gain, pan, color, "start", muted)
        if not dry:
            lines += self.insert(key)
        lines.append(">")
        name = key + "  /  MIDI"
        end = "end_pair" if nested else "end"
        lines += self.track(name, 0, 0, color, "" if live else end)
        lines += self.chain(name, inst, t.get("controls", DEFAULT))
        if not empty:
            lines += self.item(key)
        lines.append(">")
        if di:
            if not live:
                raise ValueError(f"No direct input for {key}")
            lines += self.track(key + "  /  Dry take", 0, 0, color, muted=True)
            lines += audio_item(self, key + " DI", di) + [">"]
        if live:
            lines += self.track(key + "  /  Live DI", 0, 0, color, end, True) + [">"]
        return lines

    def project(self, out, render="", solo="", dry=False):
        if solo and solo not in self.tracks:
            raise KeyError(solo)
        lines = self.header(out, render, dry)
        for key in self.tracks:
            if not solo or key == solo:
                lines += self.instrument_folder(key, dry=dry)
        self.save(lines, out)

    def save(self, lines, out):
        lines += self.track("New vocal", 0, 0, "B54969") + [">", ">"]
        write_chunks(out / (self.title + ".RPP"), lines)

    def preset(self, key, folder):
        (folder / (key + ".RfxChain")).write_text(
            "\n".join(self.insert(key)[1:-1]) + "\n", encoding="utf-8"
        )

    def export(self, out):
        presets = out / "FX chains"
        presets.mkdir(parents=True, exist_ok=True)
        self.project(out)
        self.midi(out)
        for key in self.tracks:
            self.preset(key, presets)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("song", type=Path, help="Folder containing song.json and notes/")
    cli.add_argument("output", type=Path)
    cli.add_argument("--alternates", action="store_true")
    args = cli.parse_args()
    session = Session(args.song)
    session.export(args.output)
    if args.alternates:
        for alt in sorted((args.song / "alternates").glob("*.json")):
            folder = args.output / "Alternates" / alt.stem
            folder.mkdir(exist_ok=True, parents=True)
            take = Session(args.song, alt.stem)
            take.midi(folder)
            take.project(folder)
    print(session.title, sum(map(len, session.parts.values())), "attacks")
