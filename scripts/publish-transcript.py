#!/usr/bin/env python3
"""Write the conversation a paper came out of into the repo, fit to be public.

Usage:
  python3 scripts/publish-transcript.py <paper> [--transcript PATH | --session ID]

`<paper>` is the paper's folder under `research/`. The text is `session-qa.py
--dump`'s — what the operator asked and what the agent said back, with no
reasoning, tool calls or results — and lands in the folder's `transcripts/` as
`<date>-claude-<session>.md`, replacing the session's earlier copy. The session
defaults to the running one.

What the copy says beyond the export is in `<first 8 of the session id>.json`
beside it, written by hand before the first run and committed, so a later run
gives the same copy with the conversation's newer turns:

  {
    "intro": "the paragraph that opens part 1: whose conversation, what is left out",
    "edits": [
      {"line": "how the line starts", "replace": "what stands there instead"},
      {"line": "how the line starts", "note": "a paragraph to add under it"}
    ]
  }

An edit's `line` must be the start of exactly one line. Name in the intro what
the edits leave out, and mark each spot, so nobody reads the copy as complete
where it is not.

Nothing is written when an e-mail address, a path inside the machine or
something shaped like a credential is left in the text: each is reported by
file and line, and wants an edit. The check knows shapes, not secrets, so read
the copy before committing it: this repository is public.

A session of another tool, whose log `session-qa.py` cannot read, is written up
by hand in the same format, the tool named where `claude` stands.

Stdlib only — no third-party deps. Python 3.9+.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, Iterator, List

from lib.cli import die
from lib.session_transcript import TranscriptError, find_transcript

PRIVATE = {
    "an e-mail address": re.compile(r"\b(?!noreply@|git@)[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}\b"),
    "a path inside the machine": re.compile(r"(?<![\w.])/(?:root|tmp|home|Users)/[\w.-]+"),
    "something shaped like a credential": re.compile(
        r"\b(?:gh[pousr]_|github_pat_|sk-|xox[abprs]-|glpat-|hf_)[\w-]{16,}"
        r"|\bAKIA[0-9A-Z]{16}\b|\bBearer [\w.~+/-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----"
    ),
}


def recipe(path: Path) -> dict:
    try:
        found = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        die(f"write {path} first: the introduction and the edits (see this script's header)")
    except json.JSONDecodeError as exc:
        die(f"{path}: {exc}")
    if not isinstance(found, dict) or set(found) - {"intro", "edits"} or not isinstance(found.get("intro"), str):
        die(f"{path}: expected an `intro` text and a list of `edits`, nothing else")
    for edit in found.setdefault("edits", []):
        if set(edit) not in ({"line", "replace"}, {"line", "note"}):
            die(f"{path}: an edit is a `line` with a `replace` or a `note`, not {sorted(edit)}")
    return found


def apply(edit: Dict[str, str], parts: Dict[str, List[str]]) -> None:
    hits = [(name, n) for name, lines in parts.items() for n, text in enumerate(lines) if text.startswith(edit["line"])]
    if len(hits) != 1:
        die(f"{len(hits)} lines start with {edit['line']!r}, expected one")
    name, n = hits[0]
    parts[name][n : n + 1] = [edit["replace"]] if "replace" in edit else [parts[name][n], "", edit["note"]]


def private(parts: Dict[str, List[str]]) -> Iterator[str]:
    """Where something private is left. The report may be public too, so it
    names the kind and the place, never the text."""
    for name, lines in parts.items():
        for n, text in enumerate(lines, start=1):
            for kind, shape in PRIVATE.items():
                if shape.search(text):
                    yield f"{name}:{n}: {kind}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Write a paper's conversation into the repo, fit to be public.")
    parser.add_argument("paper", help="the paper's slug")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--transcript", type=Path, help="the session .jsonl")
    source.add_argument("--session", metavar="ID", help="the transcript of this session id")
    args = parser.parse_args()

    git = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, check=False)
    if git.returncode != 0:
        die(git.stderr.strip())
    root = Path(git.stdout.strip())
    folder = root / "research" / args.paper
    if not (folder / "paper.tex").is_file():
        die(f"no paper {args.paper!r} under research/")
    try:
        transcript: Path = args.transcript or find_transcript(args.session)
    except TranscriptError as exc:
        die(str(exc))

    short = transcript.stem[:8]
    out = folder / "transcripts"
    said = recipe(out / f"{short}.json")

    with tempfile.TemporaryDirectory() as tmp:
        export = [sys.executable, str(Path(__file__).with_name("session-qa.py")), "--transcript", str(transcript)]
        # The introduction and each note come with an empty line, all of them in one part at worst.
        added = 2 * (1 + sum("note" in edit for edit in said["edits"]))
        ran = subprocess.run(
            [*export, "--dump", tmp, "--spare-lines", str(added)], stdout=subprocess.DEVNULL, check=False
        )
        if ran.returncode != 0:
            return ran.returncode
        parts = {
            p.name.replace(short, f"claude-{short}"): p.read_text(encoding="utf-8").rstrip("\n").split("\n")
            for p in sorted(Path(tmp).glob("*.md"))
        }

    for edit in said["edits"]:
        apply(edit, parts)
    next(iter(parts.values()))[1:1] = ["", said["intro"]]
    left = list(private(parts))
    if left:
        die("\n".join([*left, "Nothing written: add an edit for each to " + str(out / f"{short}.json")]))

    for old in [*out.glob(f"*-{short}.md"), *out.glob(f"*-{short}-*.md")]:
        old.unlink()
    for name, lines in parts.items():
        (out / name).write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"{(out / name).relative_to(root)}  {len(lines)} lines")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
