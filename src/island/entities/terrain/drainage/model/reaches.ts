import { type Drainage, NOWHERE } from './drainage';

const REACH_ENDS = ['sea', 'lake', 'river', 'pan'] as const;

/**
 * A river between two joinings: its cells downstream, the last being the cell
 * it ends in — a cell of the sea, of a lake, of the river it joins, or the dry
 * pan at the bottom of a closed basin — and the water it carries into that
 * cell, cubic metres a second.
 */
type OfCells = { readonly cells: readonly number[] };

export type Reach = OfCells & {
  readonly discharge: number;
  readonly into: (typeof REACH_ENDS)[number];
};

/**
 * A lake: the cells it drowns, the cell just outside them its water spills
 * to — `NOWHERE` for a lake the air empties before it reaches its rim — and
 * the height its shore stands at, metres.
 */
type Lake = OfCells & {
  readonly outlet: number;
  readonly shore: number;
};

export function lakes({ lake, surface, order }: Drainage): Lake[] {
  const found = new Map<number, number[]>();
  for (const cell of order) {
    const id = lake[cell] ?? NOWHERE;
    if (id === NOWHERE) continue;
    const cells = found.get(id);
    if (cells) cells.push(cell);
    else found.set(id, [cell]);
  }
  return [...found].map(([id, cells]) => ({
    outlet: lake[id] === id ? NOWHERE : id,
    shore: surface[id] ?? 0,
    cells,
  }));
}

/**
 * The rivers of `drainage` as reaches, every river cell in exactly one reach
 * as other than its last cell. A reach starts where a river does: at its
 * head, below a joining, and where it leaves a lake. A cell carries a river
 * once `least` cubic metres a second leave it.
 */
export function reaches(
  { ground, receiver, discharge, lake: lakeOf, order }: Drainage,
  least: number,
): Reach[] {
  const lake = (cell: number) => cell !== NOWHERE && lakeOf[cell] !== NOWHERE;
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
      const dry = (ground[next] ?? 0) > 0 ? 'pan' : 'sea';
      const into = lake(next) ? 'lake' : river(next) ? null : dry;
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
