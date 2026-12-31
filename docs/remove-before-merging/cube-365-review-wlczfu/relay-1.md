# Relay 1: #367, finalized and waiting for Vova's word to merge

## 1. Standing constraints

From the message that opened the session (sent by session "Lead", session_01WLCYzzCfftRqx9qqeiPViu, which is also this session's `@parent`; not typed by Vova):

- "Merging needs Vova's own word for this PR, said to you or quoted by Lead." No such word has come.
- Lead's newest word (2026-12-31): "don't merge: Vova hasn't given their word for this PR yet, I've asked."
- Lead sets the order PRs land on main, at Vova's request.
- Migrations 0014 and 0015 are taken (#357, #363; the next would be 0016). This PR needs none.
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
  - Agent: #367 finalized at 6fcf408eff and attested; waiting.
- **Lead, after the park:** #357 is on main as bffda8cde; cubons (#363) goes next, "and you take main in once, after it lands, rather than twice". Lead writes when it is this PR's turn.
  - Agent: stayed parked.
- **Lead:** #363 is on main as 4873539cae, so #367 is next: take it to finalized, don't merge. Board first by the recipe in #373's description, then main, then `/finalize`; "Tell me when it's attested". "If main moves meanwhile I'll say so"; only #372 and #374 may land ahead, touching none of this code.
  - Agent: did all of it and told Lead: attested at 4c975438a5, ready to land, waiting for Vova's word; the latecomers proposal is optional. (verbatim in Last agent turn)

## 3. Intent

Three limits that got in the way of honest players go, in one PR. A new message to the player saying a play was too long was ruled out.

## 4. Decisions

- **The server follows each play from its coin** (`following.ts`), all plays by turns within a fixed share of its time, instead of running a play over again when its score is asked for. That removed the hour from the protocol.
- **Presses are still held for latecomers up to 32,768**; past that they see only that the machine is taken. `/five-percent` proposed sending them the game as it stands instead (optional, https://github.com/vzakharov/vovazakharov.com/pull/367#pullrequestreview-6563777943). It is Vova's to decide; the agent would leave it for a later PR. Lead said it would put it to Vova.
- **`answers` lives in `players.ts`**, not in `World`: the merge took `world.ts` to 401 lines, one over the limit, and it never touched the world.
- **#364 judged independent**, so not vetted again; the attestation says so.

## 5. Errors and dead ends

- The first `score` rehearsal failed with "The page draws nothing". Main fails the same way without this change (run 52734331309), reconnections included, so it is not this branch's. The second run, 52803621152, passed whole.
- `gh api …/ccr/ready_for_review` answers 404 here; `gh pr ready 367 --repo vzakharov/vovazakharov.com` worked.
- A hook refuses `cat`/`tail`/`sed` on files and `git pull`; use Read, and `git fetch` with `git merge` by name.

## 6. State

- Branch `claude/cube-365-review-wlczfu`, PR #367, ready for review, not merged.
- Finalized head 4c975438a5, on `main` @ 4873539cae (still main's head at this park). Vet green and the `score` rehearsal (run 52940035934) passed on ebe7751c95; the commit after it only removes working files. Attestation: issue comment 8230555832. Squash proposal: issue comment 8228050609, still accurate, its tracked file swept.
- **This summary is a commit past the attested head, and puts back a directory that must not land.** Before the merge it has to be swept and the attestation moved to the new head; no code changes, so ebe7751c95 stays the verified commit if main has not moved.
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

Wait for Vova's own word to merge #367, said here or quoted by Lead. When it comes: `/merge`, which must first sweep this directory (with `.claude/costs/sessions`) and move the attestation to the new head. If main has moved by then, or Lead says to take it in, run `/finalize` again and send Lead the new head.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The rehearsal passed and main hasn't moved. Now the attestation.

#367 is ready to land and isn't merged: it still needs Vova's word. It sits on the latest main as 4c975438a5. Vet is green, and the rehearsal that plays a game and saves its score passed on the merged code.

Vova can also decide on one optional review suggestion about [what latecomers see of a very long game](https://github.com/vzakharov/vovazakharov.com/pull/367#pullrequestreview-6563777943). The PR can land without it.
```
