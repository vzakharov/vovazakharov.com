"""jpeg-board.py <built board dir> <copy dir> [quality]: the board with its
pictures as JPEG, the one format Chromium puts into a PDF as it is."""

import re
import shutil
import sys
from multiprocessing import Pool
from pathlib import Path

from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
quality = int(sys.argv[3]) if len(sys.argv) > 3 else 88


def convert(path: Path) -> str:
    with Image.open(path) as image:
        alpha = image.mode in ("RGBA", "LA", "P") and (
            image.convert("RGBA").getextrema()[3][0] < 255
        )
        if alpha:
            return f"kept {path.name}"
        image.convert("RGB").save(
            dst / "images" / f"{path.name}.jpg", quality=quality, optimize=True
        )
    (dst / "images" / path.name).unlink()
    return ""


if __name__ == "__main__":
    shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(src, dst)
    with Pool(4) as pool:
        kept = [k for k in pool.map(convert, sorted((src / "images").iterdir())) if k]
    names = {p.name[:-4] for p in (dst / "images").glob("*.jpg")}
    page = dst / "local.html"
    page.write_text(
        re.sub(
            r"images/([\w.-]+?\.(?:webp|png|jpe?g))",
            lambda m: m[0] + (".jpg" if m[1] in names else ""),
            page.read_text(),
        )
    )
    size = sum(p.stat().st_size for p in (dst / "images").iterdir())
    print(len(names), "jpegs,", round(size / 1e6, 1), "MB;", kept)
