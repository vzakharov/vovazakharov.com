# Relay 1 — the cube's heat

Parked: the keepalive's last wake asked for it. No successor was started.

## Standing constraints

The operator stated none in this session. Their entry in
`.claude/voice/operators/vzakharov.md` applies as always.

## The conversation

**Operator:**

> the cube is such a hog: my mac is turning literally hot to touch while I'm
> playing, the fans go wild (I'm using Macs Fan Control), and the battery drains
> like crazy. Let's try and fix this.

**Agent:** Routed through `/task` to a planless `/go`. Found three causes, fixed
the two that cost nothing to look at, and opened draft PR #306: the cube now
draws 60 frames a second on any display and none while its menu is up. Said
plainly that this does not touch the third cause — the price of a pixel — and
that where the GPU is already slower than the display the cap saves nothing. Put
two questions to the operator: (1) the F-meter's readings on their Mac in three
places — awake on the island, inside floor 1, on a deep floor — with the window
size and whether the screen is 120 Hz; (2) whether resolution may drop indoors,
by an automatic step-down when the GPU cannot hold 60, which would overturn the
board's recorded "Deeper floors are always sharp". Also offered to merge the two
median helpers if they prefer one. (verbatim in Last agent turn)

No operator message followed. Every later turn was a hook, a subagent's
hand-back or a task notification.

## Intent

Make the cube (`/cube` on vovazakharov.com, `src/cube/`) use markedly less
power: the Mac gets hot, the fans spin up, the battery drains. Nothing was ruled
out.

## Decisions

- **A cap at 60 frames a second, by whole refreshes of the display** —
  `strideOf` picks how many animation frames to pass over, so a 120 Hz screen
  draws every second one. It beat a cap by elapsed time, which draws on
  whichever frame happens to fall past the deadline and judders. The refresh is
  the median spacing of the last 15 animation frames, so one late frame does not
  move the stride.
- **No frames at all under the pause menu**, where the loop used to draw at full
  rate behind a 72%-black veil. Physics stop with it, so a body in mid-fall
  hangs. It beat drawing slowly under the menu, which keeps a cost for a picture
  nobody can see.
- **The F-meter counts the frames the loop drew**, not the animation frames the
  browser fired: with a pace in between, the two differ.
- **Not done, deliberately:** throttling when the window loses focus (it would
  throttle whenever the DevTools console is focused); pacing the island atlas's
  own loop (about 0.34 ms of JS a frame); merging `medianOf` in `pace.ts` with
  `src/scene/scripts/lib/median.ts` (different semantics on an empty list).
- **Left for the operator:** any drop in resolution. `keyedQuality` lets the Q
  key lower it only for frames that draw the outside; indoors is always full
  device pixels, and the board records that as a decision.

Terms: **stride** — how many animation frames pass per frame drawn; **pace** —
the object that says whether an animation frame is one to draw; **the meter** —
the frame-rate readout the F key shows.

## Errors and dead ends

- There is no real GPU in the container. Everything measured ran on SwiftShader:
  about 2.4 s a frame at 1280×800, and at 320×200 on floor 5 the meter read
  `scene 195.78 · mirrors 18.39 · resolve 0.00 · glow 3.31 · lens 3.36` ms — the
  scene pass is roughly 89% of a deep floor's frame. Those are proportions, not
  the operator's numbers, which is why question 1 was asked.
- The JS main thread is not the cost: a few milliseconds a frame.
- The board's own record (`src/cube-board/app/config/cube/intro-round.yaml:49`,
  an M2 Pro at 3570×2300 device pixels) puts the scene pass at 59.5 ms waking,
  43.8 at sea, 42.6 in floor 1's room, 28.2 close to the cube and 3.6 on
  floor 2. On those numbers the island and floor 1 are already below 60 frames a
  second, so the cap cuts nothing there.
- `pnpm type-overlap` failed on the first pushed commit: `CubeOptions` and
  walk's `Hooks` both declared `paused`. The polish pass gave it one home,
  `Pausable` (90bc81678).

## State

- Branch `claude/cube-frame-pacing-zcrnf0`, pushed, tree clean, head
  `7bc1feef5`. Six commits on `c7895912a` (main).
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/306, base `main`,
  titled `perf(vova): draw the cube at 60 frames a second, none under its menu`.
  A `perf(vova):` merge publishes vova alone.
- On the PR: the squash proposal, the review board's sticky comment, and a
  `/five-percent` review with two optional proposals — an automatic step-down of
  outdoor quality where 60 cannot be held, and stopping the loop on the existing
  `offering()` in place of the `paused` hook. They are the operator's: no session
  acts on, answers or resolves them unasked.
- No plan file. `/polish` and `/five-percent` both ran.
- Not run: `./scripts/vet.sh`, which is `/finalize`'s, and any test on a real
  GPU. Run and clean: `pnpm typecheck`, `pnpm type-overlap`, the pace tests
  (10 pass), prettier and eslint over the changed files.
- Nothing is running: the dev server and the keepalive watcher are stopped, and
  no keepalive is started for a parked session.
- Estimate, unsplit: 5 h senior graphics-programmer — finding where a frame's
  GPU time goes, then pacing a render loop to the display without judder.
- The muthur sync offer was made; do not make it again.

### Watches

https://claude.ai/artifact/W5fpsAEFauWpHEv134myAQ

## Pointers

- `src/gpu/shared/frame/pace.ts` and `pace.test.ts` — the pace.
- `src/cube/pages/cube/ui/cube-scene.ts` — the loop; its `tick` is where a frame
  is passed over.
- `src/cube/pages/cube/ui/cube-scene-contract.ts` — `Pausable`, `Counted`.
- `src/cube/pages/cube/ui/frame-rate.tsx` — the meter.
- `src/cube/pages/cube/ui/quality.ts` — `keyedQuality`, where an indoor
  step-down would start.
- `docs/remove-before-merging/review-focus.json` — the board's two focus items.
- To see the cube without a GPU: `pnpm dev vova`, then Playwright with
  `--enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader --use-angle=vulkan`
  on `http://localhost:3000/cube?cheated_to=5`, which skips the menu.
- This session: https://claude.ai/code/session_01MZoAKDKiDNK417Wz7ux6a2

## Next step

Wait for the operator. Their one request — "Let's try and fix this" — is
answered in part and two questions stand open: the meter's readings from their
Mac, and whether resolution may drop indoors. An answer to the second that says
yes is a change, handled directly as continued work through `/go` § "Planless
entry".

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Vova, the cube is hot because it never stops shading: it drew a frame on every refresh your display offers (120 a second on a ProMotion screen, against the 60 the game is aimed at), kept doing so under the pause menu, and every frame is full Retina resolution of very expensive pixels.

I went straight to the fix for the first two rather than planning it, since they change nothing about how the game looks. Say `plan` and I'll write one instead.

**What is on the branch** (draft PR [vzakharov/vovazakharov.com#306](https://github.com/vzakharov/vovazakharov.com/pull/306)):

- **60 frames a second, not 120.** On a 120 Hz screen the cube now draws every second refresh, which halves the GPU's work wherever it could keep up. On a 60 Hz screen nothing changes.
- **Nothing drawn under the pause menu.** The last frame stays behind the veil and Continue carries on from where you stood. This is also a behaviour change: a falling body now hangs in the air while the menu is up.
- **The `F` meter counts the cube's own frames**, so it reads 60 on your screen and 0 under the menu.

Checked here only on a software renderer: the walk draws, the menu takes the meter from 5 fps to 0, and the pacing logic has unit tests. I have not seen it on a real GPU, and the full vet run has not been done.

**What this does not fix.** The cap only cuts where the GPU had time to spare. By the M2 Pro numbers on your cube board, that is the deep floors (3.6 ms a frame) but not the island or floor 1 (28–60 ms), where the GPU is flat out at any frame rate. There the only cure is fewer or cheaper pixels. On a deep floor, 89% of a frame goes to the floor's own shader, not the mirrors or the glow.

Two things I need from you for that second half; neither blocks the PR:

1. **Numbers from your Mac.** Press `F` and send me the two lines it shows in three places: awake on the island, inside floor 1, and on a deep floor. Add the window size and whether the screen is 120 Hz.
2. **May resolution drop indoors?** The board records "deeper floors are always sharp", and `Q` only works outdoors. The real fix for heat is an automatic step-down of resolution whenever the GPU can't hold 60 with room to spare. I'd recommend it, but it overturns that decision, so it's yours.

The independent reviewer pass left two optional proposals on the PR: the automatic step-down above, and stopping the loop under the sale and account dialogs too. I also left a second small median helper in place rather than move the scripts' one into shared code; say if you'd rather have one.

Review board: https://claude.ai/artifact/W5fpsAEFauWpHEv134myAQ — comments sent to Claude from it will wake this session.

Separately: muthur is one commit ahead of the last sync (a fix to how the cache clock is read from transcripts, touching the cold-cache, keepalive, costs and merge-gate hooks). Want me to start a session to port it?
```
