# Relay 1: one place for a lit mannequin's start, and what the slanted walls cost to draw

Two pieces of work share this session. The first is this branch and its PR. The
second, a draft that makes the cube's lamps cheaper to draw, lives on another
branch, `claude/wizardly-hypatia-0wvm4u`, and has no PR.

## 1. Standing constraints

The operator's go-ahead for a paid GPU run, verbatim, covered **one** rental,
which is now used:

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
     server needs the start of the run, the assumed place of whoever lit it, and
     the stand it returns to. "Pose" was a loose word: it means where it stands
     and which way it faces, not what its arms are doing.
4. **Operator**, quoting that last sentence: "ah, ok. yes in that case we do
   want to deduplicate"
   - **Agent:** did it directly, with no plan, and opened draft PR #366, ready
     for `/finalize` on the operator's word. Later reported that #349 made the
     live cube about twice as slow to draw on a software renderer, and that it
     could not tell from there what a real graphics card loses.
5. **Operator:** "We have rentable vast.ai gpu, can you reach it from here via
   gh actions? I'm afk"
   - **Agent:** yes, through the "Island flight" workflow. Prepared a benchmark
     of three versions (before #349, `main`, a draft lamp fix) on a throwaway
     branch. The auto-mode classifier denied the dispatch, so the agent gave the
     exact message that would allow it, and asked: "Want me to put the lamp fix
     on a new branch from `main` and open a draft PR for it?"
6. **Operator:** "Yes, start the paid GPU run: dispatch the "Island flight"
   workflow (island-flight.yml, id 458329809) in vzakharov/vovazakharov.com from
   main with mode=launch, host=container,
   ref=493a8e82ab3ecab90fba81287def663e7a2a819c. I accept that it rents one
   vast.ai machine at under $0.50/h plus traffic for at most 30 minutes, runs
   that commit's code with the island-flight secrets, and redeploys the
   island-flights Worker."
   - **Agent:** dispatched it. The first launch stopped before renting anything,
     so the agent dispatched the same inputs again and said it would report when
     it ended.
7. **Operator:** "give me some room with a slanted wall near it, i'll test it on
   my laptop too"
   - **Agent:** https://vovazakharov.com/cube?cheated_to=39
8. **Operator:** "I get 50-55 fps, although it does feel a bit jerkier than what
   I'm used to. Also, right after connecting, I only saw my own cell on the map,
   perhaps the worker was doing smth to map the rest (the stuff I see)"
   - **Agent:** the map leaves a room out until the maze worker has laid the
     walls there, as it did before #349, and #349 did not noticeably slow that
     worker. Asked for the `scene` line of the F counter, the laptop model and
     the window size, and for how long the map stayed at one cell if that was
     more than a second or two. No answer yet.
   - **Agent**, once the paid run ended: gave the table of real-card timings,
     said the draft fix wins back about 60% of the loss with an identical
     picture, gave the cost and the reason the run shows as failed, and asked
     again whether to put the lamp fix on a new branch from `main` and open a
     draft PR for it. No answer yet. (verbatim in Last agent turn)

## 3. Intent

- A lit mannequin's starting spot and facing are worked out in one function that
  the server and the finder script both call. Nothing a player sees changes.
- Know what #349 costs on a real graphics card. The operator has not asked for
  the fix: the agent offered it, and the answer is pending.

## 4. Decisions

- **`mannequinLocation` sits in the cube's `happenings`** beside
  `mannequinFeet`, not in the backend's `beings`: a feature may not import a
  feature of another app (`.claude/rules/masd.md`), and `beings` would have had
  to import `happenings`.
- **#366 is a `refactor:`, so the merge publishes nothing.** Its body has no
  `Follows up #349` line, which is for a PR working a merged PR's review.
- **Two further merges of code were weighed by the `/five-percent` pass and left
  out of #366**: deriving `mannequinLocation` and `onStand` from one shared "how
  it stands" (the new test already catches drift), and moving the
  `portalNear(rolled, room, POINTS_WITHIN)` call inside the function.
- **"The lamp fix"** is commit 16376bfae1. Nearly all of #349's cost is
  `lampReach` in `light.wgsl`, which asks for every lamp which ways light can
  pass into a room. The fix asks once per neighbouring room (`waysTo`), and each
  lamp then looks up one bit (`wayAlong`). The cost is in every room, slanted or
  not, so `CUBE_SLANTS=off` would not win it back.
- **The benchmark stays off `main`.** It replaces what the Island flight does on
  the rented machine, so the whole branch is a throwaway apart from that commit.

## 5. Errors and dead ends

- **#366's test** first sampled rooms of the planted maze, where a slanted wall
  moves the stand in about one room in fifty, so its last assertion failed.
  `/polish` replaced the sample with rooms built by the folder's own kit.
- **First paid launch**
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52789243206): the
  `island-flights` Worker answered 403 to `POST /lease`. The likely cause,
  inferred and not reproduced: `ready()` in
  `src/island-backend/scripts/lib/flight.ts` accepts one good answer, and just
  after a deploy the next request can still reach the old version. That is on
  `main`, unfixed, and the operator has not been told of it.
- **Second paid launch**
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52790011510) shows
  as failed although every measurement finished: `nvidia-smi` rejected the field
  `clocks.graphics`. The benchmark now asks for `clocks.gr` and tolerates a
  refusal, which has not been tried on a rented machine.
- **ESLint on the draft**: `WAYS` clashes with two other module-level `WAYS`
  (`vova/no-export-namesake`), so a real fix renames it. The other five errors
  are in the benchmark.

## 6. State

Checked at the time of writing:

- **This branch** `claude/lit-mannequin-pose-0wvm4u`, last pushed commit before
  this file f37114d352. `main` has moved to d68d070a1e; the branch merges into
  it without conflicts.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/366: open, draft, no
  review comments; its one comment is the squash proposal, tracked in
  `squash-message.md` beside this file. No plan file. The new test, `tsc`,
  ESLint, Prettier and knip passed on it; `./scripts/vet.sh`, `/finalize` and
  the merge have not run.
- **The lamp draft** `claude/wizardly-hypatia-0wvm4u`, pushed at ad35c1c99f,
  based on 9781ebcd3, merges into `main` without conflicts. Its 16376bfae1 is
  the fix; everything after it is the benchmark and the proof scripts.
- **Real-card timings**, RTX 3080, 1919x1079, GPU time of the scene pass, median
  of three rounds averaged over eight views: 1.27 ms before #349, 2.05 ms on
  `main`, 1.56 ms with the draft. On floors 20 and 35 `main` takes about twice
  as long as before; floor 3 is noisy. The draft's picture matched `main`'s
  exactly in all 16 comparisons.
- **Checks run on the lamp draft:** its lamp functions agree with `main`'s over
  67 million questions and 3.1 million lit points; all 149 shaders compile; the
  theme and floor tests pass. `./scripts/vet.sh`, `/polish` and the screenshot
  comparison have not run.
- **The rental is gone:** the cleanup step logged "Confirmed no matching Vast
  rental remains". It lasted about 8 minutes at $0.140/h plus traffic.
- **Another session, "0. Lead"** (`session_01WLCYzzCfftRqx9qqeiPViu`), sets
  merge order and says the operator asked it to. It places #366 before #334, but
  #334 has since merged. It also asked for the frame measurements and a draft PR
  with the fix. It has the software-renderer numbers, not the real-card ones,
  and was told that no PR opens before the operator says so.
- **Estimate**, all of it work done here, no remainder: 1.5 h middle developer
  (carrying #349's edits into the files `main` had split, then moving the pose
  built twice into one layer both may import) + 0.5 h middle qa (verifying the
  merged tree again) + 7 h senior graphics-programmer (tracing the slower frames
  to one part of the shader, reworking its lamp loop with the picture proven the
  same, fitting a GPU benchmark into the rental workflow).
- No artifact watch, PR subscription, scheduled check-in or background task.

## 7. Pointers

- `src/cube/features/happenings/staging/model/figures.ts` — `mannequinLocation`;
  `figures.test.ts` beside it. Its callers are
  `src/cube-backend/widgets/world/model/stirring.ts` and
  `src/cube-backend/scripts/finder/fire-run.ts`.
- `git show 16376bfae1` — the lamp fix whole, generated shader twins included;
  `npx tsx scripts/shaders-codegen.ts` writes those.
- On the lamp branch, `src/island-backend/scripts/cube-bench/` — the benchmark;
  `proofs/` in it holds the scripts that compared the lamp functions, and two
  software-renderer timers that still write to a path of this container.
- `gh api repos/vzakharov/vovazakharov.com/actions/runs/52790011510/jobs`, then
  `…/actions/jobs/<id>/logs` — every timing of the paid run, the `{"at": …}`
  lines.
- `gh pr` porcelain and GraphQL are refused in the web container; `gh api` REST
  works.
- This session: https://claude.ai/code/session_01WLCYzz3M6YUTYYxhYVMTGs

## 8. Next step

Wait for the operator. Nothing they asked for is unfinished; these wait for
their word:

- **The lamp fix**: "Want me to put the lamp fix on a new branch from `main`,
  without the benchmark code, and open a draft PR for it?" On a yes, it is a
  change with no plan: `/go` § "Planless entry" on a new branch from `main`,
  taking 16376bfae1 alone, with `WAYS` renamed and `perf(vova):` as its type.
- **#366**: `/finalize` and the merge. The operator has asked for neither, and a
  "your turn" message from the lead session is not that word.
- **Their laptop**: the `scene` line of the F counter, the model and the window
  size, if they care to send them.

Worth one line to them when they are back: the launcher's readiness slip in § 5.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The slanted walls make the main drawing step about 60% slower on a real graphics card, and roughly twice as slow on deep floors. My draft fix wins back about 60% of that loss without changing the picture.

This is GPU time for drawing the scene on a rented RTX 3080 at 1920×1080, in milliseconds per frame. Each figure is the typical value over three rounds, averaged over two views:

| Floor | Before the slants | Live now | With the draft fix |
|---|---|---|---|
| 3 | 1.6 | 2.0 | 1.8 |
| 8 | 1.4 | 2.1 | 1.5 |
| 20 | 1.1 | 2.1 | 1.5 |
| 35 | 1.0 | 2.0 | 1.4 |
| **Average** | **1.3** | **2.1** | **1.6** |

- **Your laptop:** an extra 0.8 ms is nothing to a 3080, but a laptop card can take several times longer over the same work. That could easily be what pushes you from a steady 60 down to 50–55. The fix should help, but only a try on your laptop will show whether it gets you back to 60.
- **Picture:** the draft matched the live version exactly in all 16 comparisons, with not one byte different.
- **Reliability:** floor 3 is the shakiest row, because one of its views varied up to twofold between rounds. The deeper floors were much steadier.

**The rental:** it lasted about 8 minutes at $0.14 an hour, so roughly 2 cents plus traffic. The log confirms the machine is gone, and no email was sent. GitHub shows [the run](https://github.com/vzakharov/vovazakharov.com/actions/runs/52790011510) as failed because one of my clock-reading commands had a typo. All the measurements finished anyway, which is more than most things marked "failed" can say.

The draft still needs a small rename, the usual quality passes and the full checks before it could merge.

Want me to put the lamp fix on a new branch from `main`, without the benchmark code, and open a draft PR for it?
```
