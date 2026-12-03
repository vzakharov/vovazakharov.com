# The run log: pauses, revivals and where each session stood

Moved out of `docs/plans/island-one-renderer.in-progress.md` § "Steering, verbatim" to keep that file under the 400-line cap. The lead appends each check-in here; the plan keeps the operator's words and what the lead takes from them.

The sync runs in `session_01WLCYzyZjRkVPXxZLdt5R6E` (Opus, off `main`, lock
`muthur-sync-lock-f7dff8e2b049`) and reports to the lead when its PR opens and
when it merges. Every child was told at 20:10Z to push its nearest passing
state, report its head and its next step, and end its turn; none resumes until
the lead says `main` has the sync. The sync's PR is
vzakharov/vovazakharov.com#298.

A `send_message` at priority `next` did not stop a session in a long turn: the
operator paused each by hand. To stop a child, `interrupt_session` first, then
the message.

The sync landed on `main` as fd5a1233 at 20:37Z; the lead merged it (395b2350)
and told every child to merge `origin/main` and resume. It brings `/revive`: a
session whose cache went cold is rebuilt, in the same container, by the operator
typing `/clear` then `/revive` there. `claude/island-nature-outdoors` had never
been pushed when it paused: its pushes need the operator's word in its session.

Where each stopped (20:22Z), which is where each resumed from:

- **`claude/island-gpu-kit`** — 55e5aa07, WIP; typecheck and eslint pass, the
  other gates and the frame diff against `tmp/kit-before` have not run. In
  `gpu`: HDR and depth targets, `cover`, mips, bloom, pass timer, camera math
  (`@/gpu/shared/{frame,bloom,view}`), and the temporal resolve as
  `createTemporalResolve<D>(device, { unitMetres, skyMetres, consoleName })` in
  `src/gpu/shared/temporal`, no longer reading the cube's `SIGHT`. Next: the
  history weight as a parameter of that API, the cube passing its own; gates;
  re-shoot and diff.
- **`claude/island-nature-outdoors`** — no pause report; was mid-way through the
  sea-state move, fixing imports. Read the branch for its head.
- **`claude/island-real-renderer`** — 9f701b02, WIP, type-checks; `type-overlap`
  and `knip` not green. First tiles are on screen in `real`
  (`docs/remove-before-merging/frames/real-renderer/first-tile-10km.jpg`: lit
  land by height stops, flat sea, no sky). Next: the shared base types, then the
  plain look's full land colour in WGSL; both seam additions (several passes per
  layer, per-tile buffers) received and not built. It needs the kit's API above
  forwarded to it.
- **`claude/island-air-tables`** — ddffacca, clean, type-checks; 55 frames under
  `docs/remove-before-merging/frames/air-tables/`. Next: `/dry`, `/tend-prose`,
  the final report with its agreement against the cube's sky.
- **`claude/island-climate`** — 24af2974, WIP, type-checks; model, map script
  and first Earth maps, which came out too dry. Next: widen the tropical rain
  belt, sinking air west of heavy tropical rain, redraw, tests, gates.
- **`claude/island-board`** — idle and pushed. Next: merge the lead's branch
  (baseline cards at c8f7da56), add the air dome and the first-tile frame,
  publish.
- **Trees** have not started; their trigger (first tile on screen) has fired.

The account's limit stopped every session at 21:10Z. The operator revived each
with `/clear` and `/revive` around 22:55Z and gave each its word to go on; the
lead's own picture of the run is
`docs/remove-before-merging/island-one-renderer-k590dv/revive.md`. Since then:

- **`claude/island-nature-outdoors`** — on GitHub, b9ae9bf8, `main` merged in.
  Step 1 (air, sky, clouds in `src/nature/shared/{air,sky,outdoors,world}`,
  bf6bf66a and 7d90e37f) shot six frames pixel-identical to the reference. Step
  2 (sea state and wave field in `src/nature/shared/sea`, 55fe6846) is WIP with
  green gates and no frames yet. Next: step 2's frames, sand, the water's look.
- **`claude/island-climate`** — 609f17e6: the rain belt and monsoon fixes, and
  ten before/after map pairs under `docs/remove-before-merging/frames/climate/`.
  The lead looked at Earth's biome and rain maps at 23:20Z and they do not pass
  yet: hill rain speckles every desert and forest, and the subtropical deserts
  (Australia, the Sahara) are half green. Told to make both fixes — hill rain
  smoothed to the scale of ranges, the deserts dried directly — re-shoot the
  after set, then gates and report.
- **`claude/island-real-renderer`** — cleared and revived under its old session
  id, so `/revive` saw no predecessor; the lead committed its brief and their
  whole exchange as
  `docs/remove-before-merging/island-one-renderer-k590dv/brief-real-renderer.md`
  and told it to dump its own transcript by id. At 23:15Z it was on the land
  colour in WGSL (a shader compile error).
- **`claude/island-gpu-kit`** — at 23:07Z waiting on its re-shoot of the cube
  against `tmp/kit-before`; then `scalarWgsl` moves out of the shader barrel
  (the `node:vm` import the air tables reported), gates, `/dry`, `/tend-prose`,
  report.
- **`claude/island-gpu-kit`** (612327b5) and **`claude/island-air-tables`**
  (6ae1449e) resumed from the steps listed above.

At the 23:30Z check-in:

- **`claude/island-real-renderer`** — 29877bee: the land in `real` takes the
  plain look's full colour in WGSL. Both seam additions (several passes per
  layer, per-tile buffers) are written and type-check in its container, not yet
  pushed; it shoots to confirm nothing moved, then reports. Trees start on that
  report, branched from its head.
- **`claude/island-nature-outdoors`** — 8b9d52a4: the sand is in `nature`. Left:
  the water's look, frames, report.
- **`claude/island-gpu-kit`** — still c0874d3b, waiting on its re-shoot of the
  cube since 23:07Z; the lead asked it to look at the shoot.
- **`claude/island-climate`** — on the two fixes (hill rain, deserts).
- **`claude/island-board`** — 7e5e9076, version 7: the first-tile frame as
  three.js before / `real` after, and, on the operator's comment, the beauty
  zones as a 2×2 with rows inside. Merged into the lead branch at da5ec560
  (version 6); version 7 is to merge.

At the 23:55Z check-in:

- **`claude/island-gpu-kit`** — merged at d74c0ec9 from 57658778, archived.
- **`claude/island-real-renderer`** — c9b3f892: layers draw into any pass, and the tile-tenant seam is in. Published to preview slot 2 at the operator's ask. Next: merge the lead branch, present through the kit, and serve the world's ground through `TileLodge` (the trees session's ask, carried on its branch as one commit meanwhile).
- **`claude/island-trees`** — started 23:46Z from the renderer's c9b3f892, `session_01WLCYzxMpXsEPqwfD9YEGGg`. On step 1, instanced trees through the seam.
- **`claude/island-climate`** — 30263c9c, reported: hill rain smoothed to ranges, subtropics dried, Earth's map passes the lead's list. Merged into the lead branch at 0a42b1df. One more pass asked: East China and north India come out as desert, the Brazilian interior and the Great Plains too dry.
- **`claude/island-rivers`** — c380cc68: a first drainage map of world 1 on 10 km cells. Straight diagonals across flats, stepped widths, speck lakes; the session has the list. The operator, in that session, of the cruder first frame: "lol that's something worth pinning on the board" — asked for it to be committed.
- **`claude/island-board`** — version 9, merged at a55e450d. Sent: the rivers pair, the climate pairs, and a rewording of the first-tile card after the operator asked whether the `real` frame is the final look ("currently both 'before' versions look better") — it is the scaffold, and the card must say so.
- **The plan** lost its run log to this file, to come back under the 400-line cap.

At the 00:21Z check-in:

- **`claude/island-nature-outdoors`** — ef9a04c8, final report: a pure move, six cube eyes with no pixel differing. Merged at b5417381, gates green (2565 tests), archived. What it says breaks on a planet: `seaface` writes the cube's three targets and reads its wave maps at group 1; the shore is `length(xz)` from an origin; the sea is one flat plane with one swell course.
- **`claude/island-rivers`** — b2a6b14b, merged at d377c9fe: runoff from the climate's rain, a flood that wanders across flats, continuous widths, lakes that need inflow. Earth reads as Earth (Amazon, Congo, Nile, Mississippi basins; a dry Sahara, Arabia and Australia); world 1 has long trunks, and its central lakes are still a broken cluster. It stays on package 2: the build in a worker, then the carve.
- **`claude/island-trees`** — 8b1839a9: instanced trees stand in `real`. It cannot land before the renderer, whose two files its ground patch touches.
- **`claude/island-real-renderer`** — still 1afd0a5f, without the lead branch. Sent its order: merge the lead branch first, take trees' patch, present through the kit, air tables on the stage, a call site in the land fragment for the sea's underwater veil; asked whether `prepare` gains the frame's encoder.
- **`claude/island-climate`** — no push since its merge of the lead branch at 23:51Z; still on the extra pass.
- **`claude/island-board`** — version 15, merged at e15aeb63.

At 08:35Z on 2026-12-03, after the weekly limit reset and the operator's re-scope (in `revive.md`); the sea's start at 00:29Z is the line below:

- **Every building session was cleared and revived overnight or this morning**, and each revive's summary stopped before the lead's orders of 08:07Z–08:29Z. The orders were sent again, whole and self-contained, at 08:33Z–08:36Z; a message to a session that may be revived says everything it needs.
- **`claude/island-real-renderer`** — c520ae30, merged at c01a6b47: the air on the stage (33859fc1), six pairs of `plain` against `real` under `frames/real-renderer/`, a projection test. The lead read `km10-after` and `m100-after`: lit, hazed land under a clear sky, the sea a flat navy stand-in. Ordered, in this order: the operator's bug (whole tiles in the sea's colour inside the land, intermittent), the land coloured by climate belt, `island-scene.ts` under 400 lines. Told not to merge the lead branch until it type-checks.
- **`claude/island-trees`** — 35cb0b0a, idle: tree shade and a far canopy shell on top of f29eca39, without the renderer's air. Ordered: the repair push first (the air's light in place of `LAMPS`, its four red gates), then skeleton trees with leaf clusters near the eye, about three hours.
- **`claude/island-rivers`** — 07a56236, interrupted in a turn on the valley cut. Ordered: park that work, then answer with a form and a size for rivers seen from the air before building them.
- **`claude/island-sea`** — d0e5a361, stopped with its brief on its branch, archived. Not merged.
- **`claude/island-climate`** — 6b4641dc, pass 3, merged at c57aebae, archived; `report-climate.md`.
- **Lead branch** — c01a6b47. Red: `typecheck` (trees' `LAMPS`), trees' four gates, `island-scene.ts` at 431 lines. Slot 2 holds the renderer's 33859fc1.
- **At 09:20Z** — the renderer's tile fix (debe66a3) and trees' shader fix (a8b94d33: the relit trees' WGSL declared `PI` twice and did not compile) are on the lead branch; every gate is green there but the 431 lines of `island-scene.ts`. The board keeper was sent a batch ahead of the closing one, on the operator's "why isn't the board keeper drawing anything?": the six `plain`/`real` pairs and the climate's pass 3.
- **At 09:40Z** — the lead branch is green whole (every gate, 2595 tests) and on slot 2 at d9ec5aae with the tile fix, the trees and the belts.
  - **Renderer**: closed at 880022e9 (`report-real-renderer.md`), then merged the lead branch (2e2b973c); on one bounded step, the savanna row.
  - **Trees**: 2a978595 pushed (needles on the conifers, finer leaves), not yet merged; waiting on the frames of its fix for the far canopy's floating discs, which decide between the fix and switching the shell off.
  - **Rivers**: c1779e1b, ribbons written and unshot; shooting its pairs.
  - **Sea**: restarted in `session_01WLCYzzhyJM8Mad4Jxhw1GA` on the operator's word, four hours.
  - **Board**: version 19, the operator's spiral layout, merged; the keeper is on a further layout ask from the operator.
- **At 10:10Z** — rivers (e7e3eb1b), trees' final head (b1e27e18), the renderer's savanna row (264d62d4) and the board's two gate fixes (6b797b11) are on the lead branch; the three building sessions are closed with a report each. The rivers' merge put the 405-line `island-scene.ts` back at 399 by handing a painter the ground and the rivers in one `setLand`. The sea has a first frame in `real` (d68d0d45).
- **At 11:45Z, the pause** — the sea's final head (5c3d12af) is on the lead branch at c8db3da1 with `report-sea.md`, every gate green, its session archived; the block under the sun is fixed at its source in the air's reach bake (10ef14ce). Slot 2 is building from 1594b7e3. The board keeper has its closing batch (the sea's pairs, the sun block's pair, the final sticky) and has not answered yet. The operator's question about clouds in `real` stands unanswered on their side: a narrow session starts on "go", otherwise clouds are first for the next run. The plan is renamed `island-one-renderer.paused.md`, and its § "Built, in flight, left" is the handover.
- **`claude/island-sea`** — started 00:29Z, `session_01WLCYzwPpKGuwKZKb3bVgQE`, from the renderer's 1afd0a5f without waiting for its merge: the renderer was deep in a tile seam, and the lead branch merges into its branch with one conflict (`src/island/scripts/shoot-island.ts`), which the sea session resolves first and yields on when the renderer's own merge lands.
