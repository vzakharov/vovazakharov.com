# Climate, pass 3 — the session's final report

Received 2026-12-03 08:09Z from `session_01WLCYzyMuGtHLdewk2L953X`; head
`claude/island-climate` @ 6b4641dc, merged into the lead branch. Its words,
trimmed of the gate list.

## What changed

In summer, the sinking air over the subtropics gives way wherever a warm sea
lies toward the equator from the land (`warmSeaward` in
`solve/model/basins.ts`). The summer heat low pulls that sea air inland. The
equinox pass dries less. All the tuning knobs are fixed values in the code.

## The regions, on `world-0-biomes-after.jpg`

- **East China, Korea, northern Indochina**: pass. Green to the Yellow Sea.
- **Ganges plain**: partial. Bangladesh and the eastern Ganges are green; the
  western Ganges, Delhi and NW India are still steppe or desert (the Ganges
  probe point reads 319 mm a year). A tan band still runs from Tibet's rim
  across inner China (Sichuan is steppe).
- **Brazil's interior**: pass, with one failure. The Cerrado, Mato Grosso,
  Bolivia and São Paulo are green and the Atacama–Patagonia strip is dry, but
  the Caatinga corner comes out as rainforest (about 2,200 mm) and should be
  dry.
- **Great Plains**: partial. No longer desert, but forest runs right up to the
  Rockies with no steppe grade. Tan is left only in the US Southwest and Mexico.
- **Still passing**: the Sahara–Arabia band, Australia (dry interior inside a
  green rim), the Amazon, the Congo, Indonesia, the Sahel, the taiga.

Pairs: `docs/remove-before-merging/frames/climate/<map>-{before,after}.jpg`.
Nine after-maps were re-shot; `world-1-temperature` did not move.

## For the rivers

`climateAt(table, p, height).rain` gives millimetres a year. `table` comes from
`buildClimate(...)`, built once per world; both are exported from
`@/island/entities/terrain/climate`. `p` is a direction from the globe's centre,
any length but zero; `height` is metres above the sea.

## Left, for a new session to start from

1. **Western Ganges and NW India too dry**: the summer wind there still comes
   from the dry interior. Start at `windAt` in
   `circulation/model/circulation.ts` — how far the inflow term (`INFLOW_GAIN`)
   reaches poleward of the Bay of Bengal — and `SEAWARD_REACH_KM` (1,500 km) in
   `basins.ts`.
2. **Caatinga too wet**: it sits on a warm sea's west side, so
   `WEST_SIDE_RELIEF` in `circulation.ts` cancels the subtropical drying there.
   It needs a term for trade winds running along that coast instead of onto it.
3. **No steppe in the Plains**: they get Gulf moisture with no fall-off toward
   the Rockies. Look at the rain shadow from the relief smoothed to about 250 km
   and at how fast moisture falls off inland.
4. **Also off**: Kazakhstan too wet (temperate, about 1,000 mm); Arabia
   borderline (savanna, about 700 mm).
5. **The land of `real` coloured and wooded by belt** is not started; it is the
   renderer's side. Each place's `climateAt(...).biomes` gives weights over
   `BIOMES`, with `snowLine` and `treeLine`; nothing in the renderer reads them.

## Traps

- A fix for one region moves the others. Judge on the rendered map
  (`pnpm climate:island [world] --out <dir>`, about 40 s for Earth at 0.5°), not
  on single probe points.
- The equinox pass is what dried East China and Paraguay.
- `cmd | tail` hides a failing exit code; check each gate's own exit status.
- The session's probe scripts were in gitignored `tmp/` and did not travel with
  the branch.
