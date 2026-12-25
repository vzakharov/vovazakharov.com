#!/usr/bin/env python3
"""Runs the unrecorded-difference listing over a source and an adopter built in
temporary repositories, so nothing is cloned.

Run by path (`python3 scripts/test_muthur_unrecorded.py`), as `scripts/vet.sh` does.
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Mapping, Tuple

SCRIPT = Path(__file__).resolve().parent / "muthur-unrecorded.py"
SKILL = ".claude/skills/update-muthur"
SOURCE = {"scripts/a.sh": "a", "board/src/b.ts": "b", "board/src/c.ts": "c"}


def commit(repo: Path, files: Mapping[str, str]) -> str:
    """The files committed on top of what the repo holds; the new commit's id."""

    def git(*args: str) -> str:
        identity = ("-c", "user.name=t", "-c", "user.email=t@example.test", "-c", "commit.gpgsign=false")
        done = subprocess.run(["git", "-C", str(repo), *identity, *args], check=True, capture_output=True, text=True)
        return done.stdout.strip()

    if not (repo / ".git").exists():
        repo.mkdir(parents=True, exist_ok=True)
        git("init", "-q")
    for path, text in files.items():
        (repo / path).parent.mkdir(parents=True, exist_ok=True)
        (repo / path).write_text(text, encoding="utf-8")
    git("add", "-A")
    git("commit", "-q", "-m", "t")
    return git("rev-parse", "HEAD")


class UnrecordedTest(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.source = Path(folder.name) / "source"
        self.here = Path(folder.name) / "here"
        self.synced = commit(self.source, SOURCE)

    def listed(self, files: Mapping[str, str], record: str = "", synced: str = "") -> Tuple[int, str]:
        """The exit code and output over an adopter holding the source's files, with `files` over them."""
        watermark = json.dumps({"repo": "o/source", "lastSyncedSha": synced or self.synced})
        skill = {f"{SKILL}/watermark.json": watermark, f"{SKILL}/divergence.md": record}
        commit(self.here, {**SOURCE, **skill, **files})
        done = subprocess.run(
            [sys.executable, str(SCRIPT), str(self.source)], cwd=self.here, capture_output=True, text=True
        )
        return done.returncode, done.stdout

    def test_an_untouched_copy_lists_nothing(self) -> None:
        self.assertEqual(self.listed({}), (0, ""))

    def test_an_edited_file_is_listed_until_the_record_names_it(self) -> None:
        self.assertEqual(self.listed({"scripts/a.sh": "edited"}), (1, "scripts/a.sh\n"))
        self.assertEqual(self.listed({}, record="- **`scripts/a.sh`** — why."), (0, ""))

    def test_a_directory_entry_does_not_cover_the_files_under_it(self) -> None:
        record = "- **`board/`** — byte for byte, but for `board/src/b.ts`."
        self.assertEqual(self.listed({"board/src/b.ts": "x", "board/src/c.ts": "x"}, record), (1, "board/src/c.ts\n"))

    def test_a_longer_path_that_ends_the_same_does_not_name_it(self) -> None:
        record = "- **`kit/scripts/a.sh`** — another file."
        self.assertEqual(self.listed({"scripts/a.sh": "edited"}, record), (1, "scripts/a.sh\n"))

    def test_a_record_split_into_files_is_read_whole(self) -> None:
        split = {"scripts/a.sh": "edited", f"{SKILL}/divergence/scripts.md": "`scripts/a.sh` — why."}
        self.assertEqual(self.listed(split), (0, ""))

    def test_a_file_on_one_side_alone_is_not_a_difference(self) -> None:
        synced = commit(self.source, {"declined.sh": "x"})
        self.assertEqual(self.listed({"own.md": "x"}, synced=synced), (0, ""))

    def test_what_the_source_changed_since_the_last_sync_is_not_listed(self) -> None:
        commit(self.source, {"scripts/a.sh": "newer"})
        self.assertEqual(self.listed({}), (0, ""))

    def test_files_the_skill_settles_itself_are_not_listed(self) -> None:
        notes = {".claude/model-capabilities.md": "theirs", f"{SKILL}/watermark.json": "{}", f"{SKILL}/divergence.md": "t"}
        synced = commit(self.source, notes)
        self.assertEqual(self.listed({".claude/model-capabilities.md": "ours"}, synced=synced), (0, ""))

    def test_a_sync_point_the_clone_lacks_is_an_error_rather_than_an_empty_list(self) -> None:
        self.assertEqual(self.listed({}, synced="0" * 40), (2, ""))


if __name__ == "__main__":
    unittest.main()
