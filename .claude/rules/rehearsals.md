---
description: Which of the cube's rehearsals play on GitHub's free runners and which on a rented card, and how to start either
paths:
  - .github/workflows/rehearsals.yml
  - src/cube-backend/scripts/**
---

# Playing the cube's rehearsals

**`SLOW`, at the top of `.github/workflows/rehearsals.yml`, is the one list of
the rehearsals too slow to draw without a card**, and decides where each plays:

- **Those not in it play on free runners**, all at once:
  `gh api -X POST repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -f ref=<branch> -f 'inputs[only]=drawing, pack'`.
  Without `only` it plays every one of them.
- **Those in it play on a rented card**, `pnpm on:gpu rehearse:<name>`, without
  asking anyone. Start all you need at once, each as a background command of its
  own: each gets its own card. `src/rental/README.md` says what a run spends,
  the credit several need, and when one falls back to software.

**Where its `renderer.json` says that no card drew a rehearsal, a cut-off or a
wait that ran out says nothing of the branch**: play it again later.

**A rehearsal joins `SLOW` when a free runner cuts it off, or fails it only for
drawing slowly**, and it has passed on a card. `talk` never can: its microphone
is a file the rented machine does not get.

**One written for slow drawing can fail on a card for reasons of its own**: a
frame moves a body by at most a tenth of a second's walk, so a key held for the
same time carries it much farther where frames are quick. Fix that in the
rehearsal; sending it back to software only hides it.
