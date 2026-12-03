Covers: 85f0bff5-347c-5498-8369-29048763da1e through 2026-12-02T20:39:09.622Z
Covers: 7a3e33d0-8eff-4207-a03c-86ad15e88640 through 2026-12-03T00:26:42.378Z

## Standing constraints

This branch is one team member's package in a `/carte-blanche` run. `docs/plans/island-one-renderer.in-progress.md` § "For every team member" binds it: the plan file is the lead's (read, never edit); the branch is ours alone — commit and push every passing step, never open a PR, never merge into `main`, never push elsewhere; stay inside the brief's files; the full gate list before reporting, then `/dry` and `/tend-prose`; report once per pass to the lead (`session_01WLCYzx9AHgVwSKJhKGdUch`) via `send_message` with branch, head, built, left, outside needs and frame paths. Frames go as JPEG pairs under `docs/remove-before-merging/frames/climate/`: `<map>-before.jpg` stays the first (all-desert) run's, `<map>-after.jpg` is re-shot from `pnpm climate:island`'s PNGs with `convert <map>.png -quality 88 <map>-after.jpg`. No real-Earth reference data is fetched.

## The conversation

The session's opening was the lead's brief (package 7, "Climate": land coloured and wooded by belt — ice, tundra, taiga, temperate, steppe, desert, savanna, rainforest — from latitude, height and moisture, so world #0 reads as Earth from orbit; a pure model). Operator turns:

1. **"can you pause?"** (85f0bff5) — Paused with the model, map script and `climate:island` entry done; first maps all desert until rain was recalibrated; Arabia, India, Congo, Siberia, Atacama still wrong. The lead's pause for a muthur sync produced WIP commit 24af2974.
2. **"Commit the climate work in progress (…)"** — already done; after the lead's go-ahead merged `main` (c06d9aef) and resumed mid-edit, leaving the two-pass solve unwired.
3. **"pull from origin and then /revive"** (7a3e33d0) — revived; asked whether to finish the half-done fix or commit it broken.
4. **"resume"** — finished the two-pass solve, added an equinox pass, capped the belt at 15°, redrew maps, added before/after pairs (609f17e6), smoothed hill rain to ~250 km, added direct subtropical drying, raised land recycling 0.4 → 0.75, fixed the gates (several pre-existing failures), `/dry` and `/tend-prose`, and **reported pass 2 to the lead at head 30263c9c** (all gates green bar a full `vet.sh`).
5. **The lead's pass-3 message** (cross-session, 23:51, no operator turn): map far better, 30263c9c merged into the lead's branch. One more pass: (a) the desert band must stop at Iran — East China, the Ganges plain and northern Indochina green, subsidence giving way where a warm sea lies east/south in summer; (b) central South America green — only the Caatinga corner and the Atacama–Patagonia strip dry, Cerrado savanna; (c) the Great Plains grading steppe → forest, not desert. Keep the Sahara–Arabia band, Australia, Amazon, Congo, Indonesia, Sahel, taiga. Same rules: pairs (re-shoot `-after`), gates, one message with the head; first `git fetch origin claude/island-one-renderer-k590dv && git merge`. **The report must name the stable point query for "rain at this place"** — the rivers session (`claude/island-rivers`) reads the yearly rain.

The predecessor merged the lead's branch (8d6600ff, pushed), then tuned pass 3 through env-var knobs and was folding the tuned values into constants when it went cold.

## Intent

A climate that makes world #0 read as Earth from orbit by biome belt, and gives world #1 what its latitude span allows — as a pure model in the terrain entity, ready for the renderer to colour and wood the land and for rivers to read rain from.

## Decisions

- **Per-world table plus per-vertex lookup**: the table (wind, moisture, rain, ice) is solved once per world on a lat/lon grid; `climateAt` reads it per vertex. 0.5° working resolution (1° builds in 5.5 s).
- **Two-pass solve with monsoon descent**: a first solve's rain yields a descent field (`solve/model/descent.ts`), the second solve cuts belt rain by it; plus an equinox pass so the belt crosses the Congo.
- **Belt capped at 15°**; land at 10–40° pulls the monsoon wind poleward.
- **Orographic rain reads relief smoothed to ~250 km**, so ranges lift air and single hills don't speckle.
- **Direct subtropical drying** near 25° N/S, strongest on an ocean's east side, weaker in summer.
- **Pass 3 (uncommitted)**: a `warmSeaward` opening in `basins.ts` lets subsidence give way where warm sea lies seaward in summer; weaker equinox drying (it was what dried East China and Paraguay); wind-model knobs (gain, reach, calms, decay, flank) folded into constants in `circulation.ts`.

## Errors and dead ends

- First maps almost all desert: rain-out ~20× too low.
- Each regional fix shifts others; ~10 rounds of point-tuning in pass 2 before switching to structural fixes (smoothing, direct drying). Two experiments made things worse and were reverted.
- A commit once went through with 4 lint errors because `tail` swallowed the exit code — check gate exit status, not piped output.

## State

- **Branch** `claude/island-climate`, pushed head 8d6600ff (merge of the lead's branch over pass 2's 30263c9c). No PR, by the team rules.
- **Uncommitted pass-3 edits**: `circulation.ts` (+ its test), `basins.ts` (`warmSeaward`), `climate-table.ts`, `descent.ts`. The env-var knobs were being turned into constants: `circulation.ts` done, `climate-table.ts` edited last; a re-probe with constants ran fine; `grep process.env` over `climate/` is now empty. Typecheck, lint and tests not yet re-run on them.
- **Probe at the constants** (yearly mm, biome): East China 1,087 / Shanghai 1,986 / Korea / Guangxi / N Indochina temperate — fixed; Bangladesh, Gujarat temperate; **Ganges 319 steppe, Delhi 120 desert, Sichuan 409 steppe, Beijing 419 steppe** — Ganges still short. South America: Bolivia, Mato Grosso, Cerrado, São Paulo green, **but the Caatinga reads rainforest (2,238 mm) where it must stay dry**; Paraguay/Pampa steppe; Atacama desert. Plains: Kansas/Iowa/Oklahoma/Nebraska all temperate forest — **no steppe gradient at all now**. Kept: Sahara, Iran desert; Australia desert; Sahel savanna; Amazon, Congo, Borneo rainforest; Canada taiga; Gobi desert. Regressions to check: Arabia savanna 689 mm, Kazakhstan temperate 1,000 mm, Siberia taiga 0.61 at 182 mm.
- **Maps** re-rendered at the constants: `pnpm climate:island` wrote fresh PNGs into `docs/remove-before-merging/frames/climate/` (untracked, not yet converted to `-after.jpg`, not yet looked at).
- Probe scripts in `tmp/`: `climate-pass3.ts` (the regional table above), `climate-trace.ts`, `climate-seaward.ts`.
- **Estimate split**: 85f0bff5 12 h senior technical-artist + 3 h middle developer; 7a3e33d0 13 h senior technical-artist + 3 h middle developer (pass 2 plus most of pass 3's tuning); the reviver's session the pass-3 finish.

## Pointers

- `src/island/entities/terrain/climate/` — `circulation/` (wind, belt), `solve/model/` (`climate-table`, `basins`, `descent`, `relief`), grid, biomes, `climate-at`.
- `src/island/scripts/climate-maps.ts`, `src/island/scripts/lib/climate-paint.ts` — `pnpm climate:island [world] [--out dir]`.
- `docs/plans/island-one-renderer.in-progress.md` — the lead's plan, item 7 and § "For every team member".
- Dumps: `revive/2026-12-02T20-02-85f0bff5.md`, `revive/2026-12-02T22-55-7a3e33d0.md` here.

## Next step

Look at the freshly rendered `world-0-biomes.png`; decide whether the Ganges, the Caatinga and the Plains gradient need one more structural change or go in the report as left. Then typecheck, lint, tests (update `circulation.test.ts`), the gate list, `/dry` and `/tend-prose`, re-shoot the `-after` JPEGs, commit and push, and send the lead one message with the head, what passes, what is left, and the stable rain point query for the rivers session.
