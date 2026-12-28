import { ROOM_DOORWAY, type WallSide } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  HOLE_SIDE,
  holeMiddle,
  type Quad,
  type Setting,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';

import { spun } from '../lib/spin';

/** An upright box in a room's frame, by its least and greatest corners. */
export type Bounds = { least: Vec3; most: Vec3 };

/** East, up and south, as a corner has them. */
const AXES = [0, 1, 2] as const;

/** How deep the strip along an open side is that stays clear to walk through. */
export const WALKWAY = 0.25;

/** How far round the hole and the shelf nothing stands. */
const REACH = 0.15;

/** Where signs and posters hang on a closed wall: its middle third, this high. */
export const HUNG = { from: 0.18, to: 0.42, least: 1 / 3, most: 2 / 3 };

/** How far out from a wall something still stands in front of what hangs on it. */
const IN_FRONT = 0.1;

/** The least box round `quads`. Asked tens of thousands of times as a room is stood, so it makes nothing but the box. */
export function boundsOf(quads: readonly Quad[]): Bounds {
  const least: [number, number, number] = [Infinity, Infinity, Infinity];
  const most: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const { corners } of quads) {
    for (const corner of corners) {
      for (const axis of AXES) {
        least[axis] = Math.min(least[axis], corner[axis]);
        most[axis] = Math.max(most[axis], corner[axis]);
      }
    }
  }
  return { least, most };
}

/** Whether `a` and `b` share any room, nearer than `spare` counting as sharing. */
export const overlap = (a: Bounds, b: Bounds, spare = 0): boolean =>
  AXES.every(
    (axis) =>
      a.least[axis] < b.most[axis] + spare &&
      b.least[axis] < a.most[axis] + spare,
  );

/** Whether `inner` lies within `outer`, give or take a rounding. */
export const within = (inner: Bounds, outer: Bounds): boolean =>
  AXES.every(
    (axis) =>
      inner.least[axis] > outer.least[axis] - 1e-9 &&
      inner.most[axis] < outer.most[axis] + 1e-9,
  );

/** How near a thing on the floor something on the wall may hang, to any side. */
const BESIDE = 0.06;

/** Whether a thing of `bounds` hangs on a wall, clear of the floor. */
export const hangs = ({ least }: Bounds): boolean => least[1] > 1e-6;

const footing = ({ least, most }: Bounds): Bounds =>
  column(least[0], least[2], most[0], most[2]);

/**
 * Whether one of `a` and `b` hangs on a wall where the other stands on the
 * floor: over it, behind it or hard beside it.
 */
export const crowds = (a: Bounds, b: Bounds): boolean =>
  hangs(a) !== hangs(b) && overlap(footing(a), footing(b), BESIDE);

/** Whether `bounds` keeps out of every one of `zones`, give or take a rounding. */
export const isClear = (bounds: Bounds, zones: readonly Bounds[]): boolean =>
  !zones.some((zone) => overlap(bounds, zone, -1e-9));

/** A room's inside: wall face to wall face, floor to ceiling. */
export const INSIDE: Bounds = {
  least: [WALL_HALF, 0, WALL_HALF],
  most: [1 - WALL_HALF, CEILING_HEIGHT, 1 - WALL_HALF],
};

/** The full-height box over the floor from `[x0, z0]` to `[x1, z1]`. */
export function column(x0: number, z0: number, x1: number, z1: number): Bounds {
  return { least: [x0, 0, z0], most: [x1, CEILING_HEIGHT, z1] };
}

/** How far to either side of the doorway nothing is, clear of its jambs. */
const JAMB = 0.03;

/**
 * The way through a doorway in the wall on `side`, jambs and all, `deep` room
 * sides into the room. Every doorway is cut where floor 1's is along its wall.
 */
function threshold(side: WallSide, deep: number): Bounds {
  const from = ROOM_DOORWAY.from / ROOM_METRES - JAMB;
  const to = ROOM_DOORWAY.to / ROOM_METRES + JAMB;
  const inside: Record<WallSide, Bounds> = {
    east: column(1 - deep, from, 1, to),
    south: column(from, 1 - deep, to, 1),
    west: column(0, from, deep, to),
    north: column(from, 0, to, deep),
  };
  return inside[side];
}

/** The room's sides in the order of `Sides`. */
const WALL_SIDES = [
  'east',
  'south',
  'west',
  'north',
] as const satisfies readonly WallSide[];

/**
 * The way through each door of a room, `threshold` deep: by default as deep as
 * a walkway, further than a door's leaf is wide, so its swing is clear too.
 */
export const waysIn = ({ doors }: Setting, deep = WALKWAY): Bounds[] =>
  WALL_SIDES.filter((_, side) => doors[side] === true).map((side) =>
    threshold(side, deep),
  );

/** The box along the room's side `side` that `bounds` is along the east one. */
export function turned({ least, most }: Bounds, side: number): Bounds {
  const [a, b] = [spun(side, 0.5)(least), spun(side, 0.5)(most)];
  const each = (pick: (...of: number[]) => number): Vec3 => [
    pick(a[0], b[0]),
    pick(a[1], b[1]),
    pick(a[2], b[2]),
  ];
  return { least: each(Math.min), most: each(Math.max) };
}

/**
 * Where the shelf of a room with a hole in `setting.hole` is: on the hole
 * quarter's east or west wall level with the hole where that side is closed,
 * else on its north or south wall, else on a post in that corner — the choice
 * `shelfOf` makes, read off the setting's sides.
 */
export function shelfSpot({
  hole,
  closed,
  doors,
}: Setting): [number, number] | null {
  if (hole === null) return null;
  const { u, v } = holeMiddle(hole);
  // A wall holding a door backs no shelf: `shelfOf`'s rule.
  const plain = (side: 0 | 1 | 2 | 3) => closed[side] && !doors[side];
  if (plain(hole.qx === 0 ? 2 : 0)) return [hole.qx, v];
  if (plain(hole.qy === 0 ? 3 : 1)) return [u, hole.qy];
  return [hole.qx, hole.qy];
}

/**
 * Everything of `setting`'s room that nothing may stand in: the walkway
 * along each open side, the way through each door and floor 1's doorway,
 * round the hole and the shelf, and in front of where each closed wall's
 * signs hang — but in a restroom, on whose walls none do.
 */
export function clearZones(setting: Setting): Bounds[] {
  const { hole, closed, room, isRestroom } = setting;
  const round = (x: number, z: number, reach: number): Bounds =>
    column(x - reach, z - reach, x + reach, z + reach);
  const shelf = shelfSpot(setting);
  return [
    ...closed.flatMap((isClosed, side) => {
      if (isClosed && isRestroom) return [];
      const before: Bounds = isClosed
        ? {
            least: [1 - WALL_HALF - IN_FRONT, HUNG.from, HUNG.least],
            most: [1, HUNG.to, HUNG.most],
          }
        : column(1 - WALKWAY, 0, 1, 1);
      return [turned(before, side)];
    }),
    ...(hole === null
      ? []
      : [round(holeMiddle(hole).u, holeMiddle(hole).v, HOLE_SIDE / 2 + REACH)]),
    ...(shelf === null ? [] : [round(shelf[0], shelf[1], REACH)]),
    ...waysIn(setting),
    ...(room.n === 1 ? [threshold(ROOM_DOORWAY.wall, WALKWAY)] : []),
  ];
}
