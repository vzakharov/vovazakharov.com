---
description: >-
  Shelve or unshelve paused work that outlives its branch's merge. `/shelve
  <topic>` moves the paused plan, and what restarting needs of the working
  files, into `docs/<topic>/`, which `/finalize` does not sweep. `/shelve take
  <topic> [guidance]` unshelves and restarts it: the plan goes
  back under `docs/plans/` and continues through `/go`. Shelve when the operator
  says "shelve", "put this on the shelf", "keep this past the merge", "we'll
  come back to this". Take when they ask to resume, unshelve, pick back up or
  get back to work that has a `docs/<topic>/plan.md` — "take island off the
  shelf", "back to the island", "resume the island work" — in any words.
---

`/finalize` sweeps `docs/plans/` and `docs/remove-before-merging/` before every
merge, so paused work that has to outlive its branch's merge moves to
`docs/<topic>/` first. The shelf carries no mode: taking it back is a `/go` of
the shelved plan, and the operator's guidance at take time decides anything
else, a `/carte-blanche` lead included.

## `/shelve <topic>`

1. **The plan.** `git mv` the branch's plan — the `docs/plans/*.paused.md`, or
   the `*.in-progress.md` this session holds — to `docs/<topic>/plan.md`. With
   no plan file, ask what the shelf restarts from; never shelve an empty one.
2. **What restarting needs**, out of `docs/remove-before-merging/` and nothing
   more: the operator's last word on the work with the frames it cites, the
   reports of what is built and left, and any reference frame the plan tells
   future shots to match. History — run logs, briefs, transcripts, per-package
   frames — stays behind and is swept.
3. **Re-point every path** the moved files name that moved with them. A path
   left in the swept trees stays as written: it is read at the branch head from
   before this commit, which the PR's `refs/pull/<n>/head` keeps.
4. **The plan's own resume note**, in its built-and-left section, so the shelf
   restarts without this skill's text in anyone's head:
   - the swept paths' commit: `git show <sha>:<path>`;
   - the restart prompt: `/shelve take <topic>`;
   - the shelf's end: the commit that completes the plan `git rm -r`s
     `docs/<topic>/`, and a session pausing it again before a merge runs
     `/shelve <topic>` first, since the taken plan sits under `docs/plans/`
     again.
5. **Commit and push**, then tell the operator the restart prompt.

## `/shelve take <topic> [guidance]`

1. **Find the shelf.** Absent from the checked-out tree, it rides a branch not
   yet merged: `git fetch origin`, find the branch whose head carries
   `docs/<topic>/plan.md`, and attach to it per
   `@.claude/skills/from-branch/SKILL.md`. Off `main`, the session's own branch
   takes it.
2. **`git mv docs/<topic>/plan.md docs/plans/<topic>.paused.md`**, commit and
   push. The rest of the shelf stays where it is, read in the order the plan
   gives.
3. **Continue through `@.claude/skills/go/SKILL.md` from its Step 1**, which
   finds the paused plan and claims it, the guidance steering the work. A
   guidance that asks for a mode of its own, `/carte-blanche` or another,
   dispatches there instead, with the plan as its starting state.
