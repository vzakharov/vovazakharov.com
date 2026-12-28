# Empty the frozen list of `masd:clusters` and remove it

## The go-ahead

Vova, asked whether the check may pass over folders under 25 files and groups of
two: "not ok but I want to merge this so as long as it's mergeable rn, let's
merge and then start a new session to remove the ratchet".

#341 merged with the ratchet: `scripts/masd-clusters-allowlist.json` names the
21 units the corrected check flagged that day. This session is the one that
removes it. Reading "the ratchet" as that list is the previous session's; Vova
was told so in chat.

## Done when

- `scripts/masd-clusters-allowlist.json` is gone, with everything that serves
  it: `ALLOWLIST_PATH`, `readAllowlist` and the entry handling in
  `scripts/masd-clusters.ts`, its paragraph in that header, the two tests in
  `scripts/masd-clusters.test.ts`, the clause in `.claude/rules/masd.md`.
- `pnpm masd:clusters` exits 0 with no size limit.
- The full vet is green, the meadow's slow tests included
  (`VET_MEADOW=1 ./scripts/vet.sh`).
- The pages that moved draw as before, compared picture by picture.

## Constraints

- **No size limit in the check**: refused, above.
- **No `masd-disable` marker without Vova's yes**, from the task's first prompt.
  Where a cut would be the wrong noun, ask him about that unit by name and go on
  with the others meanwhile.
- **Check open pull requests over a folder before moving its files.** On 28
  December #334 (every zod schema renamed) and #336 (barrel docstrings) were
  open and ready, and both touch the cube's and the mushrooms' pages.

## The 21 units

Files, then the root of each group the check wants out and how many files it
takes. Take a unit off the list to have the check print its groups in full.

- `cube/pages/cube` — 199 files, fourteen groups; § "The cube's page"
- `cube/entities/world` — 63; `portals` 2
- `cube/features/voice` — 20; `line-for` 5, `cries` 4, `call` 2
- `hide-and-seek/pages/hide-and-seek` — 21; `game` 4, `settings-panel` 4
- `tsim-demo/pages/tsim-demo` — 13; `race-stage` 6
- `arcade/pages/arcade/hall` — 11; `hall` 6
- `arcade/widgets/machine/painter` — 6; `attract` 2
- `maya/entities/maya` — 9; `plate-label` 2
- `mushrooms/entities/landscape` — 29; `rain-drops` 2
- `mushrooms/features/insects-fly/perch` — 11; `firefly-view` 3, `perch-sight` 3
- `mushrooms/features/play-flowers` — 10; `instrument-input` 2
- `island/pages/island/page` — 10; `island-canvas` 6
- `island/pages/island/scene` — 8; `island-scene` 5
- `island/pages/island/tiles` — 11; `tile-pool` 2
- `island/pages/island/real-painter/clouds` — 23; `clouds-march` 4,
  `clouds-carry` 3, `clouds-weather` 2, `clouds-noise` 2
- `island/pages/island/real-painter/sea` — 10; `slot` 7, `sea-water` 2
- `island/pages/island/real-painter/trees` — 17; `trees-layer` 6, `canopy-layer`
  3
- `island/pages/island/three-painter/clouds` — 11; `cloud-nodes` 7
- `island/pages/island/three-painter/land` — 9; `land-bands` 4
- `island/pages/island/three-painter/look` — 6; `ground-lighting` 2
- `island/pages/island/three-painter/trees` — 9; `tree-meshes` 3

**A cut can turn up new groups inside its own parts**, and those parts are not
on the list, so the check fails on them at once. It ends, since a cut has to
leave at least two files behind, but the cube's page showed eleven such parts
when rehearsed. If that goes further down than is any use, say so to Vova with
the folders in front of him rather than bringing the limit back.

## The cube's page

Rehearsed on #341 with #340 in it and nothing of it committed. Twenty parts,
which is Steiger's ceiling for one folder. Lint, `check:masd`, types, `fsd`,
`poison`, `cycles`, `knip` and 532 of the cube's tests passed; only
`masd:clusters` did not, for the eleven parts above: `arcade`, `boards`, `hud`,
`lens`, `maze`, `painter`, `sale`, `scene`, `sheet`, `walk`, `your-rooms`.

The tools are in
`docs/remove-before-merging/empty-the-clusters-list-1xs3dg/cut/`, each with
`.txt` after its name so that lint leaves it alone. They run from `tmp/cut/`:

```bash
mkdir -p tmp/cut && for f in docs/remove-before-merging/*/cut/*.txt; do cp "$f" "tmp/cut/$(basename "$f" .txt)"; done
```

- `redo.sh` — the whole cut from a clean tree. It moves `_lines.scss` to
  `styles/` and two `reception-*` tests to `cube/features/decor` by hand, then
  runs `cut.ts` over `cube.json`.
- `cut.ts <map.json> [--dry]` (`cut-1` and `cut-2` put back to back) — moves a
  unit's files into the parts a map names, rewrites the imports (`.ts`, `.wgsl`,
  `.scss`) and writes the barrels. It cut the clip, the mushrooms and the island
  too.
- `cube.json` — the map. Files added to the page since then have to be placed in
  it.
- `dag.py <map> <repo root> <folder of graph-cube.py>` — whether the parts
  import each other in a circle.
- `check.sh <unit> '<regex of tests>'` — the fixers, then every structure check
  at once, logs beside it.
- `cmp.py <folder> <folder>` — two folders of pictures, pixel by pixel.
- `clip-stills.cjs` — held frames of the clip from two builds; its paths name
  two worktrees.

## Comparing pictures

Build both trees with `NEXT_PUBLIC_MUSHROOM_PROBE=1`, one of them `main`, then
in each: `pnpm play:mushrooms --no-build --screens tabL --plays meadow` for the
meadow, `pnpm shoot:island --no-build --look plain|fine|real` for the island,
one tree at a time.

## Also open, from #341's review

Two optional proposals there have had no answer from Vova: asking of tests
inside a part what `check:masd` asks of those at a root (18 of the meadow's
tests sit in `layout` and read nothing of it), and a test that every file a
workflow names exists. Neither is part of this task unless he says so.

## DRY notes

The cuts move files and add barrels; no code is copied. Removing the list
removes its reader, and nothing else uses it.
