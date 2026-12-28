# Relay 3 — the cube's heat, with the menu seen through again and the GPU's share on a knob

Parked on the keepalive's last wake, with no successor started. `relay-2.md`
beside this file is the session before, `relay-1.md` the one before that.

## Standing constraints

The operator stated none in this session. Their entry in
`.claude/voice/operators/vzakharov.md` applies as always.

## The conversation

**Operator:**

> /check-merge claude/cube-frame-pacing-zcrnf0
>
> also
>
> > While the menu is over the walk, nothing is drawn and the last frame stays on
> > screen.
>
> this has to be reverted: any action going on behind the menu should show. What
> can be done is
>
> setGpuShare suggestion -- yes; I also want one more time an explanation of
> what it does

The sentence "What can be done is" breaks off there in the original.

**Agent:** Said the sentence had broken off and asked for its end, then did what
did not depend on it. Reported: the scene moves behind the pause menu again, as
on `main`, so pausing no longer cools the Mac; guessed that the broken-off
sentence was about that, and recommended drawing 30 frames a second behind the
menu, asking how the sentence ended. Explained `cube.setGpuShare`: the most of
each frame's time the GPU may work, 0.7 allowing 11.7 ms of the 16.7 a 60 fps
frame lasts and 0.5 allowing 8.3; lower is cooler and softer; it only sets the
limit `cube.setAutoQuality(true)` follows. Gave the steps for finding the number
that calms the fans, and offered to make it the default. Reported main's one
commit merged without conflicts.

**Agent**, on the review pass ending: only comments changed; one optional
proposal waits on the PR, about displays like 100 Hz.

**Agent**, on the browser check ending: the sea shows through the menu and its
waves move between two shots.

**Agent**, on the vet run ending: it passed, `main` had not moved since, and the
PR waits, as a draft, on the operator's GPU share number and the end of "What
can be done is…". (verbatim in Last agent turn)

No operator message followed.

## Intent

Make the cube (`/cube` on vovazakharov.com) use markedly less power: the
operator's Mac gets hot, its fans spin up, its battery drains. What happens in
the world must stay visible under the pause menu; freezing it to save power is
ruled out. They are to find, on preview2 from their own machine, the GPU share
at which the fans settle.

## Decisions

- **The pause menu does not cover the walk.** This overturns relay 2's "The
  pause menu stops the drawing, not the walk" and "A covered canvas is not
  resized": `cube-start.tsx` and `covered.ts` are `main`'s again. `cover` stays
  for the screens that hide the walk from edge to edge, "Your rooms" and the
  jotter, and the meter reads 0 under those.
- **30 frames a second behind the menu is a suggestion, not built.** It beat
  half the resolution there, because a change of resolution restarts the drowsy
  eye outdoors each time the menu opens or closes.
- **The paced loop is `pacedLoop` in `src/gpu/shared/frame/pace.ts`.** Main's
  commit took `cube-scene.ts` past the 400-line limit, and the loop was the
  natural piece to move out. The scene now has 395 lines.
- **`cube.setGpuShare` only sets the share and turns nothing on**, so
  `cube.setAutoQuality` keeps its true or false. It takes a number over 0 and up
  to 1, and the value holds for the page's life. `cube.quality()` tells it as
  `gpuShare`.
- **The PR's title no longer promises "none under its menu"**; it is
  `perf(vova): hold the cube to about 60 fps on faster displays`.
- **The two console checks stay separate** (`typeof` for `setAutoQuality`, a zod
  schema for `setGpuShare`). `/dry` offered one helper for both; two callers did
  not seem to earn it. The operator was not asked.

Terms: **GPU share** — the most of a 60 fps frame's time the GPU may be busy
for while the auto quality is on; **auto quality**, **covered**, **pace** and
**the meter** as the earlier relays define them, except that the pause menu no
longer covers.

## Errors and dead ends

- **Seeing the cube in a screenshot needs the repo's own launcher.** Playwright
  gave a white canvas on `--use-angle=vulkan` and timed out on
  `--use-angle=swiftshader`. `launch(WEBGPU_FLAGS)` from
  `src/scene/scripts/lib/cdp.ts` shows it, run with `tsx`. At 200×130 the island
  takes about two minutes for three shots.
- **A source edit during such a check reloads the page**: one shot came out
  black while the review pass was editing. The repeat, with no edits, did not.
- The meter's text could not be read in that launcher's runs, so "about 60 fps
  under the menu" is not confirmed on a page seen to be drawing. The evidence is
  the moving waves.
- `cube.setGpuShare` was tried in a browser for good and bad values only. That a
  lower share brings the level down is shown by a unit test, not by a real GPU.
- `pacedLoop`'s `stop()` called from inside its own frame would not stop it,
  the next frame being asked for after the call returns. The loop it replaced
  had the same order. No caller was looked for.

## State

- Branch `claude/cube-frame-pacing-zcrnf0`, pushed; last commit before this
  summary's `fde049f99`. It contains `origin/main` as of `aa39e0840`, which was
  still its tip at 10:07 UTC on 28 December.
- The menu is `7aa142736`, the knob `c44f79931`; `/polish` ran after them, in
  `dd07f857b`, comments only.
- The whole vet passed on `dd07f857b`, with main merged in. Only notes under
  `docs/remove-before-merging/` have changed since.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/306, base `main`.
  Its title, description, QA checklist and squash proposal are up to date.
- Live on slot 2, https://preview2.vovazakharov.com/cube, built from
  `c44f79931`, which behaves as the head does. A visible change pushed later is
  republished to slot 2 unasked, per `/preview`.
- The review board still shows the diff from before main was first merged in.
- On the PR, optional `/five-percent` proposals wait for the operator. The
  newest counts the GPU share from the frame the display really gets, since a
  100 Hz display draws faster than 60
  (https://github.com/vzakharov/vovazakharov.com/pull/306#discussion_r5072094509).
  The one asking for the console knob is built. No session answers or resolves
  them unasked.
- No plan file. Nothing runs: the dev server and the keepalive watcher are
  stopped. This session watched no artifact.
- Estimate, this session's: 1 h senior graphics-programmer — the frame loop, the
  menu's cover and a budget that must not flicker between levels share one file,
  and undoing one without the others takes someone who knows them; 0.5 h middle
  qa — opening the menu over a moving walk and trying the knob's good and bad
  values in a browser is routine checking. The earlier sessions' are in their
  relays.

### Watches

https://claude.ai/artifact/W5fpsAEFauWpHEv134myAQ

## Pointers

- `src/cube/pages/cube/ui/auto-quality.ts` and its test — the share, the budget
  it makes, and the steps between levels.
- `src/cube/pages/cube/ui/quality.ts` — the `Q` key and the console's
  `cube.quality()`, `cube.setAutoQuality` and `cube.setGpuShare`.
- `src/gpu/shared/frame/pace.ts` and its test — the pace and `pacedLoop`; a
  slower rate behind the menu would start here, `createPace` taking a rate.
- `src/cube/pages/cube/ui/cube-start.tsx` — where the pause menu opens over the
  walk.
- This session: https://claude.ai/code/session_01MZoAKC2boCmwdveX5J7ii1
- The one before: https://claude.ai/code/session_01MZoAKEZQWYj85vzfZkKsbZ

## Next step

Wait for the operator. Their last message is answered but for its broken-off
sentence, "What can be done is": they were asked how it ends, with 30 frames a
second behind the menu offered as a guess. Also open: the share at which their
Mac's fans settle, which then becomes the default in place of 0.7, and whether
the cube's resolution may ever drop by itself without the console. A change they
ask for is continued work, handled directly through `/go` § "Planless entry";
landing it is `/finalize`.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The full vet run passed with the bent mazes merged in, and `main` hasn't moved since. [vzakharov/vovazakharov.com#306](https://github.com/vzakharov/vovazakharov.com/pull/306) is still a draft, waiting on your GPU share number and the end of "What can be done is…".
```
