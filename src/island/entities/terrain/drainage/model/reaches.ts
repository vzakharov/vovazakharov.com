import { type Drainage, NOWHERE, SECONDS_A_YEAR } from './drainage';
import { cellArea } from './drainage-grid';

const REACH_ENDS = ['sea', 'lake', 'river'] as const;
/** What open water loses to the air, metres a year. */
const LAKE_LOSS = 1;

/**
 * A river between two joinings: its cells downstream, the last being the cell
 * it ends in — a cell of the sea, of a lake, or of the river it joins — and
 * the water it carries into that cell, cubic metres a second.
 */
type OfCells = { readonly cells: readonly number[] };

export type Reach = OfCells & {
  readonly discharge: number;
  readonly into: (typeof REACH_ENDS)[number];
};

type RiverCut = {
  /** A cell carries a river once this much water leaves it, cubic metres a second. */
  readonly least: number;
  /** A depression is a lake where its filled surface stands this far over its ground, metres. */
  readonly lakeDepth: number;
};

/**
 * Per cell, the outlet of the lake it is in, `NOWHERE` where it is in none. A lake
 * is a whole filled depression — every cell the filling raised, draining
 * through one another to the cell they spill to, its outlet, the first one
 * downstream standing on its own ground — kept where it stands at least
 * `lakeDepth` over its ground somewhere and the water running through it
 * outdoes what its face loses to the air: a hollow in a desert stays dry.
 */
function lakeOutlets(
  { ground, surface, receiver, discharge, order }: Drainage,
  lakeDepth: number,
): Int32Array {
  const level = Math.round(Math.log2(ground.length / 6) / 2);
  const outletOf = new Int32Array(ground.length).fill(NOWHERE);
  const deepest = new Map<number, number>();
  /** Per outlet, the water its lake passes on less what its face loses, m³/s. */
  const spare = new Map<number, number>();
  for (const cell of order) {
    const depth = (surface[cell] ?? 0) - (ground[cell] ?? 0);
    if (depth <= 0) continue;
    const to = receiver[cell] ?? NOWHERE;
    const above = outletOf[to] ?? NOWHERE;
    const outlet = above === NOWHERE ? to : above;
    outletOf[cell] = outlet;
    deepest.set(outlet, Math.max(deepest.get(outlet) ?? 0, depth));
    spare.set(
      outlet,
      (spare.get(outlet) ?? 0) +
        (to === outlet ? (discharge[cell] ?? 0) : 0) -
        (LAKE_LOSS * cellArea(level, cell)) / SECONDS_A_YEAR,
    );
  }
  for (const cell of order) {
    const outlet = outletOf[cell] ?? NOWHERE;
    if (outlet === NOWHERE) continue;
    if ((deepest.get(outlet) ?? 0) < lakeDepth || (spare.get(outlet) ?? 0) < 0)
      outletOf[cell] = NOWHERE;
  }
  return outletOf;
}

/**
 * A lake: the cells it drowns, the cell just outside them its water spills
 * to, and the height its shore stands at, metres — the surface at that outlet.
 */
type Lake = OfCells & {
  readonly outlet: number;
  readonly shore: number;
};

export function lakes(drainage: Drainage, lakeDepth: number): Lake[] {
  const outletOf = lakeOutlets(drainage, lakeDepth);
  const found = new Map<number, number[]>();
  for (const cell of drainage.order) {
    const outlet = outletOf[cell] ?? NOWHERE;
    if (outlet === NOWHERE) continue;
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
  { least, lakeDepth }: RiverCut,
): Reach[] {
  const { receiver, discharge, order } = drainage;
  const outletOf = lakeOutlets(drainage, lakeDepth);
  const lake = (cell: number) => cell !== NOWHERE && outletOf[cell] !== NOWHERE;
  const river = (cell: number) =>
    cell !== NOWHERE &&
    receiver[cell] !== NOWHERE &&
    !lake(cell) &&
    (discharge[cell] ?? 0) >= least;
  /** How many rivers enter each cell, a lake's outflow counting as two. */
  const entering = new Uint8Array(receiver.length);
  for (const cell of order) {
    const to = receiver[cell] ?? NOWHERE;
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
      const next = receiver[cell] ?? NOWHERE;
      cells.push(next);
      const into = lake(next) ? 'lake' : river(next) ? null : 'sea';
      if (into !== null || starts(next)) {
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
