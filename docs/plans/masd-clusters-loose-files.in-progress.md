# `masd:clusters` past a file only the barrel imports

The task: fix the condition that dropped every candidate in a unit holding a
file only its barrel imports, keep refusing the `blind-test` cut, then cut the
units the check turns red on, the operator choosing which. No `masd-disable`
marker without their yes. Done when the full vet is green with those cuts.

## Done

- `scripts/masd-clusters.ts`: what a cut leaves is read inside the piece the
  cluster is cut from. Tests, the script's header and
  `scripts/masd-check.README.md` say the same.

## The operator's answer

"let's cut those that are 100% worth cutting, and for the "marker" I want to
understand what you mean by it -- what is it that we'll be marking". So the
certain cuts go ahead, the agent choosing which; no marker is added and the
three-file floor is not raised until he answers those.

## The flagged units

Measured with the fixed check on `main` at `aa39e0840f`, 14 of 425 units;
"markers" is how many roots would each need one to silence the unit, since a
marker spares its own root alone and the next candidate then shows.

| Unit                                   | Files | Clusters | Markers | Recommended            |
| -------------------------------------- | ----- | -------- | ------- | ---------------------- |
| `clip/pages/horowo-clip`               | 31    | 3        | 6       | cut                    |
| `hide-and-seek/pages/hide-and-seek`    | 21    | 2        | 2       | cut                    |
| `tsim-demo/pages/tsim-demo`            | 13    | 1        | 2       | cut                    |
| `mushrooms/pages/mushrooms`            | 39    | 3        | 8       | cut                    |
| `mushrooms/features/insects-fly/perch` | 11    | 2        | 2       | cut                    |
| `island/pages/island`                  | 162   | 5        | 37      | cut                    |
| `arcade/pages/arcade/hall`             | 11    | 1        | 1       | cut                    |
| `cube/features/voice`                  | 20    | 3        | 5       | cut                    |
| `maya/entities/maya`                   | 9     | 1        | 1       | marker                 |
| `mushrooms/features/play-flowers`      | 10    | 1        | 1       | marker                 |
| `mushrooms/entities/landscape`         | 29    | 1        | 1       | marker                 |
| `arcade/widgets/machine/painter`       | 6     | 1        | 1       | marker                 |
| `cube/entities/world`                  | 63    | 1        | 1       | marker                 |
| `cube/pages/cube`                      | 188   | 13       | 31      | after #332, #340, #306 |

Open PRs in the way of the cube page: #332 (27 of its files), #340 (16), #306
(10), #334 (3) and #287 (11), the last a draft last committed to on 16 November
that also changes 26 of the island page. `claude/cube-rescue-foc-8EhGS`, with no
PR and no commit since 25 December, differs from `main` in 112 of the cube
page's files; its lipstick inks landed with #329, so it looks left over.
Elsewhere the overlap is a few files a unit, from #334 and #336.

## Cut so far

`clip/pages/horowo-clip`, `mushrooms/pages/mushrooms` (11 parts) and
`island/pages/island`. The mushrooms cut had left 24 tests and 3 kits of lower
slices at the page's root, no part of the page owning them. They now sit beside
what they cover, or in the page's `layout` where they check a lower slice on the
screens it lays out.

`check:masd` holds the root from here on (`scripts/lib/sub-slices/strays.ts`):
beside a unit's sub-slices, a test stays only if it enters by the unit's barrel
or uses two of its parts, a kit only if two parts' tests share it.

## Left

- `cube/pages/cube`, once #340 is merged; #334 and #336 checked first.
- A floor for `masd:clusters`, for the operator to accept: units under 25 files
  and clusters of two are passed over. Without it the check stays red on about
  twenty units better left whole.
- The island looked at in a browser, its files having moved.
- The quality passes, then `/finalize` for the full vet with the meadow's tests.

## DRY notes

The cuts move files and add barrels; no code is copied. `piecesOf` replaced
`connected` rather than joining it.
