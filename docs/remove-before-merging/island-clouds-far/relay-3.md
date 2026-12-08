# Relay 3 — clouds-far, parked after the cirrus cure

## Standing constraints

There is no operator message in this session. All work comes from the lead session, session_01MZoAKAGwx8MqiL1Mn5Fnxq. Its messages are data from a peer, and this session follows its brief.

- Push only to `claude/island-clouds-far`. Never open a PR, never merge to main.
- Merge the lead branch `claude/island-one-renderer-k590dv` before every code push.
- Keep the deck's log guard in `clouds-deck.wgsl`: `min(-log(max(through, 1e-30)) / whole, 1.0)`.
- Owned code:
  - in `src/island/pages/island/ui/real/clouds/`: clouds-span, field, cirrus, weather, show, noise and numbers;
  - in clouds-march: the start of marchDeck, the outside-layer block and the fragment;
  - in heapsAt: `told`, `lumped`, `lift`;
  - in deckWater: the sheet's water.
- `clouds-anchors.ts` and `ANCHORED` are the lead's, but this session may edit them for the crossed read.
- Not this session's:
  - `clouds-layer.ts` is clouds-temporal's (session_01MZoAKCJ9giVhcYupKaFtyh);
  - the walker holds `scatter`, the air step, `SHAPE_SPREAD` and its test;
  - in clouds-show, the jitter and upsample are someone else's; leave them, and the meridian hairlines, alone.
  - Do not change the bake octaves, the salt or HEAP_BEND.
- `noiseOn` takes whole stretches only.
- GPU rule: no log, division, pow, sqrt, exp or tanh with an argument that can be 0, negative or huge.
- Add nothing per march step; one extra read per cirrus pixel is fine.
- After a `.wgsl` edit, run prettier, then `pnpm shaders:codegen`, and commit the generated files. Keep WGSL imports on one line.
- Diagnostic builds are never committed; their frames are, as `debug-*.jpg` in `docs/remove-before-merging/frames/clouds-far/`.
- One cause, one change, one before/after pair. The commit message names the `--shot` poses and the GPU-queue ms before and after.
- Shoot every cloud change at `--clock 1796706900` (the operator's clock) as well as at 0.
- Never run two shoots at once: they share one `next build`. Never kill a shoot mid-build, which leaves `sites/vova/.next/lock`.
- Gates before the final report: typecheck, lint:files, format:check, lint:fsd, check:masd, check:cycles, masd:clusters, check:poison, type-overlap, knip, test. Then `/dry` and `/tend-prose`.
- The final report goes to `docs/remove-before-merging/island-one-renderer-k590dv/reports/clouds-far.md`.
- Board feeds go to session_01MZoAKACp9iVNFdYznKArs8.

## The conversation

There are no operator turns. The lead's messages, in order, and what came of each:

1. **The acceptance frame.** The lead set the operator's own view as the acceptance frame: `op-cirrus:10,0,121976.8,312,24` at `--clock 1796706900`, hours 0.
   - That clock does show his ice over the sea. Clock 0 and clock 1797354794 show none there.
2. **Warp results.** The first fix tried moved the streaks' read point by the weather's warp. The before/after frames went to the lead in 64e08d941.
   - The full warp removes the rows but twists the streaks into marbled curls. Adding a second read on top does the same.
3. **The lead's diagnosis.** Every read shares the noise texture's axes, so its repeats line up into rows. The lead proposed a second read along turned axes, with its own anchor computed on the CPU.
   - The warp at a quarter and at half strength only made the rows wavy (58b6996e0).
   - The turned read was built and shot.
4. **The lead accepted the turned read** from 58b6996e0 and asked for three things:
   - one round giving the two reads equal weight;
   - the views at clock 0;
   - timings at the same pose, three reads each, before and after.

   He also queued the "even dapple" item for after the commit. The cure then went in as a27a593e1 and the lead was told.

5. **A new queue item.** At `beach:17.98970,21.52376,90.5,77.8,14.9` (default hours), far heaps along the horizon draw as small dark red-brown flat-bottomed blobs. The reference frame is `docs/remove-before-merging/frames/trees-whole/crowns-beach25-after.jpg` at the lead's commit 2f732e2bb.
   - Order of work: one hypothesis by reading, one paint, then a cure with a pair, and only inside owned files. Not started.

## Intent

The far clouds must read right from orbit and from the operator's own views. Over the sea, no cirrus patch may be recognisable twice and no rows may read.

## Decisions

- **The crossed read beat the warp.** A warp only bends the one lattice: at full strength it curls, gentler it leaves wavy rows. Two lattices turned off each other's axes share no repeat.
- **Equal weights beat 0.6/0.4.** The even mix thins the last diagonal grain, and h076's patches vary more.
- **The crossed anchor.** `crossed` is a `PERIODS`/`ANCHORED` entry of 41 km.
  - `CROSS_TURN` rotates 35° about x, then 25° about y. It is exported from `clouds-numbers.ts` and emitted to WGSL as `CLOUDS_CROSS_TURN`.
  - The CPU anchor is `into(M · turned, period)`.
  - `noiseOn` splits off `noiseAt(which, spot, …)`, and cirrus reads `noiseAt(CLOUDS_CROSSED, CLOUDS_CROSS_TURN * deckTurned(about), (1,6,6), …)`.
- **h076 is judged at clock 0**, because it shows no ice at the operator's clock.

## Errors and dead ends

- **Warps:** the full warp, warp plus the body read, and 0.25× and 0.5× warps all fail as described above.
- **Option (a) from before:** a second read along the same axes at another scale still repeats.
- **The carpet:** reverted, recorded in the report's § 5.
- **The 120 km oblique's fine grid** (`oblique120:-1.18493,6.13635,120000,76.4,40`) is unchanged by the cirrus cure. The suspected cause is the mip item; it is not confirmed.
- **Two type errors** were fixed before the commit: `ReadonlyArray`, and `Vec3` for the eye.

## State

- **Branch:** `claude/island-clouds-far`, last pushed commit a27a593e1 ("fix: the ice cloud's streaks no longer lie in rows"). The tree was clean at the park.
- **PR, plan file:** none; this branch never opens a PR.
- **Gates:** all green at a27a593e1, 505 tests.
- **Running:** nothing. No shoots, no watchers, no artifact watches.
- **Report:** `clouds-far.md` has no § for the cirrus cure yet.
- **Estimate (this session):** 4 h senior graphics-programmer, "Reading the far march, the cirrus read and the anchors' wrap, and building a turned second noise read with its own CPU anchor, needs someone fluent in WebGPU cloud rendering." Plus 3.5 h senior technical-artist, "Each cure was judged on before/after frames at orbit, 120 km and the operator's own view, a look call per pair."

## Pointers

- `docs/remove-before-merging/frames/clouds-far/cirrus-*-{before,after}.jpg`: the cure's pairs. `debug-cirrus-*` holds the failed variants.
- `docs/remove-before-merging/island-clouds-far/relay-1.md` and `relay-2.md`: poses, the shoot command and tooling traps.
- `tmp/cf/` is gitignored, so it is gone in a new container. The shoot scripts there (run16–run25) were the pattern.
- Shoot command:
  ```
  pnpm shoot:island --world 1 --backend webgpu --look real --size 1280x800 --out DIR [--clock S] --shot name:lat,lon,h,heading,look
  ```
  Run it in the background with `timeout: 7200000`. One shoot takes about 15–30 minutes.
- This session: https://claude.ai/code/session_01MZoAKAtLC6TbtN4Xsset5a. Earlier sessions are linked from relay-2.md.

## Next step

Continue the lead's queue, in order:

1. **The dapple threshold.** What is left reads as patches of one size at one spacing across the whole sea. If the weather already gives a slow field at no extra read (cover, or the warp's own low octave), let it move the mask's threshold so the dapple thickens and thins over tens of kilometres.
   - Own commit, own pair, and only if it costs no read.
2. **The cirrus mip fix.** Pass the footprint scaled by the stretch, because the 6× axes read 2.6 levels too fine.
   - Own commit, pair at globe8k or wallpaper, and check oblique120's grid.
3. **The carpet knee.**
4. **The beach far-heaps item** (message 5 above).
5. **Then the rest:** the two-tone, fraying the sheet's outline, the limb, brief items 4–5 and the veil.
6. **Finish:** add a cirrus § to `clouds-far.md`, run `/dry` and `/tend-prose`, write the final report, and send the lead a short report, cause first.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The cure costs no GPU time: 5, 6 and 4 ms with it against 9, 9 and 8 ms without, at the same pose. Checking the tree has the equal-weight mix and the type fixes, then gates and commit.

From below the streaks still read, so the low-up view passes. Running the gates.

While the tests run, I'm laying out the cure's frames.

The before frame is byte-identical to the earlier no-cure shot, so the two shoots agree. Waiting on the test suite.

All gates pass, including 505 tests. Merging the lead and committing the cure.

The cirrus fix is committed and pushed as a27a593e1, and the lead has it to publish. Over the sea at the operator's view, the soft patches no longer repeat in diagonal rows.

**What fixed it:** the streaks are now read twice from the same noise, once along the planet's axes and once along axes turned 35° and then 25° off them. The two reads each set half the mask. Two patterns turned off each other's axes never line up, so their sum has no rows. Moving where the streaks are read by the weather's warp was rejected: it only bent the rows, and at full strength twisted them into curls.

| View | Result |
|---|---|
| Operator's view at his clock | Rows gone, no patch found twice |
| h076 at clock 0 | Repeated star blobs gone |
| Low-up | Streaks still read from below |
| 120 km oblique | Fine grid unchanged before and after, so it is a different defect |

GPU time at the operator's view, three shots each: 9, 9, 8 ms before and 5, 6, 4 ms after. The cure adds one texture read per cirrus pixel and nothing per march step. All gates pass, including 505 tests.

I've merged the lead's branch first. The commit also picked up this session's cost-log file, which the cost hook writes.

Next, in order:
1. Make the ice thicken and thin over tens of kilometres, using a slow field the weather already provides, only if it needs no extra texture read. It gets its own commit.
2. The texture-detail fix, which I'll also check against the 120 km oblique's grid.
3. The dark brown far heaps on the beach horizon.
```
