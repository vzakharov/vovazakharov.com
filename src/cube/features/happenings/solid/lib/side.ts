import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import {
  cross,
  offSlant,
  plus,
  type Setting,
  slantLine,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

/** A room's sides by their place in the world's step order. */
export const SIDES = [0, 1, 2, 3] as const;
export type Side = (typeof SIDES)[number];

/**
 * A side of a room as a frame to build on: `base` is the end of the room's
 * edge that `along` runs from, a room side long, and `into` points into the
 * room, so that `along × up = into`.
 */
export type SideFrame = { base: Vec3; along: Vec3; into: Vec3 };

export const SIDE_FRAMES: Readonly<Record<Side, SideFrame>> = {
  0: { base: [1, 0, 0], along: [0, 0, 1], into: [-1, 0, 0] },
  1: { base: [1, 0, 1], along: [-1, 0, 0], into: [0, 0, -1] },
  2: { base: [0, 0, 1], along: [0, 0, -1], into: [1, 0, 0] },
  3: { base: [0, 0, 0], along: [1, 0, 0], into: [0, 0, 1] },
};

/** The side across the room from `side`. */
export const facing = (side: Side): Side => SIDES[(side + 2) % 4] ?? side;

/** The side after `side`, whose `along` starts at the corner `side`'s ends at. */
export const next = (side: Side): Side => SIDES[(side + 1) % 4] ?? side;

/** The side before `side`, whose `along` ends at the corner `side`'s starts at. */
export const previous = (side: Side): Side => SIDES[(side + 3) % 4] ?? side;

/** How far in from the room's edge `side` begins: a closed one at its wall's face. */
const inset = ({ closed }: Setting, side: Side): number =>
  closed[side] ? WALL_HALF : 0;

/** The point `along` the edge `frame` is of, `up` and `into` the room. */
export const spotIn = (
  { base, along: edge, into: inward }: SideFrame,
  along: number,
  up: number,
  into: number,
): Vec3 =>
  plus(
    plus(plus(base, times(edge, along)), times(UP, up)),
    times(inward, into),
  );

/** The point `along` the room's edge on `side`, `up` and `into` the room. */
export const spot = (
  side: Side,
  along: number,
  up: number,
  into: number,
): Vec3 => spotIn(SIDE_FRAMES[side], along, up, into);

/**
 * `spot` counted from where `side` begins: `out` from the wall's face on a
 * closed side, from the room's edge on an open one.
 */
export const onSide = (
  setting: Setting,
  side: Side,
  along: number,
  up: number,
  out: number,
): Vec3 => spot(side, along, up, inset(setting, side) + out);

/** Whether there is a wall on `side` at `along` to stand a thing against. */
export const isWalledAt = (
  { halves: [lefts, rights] }: Setting,
  side: Side,
  along: number,
): boolean => (along < 0.5 ? lefts : rights)[side];

/** The sides with a wall on them, if only half of one. */
export const shutSides = (setting: Setting): Side[] =>
  SIDES.filter(
    (side) => isWalledAt(setting, side, 0) || isWalledAt(setting, side, 1),
  );

/** The sides with a wall from end to end. */
export const wholeSides = (setting: Setting): Side[] =>
  SIDES.filter(
    (side) => isWalledAt(setting, side, 0) && isWalledAt(setting, side, 1),
  );

export const openSides = ({ closed }: Setting): Side[] =>
  SIDES.filter((side) => !closed[side]);

/** The one of `sides` that `chance` of `[0, 1)` falls on; null where there is none. */
export const sideAt = <Edge>(
  sides: readonly Edge[],
  chance: number,
): Edge | null => sides[Math.floor(chance * sides.length)] ?? null;

/** The sides that close a corner with the side after them. */
export const shutCorners = (setting: Setting): Side[] =>
  SIDES.filter(
    (side) =>
      isWalledAt(setting, side, 1) && isWalledAt(setting, next(side), 0),
  );

/**
 * How far in from the room's edge on `side` the middle of a ball of `radius`
 * lies at `along` when it is as near as it goes: touching whatever wall is
 * there, a slanted one included, or just wholly in the room.
 */
export function nearest(
  setting: Setting,
  side: Side,
  along: number,
  radius: number,
): number {
  const { cuts } = setting;
  const [corner, aside] =
    along < 0.5 ? [previous(side), along] : [side, 1 - along];
  return cuts[corner]
    ? 0.5 - aside + (WALL_HALF + radius) * Math.SQRT2
    : (isWalledAt(setting, side, along) ? WALL_HALF : 0) + radius;
}

/**
 * The slanted walls of a room, each as a side of it is: a room side long, its
 * middle in the wall's own, though the wall is the shorter.
 */
export const slantFrames = ({ cuts }: Setting): SideFrame[] =>
  SIDES.filter((corner) => cuts[corner]).map((corner) => {
    const [from, to] = slantLine(corner);
    const long = Math.hypot(to.u - from.u, to.v - from.v);
    const along: Vec3 = [(to.u - from.u) / long, 0, (to.v - from.v) / long];
    const middle: Vec3 = [(from.u + to.u) / 2, 0, (from.v + to.v) / 2];
    return {
      base: plus(middle, times(along, -0.5)),
      along,
      into: cross(along, UP),
    };
  });

/** `at` in a room, brought out from any slanted wall of it that is less than `clear` room sides off. */
export const offSlants = (
  { cuts }: Setting,
  [east, up, south]: Vec3,
  clear: number,
): Vec3 => {
  let at = { u: east, v: south };
  for (const corner of SIDES) {
    if (cuts[corner]) at = offSlant(at, corner, clear);
  }
  return [at.u, up, at.v];
};

/**
 * The strip of floor things go across the room on: clear of the hole in every
 * quarter, whichever way they go.
 */
const LANE = { from: 0.42, wide: 0.16 } as const;

/** A place across the lane, `chance` of `[0, 1)` of the way over it. */
export const inLane = (chance: number): number =>
  LANE.from + LANE.wide * chance;
