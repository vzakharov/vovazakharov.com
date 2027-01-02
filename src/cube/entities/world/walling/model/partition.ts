import type { Vec3 } from '@/gpu/shared/view';

import { CEILING_HEIGHT, WALL_HALF } from '@/cube/shared/lib/room-shape';

import {
  face,
  type InRoom,
  type InRoomOf,
  isRoom,
  type Quad,
  type Room,
  stepped,
  STEPS,
  wallAcross,
} from '../../room';
import type { Placed } from '../../setting';
import {
  type Corner,
  CORNER_AT,
  cornerPoint,
  CORNERS,
  cutOn,
  halfAt,
  SIDE_MIDDLE,
  type Slanted,
  turnedCorner,
} from '../../wall';
import {
  halfWay,
  isPosted,
  setBack,
  slantWay,
  type Turn,
  waysAt,
} from './joint';

/** How high the lowest of a room's own floor is, in its sides, from 0 down: where its walls stand. */
type WithFoot = { footOf: (room: Room) => number };

/** The square of a floor a room fills but for its cut corners, where it is in the eye's frame, and the floor's slants. */
export type Square = InRoomOf & Slanted & WithFoot & { placed: Placed };

/** An end of a wall's face: the point the wall ends on, and how far from it the face does. */
type End = { at: InRoom; heldBack: number };

/**
 * The face of a wall `half` thick either side of the line between `from` and
 * `to` that is on the right hand of whoever walks it, seen in the room `into`
 * and standing where that one's walls do.
 */
function sheet(
  { placed: { origin, roomSide }, footOf }: Square,
  from: End,
  to: End,
  half: number,
  into: Room,
  surface: 'wall' | 'trim',
): Quad {
  const [du, dv] = [to.at.u - from.at.u, to.at.v - from.at.v];
  const long = Math.hypot(du, dv);
  const [east, south] = [du / long, dv / long];
  const foot = footOf(into);
  const along = ({ at }: End, on: number): Vec3 => [
    origin[0] + (at.u + east * on - south * half) * roomSide,
    origin[1] + foot * roomSide,
    origin[2] + (at.v + south * on + east * half) * roomSide,
  ];
  const [start, end] = [along(from, from.heldBack), along(to, -to.heldBack)];
  return face(
    start,
    [end[0] - start[0], 0, end[2] - start[2]],
    [0, (CEILING_HEIGHT - foot) * roomSide, 0],
    into,
    surface,
  );
}

/**
 * The halves that stand of the closed wall on `side` of the square's room, a
 * face into each room it is a wall of; null for a wall that is whole, with
 * nothing against its middle.
 */
export function halvesOn(square: Square, side: Corner): Quad[] | null {
  const { room, slants } = square;
  const wall = wallAcross(room, STEPS[side]);
  const beyond = stepped(room, STEPS[side]);
  const corners = [side, turnedCorner(side, 3)] as const;
  const standing = corners.filter((corner) =>
    slants.stands(wall, halfAt(side, corner)),
  );
  const ways = waysAt(slants, room, side);
  if (ways === null && standing.length === corners.length) return null;
  return standing.flatMap((corner) => {
    const way = halfWay(side, corner);
    const tip: End = { at: CORNER_AT[corner], heldBack: 0 };
    const middle = (turn: Turn): End => ({
      at: SIDE_MIDDLE[side],
      heldBack: setBack(ways ?? [way], way, turn, WALL_HALF),
    });
    /** The faces on either hand of whoever walks from the middle to the tip. */
    const [right, left] =
      corner === side ? [room, beyond] : ([beyond, room] as const);
    const isSeenIn = (into: Room): boolean => {
      if (!isRoom(into.n, into.x, into.y)) return false;
      const here =
        into === room ? corner : turnedCorner(side, side - corner + 1);
      return cutOn(slants.cutsOf(into), here) === undefined;
    };
    return [
      ...(isSeenIn(right)
        ? [sheet(square, middle('clockwise'), tip, WALL_HALF, right, 'wall')]
        : []),
      ...(isSeenIn(left)
        ? [sheet(square, tip, middle('back'), WALL_HALF, left, 'wall')]
        : []),
    ];
  });
}

/** The slanted walls across the corners of the square's room, a face into each room one is a wall of. */
export function slantsIn(square: Square): Quad[] {
  const { room, slants } = square;
  return slants.cutsOf(room).flatMap(({ corner, beyond }) => {
    const next = turnedCorner(corner, 1);
    const end = (side: Corner, turn: Turn): End => ({
      at: SIDE_MIDDLE[side],
      heldBack: setBack(
        waysAt(slants, room, side) ?? [],
        slantWay(side, corner),
        turn,
        WALL_HALF,
      ),
    });
    return [
      sheet(
        square,
        end(corner, 'clockwise'),
        end(next, 'back'),
        WALL_HALF,
        room,
        'wall',
      ),
      ...(beyond === null
        ? []
        : [
            sheet(
              square,
              end(next, 'clockwise'),
              end(corner, 'back'),
              WALL_HALF,
              beyond,
              'wall',
            ),
          ]),
    ];
  });
}

/** `at`, `by` farther on along the wall on `side` of a room clockwise and `inward` from it. */
function off(side: Corner, by: number, inward: number): InRoom {
  const [at, on] = [SIDE_MIDDLE[side], CORNER_AT[side]];
  const [east, south] = [2 * (on.u - at.u), 2 * (on.v - at.v)];
  return {
    u: at.u + east * by - south * inward,
    v: at.v + south * by + east * inward,
  };
}

/** The part in the square's room of a post `half` thick on every wall's middle where a slanted wall ends on nothing. */
export function postsIn(square: Square, half: number): Quad[] {
  const { room, slants } = square;
  return CORNERS.flatMap((side) => {
    const ways = waysAt(slants, room, side);
    if (ways === null || !isPosted(ways)) return [];
    const round = [
      off(side, -half, 0),
      off(side, -half, half),
      off(side, half, half),
      off(side, half, 0),
    ].map((at): End => ({ at, heldBack: 0 }));
    return round.flatMap((from, nth) => {
      const to = round[nth + 1];
      return to === undefined ? [] : [sheet(square, from, to, 0, room, 'trim')];
    });
  });
}

/** The corners of the square's room that a pillar stands in. */
export const pillaredCorners = ({ room, slants }: Square): Corner[] => {
  const cuts = slants.cutsOf(room);
  return CORNERS.filter(
    (corner) =>
      cutOn(cuts, corner) === undefined &&
      !slants.isBare(cornerPoint(room, corner)),
  );
};
