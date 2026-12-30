/task Three follow-ups to https://github.com/vzakharov/vovazakharov.com/pull/351, which cut the cube world's rules out of `src/cube-backend/app/live`. The operator (@vzakharov) asked for them in that PR's session, on 30 December: "merge this one, then start a new task for 2&3; 4 will be postponed again". Item 2 was the two optional `/five-percent` proposals below, and item 3 the rehearsal race.

Nobody has decided how to split this into PRs. The earlier session's reading: the race is a small PR of its own, and the two moves are refactors with timing of their own.

**1. Stop the `drawing` rehearsal racing the tax.** In `src/cube-backend/scripts/rehearse-drawing.ts`, the player arrives in the stall with the world's clock at `SLOWLY` (0.1), and the step waits for a pin button that says "+ tax". The tax falls due `TAX_WAITS` (10) world seconds after arrival, about 100 real seconds, and on a slow GitHub runner the sheet can come up after that. It then fails with "No tax was shown on the button that pins". Seen in https://github.com/vzakharov/vovazakharov.com/actions/runs/52678602898; two replays passed, but in one of them (run 52682669973, `to-be-pinned.jpg`) the tax had already been taken by the time of the shot. The race has been there since #332 added the step.

- The aim: the clock stands still until the price has been seen and shot, then goes on. `hurry(worldNow(), 0)` stops it, and since #345 a page goes on drawing on a stopped clock. Not tried: whether the sheet still comes up with the clock at 0.
- Look for the same race in `rehearse-tax.ts` ("No tax was shown on a match", "No tax was shown in …").
- `attack` never finishes on GitHub (about 24 s a frame, cut off at 90 minutes). The operator has not asked for that to be fixed.
- To check: `gh workflow run` may be refused in a cloud session, so dispatch with `gh api -X POST repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -f ref=<branch> -f 'inputs[only]=drawing, tax'`. Each takes 10 to 35 minutes.

**2. Put `tends` and `comesAlive` in `features/orders/drawings`**, beside `pinning`: https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5094299523. They are in `src/cube-backend/widgets/world/model/{tending,alive}.ts`. The proposal gives the reasons, the cost and what a scratch copy showed.

- https://github.com/vzakharov/vovazakharov.com/pull/358 rewrites both files under the paths they had before #351 (`app/live/{alive,tending}.ts`), and was open on 30 December. Check where it stands before moving them.

**3. Move the account rules out of `src/cube-backend/app/api/answer.ts`** into `entities/account`: https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5086016954. It covers `addressOf`, the public ID in `session`, and who may delete whose data in `forget`. This is authorization code, so its tests come along.

- It waits for https://github.com/vzakharov/vovazakharov.com/pull/334, which edits `answer.ts` and `entities/account`; #358 edits `answer.ts` as well. If #334 is still open, leave this one and say so.

**The two proposals are answered but not yet scored.** The operator's words above accept both. Per `.claude/skills/five-percent/verdicts.md`, reply on each thread, opening with what was said in the session, and put the rows for #351 in the commit that carries the work.

Postponed by the operator, so not part of this: the clusters in 14 segments of `shared`.
