> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# The cube gets the Bent maze

Every floor of the cube is laid by the **Bent** law in place of squares cut in
four, at the maze number picked on the mazes page: **2568062**. The branch goes
to a preview slot for a walk before anybody decides about `main`.

## What a player gets

- **Floor 2** as it is today. **Floor 3**: the hole is three steps from where
  you land, round one corner. **Floors 4 and 5**: one region each, no straight
  seams. **Floors 6 and down**: regions inside bigger regions, borders bent at
  every size, about as many doors and portals per room as today.
- Floor 6's two portals stand on adjacent walls of one room, in the bottom left
  quarter.
- Every floor is one connected maze without a loop, by proof rather than by
  sampling (the argument is at the top of the lens file).

## The law, and where it lives

All in `src/cube/entities/world/model/`, flat, each file under 400 lines:

1. **`maze-dice.ts`** — every roll the maze makes, and the number it is rolled
   under: the world's seed mixed with the maze number. Restrooms and portal
   families stay on the world's seed, as they were on the page.
2. **`maze-lens.ts`** — the run of shears that puts a room on the grid of 16×16
   cells, the bound on how far it stretches any place, and the proof.
3. **`maze-regions.ts`** — whose a room is, a region's rooms, its borders, and
   its own spanning tree. Floors 1 to 5 are one region.
4. **`maze-arms.ts`** — the crosses of cells: one gate an arm on three arms of
   four, and one doorway an arm.
5. **`doorways.ts`** — a region's own doorways, how far round a wall is, and
   what stands in a wall.
6. **`maze.ts`** — `maze(world)`, bounds, `DEEPEST_FLOOR`.
7. **`portals.ts`** — a portal is found by its 4×4 tile rather than by its
   partition; the families, targets and shut times stay as they are.
8. **`hint.ts`** — the Orwell hangs on the blank wall between floor 6's two
   portals where they have one, and beside the signed portal otherwise. With
   2568062 it is beside.

**The maze number is one field**, `maze`, beside `seed` in `world.json`.
Reseeding is changing that number. `pnpm tsx src/cube/scripts/plant.ts` draws a
new world with maze number 0 and says that the pick no longer holds, because
holes and maze are both drawn from the world.

**`maze()` takes the world, not its seed**, so no caller can lay a floor and
forget the number; the type checker finds all of them.

## What else has to change

- **The beings' way-finding** (`cube-backend/.../course/model/route.ts`) walks
  squares within squares. It keeps its shape and walks cells within blocks of
  cells, then a shortest path inside one region. A walk across floor 66 still
  has to begin without being walked.
- **Marks kept in a player's browser** — rooms seen, doors opened, portals found
  — are filed under the world's seed, so a maze changed under the same seed
  would show doors in blank walls. They are filed under the maze's own number
  instead: a changed maze reads as a blank map.
- **Speed.** The page's code takes about 80 ms to lay a fresh corner of a deep
  floor, a hitch a walker would feel. A room's cell is worked out when the room
  is asked about rather than a tile at a time, stranded rooms are told by a
  short look round rather than by flooding every neighbour, and an arm's doorway
  is looked for only by the cells that could hold it. Target: under 15 ms here
  for a fresh region, and nothing noticeable warm.

## Order

1. Port the law beside the old one, checked wall by wall against the page's own
   code: floors 1–8 whole, and random patches down to floor 66.
2. Speed, under the same check.
3. Switch `maze()` over; delete partitions, sites and their tests.
4. Portals, the Orwell, restrooms.
5. The beings' route, then every test that names a room of the old maze.
6. Kept marks and the planting script.
7. Preview slot, with its own server and world, so nothing real is touched.
8. The cube board's maze pictures, retaken at 2568062.

## Tests

- The pick, as numbers: floor 2's walls, the steps from landing to hole on
  floors 3 to 7, doors and gaps a floor, floor 6's two portal walls, restrooms
  on floors 3 and 4 not standing on a landing or a hole.
- Every room of floors 1 to 8 reached, no loops, for several seeds; neighbouring
  cells touch on deep floors under fair dice and under dice that roll only
  extremes; the bound is never exceeded at random places.
- Doors and gaps met an hour stay in today's range (40–65 and 10–25).
- Portals: a number finds its wall and the wall its number, down to floor 66.
- Speed on floors 40, 58 and 66, cold and warm.
- Route: enters no room twice, few rooms walked for each room of distance,
  begins across floor 66.

## DRY notes

- **`mulberry32` is shared.** `mushrooms/shared/lib/random.ts` has the generator
  the law draws from. Neither app inherits the other, so it moves to
  `kernel/shared/lib/mulberry32.ts`, and mushrooms re-exports it.
- **`memo` and `rollWith` are reused** from `dice`; the page's own `memo` goes.
- **Small floors and regions share one path.** The page had two spanning-tree
  fills and two doorway placers, one for floors 1 to 5 and one for regions. They
  differ in which dice they roll and in a quota, so a small floor is a region
  holding the whole floor.
- **One search for "how far round"** serves borders and insides.
- **`openingsOf` keeps its name and its reader**: an arm of cells in place of an
  arm of rooms, so `route.ts` keeps its ring walk.
- **Not shared: the page's copy of the law** in `tmp/`. It is the reference the
  port is checked against, stays untracked, and goes when the branch lands.

## Not in this change

- Merging, and wiping the purchases of the real world. Both are Vova's call.
- The mazes page stays as it is.
