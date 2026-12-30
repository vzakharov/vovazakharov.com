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

**Agent:** all four are built, in draft PR 362, packs rolled per game, no forwarding. Reported the side effects (score tables start afresh, some machines may hold another game, a step of the engine costs about half as much again) and the conflict with `main`. Put three questions to the operator: whether old bests kept in the browser are marked as old (recommended), whether the card warns when one hunter charges and the rest wait (recommended, can wait), and whether runaways part too, which removes duplicate code (leave it). Then parked.

**Operator:** (quoting "some machines may hold a different game") "where does the hypothecality come from?"; (quoting "Should old bests kept in the browser be marked as old too?") "is it about not letting high scores given for easier games stay unmarked? if it is, no need to mark anything, it's not fifa world cup"; (quoting "Should the card warn you when one hunter charges and the rest wait?") "i'd say it's internal mechanism so no"; (quoting "It would remove some duplicate code but change how those games play") "removing duplicate code is good"

**Agent:** counted instead of guessing (14 of 173 machines hold a different game); marks nothing, the "Set before the rules changed" line on the list of high scores included; left the cards alone; put running away through the hunters' code, and removed the other duplicates polish had found. Asked whether the card's "BIDES ITS TIME" line should go too, unanswered.

**Agent:** the score rehearsal passed, and the PR is ready for `/merge`; the floating buttons cover part of the list of games in a small window, as they do on the live site, left alone (verbatim in Last agent turn).

**Operator:** (quoting "Old sentences play otherwise for it, so the language is at version 2.0 and score tables start afresh.") "hm I'm not sure that's how I want it? language change, especially to a "breaking" one, means that games actually look different. if a game just became smarter, it's a day as usual"

**Agent:** version 1.2 instead, score tables stay, and the rule itself changed in `version.ts`, its test and `src/arcade/CLAUDE.md`.

## 3. Intent

Hunters that surround rather than pile up, with the manner of the hunt part of what the dice decide, like everything else in the arcade. The arcade as a part of the cube: its address, its signatures and its scores.

## 4. Decisions

- **A pack is rolled, not one fixed formation of four posts.** The operator asked for it. A **pack** is `Body.pack`: the **side** each member comes from, the **standoff** (how far off), the **pounce** (how near one goes straight in), and **waves** (gather, then rush). The plan's § 1 has the whole of it.
- **A pack whose first does not go straight for its prey always has waves**, so that whoever keeps still is caught.
- **`LANGUAGE_VERSION` 1.2.** The major part, which score tables are kept by, is only for a sentence that comes to say another game; one that plays otherwise raises the minor part. All 109 sentences of `version.sentences.json` say the same designs as on `main`, the pack left aside, and 37 play otherwise. A table is of one sentence to the letter, `heat` included, so the machine with the live ledger's two scores (13/3707/4089/0, now at heat 0.45, was 0.59) starts another. Keying tables without `heat` was not done: at `/cube/arcade` anybody can open an easier sentence.
- **An own-score card opens the game in the arcade's machine**, so on the arcade's own table, not the cube machine's.
- **All duplicates polish found are gone**, on "removing duplicate code is good": `bentOf` in `engine/drive/model/hunting.ts` serves hunters and runaways, `gameSaid` in `act/model/designs.ts` is the one reading of a sentence, `floorOf` sits beside `ROOM_KEY` in the cube's `backend-protocol`.
- **How a pack goes about it is the machine's own business.** No card is added for it. The line for a pack that holds back whole stays, since the operator saw it and said nothing against it.

## 5. Errors and dead ends

- `/arcade` first forwarded to the new address; the operator ruled it out and the page was removed.
- Renaming a roll changes the dice: any change to a pack's named rolls, the grammar or the engine needs the fingerprints retaken. `git checkout origin/main -- src/arcade/entities/game/act/model/version.sentences.json`, then `FINGERPRINTS=anew pnpm test src/arcade/entities/game/act/model/version.test.ts`, then the verdicts in `src/arcade/entities/game/slot/model/find.test.ts`.
- A word-only change to a card needs no new version (PR 359's answered suggestion).
- Editing files under a running dev server spoils a rehearsal: the page reloads.

## 6. State

- **Branch** `claude/arcade-hunters-scores-5lphpr`, all pushed. Last code commit: 873c6eb90d.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/362, draft, body and squash comment refreshed against the final diff. No vet run and no attestation yet: `/finalize` has not run.
- **Conflict with `main`** in one file, `sites/vova/public/legal/privacy.md`. This branch only changed `/arcade` to `/cube/arcade` there, and PR 354 rewrote the page without naming the address, so `main`'s version is the resolution. It waits for `/finalize`.
- **Both suggestions on the PR are answered**, turned down, with replies on their threads and rows in `writing/notes/five-percent-verdicts/`.
- **Plan:** `docs/plans/arcade-hunters-scores.completed.md`.
- **Checked at 873c6eb90d:** all 2137 affected tests, types, eslint, knip, `check:masd`, `type-overlap`. The vova build, `check:cycles`, `check:poison` and `masd:clusters` passed at 42a1423e63, before the version alone changed.
- **The score rehearsal in a browser** against a local Worker, `pnpm rehearse:score`, passed at c50049d3ac, whose code is 42a1423e63's. It takes some twenty minutes, and no other `next dev` may run beside it.
- **Measured, old engine against the final one, same games:** two hunters in one spot 22% of the time, now 0.4–0.7%; beginner's wins 28.3% and 23.3%, now 35.0% and 25.0% (60 games each); the critic passes 18 of 48 games, was 21; a step 14–17 µs, was 9.4, with other work running. Games with runaways: beginner's wins 12.5% before and after (40 games), two in one spot 2.2%, now 0.9%.
- **Machines, live against new:** of 173 of the first 207, 14 hold a different game, 8 the same one tuned harder or easier, 77 the same one with hunters or runaways that move otherwise, 74 are untouched.
- Nothing is running: no CI, no PR subscription, no scheduled check-in, no side checkouts. The estimate stands at 9.504 senior-hours, all of it done here.

### Watches

https://claude.ai/artifact/9MUKXGp6YbUiurpL3M6Ciw

## 7. Pointers

- `src/arcade/entities/game/grammar/pack/` rolls a pack; `src/arcade/entities/game/engine/drive/model/posts.ts` finds each member's cell, `hunting.ts` beside it the way there.
- `src/arcade/entities/game/wording/line/lib/hand.ts` `goingTold` and `config/sayings.ts` `GOES.waves`: what a card says of a pack.
- The measuring harness and the drawer's look page were scratch under `tmp/arcade4/` and are gone with the container.
- This session: https://claude.ai/code/session_01WLCYzw6ndPKv5izxmtQbrX. The one before it: https://claude.ai/code/session_01WLCYzyddL5CVph37SYgN5n.

## 8. Next step

Wait for the operator. Nothing is pending; `/finalize` or `/merge` comes only on their ask.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The script goes by the transcript's file name, so the shortened copy needs the same one.

The browser run passed from start to finish. It recorded a score in the cube and another on `/cube/arcade`, charged for each, and showed both under "Your games". The arcade one was still there after a reload, signed in or not. That was the last open check on [PR 362](https://github.com/vzakharov/vovazakharov.com/pull/362).

In the run's small 800×500 window, the floating buttons covered part of the second score card. The buttons and the list's spacing are the same on the live site, so this isn't new, and I left it alone. Moving the buttons aside while the list is open would be a small fix if it bothers you.

The PR is ready for `/merge` whenever you are. That will also sort out the privacy page conflict with `main`.
```
