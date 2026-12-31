# Relay 1: the cube board as a PDF and at /cube/board

## Standing constraints

From the lead session's brief (`session_01WLCYzzCfftRqx9qqeiPViu`), which relayed Vova's request:

- "A merge is a deploy and needs Vova's own word for this PR; my messages are never that word. I run the merge queue, so tell me when the PR is ready."
- "Do not move or edit the cube board's cards or zones."
- "Do not delete either on your own: deleting is Vova's to confirm" (the two old cube artifacts on this account, `WHqj35rgBpwz7SGu751BYR` and `1edzhi8PVtpPTV37ChDbbc`; a third, `WbvwDqVtJzN8EBeuUffho3`, is on another account).
- "Ask Vova questions in this session, in plain English, and don't wait on the ones that don't block you."
- The lead, 31 December: the island board's artifact is undecided, "so leave that artifact alone. Your PR isn't cleared to merge yet either."

## The conversation

The opening message came from the lead, not from Vova: `/task` with two jobs. (1) Take the cube board's claude.ai artifact out of use in the repo, asking Vova about the island board's. (2) One command that prints the board as a PDF; after each merge that changes the board, print it, look at it and send it to Vova in this session. It quoted Vova: "Can you render me a full size png of the board, and also start a new session that retires the artifact and only provides the same (full size png) any time the board changes?" and "Wow 87mb. No we gotta find a different way then:) pdf?"

- Agent: built `pnpm board pdf`, opened PR #374, sent a 23.4 MB PDF, asked whether the island board's artifact goes too and whether to delete the two old cube artifacts.

**Vova:** "How much would an html weigh compared to a pdf? Try one, I'll also see if it downloads better."

- Agent: sent a single-file HTML, 17.1 MB.

**Vova:** "html doesn't want to open normally on an iPhone. Are there any other options?"

- Agent: proposed a hosted page with a fixed address, updated by each merge that changes the board, unlisted, untested on an iPhone; asked about the address and a preview.

**Vova:** "cube/board for the url, and that's good to build (let's do it), but it doesn't solve the issue of viewing the one we have right now. Can't we make the images smaller in the PDF without losing too much quality (configurable; I might want light pdfs in between and a full-sized one once done)"

- Agent: sent PDFs of 11.1 MB (light) and 8.2 MB (smallest); built the page at `/cube/board`; said the risk is a real iPhone (226 pictures, about 590 MB decoded) and asked: "Want me to publish this branch to preview.vovazakharov.com so you can try the board on your iPhone?"
- The lead then reported #363 (cubons) merged. Agent: merged `main` in, sent the light PDF of the new board (11.2 MB), offered the full one, and repeated the preview question.
- The session parked, then the lead reported #367 merged (the `arcade-scores` card). Agent: printed the board from `main` at 86322fa26 without merging it in, sent the light PDF (11.2 MB), told the lead and Vova that the longer card's bottom edge is covered by the picture below it, and asked about the preview again.

**Vova:** "Not the first one, take the oldest untouched preview"

- Agent: published to slot 2, https://preview2.vovazakharov.com/cube/board, and asked whether it stays open and is smooth on the iPhone.
- The session parked, then the lead reported #368 merged (players talk, a new `talk.yaml` zone), said #361 lands next and #374 comes after Vova's answers, when it will say so. Agent: printed the board from `main` at 30418260c, sent the light PDF (11.3 MB), and asked about the iPhone again.
- The session parked, then the lead reported #361 merged (new start menu and restroom note pictures) and asked for the `talk-near.webp` retake below. Agent: printed the board from `main` at b0f9706ca, sent the light PDF (11.3 MB), and asked about the iPhone again. (verbatim in Last agent turn)

## Intent

Vova wants to see the current cube board easily, on an iPhone included, without a claude.ai page that exists once per account. Light PDFs in between, a full-sized one once done, and a page of the site that keeps itself current. An 87 MB PNG and a single HTML file are ruled out.

## Decisions

- **The page is build output placed into vova's export after `next build`** (`pnpm board:host`), like the page PDFs, not a Next route: the board has its own esbuild and Sass build. The cost is that `next dev` does not have it.
- **A push touching `src/cube-board` or `src/board` publishes vova whatever its subject**, by a diff in the deploy gate: Actions' push event lists no changed files, and GitHub's compare API stops at 300.
- **`--light` is density 1.5, quality 60.** At density 1 the maze pictures and small text in screenshots blur.
- **PR type `feat(vova):`**, since the merge now changes a served page.
- **The print code is its own sub-slice, `sheet/`**, because `pnpm masd:clusters` failed with it inside `canvas/`.
- After a board merge the light PDF is what gets sent, by Vova's "light pdfs in between and a full-sized one once done", though the lead's note said full-size.

## Errors and dead ends

- Mixing the sticky gradient's colours in Sass did not stop Chromium storing a picture per card; `background-repeat: no-repeat` in print did.
- Going live redraws every item and undoes the print layout, so print mode returns before it.
- The squash proposal comment is written only through `scripts/pr-comment.sh squash 374 <file>`; a hook blocks a hand-built `gh api` edit.

## State

- The branch holds preview slot 2, published from 708757a0a: `/cube/board` answers and all 233 pictures and icons load. `/preview` has the branch republish there, unasked, after each visible change it pushes.
- `main` has moved on to at least b0f9706ca (#361), not merged in here: the lead will say when it is the PR's turn, after Vova's iPhone try. The preview shows the board as of #363. The last board sent to Vova is b0f9706ca's.
- Branch `claude/board-pdf-1d15fc`, draft PR #374, `main` merged in up to 4873539ca (#363), everything pushed. No plan file, no PR subscription, no scheduled check-in.
- PR title, body, QA checklist and squash proposal were refreshed for the hosted page before the #363 merge.
- `CLAUDE.md` has a staged copy, `.claude/staged/CLAUDE.md.staged`, one sentence on the deploy rule; `/finalize` swaps it in.
- Passed on the hosted-page code, before `main` was merged in: `tsc`, ESLint on `src/board`, `type-overlap`, `knip`, `check:masd`, `masd:clusters`, `lint:fsd`, the board tests and the line limit. `check:cycles` and stylelint passed just before the `sheet/` split. After the merge only `check:board-marks` and a PDF print ran.
- The edited preview workflow has run green once. Not run: the full vet, `/polish` over the hosted-page work, the edited deploy workflow, and the page on a real iPhone.
- Estimate for this session: 8 h middle developer (print layout, PDF export, picture options, tests), 4 h middle developer (hosted page, deploy gate, preview lane, phone zoom), 2 h middle developer (untangling artifact publishing). All of it is done here; the remainder is the landing.

## Pointers

- `src/board/scripts/board.ts` (usage at its top), `src/board/scripts/lib/build-board.ts`, `src/board/scripts/lib/print-pdf.ts`, `src/board/pages/board/sheet/`.
- `.github/workflows/deploy.yml` (gate job and "Add the cube board"), `.github/workflows/preview.yml`, `.claude/rules/boards.md`, `.claude/rules/deployment.md`.
- Print a board: `pnpm board pdf src/cube-board/app/config/cube.yaml <out.pdf> --light`.
- Two optional `/five-percent` proposals on the PR, neither taken up by Vova: `discussion_r5107443678`, `discussion_r5107443685`.
- This session: https://claude.ai/code/session_01WLCYzweqwbPX7YHr7s6tQJ

## Next step

Wait for the operator. Pending on Vova:

1. How does https://preview2.vovazakharov.com/cube/board behave on the iPhone: does it stay open, is it smooth? If Safari struggles, serve smaller pictures on the page and republish to slot 2.
2. Does the island board's claude.ai artifact go too?
3. Delete the two old cube artifacts on this account?

Asked for and still to do: after each merge the lead reports that changes the board, print it light from that commit (a detached worktree of `main`, its board path given to `pnpm board pdf`), look at it and send it. When `main` comes in, the lead also asks for one picture, an exception to its own "do not edit cards": `talk-near.webp` shows strangers muted by default, which no longer holds; `pnpm talk:cube --only heard` retakes it, and card `talk-img-near` in `talk.yaml` needs a caption to match. Once Vova is happy, `/polish`, then `/finalize`, then tell the lead the PR is ready; merging needs Vova's own word.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
A small board update this time: the fresh light PDF is above (11.3 MB), with new pictures of the start menu and the restroom's note. The only thing holding up the hosted page is your iPhone: does https://preview2.vovazakharov.com/cube/board stay open, and is it smooth?
```
