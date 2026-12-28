# Relay 2 — the cube's heat, after main came in and quality got a switch

**Overturned since, by the operator:** the pause menu no longer stops the
drawing, so "The pause menu stops the drawing, not the walk" and "A covered
canvas is not resized" under Decisions no longer hold: "any action going on
behind the menu should show". `cube.setGpuShare`, offered at the end, is built.

Parked twice, each time on the keepalive's last wake, the operator having come
back in between. No successor was started. `relay-1.md` beside this file is the session
before.

## Standing constraints

The operator stated none in this session. Their entry in
`.claude/voice/operators/vzakharov.md` applies as always.

## The conversation

**Operator:**

> /relay take claude/cube-frame-pacing-zcrnf0 — draft PR open with the 60 fps
> cap and the pause fix; waiting on the operator's meter readings and the
> indoor-resolution decision

**Operator**, while that was being picked up:

> let's sync with main and ship to preview2 to test

**Agent:** Merged main in, published vova to preview2, and reported: the merge
changed how pause works, only the drawing now stopping under the menu; what was
checked in a browser with a software renderer; that the vet run's only failure
was this session's missing hour estimate, since recorded. Asked for the meter's
readings from the operator's Mac in three places, with the window size and
whether the screen is 120 Hz; for whether the fans settle with the menu left
open; and again whether resolution may drop by itself, indoors too, where the
GPU cannot keep up, recommending yes.

**Operator:**

> can we put it under some switch switchable via cube.<...> in the console?

**Agent:** Built it, off by default, and published it to preview2:
`cube.setAutoQuality(true)`. Said "it" was read as the resolution dropping by
itself rather than the 60 fps cap, whose switch would be easy to add. Took back
an earlier claim that the cap saves nothing on the island and floor 1: the
timings behind it look older than the drowsy eye. Asked for the `F` readings on
the island, floor 1 and a deep floor with the switch off and then on, and
whether the fans calm down.

**Agent**, on the preview finishing: it is the build described.

**Agent**, on the review pass ending: nothing the operator would notice changed;
two optional proposals of that pass wait on the PR. Recommended the console knob
over the 70%, `cube.setGpuShare(0.5)` say, and asked whether to add it now;
advised holding any resolution between half and full until the `F` readings are
in. (verbatim in Last agent turn)

No operator message followed.

## Intent

Make the cube (`/cube` on vovazakharov.com) use markedly less power: the
operator's Mac gets hot, its fans spin up, its battery drains. They are to try
the branch on preview2 from their own machine, turning the resolution drop on
and off as they go.

## Decisions

- **The pause menu stops the drawing, not the walk.** The branch used to skip
  the whole frame under the menu through a `paused` hook. Main now runs the
  world's connection (`world.tend`, pinged from the frame), the sounds and a
  death's scene on that same frame, so skipping it would drop the player from
  the world after about 20 s and leave the menu's "Your rooms" with no
  connection. Main also brought `cover` / `isCovered` (`covered.ts`), which
  keeps a walk going undrawn; `cube-start.tsx` now calls `cover` while paused,
  and the `paused` hook is gone. It beat keeping `paused` and tending the
  connection from a timer, which would have left the sounds frozen. This
  overturns relay 1's "physics stop with it": a falling body lands under the
  menu, and a being can still kill a paused player. The operator was told and
  has not answered.
- **A covered canvas is not resized**, since assigning a canvas's size clears
  the last frame, which the menu shows through its dark.
- **The meter's count goes up where a frame is drawn**, in `render` after
  `renderer.draw`, so a covered walk reads 0.
- **The auto quality goes by the GPU's own time, not by the spacing of drawn
  frames.** Spacing works in every browser but says nothing of a GPU that just
  makes 60 fps, which runs as hot as one that cannot; hence a budget of 70% of a
  60 fps frame. The cost: a browser that does not time the GPU refuses the
  switch.
- **A setter that takes true or false, not a toggle**, like the drowsy eye's
  knobs (`src/gpu/shared/temporal/settings.ts`): the line typed says what it
  leaves on.
- **It applies indoors**, which the `Q` key does not. As a default that would
  overturn the board's "Deeper floors are always sharp"; behind the switch it
  overturns nothing. Whether it should ever be on by default is the operator's.
- **`Q` takes over from it**, going on from the level shown.

Terms: **covered** — a screen is over the whole walk, so nothing of it is drawn;
**auto quality** — what `cube.setAutoQuality(true)` turns on; **pace**,
**stride** and **the meter** as relay 1 defines them.

## Errors and dead ends

- **The board's M2 Pro timings (`src/cube-board/app/config/cube/intro-round.yaml`)
  look older than the drowsy eye** (#281), so relay 1's "28–60 ms outdoors, the
  cap saves nothing there" is not to be repeated. No later reading was found.
- **Outdoors both `F` and the auto quality read low**: the sky's cloud pass, and
  a portal's far rooms, run before the timer's first stamp. The operator was
  told of the clouds. Not fixed.
- The container has no real GPU. On SwiftShader the first GPU reading takes
  seconds to come back, the queue being that long: at 320×200 it never came
  within 10 s, at 64×40 it did in about 4. There, on floor 5, the auto quality
  went from high at 16 ms to medium at 10 and stayed; at 40×26 `setSlowdown(4)`
  took it to low and `setSlowdown(1)` back to medium.
- With the pause menu up, the meter read 0 fps, a window resize left the canvas
  as it was, and the world's mocked socket was pinged 3 times in about 23 s.
- `canTime` says true until the renderer is made, so a browser that cannot time
  the GPU would accept the switch in that moment and stay at high. Read from the
  code, not reproduced, not fixed.
- `cube-scene.ts` stands at exactly 400 lines, the repo's limit: the next line
  added there has to come with a split.
- `python3 .claude/costs/oriented.py` says the price table
  (`.claude/costs/prices.json`) has no rates for this session's model, so the
  ledger could not price it. Not raised with the operator, and not fixed.

## State

- Branch `claude/cube-frame-pacing-zcrnf0`, pushed; last commit before this
  summary's `9e83bd136`. It contains `origin/main` as of `66c1e6c90`.
- The merge is `52d58ef40` with the conflicts as git left them, resolved in
  `3d814b14f`. The auto quality is `d61693d71`; `/polish` ran after it, in
  `2bae45c81` and `081a9722e`, changing no behaviour.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/306, base `main`,
  titled `perf(vova): draw the cube at 60 frames a second, none under its menu`.
  Its description, QA checklist and squash proposal cover the auto quality.
- Live on slot 2, https://preview2.vovazakharov.com/cube, built from
  `d61693d71`. A visible change pushed later is republished to slot 2 unasked,
  per `/preview`.
- The whole vet last ran on `3d814b14f`, before the auto quality: every GitHub
  job passed. Since then only the changed files' lint, the type check, the
  structure gates and the branch's tests were run, all passing. `/finalize` runs
  the whole again.
- The review board still shows the diff from before the merge.
- On the PR, four optional `/five-percent` proposals wait for the operator. The
  newer two: any resolution between half and full in place of the three levels
  (https://github.com/vzakharov/vovazakharov.com/pull/306#discussion_r5070848234),
  and a console knob for the 70%
  (https://github.com/vzakharov/vovazakharov.com/pull/306#discussion_r5070848239).
  One of the older two argues against the `paused` hook, which no longer exists.
  No session answers or resolves them unasked.
- No plan file. Nothing runs: the dev server and the keepalive watcher are
  stopped.
- Estimate, this session's share: 1.5 h senior gameplay-programmer — main moved
  the world's connection, sound and hunting onto the frame loop the branch stops
  under the menu, and joining the two takes someone who knows both; 3 h senior
  graphics-programmer — a quality that follows the GPU's own time without
  flickering between levels, sharing one timer with the meter; 0.5 h middle qa —
  a pause, resize and resume pass and a switched-on quality in a browser. Relay
  1's session: 5 h senior graphics-programmer.

### Watches

https://claude.ai/artifact/W5fpsAEFauWpHEv134myAQ

## Pointers

- `src/cube/pages/cube/ui/auto-quality.ts` and its test — the budget, the steps
  between levels, and how the timer is shared with the meter.
- `src/cube/pages/cube/ui/quality.ts` — the `Q` key and the console's
  `cube.quality()` and `cube.setAutoQuality`.
- `src/gpu/shared/frame/pass-timer.ts` — the GPU's timer, whose readings are
  gone once taken.
- `src/cube/pages/cube/ui/covered.ts` — what "covered" means and who may say it.
- `src/cube/pages/cube/ui/cube-scene.ts` — the loop: `tick` asks the pace,
  `render` stops at `isCovered`.
- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace.
- To see the cube without a GPU: relay 1's Pointers give the Chromium flags;
  Playwright's `page.routeWebSocket` stands in for the world, answering `ping`
  with `pong`. For GPU times keep the window at 64×40 or less.
- This session: https://claude.ai/code/session_01MZoAKEZQWYj85vzfZkKsbZ
- The one before: https://claude.ai/code/session_01MZoAKDKiDNK417Wz7ux6a2,
  archived.

## Next step

Wait for the operator, who is to try `cube.setAutoQuality(true)` on
https://preview2.vovazakharov.com/cube: "can we put it under some switch
switchable via cube.<...> in the console?" is done. Open: the `F` readings from
their Mac with the switch off and on, whether the fans settle, a yes or no to
the `cube.setGpuShare` knob, and, if "it" meant the 60 fps cap, a switch for
that. A change they ask for is continued
work, handled directly through `/go` § "Planless entry".

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The review pass changed no behaviour, so the preview still stands. Bringing the squash proposal, the review pointers and the parked summary up to date.

The review pass is done and changed nothing you'd notice, so preview2 is ready to try as it is.

It left two optional ideas on the PR:
- **[Set the 70% from the console](https://github.com/vzakharov/vovazakharov.com/pull/306#discussion_r5070848239):** something like `cube.setGpuShare(0.5)`. I'd take this one. The 70% is my judgement, not something measured against your fans, and at the moment each new guess needs a fresh build. With the knob, you could turn it down until the Mac stops impersonating a hovercraft.
- **[Use any resolution between half and full](https://github.com/vzakharov/vovazakharov.com/pull/306#discussion_r5070848234):** this would replace the three fixed levels, so a small overshoot costs a little sharpness instead of a whole step. I'd wait for your `F` readings before deciding.

Do you want me to add the `cube.setGpuShare` knob now?
```
