# Relay 2: one home for what the cube's page and server share, still waiting

Parked 2026-12-30, about 08:10 UTC, by the cache keepalive's last wake. No
source is changed yet: the work waits for vzakharov/vovazakharov.com#351, as it
did in relay 1. `relay-1.md` beside this file holds the task itself, verbatim
(§ "The conversation"), and what was decided for each of its four items (§
"Decisions"). Read it too: this file adds only what has changed since.

## 1. Standing constraints

From the operator's opening prompt, verbatim:

- "If PR #351 has not merged yet, start from `main` once it has: it moves
  backend files."
- "The findings come from reading the code, so confirm each before changing it."
- "Follow the repo's CLAUDE.md and `.claude/rules/masd.md`."

## 2. The conversation

1. **Operator**: `/relay take claude/cube-one-contract-y5mwy5`

   **Agent**: attached; #351 was unmerged, so nothing was started. Said it would
   watch #351 and begin at the merge, without a plan file unless the operator
   says `plan`.

2. No operator message since. Notifications about #351 each got a line or a
   short paragraph. Three of them said something the operator may act on:
   - To hold off merging, when the `drawing` rehearsal failed; then that this
     looked like a flake, after it passed twice.
   - That #351 was signed off and ready to merge.
   - That the sign-off was withdrawn, because #354 had landed first. It gave the
     line that resumes #351, `/relay take claude/cube-live-slices-tm3u3l`, and
     offered to start this work from today's `main` instead, on the words
     `start now`, advising against it: the second of the two PRs to land would
     get the conflicts. **Not answered.**

   The last reply only confirmed that #351 was a draft again.
   (verbatim in Last agent turn)

## 3. Intent

Unchanged from relay 1: every value both sides rely on has one home in the
protocol, the unkeepable play stops being offered, and vet is green.

## 4. Decisions

- **Still wait for #351** rather than build on its head or on today's `main`:
  the operator's own instruction, and `start now` has not been said.
- **This session stopped listening to #351 when it parked**, and removed its
  scheduled check. One session at a time gets a PR's events, and the one that
  resumes #351 needs them. So nothing starts this work by itself: the operator
  does, with `/relay take`.

## 5. Errors and dead ends

- Holding #351's subscription may have kept its CI failure from the session
  landing it, so it was passed on with `send_message`.

## 6. State

- **Branch** `claude/cube-one-contract-y5mwy5`: `main` at ad9246d63 plus the two
  summaries. No PR, no plan file. `main` is at 3cd63f65b, five commits ahead,
  and is not merged in.
- **What `main` gained since relay 1** in the files of the four items: nothing.
  Its changes under `src/cube-backend` are an import in `app/live/live-cube.ts`
  and the scripts of the waking drawings.
- **vzakharov/vovazakharov.com#351**: open, a draft, no conflict with `main`,
  head f93f3865c. Its attestation is revoked and its session parked. The
  operator has already told that session "merge this one, then start a new task
  for 2&3; 4 will be postponed again", so its next session runs `/finalize and
merge`. On its head, `seats.ts` is as on `main`; `answer.ts`, `socket.ts` and
  `ledger.ts` differ a little, at the same paths.
- **Other open work over the same files**, none of it known to relay 1:
  - #334 renames every zod schema to `fooSchema`, across the whole of
    `backend-protocol`, and edits `answer.ts`, `ledger.ts`, `seats.test.ts` and
    the page's `features/account/model/backend.ts`. If it has landed, `SESSION`
    and `REFUSAL` of relay 1's item 2 have other names.
  - #358 edits `answer.ts` and `ledger.ts`.
  - The task that follows #351 moves the account rules out of `answer.ts` into
    `entities/account`, once #334 has landed. Its brief is
    `docs/remove-before-merging/cube-live-slices-tm3u3l/follow-up-brief.md` on
    #351's branch.
- **Nothing is running or scheduled** for this work: no subscription, no check,
  no CI. Relay 1's check, `trig_01VpYkgiiKe2nwUHDiH758Uv`, is switched off, and
  the session that set it is archived.
- **Estimate**: this session holds 0.25 h middle developer: "Following another
  PR's landing and noting which open PRs touch the same files takes knowing the
  code, but no design." The remainder is the successor's, 4 h middle developer:
  four bounded moves into an existing contract, with tests that hold both sides
  to it across several slices.

### Watches

None. This session never published or watched an artifact.

## 7. Pointers

- `relay-1.md` § "Pointers": the protocol's files, and the background comment.
- #351's state:
  `gh api repos/vzakharov/vovazakharov.com/pulls/351 --jq '{merged,draft,mergeable_state}'`;
  the same with 334 and 358 for the other two.
- Transcripts: this session,
  https://claude.ai/code/session_01WLCZ11F9He8T2nDaS5drNP; the one before it
  (archived), https://claude.ai/code/session_01WLCYzvsKFyj3GN2wrX7NgX.

## 8. Next step

Check whether #351 has merged.

- **If it has**, bring `main` into this branch, look again at the four findings
  in the files as they now stand, #334's renames included if it has landed, and
  do the work through `/go` § "Planless entry", the opening prompt in
  `relay-1.md` being the task.
- **If it has not**, wait for it, "start from `main` once it has", unless the
  operator says `start now`. Tell them where #351 stands.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
That's just #351 going back to draft, as I said above. Nothing else has changed.
```
