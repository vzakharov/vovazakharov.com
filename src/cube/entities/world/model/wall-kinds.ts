import { cutKind, doorwayOf, isPassable, type WallKind } from './doorways';
import {
  type Partition,
  passageOf,
  type RolledMaze,
  type Wall,
  wallOf,
} from './maze';
import { isRestroomDoor } from './restroom';

/**
 * What stands in `wall` of floor `n`: as the maze and its doorways cut it, but
 * for the way into a restroom, which is a door whatever it was cut as.
 */
function kindOf(rolled: RolledMaze, n: number, wall: Wall): WallKind {
  const cut = cutKind(rolled, n, wall);
  const { across, x, y } = wall;
  return isPassable(cut) &&
    isRestroomDoor(rolled, { n, x, y, isEast: across === 'east' })
    ? 'door'
    : cut;
}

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

/** An opening cut through a partition's walls: the wall, and what stands in it. */
export type Opened = Wall & { kind: Exclude<WallKind, 'wall'> };

/**
 * Every way through `partition` a body can take, a door opened on the way
 * among them: its native passage and its doorway, two at most, whatever its
 * length. A portal is no way through, for it leads elsewhere.
 */
export const openingsOf = (
  rolled: RolledMaze,
  partition: Partition,
): Opened[] =>
  [passageOf(rolled, partition), doorwayOf(rolled, partition)].flatMap(
    (offset) => {
      if (offset === null) return [];
      const wall = wallOf(partition, offset);
      const kind = kindOf(rolled, partition.n, wall);
      return kind === 'wall' ? [] : [{ ...wall, kind }];
    },
  );
