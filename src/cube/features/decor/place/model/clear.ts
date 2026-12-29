import { ROOM_DOORWAY, type WallSide } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Sides } from '@/cube/shared/lib/sides';
import {
  box,
  HOLE_SIDE,
  holeMiddle,
  pastGaps,
  type Room,
  type Setting,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, boxed, column, turnedBounds } from './bounds';

/** A side of a room, and the wall on it: 0 east, 1 south, 2 west, 3 north. */
export type RoomSide = 0 | 1 | 2 | 3;

/** How deep the strip along an open side is that stays clear to walk through. */
export const WALKWAY = 0.25;

/** How far round the hole and the shelf nothing stands. */
const REACH = 0.15;

/** Where boards hang on a closed wall that is whole: its middle third, this high. */
export const HUNG = { from: 0.18, to: 0.42, least: 1 / 3, most: 2 / 3 };

/** How far out from a wall something still stands in front of what hangs on it. */
const IN_FRONT = 0.1;

/** How wide what hangs just past a gap in a wall is, with some to spare. */
const HUNG_WIDE = 0.1;

/** A room's inside: wall face to wall face, floor to ceiling. */
export const INSIDE = boxed(
  [WALL_HALF, 0, WALL_HALF],
  [1 - WALL_HALF, CEILING_HEIGHT, 1 - WALL_HALF],
);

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

/**
 * Where the shelf of a room with a hole in `setting.hole` is: on the hole
 * quarter's east or west wall level with the hole where that side is closed,
 * else on its north or south wall, else on a post in that corner — the choice
 * `shelfOf` makes, read off the setting's sides.
 */
export function shelfSpot({
  hole,
  halves: [lefts, rights],
  doors,
}: Setting): [number, number] | null {
  if (hole === null) return null;
  const { u, v } = holeMiddle(hole);
  // A wall holding a door backs no shelf: `shelfOf`'s rule.
  const plain = (halves: Sides, side: RoomSide) => halves[side] && !doors[side];
  const [acrossU, acrossV]: readonly [RoomSide, RoomSide] = [
    hole.qx === 0 ? 2 : 0,
    hole.qy === 0 ? 3 : 1,
  ];
  // The hole is by the right end of the first of its two sides, clockwise.
  const isFirst = acrossV === (acrossU + 1) % 4;
  if (plain(isFirst ? rights : lefts, acrossU)) return [hole.qx, v];
  if (plain(isFirst ? lefts : rights, acrossV)) return [u, hole.qy];
  return [hole.qx, hole.qy];
}

/** What is in front of a board on the middle of the east wall. */
const BOARD = boxed(
  [1 - WALL_HALF - IN_FRONT, HUNG.from, HUNG.least],
  [1, HUNG.to, HUNG.most],
);

/** What is in front of a board hung at `mount`, on a slanted wall as well, in `room`. */
function inFrontOf({ at, facing }: WallMounted, room: Room): Bounds {
  const [alongU, alongV] = [facing.v * HUNG_WIDE, -facing.u * HUNG_WIDE];
  const deep = WALL_HALF + IN_FRONT;
  return boundsOf(
    box(
      [at.u - alongU / 2, HUNG.from, at.v - alongV / 2],
      [
        [alongU, 0, alongV],
        [0, HUNG.to - HUNG.from, 0],
        [facing.u * deep, 0, facing.v * deep],
      ],
      room,
      'trim',
    ),
    true,
  );
}

/** What lies past a slanted wall across the south-east corner, the wall's own half included. */
const PAST: Bounds = (() => {
  const { least, most } = column(0.5 - WALL_HALF, 0.5 - WALL_HALF, 1, 1);
  const [x, y, z, , west] = least;
  return { least: [x, y, z, 1.5 * Math.SQRT1_2 - WALL_HALF, west], most };
})();

/** Everything along the room's side `side` that nothing may stand in. */
function clearAlong(
  { closed, halves: [lefts, rights], cuts, isRestroom }: Setting,
  side: number,
): Bounds[] {
  const isGone = (halves: Sides, corner: number): boolean =>
    halves[side] !== true && cuts[corner % 4] !== true;
  if (closed[side] !== true) return [column(1 - WALKWAY, 0, 1, 1)];
  const isWhole = lefts[side] === true && rights[side] === true;
  return [
    ...(isWhole && !isRestroom ? [BOARD] : []),
    ...(isGone(lefts, side + 3) ? [column(1 - WALKWAY, 0, 1, 0.5)] : []),
    ...(isGone(rights, side) ? [column(1 - WALKWAY, 0.5, 1, 1)] : []),
  ];
}

/**
 * Everything of `setting`'s room that nothing may stand in: the walkway
 * along each open side and each half of a wall that is gone, what lies past
 * each slanted wall, the way through each door and floor 1's doorway, round
 * the hole and the shelf, and in front of where boards hang, on each whole wall
 * and past each gap in one — but in a restroom, on whose walls none do.
 */
export function clearZones(setting: Setting): Bounds[] {
  const { hole, room, cuts, isRestroom } = setting;
  const round = (x: number, z: number, reach: number): Bounds =>
    column(x - reach, z - reach, x + reach, z + reach);
  const shelf = shelfSpot(setting);
  return [
    ...cuts.flatMap((isCut, side) =>
      [...clearAlong(setting, side), ...(isCut ? [PAST] : [])].map((zone) =>
        turnedBounds(zone, side),
      ),
    ),
    ...(hole === null
      ? []
      : [round(holeMiddle(hole).u, holeMiddle(hole).v, HOLE_SIDE / 2 + REACH)]),
    ...(shelf === null ? [] : [round(shelf[0], shelf[1], REACH)]),
    ...(isRestroom
      ? []
      : pastGaps(setting).map((mount) => inFrontOf(mount, room))),
    ...waysIn(setting),
    ...(room.n === 1 ? [threshold(ROOM_DOORWAY.wall, WALKWAY)] : []),
  ];
}
