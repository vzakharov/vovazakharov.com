import type { Ranged } from '@/kernel/shared/typings';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { WALL_HALF } from '@/cube/entities/world';

import { type Bounds, column, overlap, turned } from '../../place';

/** A wall of a room, by its side: 0 east, 1 south, 2 west, 3 north. */
export type Side = 0 | 1 | 2 | 3;
export const SIDES = [0, 1, 2, 3] as const satisfies readonly Side[];

/** Something on one of a room's walls. */
export type OnSide = { side: Side };

/** A stretch of a wall in metres, from its left end as one facing it sees it. */
export type Run = OnSide & Ranged;

export const lengthOf = ({ from, to }: Ranged): number => to - from;

/** Where a wall's plaster starts and ends along it, in metres. */
export const ENDS: Ranged = {
  from: WALL_HALF * ROOM_METRES,
  to: (1 - WALL_HALF) * ROOM_METRES,
};

/** The floor to ceiling box over what stands `deep` metres out along `run`. */
export const footprint = ({ side, from, to }: Run, deep: number): Bounds =>
  turned(
    column(
      1 - WALL_HALF - deep / ROOM_METRES,
      from / ROOM_METRES,
      1 - WALL_HALF,
      to / ROOM_METRES,
    ),
    side,
  );

/** The stretches of the wall on `side` where something `deep` metres deep would stand in none of `taken`. */
export function freeRuns(
  side: Side,
  deep: number,
  taken: readonly Bounds[],
): Run[] {
  const strip = footprint({ side: 0, ...ENDS }, deep);
  const blocks = taken
    .map((bounds) => turned(bounds, (4 - side) % 4))
    .filter((bounds) => overlap(bounds, strip, -1e-9))
    .map(({ least, most }) => ({
      from: least[2] * ROOM_METRES,
      to: most[2] * ROOM_METRES,
    }))
    .toSorted((a, b) => a.from - b.from);
  const runs: Run[] = [];
  let { from } = ENDS;
  for (const block of [...blocks, { from: ENDS.to, to: ENDS.to }]) {
    if (block.from > from) runs.push({ side, from, to: block.from });
    from = Math.max(from, block.to);
  }
  return runs;
}
