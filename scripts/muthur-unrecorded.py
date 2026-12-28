#!/usr/bin/env python3
"""Lists the files that differ from the source with no reason on record.

    python3 scripts/muthur-unrecorded.py <clone>

`/update-muthur` takes a path its divergence record never mentions for the
source's own copy and merges the source's next edit into it, so a local edit
nobody recorded is lost or fought over without anyone knowing why it was made.

`<clone>` is what `scripts/muthur-sync.sh clone` made. Compared are the source
at the watermark's `lastSyncedSha` and this repo's `HEAD`, by blob id, so no
file is opened; the watermark and the record are read off the working tree. A
file counts as recorded only where its own full path stands in backticks: a
directory's entry says nothing of an edit made under it later.

Exits 0 when every difference is on record, 1 with the paths on stdout when
some are not, 2 when the two could not be compared.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Mapping

SKILL = ".claude/skills/update-muthur"
WATERMARK = f"{SKILL}/watermark.json"
# `.md` beside it is the record, and the files under it its parts.
RECORD = f"{SKILL}/divergence"

# Different by design, and the skill says how each is handled: the first two are
# never synced, the third is merged by lesson.
SETTLED = (WATERMARK, f"{RECORD}.md", ".claude/model-capabilities.md")


class CannotCompare(Exception):
    pass


def git(repo: Path, *args: str) -> str:
    done = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)
    if done.returncode != 0:
        raise CannotCompare(f"git {' '.join(args)} failed in {repo}: {done.stderr.strip()}")
    return done.stdout


def blobs(repo: Path, commit: str) -> Dict[str, str]:
    """Each path in the commit's tree, with its blob id."""
    entries = (entry.split("\t", 1) for entry in git(repo, "ls-tree", "-r", "-z", commit).split("\0") if entry)
    return {path: meta.split()[2] for meta, path in entries}


def record_of(root: Path) -> str:
    parts = [root / f"{RECORD}.md", *sorted((root / RECORD).glob("**/*.md"))]
    return "\n".join(part.read_text(encoding="utf-8") for part in parts)


def unrecorded(source: Mapping[str, str], here: Mapping[str, str], record: str) -> List[str]:
    return sorted(
        path
        for path, blob in source.items()
        if here.get(path, blob) != blob
        and path not in SETTLED
        and not path.startswith(f"{RECORD}/")
        and f"`{path}`" not in record
    )


def main(argv: List[str]) -> int:
    if len(argv) != 1:
        print("usage: muthur-unrecorded.py <clone>", file=sys.stderr)
        return 2
    try:
        root = Path(git(Path.cwd(), "rev-parse", "--show-toplevel").strip())
        synced = json.loads((root / WATERMARK).read_text(encoding="utf-8"))["lastSyncedSha"]
        found = unrecorded(blobs(Path(argv[0]), synced), blobs(root, "HEAD"), record_of(root))
    except (CannotCompare, OSError, ValueError, KeyError) as error:
        print(f"muthur-unrecorded: {error}", file=sys.stderr)
        return 2
    for path in found:
        print(path)
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
