---
description: Which of the cube's rehearsals a branch plays, how to start them on GitHub's free runners, and what to look for in their shots
paths:
  - .github/workflows/rehearsals.yml
  - .github/workflows/rehearse-after-merge.yml
  - scripts/lib/rehearsals.ts
  - src/cube-backend/scripts/**
---

# Playing the cube's rehearsals

**`pnpm rehearsals:affected` says which ones the branch can affect**, and which
changed file decided each. Before a merge, play those alone. Where you suspect
it wrongly leaves one out, play that too, and correct `SUBJECTS` in
`scripts/lib/rehearsals.ts`, which says what code is only some rehearsals'.
After a merge that can reach any of them,
`.github/workflows/rehearse-after-merge.yml` plays every one, by itself; take a
red run of it as seriously as one of `suite.yml`.

**They play on GitHub's free runners**, all at once, none of which has a
graphics card:
`gh api -X POST repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -f ref=<branch> -f 'inputs[only]=drawing, pack'`.
Without `only` it plays them all. `pnpm on:gpu rehearse:<name>` plays one on a
rented card, for what only a card shows; `src/rental/README.md` says what that
spends. `talk` cannot be played there: its microphone is a file the rented
machine does not get.

**With no card, a page is drawn at a tenth of its size a side, and at its full
size for its shots alone**, its clock standing meanwhile. So nobody sees what
goes by between two shots: look for a fault there with `--full`, which draws
every frame at full size and takes hours, or on a card, which always does.

**A scene goes at the machine's own speed on a card, and slowly in software.**
`stageOf` sees to that, and a rehearsal that sets the clock's rate itself asks
the rig's `paced` for it. What it has to catch by looking, or by how long it
holds a key, it plays through the stage's `closely`, whose docstring says why.

**A rehearsal can pass with the wrong moment in its shots**, a hand not yet up
or a creature already gone, so look at every one of them. A shot that comes too
soon waits for more of the page's `drawn`; `movedOn` in
`src/cube-backend/scripts/lib/rehearsal-page.ts` says what that counts. A line
that goes by itself goes by the machine's own clock, sooner than a shot is taken
with no card: `keptUp` in `rehearsal-cues.ts` beside it has it stay.
