> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# The cube's map

A map in a corner of `/cube`: the floor the player is on, dark until seen, drawn
from the rooms the eye has already had in sight. `M` shows and hides it (hidden
by default); a click or tap on it opens the whole floor, pannable. Remembered
per browser in IndexedDB.

## What the map shows

- **Seen rooms only.** A room is seen once it is in the eye's own mesh — the
  `near` rooms `sight()` gives for the room the eye stands in (line of sight
  through open walls, gaps and the door held open, within `FAR`). Rooms seen
  down a hole or through a portal's doorway belong to another floor and are not
  recorded; walking there records them.
- **Walls by what the eye can tell:** a wall is a line; a passage and a gap are
  nothing; a door is a door mark. **A portal is a door mark too** — the chart
  never reads `isPortal` apart from `mazeDoored`'s `isDoor`, which already
  answers a portal as a door, so there is no code path that could tell them
  apart on the map.
- **No holes.** The chart takes walls only; a room with a hole is drawn as any
  other.
- **The player** as a dot with a heading tick, at `(u, v)` in their room.
- **North up**, matching the full view, so the two read the same.

## Shape

### Pure — `entities/world/model/chart.ts` (+ test)

`chartOf(walls: Doored, rooms) → ChartRoom[]`: each seen room with its four
sides as `'wall' | 'open' | 'door'`, from `mazeDoored(rolled)` — `isDoor` first
(door or portal), then `isOpenEast/South` (passage or gap), else wall; the
cube's outer walls are walls, floor 1's `EXIT` a door. Tested against a rolled
maze: a portal wall comes out `'door'`, a gap `'open'`, an edge `'wall'`.

### Pure — `pages/cube/lib/atlas-view.ts` (+ test)

The view arithmetic, room indices being BigInt on a floor up to `2^65` across: a
view is an anchor room (BigInt) plus a pan offset and a scale in numbers;
`placeOf(view, room)` gives a room's pixel rectangle from `room − anchor` as a
Number (seen rooms on one floor are walking distance apart, so the difference
fits), and `visible(view, size, rooms)` culls to the canvas. Panning moves the
offset and re-anchors past a few thousand rooms so floats stay small.

### Storage — `pages/cube/ui/atlas-store.ts`

IndexedDB database `cube-atlas`, one object store, records `{ world, n, x, y }`
(x, y as decimal strings) under keyPath `['world', 'n', 'x', 'y']`, `world`
being `planted.seed` so a re-planted world starts blank. A floor loads with one
`getAll` over the key range `[world, n] … [world, n + 1)`; new rooms are merged
into an in-memory `Map<n, Set<key>>` at once and written in one transaction per
mesh build. Where IndexedDB will not open (some private windows), the store
keeps the session's rooms in memory and the map says it is not remembering —
surfaced, not swallowed.

### Feed — `cube-scene.ts`

`CubeScene` gains `here(): { pose, seen } | null` — the eye's pose and the built
mesh's seen rooms, null out of doors. `Mesh` gains `seen` (the build's
`seen.near`). The map polls `here()` on its own animation frame while shown and
remembers a `seen` array the first time it sees that array, so `walk.ts` (at 393
lines) is untouched. Recording runs while the map is hidden too: the remembering
is what the map is for, so it starts at page load, not at `M`.

### UI — `pages/cube/ui/atlas.tsx`, `atlas-paint.ts`

- **Corner map**: a 160 px canvas under the floor line, ~9 rooms across, centred
  on the player, redrawn each frame while shown.
- **Full map**: click or tap on the corner map opens an overlay over the whole
  screen, centred on the player; drag pans, the wheel and a pinch zoom; `Esc`,
  `M` or the close button shut it. While open it holds the body still and frees
  the pointer, exactly as the sale offer does (the `offering` hook widens to "an
  overlay is open").
- **Colours** as custom properties in `cube.module.scss` beside the corner's
  others, read once by the painter, so the canvas holds no literal.
- **Pointer lock**: a click reaches the corner map only with the pointer free
  (after `Esc`), since a locked pointer's clicks go to the canvas.

## DRY notes

- **Shared:** the `M` toggle and `FrameRate`'s `F` toggle are the same
  keydown-with-no-modifier-no-repeat effect; it moves to
  `pages/cube/ui/key-toggle.ts` (`useKeyToggle(code)`) and both use it.
- **Reused:** `mazeDoored` for wall kinds (portal-as-door included), `roomKey`
  for set keys, `sight()`'s output via the mesh rather than a second sight walk,
  the offer's pointer-release line.
- **Not extracted:** the map's canvas painting stays its own — the cube's other
  2D canvases (`sign-board`, `poster-board`) paint textures for the GPU, with
  nothing in common but `getContext('2d')`.

## Questions (defaults taken unless answered)

1. **Touch screens** have no `M`: a small map button in the corner, default.
2. **The full map** shows the current floor only; other floors visited are a
   follow-up (a floor switcher) unless wanted now.
3. **Opening the full map from the keyboard** while the pointer is locked: only
   via `Esc` then click, by default; a second key (`Shift+M`) if wanted.
