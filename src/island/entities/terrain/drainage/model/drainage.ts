import type { Vec3 } from '@/island/shared/globe';

import { cellArea, cellCentre, cellCount, neighbours } from './drainage-grid';

/** The rain over direction `p`, whose ground stands at `height` metres: millimetres a year. */
type Rain = (p: Vec3, height: number) => number;

/** The cell a cell of the sea drains to, and the lake a cell outside every lake is in. */
export const NOWHERE = -1;

/**
 * Where a world's water runs, per cell of the drainage grid.
 *
 * `surface` is the ground with every depression filled to its outlet and
 * raised just enough beyond that each land cell stands strictly above its
 * `receiver`, the cell its water leaves to (`NOWHERE` for the sea's own cells):
 * following receivers from any land cell falls all the way to the sea.
 * `discharge` is the water leaving a land cell, cubic metres a second — its
 * own rain and everything upstream of it — and, for a cell of the sea, what
 * the rivers ending in it bring. `order` lists the land cells receivers
 * first.
 */
export type Drainage = {
  readonly ground: Float32Array;
  readonly surface: Float32Array;
  readonly receiver: Int32Array;
  readonly discharge: Float32Array;
  readonly order: Int32Array;
};

/** How much higher than its receiver a cell of filled ground stands at least, metres. */
const FALL = 0.01;
export const SECONDS_A_YEAR = 31_557_600;
const UNIFORM_RAIN: Rain = () => 1000;

/** A binary min-heap of cells by key, ties to the lower cell. */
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
 * The drainage of the world whose ground stands at `heightAt(p)` metres over
 * direction `p`, sea where that is not above zero: a priority flood inwards
 * from the sea, each cell draining to the one the flood reached it from.
 */
export function buildDrainage(
  heightAt: (p: Vec3) => number,
  level: number,
  rain: Rain = UNIFORM_RAIN,
): Drainage {
  const cells = cellCount(level);
  const ground = new Float32Array(cells);
  const surface = new Float32Array(cells);
  const receiver = new Int32Array(cells).fill(NOWHERE);
  const discharge = new Float32Array(cells);
  const reached = new Uint8Array(cells);
  const heap = cellHeap(surface);
  const ring = new Int32Array(8);
  for (let cell = 0; cell < cells; cell += 1) {
    ground[cell] = heightAt(cellCentre(level, cell));
  }
  let land = 0;
  for (let cell = 0; cell < cells; cell += 1) {
    if ((ground[cell] ?? 0) > 0) {
      land += 1;
      continue;
    }
    reached[cell] = 1;
    const count = neighbours(level, cell, ring);
    if (ring.subarray(0, count).some((next) => (ground[next] ?? 0) > 0))
      heap.push(cell);
  }
  const order = new Int32Array(land);
  let ordered = 0;
  while (heap.size > 0) {
    const cell = heap.pop();
    const count = neighbours(level, cell, ring);
    for (let k = 0; k < count; k += 1) {
      const next = ring[k] ?? 0;
      if (reached[next] === 1) continue;
      reached[next] = 1;
      surface[next] = Math.max(ground[next] ?? 0, (surface[cell] ?? 0) + FALL);
      receiver[next] = cell;
      order[ordered] = next;
      ordered += 1;
      heap.push(next);
    }
  }
  const drained = order.subarray(0, ordered);
  for (let k = drained.length - 1; k >= 0; k -= 1) {
    const cell = drained[k] ?? 0;
    const fallen =
      (rain(cellCentre(level, cell), ground[cell] ?? 0) / 1000) *
      (cellArea(level, cell) / SECONDS_A_YEAR);
    const leaving = (discharge[cell] ?? 0) + fallen;
    discharge[cell] = leaving;
    const to = receiver[cell] ?? NOWHERE;
    discharge[to] = (discharge[to] ?? 0) + leaving;
  }
  return { ground, surface, receiver, discharge, order: drained };
}
