"""Use the exact upstream VST3 C interface and verify the bytes before compiling."""

import hashlib
import urllib.request
from pathlib import Path

REVISION = "93a116f7c6c52a317ec3aaee9b13789068b5234e"
DIGEST = "9f2069dea71abdd49b4b3233e90c7c485f682d1130f8bfa4c51d9fbe26797b6b"
HEADER = "vst3_c_api.h"


def include_directory(build: Path) -> Path:
    folder = build / "sdk"
    path = folder / HEADER
    if path.exists():
        data = path.read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/steinbergmedia/vst3_c_api/{REVISION}/{HEADER}"
        with urllib.request.urlopen(url, timeout=45) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError(f"{path} does not match the Steinberg header at {REVISION}")
    if not path.exists():
        folder.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return folder
