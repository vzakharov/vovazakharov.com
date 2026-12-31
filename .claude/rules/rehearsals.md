---
description: Which of the cube's rehearsals play on GitHub's free runners and which on a rented card, and how to start either
paths:
  - .github/workflows/rehearsals.yml
  - src/cube-backend/scripts/**
---

# Playing the cube's rehearsals

**`SLOW`, at the top of `.github/workflows/rehearsals.yml`, is the one list of
the rehearsals too slow to draw without a card.** Everything else about where
one plays follows from it:

- **Those not in it play on free runners**, all at once:
  `gh api -X POST repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -f ref=<branch> -f 'inputs[only]=drawing, pack'`.
  Without `only` it plays every one of them.
- **Those in it play on a rented card**, `pnpm on:gpu rehearse:<name>`, on the
  agent's own decision and one after another, since there is one card for
  everybody. The workflow refuses one asked for by name.

**Read `renderer.json` before the shots.** Where no card was to be had the
rehearsal was drawn in software, and a cut-off or a wait that ran out there says
nothing of the branch: play it again later. `src/rental/README.md` has the rest
on what a run spends and when it falls back.

**A rehearsal joins `SLOW` when a free runner cuts it off, or fails it only for
drawing slowly**, and it has passed on a card. `talk` never can: its microphone
is a file the rented machine does not get.

**One written for slow drawing can fail on a card for reasons of its own**: a
page moves a body at most a tenth of a second's way in a frame, so a key held
for the same time carries it much farther where frames are quick. Fix that in
the rehearsal; sending it back to software only hides it.
