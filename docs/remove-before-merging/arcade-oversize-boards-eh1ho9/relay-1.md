# Relay 1 — arcade boards bigger than a world holds

Parked by the cache keepalive's last wake, unasked. The work is done and on a draft PR; nothing is half-built.

## Standing constraints

From the operator's task, verbatim:

> Fix it at the source, so that a design is never rolled past what a world holds. Don't just catch the error: a machine that silently shows nothing is no better. Mind that the same sentence has to stay the same machine for everybody, and that recorded scores belong to a machine, so machines that work today should not change.

> Done when both numbers give a playable machine, no machine that worked before has changed, and the tests hold it. Follow the repo's CLAUDE.md.

No other prohibition was given in the session.

## The conversation

**Operator**, the opening message, verbatim:

> Some arcade machines throw "A design too big for the world" when their game is built.
>
> Where: `gameOf` in `src/arcade/entities/game/engine/world/model/game.ts` throws when a design has more than `MOST_KINDS` (16) kinds or its board more than `MOST_CELLS` (2048) cells, both in `src/arcade/entities/game/engine/world/model/world.ts`. `holdingOf` in `src/arcade/widgets/machine/holding/model/holding.ts` calls it for every act of a machine, so the whole machine fails.
>
> How it was found: a headless render of `/cube` on floor 10 (the arcade), room x=94 y=89, ended with this error reported by the page. Then `holdingOf(String(n))` for n = 1 to 2656 threw it for 2 of them: 2432 and 2506. That code came in with PR #331, vzakharov/vovazakharov.com, and has nothing to do with the branch it was found on.
>
> What to do:
>
> 1. Work out which limit those two break, and which step of the rolling or compiling (`compile`, `designed` and `behindDoor` around `src/arcade/entities/game/act/model/designs.ts`) lets it through.
> 2. Fix it at the source, so that a design is never rolled past what a world holds. Don't just catch the error: a machine that silently shows nothing is no better. Mind that the same sentence has to stay the same machine for everybody, and that recorded scores belong to a machine, so machines that work today should not change.
> 3. See what a player gets in the cube and on /arcade today when this happens, and say so in the PR.
> 4. Add a test that covers 2432 and 2506, and one that sweeps a sample of numbers if it can be kept quick.
>
> Done when both numbers give a playable machine, no machine that worked before has changed, and the tests hold it. Follow the repo's CLAUDE.md.

**Agent:** routed it to `/go` with no plan and said so, with `plan` offered as the override. Found the cause, chose the fix, ran the before-and-after comparisons and the browser checks, polished, opened the draft PR and posted the squash proposal, reporting on the way.

**Operator:** "Tool loaded." — a bare line that came twice, with no request in it.

**Agent:** the final report: the last check found nothing critical, the draft PR is ready to look at, 2506 wins itself, two optional suggestions wait on the PR, vet is not run (verbatim in Last agent turn).

## Intent

Machines whose game threw should give a playable one, by a fix in how a design is made rather than by catching the error, with every machine that works today left exactly as it is and its scores with it. Nothing was ruled out beyond that.

## Decisions

- **A second stretch takes the larger ask each way** (`Draft.stretch`, `extended` in `twists.ts`), so `long` with `vast` is 4×2 in either order. It beat refusing the second twist in `fits`: under that, `… with long and vast …` would become a sentence that does not go together, 2432 and 2506 would become other games, and breeding could in principle move (in a trial 9 of 120,001 breedings changed, all of them ones that were broken already). The chosen fix leaves genomes, dice and spelling untouched.
- **`LANGUAGE_VERSION` stays.** No sentence that gave a game gives another one, and a raised minor would only empty every browser's list of found games. The two sentences are pinned in `version.sentences.json`.
- **2506 is left winning itself.** It is the critic's `idle` fault, common enough among bare numbers; the cube and the /arcade row never hand out such a game, so it is met only by typing it or by a link.
- **Terms.** `isVast` is "over 1,024 cells" in `design/lib/makers.ts`; `fits` had read it as "already enlarged", which is the bug. The critic's `hopeless` is a game its expert never won in 60 seconds, which the finder may still hand out; `idle` is one won by doing nothing, which it never does.

## Errors and dead ends

- The first sweep test claimed that every number gives a game. Number 70 never did, before or after: its dice run into a corner, as do 387 of the numbers to 60,000. The test now claims only that a game which comes fits a world.
- The agent first told the operator in chat that refusing the second twist would change working machines. Measurement did not show it, and it was corrected in chat.
- A link to a broken machine taking the page down was seen on the dev server only; a production build was not checked. The PR says so.

## State

- **Branch** `claude/arcade-oversize-boards-eh1ho9`, renamed from the auto-branch before the first push. Head before this file: `5355553a5`, tree clean, pushed.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/352 — draft, open, base `main`, mergeable and clean when checked. `main` was two commits ahead then (#337, #348), neither in the arcade.
- **Squash proposal** posted as a comment on the PR; its source is `squash-message.md` beside this file.
- **Two `/five-percent` proposals**, both optional and unanswered, are the operator's to decide: discussion r5085469391 (have the picture go by a board's sides, since 83 of 400 `long` boards over numbers 1 to 15,000 are drawn as a thin strip) and r5085469404 (show the OUT OF ORDER screen on a machine whose game cannot be made).
- **Tests**: the new `designs.test.ts` and `holding.test.ts` fail on the old code and pass on the new; `version`, `find`, `breed` and the sentence tests pass; `tsc`, ESLint on the touched directories and prettier were clean. `./scripts/vet.sh` has not run.
- **Nothing running or waiting**: no CI, PR subscription, scheduled check-in or dev server. No review board. The keepalive watcher has exited.
- **Estimate**, all of it this session's: 3 h senior gameplay-programmer (choosing a fix that moves no working machine), 1.5 h middle developer (tests, fingerprints, comparisons), 1 h middle qa (the browser checks before and after).

### Watches

None. The session published no artifact.

## Pointers

- `src/arcade/entities/game/grammar/twist/model/twists.ts` (`extended`) and `src/arcade/entities/game/grammar/draft/lib/draft.ts` (`stretch`) — the fix.
- `src/arcade/entities/game/act/model/designs.test.ts`, `src/arcade/widgets/machine/holding/model/holding.test.ts`, `src/arcade/entities/game/act/model/version.sentences.json` — what holds it.
- The PR body carries what a player gets today, the comparisons and the QA checklist. The probe scripts and screenshots were under gitignored `tmp/` and go with the container.
- `gh api repos/vzakharov/vovazakharov.com/pulls/352/comments` — the two proposals and any answers.
- This session: https://claude.ai/code/session_01WLCYzxUZ6rWx7YcdXTT2zk

## Next step

Wait for the operator. Nothing they asked for is left undone. What is theirs to call: answers to the two proposals, which `/handle` turns into work, and landing the PR, which is `/finalize`, where vet runs for the first time and `main`'s newer commits are merged in.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The last check found nothing critical, so the draft PR is ready for you to look at: 2432 and 2506 both start and play, and no machine that worked before has changed.

https://github.com/vzakharov/vovazakharov.com/pull/352

- **One wrinkle:** 2506 plays, but it wins itself if you stand still, because its foes are late for their own invasion. Neither the cube nor the /arcade row hands out a game like that, so you'd only meet it by typing the number in or following a link.
- **Waiting for you:** the check left [two optional suggestions](https://github.com/vzakharov/vovazakharov.com/pull/352#pullrequestreview-6544435777). One is to stop drawing some `long` boards as a thin, tiny strip. The other is to show the existing OUT OF ORDER screen when a game can't be made, instead of hanging on SELF TEST. I haven't acted on either.
- **Not run yet:** the full vet suite, which is `/finalize`'s job. The new tests and the related arcade ones pass.
```
