# The cube's map

A map in a corner of `/cube`: the floor the player is on, dark until seen, drawn
from what the eye has actually had in sight. Off until `cube.map()` in the
browser's console turns it on (a second call turns it off, and the browser keeps
which it was across visits); then `M`, or a click or tap on it, opens the whole
floor over the walk, centred on the player and following them until panned, and
`M` returns it to the corner. The whole floor's buttons, and `,` `.` `/` `C`,
zoom out, zoom in, fit every room seen and centre on the player, following
again. Remembered per browser in IndexedDB; `cube.export()` and
`cube.import(line)` carry it to another browser, merging.

## What the map shows

- **Only what a line of sight reached.** Rays across the eye's horizontal field
  of view walk the floor plan room by room out to `FAR × scale`; each takes in
  the rooms it crosses and stops at the first shut wall, which it records. A
  room glimpsed through a doorway shows its floor and only the walls a ray hit —
  never all four, so a far dead end is not given away (the operator's ask).
- **A door held open** lets rays through only where they cross inside
  `DOORWAY_CUT`; the wall either side stops the rest. A portal held open lets
  nothing through, its doorway showing another floor.
- **Walls by what the eye can tell:** wall, door, nothing (passage or gap). A
  portal is a door — `shutOf` reads `isDoor`, which answers a portal as a door,
  and never `isPortal` — until the player opens it: a portal found that way is
  kept as a record of its own and drawn in blue (the operator's ask). Floor 1's
  `EXIT` is a door.
- **No holes.** Only walls are charted.
- **The player** as a dot with a heading tick; north up in both views.

## Shape (as built)

- `entities/world/model/chart.ts` (+ test) — `shutOf(walls, wall)`:
  `'door' | 'wall' | null`.
- `features/atlas/sight/` — `sighted(walls, pose, reach, opened)` (+ test),
  `Here`, `Charting`, `Reach`, `Sighting`.
- `features/atlas/map/` — `model/view.ts` (+ test), `ui/store.ts` (DB
  `cube-map`, store `seen`, keyPath `['world','n','x','y','what']`, `what` ∈
  room/east/south, a floor read as one key range), `ui/paint.ts`,
  `ui/atlas.tsx`, `ui/gestures.ts`, `ui/floor-plan.ts`; the corner sits
  bottom-right (operator's ask).
- `scene/shared/lib/indexed-db.ts` — `answer`, `committed`, `openKept`, shared
  with `mushrooms`' meadow store (operator: move them now, not later).
- `pages/cube/lib/camera.ts` — `acrossOf(aspect)`; `cube-scene.ts` — `here()`.

## DRY notes

- **Shared:** IndexedDB helpers in `scene/shared/lib/indexed-db.ts`, used by the
  map store and the meadow store; `mazeDoored` for wall kinds.
- **Not extracted:** the map's canvas painting — the cube's other 2D canvases
  paint GPU textures, with nothing in common but `getContext('2d')`.
- Repeated helpers are not caught by the checks (operator's note), so `/dry`
  reads by hand.

## Done

All of the above, committed through 6024b190 and live on preview slot 1. Tests
pass (sighting 6, view 5, chart 3, meadow 21); tsc, eslint, prettier, stylelint,
check:masd, masd:clusters, check:cycles, lint:fsd clean.

## Left

1. **Open questions to the operator** (asked, unanswered):
   - a storage cap with the oldest forgotten, a "помню N комнат" counter and a
     "забыть этаж" button;
   - raising portal density (`roomsPerPortal` 960 → e.g. 240).
2. A held-open door's view is untested live — the headless capture does not
   walk; the operator checks it on the preview.
3. `/go` Step 3 (`/polish`: dry, tend-prose, five-percent), flip to completed,
   Step 4 (`/pr` refresh), `/squash-message`.
4. At `/finalize`: `VET_MEADOW=1`, since `meadow-store.ts` changed.
