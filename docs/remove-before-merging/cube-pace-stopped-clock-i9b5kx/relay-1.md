# Relay 1 — the cube's rehearsals on a stopped clock

## 1. Standing constraints

From the operator:

- "The rehearsals take ports 3000 and 8787, so run them one at a time." That is per machine; on GitHub each has its own.
- "parking a session that has a 2-hour background task running doesn't seem too wise": no `/relay park` while something of the session's own is still running.

## 2. The conversation

**Operator** (the opening prompt):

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

**Agent:** took it through `/task` with no plan, then `/go`: fixed the pace and the rehearsal's clock, ran `/polish`, opened the draft PR, ran `/five-percent`, set all nine rehearsals playing one after another in its container, and parked.

**Operator:**

> frankly? I still have no idea what we were building here. And i'm kinda scared we have 1h-long tasks running how often?

> also, parking a session that has a 2-hour background task running doesn't seem too wise

**Agent:** explained it again in plain words, said that nothing starts a rehearsal by itself, and promised not to park while the queue ran.

**Operator:**

> I have a vast subscription, is it runnable via web api? I could add Network secrets. alternatively we could try via github CI, but I imagine that's more геморрой

**Agent:** recommended GitHub CI over Vast, as jobs started by hand, in a separate PR.

**Operator:**

> why separate?

**Agent:** agreed that this PR is the better home, wrote `.github/workflows/rehearsals.yml` here, started all nine on GitHub, and stopped the queue in its container once `tax` had passed there.

**Operator:**

> are they running on vast.ai already?

> are github's free runners faster than yours?

**Agent:** no, on GitHub's free machines, which are about 18% faster on `drawing`; the real gain is nine machines at once. Then repaired `arcade` and `pack`, which failed there for reasons of their own, and replayed them.

## 3. Intent

The rehearsals work again on `main`'s code, the slowed clock is checked too, and the pace has a test for a still clock. Since then also: they can be played faster than one container manages, without anything playing them by itself.

## 4. Decisions

- **A frame of the same time as the last is drawn and left out of the spacings**, over "a median refresh of 0 means unknown": the median takes about 8 frames to reach 0, and `stage.shoot` waits exactly 8.
- **A rehearsed page's display goes by its clock** (one refresh loop in `pageOnClock`, which hands frames out once the clock has gone on by `REFRESH_MS`, or on every real refresh while it stands still), over having `page.drawn` also wait for the clock: one late refresh broke that. This is the slowed-clock half. On a fast GPU the pace drew 1 refresh in 11 at `SLOWLY`, and `drawn(4)` could return with nothing drawn.
- **The PR title is `test(vova):`**, which publishes nothing at merge, because no live page needs to change. The branch's commits say `fix(vova):`, which the squash discards.
- **The rehearsals have a workflow of their own**, over an input on `vet.yml`, whose concurrency group would let a vet run and the rehearsals cancel each other. Runs started one after another go on side by side.
- **A rehearsal waits by frames and the game's own time, never by the machine's clock** (`playedFor` in `lib/rehearsal-cues.ts`, `page.drawn` in `rehearse-pack.ts`): with no GPU a frame takes seconds, a key is read once a frame, and a game goes on by a tenth of a second a frame at most.
- **`arcade` stays slowed but for the watcher's second opening**: at full speed a page that takes over ten seconds a frame loses its connection, and is never told of what ended meanwhile.
- **GitHub over Vast:** the repository is public, so its runners cost nothing and need no key, and headless Chrome gave black frames on this repository's earlier Vast trial.
- **"Refresh"** in the code's prose is one turn of the page's display; **"frame"** is one callback of `requestAnimationFrame`. The cube page runs two loops (the scene's and the map's), so `window.drawn` goes up by two a refresh. That is older than #306 and was left alone.

## 5. Errors and dead ends

- `3d910433d` (`drawn` waiting on the clock) did not hold and was taken back in `e0b2492aa`.
- `e0b2492aa` hung at rate 0 when the clock stopped between two frames; fixed in `794de77b0`, with a test.
- This container has no GPU, so frame skipping on a slowed clock shows only against a simulated fast one. The probe that did it was a throwaway and is not on the branch; `rehearsal-clock.test.ts` covers the same rates.
- The PR's first text said every counted frame is the cube's, which is wrong for the reason in § 4. Corrected in the PR body, the squash proposal and the docstring.
- `cube` ran into the 40-minute limit of the container's own queue script at its 35th shot, with no error. The workflow allows 90 minutes.
- `arcade` passed once with no game played, its keys held for less than a frame: the shots showed the "HOW TO PLAY" card. It now fails if no move is told of. A pass is worth its shots.
- With the game played, the player has a score, and the machine asks about it before it lets them go. A second E leaves that unanswered.

## 6. State

- Branch `claude/cube-pace-stopped-clock-i9b5kx`, everything pushed. The pace and the rehearsal's clock are as of `d8c90f055`; what came after under `src/` repairs `arcade` and `pack`, the last being `b88ab8d16`.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/345, no plan file, no issue. Squash proposal posted and tracked beside this file.
- `/five-percent` posted three optional proposals there (review 6536924414), all unanswered and the operator's to answer.
- On GitHub, https://github.com/vzakharov/vovazakharov.com/actions/runs/52404729626 played all nine: seven passed, `arcade` and `pack` failed. Replayed with their repairs: `pack` passed in run 52410015105, `arcade` in 52420301311, and its shots show a real game. `score`, which now shares `playedFor` with `arcade`, is being replayed in 52416975002 (where `arcade` is red for a cause fixed since).
- Unit tests of both changed modules: 23 pass. `./scripts/vet.sh` has not run; it is `/finalize`'s.
- Estimate: 3 h senior graphics-programmer and 3 h middle developer, whole job, this session's. Nothing worth splitting is left.

## 7. Pointers

- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace and its cases for a still clock.
- `src/cube-backend/scripts/lib/rehearsal-clock.ts` and `rehearsal-clock.test.ts` — the rehearsed page's display.
- `src/cube-backend/scripts/lib/rehearsal-stage.ts` — `SLOWED`, `SLOWLY`, `shoot`.
- `.github/workflows/rehearsals.yml` — play some or all on GitHub: `gh api repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -X POST -f ref=<branch> -f 'inputs[only]=drawing, pack'`.
- Play one here: `pnpm rehearse:<name>`, one at a time, 15 minutes to an hour each. Edit nothing under `src/` meanwhile, since the dev server reloads the page mid-scene. Shots land in `tmp/cube/`.
- This session: https://claude.ai/code/session_01DaohkDjgoDSZGpbKustMiJ

## 8. Next step

In line with "the other rehearsals that stop the clock get past it":

1. Read how `score` ended in run 52416975002, look at its shots, and record it in the PR body's "Rehearsals on this branch" (`python3 scripts/pr-body.py pull|push 345`).
2. Report the results to the operator, with the three proposals for them to answer. Then wait: `/finalize` is theirs to ask for.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
No good reason, it was habit. This PR is the better home: the rehearsals only pass with its fix, and CI can then play the six still queued here all at once. I'll add it here, starting with how a rehearsal finds its browser, since that's the unknown part.

The name picker works, including refusing a name that doesn't exist. Pushing it starts one run of all nine, because GitHub won't dispatch a workflow by hand until it has seen it run once.

All nine rehearsals are playing on GitHub right now, each on its own machine: [the run](https://github.com/vzakharov/vovazakharov.com/actions/runs/52404729626). They all got as far as starting to play, but I don't know yet whether Chrome there can show the cube. If it can't, they'll fail early.

- **Started by hand only:** you or an agent can play all of them or just the ones you name, such as `drawing, pack`. The screenshots are attached to the run for 14 days.
- **One temporary line:** GitHub only lets you start a workflow by hand once it has seen it run, so this first run was triggered by my push. I'll remove that trigger before this is ready to merge.
- **The queue here keeps going for now.** As soon as GitHub proves it can play them, I'll stop it, since playing everything twice only heats the building.

I'll be back when the first one ends, one way or the other.
```
