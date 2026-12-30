# Relay 1: #367, finalized and waiting for #363

## 1. Standing constraints

From the message that opened the session (sent by session "Lead", session_01WLCYzzCfftRqx9qqeiPViu, which is also this session's `@parent`; not typed by Vova):

- "Merging needs Vova's own word for this PR, said to you or quoted by Lead." No such word has come.
- "don't merge main in or run the full vet over a new main until Lead says it's your turn".
- Lead sets the order PRs land on main, at Vova's request.
- Migrations 0014 and 0015 are taken (#357, #363). This PR needs none.
- Every zod schema is named `fooSchema`.

From Vova, quoted by Lead: every session keeps the cube board (`src/cube-board/app/config/cube/`) up to date without publishing it: "let them not bother with building the artifact, to avoid conflicts". Lead publishes from main.

## 2. The conversation

Vova has typed nothing in this session. Every message was Lead's or an automated notice.

- **Lead, opening:** make in one follow-up PR, through `/task`, the three changes Vova asked for in review of #365: no daily gift limit ("let's just remove the limit for now (set the constant to null, add the correct processing for it, both in code & texts)"); 300 messages in ten seconds ("ok"); a play of an hour or more can be kept ("denying a top score to a player who spent an hour would be super annoying, so we need to actually fix this, not figure out a new message").
  - Agent: planned, built, polished, opened #367, answered the three threads on #365 with commits.
- **Lead:** your turn, run `/finalize` without `and merge`, and the `score` rehearsal; a failure saying "The page draws nothing" is known, run it again.
  - Agent: started both.
- **Lead:** bring the board up to date; `arcade-scores` stops being true.
  - Agent: card rewritten and marked fresh, the 20 older marks taken off.
- **Lead:** #364 landed; take it in without another vet if independent.
  - Agent: agreed and merged it.
- **Lead:** the order has changed: Vova wants creatures (#357) on main before #367. Finish finalizing, then wait. "When #357 has landed I'll tell you, and you take main in once, vet and attest again." A trial merge had no conflicts, "but the two do meet in meaning: a pin there must carry `licence: PIN_LICENCE`, and your branch changes the server's limits, so check the tests that build pins or messages by hand."
  - Agent: #367 finalized at 6fcf408eff and attested; waiting. (verbatim in Last agent turn)

- **Lead, after the park:** #357 is on main as bffda8cde; cubons (#363) goes next, "and you take main in once, after it lands, rather than twice". Lead writes when it is this PR's turn.
  - Agent: stays parked.

## 3. Intent

Three limits that got in the way of honest players go, in one PR. A new message to the player saying a play was too long was ruled out.

## 4. Decisions

- **The server follows each play from its coin** (`following.ts`), all plays by turns within a fixed share of its time, instead of running a play over again when its score is asked for. That removed the hour from the protocol.
- **Presses are still held for latecomers up to 32,768**; past that they see only that the machine is taken. `/five-percent` proposed sending them the game as it stands instead (optional, https://github.com/vzakharov/vovazakharov.com/pull/367#pullrequestreview-6563777943). It is Vova's to decide; the agent would leave it for a later PR. Lead said it would put it to Vova.
- **#364 judged independent**, so not vetted again; the attestation says so.

## 5. Errors and dead ends

- The first `score` rehearsal failed with "The page draws nothing". Main fails the same way without this change (run 52734331309), reconnections included, so it is not this branch's. The second run, 52803621152, passed whole.
- `gh api …/ccr/ready_for_review` answers 404 here; `gh pr ready 367 --repo vzakharov/vovazakharov.com` worked.
- A hook refuses `cat`/`tail`/`sed` on files and `git pull`; use Read, and `git fetch` with `git merge` by name.

## 6. State

- Branch `claude/cube-365-review-wlczfu`, PR #367, ready for review, not merged.
- Finalized head 6fcf408eff, on `main` @ d68d070a1e. Vet green on 43239c8a96. Attestation: issue comment 8230555832. Squash proposal: issue comment 8228050609, its tracked file swept.
- This summary is a commit past the attested head, and puts back a directory that must not land: the next `/finalize` sweeps it.
- #357 has landed as bffda8cde and is not merged in here. #363 is to land before this PR.
- The plan was completed and swept; `git show 7687ff8b0f:docs/plans/cube-365-review.completed.md` prints it.
- Not covered by a test: a real connection cut in the middle of a play (`lost-connection` in the PR's checklist).
- Nothing is running. No artifact watches, no PR subscription.
- Estimate, all this session's: 9 h senior developer (following every play in the shared object) + 1 h senior game-designer (what late watchers see, and that a score of any length is kept).

## 7. Pointers

- `src/cube-backend/features/orders/scores/model/following.ts`: the follower. `src/cube-backend/entities/presence/model/seats.ts`: who hands it plays.
- `src/cube/shared/backend-protocol/presence.ts`: the message limit. `src/cube-backend/entities/ledger/model/ledger.ts`: `GIFTS`.
- `src/cube-backend/app/live/socket.test.ts` and `src/cube/pages/cube/scene/contract/ui/visitors-pace.test.ts`: tests that build messages by hand.
- `src/cube-board/app/config/cube/arcades.yaml`: the board card.
- This session: https://claude.ai/code/session_01WLCZ113pA24Yo7e1yHYcCL

## 8. Next step

Wait for Lead's word that it is this PR's turn, once #363 has landed. Then run `/finalize`, without `and merge`: take main in once, check the tests that build pins (`licence: PIN_LICENCE`) or messages by hand, take older `fresh` marks off the board again if main brought any (`pnpm check:board-marks`), vet, sweep this directory, attest again, and send Lead the new head. Merging waits for Vova's own word.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
It passed: the scores were kept in the cube, after getting up mid-play and on `/arcade`. A quick look at the shots, then the final sweep.

#367 is finalized at 6fcf408eff and attested, but it isn't merged. By Vova's order it waits for creatures (#357) to land first.

- **Rehearsal:** the second `score` run passed all the way through. Scores were kept after losing in the cube, after getting up mid-play, and on `/arcade`.
- **Vet:** it's green on 43239c8a96, the commit just before #364 was merged in. #364 changes only two other rehearsals, so I didn't vet again after it. The [attestation](https://github.com/vzakharov/vovazakharov.com/pull/367#issuecomment-8230555832) says so.
- **Board:** the arcade score card now says the server follows your game as you play it. The 20 older "new" marks are off.

When Lead says #357 is on main, I'll take main in once, check where the two changes meet, then vet and attest again. Merging still needs Vova's own word.
```
