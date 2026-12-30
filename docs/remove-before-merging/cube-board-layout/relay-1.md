# Relay 1: the cube board's layout

## Standing constraints

From the lead session's brief (session_01WLCYzzCfftRqx9qqeiPViu), verbatim:

- "Text on the board is not to be changed."
- "A card that only moved is not news: no fresh marks for it, and leave the existing ones as they are"
- "Don't touch those branches yourself; I tell each session when its turn comes." (#363, #361, #362, #367, #369)
- "Don't publish or update the board's artifact: the lead does that from main after each merge."
- "Don't merge. Vova gives the word for each PR, and I run the order: tell me, with send_message to session_01WLCYzzCfftRqx9qqeiPViu, when it is finalized."
- "let Vova settle the layout. It is a matter of taste, so expect a round or two. Open the pull request once Vova likes it."

## The conversation

Vova has sent no message in this session. It was opened by the lead session's brief, which quotes Vova: "I feel like the cube board is getting too much southward, let's make it relatively uniform (no need to pack it on in a rectangle, but spread it in a way that makes sense)".

The rest of the brief, condensed: move zones whole; keep gaps of about 100; leave room for restrooms, beings-after, arcades and accounts, which still grow; make the move replayable by a throwaway script with one table of zone → offset, kept in the PR's description, safe to run on an already moved file, as PR #334 did; route as `/task`; show before and after pictures in the session first; use a type that does not deploy (`chore:`).

- Agent: moved ten zones, sent before and after pictures, said what went where and why, and asked: "Are you happy with this layout, so I can open the pull request, or should something move?" It also offered to fix a small older overlap between the "Through a portal" zone and the drowsy-eye intro zone. (verbatim in Last agent turn)

No answer yet.

## Intent

A board that spreads evenly rather than south, with related zones still neighbours and a sensible reading order. Not a packed rectangle.

## Decisions

- **No plan file**: the pictures are what Vova judges, and the diff is mechanical.
- **Only ten zones move; the intro and the early zones stay.** A wider version with a fourth column on the right was rejected: about 21,500 wide, twice as wide as tall.
- **Maze and slants at the top right** because they are finished; the zones that grow sit at the bottom of a column, or have 500 to 600 spare below (accounts, beings-after).
- **Presence and accounts swapped**, so accounts has the spare space.
- **`updated` stamps are not bumped.** A row in the artifact's `db` wins a tie on `updated`, so a card Vova moved live could stay at old coordinates; the only live item written by Vova on the page is an image in `intro.yaml`, which does not move. If a later round moves the intro zone, that image needs a newer `updated`. A bump on fresh cards would also blind `check:board-marks`, which compares the stamps.

## Errors and dead ends

- The `slants` file does not exist on #361 and #362, so the script skips a missing file.
- #361, #362, #367 and #369 hold an older `restrooms` frame (height 2350, main has 2900; #363 has 3480). Running the script and then merging main conflicts on that one line. Taking in `bffda8cde` (main just before the move) first, then running the script, then merging main avoids it. This recipe is reasoned, not tried.

## State

- Branch `claude/cube-board-layout`, pushed; the move is commit 5425d1e87. No PR.
- Verified: a second run of the script changes nothing, `board refile` rewrites nothing, only `box:` lines differ, and no card lies outside its zone. Vet and `/polish` have not run.
- Estimate for this session: 1.5 h middle designer (arranging ten zones is layout judgement, over a round or two), 1.5 h middle developer (a replayable one-off script).
- Nothing else is running.

## Pointers

- `docs/remove-before-merging/cube-board-layout/move-zones.ts` — the script with its table. It runs from the repository root, copied to `tmp/move-zones.ts`. Its text goes into the PR's description, since `/finalize` sweeps this directory. A changed layout needs its `to` points edited and the script run on `bffda8cde`'s board files, not on the moved ones.
- `src/cube-board/app/config/cube/*.yaml` — the zones; `.claude/rules/boards.md` — the rules on marks and copies.
- Pictures: `pnpm board build src/cube-board/app/config/cube.yaml <out>`, then `pnpm board snapshot <out> <png>`; the "before" is the same at `bffda8cde`.
- PR #334's comment, the model for the recipe: https://github.com/vzakharov/vovazakharov.com/pull/334#issuecomment-8079554988
- This session: https://claude.ai/code/session_01WLCYzxfpWDUSn4kzJr7nij

## Next step

Wait for Vova's word on the layout. On a yes: `/polish`, then `/pr` with a `chore:` title and the script and its recipe in the description, then `/finalize` when asked, then `send_message` to session_01WLCYzzCfftRqx9qqeiPViu; no merge. On a change: edit the table, redo the move from `bffda8cde`'s files, and send new pictures.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Doing this directly rather than planning it: the before/after pictures are the plan, and you settle the layout from them. Say `plan` and I'll write one instead.

Now measure, build the "before", and look at how lines attach.

Lines attach by id, so whole-zone moves are safe. Before fixing a table I'll check how far the five in-flight branches have already grown these zones.

The branches' frames still sit at the same corners, so one table serves them all. Two branches predate `slants`, so a missing file has to be skipped.

That fills the window the way a board should. I'll commit it, push it and send you the pictures.

Hi Vova! The cube board ran south because everything new was stacked in two columns while the top right and bottom left stayed empty. I moved ten zones into those gaps, so it's now about 18,100 × 11,800 instead of 17,200 × 19,400: roughly the shape of a screen, and no longer that of a well.

**What went where:**
- **Maze and its slanted passages:** to the empty top right, side by side. They're finished, so they can sit where there's no room to grow.
- **Beings, then life after the first fire:** the right-hand column under the slants, next to the pointing mannequins they came from.
- **What you leave behind, and your map and settings:** still a pair, now closing that same column.
- **Meeting other players, then accounts:** swapped, so accounts has free space under it.
- **Restrooms:** under accounts, with nothing below them, since drawings that climb out of the walls will want the space.
- **Arcades:** left of the restrooms, under the intro, also open below.

Everything else stayed put, including the whole intro. Inside the moved zones nothing shifted, and no text or "new" marks changed.

**Two leftovers:**
- A few lines are now long, mostly from the beings back to the early ideas. They were long before too, just in a different direction.
- "Through a portal" still overlaps the top of the drowsy-eye intro zone slightly, as it did before. I can nudge it if it bothers you.

The move is on the branch `claude/cube-board-layout`, with no pull request yet.

Are you happy with this layout, so I can open the pull request, or should something move?
```
