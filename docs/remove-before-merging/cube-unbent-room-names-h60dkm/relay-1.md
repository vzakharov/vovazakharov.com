# Relay 1 — naming the cube's rooms by where they'd stand unbent

## Standing constraints

None stated by the operator beyond the repo's own rules. What he said about scope: "Let's build it, while having in mind that #338 is still open (but still targeted on main)".

## The conversation

1. **Operator**, with a screenshot of the board's "Rooms get their letters…" note marked "new":

   > is this note on main? if yes, just curious, can we make the numbering adhere to the bent borders somehow? i.e., make reverse transformation to where the current room stood in the original, square layout, and name it accordingly (deduplicating by numeric suffixes where needed)?

   **Agent**: the note is on open PR #338, not on `main`. The idea works, because the maze's lens already maps each room to its unbent place. Measured: neighbours at least 256 places apart on the letters' line are ≤0.1% inside a region and 46–70% across a border, so "a jump in the letters would almost always mean a border". Suffixes would be common (23–44% of rooms in most patches). Nearly every room from floor 6 down is renamed; ownership is by position; arcade machines must keep the old number. Alternative offered and advised against: a long stretch of letters per region.

2. **Operator**, quoting "It does have a certain charm: a run of DEX 2, DEX 3, DEX 4 tells you that reality is a bit crumpled here.":

   > I agree. Let's build it, while having in mind that #338 is still open (but still targeted on main)

   **Agent**: routed through `/task` to planless work, said so, and started building.

3. **Operator**, while the agent was building:

   > hypothetically, how many "siblings" can we have this way?

   **Agent**: at most 12 met in about 1.1 million real deep-floor rooms, 36 with rigged dice, and a rough unproven ceiling of about 130.

4. **Operator**, quoting that answer:

   > that's okay

   **Agent**: built it, ran `/polish`, `/pr` and `/five-percent`, and reported PR #342 with a correction to its own first answer (the letters show borders far less than promised) and one question: should each name start with its region's letters? It recommended yes. (verbatim in Last agent turn)

No operator message has come since.

## Intent

- Room names that follow the bent borders: each room called by where it would stand on the straight grid, with numeric suffixes for rooms sharing a spot. He likes the suffixes, and is fine with no cap on siblings.
- The PR targets `main`, with #338 open beside it.
- Ruled out in the conversation: a long stretch of letters per region instead of suffixes; a cap on siblings.

## Decisions

- **Home** — the square of the straight grid a room's middle lands in, through the lens. **Siblings** — rooms with one home, numbered row by row, the first left bare.
- **Suffixes over a letter stretch per region**: shorter names, and a name is worked out from a few rooms rather than a whole region.
- **`roomNumber` is untouched**, since arcade machines pick their games by it.
- **`called` rides in `RoomHeld`**, so the maze-ahead worker names rooms before they are seen; a name in wholly cold ground takes 10–60 ms. The sale offer and "your rooms" name theirs on the page's own thread, a one-off pause per name, accepted and reported.
- **`furnishedRooms`** in `rooms.ts` is the one list of the rooms with furniture and signs, because a sign's name is free only for a room the worker prepared.
- **The board card credits Vova** with both the unbending and the numbers, from his first message.
- **The region prefix is not decided.** It is `/five-percent`'s critical proposal. EX and DAY in one region would read B-EX and B-DAY; CUV and DOW across a border would read B-CUV and C-EB. In the code it is `inLetters` in `room-names.ts` encoding two numbers: a place's number on the line, less one, is its region's number times 256 plus its place in the region.

## Errors and dead ends

- **The agent's first claim was wrong as a player would read it.** "A jump in the letters means a border" holds for the numbers behind the letters (over 255 places apart), not for the letters. Checked with a throwaway count over neighbouring rooms: when more than the last two letters differ, the pair is in one region 772 times against 411 across a border on floor 7, 3,151 against 2,153 on floor 10, and 738 against 507 in a 64×64 patch of floor 30. FAH and JAG are neighbours in one region on floor 7.
- The PR body and the squash proposal were corrected for it. **The board card `being-rooms` still claims it**: "So when the letters jump between two neighbours, two regions of the maze meet there".
- Signs hang only in dead ends, so none hangs in either room at a way between two regions: the reviewing agent counted 506 such ways, none signed, with nothing bought. The agent did not recount this one.
- A headless shot of floor 7 is nearly black, the floor being dark; the sign still reads.

## State

- Branch `claude/cube-unbent-room-names-h60dkm`, level with `origin/main` when checked at the park; last commit before this file `6c8f7b86cc`. Working tree clean.
- PR #342, draft, base `main`, mergeable, squash proposal posted as a comment: https://github.com/vzakharov/vovazakharov.com/pull/342
- Two unanswered `/five-percent` threads, the operator's to answer:
  - critical, the region prefix: https://github.com/vzakharov/vovazakharov.com/pull/342#discussion_r5076256404
  - optional, a room's letters on the floor map: https://github.com/vzakharov/vovazakharov.com/pull/342#discussion_r5076256409 (the agent suggested a separate PR)
- PR #338 (`claude/cube-board-restrooms-built-g2ts3p`), open and draft, base `main`. A trial merge conflicted only on the `being-rooms` note in `src/cube-board/app/config/cube/beings.yaml`; this branch's wording should win. #338 also guards the boards' new-marks (`check:board-marks`), so whichever lands second settles which cards stay `fresh`.
- Checks run on the code as pushed: `tsc`, ESLint, `check:masd`, `masd:clusters`, `check:cycles`, `check:board-language`, the board build, and `pnpm test` (200 passed). Vet has not run; it belongs to `/finalize`.
- No plan file, no CI, no PR subscription, no scheduled task. The keepalive watcher has ended.
- Estimate for this session: 6 h senior gameplay-programmer (the names hang on the maze's lens and its proof, must be the same on every machine, and must cost the page no frames) + 2 h senior game-designer (whether letters should tell a player where a border runs, and what a shared name should look like). The region prefix, if taken, is not in it.

## Pointers

- `src/cube/entities/world/model/room-names.ts` and its test — the naming; `called-as.ts` — the planted maze's `calledAs`; `maze-owners.ts` — homes, kept per plot; `maze-lens.ts` — the lens and its bound.
- `src/cube/pages/cube/lib/room-held.ts`, `src/cube/pages/cube/ui/cube-mesh.ts`, `sign-board.ts`, `maze-ahead-worker.ts` — where a name reaches a sign; `src/cube/pages/cube/lib/rows-of.ts` — how it breaks into rows.
- `src/cube-board/app/config/cube/beings.yaml`, card `being-rooms`, and `.claude/rules/boards.md` for its stamps and marks.
- Shots of a sign: a throwaway script in the style of `src/cube/scripts/hint-cube.ts`, finding a numbered room with `lotSign` and `calledAs` and shooting it with `withCubePage`. It lived in gitignored `tmp/` and is gone with the container.
- This session: https://claude.ai/code/session_01MZoAKAEbKM6Q6CGQ9zhYtE

## Next step

Wait for the operator: the open question is "should each name start with its region's letters?", asked in the last reply and in the critical review thread.

- **On a yes**: build the prefix, rewrite the `being-rooms` card and the PR body to match, look at a sign again on a shallow and a deep floor, then `/polish` and `/squash-message update-only`. An answer left in the PR thread goes through `/handle`.
- **On a no**: tone down the `being-rooms` card, whose claim about jumps is false as a player reads it.
- Landing is `/finalize`, when the operator asks.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The polish pass is back and pushed. Two of its questions I can answer from what we've discussed, so let me look at those spots.

All 200 tests pass and the board builds. Committing, then writing up the PR.

The outside look found something real. I'd told you a jump in letters means a border, and that may only hold if you turn the letters back into numbers. I'm checking it myself before passing it on.

Vova, the rooms are now named by where they'd stand unbent, and it's up as a draft against `main`. But the letters don't show the borders nearly as well as I told you, so there's one decision for you before merging.

https://github.com/vzakharov/vovazakharov.com/pull/342

**The catch:** I measured jumps in the numbers behind the letters, and nobody reads those off a sign. On floor 7, FAH and JAG are neighbours in the same region. On floor 10, when neighbours' letters clearly differ, about six times in ten there's no border between them. I've corrected the PR text, but the board note still says a jump means a border.

**What changes for players**
- Nearly every room from floor 6 down gets a new name, bought ones included. Nobody loses a room, because purchases go by position.
- Rooms squeezed into one spot become DEX, DEX 2, DEX 3. I looked at two such signs in the game, on floors 7 and 30, and the number fits on both.
- Floors 1–5 and the arcade machines' games stay as they were.
- Opening a sale offer or "your rooms" can pause for 10–60 ms the first time a room is named.

The tests for the changed parts pass; the full vet run waits for `/finalize`. #338 clashes only on the board note about room letters, and this branch's version should win, once its wording is settled.

The review also left an optional idea: show a room's letters on the map. Signs hang only in dead ends, so there are none where you cross a border. I'd leave that for a separate PR.

**Your call: should each name start with its region's letters?** EX and DAY, neighbours in one region, would become B-EX and B-DAY. CUV and DOW, on either side of a border, would become B-CUV and C-EB. Numbers would still follow where rooms share a spot.

I'd say yes: it does what you asked for in the first place. The price is slightly longer names, and borders that anyone who spots the pattern can read. Adding it after the merge would rename nearly all those rooms a second time. If it's a no, I'd tone down the board note instead.

You can answer here or [in the review thread](https://github.com/vzakharov/vovazakharov.com/pull/342#discussion_r5076256404).
```
