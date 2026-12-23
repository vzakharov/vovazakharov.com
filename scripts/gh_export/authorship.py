"""Who wrote a post: the login, and whether the agent or a human wrote it.

`$GH_TOKEN` lets agents post under the operator's login. Agents sign comments
with a footer. The /five-percent review summary carries a commit marker.
"""

from __future__ import annotations

import re
from typing import Any

# The footer's two forms: this repo's comment rule, and the harness's own
# PR-description block.
_ATTRIBUTION_FOOTER = re.compile(
    r"(?:\A|\n)\s*"  # the whole body, or a break from the prose above
    r"(?:-{3,}[ \t]*\n\s*)?"  # optional horizontal rule
    r"(?:🤖[ \t]*)?"
    r"_?Generated (?:by|with) "
    r"(?:\[Claude Code\]\(https://claude\.(?:ai/code|com/claude-code)/?\)_?"
    r"(?:\s*https://claude\.ai/code/session_[A-Za-z0-9_-]+)?"
    r"|\[(?:OpenAI )?Codex\]\(https://(?:chatgpt|openai)\.com/codex/?\)_?"
    r"|Codex_)"
    r"\s*\Z"
)
_REVIEW_MARKER = re.compile(r"<!-- five-percent: [0-9a-f]{40} -->")
_REVIEW_HEADING = re.compile(r"\*\*/five-percent\*\*(?::| ·) [^\r\n]+")


def login_of(holder: Any, default: str = "?") -> str:
    """Login of a `user`/`actor`/`requested_reviewer`-shaped nested object."""
    return (holder or {}).get("login") or default


def split_agent_footer(body: str) -> tuple[bool, str]:
    """Flag agent posts and strip the footer. Preserve review summary markers.

    Anchored at the end, so a footer quoted mid-post stays prose rather than
    reading as a signature.
    """
    body = body.rstrip()
    # The counts on the first line can be in any language. Some reviews
    # also carry an attribution footer just before the final commit marker.
    summary, _, marker = body.rpartition("\n")
    if _REVIEW_MARKER.fullmatch(marker):
        heading = _ATTRIBUTION_FOOTER.sub("", summary).rstrip()
        if _REVIEW_HEADING.fullmatch(heading):
            return True, f"{heading}\n{marker}"
    match = _ATTRIBUTION_FOOTER.search(body)
    if not match:
        return False, body
    return True, body[: match.start()].rstrip()


def attribution(holder: Any, by_agent: bool) -> str:
    """`@login (agent)` / `@login (human)` — `(human)` rather than the
    `(operator)` #55 asked for, a third-party reviewer being neither.
    """
    return f"@{login_of(holder)} ({'agent' if by_agent else 'human'})"
