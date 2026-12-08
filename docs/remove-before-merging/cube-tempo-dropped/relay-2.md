# Relay 2 — `claude/cube-tempo-dropped`, parked

## Standing constraints

None stated by the operator in this conversation.

## The conversation

1. **Operator:** `/handle claude/cube-tempo-dropped`
   - **Agent:** Already on the branch. No plan lane (`docs/plans/` absent), no
     review lane (export verdict `none`). Reported the branch as finalized
     (head `7a84fdcc`, attested on Nov 19, PR ready, mergeable clean, `main` 7
     commits ahead without conflict), held the PR export uncommitted because the
     branch was already swept, and asked: merge, more changes, or nothing.
   - A Stop hook then asked for untracked files to be committed; the agent
     deleted the regenerable export `docs/pr/293/pr.md` instead, so as not to
     put it back on a swept, attested branch.
2. **Operator:** `https://github.com/vzakharov/vovazakharov.com/pull/293#discussion_r4625214827`
   - **Agent:** Fetched the comment: the branch's own `/five-percent` proposal
     (critical), no replies. Verified its claim in code and put the choice to
     the operator: (1, recommended) move the fresh list to the board — one
     `fresh: [ids]` key in the board's root YAML, baked into the page, never in
     db; or (2) a rule-only fix in `.claude/rules/boards.md` that whoever sets
     or clears `fresh` also bumps `updated`. Said the PR would need `/finalize`
     again after the change, and asked whether to implement option 1.
     (verbatim in Last agent turn)

## Intent

The operator pointed at the unanswered `/five-percent` proposal on
`discussion_r4625214827`; what they want done about it is not yet stated.

## Decisions

- **Export not committed.** `/handle` Step 2 commits the PR export, but
  `/finalize` had already swept `docs/pr/` (`7a84fdcc`); recommitting would land
  it in `main` and stale the attestation. Deleted instead; regenerate with the
  command under Pointers.
- **No verdict row yet.** Per `.claude/skills/five-percent/verdicts.md`, a
  proposal the operator has not answered gets no row. Once they answer (in chat
  or the thread), post their answer to the thread with the "In the session: …"
  lead-in (CLAUDE.md § "GitHub comments") and record a row in
  `writing/notes/five-percent-verdicts/claude/cube-tempo-dropped/verdicts.json`.

## Errors and dead ends

None.

## State

- **Branch:** `claude/cube-tempo-dropped`, head `7a84fdcc` (pushed) before this
  summary's commit.
- **PR:** https://github.com/vzakharov/vovazakharov.com/pull/293 — open, ready
  for review, mergeable clean, base `main`; finalize attestation on `7a84fdcc`.
  This summary's commit moves the head past the attested SHA.
- **Plan file:** none.
- **Running or waiting:** nothing. No PR subscription, no scheduled check-in.
- **Estimate:** `chore: check a finalized PR for work left to handle` —
  0.25 h middle developer, "reading a PR's state and plans to decide whether
  anything is owed is a routine triage step". Implementing either option is
  not in it.

### Watches

None.

## Pointers

- The proposal:
  `gh api repos/vzakharov/vovazakharov.com/pulls/comments/4625214827`
- The verified mechanism: `mergeItems` in
  `src/board/entities/item/model/item.ts` (db row wins on `>=`); `write` in
  `src/board/pages/board/canvas/model/store.ts`; the rule in
  `.claude/rules/boards.md`.
- Files touching `fresh`: `src/board/scripts/lib/board-file.ts` (+ test),
  `src/board/scripts/board.ts`, `src/board/pages/board/canvas/model/board.ts`,
  `src/board/pages/board/canvas/ui/find.ts`, `.../ui/found.ts`,
  `.../lib/dom.ts`, `src/board/pages/board/drawing/ui/render.ts`.
- PR export: `python3 scripts/export-github-item.py 293`.
- Transcript: https://claude.ai/code/session_01DaohkFFTERDyZKnGvh7juo

## Next step

Wait for the operator's answer to the question "Should I implement option 1,
the list on the board?" Their answer is the proposal's verdict (record it per
Decisions); then implement what they chose via `/go` § "Planless entry", and
re-run `/finalize`, which also sweeps this directory.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The bug that comment describes is real. I checked the code, and here is how it happens:

1. The `fresh` mark is stored on each card, and the live board stores the whole card in its database whenever someone edits it.
2. When the board loads, a database copy beats the YAML whenever its `updated` timestamp is the same or newer (`src/board/entities/item/model/item.ts:128`).
3. So if a marked card was ever moved on the live board, an agent that removes `fresh` from the YAML without bumping `updated` changes nothing. The "new" tag stays on the card, and the **New** button keeps going to it.
4. Nothing currently tells agents to bump `updated`; `.claude/rules/boards.md` doesn't mention it.

Nobody has answered that comment yet, and you didn't say which fix you want, so I haven't changed anything. Its two options:

1. **Keep the list on the board, not on each card (recommended).** One line in the board's YAML, `fresh: [p-go-tempo]`, built into the page and never stored in the database. Live edits can't bring the mark back, and clearing old marks means rewriting one list. It costs a schema change, the file format and the drawing code, plus its tests.
2. **Add a rule only.** Tell agents in `boards.md` that whoever sets or clears `fresh` also updates `updated`. It's cheap, but it relies on every agent remembering.

I recommend option 1. With option 2, the board shows a wrong mark whenever an agent forgets.

Either way, the PR is already marked ready to merge, so after the change I'll re-run `/finalize` before it merges. Your choice also goes on the comment thread as your answer, which is how these suggestions get scored.

Should I implement option 1, the list on the board?
```
