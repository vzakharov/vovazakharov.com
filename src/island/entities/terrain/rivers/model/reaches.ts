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

export const RIVER_CUT: RiverCut = { least: 300, lakeDepth: 40 };

/** Per cell, whether it is a lake's: land drowned at least `lakeDepth` deep by the filling. */
export function lakeCells(
  { ground, surface, order }: Drainage,
  lakeDepth: number,
): Uint8Array {
  const lake = new Uint8Array(ground.length);
  for (const cell of order) {
    if ((surface[cell] ?? 0) - (ground[cell] ?? 0) >= lakeDepth) lake[cell] = 1;
  }
  return lake;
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
  const lake = lakeCells(drainage, lakeDepth);
  const river = (cell: number) =>
    cell !== SEA &&
    receiver[cell] !== SEA &&
    !lake[cell] &&
    (discharge[cell] ?? 0) >= least;
  /** How many rivers enter each cell, a lake's outflow counting as two. */
  const entering = new Uint8Array(receiver.length);
  for (const cell of order) {
    const to = receiver[cell] ?? SEA;
    if ((discharge[cell] ?? 0) < least) continue;
    entering[to] = Math.min(255, (entering[to] ?? 0) + (lake[cell] ? 2 : 1));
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
      const into = lake[next] ? 'lake' : river(next) ? null : 'sea';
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
