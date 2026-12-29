import type { Ranged } from '@/kernel/shared/typings';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { type Quad, WALL_HALF } from '@/cube/entities/world';

import {
<<<<<<< HEAD
  type Bounds,
  column,
  overlap,
  type RoomSide,
  turnedBounds,
} from '../../place';

=======
  againstWall,
  type Bounds,
  carriedQuads,
  column,
  overlap,
  turned,
  unhidden,
} from '../../place';

/** A wall of a room, by its side: 0 east, 1 south, 2 west, 3 north. */
type RoomSide = 0 | 1 | 2 | 3;
>>>>>>> origin/main
const ROOM_SIDES = [0, 1, 2, 3] as const satisfies readonly RoomSide[];

/** Something on one of a room's walls. */
export type OnWall = { wall: RoomSide };

/** Where along its wall the middle of something is, in metres from the left end. */
export type Midway = { midway: number };

/** A stretch of a wall in metres, from its left end as one facing it sees it. */
export type Run = OnWall & Ranged;

export const longOf = ({ from, to }: Ranged): number => to - from;

export const midwayOf = ({ from, to }: Ranged): number => (from + to) / 2;

/** Where a wall's plaster starts and ends along it, in metres. */
export const PLASTER: Ranged = {
  from: WALL_HALF * ROOM_METRES,
  to: (1 - WALL_HALF) * ROOM_METRES,
};

/** `quads` in the room's frame from `wall`'s, `along` it in metres from its left end. */
export function hungOn(
  { wall }: OnWall,
  quads: readonly Quad[],
  along = 0,
): Quad[] {
  const { point, direction } = againstWall(
    wall,
    along / ROOM_METRES,
    WALL_HALF,
  );
  return carriedQuads(unhidden(quads, true), point, direction);
}

/** The floor to ceiling box over what stands `deep` metres out along `run`. */
export const footprint = ({ wall, from, to }: Run, deep: number): Bounds =>
  turnedBounds(
    column(
      1 - WALL_HALF - deep / ROOM_METRES,
      from / ROOM_METRES,
      1 - WALL_HALF,
      to / ROOM_METRES,
    ),
    wall,
  );

/** The stretches of `wall` where something `deep` metres deep would stand in none of `taken`. */
function freeOn(wall: RoomSide, deep: number, taken: readonly Bounds[]): Run[] {
  const strip = footprint({ wall: 0, ...PLASTER }, deep);
  const blocks = taken
    .map((bounds) => turnedBounds(bounds, (4 - wall) % 4))
    .filter((bounds) => overlap(bounds, strip, -1e-9))
    .map(({ least, most }) => ({
      from: least[2] * ROOM_METRES,
      to: most[2] * ROOM_METRES,
    }))
    .toSorted((a, b) => a.from - b.from);
  const { from: start, to: end } = PLASTER;
  const runs: Run[] = [];
  let from = start;
  for (const block of [...blocks, { from: end, to: end }]) {
    if (block.from > from) runs.push({ wall, from, to: block.from });
    from = Math.max(from, block.to);
  }
  return runs;
}

/** `freeOn` every wall of the room. */
export const freeRuns = (deep: number, taken: readonly Bounds[]): Run[] =>
  ROOM_SIDES.flatMap((wall) => freeOn(wall, deep, taken));

/** How far off a corner, in metres, whatever hangs on a wall keeps: past the pillar in it. */
const CORNER = 0.26;

/** The parts of `freeRuns` at least `least` metres long clear of the pillars in the corners. */
export const hangingRuns = (
  deep: number,
  taken: readonly Bounds[],
  least: number,
): Run[] =>
  freeRuns(deep, taken)
    .map(({ wall, from, to }) => ({
      wall,
      from: Math.max(from, CORNER),
      to: Math.min(to, ROOM_METRES - CORNER),
    }))
    .filter((run) => longOf(run) >= least);

/** Where in the room, `[east, south]` in metres, the middle of `run` is. */
function spotOf(run: Run): readonly [number, number] {
  const { least, most } = footprint(run, 0.1);
  return [
    ((least[0] + most[0]) / 2) * ROOM_METRES,
    ((least[2] + most[2]) / 2) * ROOM_METRES,
  ];
}

/** How far apart the middles of two stretches of wall are, in metres. */
export function apart(a: Run, b: Run): number {
  const [[x, z], [u, v]] = [spotOf(a), spotOf(b)];
  return Math.hypot(x - u, z - v);
}
