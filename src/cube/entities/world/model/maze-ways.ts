import type { Facing } from './door';
import type { WallKind } from './doorways';
import type { RolledMaze } from './maze';
import { type Arm, cellsAt } from './maze-arms';
import { STEPS_ROUND } from './maze-owners';
import { spotIn, type Wall, wallAt, wallBetween } from './maze-regions';
import type { Cell } from './room';
import { kindOf } from './wall-kinds';

/**
 * An opening gone through, `toward` the east or south of its wall (1) or the
 * west or north (-1), and what stands in it.
 */
export type Way = Facing & {
  kind: Exclude<WallKind, 'wall'>;
};

/** `wall` gone through `toward` its far or its near room, which something is cut in. */
function wayBy(
  rolled: RolledMaze,
  n: number,
  { across, x, y }: Wall,
  toward: 1 | -1,
): Way {
  const kind = kindOf(rolled, n, { across, x, y });
  if (kind === 'wall') {
    throw new Error(`No way ${across} of (${x}, ${y}) on floor ${n}`);
  }
  return { n, x, y, isEast: across === 'east', toward, kind };
}

/**
 * The shortest way between two rooms of one region that keeps to it, opening by
 * opening, a door opened on the way among them. A portal is no way through, for
 * it leads elsewhere.
 */
export function wayWithin(
  rolled: RolledMaze,
  n: number,
  from: Cell,
  to: Cell,
): Way[] {
  const cell = rolled.ownerOf(n, from);
  const region = rolled.regionOf(n, cell);
  const doorways = rolled.doorwaysIn(n, cell);
  const isOpen = (wall: number): boolean =>
    region.passages.has(wall) || doorways.has(wall);
  const [start, goal] = [spotIn(region, from), spotIn(region, to)];
  // Every room found, and the one it was found from.
  const found = new Map([[start, start]]);
  for (const spot of found.keys()) {
    if (spot === goal) break;
    for (const step of STEPS_ROUND) {
      const beside = spot + step;
      if (found.has(beside) || !isOpen(wallBetween(spot, beside))) continue;
      found.set(beside, spot);
    }
  }
  const ways: Way[] = [];
  for (let spot = goal; spot !== start; ) {
    const before = found.get(spot);
    if (before === undefined) {
      throw new Error(
        `(${to.x}, ${to.y}) is not in the region of (${from.x}, ${from.y})`,
      );
    }
    const wall = wallAt(region, wallBetween(spot, before));
    ways.push(wayBy(rolled, n, wall, spot > before ? 1 : -1));
    spot = before;
  }
  return ways.toReversed();
}

/** The two openings an arm may have. */
export const OPENINGS = ['gate', 'doorway'] as const;
type Opening = (typeof OPENINGS)[number];

/**
 * How far down `arm` its opening is, null where it has none. A doorway's is
 * where it is cut as a rule: only `wayThrough` tells for certain, and it lays
 * the floor there.
 */
export const alongOf = (
  rolled: RolledMaze,
  arm: Arm,
  opening: Opening,
): bigint | null =>
  opening === 'gate' ? rolled.gateAlong(arm) : rolled.doorwayAlong(arm);

/** The way through `arm`'s opening out of the cell on its first side, or back; null where it has none. */
export function wayAcross(
  rolled: RolledMaze,
  arm: Arm,
  opening: Opening,
  isOnward: boolean,
): (Way & { cells: readonly [from: Cell, into: Cell] }) | null {
  const doorway = opening === 'doorway' ? rolled.doorwayOf(arm) : null;
  const along = doorway?.along ?? rolled.gateAlong(arm);
  if (along === null || (opening === 'doorway' && doorway === null))
    return null;
  const wall = doorway?.wall ?? rolled.gateAt(arm, along);
  if (wall === null) return null;
  const [first, second] = cellsAt(arm, along);
  // A bent border may turn back on itself, its first side to the east.
  const near = rolled.ownerOf(arm.n, wall);
  const isNearFirst = near.x === first.x && near.y === first.y;
  return {
    ...wayBy(rolled, arm.n, wall, isNearFirst === isOnward ? 1 : -1),
    cells: isOnward ? [first, second] : [second, first],
  };
}
