---
description: How a board reaches the operator, as a PNG of the section that changed or as an artifact per claude.ai account, and marking what a turn added to it as fresh
paths:
  - 'src/*-board/app/config/**'
---

# How a board reaches the operator

**The operator is shown the section a turn changed, as one PNG, never the whole
board as a PDF.** It is cut from the print, so that lines and cards of other
zones running across the section show too:

- `pnpm board pdf <board.yaml>` prints the whole board on one page;
- `pdftotext -bbox <pdf> -` finds the section on it by the words of its title,
  in points;
- `pdftoppm -r 108 -x … -y … -W … -H … -png -singlefile <pdf> <name>` cuts it
  out, the four in pixels, 1.5 to a point at that resolution.

**A board with a `served.json` beside its file is a page of the site that
names**, unlisted and read-only. The cube board's is
`vovazakharov.com/cube/board`, and every merge that changes the board publishes
it (`.claude/rules/deployment.md`).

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
