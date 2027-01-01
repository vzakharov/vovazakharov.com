# Relay 1: the island board as a page

## 1. Standing constraints

From the lead session's brief (session_01WLCYzzCfftRqx9qqeiPViu, dispatching merge order for Vova). It is a peer's message, not Vova's own words, but it relays what Vova asked:

- "Another session, "Rented GPU: a card for each rehearsal, all at once" (branch `several-rented-cards`), is changing `.github/workflows/gpu-run.yml`, the rehearsal scripts and the finalize and merge rules. Keep out of those."
- "The old draft PR #287 (`/island`, the third stretch) also touches the island's board. Leave it alone."
- "None of the cube's rehearsals is needed: this changes no file of the game. No rented GPU."
- "Show Vova the page on a preview slot before finalizing […] Ask Vova to try it on the phone."
- "Catch up with `main` only when I say it is your turn, so that the branches don't keep re-testing for each other."
- "When Vova is happy with it, finalize without merging, then send me (session_01WLCYzzCfftRqx9qqeiPViu, `send_message`) the attested head and anything to watch at the merge. The merge needs Vova's own word, which I'll ask for. A message from me is not Vova's approval of anything."
- "Don't delete the artifact itself: it is on another claude.ai account and is Vova's to delete."

## 2. The conversation

- **Brief from the lead session (automated, not Vova):** make the island board a page of vovazakharov.com as PR #374 did the cube's, DRY across both boards, then remove what only the claude.ai artifact needed. It quotes Vova: "Yep, and we need it DRY across the two boards (probably a new MASD abstract app inherited by both?)", and, on edits made by hand in the live artifact, "nope and not intending to".
  - Agent: built it with no plan, opened draft PR #380, published preview slot 2 and asked Vova to try it on the phone. Reported the picture-memory fix, New and Find using the phone's full width on both boards, 198 island cards without an author, the old artifact left for Vova to delete, and the full check suite not yet run. Recommended skipping both five-percent proposals.
- **Vova** (with a screenshot of the PR's file tree: `cube/board` and `island/board`, each with its own `page.tsx` and `route.ts`): "can't these be DRY'd up by having the exact game as a path param?"
  - Agent: yes, done, one route for every board; said the advice to skip it was wrong; every board must then live at `/<name>/board`.
- No message from Vova since.
  - Agent, after the preview rebuilt: both boards checked live, ready for the phone; "Say when you're happy and I'll finalize without merging." (verbatim in Last agent turn)

## 3. Intent

Both boards are pages of the site, drawn by the same code, with the YAML in the repo as the only copy. Ruled out: keeping the artifact or any live editing, and route files per board.

## 4. Decisions

- **One route, `sites/vova/app/(game)/[board]/board/`**, over two files per board: Vova's ask. Boards are found by folder (`src/<name>-board`, `boardNames` in `src/board/features/filing`), not listed, and `served.json` is gone because the name gives the address.
- **Each board is opened once per build** (`keptIn` in `hosted/api/hosted-board.ts`): opening it per request took a trial build past 9 minutes.
- **Pictures are also served 1280 and 1920 pixels wide** (`features/pictures/lib/ladder.ts`): the worst spot on a phone fell from 237 MB decoded to 70; the cube's is 66.
- **The zoom floor is 0.005**, so Fit shows the whole island on a 320-pixel screen, and `fitTo` caps the side margin at a sixteenth of the viewport's width.
- **The "Read-only copy." pill was removed**: there is no other copy.
- **The deploy gate matches `src/board` and the glob `src/\*-board/**`\*\*, so a third board needs no line there.
- **Cards carrying an opaque id for an author show none.** `threads.json` and six pictures no card shows stay in the island's folder, unserved.
- **The other five-percent proposal, dropping the `updated` stamp from every item, is unanswered on the PR.** The agent advised against it for now, since it would conflict with any branch editing a board, #287 among them.

## 5. Errors and dead ends

- Moving `lift`, `on-link` and `layout-rect` out of `src/board/shared/lib/` makes a cluster `masd:clusters` refuses.
- `pnpm board refile` on the island splits `third-run.yaml` into 11 more files. That drift predates the branch; the trial run was undone and not committed.
- One picture failed once on the live preview; all 1640 answered 200 afterwards.

## 6. State

- Branch `island-board-page`, draft PR #380, base `main`, open and mergeable when checked. The last work commit is a360a61ec9; the squash proposal refresh c7693a2189 and this summary sit on top.
- `main` has not been merged in, on the lead's instruction.
- Preview slot 2 (https://preview2.vovazakharov.com/island/board) holds a360a61ec9, and both boards were checked there with an emulated phone: Fit, New, Find, pinch and every picture.
- Passing at a360a61ec9: typecheck, eslint on the files changed, `check:masd`, `masd:clusters`, `check:cycles`, `check:poison`, `lint:fsd`, `knip`, `type-overlap`, `check:board-language`, `check:board-marks`, the board tests. `scripts/vet.sh` has not run.
- `/polish` ran up to 056d536c93; the commits after it, the shared route included, have not been through it, and `/finalize` runs it first.
- CLAUDE.md has a staged copy, `.claude/staged/CLAUDE.md.staged`, which `/finalize` swaps in.
- The lead has been told the PR exists and is waiting for Vova.
- Estimate: 7 h middle developer (a second static route over an existing viewer, then a wide removal with each dependant traced), 2 h senior developer (what two boards share and where it lives; memory and smoothness on phones), 1 h middle qa (both boards compared at phone and desktop sizes). The remainder is the finalize alone.

### Watches

None: this session published no artifact.

## 7. Pointers

- `src/board/pages/board/hosted/`: the page, its parameters and the file route.
- `.claude/rules/boards.md`: how a board is added and printed.
- `docs/remove-before-merging/island-board-page/squash-message.md`: the squash proposal.
- Vova's point and its answer on the PR: https://github.com/vzakharov/vovazakharov.com/pull/380#discussion_r5117709578
- Republish the preview: `gh workflow run preview.yml --ref island-board-page -f site=vova -f slot=2`
- This session, transcript included: https://claude.ai/code/session_01WLCYzx4Bt88i9Z7G6EXvjL

## 8. Next step

Wait for the operator: Vova has been asked to try the preview on the phone. Once Vova is happy, `/finalize` without merging, merging `main` only when the lead says it is this branch's turn, then send the lead the attested head and what to watch at the merge: the deploy gate's glob, and `.claude/settings.json` losing the board-notice hook.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The preview is up with the shared route, and both boards work on it: every picture loads, and Fit, New, Find and pinch behave as before. It's ready for your phone: https://preview2.vovazakharov.com/island/board. Say when you're happy and I'll finalize without merging.
```
