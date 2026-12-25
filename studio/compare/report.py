"""Build a self-contained, loudness-matched three-way listening and analysis page."""

import argparse
import base64
import html
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import fft, sparse

HERE = Path(__file__).parent
ROWS = 144
MIN_HZ = 30
MAX_HZ = 18000
PRESETS = [
    ["Full song", 0, 168],
    ["Opening E", 9.60, 13.78],
    ["First crash", 14.4, 20.0],
    ["Main riff", 30.5, 47.1],
    ["Low notes", 70.0, 78.5],
    ["Pre-chorus", 83.8, 92.4],
    ["Chorus", 93.5, 109.7],
    ["Tom fill", 123.6, 128.0],
    ["Lead", 126.7, 136.1],
    ["Coda", 140.4, 166.0],
]


BAND_PRESETS = [
    ["Full song", 0, 168],
    ["Intro pad", 0, 15.77],
    ["Band in", 15, 23.5],
    ["Riff drums", 31.12, 39.3],
    ["Tom fill", 44.8, 48.55],
    ["First line", 60, 68],
    ["Verse bass", 70, 78.5],
    ["Pre-chorus", 78.2, 94.25],
    ["First chorus", 93.5, 109.7],
    ["Last chorus", 109.3, 125.45],
    ["First hit", 123.7, 128.84],
    ["Pull-offs", 127.84, 132.4],
    ["Full break", 123.8, 141.9],
    ["Coda", 140.4, 166],
]


def encode(data):
    return base64.b64encode(data).decode("ascii")


def db(power):
    return 10 * np.log10(np.maximum(power, 1e-14))


def probe(path):
    x, rate = sf.read(path, dtype="float32", always_2d=True)
    if rate not in (44100, 48000) or x.shape[1] != 2 or len(x) < rate:
        raise ValueError(
            f"{path} must be stereo at 44.1 or 48 kHz and at least one second long"
        )
    meter = pyln.Meter(rate)
    loudness = meter.integrated_loudness(x)
    if not np.isfinite(loudness) or not np.isfinite(x).all():
        raise ValueError(f"Silent or non-finite signal in {path}")
    return {
        "rate": rate,
        "frames": len(x),
        "lufs": loudness,
        "peak": float(db(np.max(np.abs(x)) ** 2)),
        "momentary": np.array(meter.blockwise_loudness),
    }


def filterbank(rate, n, edges):
    """Split each FFT bin across the log bands it overlaps, conserving power."""
    step = rate / n
    cells = np.arange(n // 2 + 1)
    left = np.maximum(cells - 0.5, edges[:-1, None] / step)
    right = np.minimum(cells + 0.5, edges[1:, None] / step)
    return sparse.csr_matrix(np.maximum(0, right - left).astype("float32"))


def spectrogram(x, rate, times):
    """Long windows for the low notes and shorter windows for the pick transients."""
    edges = np.geomspace(MIN_HZ, MAX_HZ, ROWS + 1)
    bands = np.empty((len(times), ROWS), dtype="float32")
    centers = np.sqrt(edges[1:] * edges[:-1])
    for low, high, n, stride in [
        (0, 270, 16384, 4),
        (270, 1750, 4096, 2),
        (1750, 20000, 1024, 1),
    ]:
        rows = np.flatnonzero((centers >= low) & (centers < high))
        matrix = filterbank(rate, n, edges[rows[0] : rows[-1] + 2])
        window = np.hanning(n).astype("float32")
        # Factor 2 for positive frequencies cancels averaging over the two channels.
        window /= np.sqrt(n * np.sum(window**2))
        frames = np.lib.stride_tricks.sliding_window_view(
            np.pad(x, ((n // 2, n // 2), (0, 0))), n, axis=0
        )
        stamps = times[::stride]
        powers = np.empty((len(stamps), len(rows)), dtype="float32")
        for a in range(0, len(stamps), 64):
            indexes = np.rint(stamps[a : a + 64] * rate).astype(int)
            bins = fft.rfft(frames[indexes] * window, axis=2)
            powers[a : a + 64] = (matrix @ (np.abs(bins) ** 2).sum(axis=1).T).T
        for row, values in zip(rows, powers.T):
            bands[:, row] = np.interp(times, stamps, values)
    return bands


def compact(values):
    """Half a decibel per step, with zero representing −100 dB."""
    return encode(np.clip(np.round((values + 100) * 2), 0, 255).astype("uint8"))


def envelopes(x, rate):
    """Signed extrema across both channels in roughly 2 ms cells."""
    hop = round(rate * 0.002)
    y = np.pad(x, ((0, -len(x) % hop), (0, 0))).reshape(-1, hop * 2)
    limits = np.stack((np.min(y, axis=1), np.max(y, axis=1)), axis=1)
    return encode(np.rint(limits.clip(-1, 1) * 32767).astype("<i2"))


def width(x, rate, count):
    """RMS difference/sum for the same 400 ms windows as the loudness trace."""
    hop = rate // 10
    xi = np.arange(count) * hop

    def power(y):
        p = np.cumsum(np.pad(y * y, (1, 4 * hop)), dtype="float64")
        return (p[xi + 4 * hop] - p[xi]) / (4 * hop)

    left, right = x.T
    mid, side = power(left + right), power(left - right)
    return [
        round(float(v), 1) if p > 1e-9 else None
        for v, p in zip(db(side) - db(mid), mid + side)
    ]


def mp3(path, gain, folder, bitrate):
    # A seekable output allows FFmpeg to write the gapless encoder delay and padding.
    with TemporaryDirectory(dir=folder) as temp:
        dest = Path(temp) / "audition.mp3"
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-nostdin",
                "-i",
                str(path.resolve()),
                "-map_metadata",
                "-1",
                "-af",
                f"volume={gain}dB",
                "-c:a",
                "libmp3lame",
                "-b:a",
                f"{bitrate}k",
                str(dest),
            ],
            check=True,
        )
        return encode(dest.read_bytes())


def analyse(path, name, info, target, folder, bitrate):
    x, rate = sf.read(path, dtype="float32")
    gain = target - info["lufs"]
    print(f"{name}   {info['lufs']:.1f} LUFS   {gain:+.1f} dB", flush=True)
    x *= 10 ** (gain / 20)
    times = np.arange(0, len(x) / rate, 0.0125)
    momentary = np.maximum(-100, info["momentary"] + gain)
    return {
        "name": name,
        "lufs": round(info["lufs"], 1),
        "gain": round(gain, 1),
        "wave": envelopes(x, rate),
        "spectra": compact(db(spectrogram(x, rate, times))),
        "levels": momentary.round(1).tolist(),
        "width": width(x, rate, len(momentary)),
        "audio": mp3(path, gain, folder, bitrate),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", nargs=3, type=Path, metavar="INPUT")
    parser.add_argument("output", type=Path)
    parser.add_argument("--title", default="Horizons")
    parser.add_argument(
        "--labels",
        nargs=3,
        metavar=("A", "B", "C"),
    )
    parser.add_argument(
        "--reference-note", help="Replace the caption for the Horizons comparison"
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--band",
        action="store_true",
        help="Compare the two earlier vocal masters and the new band take",
    )
    mode.add_argument(
        "--generic",
        action="store_true",
        help="Omit the Horizons passage names and reference note",
    )
    args = parser.parse_args()
    if args.output.suffix.lower() != ".html" or args.output.resolve() in [
        p.resolve() for p in args.inputs
    ]:
        parser.error("Choose an HTML destination separate from the audio files")
    infos = [probe(p) for p in args.inputs]
    if len({(i["frames"], i["rate"]) for i in infos}) > 1:
        parser.error(
            "All three sources must share a sample rate, frame count and start time"
        )
    duration = infos[0]["frames"] / infos[0]["rate"]
    target = min(-16, *(i["lufs"] - i["peak"] - 3 for i in infos))
    args.output.parent.mkdir(exist_ok=True, parents=True)
    custom = args.generic or abs(duration - 168) > 0.001
    if args.band and custom:
        parser.error("The band preset requires the 168-second Horizons timeline")
    labels = ["Album · vocals reduced", "Studio 2.6.1", "Studio 2.7"]
    presets = [["Full song", 0, duration]] if custom else PRESETS
    bitrate = 192
    if args.band:
        labels = ["2.6.1 master", "2.7 master", "New band"]
        presets = BAND_PRESETS
        bitrate = 320
    data = {
        "title": args.title,
        "target": round(target, 1),
        "duration": duration,
        "rows": ROWS,
        "low": MIN_HZ,
        "high": MAX_HZ,
        "presets": presets,
        "tracks": [
            analyse(p, label, info, target, args.output.parent, bitrate)
            for p, label, info in zip(args.inputs, args.labels or labels, infos)
        ],
    }
    template = (HERE / "view.html").read_text()
    template = template.replace("<!-- bitrate -->", str(bitrate))
    if args.reference_note:
        template = template.replace(
            "<!-- reference -->", html.escape(args.reference_note)
        )
    elif args.band:
        template = template.replace(
            "<!-- reference -->",
            (
                "A and B use the same earlier performance with two mastering chains. "
                "C uses the 2.6.1 chain with the quieter intro pad, new bass, revised drums, "
                "low guitar doubles and wide pull-off lead. All three use the same separated guide vocal."
            ),
        )
    else:
        template = template.replace(
            "<!-- reference -->",
            (
                "A uses the album introduction and a vocal-reduced estimate from 0:56 onward. "
                "Separation can suppress instruments or leave vocal traces."
            ),
        )
    css = "\n".join((HERE / f"{part}.css").read_text() for part in ["style", "charts"])
    template = template.replace("/* style */", css)
    for part in ["transport", "plots", "controls"]:
        template = template.replace(
            f"<!-- {part} -->", (HERE / f"{part}.html").read_text()
        )
    payload = json.dumps(data, allow_nan=False, separators=(",", ":")).replace(
        "<", "\\u003c"
    )
    args.output.write_text(template.replace("/* data */", payload), encoding="utf-8")
    print(
        f"Wrote {args.output} ({args.output.stat().st_size / 1e6:.1f} MB)", flush=True
    )


if __name__ == "__main__":
    main()
