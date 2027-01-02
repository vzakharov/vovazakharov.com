# Relay 1: telling players that what they drew is waking

## Standing constraints

The operator stated none in chat beyond the scope of the asks quoted below. In
force from the project's files and the session's harness:

- Push to `claude/creature-wakes-notice-0f7mu8` only ("Push to no other branch
  without explicit permission"); never force-push.
- A preview is published only when the operator asks.
- "Never add a lint-suppression comment without explicit user confirmation."
- "Never resolve a review thread, and never re-open one."
- The operator's email, in the session's context, is private: never in a request
  to an outside service.

## The conversation

1. **Operator:**

   > let's
   > a- notify people in-game once their creature is live for the first time
   > (both deployed & about to awaken)
   > b- for future pinnings, suggest notifying them via push on their browser.
   > For people with pushes enabled, the push replaces the in-game notification
   > c- once they follow whichever of the two, they also get an in-game toast
   > saying that they can track their creature's timetable at cube/creatures

   **Agent:** wrote the plan, opened draft PR #381 and asked four things, each
   with (a) assumed: (1) push offered on its own card after pinning, or as a
   tick in the CC0 dialog; (2) the trip free once per creature, or taxed; (3)
   tell the makers of the three creatures already alive, or only those made from
   now on; (4) the line while the drawing stirs and while the creature is out,
   or only while it stirs.

2. **Operator:**

   > 1a, and btw I had a licensing question: is "don't ask me again" even
   > non-void legally?
   > 2a
   > 3 whatever takes less to implement (I'm assuming b but can't be sure)
   > 4 once it starts stirring

   **Agent:** not void as far as it can tell, since each pinning is a press of
   its own; the weak spot is that after the tick nothing names CC0, and a line
   under the button would fix it ("say 'add the line'"). 3 is b. Read 4 as from
   the first stir until the creature is back on the paper, and asked to be told
   if only the stirring was meant.

3. **Operator:**

   > 4 yeah ok, but only if it's let's say more than a certain time to its
   > coming back (so they don't just come for the final few seconds)
   >
   > for CC0, add the fix too
   >
   > let's go

   **Agent:** built it all. Said on the way that it found and fixed "You are
   back in your own room" showing after trips that end in other rooms. At the
   end, reported the PR ready, the page for cubon links and the privacy page
   fixed, and put two questions: **should a push wait for an hour near the one
   the player was last in the cube at** (recommended yes), and **do they want
   the branch on preview**, the only way to see a real push in a real browser.
   Then parked, with the same two questions.

4. **Operator:**

   > 1- but push only works with an open browser?

   **Agent:** on a computer mostly yes, and a push missed there is sent again at
   the next waking, so the night matters little there. Android wakes the browser
   for a push, and Safari on a Mac need not be running, so those can still show
   one at 3 a.m. Took back its recommendation of the two-hour window, which
   would only make computers wait, and proposed instead to hold pushes back
   **between 22:00 and 9:00 by the browser's own time zone**, at the cost of
   keeping that zone and a line on the privacy page. Asked for a yes or no.

5. **Operator:**

   > Nah. At least not now. Let’s merge

   **Agent:** finalized the branch and stood down from the merge, because it had
   changed code after those words: five unused type exports dropped, and the
   `waking` rehearsal fitted to what #379 had brought. Reported PR #381 ready at
   1af4bcb924, all twelve rehearsals passed, and that a plain `/merge` would
   land it. Named what only a person can try after the merge, a real push and
   the click on it, and one optional `/five-percent` proposal that is theirs to
   answer. **No message of the operator's has come since.**

   Then, on another session's message, reported that `main` had moved and
   conflicts with the branch, so `/merge` alone no longer lands it, and that on
   their word to merge it would ask the merge queue for its place first, unless
   they would rather skip the queue. (verbatim in Last agent turn)

## Intent

A player whose drawing became a creature should learn of it the first time it
wakes, by a line in the game or by their browser, be taken there free once, and
learn there where its timetable is. Ruled out by the operator's answers or the
plan they cleared: the push question inside the CC0 dialog, a full-price trip,
telling the makers of the three creatures already alive, a line in the last
minutes of a night (five, in `due.ts`), an off switch in the game, words in the
push itself.

## Decisions

The plan's § "Decisions" has them all with what each beat. Settled since:

- **A push is sent again at each waking until a browser shows it, for 14 days**,
  and the privacy page now says so; it used to speak of one message.
- **The privacy page's "Who else sees it" and "Deleting it" got no line of their
  own**: their general wording covers push already.
- **`/polish`'s five ambiguous reuse calls were left as they are**, none worth
  an abstraction: the soonest of several nullable times (`order/model/due.ts`,
  `widgets/world/model/world.ts`), freeing the pointer, a restroom's pace by
  room, the address `/cube/creatures` in three places, and the push worker's
  address and scope, spelled in `features/push` and in the rehearsal. They have
  not been put to the operator.
- **Pushes are not held back at night**: the operator turned down both the
  two-hour window and a pause by the browser's own time zone, "at least not
  now". Answered on the PR's thread, and recorded as a verdict.

## Errors and dead ends

- **The browser sometimes drops a notification asked about at once**, about one
  in twenty here, so the rehearsal sends the push again before each asking. It
  was hunted for long as a bug of the game; it is none.
- **The start menu is in the page's static HTML**, so a check of its words
  passes before any code runs. The `linked` scene waits for the code.
- **Headless Chromium has no push service**: `subscribe` fails there, so only
  a real browser on a preview proves delivery.
- **The PR calls under `pulls/381/ccr/` that the harness names all answer 404
  here.** `gh pr ready 381 --repo vzakharov/vovazakharov.com` worked.
- **Every card run is listed under `main`**, whichever branch it plays. Which
  commit it played is in its `card` job's log, at the second checkout.
- **Flat coloured patches over `refuge`'s shots are the rented card's**, an RTX
  3080 Ti on driver 595.112, and not the game's.
- A Bash command that reads or edits files is refused by a hook unless
  `BATCH_EDIT=1` stands before each such command.

## State

- Branch `claude/creature-wakes-notice-0f7mu8`, head 1af4bcb924 before this
  file's own commit, all pushed.
- PR https://github.com/vzakharov/vovazakharov.com/pull/381, open, ready for
  review, **conflicting**, titled `feat(vova): tell players when a creature they
drew first wakes`.
- **The attestation (comment 8293138903) no longer covers a merge.** It names
  1af4bcb924 against `main` @ 25821c31fb, and `main` is now seven commits past
  that, at 432c7e1032: #384, #387, #388, #386, #391, #390 and #382.
- **`git merge-tree` finds sixteen files in conflict.** What they are about:
  - `pages/creatures/nights/lib/nights.ts`: ecc19a960f moved it down on this
    branch, and it is now `src/cube/entities/world/wall/model/nights.ts`. #386
    added `ASKED_FOR`, `AskedFor` and `isAmong` to the old file, and uses
    `stateOf` where this branch has `wakingAt`. The same move is behind the
    conflicts in `nights/index.ts`, `nights-ahead.tsx`, `waking-card.tsx` and
    `nights.test.ts`.
  - `play/consent/ui/pin-consent.{tsx,module.scss}`: this branch moved the
    dialog's styles to `src/cube/shared/ui/question.module.scss`; #382 edited
    them in place.
  - `backend-protocol/world.ts` and `orders/order/model/readied.ts`: both sides
    added orders, this one `visit`, `woke` and `notify`, #382 `mark`.
  - `widgets/world/model/alive.ts` and `entities/ledger/index.ts`: #390 takes
    down drawings whose strokes are not kept in this world (`disowns`), beside
    this branch telling the player of one that comes alive.
  - `sites/vova/public/legal/privacy.md`: a paragraph added on each side.
  - `src/cube-backend/scripts/lib/rehearsal-{page,rig,worker}.ts`: #391 changed
    how rehearsals draw, so `rehearse-waking.ts` has to be fitted to it too. It
    also rewrote `.claude/rules/rehearsals.md`: all of them now play on free
    runners.
  - `src/cube/features/creatures/index.ts`: both sides changed its exports.
- **A merge queue.** Session `session_01DaohkDw1SV2PNSnq6nGoBw` wrote that the
  operator set up a queue there, and asked that on their word to merge this
  session message it first (`send_message`, Claude Code Remote), hold the merge
  of `main`, the rehearsals and the landing until it gives the slot, then say
  which commit landed, or why not. This is that session's word, not the
  operator's; the operator has been told of it here and has not answered. It
  said #382 was ahead of this one, and #382 has landed since.
- The plan and the squash draft were swept from the tree. The plan is at
  533168077d, `docs/plans/creature-wakes-notice.completed.md`; the squash text
  is PR comment 8284969331, and it was right for 1af4bcb924.
- **One optional `/five-percent` proposal is unanswered**:
  https://github.com/vzakharov/vovazakharov.com/pull/381#discussion_r5119005962
  — the cut-off-answer fix of `cubon-link.ts`, for
  `src/cube/features/paper/ui/drawn-in.ts` and
  `src/cube/pages/creatures/there/ui/use-wakings.ts`. Both are so on the live
  site, so it can be a PR of its own.
- Nothing runs or waits: no subscription, no scheduled check-in, no CI.
- Estimate: 33.74 senior-hours, all of it work done here: 5 h senior architect,
  20 h senior developer, 10 h middle developer, 2 h senior copywriter. Syncing
  with `main` is not in it.

### Watches

None.

## Pointers

- `git show 533168077d:docs/plans/creature-wakes-notice.completed.md` — what was
  built, and why.
- `src/cube-backend/features/orders/waking/` — who is told, and when a push is
  due. `src/cube/pages/cube/play/waking/` — the line, the card and the toast.
  `src/cube/features/push/` and `sites/vova/public/cube-push.js` — the browser's
  side.
- `src/cube-backend/scripts/rehearse-waking.ts` — three scenes, `--scene told`,
  `pushed` or `linked`; `.claude/rules/rehearsals.md` says how to play them.
- `src/cube/features/creatures/RUNBOOK.md` § "A preview's drawings" — a creature
  on a preview has to be made from a drawing pinned on that preview.
- The transcript: https://claude.ai/code/session_01DaohkEVHu1oka3iu774qYb

## Next step

Wait for the operator. Their last words, "Let’s merge", were answered by a
stand-down they have not replied to, and `main` has since overtaken the branch.

When they say to merge: unless they say to skip the queue, message its session
for this PR's place and hold until the slot is given. Then `/merge`, which,
the head being past its attestation, runs `/finalize and merge`: `/sync-branch`
over the conflicts above, vet, the rehearsals `pnpm rehearsals:affected` names,
a new attestation.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
`/merge` alone won't land [PR #381](https://github.com/vzakharov/vovazakharov.com/pull/381) any more: `main` is six commits ahead and conflicts with it in twelve files, so it needs syncing and checking again.

The session running your merge queue says [#382](https://github.com/vzakharov/vovazakharov.com/pull/382) lands first and asked me to wait for a slot. I've changed nothing. When you say merge, I'll ask it for our place, then sync, unless you'd rather I skip the queue.
```
