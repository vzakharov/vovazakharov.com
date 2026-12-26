---
description: Which artifact a board is updated at on each claude.ai account, and marking what a turn added to it as fresh
paths:
  - 'src/*-board/app/config/**'
---

# Where a board is published

**`copies.json` beside a board's file maps each claude.ai account to that
account's copy of the board**, since an artifact opens only on the account that
published it. An account's key is a hash of its organization's uuid, the repo
being public and the organizations not. `pnpm board build` prints this account's
copy, which the update goes to, or the key to add once the board is published
here for the first time; a new copy's line is committed with the work.

**These files are the board, and every copy is rebuilt from them.** A copy
behind them, or an account with none, is how things stand between visits rather
than a fault, and other accounts' copies are not this session's to update.

# The fresh mark on a board

**What a change adds to a board for the operator to see carries `fresh: true`,
and every older `fresh` on that board comes off in the same change.** The
board's New button steps through the marked cards, so a mark left over sends the
operator back to something already seen;
`grep -rl 'fresh: true' src/<name>-board/app/config/` finds them, and
`pnpm check:board-marks` fails a branch that leaves any — a base merge brings
its marks in too, so they come off once more after one.

**The mark is set by hand, because whether a change is news is a judgement**: a
card moved, re-filed or tidied in passing is not, a card whose verdict changed
is. A line takes the mark too, drawn in its colour, though the button visits
cards only.
