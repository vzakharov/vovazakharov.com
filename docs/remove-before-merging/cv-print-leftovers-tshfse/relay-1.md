# Relay 1 — claude/cv-print-leftovers-tshfse

## 1. Standing constraints

Vova gave none in this session. `CLAUDE.md` and `.claude/voice/operators/vzakharov.md` carry the lasting ones.

Neither `and finalize` nor `and merge` was typed, so nothing here was vetted, marked ready or merged.

## 2. The conversation

1. **Vova:** `/handle claude/cv-print-leftovers-tshfse`

   **Agent:** no plan on the branch, so the review lane ran over two unanswered comments on PR 337. Both were worked and answered on GitHub (§ 4). While the polish pass ran, an interim message said that splitting the CV print across runners would not help. The final report put two questions to him: whether PDFs should print with scripts blocked, and whether to speed vet up in a separate PR (verbatim in Last agent turn).

2. **Vova**, after the session was parked:

   > 1 what scripts are you referring to? But whatever the answer, it's your call
   >
   > 2 yeah once we merge this for sure. The approach to vet should be the same as it is in vitest —changed

   **Agent:** explained which scripts, blocked them (d83754b4dd), and left the vet change for after the merge.

The rest of the turns were the polish subagent's report and the keepalive.

His two comments on the PR, which are what the work answers:

- On the `/five-percent` proposal at `src/blog/scripts/lib/print-job.ts` (root comment 5059642042), to hash the built page instead of a hand-kept source list: "yeah that makes sense".
- On `squash-message.md` (comment 5062326005): "in the session: > Your matrix idea: splitting the four CVs across runners wouldn't have helped, since a print can hang even when it runs alone. But running the experiment as a matrix is how I found the cause. — I was talking more about speed due to parallelization rather than anything hanging. wouldn't that speed things up?"

## 3. Intent

Vova wants the leftovers of PR 320 finished: a CV print that never hangs, and one that runs only when the CV changed. He took the page-hash proposal as it stood. The matrix comment was a question, not a request for a change. After the merge he wants vet's tests picked the way `vitest --changed` picks them: only those whose imports reach a changed file.

## 4. Decisions

- **Page hash** — the term for `pageHash` in `src/blog/scripts/lib/page-hash.ts`: one hash over an exported page's HTML and every stylesheet, font and image it loads, scripts left out. It beat completing the old lists of source files, because the next file someone forgets would open the gap again.
- **The HTML is parsed with `hast-util-from-html`** (a new dependency) rather than a regex, because a regex that misses a reference misses it without a word, which is the bug being fixed.
- **Only `--from-out` can tell what drifted.** A print off a dev server redoes every PDF and records no hash, and `--check` without `--from-out` throws.
- **The export prints with scripts blocked** (`exportServer` in `print-origin.ts`), so a PDF holds only what the page hash covers. It beat leaving that to a rule in `content.md`, which nobody would notice broken. The cost: anything only a script draws is missing from the PDF, and nothing reports it.
- **`PRINTER_SOURCES` stays a list**: the four files that run the print, which no page can speak for.
- **Google Fonts repacking is accepted as a cost.** Google sometimes serves one build the same font packed differently, and that site then reprints every PDF for nothing. Seen in 1 of 45 recent builds of bible, lsa and basilisk, and in 1 of the 6 vova builds compared (deploy f08e61f9). It never leaves an old PDF up.
- **A matrix for the CV print was answered with "no"**: the four CVs print together in about 3 s, and one more runner costs 17–28 s of setup.
- **The `GENERATED_DIR` comment in `src/kernel/shared/config/public-dir.ts` stays.** The polish pass asked whether its example is out of date. It is not: `src/blog/scripts/render-tex.ts` still walks for sources through `filesUnder`, which skips that directory.
- **The verdicts file keeps `"pr": 320`**, though its newest row is about a proposal on 337. No script reads the field for anything but a tag, and the row's `why` names 337.

## 5. Errors and dead ends

- `src/kernel/scripts/lib/render-manifest.test.ts` failed at import until it set `NEXT_PUBLIC_SITE` before a dynamic import, because `site-tree.ts` resolves the site as it loads.
- Enlarging `html`/`body` type in a built stylesheet did not push the CV past its page ceiling. `*{font-size:22pt!important}` did, at 13 and 14 pages.
- `spawn_task` for the slow vet test got no answer from the desktop app. Its reply said the card shows when the session is next opened there, so a "Cut the island rivers test from vet's critical path" card may be waiting.

Vova had to ask which scripts proposal 5062429274 meant, so its verdict row stands at 0.6.

## 6. State

Checked at the time of writing:

- Branch `claude/cv-print-leftovers-tshfse`, level with origin at d83754b4dd before this file's own commit.
- PR https://github.com/vzakharov/vovazakharov.com/pull/337: draft, base `main`, mergeable state `clean`, title "chore: end the hangs in the CV print, and print it only when it changed".
- The work is 50596cdc93 and d83754b4dd; the polish commits are 18333ac0a1 and c759492a4d. No polish pass has read d83754b4dd.
- PR body, `squash-message.md` and its comment (8088541444) are current with the page hash.
- Replies posted: 5062433722 on the proposal, 5062399350 on the matrix question, 5067365136 on the scripts proposal. All three threads are left open, and none waits for an answer.
- No plan file, no PR subscription, no scheduled check-in, nothing running. The full vet has not run on this head.

The estimate stands as set, since the work it covers was all done here: 5.5 h senior developer, 1.5 h middle qa, 0.5 h middle developer.

## 7. Pointers

- `src/blog/scripts/lib/page-hash.ts` and `print-job.ts`, `src/kernel/scripts/lib/render-manifest.ts`: the change itself.
- `scripts/test-changed.sh`: how `pnpm test` picks tests today, by a changed file's name rather than by imports. `scripts/vet-test.sh` is what vet runs, the whole suite.
- Vet timings, from the `vet-logs-source` artifacts of runs 51869053949, 51867380439, 51862112947 and 51860144142: the `test` check takes 592–750 s, every other `source` check is done within 192 s, and the describe block "the rivers the land reads" in `src/island/entities/terrain/drainage/model/network.test.ts` takes 277–405 s. The next slowest is "several revenants of one player" in `src/cube-backend/features/beings/hunt/model/hiding.test.ts`, at 63–91 s.
- This session: https://claude.ai/code/session_01DaohkD5TQuFKf18ijpjYzg

## 8. Next step

Wait for the operator. Nothing on this branch is pending but `/finalize`, when he asks for it.

**Once the PR has merged**, through `/task` on a new branch: "yeah once we merge this for sure. The approach to vet should be the same as it is in vitest —changed". That means vet runs only the tests whose imports reach a file the branch changed, starting from the timings in § 7. Some tests read files or run a script instead of importing what they cover (`scripts/line-limit.test.ts`, `scripts/type-overlap-check.test.ts`), so imports alone would skip them wrongly. How those are picked is still to be settled.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Both your comments on [the PR](https://github.com/vzakharov/vovazakharov.com/pull/337) are dealt with, Vova, and everything is pushed. I haven't run the full vet, only the checks this change touches.

**Old PDFs:** a PDF is now reprinted when its built page changes, so nobody has to remember to list every source file. On a real build, swapping one font file marked all four CVs for reprinting. Enlarging the type failed the page limit, at 13 and 14 pages, which is less a CV than a saga.

Now and then Google packs the same font differently for one build, and that site then reprints all its PDFs for nothing. It costs under a minute of the deploy and never leaves an old PDF up.

**Splitting the CVs across runners:** it wouldn't speed anything up. All four already print together in about 3 seconds, and each extra runner needs 17–28 seconds just to get dressed.

Two things for you to decide, neither urgent:

1. **Should PDFs print with scripts blocked?** The page comparison ignores scripts, so if a script ever drew something that prints, a later change to it would leave the old PDF up. Blocking them is a one-header change, and all 41 printed pages come out the same with it. The catch is that anything a script did draw would then be missing from the PDF, with no warning. I'd do it, and before the merge, since it makes every PDF reprint once and this PR already does that. [The proposal is on the PR](https://github.com/vzakharov/vovazakharov.com/pull/337#discussion_r5062429274).
2. **Should I speed vet up in a separate PR?** The test suite takes 10 to 12½ minutes, and about half of that is one test of the island's rivers. Every other check that runs beside the suite finishes in about 3 minutes. I'd first see whether that test can be made cheaper, and otherwise run it only on request, like the mushroom meadow's tests.
```
