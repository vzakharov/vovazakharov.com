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
   Then parked, with the same two questions. (verbatim in Last agent turn)

4. **Operator:**

   > 1- but push only works with an open browser?

   **Agent:** on a computer mostly yes, and a push missed there is sent again at
   the next waking, so the night matters little there. Android wakes the browser
   for a push, and Safari on a Mac need not be running, so those can still show
   one at 3 a.m. Took back its recommendation of the two-hour window, which
   would only make computers wait, and proposed instead to hold pushes back
   **between 22:00 and 9:00 by the browser's own time zone**, at the cost of
   keeping that zone and a line on the privacy page. Asked for a yes or no.

Neither question is answered yet.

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
- **The night push is open.** `/five-percent` posted a proposal (review comment
  5118339435 on the PR, unanswered): push only within two hours of the time of
  day the player was last in the cube. The agent no longer recommends it: most
  computers show nothing while the browser is shut, and the push is repeated
  until one is shown, so the window would only delay those. What it recommends
  is no push from 22:00 to 9:00 by the browser's own time zone, which is one
  more field in `notify`, one more column beside the address, a line on the
  privacy page, and `due` in
  `src/cube-backend/features/orders/waking/model/pushing.ts` passing over a
  waking in those hours.

## Errors and dead ends

- **The browser sometimes drops a notification asked about at once**, about one
  in twenty here, so the rehearsal sends the push again before each asking. It
  was hunted for long as a bug of the game; it is none.
- **The start menu is in the page's static HTML**, so a check of its words
  passes before any code runs. The `linked` scene waits for the code.
- **Headless Chromium has no push service**: `subscribe` fails there, so only
  a real browser on a preview proves delivery.
- **`rehearse:cubon` failed once on GitHub with "signal timed out"**: a real bug
  in `start/lib/cubon-link.ts`, live today, where an answer cut off halfway
  failed the page for whoever was not signed in. Fixed in 51cc269412, with a
  test that fails on the old code.
- A Bash command that reads or edits files is refused by a hook unless
  `BATCH_EDIT=1` stands before each such command.

## State

- Branch `claude/creature-wakes-notice-0f7mu8`, head e759481126 before this
  file's own commit, all pushed.
- PR https://github.com/vzakharov/vovazakharov.com/pull/381, open, draft, titled
  `feat(vova): tell players when a creature they drew first wakes`. Body, QA
  checklist and squash comment (8284969331) match the branch.
- Plan: `docs/plans/creature-wakes-notice.completed.md`. `/polish` ran whole, up
  to c06cffe3b6; what came after it is two small fixes and a test.
- Checks: type-check, lint, masd, cycles, overlap, clusters, poison, Steiger and
  the cube's world tests passed on 5e9af67eb4; e759481126 changes only
  `rehearse-waking.ts`, type-checked and linted. Rehearsals `waking`, `drawing`
  and `cubon` passed on GitHub at 5e9af67eb4 (run 53185687792), and `linked`
  again here at e759481126. **Never run: the build and vet**, which are
  `/finalize`'s.
- `main` is two commits ahead (#379, #380). #379 reworked how the rehearsals
  play. `git merge-tree` finds no conflict with either.
- Nothing runs or waits: no subscription, no scheduled check-in, no CI.
- Estimate: 33.74 senior-hours, all of it work done here; no remainder passes on
  but the night push, if the operator wants it.

### Watches

None.

## Pointers

- `docs/plans/creature-wakes-notice.completed.md` — what was built, and why.
- `docs/remove-before-merging/creature-wakes-notice-0f7mu8/squash-message.md` —
  the squash draft; a change to what a push does changes its second paragraph.
- `src/cube-backend/features/orders/waking/` — who is told, and when a push is
  due. `src/cube/pages/cube/play/waking/` — the line, the card and the toast.
  `src/cube/features/push/` and `sites/vova/public/cube-push.js` — the browser's
  side.
- `src/cube-backend/scripts/rehearse-waking.ts` — three scenes, `--scene told`,
  `pushed` or `linked`; `.claude/rules/rehearsals.md` says how to play them.
- `src/cube/features/creatures/RUNBOOK.md` § "A preview's drawings" — a creature
  on a preview has to be made from a drawing pinned on that preview.
- Preview slots as of this writing: slot 3 was published to longest ago
  (2026-12-31T09:25Z, `claude/dancing-walk-xqpryp`), so it is the one to take.
- The transcript: https://claude.ai/code/session_01DaohkEVHu1oka3iu774qYb

## Next step

Wait for the operator. Two questions are with them: whether pushes are held back
from 22:00 to 9:00 by the browser's own time zone, and whether to publish the
branch on a preview. On a yes to the first, build that, not the two-hour window,
with its tests; bring the plan's decision 5, the privacy page and the squash
draft in line (`/squash-message update-only`), answer comment 5118339435, and
run `/polish`. On a no, answer the comment with their reason. On a yes to the
second, `/preview live vova 3`. Landing it is `/finalize`, on their word.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
All three tests passed on GitHub: waking, drawing and cubon. I've since tightened one check in the waking test, and that scene passes here.

So [PR #381](https://github.com/vzakharov/vovazakharov.com/pull/381) is ready for you to review. Two things are yours to decide:

1. **Should a push wait for a reasonable hour**, close to the time of day the player was last in the cube? I'd say yes, so nobody's one notification lands at 3 a.m.
2. **Do you want it on preview?** That's the only way to see a real push arrive in a real browser. You'd need a creature there, made from a drawing pinned on that preview.
```

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
All three tests passed on GitHub: waking, drawing and cubon. I've since tightened one check in the waking test, and that scene passes here.

So [PR #381](https://github.com/vzakharov/vovazakharov.com/pull/381) is ready for you to review. Two things are yours to decide:

1. **Should a push wait for a reasonable hour**, close to the time of day the player was last in the cube? I'd say yes, so nobody's one notification lands at 3 a.m.
2. **Do you want it on preview?** That's the only way to see a real push arrive in a real browser. You'd need a creature there, made from a drawing pinned on that preview.
```
