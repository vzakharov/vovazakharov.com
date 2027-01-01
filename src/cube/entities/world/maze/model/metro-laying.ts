import type { Random } from '@/kernel/shared/lib/mulberry32';

import { CheapestFirst } from '@/cube/shared/lib/cheapest-first';

import {
  type Border,
  borderBetween,
  borderBy,
  type Corner,
  cornerAt,
  CORNERS_ACROSS,
  isInTown,
  LATTICE_WAYS,
  placeOfCorner,
  TOWN,
  type Way,
  WAY_BACK,
  WAY_STEP,
  WAY_STRIDE,
} from './metro-lattice';

/** How much a turn adds to a way's cost, and a border's own dice at most, a border costing 1. */
const COST = { turn: 0.5, grain: 0.8 } as const;

/** Whether a way that comes to a corner by a heading may end there. */
export type IsEnd = (corner: Corner, way: Way) => boolean;
export const NO_CORNERS: ReadonlySet<Corner> = new Set();

/** A town being laid out. */
export class Laying {
  readonly lines: Array<readonly Corner[]> = [];
  private readonly laid = new Set<Border>();
  private readonly met = new Set<Corner>();
  private readonly grain: readonly number[];

  constructor(random: Random) {
    this.grain = Array.from(
      { length: 2 * CORNERS_ACROSS * CORNERS_ACROSS },
      () => random(),
    );
  }

  isMet(corner: Corner): boolean {
    return this.met.has(corner);
  }

  keep(line: readonly Corner[]): void {
    this.lines.push(line);
    for (const [nth, corner] of line.entries()) {
      this.met.add(corner);
      const next = line[nth + 1];
      if (next !== undefined) this.laid.add(borderBetween(corner, next));
    }
  }

  /**
   * The cheapest way on from `from`, leaving it by `out` if told, to where
   * `isEnd`, past none of `own`; null where there is none.
   */
  route(
    from: Corner,
    isEnd: IsEnd,
    own: ReadonlySet<Corner> = NO_CORNERS,
    out: Way | null = null,
  ): Corner[] | null {
    type Step = { corner: Corner; way: Way; cost: number; was: Step | null };
    const open = new CheapestFirst<Step>();
    const done = new Set<number>();
    const goOn = (was: Step | null, corner: Corner, way: Way, cost: number) => {
      const [x, y] = placeOfCorner(corner);
      const [nx, ny] = [x + WAY_STEP[way][0], y + WAY_STEP[way][1]];
      if (nx < 0 || ny < 0 || nx > TOWN || ny > TOWN) return;
      const [next, border] = [cornerAt(nx, ny), borderBy(corner, way)];
      if (this.laid.has(border) || own.has(next)) return;
      // A town's side is only ever come to at its gate, which is an end.
      if (!isInTown(next) && !isEnd(next, way)) return;
      const grain = this.grain[border] ?? 0;
      open.add({
        corner: next,
        way,
        cost: cost + 1 + grain * COST.grain,
        was,
      });
    };
    for (const way of out === null ? LATTICE_WAYS : [out])
      goOn(null, from, way, 0);
    for (;;) {
      const at = open.take();
      if (at === null) return null;
      const state = at.corner * LATTICE_WAYS.length + at.way;
      if (done.has(state)) continue;
      done.add(state);
      if (isEnd(at.corner, at.way)) {
        const path: Corner[] = [];
        for (let back: Step | null = at; back !== null; back = back.was)
          path.push(back.corner);
        path.push(from);
        // A way that comes back on itself is no line.
        return new Set(path).size === path.length ? path.toReversed() : null;
      }
      for (const way of LATTICE_WAYS) {
        const isTurn = way !== at.way;
        // Straight on past another line would cross it.
        if (way === WAY_BACK[at.way] || (!isTurn && this.met.has(at.corner)))
          continue;
        goOn(at, at.corner, way, at.cost + (isTurn ? COST.turn : 0));
      }
    }
  }

  /** The corners inside the town with a border or more to the nearest line, `own` counted as one, and how many. */
  far(own: Iterable<Corner> = []): Array<readonly [Corner, number]> {
    const far = new Int8Array(CORNERS_ACROSS * CORNERS_ACROSS).fill(-1);
    const reached = [...this.met, ...own];
    for (const corner of reached) far[corner] = 0;
    const off: Array<readonly [Corner, number]> = [];
    for (const corner of reached) {
      for (const way of LATTICE_WAYS) {
        const next = corner + WAY_STRIDE[way];
        if (far[next] !== -1 || !isInTown(next)) continue;
        const borders = (far[corner] ?? 0) + 1;
        far[next] = borders;
        reached.push(next);
        off.push([next, borders]);
      }
    }
    return off;
  }
}
