"""Render a session in REAPER and check its dry and printed stem projects."""

import argparse
import hashlib
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf

from session import Session


def audio_item(song, key):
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
        f'FILE "Media/{key}.flac"',
        ">",
        ">",
    ]


def stem_project(song, out, dry, render=""):
    """Build from dry recordings with shared inserts, or mix printed stereo files at unity."""
    lines = song.header(out, render, unity=not dry)
    for k, t in song.tracks.items():
        lines += song.track(k, t["db"] if dry else 0, t["pan"] if dry else 0, t["color"])
        if dry:
            lines += song.insert(k)
        lines += audio_item(song, k) + [">"]
    song.save(lines, out)


def check(sound, rate, duration):
    if rate != 44100 or sound.shape != (round(duration * rate), 2) or not np.isfinite(sound).all():
        raise ValueError("Expected finite stereo audio at 44100 Hz for the entire timeline")
    peak = np.max(np.abs(sound))
    if peak >= 1 - 2**-23 or peak == 0:
        raise ValueError(f"Check for clipping, missing plug-ins or silent tracks (peak {peak})")


def invoke(host, folder, song):
    """Use a private working copy so old outputs cannot be mistaken for new ones."""
    wav = folder / "print.wav"
    if wav.exists():
        raise FileExistsError(wav)
    subprocess.run(
        [
            host,
            "-newinst",
            "-nosplash",
            "-ignoreerrors",
            "-renderproject",
            str((folder / (song.title + ".RPP")).resolve()),
        ],
        check=True,
        timeout=600,
    )
    sound, rate = sf.read(wav, dtype="float32")
    check(sound, rate, song.duration)
    return sound


def confirmed(host, folder, song, attempts=8):
    """Some offline runs ramp a panned channel for one buffer. Require two identical passes."""
    seen = set()
    for _ in range(attempts):
        samples = invoke(host, folder, song)
        digest = hashlib.sha256(samples).digest()
        if digest in seen:
            return samples
        seen.add(digest)
        (folder / "print.wav").unlink()
    raise ValueError(f"No two offline renders agreed in {attempts} attempts")


def mixdown(song, host, dest):
    dest.mkdir(parents=True, exist_ok=False)
    reference = dest / (song.title + "-Tracking.wav")
    with TemporaryDirectory(dir=dest) as scratch:
        temp = Path(scratch)
        song.project(temp, "print")
        mix = confirmed(host, temp, song)
        shutil.copyfile(temp / "print.wav", reference)
    for dry, title in [(True, "Dry recordings"), (False, "Printed mix")]:
        root = dest / title
        media = root / "Media"
        media.mkdir(parents=True)
        for key, t in song.tracks.items():
            print(title, key, flush=True)
            with TemporaryDirectory(dir=dest) as scratch:
                temp = Path(scratch)
                song.project(temp, "print", key, dry)
                render = confirmed if t["pan"] and not dry else invoke
                data = render(host, temp, song)
                if dry and t["live"]:
                    if not np.array_equal(data[:, 0], data[:, 1]):
                        raise ValueError(f"Expected dual mono DI for {key}")
                    data = data[:, 0]
                sf.write(media / (key + ".flac"), data, 44100, subtype="PCM_24")
        # Render the project once before replacing its absolute path with a portable one.
        stem_project(song, root, dry, "print")
        test = confirmed(host, root, song) if dry else invoke(host, root, song)
        error = float(abs(test - mix).max())
        print(f"{title} peak difference {error:.3g}", flush=True)
        if error > 1e-5:
            raise ValueError(f"{title} does not reproduce the tracking print")
        (root / "print.wav").unlink()
        stem_project(song, root, dry)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("song", type=Path)
    cli.add_argument("destination", type=Path, help="A new folder for the exports")
    cli.add_argument("--reaper", default="reaper", help="Path to REAPER executable")
    args = cli.parse_args()
    mixdown(Session(args.song), args.reaper, args.destination)
