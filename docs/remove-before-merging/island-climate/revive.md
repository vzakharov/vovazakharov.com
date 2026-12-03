Covers: 85f0bff5-347c-5498-8369-29048763da1e through 2026-12-02T20:39:09.622Z

## Standing constraints

This branch is one team member's package in a `/carte-blanche` run. `docs/plans/island-one-renderer.in-progress.md` § "For every team member" binds it: the plan file is the lead's (read, never edit); the branch is ours alone — commit and push every passing step, never open a PR, never merge into `main`, never push elsewhere; stay inside the brief's files; the full gate list before reporting, then `/dry` and `/tend-prose`; report once to the lead (`session_01WLCYzx9AHgVwSKJhKGdUch`) via `send_message` with branch, head, built, left, outside needs and frame paths. Frames go as JPEGs under `docs/remove-before-merging/frames/climate/`.

## The conversation

The session's opening was the lead's brief (package 7, "Climate": land coloured and wooded by belt — ice, tundra, taiga, temperate, steppe, desert, savanna, rainforest — from latitude, height and moisture, so world #0 reads as Earth from orbit; a pure model). Operator turns:

1. **"can you pause?"** — Paused and reported: model, map script and `climate:island` entry done, typecheck green; 0.5° table builds in ~37 s / 4 MB, `climateAt` ~3 µs. After a rain recalibration Amazon/Borneo/Vietnam read rainforest, Canada/Moscow taiga, Paris/Seattle temperate, Greenland/Antarctica ice. Still wrong: Arabia ~1,200 mm (no sinking air west of the Asian monsoon), India ~100 mm (monsoon belt at 14°N in June, too far south), Congo ~300 mm (belt only between the two computed solstices), Siberia ~30 mm, Atacama ~1,500 mm (no Andes in the terrain, so no rain shadow). Asked whether to commit and push. The lead meanwhile paused the team for a muthur sync and asked for a WIP commit, which went through as 24af2974.
2. **"Commit the climate work in progress (…) and push it to origin claude/island-climate."** — Already done in 24af2974. After the lead's go-ahead, merged `main` (c06d9aef), pushed, and resumed on: a wider tropical rain belt and sinking air west of heavy monsoon rain.

## Intent

A climate that makes world #0 read as Earth from orbit by biome belt, and gives world #1 what its latitude span allows — as a pure model in the terrain entity, ready for the renderer to colour and wood the land.

## Decisions

- **Per-world table plus per-vertex lookup**: the table (wind, moisture, rain, ice) is solved once per world on a lat/lon grid; `climateAt` reads it per vertex. 0.5° is the working resolution (1° builds in 5.5 s).
- **Monsoon descent as feedback**: a first solve's rain yields a descent field (`model/descent.ts`), which a second solve uses to cut belt rain (`SINKING_DRIES` 0.9, `SINKING_GAIN` 3 in `climate-table.ts`). Expected to dry Arabia, the Atacama and the Mediterranean together, since the terrain carries no Andes for a rain shadow.
- **Tropical belt widened**: `beltRainRate`'s equatorial bump width 7 → 10 in `circulation.ts`, aimed at the Congo and India.

## Errors and dead ends

- The first maps came out almost all desert: rain-out was ~20× too low; recalibrated before the pause.
- The committed frames under `docs/remove-before-merging/frames/climate/` predate that recalibration and need redrawing.

## State

- **Branch** `claude/island-climate`, pushed head c06d9aef (merge of `main` over 24af2974). No PR, by the team rules.
- **Uncommitted, mid-edit**: new `src/island/entities/terrain/climate/model/descent.ts`; `circulation.ts` (belt width); `climate-table.ts` (`Feedback` type, `targets()` now takes `{ ice, descent }`). **Typecheck fails**: `climate-table.ts(209,43)` still passes the bare `ice` array to `targets()` — the two-pass solve wiring is unfinished.
- Two throwaway probe scripts were in `tmp/`.
- **Estimate split**: predecessor 12 h senior technical-artist + 3 h middle developer; this session 8 h senior technical-artist (monsoon descent, belt and rain-shadow calibration) + 3 h middle developer (tests, map redraws, gates).

## Pointers

- `src/island/entities/terrain/climate/` — the model (`circulation`, `climate-grid`, `climate-table`, `basins`, `biomes`, `climate-at`, `descent`).
- `src/island/scripts/climate-maps.ts`, `src/island/scripts/lib/climate-paint.ts` — the map script (`pnpm climate:island`).
- `docs/plans/island-one-renderer.in-progress.md` — the lead's plan, item 7 and § "For every team member".
- Predecessor transcript: session `85f0bff5-347c-5498-8369-29048763da1e`; its dump is `revive/2026-12-02T20-02-85f0bff5.md` here.

## Next step

Finish the two-pass solve so typecheck passes (first solve → `descent` → second solve with `{ ice, descent }`), rerun `pnpm climate:island`, check Arabia/Atacama dry and India/Congo wet, then unit tests, the gate list, `/dry` and `/tend-prose`, redrawn frames committed, and the one report to the lead.
