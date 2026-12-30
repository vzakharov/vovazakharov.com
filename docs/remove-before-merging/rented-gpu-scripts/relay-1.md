# Relay summary 1 — rented-gpu-scripts (parked)

## 1. Standing constraints

From the brief that opened the session, written by the agent of another session, not typed by Vova:

- "The repository and its workflow logs are public: print no key, no URL holding a key, and no raw provider answer. No provider key goes to the rented machine. Every rental needs a hard time limit and a confirmed removal, including when the job fails."
- "A run must say plainly which renderer it used, and why it fell back when it did, so a software timing is never read as a real card's."
- "The hack, for reference only, never to be merged as is: branch `claude/wizardly-hypatia-0wvm4u`." and "The commit 16376bfae1 on that branch is an unrelated shader fix that waits for Vova's answer in the other session: leave it alone."
- "The auto-mode classifier refused the paid dispatch until Vova approved it in an explicit message. Expect the same, and ask rather than look for a way around it."

The same brief said to rent nothing until Vova answered what may be spent and by whom. Vova has answered: see the second operator message below.

## 2. The conversation

1. **Opening brief (automated, from the parent session, condensed):** let the GPU-heavy scripts run on a rented vast.ai card when one is available and affordable, else in today's software renderer; take it through `/task`. It quoted Vova: "let's start a side session to have this gpu-heavy stuff run on vast.ai when available/enough funds".
   - **Agent:** published a plan as draft PR #370 and asked three questions: how much a month, who may start a paid run (a: agents, b: only on Vova's yes), and what a timing run does without a card (a: finish in software, clearly labelled).
2. **Vova:** "let's go"
   - **Agent:** started building the approved plan. The answers to the three questions had not reached it.
3. **Vova:** "I said:

   1- whatever limit is available on vast.ai is good to spend, I don't hold more than $5 there and if at any point I realize that it runs out too fast, I'll just reconsider. But ofc the agents should apply common sense
   2- a but without my approval
   3- a"
   - **Agent:** took these as: no monthly limit of ours, agents may start paid runs unasked, timing runs finish in software with a label.

4. **Vova:** "the harness must've omitted it due to the cache hook"
   - **Agent:** carried on, then built and pushed everything, ran the quality passes and refreshed the PR. It closed by saying the work is ready for review, that no real card has been tried, and by asking three non-blocking questions. (verbatim in Last agent turn)

## 3. Intent

Vova wants the slow drawing scripts to use a real card cheaply and without being asked each time, and wants to be able to trust which renderer a number came from. Ruled out: a monthly spending limit of ours, and approval for each run.

## 4. Decisions

- **Only the browser moves to the rental**, over SSH, instead of moving the whole job there: the scripts stay unchanged and no key leaves the GitHub runner.
- **`gpu-run.yml` has its own concurrency group**, not the Island's: GitHub drops a waiting job when another joins, which could drop Vova's flight. Each side declines when the account already rents something.
- **A clock mismatch between runner and rental falls back to software.** No check for stale queued requests was built.
- **A commit without `src/kernel/scripts/lib/rented-browser.ts` is refused before the order**, which answers `/five-percent`'s critical proposal. Only the script itself writes the report of what drew a run.
- **`time:cube --against` prints a percentage only on a real card**: software noise reached 42% between identical shaders.
- **The PR title is a `chore:`**, so the merge publishes no site.
- **Per-run caps stay**: one card, under $0.50 an hour, half an hour.

## 5. Errors and dead ends

- Sending all of Chrome's traffic through the tunnel broke the page's analytics script, which our scripts read as a page error, so only localhost goes through.
- `git add docs` once committed the PR body's working copy; removed since. Stage files by name after `pr-body.py pull`.
- The message to the parent session failed: "Cannot send events to inactive session". It has not been told the result.

## 6. State

- Branch `claude/rented-gpu-scripts`; PR #370, open and draft; last pushed commit before this summary 490d60dd62.
- Plan: `docs/plans/rented-gpu-scripts.completed.md`. All four `/go` steps are done, `/polish` included. The two fix commits after it (7b8b97509e and ca13127381) have not been through a polish pass.
- Checked: `tsc`, ESLint on `src/rental` and the rental tests (21 pass) after the first fix; `tsc` and ESLint again after the second. The full vet has not run.
- The PR conflicts with `main` in `src/cube/scripts/lib/cube-page.ts` only.
- Not tried: a real rental or card, and the workflow on GitHub, which can be started only once it is on `main`. Nothing has been rented; nothing is running.
- The review comment on the critical proposal is answered; the optional one (time a built site instead of the dev server) waits for Vova.
- No artifact watches. The human-hour estimate stands as set, the work it covers being done.

## 7. Pointers

- `src/rental/README.md` — what a run spends and how it ends.
- `docs/plans/rented-gpu-scripts.completed.md` — the design, with what was built differently.
- `docs/remove-before-merging/rented-gpu-scripts/squash-message.md` — the squash proposal, posted on the PR.
- https://github.com/vzakharov/vovazakharov.com/pull/370#pullrequestreview-6566899672 — the `/five-percent` review.
- This session: https://claude.ai/code/session_01WLCYzyUHkpia9V1CjvTShm
- Parent session: https://claude.ai/code/session_01WLCYzz3M6YUTYYxhYVMTGs

## 8. Next step

Wait for the operator: the PR awaits Vova's review and their answers to the three questions in the last reply. Landing it is `/finalize`, on their ask.

After the merge, what the agent told Vova it would do: the free `pnpm on:gpu check`, then the first paid `pnpm on:gpu time:cube`, and `rehearse:tax` as the PR's checklist lists. Vova's "2- a but without my approval" covers those runs, with common sense; if the auto-mode classifier refuses one, ask. The Vast key may lack the right to read the credit, which `check` will show.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The review found one real hole: a commit from before this change would ignore the rented browser and draw in software while we paid for the card, and the report would still say "card". I'll close that both ways: refuse to rent for such a commit, and stop the card check from filling in the script's report.

The branch now conflicts with `main`; that gets merged at landing, so I'll only report it. Now committing the fix, closing the plan and refreshing the PR.

My `git add docs` also committed the temporary copy of the PR text, so I'm removing it.

Vova, the rented-card work is built and ready for your review. `pnpm on:gpu <script>` runs a script with its browser on a rented vast.ai card. When no card can be had, it draws in software and says why.

**Nothing has been rented yet, and no real card has been tried.** GitHub only lets us start the new workflow once it's on `main`, so I tested the connection against a local stand-in. The tests touching this work pass, but the full vet hasn't run; `/finalize` does that.

The quality passes found one real hole, now closed. A commit from before this change would have drawn in software while we paid for the card, then reported "Drawn on a rented card". Such commits are now refused before anything is ordered. The report also admits when it doesn't know what drew a run, rather than guessing software.

The branch conflicts with `main` in one file, `src/cube/scripts/lib/cube-page.ts`, and `/finalize` will merge that too. I couldn't tell the session that started this one, because it's no longer active.

After the merge I'll run the free `pnpm on:gpu check`, then the first paid `time:cube`.

Three questions, none of which blocks the merge:

1. **Should `time:cube` time the finished site instead of the development server?** I'd wait for the first paid run. The card's own drawing times should barely change, but whole-frame times now include development overhead, and some setup happens on paid minutes. Switching adds about four and a half minutes of free building per commit.
2. **Should `time:cube` and the other cube scripts share one page-opening helper?** I'd leave them apart: it would need enough options to be harder to read than the repetition.
3. **Should the Island and the rental share the check on the clean-up key?** I'd leave this too: they check at different points and give different messages.

https://github.com/vzakharov/vovazakharov.com/pull/370
```
