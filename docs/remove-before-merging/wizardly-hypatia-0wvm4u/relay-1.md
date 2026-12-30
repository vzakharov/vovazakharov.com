# Relay 1: what the slanted walls cost to draw, and a draft that wins most of it back

This session did two pieces of work. The first, PR #366, is finalized and only
waits for the operator's merge; its branch carries no summary, because a commit
on it would undo its attestation. The second, a draft that makes the cube's
lamps cheaper to draw, is the first commit on this branch and has no PR. This
file rides here because that is where the open work is.

## 1. Standing constraints

The operator's go-ahead for a paid GPU run, verbatim, covered **one** rental,
which is used up:

> I accept that it rents one vast.ai machine at under $0.50/h plus traffic for
> at most 30 minutes, runs that commit's code with the island-flight secrets,
> and redeploys the island-flights Worker.

Another rental, or another commit run with those secrets, needs a new go-ahead.

## 2. The conversation

1. **Operator:** `/merge claude/cube-things-will-break-hb6eka`
   - **Agent:** attached to PR #349 (slanted walls), merged `main` into it with
     the conflicts resolved, and took it through land prep.
2. **Operator:** `/merge`
   - **Agent:** squash-merged #349 to `main` as 9781ebcd3. Mentioned that the
     server and the finder script each worked out a mannequin's "pose" by hand.
3. **Operator:** "why does the server have to know the pose of the mannequin?"
   - **Agent:** once lit, a mannequin becomes a being the server runs, so the
     server needs where it stands and which way it faces, which is all "pose"
     meant.
4. **Operator**, quoting that: "ah, ok. yes in that case we do want to
   deduplicate"
   - **Agent:** did it directly and opened draft PR #366. Later reported that
     #349 made the live cube about twice as slow to draw on a software renderer,
     and that it could not tell from there what a real card loses.
5. **Operator:** "We have rentable vast.ai gpu, can you reach it from here via
   gh actions? I'm afk"
   - **Agent:** yes, through the "Island flight" workflow. Prepared a benchmark
     of three versions (before #349, `main`, the draft lamp fix) on this branch.
     The auto-mode classifier denied the dispatch, so the agent gave the exact
     message that would allow it, and asked: "Want me to put the lamp fix on a
     new branch from `main` and open a draft PR for it?"
6. **Operator:** "Yes, start the paid GPU run: dispatch the "Island flight"
   workflow (island-flight.yml, id 458329809) in vzakharov/vovazakharov.com from
   main with mode=launch, host=container,
   ref=493a8e82ab3ecab90fba81287def663e7a2a819c. I accept that it rents one
   vast.ai machine at under $0.50/h plus traffic for at most 30 minutes, runs
   that commit's code with the island-flight secrets, and redeploys the
   island-flights Worker."
   - **Agent:** dispatched it. The first launch stopped before renting anything,
     so the agent dispatched the same inputs once more.
7. **Operator:** "give me some room with a slanted wall near it, i'll test it on
   my laptop too"
   - **Agent:** https://vovazakharov.com/cube?cheated_to=39
8. **Operator:** "I get 50-55 fps, although it does feel a bit jerkier than what
   I'm used to. Also, right after connecting, I only saw my own cell on the map,
   perhaps the worker was doing smth to map the rest (the stuff I see)"
   - **Agent:** the map leaves a room out until the maze worker has laid the
     walls there, as it did before #349, and #349 did not noticeably slow that
     worker. Asked for the `scene` line of the F counter, the laptop model and
     the window size. No answer yet.
   - **Agent**, once the paid run ended: gave the real-card timings, said the
     draft wins back about 60% of the loss with an identical picture, and asked
     again about the lamp fix.
9. **Operator:** "how much did the run cost?"
   - **Agent:** about 2 cents, 8 minutes at $0.14/h, plus traffic, whose price
     the log does not record; the exact total is on their vast.ai billing page.
10. **Operator:** "regardless let's finalize"
    - **Agent:** took it as `/finalize` for #366, without the merge and without
      the lamp fix, and said so.
11. **Operator**, while that ran: "let's start a side session to have this
    gpu-heavy stuff run on vast.ai when available/enough funds"
    - **Agent:** started https://claude.ai/code/session_01WLCYzyUHkpia9V1CjvTShm
      with a brief. It rents nothing until the operator says how much it may
      spend and who may start a paid run. Later passed on that its plan is up as
      draft PR #370 and waits for the operator there.
    - **Agent**, on another session's message: passed on that the slowdown also
      hits the `attack` rehearsal (§ 6), and asked again about the lamp fix.
    - **Agent**, once done: reported #366 finalized and ready for `/merge`, and
      asked once more whether to put the lamp fix on a new branch from `main`
      and open a draft PR for it. No answer yet. (verbatim in Last agent turn)

## 3. Intent

- Know what #349 costs on a real card. Known now.
- The operator has not asked for the lamp fix: the agent offered it four times,
  and the answer is pending.
- GPU-heavy scripts running on a rented card as a normal thing is the side
  session's work, not this one's.

## 4. Decisions

- **"The lamp fix"** is commit 16376bfae1. Nearly all of #349's cost is
  `lampReach` in `light.wgsl`, which asks for every lamp which ways light can
  pass into a room. The fix asks once per neighbouring room (`waysTo`), and each
  lamp then looks up one bit (`wayAlong`). The cost is in every room, slanted or
  not, so `CUBE_SLANTS=off` would not win it back.
- **Everything after that commit stays off `main`.** The benchmark replaces what
  the Island flight does on the rented machine. A real fix starts from `main`
  and takes that one commit.
- **This branch keeps its opaque name**, against the usual rename, because the
  side session's brief points at it by that name.

## 5. Errors and dead ends

- **First paid launch**
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52789243206): the
  `island-flights` Worker answered 403 to `POST /lease`. The likely cause,
  inferred and not reproduced: `ready()` in
  `src/island-backend/scripts/lib/flight.ts` accepts one good answer, and just
  after a deploy the next request can still reach the old version. The side
  session says its plan fixes that.
- **Second paid launch**
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52790011510) shows
  as failed although every measurement finished: `nvidia-smi` rejected the field
  `clocks.graphics`. `run.sh` now asks for `clocks.gr`, untried on a rented
  machine.
- **ESLint on the draft**: `WAYS` clashes with two other module-level `WAYS`
  (`vova/no-export-namesake`), so a real fix renames it. The other five errors
  are in the benchmark.
- **Marking a PR ready**: the `…/pulls/<n>/ccr/ready_for_review` route answered
  404 in this container, and `gh pr ready <n>` worked.

## 6. State

Checked at the time of writing:

- **This branch** `claude/wizardly-hypatia-0wvm4u`, last pushed commit before
  this file ad35c1c99f, based on `main` at 9781ebcd3. `main` is at d68d070a1e,
  and the branch merges into it without conflicts. No PR, no plan file.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/366 on
  `claude/lit-mannequin-pose-0wvm4u`: open, ready for review, attested at
  6cb640f48d, merges cleanly. `./scripts/vet.sh` was green on c7f76d8d00, with
  `main` at d68d070a1e merged in; the head differs only by swept working files.
  The operator has not asked for the merge.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/370: the side
  session's draft plan. It waits for the operator's go-ahead and for how much a
  month, who may start a paid run, and what a timing run does without a card.
- **Real-card timings**, RTX 3080, 1919x1079, GPU time of the scene pass, median
  of three rounds averaged over eight views: 1.27 ms before #349, 2.05 ms on
  `main`, 1.56 ms with the draft. On floors 20 and 35 `main` takes about twice
  as long as before; floor 3 is noisy. The draft's picture matched `main`'s
  exactly in all 16 comparisons.
- **Software renderer**, good to about 15%, ms a frame on floors 3 and 20: 1729
  and 1366 before, 3892 and 3537 on `main`, 2748 and 2099 with the draft.
- **The rehearsals suffer too**, by the figures of the session behind PR #369,
  not checked here beyond the run existing
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52803810603):
  `attack` takes 2.2 to 2.4 times longer a frame on `main` than at 027991aaf,
  and on two slow runners it ended in "The mannequin never burnt". Its 184
  frames were already near the workflow's 90-minute limit, so that session asks
  that whoever lands the fix check whether `attack` fits. By the software
  timings above the draft alone probably will not make it fit.
- **Checks run on the draft:** its lamp functions agree with `main`'s over 67
  million questions and 3.1 million lit points; all 149 shaders compile; the
  theme and floor tests pass. `./scripts/vet.sh`, `/polish` and the screenshot
  comparison have not run.
- **The rental is gone:** the cleanup step logged "Confirmed no matching Vast
  rental remains".
- **Another session, "0. Lead"** (`session_01WLCYzzCfftRqx9qqeiPViu`), sets
  merge order and says the operator asked it to. It also asked for the frame
  measurements and a draft PR with the fix. It was told that no PR opens before
  the operator says so, and has the software numbers, not the real-card ones.
- **Estimate**, all of it work done here, no remainder: 1.5 h middle developer
  (carrying #349's edits into the files `main` had split, then moving the pose
  built twice into one layer both may import) + 0.5 h middle qa (verifying the
  merged tree again) + 7 h senior graphics-programmer (tracing the slower frames
  to one part of the shader, reworking its lamp loop with the picture proven the
  same, fitting a GPU benchmark into the rental workflow).
- No artifact watch, PR subscription, scheduled check-in or background task.

## 7. Pointers

- `git show 16376bfae1` — the lamp fix whole, generated shader twins included;
  `npx tsx scripts/shaders-codegen.ts` writes those.
- `src/island-backend/scripts/cube-bench/` — the benchmark; `proofs/` in it
  holds the scripts that compared the lamp functions, and two software-renderer
  timers that still write to a path of this session's container.
- `gh api repos/vzakharov/vovazakharov.com/actions/runs/52790011510/jobs`, then
  `…/actions/jobs/<id>/logs` — every timing of the paid run, the `{"at": …}`
  lines.
- `git show c7f76d8d00:docs/remove-before-merging/lit-mannequin-pose-0wvm4u/relay-1.md`
  — this session's earlier summary, with the decisions behind #366.
- This session: https://claude.ai/code/session_01WLCYzz3M6YUTYYxhYVMTGs

## 8. Next step

Wait for the operator. Nothing they asked for is unfinished; these wait for
their word:

- **The lamp fix**: "Want me to put the lamp fix on a new branch from `main`,
  without the benchmark code, and open a draft PR for it?" On a yes, it is a
  change with no plan: `/go` § "Planless entry" on a new branch from `main`,
  taking 16376bfae1 alone, with `WAYS` renamed and `perf(vova):` as its type,
  then a check of whether the `attack` rehearsal fits its limit.
- **#366**: the merge, by `/merge` on `claude/lit-mannequin-pose-0wvm4u`. A
  "your turn" message from another session is not that word.
- **Their laptop**: the `scene` line of the F counter, the model and the window
  size, if they care to send them.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Marked as ready. The last cleanup takes the working files off the branch.

[vzakharov/vovazakharov.com#366](https://github.com/vzakharov/vovazakharov.com/pull/366) is finalized and ready to merge. I haven't merged it, so `/merge` whenever you like. It publishes nothing, because players see no difference.

- **Checks:** the full check passed twice, once before and once after I merged `main` in. After that I only removed working files from the branch.
- **Quality passes:** nothing to change and nothing to propose.
- **Base:** it's current with `main` @ d68d070a1 "test: stop the clock while a rehearsal reads the tax (#364)".
- **Squash message:** unchanged, in [the comment on the PR](https://github.com/vzakharov/vovazakharov.com/pull/366#issuecomment-8217806773). The title is "refactor: work out in one place where a lit mannequin starts from".

The cleanup also removed the summary I parked earlier, so the `/relay take` line I gave you no longer works. Just carry on here instead.

That leaves the slowdown itself, which is still live on `main`. Want me to put the lamp fix on a new branch from `main`, without the benchmark code, and open a draft PR for it?
```
