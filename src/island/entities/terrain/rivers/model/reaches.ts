import { type Drainage, SEA } from './drainage';

export const REACH_ENDS = ['sea', 'lake', 'river'] as const;

/**
 * A river between two joinings: its cells downstream, the last being the cell
 * it ends in — a cell of the sea, of a lake, or of the river it joins — and
 * the water it carries into that cell, cubic metres a second.
 */
export type Reach = {
  readonly cells: readonly number[];
  readonly discharge: number;
  readonly into: (typeof REACH_ENDS)[number];
};

export type RiverCut = {
  /** A cell carries a river once this much water leaves it, cubic metres a second. */
  readonly least: number;
  /** A depression is a lake where its filled surface stands this far over its ground, metres. */
  readonly lakeDepth: number;
};

export const RIVER_CUT: RiverCut = { least: 300, lakeDepth: 120 };

/**
 * Per cell, the outlet of the lake it is in, `SEA` where it is in none. A lake
 * is a whole filled depression — every cell the filling raised, draining
 * through one another to the cell they spill to, its outlet, the first one
 * downstream standing on its own ground — kept where it stands at least
 * `lakeDepth` over its ground somewhere.
 */
function lakeOutlets(
  { ground, surface, receiver, order }: Drainage,
  lakeDepth: number,
): Int32Array {
  const outletOf = new Int32Array(ground.length).fill(SEA);
  const deepest = new Map<number, number>();
  for (const cell of order) {
    const depth = (surface[cell] ?? 0) - (ground[cell] ?? 0);
    if (depth <= 0) continue;
    const to = receiver[cell] ?? SEA;
    const above = outletOf[to] ?? SEA;
    const outlet = above === SEA ? to : above;
    outletOf[cell] = outlet;
    deepest.set(outlet, Math.max(deepest.get(outlet) ?? 0, depth));
  }
  for (const cell of order) {
    const outlet = outletOf[cell] ?? SEA;
    if (outlet !== SEA && (deepest.get(outlet) ?? 0) < lakeDepth)
      outletOf[cell] = SEA;
  }
  return outletOf;
}

/**
 * A lake: the cells it drowns, the cell just outside them its water spills
 * to, and the height its shore stands at, metres — the surface at that outlet.
 */
export type Lake = {
  readonly outlet: number;
  readonly shore: number;
  readonly cells: readonly number[];
};

export function lakes(drainage: Drainage, lakeDepth: number): Lake[] {
  const outletOf = lakeOutlets(drainage, lakeDepth);
  const found = new Map<number, number[]>();
  for (const cell of drainage.order) {
    const outlet = outletOf[cell] ?? SEA;
    if (outlet === SEA) continue;
    const cells = found.get(outlet);
    if (cells) cells.push(cell);
    else found.set(outlet, [cell]);
  }
  return [...found].map(([outlet, cells]) => ({
    outlet,
    shore: drainage.surface[outlet] ?? 0,
    cells,
  }));
}

/**
 * The rivers of `drainage` as reaches, every river cell in exactly one reach
 * as other than its last cell. A reach starts where a river does: at its
 * head, below a joining, and where it leaves a lake.
 */
export function reaches(
  drainage: Drainage,
  { least, lakeDepth }: RiverCut = RIVER_CUT,
): Reach[] {
  const { receiver, discharge, order } = drainage;
  const outletOf = lakeOutlets(drainage, lakeDepth);
  const lake = (cell: number) => cell !== SEA && outletOf[cell] !== SEA;
  const river = (cell: number) =>
    cell !== SEA &&
    receiver[cell] !== SEA &&
    !lake(cell) &&
    (discharge[cell] ?? 0) >= least;
  /** How many rivers enter each cell, a lake's outflow counting as two. */
  const entering = new Uint8Array(receiver.length);
  for (const cell of order) {
    const to = receiver[cell] ?? SEA;
    if ((discharge[cell] ?? 0) < least) continue;
    entering[to] = Math.min(255, (entering[to] ?? 0) + (lake(cell) ? 2 : 1));
  }
  const starts = (cell: number) => river(cell) && entering[cell] !== 1;
  const found: Reach[] = [];
  for (const head of order) {
    if (!starts(head)) continue;
    const cells = [head];
    let cell = head;
    for (;;) {
      const next = receiver[cell] ?? SEA;
      cells.push(next);
      const into = lake(next) ? 'lake' : river(next) ? null : 'sea';
      if (into ?? starts(next)) {
        found.push({
          cells,
          discharge: discharge[cell] ?? 0,
          into: into ?? 'river',
        });
        break;
      }
      cell = next;
    }
  }
  return found;
}
