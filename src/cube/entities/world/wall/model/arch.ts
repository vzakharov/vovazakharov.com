import { isPassable } from '../../floor';
import type { RolledMaze } from '../../maze';
import type { DoorWall } from '../../room';
import { roomBeyond } from './portal';
import { kindIn } from './wall-kinds';

/** A floor some of whose openings are arches. */
export type WithArches = { isArch: (wall: DoorWall) => boolean };

/** Whether `wall` is an arch, which is what stands open between a station and the maze. */
export function isArch(rolled: RolledMaze, wall: DoorWall): boolean {
  const { n, x, y } = wall;
  const grounds = new Set([
    rolled.groundOf({ n, x, y }),
    rolled.groundOf(roomBeyond({ ...wall, toward: 1 })),
  ]);
  return (
    grounds.has('maze') &&
    grounds.has('station') &&
    isPassable(kindIn(rolled, wall))
  );
}
