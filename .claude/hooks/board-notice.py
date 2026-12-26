#!/usr/bin/env python3
"""Remind a session to watch and open the board a plan on its branch names.

A plan run as a board (`.claude/skills/mammoth/notes/`) opens with
`**The plan is the board**` and names the board's `src/<x>-board/app/config/`,
whose `copies.json` maps each claude.ai organization to its copy's url: an
artifact is seen only by the account that published it, and the operator works
the same branch from several. The key is `organization_key()` of the session's
`CLAUDE_CODE_ORGANIZATION_UUID`, a hash, so a public repo does not say which
organizations the operator works for; `src/board/scripts/lib/copies.ts` reads
the same file by the same key. A board with no copy for the session's
organization gets a notice asking for one.

Every session that picks the plan up owes its copy two calls:
`ArtifactComments` `watch`, so a publish or a comment sent to Claude wakes it,
and `Artifact` `open`, the only call that puts the board in the session's
artifact list where the operator finds it. Both were forgotten pickup after
pickup while they lived only in the plan's prose, so this hook reads the
session's transcript on every prompt and names whichever is still missing,
until both are there. A `publish` to the board's url counts as an open.

Once both calls are made, the notice turns into the publish rule: the board is
republished whenever something interesting or significant turns up, in the game
or in the conversation about it, and the notice says how many operator messages
have passed since this session last published — the board was otherwise
forgotten in the heat of the work.

Only the lead owes the board anything. A member's branch forks from the lead's
and carries the plan with it, but it also carries its memo channel —
`memo.md` in the branch's own working directory (`scripts/memo/memo.py`) — and
on such a branch the hook stays silent, so no member is woken by the board.

Fails open — an unreadable payload or transcript is stderr and exit 0.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Dict, Iterable, List, Set, Tuple

from memo_channel import has_channel
from session_state import project_root
from transcript_marks import artifact_id

HEADER = "**The plan is the board**"
CONFIG = re.compile(r"src/[a-z0-9-]+-board/app/config/")


def organization_key(organization: str) -> str:
    """The organization as `copies.json` names it: the head of its uuid's SHA-256."""
    return hashlib.sha256(organization.encode()).hexdigest()[:12]


def say(message: str) -> None:
    print(f"board-notice: {message}", file=sys.stderr)


def read_copies(path: Path) -> Dict[str, str]:
    """A board's copies by organization; none when the file is not there yet."""
    if not path.exists():
        return {}
    copies = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(copies, dict):
        raise ValueError("not a map of organizations to urls")
    return copies


Boards = Tuple[List[str], List[str]]


def boards(root: Path, key: str) -> Boards:
    """The urls of the copies the organization `key` names, of the boards the
    branch's plans declare, one per plan in name order, and the `copies.json`
    of each board with no copy for it."""
    urls: List[str] = []
    uncopied: List[str] = []
    for plan in sorted((root / "docs" / "plans").glob("*.md")):
        try:
            text = plan.read_text(encoding="utf-8")
        except OSError as error:
            say(f"cannot read {plan} ({error}).")
            continue
        at = text.find(HEADER)
        if at < 0:
            continue
        config = CONFIG.search(text, at)
        if not config:
            say(f"{plan} is run as a board and names no `src/<x>-board/app/config/`.")
            continue
        file = f"{config.group()}copies.json"
        try:
            url = read_copies(root / file).get(key)
        except (OSError, ValueError) as error:
            say(f"cannot read {file} ({error}).")
            continue
        found, value = (uncopied, file) if url is None else (urls, url)
        if value not in found:
            found.append(value)
    return urls, uncopied


PROMPT = object()


def events(lines: Iterable[str]) -> Iterable[object]:
    """Each tool use, as its block, and each operator prompt, as `PROMPT`, in
    transcript order. A prompt is a record the harness marks as a human's
    (`origin.kind`), which leaves out task notifications and hook feedback."""
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if not isinstance(record, dict):
            continue
        origin = record.get("origin")
        if isinstance(origin, dict) and origin.get("kind") == "human":
            yield PROMPT
            continue
        content = (record.get("message") or {}).get("content")
        if isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and block.get("type") == "tool_use":
                    yield block


Done = Tuple[Set[str], Set[str], Set[str], Dict[str, int]]


def done(lines: Iterable[str]) -> Done:
    """The artifact ids this transcript watches, as of its last watch call for
    each; the ids it released — its last watch call stopped it, as a relay
    does, and no operator prompt has come since, unless a successor was started
    after the stop, which then holds the board for good; the ids it has opened
    or published to; and, per id it has published to, the operator prompts
    since the last publish. An operator back in a parked session makes it the
    one holding the board again, so its prompt turns a stop into a missing
    watch."""
    watched: Set[str] = set()
    released: Set[str] = set()
    handed: Set[str] = set()
    opened: Set[str] = set()
    since: Dict[str, int] = {}
    for event in events(lines):
        if event is PROMPT:
            for ident in since:
                since[ident] += 1
            released &= handed
            continue
        assert isinstance(event, dict)
        if str(event.get("name", "")).endswith("__create_session"):
            handed |= released
            continue
        given = event.get("input") or {}
        ident = artifact_id(given.get("url"))
        if not ident:
            continue
        action = given.get("action", "publish")
        if event.get("name") == "ArtifactComments" and action == "watch":
            stopped = given.get("on") is False
            (released.add if stopped else released.discard)(ident)
            (watched.discard if stopped else watched.add)(ident)
            handed.discard(ident)
        elif event.get("name") == "Artifact" and action in ("open", "publish"):
            opened.add(ident)
            if action == "publish":
                since[ident] = 0
    return watched, released, opened, since


def reminder(url: str, since: Dict[str, int]) -> str:
    count = since.get(artifact_id(url))
    when = (
        "This session has not published it yet"
        if count is None
        else f"This session last published it {count} operator message{'' if count == 1 else 's'} ago"
    )
    return (
        f"The board ({url}): publish it whenever something interesting or significant "
        "turns up, in the game or in the conversation about it — the plan's standing "
        f"constraints. {when}; if anything since is worth pinning, pin it this turn."
    )


def notice(urls: List[str], watched: Set[str], released: Set[str], opened: Set[str], since: Dict[str, int]) -> str:
    owed = []
    for url in urls:
        ident = artifact_id(url)
        if ident in released:
            continue
        calls = []
        if ident not in watched:
            calls.append(f"`ArtifactComments` `watch` with url {url}")
        if ident not in opened:
            calls.append(f"`Artifact` `open` with url {url}")
        owed.extend(calls)
    if not owed:
        return " ".join(reminder(url, since) for url in urls if artifact_id(url) not in released)
    return (
        "A plan on this branch is run as a board, and this session has not yet made "
        + ("these calls" if len(owed) > 1 else "this call")
        + " on it: "
        + "; ".join(owed)
        + ". Make them now, before the turn's work: the watch is what wakes the "
        "session on a publish or a comment sent to Claude, and the open is what "
        "puts the board in the session's artifact list for the operator. A "
        "session handing the plan on stops its watch (`on: false`) first, and one "
        "its operator came back to after parking watches it again."
    )


def uncopied_notice(files: List[str], key: str) -> str:
    return (
        "A plan on this branch is run as a board, and "
        f"{', '.join(files)} {'has' if len(files) == 1 else 'have'} no copy for this session's "
        f"claude.ai organization, keyed `{key}`: an artifact is seen only by the account that "
        "published it. If `Artifact` `list` shows this board already published here, add it; "
        "otherwise build the board as the plan says and publish it as a new artifact with the "
        f'capabilities the page uses, then add it — as `"{key}": "<artifact url>"`, committed '
        "and pushed. Then watch and open it."
    )


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read())
    except ValueError:
        say("unreadable payload; no board notice.")
        return 0
    if not isinstance(payload, dict):
        return 0
    root = project_root(payload)
    if root is None:
        return 0
    organization = os.environ.get("CLAUDE_CODE_ORGANIZATION_UUID", "")
    if not organization:
        say("no CLAUDE_CODE_ORGANIZATION_UUID, so no copy of a board to name.")
        return 0
    key = organization_key(organization)
    urls, uncopied = boards(root, key)
    if not (urls or uncopied) or has_channel(root, "board-notice"):
        return 0
    try:
        with open(payload.get("transcript_path") or "", encoding="utf-8") as transcript:
            watched, released, opened, since = done(transcript)
    except OSError as error:
        say(f"cannot read the transcript ({error}); no board notice.")
        return 0
    parts = [notice(urls, watched, released, opened, since)] if urls else []
    if uncopied:
        parts.append(uncopied_notice(uncopied, key))
    text = " ".join(part for part in parts if part)
    if text:
        json.dump(
            {"hookSpecificOutput": {"hookEventName": payload["hook_event_name"], "additionalContext": text}},
            sys.stdout,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
