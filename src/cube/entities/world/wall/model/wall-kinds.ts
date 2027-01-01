import { isPassable, type Wall, type WallKind } from '../../floor';
import type { RolledMaze } from '../../maze';
import type { DoorWall } from '../../room';
import { isRestroomDoor } from './restroom';

/**
 * What stands in `wall` of floor `n`: as it is `cut`, but for the way into a
 * restroom, which is a door whatever it was cut as.
 */
export function kindOf(
  rolled: RolledMaze,
  n: number,
  wall: Wall,
  cut = rolled.cutKind(n, wall),
): WallKind {
  const { across, x, y } = wall;
  return isPassable(cut) &&
    isRestroomDoor(rolled, { n, x, y, isEast: across === 'east' })
    ? 'door'
    : cut;
}

/** What stands in `wall`, one between two rooms of its floor. */
export const kindIn = (
  rolled: RolledMaze,
  { n, x, y, isEast }: DoorWall,
): WallKind => kindOf(rolled, n, { across: isEast ? 'east' : 'south', x, y });

/** The kind of the wall between `(x, y)` and `(x + 1, y)` on floor `n`. */
export const eastKind = (
  rolled: RolledMaze,
  n: number,
  x: bigint,
  y: bigint,
): WallKind => kindOf(rolled, n, { across: 'east', x, y });

/** The kind of the wall between `(x, y)` and `(x, y + 1)` on floor `n`. */
export const southKind = (
  rolled: RolledMaze,
  n: number,
  x: bigint,
  y: bigint,
): WallKind => kindOf(rolled, n, { across: 'south', x, y });

/** Whether the wall east of `(x, y)` lets a body and an eye through. */
export const isPassableEast = (
  rolled: RolledMaze,
  n: number,
  x: bigint,
  y: bigint,
): boolean => isPassable(eastKind(rolled, n, x, y));

/** Whether the wall south of `(x, y)` lets a body and an eye through. */
export const isPassableSouth = (
  rolled: RolledMaze,
  n: number,
  x: bigint,
  y: bigint,
): boolean => isPassable(southKind(rolled, n, x, y));
