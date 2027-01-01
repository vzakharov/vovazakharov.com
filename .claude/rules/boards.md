---
description: How a board reaches the operator, as a PDF or as an artifact per claude.ai account, and marking what a turn added to it as fresh
paths:
  - 'src/*-board/app/config/**'
---

# How a board reaches the operator

**`pnpm board pdf <board.yaml>` prints a board as a one-page PDF**, which is
sent to the operator as a file; `--light` halves its size, for a look on a
phone.

**A board with a `served.json` beside its file is a page of the site that
names**, unlisted and read-only. The cube board's is
`vovazakharov.com/cube/board`, and every merge that changes the board publishes
it (`.claude/rules/deployment.md`); `next dev` has it too.

**A board is published as an artifact only where `copies.json` sits beside its
file**. The file maps each claude.ai account to that account's copy of the
board. An account's key is a hash of its organization's uuid, the repo being
public and the organizations not. `pnpm board build` prints the copy to publish
over, or the key to add once the board is first published on this account; a new
copy's line is committed with the work, and a board to be published for the
first time starts with `{}`. Other accounts' copies are not this session's to
update.

# The fresh mark on a board

**What a change adds to a board for the operator to see carries `fresh: true`,
and every older `fresh` on that board comes off in the same change.** The
board's New button steps through the marked cards, so a mark left over sends the
operator back to something already seen;
`grep -rl 'fresh: true' src/<name>-board/app/config/` finds them, and
`pnpm check:board-marks` fails a branch that leaves any. Merging the base brings
in the base's marks, so they come off again after it.

**The mark is set by hand, because whether a change is news is a judgement**: a
card moved, re-filed or tidied in passing is not, a card whose verdict changed
is. A line takes the mark too, drawn in its colour, though the button visits
cards only.
