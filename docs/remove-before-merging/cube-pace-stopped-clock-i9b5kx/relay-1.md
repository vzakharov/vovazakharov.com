# Relay 1 — the cube's rehearsals on a stopped clock

## 1. Standing constraints

From the operator: "The rehearsals take ports 3000 and 8787, so run them one at a time."

## 2. The conversation

**Operator** (the opening prompt, the only message so far):

> The cube's scripted rehearsals fail on `main` since "perf(vova): hold the cube to about 60 fps on faster displays (#306)", commit ac428f1ef.
>
> **Symptom.** `pnpm rehearse:drawing` stops at the paper (`src/cube-backend/scripts/rehearse-drawing.ts`, the `page.standAt` right after `hurry(LOOKED * 1000, 0)`) with `Error: No room was drawn`, thrown by `shown` in `src/cube-backend/scripts/lib/rehearsal-page.ts` after its 180 s timeout.
>
> **Cause.** A rehearsal replaces the page's `performance.now` and the time handed to `requestAnimationFrame` callbacks with a clock it can stop (`pageOnClock` in `src/cube-backend/scripts/lib/rehearsal-clock.ts`, rate 0). `createPace` in `src/gpu/shared/frame/pace.ts` reads the display's refresh from the median spacing of the last animation frames. On a stopped clock the spacing is 0, `strideOf(0)` is `Infinity`, and no further frame is ever due. Checked in isolation: 200 calls of `due` with the same time let 1 frame through.
>
> **Who is affected.** Every rehearsal that calls `hurry(…, 0)`: `rehearse-cube.ts`, `rehearse-drawing.ts`, `rehearse-pack.ts`, and whatever uses `lib/rehearsal-stage.ts`. Real players are not, since a browser's animation frames are spaced by its refresh. A clock that merely runs slowly (`SLOWLY` in `rehearsal-stage.ts`) is worth checking too: the spacings it reports are shrunk by its rate, so frames may be skipped there on a fast machine.
>
> **Fix to consider.** Either have the pace treat a refresh of 0 as unknown and draw the frame, with a case in `src/gpu/shared/frame/pace.test.ts`, or have `pageOnClock` hand the paced loop real frame times. The first is a two-line change in `due`; the second would change what the scene's own `seconds` are computed from, so read `mountCube` in `src/cube/pages/cube/ui/cube-scene.ts` before choosing it.
>
> **Done when** `pnpm rehearse:drawing` runs to its end, the other rehearsals that stop the clock get past it, and the pace has a test for a clock that stands still. The rehearsals take ports 3000 and 8787, so run them one at a time.

**Agent:** took it through `/task` with no plan, then `/go`: fixed the pace and the rehearsal's clock, ran `/polish`, opened the draft PR, ran `/five-percent`, and set all nine rehearsals playing on the final code. Interim messages said the PR is open, that drawing is past the paper, and that the results go into the PR as they come (verbatim in Last agent turn).

## 3. Intent

The rehearsals work again on `main`'s code, the slowed clock is checked too, and the pace has a test for a still clock. Nothing was ruled out.

## 4. Decisions

- **A frame of the same time as the last is drawn and left out of the spacings**, over "a median refresh of 0 means unknown": the median takes about 8 frames to reach 0, and `stage.shoot` waits exactly 8.
- **A rehearsed page's display goes by its clock** (one refresh loop in `pageOnClock`, which hands frames out once the clock has gone on by `REFRESH_MS`, or on every real refresh while it stands still), over having `page.drawn` also wait for the clock: one late refresh broke that. This is the slowed-clock half. On a fast GPU the pace drew 1 refresh in 11 at `SLOWLY`, and `drawn(4)` could return with nothing drawn.
- **The PR title is `test(vova):`**, which publishes nothing at merge, because no live page needs to change. The branch's commits say `fix(vova):`, which the squash discards.
- **"Refresh"** in the code's prose is one turn of the page's display; **"frame"** is one callback of `requestAnimationFrame`. The cube page runs two loops (the scene's and the map's), so `window.drawn` goes up by two a refresh. That is older than #306 and was left alone.

## 5. Errors and dead ends

- `3d910433d` (`drawn` waiting on the clock) did not hold and was taken back in `e0b2492aa`.
- `e0b2492aa` hung at rate 0 when the clock stopped between two frames; fixed in `794de77b0`, with a test.
- This container has no GPU, so frame skipping on a slowed clock shows only against a simulated fast one. The probe that did it was a throwaway and is not on the branch; `rehearsal-clock.test.ts` covers the same rates.
- The PR's first text said every counted frame is the cube's, which is wrong for the reason in § 4. Corrected in the PR body and the squash proposal, **not yet in the docstring** (§ 8).

## 6. State

- Branch `claude/cube-pace-stopped-clock-i9b5kx`, everything pushed, no commits behind `main` when the PR opened. Last commit that touches source: `d8c90f055`.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/345, no plan file, no issue. Squash proposal posted and tracked beside this file.
- `/five-percent` posted three optional proposals there (review 6536924414), all unanswered and the operator's to answer.
- Rehearsals on the final code, in this session's container: **drawing** exit 0 after 986 s, **pack** exit 0 after 1625 s. **cube** was playing at 22:42 UTC, past its 16th shot, with **attack, refuge, score, arcade, tax, rooms** queued behind it. Their results reach this session, which puts them in the PR body under "Rehearsals on this branch". If that section still says "Being played now", they were lost with the container.
- Unit tests of both changed modules: 23 pass. `./scripts/vet.sh` has not run; it is `/finalize`'s.
- Estimate: 3 h senior graphics-programmer, whole job, this session's. Nothing worth splitting is left.

## 7. Pointers

- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace and its cases for a still clock.
- `src/cube-backend/scripts/lib/rehearsal-clock.ts` and `rehearsal-clock.test.ts` — the rehearsed page's display.
- `src/cube-backend/scripts/lib/rehearsal-stage.ts` — `SLOWED`, `SLOWLY`, `shoot`.
- Play one again: `pnpm rehearse:<name>`, one at a time, 15 to 30 minutes each here. Edit nothing under `src/` meanwhile, since the dev server reloads the page mid-scene. Shots land in `tmp/cube/`.
- This session: https://claude.ai/code/session_01DaohkDjgoDSZGpbKustMiJ

## 8. Next step

In line with "the other rehearsals that stop the clock get past it":

1. Read the PR body's "Rehearsals on this branch". Play whichever of cube, attack, refuge, score, arcade, tax and rooms has no result there, and record each with `python3 scripts/pr-body.py pull|push 345`. For one that fails, find out whether it failed before `ac428f1ef` too, before calling it this change's.
2. Correct `pageOnClock`'s docstring in `rehearsal-clock.ts`: "so the cube draws every frame `window.drawn` counts" should say that the cube draws at every refresh it counts.
3. Report the results to the operator, with the three proposals for them to answer. Then wait: `/finalize` is theirs to ask for.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The review raises three optional proposals, and they're Vova's to answer. One point in it is a fact I got wrong, though. My text says every counted frame is the cube's, but the map's loop is counted too. I'll correct the PR and the squash text now, and the docstring once the rehearsals stop watching `src/`.

Drawing is past the paper, the spot where it used to stop. The wording is corrected in the PR and the squash text; the docstring waits until the last rehearsal ends. The rest are playing in the background, and I'll pick this up as each batch finishes.
```
