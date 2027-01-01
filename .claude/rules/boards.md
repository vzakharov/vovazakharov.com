---
description: How a board reaches the operator, as a page of the site or as a PDF, and marking what a turn added to it as fresh
paths:
  - 'src/*-board/app/config/**'
---

# How a board reaches the operator

**A board is a page of the site**, unlisted and read-only, at the address the
`served.json` beside its file gives: `vovazakharov.com/cube/board` and
`vovazakharov.com/island/board`. Every merge that changes a board publishes it
(`.claude/rules/deployment.md`), and the file in the repo is the only copy, so a
board is edited there and nowhere else.

**A new board is its app with the YAML and a `served.json`, and two route files
at that address** calling `hostedBoard` with its name, as the cube board's under
`sites/vova/app/(game)/cube/board/` do; all else is `src/board`'s.

**`pnpm board pdf <board.yaml>` prints a board as a one-page PDF**, which is
sent to the operator as a file; `--light` halves its size, for a look on a
phone.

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
