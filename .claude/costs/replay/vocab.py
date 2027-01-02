"""Supply the pinned o200k_base data to a host without npm or file access."""

import hashlib
import io
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.request import urlopen

# The npm package is a data source only. Never run package code or install hooks.
URL = "https://registry.npmjs.org/js-tiktoken/-/js-tiktoken-1.0.21.tgz"
SHA256 = "a9e8a0c1f332c58f1a9cef2f8d7be59b31bb4b42531a3a0a64d9ad3b3d19033b"
CACHE = Path("tmp/codex-costs/o200k_base.js")
SIZE = 400_000


def vocabulary():
    if CACHE.is_file():
        data = CACHE.read_bytes()
    else:
        with urlopen(URL, timeout=40) as response:
            archive = response.read(16_000_000)
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
            data = tar.extractfile("package/dist/ranks/o200k_base.js").read(3_000_000)
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError(f"Bad tokenizer digest. Check {CACHE} or the npm tarball.")
    if not CACHE.is_file():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=CACHE.parent, delete=False) as f:
            f.write(data)
        Path(f.name).replace(CACHE)
    return data.decode("ascii").removeprefix("export default ").removesuffix(";")


if __name__ == "__main__":
    start = int(sys.argv[1]) * SIZE
    sys.stdout.write(vocabulary()[start : start + SIZE])
