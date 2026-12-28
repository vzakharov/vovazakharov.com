# Relay 2 — the cube's heat, after main came in

Parked: the keepalive's last wake asked for it. No successor was started.
`relay-1.md` beside this file is the session before.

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

**Agent**, on the vet run ending: every GitHub job passed, the estimate being
the one failure. Next are the readings and the resolution decision. (verbatim in
Last agent turn)

No operator message followed.

## Intent

Make the cube (`/cube` on vovazakharov.com) use markedly less power: the
operator's Mac gets hot, its fans spin up, its battery drains. Right now they
want to try the branch, with main in it, on preview2 from their own machine.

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
- **Left for the operator, unchanged from relay 1:** any drop in resolution
  indoors, which would overturn the board's "Deeper floors are always sharp".

Terms: **covered** — a screen is over the whole walk, so nothing of it is drawn;
**pace**, **stride** and **the meter** as relay 1 defines them.

## Errors and dead ends

- The container has no real GPU. On SwiftShader at 320×200, floor 5, the meter
  read 4 fps walking, 0 under the menu, 4 after Continue; a window resize under
  the menu left the canvas as it was; the world's socket, mocked, was pinged 3
  times in about 23 s of menu. None of it says anything of heat or of 120 Hz.
- `cube-scene.ts` stands at exactly 400 lines, the repo's limit: the next line
  added there has to come with a split.
- `python3 .claude/costs/oriented.py` says the price table
  (`.claude/costs/prices.json`) has no rates for this session's model, so the
  ledger could not price it. Not raised with the operator, and not fixed.

## State

- Branch `claude/cube-frame-pacing-zcrnf0`, pushed; last commit before this
  summary `fc2b54968`. It contains `origin/main` as of `66c1e6c90`; the
  pre-merge tip was `f018be9d5`.
- The merge is `52d58ef40` with the conflicts as git left them; their resolution
  is `3d814b14f`, which is the one to review.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/306, base `main`,
  titled `perf(vova): draw the cube at 60 frames a second, none under its menu`.
  Its description, QA checklist and squash proposal match the merged code.
- Live on slot 2, https://preview2.vovazakharov.com/cube, built from
  `3d814b14f`; the commit after it is documentation only. A visible change
  pushed later is republished to slot 2 unasked, per `/preview`.
- Vet on `3d814b14f`: every GitHub job passed
  (https://github.com/vzakharov/vovazakharov.com/actions/runs/52217985752); the
  run counts as failed on the missing estimate alone, and that gate passes now.
  `/finalize` runs the whole again.
- The review board still shows the diff from before the merge.
- On the PR, two optional `/five-percent` proposals wait for the operator. The
  second argues for `offering()` in place of the `paused` hook, which no longer
  exists; behind the sale and account dialogs the scene is still drawn. No
  session answers or resolves them unasked.
- No plan file, and nothing running: the dev server and the keepalive watcher
  are stopped.
- Estimate, this session's share: 1.5 h senior gameplay-programmer — main moved
  the world's connection, sound and hunting onto the frame loop the branch stops
  under the menu, and joining the two takes someone who knows both; 0.5 h middle
  qa — a pause, resize and resume pass in a browser with the world's socket
  mocked. Relay 1's session: 5 h senior graphics-programmer.

### Watches

https://claude.ai/artifact/W5fpsAEFauWpHEv134myAQ

## Pointers

- `src/cube/pages/cube/ui/covered.ts` — what "covered" means and who may say it.
- `src/cube/pages/cube/ui/cube-start.tsx` — where the menu covers the walk.
- `src/cube/pages/cube/ui/cube-scene.ts` — the loop: `tick` asks the pace,
  `render` stops at `isCovered`.
- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace.
- `src/cube/pages/cube/ui/quality.ts` — `keyedQuality`, where a step-down of
  resolution would start.
- To see the cube without a GPU: relay 1's Pointers give the Chromium flags;
  Playwright's `page.routeWebSocket` stands in for the world, answering `ping`
  with `pong`.
- This session: https://claude.ai/code/session_01MZoAKEZQWYj85vzfZkKsbZ
- The one before: https://claude.ai/code/session_01MZoAKDKiDNK417Wz7ux6a2,
  archived.

## Next step

Wait for the operator, who is to try https://preview2.vovazakharov.com/cube:
"let's sync with main and ship to preview2 to test" is done. Three things were
asked and stand open: the meter's readings from their Mac, whether the fans
settle under the menu, and whether resolution may drop by itself indoors. A yes
to the last is a change, handled directly as continued work through `/go` §
"Planless entry".

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The vet run has finished, and every GitHub job passed, `source` included. Its only failure was the missing hour estimate, which I've since recorded, and that check passes on its own now. The full run still gets repeated before a merge.

Nothing else is running. Next up are your meter readings from https://preview2.vovazakharov.com/cube and your call on letting the resolution drop.
```
