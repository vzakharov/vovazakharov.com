# Relay: arcade hunters, scores and the new address

## 1. Standing constraints

In the operator's words:

- On a machine whose game cannot be made: "no, a game hanging in-game is just the kind of glitch we embrace here". No OUT OF ORDER screen, no other handling.
- "The muthur sync offer was made; do not make it again."
- On the old address: "don't bother; no one shared them yet". No forwarding from `/arcade`.

From the operator's entry and the repo, in force all session: chat replies in English whatever language they write in; no lint suppression without explicit confirmation; review threads are never resolved or re-opened by the agent.

## 2. The conversation

**Operator:** `/relay take claude/adoring-newton-xpi8ba — PR 352 is ready to merge, the close-up view for long boards is undecided`

**Agent:** picked up; PR 352 is ready; recommended the close-up view for long boards and asked whether to make it a separate PR.

**Operator:** `/merge then start a new /task for the closeup view`

**Agent:** merged PR 352, built the close-up view as PR 359, and put its two review suggestions to the operator: (1) keep the language version at 1.1, recommended; (2) draw the corner map twice as large on long boards, a matter of taste.

**Operator:** "1 yes, 2 no"

**Agent:** version back at 1.1, map unchanged, replied on both threads.

**Operator:** "alright let's merge"

**Agent:** PR 359 merged as de1710cc9 and deployed; the full suite passed on `main`. The old branch `claude/adoring-newton-xpi8ba` could not be deleted (403); it is safe to remove by hand.

**Operator:** "great. a couple more things to change about arcades btw, as we're on it anyway: 1- make hunters follow you better. currently they all often merge into a single sprite because they all share the same spot. check out pacman ghost behavior on the web, that'll give some clues 2- let's put /arcade under /cube/arcade 3- let's have the highscores named by three consonants that the "name" is made of, e.g. Som Nahmen = SNM 4- let's have /arcade list the games you have highscores on in the cube (the backend is the same right?)"

**Agent:** routed through `/task`, wrote a plan and went on to build it. Two messages came while it was building:

**Operator:** "for the chasing rules, we might want to generalize and/or roll them too, I guess"

**Operator:** (quoting "Old links redirect to the new path with their game state kept") "don't bother; no one shared them yet"

**Agent:** all four are built, in draft PR 362, packs rolled per game, no forwarding. Reported the side effects (score tables start afresh, some machines may hold another game, a step of the engine costs about half as much again) and the conflict with `main`. Put three questions to the operator, still unanswered (verbatim in Last agent turn).

## 3. Intent

Hunters that surround rather than pile up, with the manner of the hunt part of what the dice decide, like everything else in the arcade. The arcade as a part of the cube: its address, its signatures and its scores.

## 4. Decisions

- **A pack is rolled, not one fixed formation of four posts.** The operator asked for it. A **pack** is `Body.pack`: the **side** each member comes from, the **standoff** (how far off), the **pounce** (how near one goes straight in), and **waves** (gather, then rush). The plan's § 1 has the whole of it.
- **A pack whose first does not go straight for its prey always has waves**, so that whoever keeps still is caught.
- **`LANGUAGE_VERSION` 2.0**, over keeping the old engine: the live ledger held one table with two scores. No table is carried over; the list shows it as "Set before the rules changed".
- **An own-score card opens the game in the arcade's machine**, so on the arcade's own table, not the cube machine's.
- **The three `/dry` calls were left as they are.** Flight written twice is question 3 of the last reply. The other two were not raised with the operator: `floorOf` parsed in two places, and `titleSaid` repeating the opening of `holdingOf`. The recommendation on both is to leave them.

## 5. Errors and dead ends

- `/arcade` first forwarded to the new address; the operator ruled it out and the page was removed.
- Renaming a roll changes the dice: any change to a pack's named rolls, the grammar or the engine needs the fingerprints retaken. `git checkout origin/main -- src/arcade/entities/game/act/model/version.sentences.json`, then `FINGERPRINTS=anew pnpm test src/arcade/entities/game/act/model/version.test.ts`, then the verdicts in `src/arcade/entities/game/slot/model/find.test.ts`.
- A word-only change to a card needs no new version (PR 359's answered suggestion).
- Editing files under a running dev server spoils a rehearsal: the page reloads.

## 6. State

- **Branch** `claude/arcade-hunters-scores-5lphpr`, all pushed. Last commit before this note: c590bbf344.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/362, draft, body and squash comment refreshed against the final diff. No vet run and no attestation yet: `/finalize` has not run.
- **Conflict with `main`** in one file, `sites/vova/public/legal/privacy.md`. This branch only changed `/arcade` to `/cube/arcade` there, and PR 354 rewrote the page without naming the address, so `main`'s version is the resolution. It waits for `/finalize`.
- **Two suggestions on the PR await the operator's answer**, and `main` since PR 360 refuses to merge over unanswered feedback:
  - https://github.com/vzakharov/vovazakharov.com/pull/362#discussion_r5095103102 (critical): bests kept in the browser carry no version, so one set against the old hunters stays "Best". Recommended: yes, before merging.
  - https://github.com/vzakharov/vovazakharov.com/pull/362#discussion_r5095103111 (optional): the card does not warn of waves where the first hunter charges and the rest wait, about 3 in 10 packs with waves. Recommended: yes, but it can wait.
- **Plan:** `docs/plans/arcade-hunters-scores.completed.md`.
- **Checked on the final code or just before the polish pass:** all 2121 affected tests, the vova build, types, `check:masd`, `check:cycles`, `masd:clusters`, `type-overlap`; after polish, types, structure and the hunter, pack, version and find tests again.
- **Not checked since the packs were rolled:** the score rehearsal in a browser against a local Worker, `src/cube-backend/scripts/rehearse-score.ts`. It last passed at e72ee9fcea.
- **Measured, old engine against the final one, same games:** two hunters in one spot 22% of the time, now 0.4–0.7%; beginner's wins 28.3% and 23.3%, now 35.0% and 25.0% (60 games each); the critic passes 18 of 48 games, was 21; a step 14–17 µs, was 9.4, with other work running.
- Nothing is running: no CI, no PR subscription, no scheduled check-in, no side checkouts. The estimate stands at 9.504 senior-hours, all of it done here.

### Watches

https://claude.ai/artifact/9MUKXGp6YbUiurpL3M6Ciw

## 7. Pointers

- `src/arcade/entities/game/grammar/pack/` rolls a pack; `src/arcade/entities/game/engine/drive/model/posts.ts` finds each member's cell, `hunting.ts` beside it the way there.
- `src/arcade/entities/game/wording/line/lib/hand.ts` `goingTold` and `config/sayings.ts` `GOES.waves`: what the second suggestion would change.
- `src/arcade/features/shelf/model/shelf.ts` `Played` and `src/arcade/pages/arcade/hall/tickets/`: what the first would change.
- The measuring harness and the drawer's look page were scratch under `tmp/arcade4/` and are gone with the container.
- This session: https://claude.ai/code/session_01WLCYzw6ndPKv5izxmtQbrX. The one before it: https://claude.ai/code/session_01WLCYzyddL5CVph37SYgN5n.

## 8. Next step

Wait for the operator. Pending are the three questions of the last reply; a "yes" to the first or second is a change to make on this branch directly, with a reply on its thread, and `/finalize` or `/merge` comes only on their ask.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
I planned this first and then went straight on to building it, because the four changes lean on each other and none needed your ruling. Say `plan` and I'll stop there for you to review.

All four changes are in [draft PR 362](https://github.com/vzakharov/vovazakharov.com/pull/362). All 2,121 tests passed, and I reran the hunter tests after the final tidy-up.

1. **Hunters:** they merged because each one aimed at your exact cell. Now each comes from its own side, goes round walls, and won't settle on another's spot. On the same games, two shared a spot 22% of the time before and about 0.5% now.
   - **Rolled packs:** as you suggested, each game rolls its pack: which sides, how far off, how near they pounce, and whether they attack in waves. Some cards now say "THE TROLL BIDES ITS TIME. THEN IT COMES FOR YOU."
   - **Difficulty:** beginners win about as often as before, though the sample is small.
2. **Address:** the arcade is at `/cube/arcade`, and nothing is left at `/arcade`.
3. **Initials:** Som Nahmen signs as SNM, on the page and in the cube.
4. **Your scores:** yes, it's the same backend. "Your games" now lists your high scores with place and floor. Pressing one opens the game on the arcade's own score table, not the cube machine's. I ran this end to end before the packs were rolled, not since.

**Side effects:**
- The rules changed, so score tables start afresh, and some machines may hold a different game. Only one live table is affected; its player still sees it, marked "Set before the rules changed".
- The engine takes roughly half as long again per step. You won't see it in play, but machines will take longer to find their games.

The branch now conflicts with `main` in the privacy page, which `/finalize` will sort out.

**Your call:**
1. **Should old bests kept in the browser be marked as old too?** Right now a best set against the old single-file hunters [still counts as your best](https://github.com/vzakharov/vovazakharov.com/pull/362#discussion_r5095103102). I'd say yes, before merging.
2. **Should the card warn you when one hunter charges and the rest wait?** About 3 in 10 packs with waves do this, and [the card only says they chase you](https://github.com/vzakharov/vovazakharov.com/pull/362#discussion_r5095103111). I'd say yes, but it can wait.
3. **Should things that run away also keep off each other's spot?** It would remove some duplicate code but change how those games play. I'd leave it.
```
