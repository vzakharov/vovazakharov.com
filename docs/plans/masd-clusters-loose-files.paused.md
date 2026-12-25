# `masd:clusters` past a file only the barrel imports

The task: fix the condition that dropped every candidate in a unit holding a
file only its barrel imports, keep refusing the `blind-test` cut, then cut the
units the check turns red on, the operator choosing which. No `masd-disable`
marker without their yes. Done when the full vet is green with those cuts.

## Done

- `scripts/masd-clusters.ts`: what a cut leaves is read inside the piece the
  cluster is cut from. Tests, the script's header and
  `scripts/masd-check.README.md` say the same.

## Waiting on the operator

Which of the twelve units to cut in this change, and how the cube's two wait.
Measured with the fixed check on `main` at `f08e61f9c3`; "markers" is how many
roots would each need one to silence the unit, since a marker spares its own
root alone and the next candidate then shows.

| Unit                                   | Files | Clusters | Markers | Recommended         |
| -------------------------------------- | ----- | -------- | ------- | ------------------- |
| `clip/pages/horowo-clip`               | 31    | 3        | 6       | cut                 |
| `hide-and-seek/pages/hide-and-seek`    | 21    | 2        | 2       | cut                 |
| `tsim-demo/pages/tsim-demo`            | 13    | 1        | 2       | cut                 |
| `mushrooms/pages/mushrooms`            | 39    | 3        | 8       | cut                 |
| `mushrooms/features/insects-fly/perch` | 11    | 2        | 2       | cut                 |
| `island/pages/island`                  | 162   | 5        | 37      | cut                 |
| `maya/entities/maya`                   | 9     | 1        | 1       | marker              |
| `mushrooms/features/play-flowers`      | 10    | 1        | 1       | marker              |
| `mushrooms/entities/landscape`         | 29    | 1        | 1       | marker              |
| `cube/features/decor/room`             | 8     | 1        | 1       | marker              |
| `cube/features/voice`                  | 26    | 4        | 7       | after #331          |
| `cube/pages/cube`                      | 169   | 9        | 25      | after #331 and #332 |

Branches in the way: #332 (28 files of the cube page), #331 (108 of the cube
page, 27 of the voice), `claude/cube-rescue-foc-8EhGS` with no PR (112 of the
cube page), and #287, a draft last committed to on 16 November (26 of the island
page).

## Left

- The cuts chosen, one commit a unit. A unit holding a sub-slice holds only
  sub-slices, so a cut moves every file of its unit, and each new sub-slice is
  then judged as a unit of its own.
- `main` has moved past this branch: `cube/features/decor/room` is only there.
- The quality passes, the PR, then `/finalize` for the full vet.

## DRY notes

The cuts move files and add barrels; no code is copied. `piecesOf` replaced
`connected` rather than joining it.
