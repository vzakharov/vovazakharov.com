import { mulberry32, type Random } from '@/kernel/shared/lib/mulberry32';

import { memo } from '@/dice/shared/lib/memo';

import type { Dice, Leveled } from './maze-dice';
import { BEYOND, isOnFloor } from './maze-owners';
import {
  farRoom,
  mazeWallKey,
  type Region,
  type Regions,
  roomOfWall,
  sideOfWall,
  spotIn,
  type Wall,
  wallAt,
  wallSpot,
} from './maze-regions';
import type { Cell } from './room';

/** The arms of the cross that quarters a block of cells, in the order the dice number them. */
export const EDGES = ['north', 'south', 'west', 'east'] as const;
export type Edge = (typeof EDGES)[number];

/**
 * One arm of a block's cross: the border between two of the block's quarters,
 * `2^level` cells long, a block of `level` being twice that across.
 */
export type Arm = Leveled & { arm: Edge };

/** So many cells down an arm, from its north or west end. */
export type Along = { along: bigint };

/** Where on an arm two cells meet. */
type Meeting = Along & { arm: Arm };

export const armKey = ({ n, level, x, y, arm }: Arm): string =>
  `${n}/${level}/${x}/${y}/${arm}`;

const WORD = 2 ** 32;

/** An integer uniform on `[0, count)`, two draws wide so that it reaches along the longest arm. */
export function drawnBelow(random: Random, count: bigint): bigint {
  const high = BigInt(Math.floor(random() * WORD));
  const low = BigInt(Math.floor(random() * WORD));
  return (((high << 32n) | low) * count) >> 64n;
}

/** The two cells either side of `arm`, `along` cells down it, the west or north one first. */
export function cellsAt(
  { level, x, y, arm }: Arm,
  along: bigint,
): readonly [Cell, Cell] {
  const half = 1n << BigInt(level);
  const [west, north] = [2n * half * x, 2n * half * y];
  const [midEast, midSouth] = [west + half, north + half];
  if (arm === 'north' || arm === 'south') {
    const at = (arm === 'north' ? north : midSouth) + along;
    return [
      { x: midEast - 1n, y: at },
      { x: midEast, y: at },
    ];
  }
  const at = (arm === 'west' ? west : midEast) + along;
  return [
    { x: at, y: midSouth - 1n },
    { x: at, y: midSouth },
  ];
}

/** Where cell `a` meets the next cell `b` east or south of it; null for two that meet at a corner or not at all. */
function meetingOf(n: number, a: Cell, b: Cell): Meeting | null {
  const isEast = a.y === b.y;
  const [near, far] = isEast ? [a.x, b.x] : [a.y, b.y];
  if (far - near !== 1n || (!isEast && a.x !== b.x)) return null;
  // The two are in one block first where their line's lowest one-bit goes.
  let level = 0;
  while (((far >> BigInt(level)) & 1n) === 0n) level += 1;
  const [bits, block] = [BigInt(level), BigInt(level + 1)];
  const along = isEast ? a.y : a.x;
  const isSecond = ((along >> bits) & 1n) === 1n;
  const [first, second] = isEast
    ? (['north', 'south'] as const)
    : (['west', 'east'] as const);
  return {
    arm: {
      n,
      level,
      x: a.x >> block,
      y: a.y >> block,
      arm: isSecond ? second : first,
    },
    along: along & ((1n << bits) - 1n),
  };
}

/** Where the regions of cells `a` and `b` meet; null for two that only meet by bending. */
export const meetingAt = (n: number, a: Cell, b: Cell): Meeting | null =>
  // A bent border may turn back on itself, its west side to the east.
  meetingOf(n, a, b) ?? meetingOf(n, b, a);

export const armLength = ({ level }: Arm): bigint => 1n << BigInt(level);

export type Arms = {
  /** How far down `arm` its gate is, or null on the one arm of a block's four that has none. */
  gateAlong: (arm: Arm) => bigint | null;
  /** The wall of `arm` that is a corridor, if its gate is `along` it. */
  gateAt: (arm: Arm, along: bigint) => Wall | null;
  /** Every wall between the two regions `along` cells down `arm`, in the order of their keys as text. */
  borderAt: (arm: Arm, along: bigint) => readonly Wall[];
  /** Whether `wall` is a corridor of the maze, a doorway being none. */
  isPassage: (n: number, wall: Wall) => boolean;
  /** The same of a wall in `region`'s count, inside or near it, the floor's own outer walls among them. */
  isPassageBy: (region: Region, wall: number) => boolean;
};

export function arms(
  rolled: Dice['bent'],
  { ownerOf, regionOf }: Regions,
): Arms {
  const gates = memo<Wall | null>();

  function gateAlong({ arm, ...block }: Arm): bigint | null {
    const random = mulberry32(rolled.block.at(block));
    const at = EDGES.indexOf(arm);
    if (at === Math.floor(random() * EDGES.length)) return null;
    const length = 1n << BigInt(block.level);
    const drawn = EDGES.slice(0, at + 1).map(() => drawnBelow(random, length));
    return drawn.at(-1) ?? null;
  }

  function borderAt(arm: Arm, along: bigint): readonly Wall[] {
    const region = regionOf(arm.n, cellsAt(arm, along)[0]);
    const isUpright = arm.arm === 'north' || arm.arm === 'south';
    const beyond = region.cellStep + (isUpright ? BEYOND.east : BEYOND.south);
    const walls = region.borders.get(beyond);
    if (walls === undefined) {
      throw new Error(`Two regions of ${armKey(arm)} do not touch at ${along}`);
    }
    return walls
      .map((at) => wallAt(region, at))
      .map((wall) => ({ wall, key: mazeWallKey(wall) }))
      .toSorted((a, b) => (a.key < b.key ? -1 : 1))
      .map(({ wall }) => wall);
  }

  const gateAt = (arm: Arm, along: bigint): Wall | null =>
    gates(`${armKey(arm)}/${along}`, () => {
      if (gateAlong(arm) !== along) return null;
      const walls = borderAt(arm, along);
      const random = mulberry32(
        rolled.slot.at({ ...arm, arm: EDGES.indexOf(arm.arm), i: -1n }),
      );
      return walls[Math.floor(random() * walls.length)] ?? null;
    });

  function isPassage(n: number, wall: Wall): boolean {
    const [a, b] = [ownerOf(n, wall), ownerOf(n, farRoom(wall))];
    if (a.x === b.x && a.y === b.y) {
      const region = regionOf(n, a);
      return region.passages.has(wallSpot(spotIn(region, wall), wall.across));
    }
    const meeting = meetingAt(n, a, b);
    const gate = meeting === null ? null : gateAt(meeting.arm, meeting.along);
    return gate !== null && mazeWallKey(gate) === mazeWallKey(wall);
  }

  function isPassageBy(region: Region, wall: number): boolean {
    const { plot, passages, isIn } = region;
    const spot = roomOfWall(wall);
    const beyond = spot + BEYOND[sideOfWall(wall)];
    if (isIn.has(spot) && isIn.has(beyond)) return passages.has(wall);
    if (!isOnFloor(plot, spot) || !isOnFloor(plot, beyond)) return false;
    return isPassage(plot.n, wallAt(region, wall));
  }

  return { gateAlong, gateAt, borderAt, isPassage, isPassageBy };
}
