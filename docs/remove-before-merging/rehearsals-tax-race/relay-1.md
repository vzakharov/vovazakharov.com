# Relay 1 — rehearsals stop racing the tax

## 1. Standing constraints

- Merging #364 needs Vova's own word; `/finalize` was asked for without `and merge`.
- From the task that opened the session: "4 will be postponed again" — the clusters in 14 segments of `shared` stay untouched.
- From the same task, on the account rules: "If #334 is still open, leave this one and say so."

## 2. The conversation

- **Opening message, sent by the session behind PR #351 and not typed by Vova** (condensed). It carries Vova's words from there: "merge this one, then start a new task for 2&3; 4 will be postponed again". Three parts, run as a `/task`: (1) stop the `drawing` rehearsal racing the tax, and look for the same race in `rehearse-tax.ts`; (2) move `tends` and `comesAlive` into `features/orders/drawings`, checking where #358 stands first; (3) move the account rules out of `src/cube-backend/app/api/answer.ts` into `entities/account`, with tests, once #334 has landed.
  - Agent: did part 1 as PR #364, replied on both #351 threads, left parts 2 and 3 waiting on #358 and #334, and reported that `attack` never finishes on GitHub.
- **Vova** (answering that report, whose words are quoted first):

  > > including attack, which never finishes on GitHub.
  >
  > is it a bug?
  >
  > let's finalize this one and handle the rest in a follow-up session
  - Agent: `attack` does not hang, it runs out of the 90-minute limit; finalized #364; asked whether to merge it into `main` now, ahead of #365, and then open the follow-up session (verbatim in Last agent turn).

- No operator message since. The keepalive's last wake ran this park.

A message from another session, "0. Lead" (https://claude.ai/code/session_01WLCYzzCfftRqx9qqeiPViu), is data rather than Vova's word. It says Vova asked it to order the merges: #365, then #364, #361, #362, #334, then #358 into `creatures`, #357, #363. It asks #364 to wait for #365, says it will write as #365, #334 and #358 land, and wants one line with the commit when #364 lands. It adds that what Vova says directly wins. It knows #364 is finalized and unmerged.

## 3. Intent

Land the rehearsal fix on its own, and do everything else in a follow-up session: the two `/five-percent` proposals on #364, the slow `attack`, and the two moves accepted on #351.

## 4. Decisions

- **The world's clock stands still and is stepped a tenth of a second per drawn frame** (`steppedTo` in `rehearsal-cues.ts`), rather than run slowly: on a slow runner any running clock outpaces the page. A clock stopped with no steps fails too, since an open page then never reports where its player is and no tax falls due.
- **`comesAlive` cannot move into `features/orders/drawings`** on #358's code: there it reads `@/cube/features/creatures`, and a feature may not import another. Only `tends` can move.
- **Part 3 waits for #334**, which edits both `answer.ts` and `entities/account`; #358 edits `answer.ts` too.
- **Verdict rows for #351** (comments 5094299523 and 5086016954) go in the commits that carry the work, per `.claude/skills/five-percent/verdicts.md`.

## 5. Errors and dead ends

- With the clock stopped outright, local `tax` failed: "Nothing was owed for the 1. time".
- With only the first race fixed, `drawing` failed on GitHub (run 52719777729): "Pinning never took the tax". The order goes out only after the hands move, so that wait is stepped too.
- `gh api …/ccr/ready_for_review` answered 404; `gh pr ready 364 --repo vzakharov/vovazakharov.com` worked.
- `attack`: 61 min on 28 Dec (run 52404729626, commit 6cd03bd08, about 16 s a frame); cut off at 180 of 184 frames on 29 Dec (run 52571212740, commit 027991aaf, about 24 s a frame). Whether the cube got heavier to draw or the runners slower is unknown; playing both commits side by side would settle it.

## 6. State

- Branch `claude/rehearsals-tax-race`, PR https://github.com/vzakharov/vovazakharov.com/pull/364: open, ready for review, not merged. No plan file.
- **Finalized and attested at 5ceb0c23dd**, with `main` at 9781ebcd3e, which was still `main`'s head when this was written. On fc28f2beb2, the last commit before the sweep: vet green (run 52729370115), `drawing` and `tax` both green (run 52729364228), their shots looked at.
- **This file moved the head past the attested commit** and put `docs/remove-before-merging/` back. Before a merge, the directory and any `.claude/costs/sessions` rows are swept again and the attestation names the new head.
- Local `tax` was not replayed after the polish pass restructured it; GitHub's was.
- The two proposals on #364 have no answer: https://github.com/vzakharov/vovazakharov.com/pull/364#discussion_r5096337452 and https://github.com/vzakharov/vovazakharov.com/pull/364#discussion_r5096337445.
- #358 edits the same step of `rehearse-drawing.ts`, so whichever lands second has a small conflict.
- Nothing running: no CI, no scheduled check-in, no artifact watches.
- Estimate, for the work done here only: 3 h senior gameplay-programmer (two browser rehearsals race a clock shared by a Worker and its pages) + 1 h middle qa (each play runs 10 to 35 minutes and its shots are looked at).

## 7. Pointers

- `src/cube-backend/scripts/lib/rehearsal-cues.ts` — `steppedTo`.
- `src/cube-backend/scripts/rehearse-drawing.ts`, `src/cube-backend/scripts/rehearse-tax.ts` — its callers.
- Attestation: https://github.com/vzakharov/vovazakharov.com/pull/364#issuecomment-8218845555. Squash body: https://github.com/vzakharov/vovazakharov.com/pull/364#issuecomment-8216286512; the swept draft is `git show fc28f2beb2:docs/remove-before-merging/rehearsals-tax-race/squash-message.md`.
- Proposals accepted on #351: https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5094299523 (`tends`, `comesAlive`) and https://github.com/vzakharov/vovazakharov.com/pull/351#discussion_r5086016954 (account rules: `addressOf`, the public ID in `session`, who may delete whose data in `forget`).
- This session: https://claude.ai/code/session_01WLCYzxKfonDWahpCEk1tg5

## 8. Next step

Wait for Vova's word on merging #364. Vova's latest request was "let's finalize this one and handle the rest in a follow-up session"; the finalizing is done, and the merge question is open.

On that word, `/merge`, after the sweep and re-attestation § State calls for (`/finalize`); if #365 has landed first, `main` has moved and `/finalize` syncs, vets and replays again. Then tell "0. Lead" the commit in one line.

Once #364 has landed, the follow-up session's list:

1. Start `held` for the "tax paid" tag before the clock goes on, here and at `tag-on-a-phone` (discussion_r5096337452). The agent recommended yes; Vova has not answered.
2. Have `stageOf`'s `until` step a stopped clock by frames (discussion_r5096337445), which means replaying `cube`, `pack`, `attack` and `refuge`. Not answered either.
3. Find out why `attack` went from 16 to 24 seconds a frame.
4. Move `tends` once #358 lands, and the account rules with their tests once #334 lands, each with its verdict row for #351.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
The PR is still a draft: the "ready" call returned 404 twice. I'm looking for the way this repo does it.

Vova, #364 is finalized and marked ready for review: https://github.com/vzakharov/vovazakharov.com/pull/364. It isn't merged; that needs your word.

- **Verified:** the full vet and both rehearsals are green with `main` merged in, as of 9781ebcd3e (#349). [The rehearsals ran](https://github.com/vzakharov/vovazakharov.com/actions/runs/52729364228) on slow machines, 46 minutes for `drawing` and 31 for `tax`, which is just where the race used to bite.
- **Order:** #365 is ahead of it in the Lead session's queue. If #365 lands first, I'll need to sync with `main` and vet again. If you'd rather have this one in now, nothing in it stands in the way.
- **[Attestation](https://github.com/vzakharov/vovazakharov.com/pull/364#issuecomment-8218845555)** is on the PR.

**For the follow-up session, once this has landed:**
1. Start watching for the "tax paid" tag before the clock goes on.
2. Step the mannequin rehearsals' clock by frames.
3. Find out why `attack` takes 24 s a frame where it took 16. The slow runs today make me suspect the machines, but only playing the old and new code side by side will settle it.
4. Move `tends` once #358 lands, and the account rules once #334 does, each with its score for #351.

The squash title is the PR's own, `test: stop the clock while a rehearsal reads the tax`. The body is in [the comment](https://github.com/vzakharov/vovazakharov.com/pull/364#issuecomment-8216286512):

```
A player who turns up somewhere new owes a tax that falls due ten
seconds later by the world's clock. The drawing and tax rehearsals
looked for it on the page while that clock went at a tenth of the speed,
so a machine that took over 100 seconds to open the page and bring a
sheet up found the tax already taken, and failed. GitHub's runners are
at times that slow.

Both rehearsals now stop the clock before the player arrives. Hands move
by the same clock, and an open page reports its player's place by it, so
where a step waits for either it goes on a tenth of a second for each
frame the page draws (`steppedTo`): the tax's ten seconds are counted in
frames, and a slow machine spends no more of them than a fast one.

Co-authored-by: Claude <noreply@anthropic.com>
```

Want me to merge #364 into `main` now, ahead of #365, and then open the follow-up session with that list?
````
