# Relay 1 — the cube's rehearsals on a stopped clock, and its black screen after a death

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

**Agent:** no, on GitHub's free machines, which are about 18% faster on `drawing`; the real gain is nine machines at once. Then repaired `arcade` and `pack`, which failed there for reasons of their own, replayed them, and reported that all nine had played to their ends and the PR was waiting for `/finalize`.

**Operator** (quoting the report's line):

> > Since #306, a frozen clock made the cube stop drawing altogether, so the scripts waited for a room that never came.
>
> is this why, after death, I just saw a black screen until refresh?

**Agent:** no, it is a bug of its own on the live site, reproduced on a copy of `main`: whoever dies just after going through a portal can have the far room, finishing late, replace the room they are dying in, and the page then waits in the dark for ever. It could not prove that this is what the operator saw, so it asked two things: whether they had just gone through a portal, and whether the same death played again after the refresh. It said the fix belongs in a PR of its own, since merging it updates the live site, and ended with "Want me to open a draft PR with the late-room fix, plus "Loading" on the dark screen after a death?" (verbatim in Last agent turn)

## 3. Intent

The rehearsals work again on `main`'s code, the slowed clock is checked too, and the pace has a test for a still clock. Since then also: they can be played faster than one container manages, without anything playing them by itself.

And now: to know why the screen stayed black after a death. Asked as a question; no fix has been asked for yet.

## 4. Decisions

- **A frame of the same time as the last is drawn and left out of the spacings**, over "a median refresh of 0 means unknown": the median takes about 8 frames to reach 0, and `stage.shoot` waits exactly 8.
- **A rehearsed page's display goes by its clock** (one refresh loop in `pageOnClock`, which hands frames out once the clock has gone on by `REFRESH_MS`, or on every real refresh while it stands still), over having `page.drawn` also wait for the clock: one late refresh broke that. This is the slowed-clock half. On a fast GPU the pace drew 1 refresh in 11 at `SLOWLY`, and `drawn(4)` could return with nothing drawn.
- **The PR title is `test(vova):`**, which publishes nothing at merge, because no live page needs to change. The branch's commits say `fix(vova):`, which the squash discards.
- **The rehearsals have a workflow of their own**, over an input on `vet.yml`, whose concurrency group would let a vet run and the rehearsals cancel each other. Runs started one after another go on side by side.
- **A rehearsal waits by frames and the game's own time, never by the machine's clock** (`playedFor` in `lib/rehearsal-cues.ts`, `page.drawn` in `rehearse-pack.ts`): with no GPU a frame takes seconds, a key is read once a frame, and a game goes on by a tenth of a second a frame at most.
- **`arcade` stays slowed but for the watcher's second opening**: at full speed a page that takes over ten seconds a frame loses its connection, and is never told of what ended meanwhile.
- **GitHub over Vast:** the repository is public, so its runners cost nothing and need no key, and headless Chrome gave black frames on this repository's earlier Vast trial.
- **"Refresh"** in the code's prose is one turn of the page's display; **"frame"** is one callback of `requestAnimationFrame`. The cube page runs two loops (the scene's and the map's), so `window.drawn` goes up by two a refresh. That is older than #306 and was left alone.
- **The late room**, the live bug: in `src/cube/pages/cube/scene/view/ui/cube-scene.ts` on `main`, `upload` sets `built` with no check that a build begun later has not already been drawn, and `rebuild` asks for nothing while `building.key` is the wanted room's. So a build that ends late leaves the wrong room in `built` for good. A death's clock (`play/reach/ui/walk-death.ts`) runs only while the room of the death is in the mesh, so the dark never lifts, and the death is never acknowledged to the server (read from the code, not tested: it would play again after a refresh). There since #270.
- **The fix tried is a count of builds begun**, a build being dropped when one begun after it is already drawn, over the guard `portal-view.ts` has (`if (building !== key) return;`): that one also drops a build that is merely no longer wanted, so an eye crossing rooms faster than they build would be shown none.
- **It goes in a PR of its own, off `main`, titled `fix(vova):`**, since PR 345 is `test(vova):`, which publishes nothing.
- **"Loading" in the dark after a death** is a separate improvement put in the same question: `play/canvas/ui/veil.tsx` shows the word only while the page first loads, though coming back from a death makes a new renderer and compiles its shaders again.

## 5. Errors and dead ends

- `3d910433d` (`drawn` waiting on the clock) did not hold and was taken back in `e0b2492aa`.
- `e0b2492aa` hung at rate 0 when the clock stopped between two frames; fixed in `794de77b0`, with a test.
- This container has no GPU, so frame skipping on a slowed clock shows only against a simulated fast one. The probe that did it was a throwaway and is not on the branch; `rehearsal-clock.test.ts` covers the same rates.
- The PR's first text said every counted frame is the cube's, which is wrong for the reason in § 4. Corrected in the PR body, the squash proposal and the docstring.
- `cube` ran into the 40-minute limit of the container's own queue script at its 35th shot, with no error. The workflow allows 90 minutes.
- `arcade` passed once with no game played, its keys held for less than a frame: the shots showed the "HOW TO PLAY" card. It now fails if no move is told of. A pass is worth its shots.
- With the game played, the player has a score, and the machine asks about it before it lets them go. A second E leaves that unanswered.
- The first control run of the late-room probe proved nothing, its timing having fallen otherwise. The probe now holds the far floor's shaders until 5 s after the death, so both runs get the same order.
- A plain death with no portal in it (`probe-rise.ts --owns 13`) came back by itself, after about 80 s on this container's software graphics.
- A copy of `main` in a worktree needs a `pnpm install` of its own: Turbopack refuses a symlinked `node_modules`.

## 6. State

- Branch `claude/cube-pace-stopped-clock-i9b5kx`, everything pushed; nothing under `src/` has changed since `b88ab8d16`. The pace and the rehearsal's clock are as of `d8c90f055`.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/345, no plan file, no issue. **It conflicts with `main`**, which is `/finalize`'s Step 2 to settle. Squash proposal posted and tracked beside this file.
- `/five-percent` posted three optional proposals there (review 6536924414), all unanswered and the operator's to answer.
- On GitHub, https://github.com/vzakharov/vovazakharov.com/actions/runs/52404729626 played all nine: seven passed, `arcade` and `pack` failed. Replayed with their repairs: `pack` passed in run 52410015105, `arcade` in 52420301311, and its shots show a real game. `score`, which now shares `playedFor` with `arcade`, passed again in 52416975002 (where `arcade` is red for a cause fixed since). So all nine have played to their ends, their shots looked at.
- Unit tests of both changed modules: 23 pass. `./scripts/vet.sh` has not run; it is `/finalize`'s.
- The late room, one probe run of both on `main` at 82053d054: without the guard, "THE DARK STAYED" for the 40 s watched, the eye in 20/20/26 and the room drawn 13/2115/944; with it, the death played out and the player woke in 1/0/0. An earlier run without the guard went dark for good with nothing held back.
- The fix is on no branch and in no PR. It lies, with the probes, in `late-room-experiment.patch` beside this file.
- Nothing is running. Estimate: 5 h senior graphics-programmer and 3 h middle developer, this session's whole. The late-room PR, if asked for, is a job of its own and not in it.

## 7. Pointers

- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace and its cases for a still clock.
- `src/cube-backend/scripts/lib/rehearsal-clock.ts` and `rehearsal-clock.test.ts` — the rehearsed page's display.
- `src/cube-backend/scripts/lib/rehearsal-stage.ts` — `SLOWED`, `SLOWLY`, `shoot`.
- `.github/workflows/rehearsals.yml` — play some or all on GitHub: `gh api repos/vzakharov/vovazakharov.com/actions/workflows/rehearsals.yml/dispatches -X POST -f ref=<branch> -f 'inputs[only]=drawing, pack'`.
- Play one here: `pnpm rehearse:<name>`, one at a time, 15 minutes to an hour each. Edit nothing under `src/` meanwhile, since the dev server reloads the page mid-scene. Shots land in `tmp/cube/`.
- `late-room-experiment.patch` — against `main` at 82053d054, a throwaway: this branch's three changes that rehearsals need, the guard in `cube-scene.ts` (with `window.unguarded`, `builtRoom` and `eyeRoom`, which are the probe's and must not ship), `probe-jam.ts` (the late room, both ways) and `probe-rise.ts` (a plain death). To play it: a worktree of `main` with its own `pnpm install --frozen-lockfile`, `git apply` there, then `scripts/in-site.sh vova tsx src/cube-backend/scripts/probe-jam.ts --late 200 --out <dir>`, about 5 minutes.
- This session: https://claude.ai/code/session_01DaohkDjgoDSZGpbKustMiJ

## 8. Next step

In line with "is this why, after death, I just saw a black screen until refresh?", which has its answer:

Wait for the operator. The open question is theirs: "Want me to open a draft PR with the late-room fix, plus "Loading" on the dark screen after a death?"

- **On a yes**: a branch of its own off `main`, through `/go` § "Planless entry", the PR titled `fix(vova):`. The guard goes in without the probe's `window` switches, and the probe is played both ways again on the finished code.
- Whether they had just gone through a portal, and whether the death played again after the refresh, would tell if this is what they saw. If neither, the slow and wordless reload after a death is the likelier cause.

Still theirs from before: `/finalize` on PR 345, and the three proposals there.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Probably not: a real browser's clock never stands still, so that bug can't reach you. But a black screen that only a refresh fixes sounds like a real one, so I'm reading what happens after a death.

Two suspects: the dark over the page not lifting after a death, or the next walk never drawing its first frame. I'm reading both.

The frozen clock is ruled out, so I'm reading the version that's live now, which has moved on since this branch was cut.

The player with rooms in the public ledger wakes on floors 10, 13 or 14, which no rehearsal tries. I'm running the live code's "where do they come back" step on those rooms.

The waking spot computes fine for that player's rooms, so I'm replaying a whole death on the live version, through to waking, with the page's errors logged. No existing rehearsal goes that far.

Still on the black screen: a full death on the live version is replaying now, and I'm checking whether it ever wakes.

The replay never got in: the page didn't connect in time, which looks like my throwaway copy rather than the game. Checking that the copy serves the page at all.

My copy borrowed the main checkout's packages through a link, and Next refuses those. Giving it its own, then replaying.

A plain death comes back fine: long and wordless, but the dark lifts. Next I'm staging the nastier case, being told you're dead just after you've gone through a portal.

Reproduced: the screen went dark and stayed dark, with the page happily drawing 60 frames a second behind it. Now the same run with the suspected fix in, to be sure that's the cause.

The dark run is the very picture you described. Now the control: same death, same moment, with a build that finishes late forbidden from replacing a newer one.

The control run fell over on my own script (it poked at the GPU on a blank page). Fixing that and going again.

That nails it: the eye is back on floor 20, where you died, while the page holds floor 13's room and never asks again. Now the same thing with the fix.

No, not the frozen clock. It's a separate bug on the live site: **if you die just after running through a portal, the game can end up holding the wrong room, and then it waits in the dark forever.**

- **The race:** you run through a portal, so the page starts building the room on the other side. Then word arrives that you were caught on the near side, so it goes back to show your death there. If the far room finishes late, it replaces the room you're dying in.
- **The deadlock:** the death only plays while its own room is on screen. The page thinks it has already built that room, so it never builds it again. Death is waiting for the room, and the room is waiting for nobody. A refresh starts everything from scratch.

I staged this on a copy of the live version, holding back the far room so it always finished late:

| | Result |
|---|---|
| As it is live | Black for the full 40 seconds I watched, still holding the far room |
| With a small fix | The death played out and I woke up on the shore |

It also went black once without my holding anything back. The fix is a few lines: a room that finishes late may not replace a newer one.

I can't prove this is what hit you. Two things would point to it: you had just gone through a portal, and the same death played again after the refresh.

If neither fits, you may have refreshed during a slow reload. After any death the game reloads its graphics behind a plain black screen, without the "Loading" it shows when you first open the page. An ordinary death did recover in my test, but the screen gave no sign that anything was happening. Showing "Loading" there would be a sensible addition.

Nothing in the repo has changed yet. This would be its own PR, because merging it updates the live site, while the rehearsal PR deliberately doesn't.

Want me to open a draft PR with the late-room fix, plus "Loading" on the dark screen after a death?

Everything uncommitted is my own experiment in the throwaway copy: test switches and two probe scripts, none of it fit to commit. I've saved it aside, so I'll put the copy back as it was.

There was nothing to commit. The uncommitted files were my experiment in the throwaway copy of the live site: test switches, two probe scripts and a rough version of the fix. I saved them outside the repo and put the copy back as it was. The branch behind [the rehearsal PR](https://github.com/vzakharov/vovazakharov.com/pull/345) is clean and fully pushed.

The black screen isn't the frozen clock. If you die just after running through a portal, a room that finishes building late can replace the one you're dying in, and the game then waits in the dark until you refresh. I reproduced that on a copy of the live version, and with the rough fix the same death played through to waking up.

Two things would tell me whether that's what hit you: had you just gone through a portal, and did the same death play again after the refresh?

The fix would be its own PR, because merging it updates the live site.

Want me to open a draft PR with the late-room fix, plus "Loading" on the dark screen after a death?
```
