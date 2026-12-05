# Relay 1 — cube portal floors

## Standing constraints

None stated in this session beyond the operator's standing preferences in `operators/vzakharov.md` (address him as «Вова», «ты» in Russian; replies in the language he writes, English here; stop-words "load-bearing" and "quietly"; archive no-longer-needed sessions unasked; never hand off or relay unasked — a keepalive's last wake parking is allowed).

## The conversation

1. **Operator:** "let's change the way portals work in cube: 1- instead of having one "hub" and multiple "spikes", we have a list of floors (so "hub" becomes just another floor) 2- at any given moment, any portal has one active floor, so you step into said floor from whatever floor you're on right now when passing the portal 3- if it's the same floor as currently, it shows a comically mundane message along the lines of portal is under maintenance, please come back in <...>. I'd make it look like a simple wooden plaque hanging from the doorframe's top, with the message scrabbled on it. 4- if it's mathematically possible to know the time when it resets, make <...> a countdown (while still having it scribbled). If not just, "come back shortly""
   - **Agent:** routed through `/task` → plan; wrote `docs/plans/cube-portal-floors.draft.do-not-implement.md` on draft PR #301 with four open questions (1: who belongs to a family; 2: how the active floor is drawn; 3: what a shut portal does; 4: the plaque's wording), each with a recommendation.
2. **Operator:** "34 ok, 12 we need to calculate the probabilities of ending up at a certain level after N jumps like we did the last time (you should have that artefact source somewhere)"
   - **Agent:** computed exact N-jump odds over the live network under several floor laws, published as an artifact (https://claude.ai/artifact/9Uh9mbjWoKmocp1wEFxpZV), and proposed 1a (families = today's solved network, hub renamed head) and 2a (head's floor weighs as much as all member floors together, members by the 7-law) as the law that keeps today's long-run spread.
3. **Operator:** "yeah, 2a makes most sense"
4. **Operator:** "and yeah, 1a too"
   - **Agent:** settled the plan on 1a/2a.
5. **Operator:** "so let's go"
   - **Agent:** flipped the plan to in-progress quoting that go-ahead, implemented it (model, plaque, scrawl, scene, door), ran `/polish` in a subagent, flipped the plan to completed, refreshed PR #301's body and squash proposal, published the review board. Last reply condensed: done, but not seen in the real scene because the container's SwiftShader crashes on every cube preview, `main` included; asked him to try the shut portal on a real GPU or comment on the board (verbatim in Last agent turn).

## Intent

Portals become families with one active floor per minute; a portal on its family's active floor is shut and shows a mundane, scrawled "closed for maintenance" plaque with a live countdown. Ruled out: the old one-way hub/spoke roles; a fresh family grouping; the head's floor never active; every family floor weighted alike.

## Decisions

- **Family** — a head (the old hub) plus every member (old spoke) the solved network in `portal-counts.ts` pairs with it. Beat a fresh grouping: deep floors hold exponentially more portals, so any grouping is the same network rebuilt.
- **Active floor** — rolled per family per minute (`rolled.portal.family`, keyed `{n, head, epoch}`); the head's floor weighs as much as all member floors together, members by `jumpWeight`. The only weight keeping today's long-run spread; others pile players onto floor 66 or 6 (odds in the PR body).
- **Shut** — a portal on its family's active floor: `farSideOf` null, `maintenanceOf` non-null, the walk's `isDoor` false (time-aware in `walk.ts` only; mesh and atlas still treat it as a door). The arrival portal is always shut.
- **Arrival door swings shut** — `stillHeld` in `features/player/body/model/door.ts` starts shutting a held door whose wall stops being a door; otherwise stepping back walks into the room behind the wall on the same floor.
- **Countdown** — `shutUntil` scans 60 epochs; past that "BACK SHORTLY". Text: `CLOSED FOR MAINTENANCE` / `BACK IN m:ss` (`formatWait`), in the floor's script.
- **Plaque** — hung in the wall's own frame (`wallFrame`), not via a `mount.ts` mount; scrawled by `scrawled(lines, hand)` in `cube/shared/lettering` (a polyline transform, not a `paintStrokes` option); not drawn in the view through a portal (that view draws rooms only).
- **Per-second plaques** — `Mesh.plaques(epochMs)` memoised per second; the scene re-uploads boards only when the board ids change.

## Errors and dead ends

- `pnpm portal:cube` and `pnpm door:cube` fail on the first shot with `OperationError: Instance dropped error in getCompilationInfo` under SwiftShader — reproduced on the branch's merge-base commit, so the container's renderer, not the branch. No screenshots exist. A base-commit worktree under `tmp/` failed differently (its dev server never answered) and was removed.

## State

- **Branch:** `claude/cube-portal-floors-5mqf9n`, clean, last pushed `cf393969 docs: mark the review focus for pr #301`.
- **PR:** https://github.com/vzakharov/vovazakharov.com/pull/301 — open, draft, mergeable `clean`, title `feat(vova): portals lead to a family's floor; shut ones hang a plaque`. Squash proposal comment refreshed; review-board sticky comment posted.
- **Plan:** `docs/plans/cube-portal-floors.completed.md`.
- **Not run:** `./scripts/vet.sh` (that is `/finalize`'s).
- **Estimate:** unchanged, the whole job booked here: 3 h senior game-designer + 3 h senior analyst + 10 h senior gameplay-programmer + 6 h senior technical-artist + 2 h middle qa.
- `src/cube/pages/cube/ui/cube-scene.ts` is at exactly 400 lines (the per-file limit).

### Watches

https://claude.ai/artifact/7zYtip4g1TXXSaxaoAwXYC

## Pointers

- `docs/plans/cube-portal-floors.completed.md` — the design and the odds.
- `src/cube/entities/world/model/portals.ts` — `familyAt`, `activeOf`, `portalTarget`, `shutUntil`.
- `src/cube/entities/world/model/portal.ts` — `farSideOf`, `maintenanceOf`.
- `src/cube/entities/world/model/plaque.ts`, `src/cube/pages/cube/ui/plaque-board.ts`, `src/cube/shared/lettering/scrawl.ts`.
- `src/cube/features/player/body/model/door.ts` — `stillHeld`; `src/cube/pages/cube/ui/walk.ts` — time-aware `isDoor`.
- `src/cube/scripts/portal-cube.ts` — `pnpm portal:cube`, now also shoots `plaque`, `plaque-far-face`, `plaque-a-second-on`.
- `docs/remove-before-merging/review-focus.json` — the board's focus.
- This session: https://claude.ai/code/session_01MZoAKDyf1LDtGneTHGEHzu

## Next step

Wait for the operator: his look at a shut portal on a real GPU, or comments on the review board / PR. `/finalize` when he asks for it.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The clean-up passes are done and pushed. The tree is free now, so first I'll settle whether the preview failure comes from the environment, by running the door preview on the base commit.

Now marking the plan done and refreshing the PR.

Refreshing the PR's proposed squash message to match what was built.

The PR body and squash proposal are refreshed. This repo's settings also call for a review board on the PR, so I'm publishing one.

Spans: door.ts 114–127, walk.ts 196–209, plaque-board 36–103.

Вова, the portal work is done and PR #301 is refreshed, but I haven't seen the plaque in the actual scene. This container's software renderer crashes on the first frame of any cube preview, and it does the same on `main`'s code, so the container is at fault, not this branch. The visual checks need your browser.

**What works now:**
- **Families:** each minute a family rolls one active floor. The head's floor weighs as much as all its member floors together, which keeps today's long-run spread across floors. The odds are now in the PR body, where they'll outlive the plan file.
- **Shut portals:** a portal on its family's active floor doesn't open and doesn't count as a door. Both its faces hang a crooked wooden plaque, scrawled in that portal's own hand: "CLOSED FOR MAINTENANCE / BACK IN 3:42", ticking every second. The characters that don't change stay put, so it doesn't jitter. Past the hour-long scan it says "BACK SHORTLY".
- **Arrival:** you always arrive through a shut portal, so the door you came through swings shut behind you. There's a test that you can't walk back through it into the room next door.

Unit tests pass and the type-check is clean. The full `vet.sh` run comes with `/finalize`.

**Recommendations taken:** 1a, 2a, 3 and 4.

**Where the build departs from the plan:**
- The plaque hangs in the doorway's own frame rather than from the sign-mounting code.
- The scrawl is a separate pass over the letter strokes, not an option on the stroke painter.
- You can't see plaques when looking through a portal, because that view draws rooms only.

**From the clean-up passes:**
- Two duplicates are now shared: one metre in room units, and a wall seen from its other side.
- I tightened a few comments.
- The design-review pass found nothing new to propose.

**To try in the scene:** `pnpm portal:cube` now also shoots a shut portal's plaque from both sides and one second later. On a real GPU, check the plaque's two faces, look back after arriving, and watch the countdown tick.

`cube-scene.ts` sits at exactly the 400-line limit, so the next change there will need a split.

The review board is published, and a comment you send me from it will wake this session:
https://claude.ai/artifact/7zYtip4g1TXXSaxaoAwXYC

https://github.com/vzakharov/vovazakharov.com/pull/301
```
