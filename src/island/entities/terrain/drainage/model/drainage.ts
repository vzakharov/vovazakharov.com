import type { Vec3 } from '@/island/shared/globe';

import { cellArea, cellCentre, cellCount, neighbours } from './drainage-grid';

/**
 * What a year does with the water at a place, millimetres: `runoff` is what
 * the ground sheds, `loss` what open water standing there would lose to the
 * air beyond what the ground already does.
 */
type Shed = { readonly runoff: number; readonly loss: number };

/**
 * A year's `rain` (millimetres) split where the year's mean air is
 * `temperature` °C — Turc and Pike's curve: the ground sheds nearly all of
 * it in the cold and the wet, nearly none in a hot desert, where a lake
 * loses the most.
 */
export function shed(rain: number, temperature: number): Shed {
  const thirst = Math.max(50, 60 * temperature);
  const drunk = rain / Math.hypot(1, rain / thirst);
  return { runoff: rain - drunk, loss: Math.max(0, thirst - drunk) };
}

/** The cell a cell of the sea or the floor of a closed basin drains to, and the lake a cell outside every lake is in. */
export const NOWHERE = -1;

/**
 * Where a world's water runs, per cell of the drainage grid.
 *
 * `surface` is the ground with every depression filled to its outlet and
 * raised just enough beyond that each land cell stands strictly above its
 * `receiver`, the cell its water leaves to: following receivers from any
 * land cell falls to a cell whose receiver is `NOWHERE` — the sea, or the
 * floor of a closed basin, where the air takes the water. `discharge` is the
 * water leaving a land cell, cubic metres a second — its own and everything
 * upstream of it — and, for a cell that drains nowhere, what arrives in it.
 * `lake` names the lake a cell is under: the cell just outside it that it
 * spills to, or, for a lake that never fills to its rim, its own lowest
 * cell. `order` lists the land cells.
 */
export type Drainage = {
  readonly ground: Float32Array;
  readonly surface: Float32Array;
  readonly receiver: Int32Array;
  readonly discharge: Float32Array;
  readonly lake: Int32Array;
  readonly order: Int32Array;
};

/**
 * What shapes a world's waters beyond its ground: `shed` at a direction
 * standing at a height, metres; `wander`, a value on `[−1, 1)` per cell, the
 * world's own; and `lakeDepth`, how far over its ground a filled depression
 * must stand somewhere to be a lake, metres.
 */
type Waters = {
  readonly shed: (p: Vec3, height: number) => Shed;
  readonly wander: (cell: number) => number;
  readonly lakeDepth: number;
};

/**
 * How much higher than its receiver a cell of filled ground stands, metres,
 * about: `wander` scales it per cell between `1 ∓ WANDER`, so water crosses
 * flat ground by a wandering path rather than along the grid.
 */
const FALL = 0.01;
const WANDER = 0.8;
export const SECONDS_A_YEAR = 31_557_600;
const UNIFORM: Shed = { runoff: 1000, loss: 0 };
/** What a lake's bed lets through, millimetres a year over its face. */
const SEEP = 1000;

/** A binary min-heap of cells by their key in `keys`, ties to the lower cell. */
function cellHeap(keys: Float32Array) {
  const heap: number[] = [];
  const before = (a: number, b: number) => {
    const ka = keys[a] ?? 0;
    const kb = keys[b] ?? 0;
    return ka < kb || (ka === kb && a < b);
  };
  const at = (i: number) => heap[i] ?? 0;
  return {
    get size() {
      return heap.length;
    },
    push(cell: number) {
      let i = heap.length;
      heap.push(cell);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (!before(cell, at(parent))) break;
        heap[i] = at(parent);
        i = parent;
      }
      heap[i] = cell;
    },
    pop(): number {
      const top = at(0);
      const last = heap.pop() ?? 0;
      const size = heap.length;
      if (size === 0) return top;
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= size) break;
        if (child + 1 < size && before(at(child + 1), at(child))) child += 1;
        if (!before(at(child), last)) break;
        heap[i] = at(child);
        i = child;
      }
      heap[i] = last;
      return top;
    },
  };
}

/**
 * The drainage of the world whose ground stands at `ground[cell]` metres at
 * each cell of the grid at `level` (`cellGrounds` reads one), sea where that
 * is not above zero: a priority flood inwards
 * from the sea, each cell draining to the one the flood reached it from. A
 * deep enough depression with water to spare is a lake; one whose water the
 * air takes before it fills is a closed basin, its floor draining to a lake
 * at its bottom, or to a dry pan where even a cell of water would not last.
 */
export function buildDrainage(
  ground: Float32Array,
  level: number,
  {
    shed: shedAt = () => UNIFORM,
    wander = () => 0,
    lakeDepth = 40,
  }: Partial<Waters> = {},
): Drainage {
  const cells = cellCount(level);
  if (ground.length !== cells)
    throw new RangeError(`${ground.length} grounds for ${cells} cells`);
  const surface = new Float32Array(cells);
  const receiver = new Int32Array(cells).fill(NOWHERE);
  const discharge = new Float32Array(cells);
  const lake = new Int32Array(cells).fill(NOWHERE);
  const reached = new Uint8Array(cells);
  const heap = cellHeap(surface);
  const ring = new Int32Array(8);
  let land = 0;
  for (let cell = 0; cell < cells; cell += 1) {
    if ((ground[cell] ?? 0) > 0) land += 1;
    else reached[cell] = 1;
  }
  /** The sea cells the flood starts from: those in a land cell's ring. */
  const offshore = new Uint8Array(cells);
  for (let cell = 0; cell < cells; cell += 1) {
    if (reached[cell] === 1) continue;
    const count = neighbours(level, cell, ring);
    for (let k = 0; k < count; k += 1) {
      const next = ring[k] ?? 0;
      if (reached[next] !== 1 || offshore[next] === 1) continue;
      offshore[next] = 1;
      heap.push(next);
    }
  }
  /** Floods on from the heap's cells over every cell not yet reached, appending to `into`; `popped` hears each cell as the flood passes it. */
  const flood = (
    into: Int32Array | number[],
    from: number,
    popped?: (cell: number) => void,
  ): number => {
    let filled = from;
    while (heap.size > 0) {
      const cell = heap.pop();
      popped?.(cell);
      const count = neighbours(level, cell, ring);
      for (let k = 0; k < count; k += 1) {
        const next = ring[k] ?? 0;
        if (reached[next] === 1) continue;
        reached[next] = 1;
        const standing = ground[next] ?? 0;
        const floor = surface[cell] ?? 0;
        surface[next] =
          standing > floor + 2 * FALL
            ? standing
            : Math.max(standing, floor + FALL * (1 + WANDER * wander(next)));
        receiver[next] = cell;
        into[filled] = next;
        filled += 1;
        heap.push(next);
      }
    }
    return filled;
  };
  const order = new Int32Array(land);
  const drained = order.subarray(0, flood(order, 0));

  /** Per filled cell, the cell its depression spills to. */
  const basin = new Int32Array(cells).fill(NOWHERE);
  /** Per depression, by the cell it spills to: its cells in flood order and its greatest depth. */
  const basins = new Map<number, { cells: number[]; deepest: number }>();
  for (const cell of drained) {
    const depth = (surface[cell] ?? 0) - (ground[cell] ?? 0);
    if (depth <= 0) continue;
    const to = receiver[cell] ?? NOWHERE;
    const above = basin[to] ?? NOWHERE;
    const outlet = above === NOWHERE ? to : above;
    basin[cell] = outlet;
    const held = basins.get(outlet);
    if (held) {
      held.cells.push(cell);
      held.deepest = Math.max(held.deepest, depth);
    } else basins.set(outlet, { cells: [cell], deepest: depth });
  }
  for (const [outlet, held] of basins) {
    if (held.deepest >= lakeDepth) continue;
    for (const cell of held.cells) basin[cell] = NOWHERE;
    basins.delete(outlet);
  }

  const perYear = (cell: number) =>
    cellArea(level, cell) / SECONDS_A_YEAR / 1000;
  const shedOf = (cell: number) =>
    shedAt(cellCentre(level, cell), ground[cell] ?? 0);
  /** Per lake, the water reaching its rim; per cell of one, what enters it from outside. */
  const spilling = new Map<number, number>();
  const entering = new Map<number, number>();
  const add = (to: Map<number, number>, key: number, water: number) =>
    to.set(key, (to.get(key) ?? 0) + water);

  /**
   * Settles the depression spilling to `outlet` once all its water is
   * counted: a lake to its rim where the water outdoes the air and the
   * seeping, a closed basin where the air alone takes it all, and plain
   * ground the water crosses in between.
   */
  const settle = (outlet: number, members: readonly number[]) => {
    const arriving = spilling.get(outlet) ?? 0;
    let lost = 0;
    let seeped = 0;
    for (const cell of members) {
      lost += shedOf(cell).loss * perYear(cell);
      seeped += SEEP * perYear(cell);
    }
    if (arriving >= lost) {
      const full = arriving >= lost + seeped;
      if (full) for (const cell of members) lake[cell] = outlet;
      discharge[outlet] =
        (discharge[outlet] ?? 0) + arriving - (full ? lost : 0);
      return;
    }
    let sink = outlet;
    for (const cell of members) {
      reached[cell] = 0;
      if (sink === outlet || (ground[cell] ?? 0) < (ground[sink] ?? 0))
        sink = cell;
    }
    reached[sink] = 1;
    surface[sink] = ground[sink] ?? 0;
    heap.push(sink);
    let filling = true;
    let taken = 0;
    let shore = surface[sink] ?? 0;
    const flooded: number[] = [];
    flood(flooded, 0, (cell) => {
      const loss = shedOf(cell).loss * perYear(cell);
      filling &&= taken + loss / 2 <= arriving;
      if (!filling) return;
      taken += loss;
      shore = surface[cell] ?? 0;
      lake[cell] = sink;
    });
    receiver[sink] = NOWHERE;
    for (const cell of members) {
      discharge[cell] =
        shedOf(cell).runoff * perYear(cell) + (entering.get(cell) ?? 0);
      if (lake[cell] !== sink) continue;
      surface[cell] = shore;
      receiver[cell] = NOWHERE;
    }
    for (const cell of flooded.toReversed()) {
      const to = receiver[cell] ?? NOWHERE;
      if (to !== NOWHERE)
        discharge[to] = (discharge[to] ?? 0) + (discharge[cell] ?? 0);
    }
  };

  for (let k = drained.length - 1; k >= 0; k -= 1) {
    const cell = drained[k] ?? 0;
    const leaving =
      (discharge[cell] ?? 0) + shedOf(cell).runoff * perYear(cell);
    discharge[cell] = leaving;
    const to = receiver[cell] ?? NOWHERE;
    const own = basin[cell] ?? NOWHERE;
    if (own !== NOWHERE && to === own) add(spilling, own, leaving);
    else {
      discharge[to] = (discharge[to] ?? 0) + leaving;
      const into = basin[to] ?? NOWHERE;
      if (into !== NOWHERE && into !== own) add(entering, to, leaving);
    }
    const held = own === NOWHERE ? undefined : basins.get(own);
    if (held?.cells[0] === cell) settle(own, held.cells);
  }
  return { ground, surface, receiver, discharge, lake, order: drained };
}
