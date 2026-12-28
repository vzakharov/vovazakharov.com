# Relay 1 — `masd:clusters` past a file only the barrel imports (parked)

## Standing constraints

- "Before cutting anything, show the operator the list with a recommendation for
  each and ask which to cut in this change."
- "Never add a `masd-disable` marker without their yes."
- "Check whether other sessions have open branches touching `src/cube` before
  moving files there."

The first is half met: the list was shown and the question asked. No answer has
come, so nothing may be cut and no marker added yet.

## The conversation

1. **Operator** (the session's opening prompt):

   > `pnpm masd:clusters` (`scripts/masd-clusters.ts`) has a blind spot. Read
   > `.claude/rules/masd.md` and `scripts/masd-check.README.md` first.
   >
   > **The hole.** In `unitClusters`, a candidate is dropped unless
   > `connected(stays, imports)`: the non-barrel files left behind must import
   > each other into one piece. If the unit already holds a file connected to
   > nothing but its barrel, the leftover can never be one piece, so every
   > candidate in that unit is dropped, whatever its gain. In
   > `src/cube/pages/cube` that file is `lib/cube-metadata.ts`, imported only by
   > the slice's `index.ts`. The check then reports nothing for a slice of about
   > 169 files.
   >
   > **What the condition is for.** It keeps a cut from going around a unit
   > rather than through it: `blind-test` once had a `quiz/` that left only a
   > wrapper and the router's `metadata` above it. The fix has to keep refusing
   > that case.
   >
   > **A fix that was tried and worked in an experiment.** Count the connected
   > pieces of the unit's non-barrel files once. Drop a candidate only if what
   > stays is in more pieces than that, or has no piece of at least two files.
   > On the code as of 25 Dec 2026 this flags 12 of 327 units:
   > `clip/pages/horowo-clip`, `cube/features/decor/room`,
   > `cube/features/voice`, `cube/pages/cube` (9 clusters, 98 files, the largest
   > rooted at `ui/cube-canvas.tsx` with 61),
   > `hide-and-seek/pages/hide-and-seek`, `island/pages/island` (the two
   > painters, 69 and 43 files), `maya/entities/maya`,
   > `mushrooms/entities/landscape`, `mushrooms/features/insects-fly/perch`,
   > `mushrooms/features/play-flowers`, `mushrooms/pages/mushrooms`,
   > `tsim-demo/pages/tsim-demo`.
   >
   > **What to do.** Fix the condition, add tests for both the loose-file case
   > and the `blind-test` case, update the script's header and the README's
   > section on clusters. The check is a gate in `./scripts/vet.sh`, so it goes
   > red on those 12 until each is cut into sub-slices or carries a marker the
   > operator approves. Before cutting anything, show the operator the list with
   > a recommendation for each and ask which to cut in this change. Never add a
   > `masd-disable` marker without their yes. Check whether other sessions have
   > open branches touching `src/cube` before moving files there.
   >
   > Done when the check reports honestly, its tests cover both cases, and the
   > full vet is green with the cuts the operator chose.

   **Agent:** fixed the check and pushed it, changing the suggested condition in
   one place; showed the twelve units with advice for each; asked three
   questions — whether to cut the six advised, whether to add a marker to each
   of four, and how the cube's two units should wait.

2. **Operator:** "let's park"

   **Agent:** parked, and mentioned that the copy of the checker vendored from
   `muthur` has the same blind spot. (verbatim in Last agent turn)

3. **Operator:** "let's sync with main. also, where's the mr \*pr"

   **Agent:** merged `main`, opened draft #341, measured the flagged units again
   and put the three questions once more, changed by what `main` brought.

## Intent

An honest gate: `masd:clusters` reports every cluster it should, and the full
vet is green because the flagged units were cut or deliberately spared, not
because the check looks away. The operator chooses the cuts.

## Decisions

- **The condition is tighter than the one in the prompt.** What a cut leaves is
  read inside the piece the cluster is cut from (a piece: non-barrel files
  joined by imports): at least two files, still in one piece. Where the cluster
  is its whole piece, some other piece has to hold two files. The prompt's
  version lets a big unrelated piece vouch for a thin cut; on
  `mushrooms/entities/landscape` it asked for `paint-moon` to be cut from under
  `moon-view`. Both versions flagged the same units when compared. The operator
  has been told and has not objected or agreed.
- **No plan at the start, a paused one now.** The fix was one function; the plan
  file exists because the cuts wait on an answer.
- **The PR title is a `chore:`**, since no page changes and `fix:` without a
  site would publish all six.
- **Proposed, not approved — one marker per unit.** A marker in a cluster's root
  spares that root alone, and the next candidate then surfaces: 31 in all for
  `cube/pages/cube`. The proposal is to let the check accept a marker in the
  unit's `index.ts`, temporary and naming an issue, for that one. It is not
  built, and no issue is filed.

## Errors and dead ends

- The prompt's 12 of 327 is `main` at `f08e61f9c3`; the branch began at
  `4484965057`, where it was 11 of 321. With #331 and #339 in, it is 14 of 425.
- `scripts/vet.sh` prints "vet OK" for its local phase before the run on GitHub
  has finished; only the last verdict counts.

## State

- Branch `claude/masd-clusters-loose-files-1xs3dg`, `main` at `aa39e0840f`
  merged in cleanly as `a81db30957`, everything pushed. Draft PR #341, with the
  squash proposal posted and tracked beside this file.
- `6affaaff05` is the fix: script, header, tests, README. Its 12 tests pass on
  the merged tree, lint and format are clean.
- Vet on `a81db30957`: run 52284421979, still going when this was written, every
  build, lint and type check that had finished green. Its `source` job is bound
  to fail on `clusters`, which exits 1 here until the units are dealt with;
  anything else red in it is news.
- Plan: `docs/plans/masd-clusters-loose-files.paused.md`, with the table of
  units, marker counts, PRs in the way and what is left.
- `/polish` has not run; it follows the cuts.
- `.claude/artifacts/scripts/masd-clusters.ts`, vendored from
  `vzakharov/muthur`, still has the old condition. It was left alone, its home
  being the source; the operator has been told.
- Estimate, this session's own work only: 3 h senior developer, 1 h senior
  architect. The cuts are not in it.
- No PR subscription, no scheduled task, no watches.

## Pointers

- `docs/plans/masd-clusters-loose-files.paused.md` — the work left, by unit.
- `scripts/masd-clusters.ts` — `piecesOf` and `leavesUnit` are the fix.
- `scripts/masd-check.README.md` § "A cluster is a dominator subtree" — why each
  wider reading lost.
- `.claude/rules/masd.md` § "Sub-slices" — a unit holding a sub-slice holds only
  sub-slices, so a cut moves the whole unit.
- `pnpm masd:clusters` prints each cluster's files and what it takes from the
  rest.
- `gh api repos/vzakharov/vovazakharov.com/pulls/332 --jq .merged_at`, and 340
  and 306, say whether the cube page is free.
- This session's transcript:
  https://claude.ai/code/session_016Z4TKoEa26kZzLd1rBQXXD

## Next step

Wait for the operator. Three questions are pending:

1. Cut the eight units advised (clip, hide-and-seek, tsim-demo, the mushrooms
   page, perch, the island, the arcade hall, the cube's voice), or leave the
   island out?
2. Add a `masd-disable` marker to each of the five advised (maya, play-flowers,
   landscape, the arcade's painter, the cube's world)?
3. Let `cube/pages/cube` wait behind one temporary marker in its `index.ts`,
   which the check first has to learn to read, or hold #341 until #332, #340 and
   #306 merge?

Once they answer, `/go` resumes the paused plan with the answer recorded in it.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
Parked. The check's fix is pushed, no files have moved, and my three questions about the cuts are still open.

To pick this up later, start a new session with:

```
/relay take claude/masd-clusters-loose-files-1xs3dg — check fixed and pushed, no units cut yet, three questions open, no PR
```

You can also just answer the questions here. The summary is about 12,300 characters, roughly 3,000 tokens.

**One thing I left out earlier:** the copy of this checker in `.claude/artifacts/scripts/`, which comes from `muthur`, has the same blind spot. I left it alone because the fix belongs in `muthur`.

The cube will keep growing in the meantime, as cubes in this repository tend to.
````
