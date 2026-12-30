# Relay 3: one sync away from landing the cube cut

Relays 1 and 2 hold the building of the cut and its first landing attempt, and
were swept by `/finalize`. Read them with
`git show 1837b9ffd4:docs/remove-before-merging/cube-live-slices-tm3u3l/relay-1.md`
and
`git show 64b472c25f:docs/remove-before-merging/cube-live-slices-tm3u3l/relay-2.md`.
This file repeats only what is still in force.

## 1. Standing constraints

From the operator's opening message of the first session, verbatim:

- "Move the code with no change in behaviour, tests beside what they cover."
- "the Durable Object's class name and its migrations must not change." Moving
  the migrations directory with its contents untouched was agreed.
- "Whether `shared` should be looked into too is the operator's call". They have
  since made it: postponed (§ 2, last message).

A `// masd-disable` marker needs the operator's explicit yes. None was asked for
or given.

## 2. The conversation

**Operator:** `/merge claude/cube-live-slices-tm3u3l`

**Operator:**

> there's a relay message, might or might not be relevant

**Agent:** read relay 2, said it was relevant, and carried its work on: merged
`main`, resolved the conflicts #350 caused, ran the quality passes and vet, and
marked the PR ready. `pack` passed on the merged code; `drawing` failed once and
was replayed twice.

**Operator:**

> didn't we already have some pr optimizing the rehearsals? or is it that's the
> cause of this?

**Agent:** it was #345, merged the day before, and not the cause: it let the
rehearsals run on GitHub and fixed the two that broke on slow machines there.
The step that failed came with #332. No open PR fixes the race, and the agent
suggested a separate one, since this PR only moves code.

**Agent**, when the replays and two more merges of `main` were through:
finalized and attested, but not merged, because the first merge had conflicts
resolved by hand. It named affa2c96ba as the commit to look at and put four
points to the operator: (1) the order against #334 and #349, with the advice to
merge this one now; (2) the two optional review proposals; (3) a small PR for
the `drawing` race; (4) a session to plan the cuts in `shared`.

**Operator:**

> merge this one, then start a new task for 2&3; 4 will be postponed again

**Agent:** `main` had moved again (#360), and `/merge` on a moved base syncs and
stands down, so it merged #360 in, vetted, re-attested, and asked for the word
"merge" in words, which would land the PR and start the new task. (verbatim in
Last agent turn)

No operator message has come since. The park was run by the keepalive's last
wake, not asked for by the operator.

## 3. Intent

Land this PR, then have the follow-ups done as a task of their own. The cuts in
`shared` are postponed by the operator's word; do not raise them again unasked.

## 4. Decisions

- **`tends` and `comesAlive` sit in `widgets/world`**, not `entities/ledger`:
  they read `cube`'s ledger entity, which another app's entity may not import.
  `features/orders/drawings` would be allowed too, which is the review pass's
  proposal, now accepted for the follow-up and not for this PR.
- **The hand-resolved conflicts no longer hold the merge.** The operator was
  told which commit to look at, and answered "merge this one". Only a moved
  `main` stood it down the second time.
- **The two accepted proposals have no reply and no verdict row yet**, on
  purpose: both ride with the follow-up's work, as the brief says.
  `scripts/five-percent-verdicts/answered.py 351` passes as long as nobody
  replies in those threads before the merge.
- **The rehearsals go on the attestation's buckets line**, as earlier cube PRs
  did, with what failed spelled out below it.

## 5. Errors and dead ends

- **The `ccr/` routes of `gh api` answer 404 here.** `gh pr ready 351 --repo
vzakharov/vovazakharov.com`, with `--undo` for the way back, works.
- **`git merge` runs as a command of its own**: the cost-ledger hook stages a
  row, and a commit chained after the merge once recorded it under the merge's
  title.
- **`drawing` can fail on a slow runner** with "No tax was shown on the button
  that pins". It is the rehearsal's race, not this branch: replay it once before
  reading anything into it.
- **`attack` never finishes on GitHub**: about 24 seconds a frame, cut off at 90
  minutes. Don't dispatch it.
- **`main` moved four times in three hours.** Go from the sync to the merge
  without a pause.

## 6. State

- Branch `claude/cube-live-slices-tm3u3l`; head before this summary 082cd1bcc5,
  pushed, tree clean. PR https://github.com/vzakharov/vovazakharov.com/pull/351
  is open and **back in draft**, and its attestation is **revoked**: a click
  would have landed this summary, and `main` had moved.
- `main` as of cb3823d490 (#360) is merged in, and vet was green on 082cd1bcc5
  (run 52689631530).
- **#354 has landed since** (`main` at 3cd63f65b5). A trial merge is free of
  conflicts, and leaves nothing under `app/live` but its wiring files. Both
  sides changed `src/cube-backend/app/live/live-cube.ts`, there only an import
  (`CREATURES` now comes from `@/cube/features/creatures`), and
  `docs/drawn-creatures/plan.md`. It is not vetted together with this branch.
- The squash proposal
  (https://github.com/vzakharov/vovazakharov.com/pull/351#issuecomment-8184137192)
  is current. Its working file was swept in 95f4f47dd6.
- **Rehearsals**: `tax`, `pack` and `drawing` passed on the code as merged with
  #350 and #352 (runs 52682669973, 52682672309, and `pack` in 52678602898).
  `arcade`, `cube`, `refuge`, `rooms` and `score` passed on 027991aaf, before
  that merge. The shots of `tax` and the key ones of `drawing` were looked at.
- #334, #349 and #358 are open. #358 rewrites `alive.ts` and `tending.ts` under
  their old `app/live` paths, so it will conflict once this lands.
- No operator feedback awaits an answer on the PR.
- Session `session_01WLCZ11F9He8T2nDaS5drNP` waits for this PR to merge, holds
  its event subscription, and needs no reply.
- Nothing is running: no CI, no rehearsal, no scheduled check-in.
- **This session's estimate**, trimmed to what was done here: 1.75 h senior
  developer (re-homing by hand what `main` edited in files this branch had moved
  or split), 1 h senior architect (where two rules that fit no planned slot go),
  0.5 h middle qa (reading the rehearsals' results and shots). **The
  remainder:** 0.25 h senior developer, for proving that #354 and the moved code
  agree.

### Watches

None. This session never published or watched an artifact.

## 7. Pointers

- `docs/remove-before-merging/cube-live-slices-tm3u3l/follow-up-brief.md` — the
  new task's opening prompt, ready to send. `/finalize` sweeps it with this
  file, so **copy it to `tmp/` first**.
- affa2c96ba — the resolution of the conflicts with #350.
- The revoked attestation, whose text the next one can start from:
  https://github.com/vzakharov/vovazakharov.com/pull/351#issuecomment-8211361810
- Transcripts: this session, https://claude.ai/code/session_01WLCZ111CdkMZtpzfA8MsMy;
  the one before it (archived),
  https://claude.ai/code/session_01WLCYzwVdoyy3qf1VUAcBvp.

## 8. Next step

The operator's last request, not yet done: "merge this one, then start a new
task for 2&3; 4 will be postponed again".

1. Copy the brief to `tmp/`, then run `merge` on this branch. It is not
   finalized any more, so that is `/finalize and merge`: it brings #354 in,
   vets, sweeps this directory, attests, and merges if the run was uneventful.
2. Once it has landed, start a session on this repository's `main` with the
   brief as its prompt, and give the operator its link.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
https://github.com/vzakharov/vovazakharov.com/pull/351 still isn't merged: `main` moved while you were reading my report. Your `/merge` rule says a moved base means sync and stand down, even on a direct ask.

I've cleared what stopped it. #360 is merged in without conflicts, vet passed first try on 082cd1bcc5, and the [attestation](https://github.com/vzakharov/vovazakharov.com/pull/351#issuecomment-8211361810) now names that commit. As of 05:56 UTC, `main` hasn't moved since.

**To land it:** reply "merge", in words. I'll merge it and start the new task straight after. The bare `/merge` command would merge it too, but without waking me, so the task would wait for your next message.

**The new task** is written up but not started, because it edits files this PR moves. It covers the `drawing` race and both proposals:
- **Drawing rules:** https://github.com/vzakharov/vovazakharov.com/pull/358 is rewriting the same two files under their old paths, so the task checks where that PR stands before moving them. #358 will also hit conflicts there once this one lands.
- **Account rules:** these wait for https://github.com/vzakharov/vovazakharov.com/pull/334, so they may end up as a later PR.

The `shared` cuts (item 4) are left out, as you said.
```
