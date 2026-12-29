import {
  type InRoom,
  type Room,
  roomKey,
  stepped,
  STEPS,
  type WallMounted,
} from '../../room';
import { goneHalves, type WallsIn } from '../../setting';
import {
  type Corner,
  CORNER_AT,
  CORNERS,
  cutOn,
  SIDE_MIDDLE,
  type Slants,
  turnedCorner,
} from '../../wall';

/** How far in from an opening, or a gap in a wall, a board beside it hangs: 80 cm on floor 1, in the way through, where nothing stands. */
const BESIDE = 0.16;

/** Which way round a room one looks along its walls: on from a side to the next, or back to the one before it. */
export const WAYS_ROUND = ['on', 'back'] as const;
export type WayRound = (typeof WAYS_ROUND)[number];

/** The other way round. */
const AGAINST = { on: 'back', back: 'on' } as const satisfies Record<
  WayRound,
  WayRound
>;

/** The side after `side`, going `way`. */
export const sideAfter = (side: Corner, way: WayRound): Corner =>
  turnedCorner(side, way === 'on' ? 1 : 3);

/** The corner between `side` and the one before it, going `way`. */
const cornerBefore = (side: Corner, way: WayRound): Corner =>
  way === 'on' ? turnedCorner(side, 3) : side;

/** The board of a room on its wall that runs from `from` towards `to`, going `way`. */
function hungAlong(from: InRoom, to: InRoom, way: WayRound): WallMounted {
  const [du, dv] = [to.u - from.u, to.v - from.v];
  const long = Math.hypot(du, dv);
  const [u, v] = [du / long, dv / long];
  return {
    at: { u: from.u + u * BESIDE, v: from.v + v * BESIDE },
    // The room is to the right of whoever goes on round it, clockwise; `0 -`
    // makes no negative zero.
    facing: way === 'on' ? { u: 0 - v, v: u } : { u: v, v: 0 - u },
  };
}

/** Whether the half of the closed wall on `side` that comes first, going `way`, is one of `halves`. */
const isFirstIn = (
  [lefts, rights]: WallsIn['halves'],
  side: Corner,
  way: WayRound,
): boolean => (way === 'on' ? lefts : rights)[side];

/**
 * Where a board hangs past the gap in the closed wall on `side` where its first
 * half, going `way`, is gone: on the other half, or on the slanted wall that
 * runs on from the middle; null where neither is there.
 */
function pastGap(walls: WallsIn, side: Corner, way: WayRound) {
  const next = sideAfter(side, way);
  const middle = SIDE_MIDDLE[side];
  if (isFirstIn(walls.halves, side, AGAINST[way]))
    return hungAlong(middle, CORNER_AT[cornerBefore(next, way)], way);
  return walls.cuts[cornerBefore(next, way)]
    ? hungAlong(middle, SIDE_MIDDLE[next], way)
    : null;
}

/** Every place in a room with `walls` where a board may hang past a gap in one. */
export function pastGaps(walls: WallsIn): WallMounted[] {
  const gone = goneHalves(walls);
  return CORNERS.flatMap((side) =>
    WAYS_ROUND.filter((way) => isFirstIn(gone, side, way)).flatMap(
      (way) => pastGap(walls, side, way) ?? [],
    ),
  );
}

/** Whether `room`, on a floor with `slants`, has the corner past the gap in its wall on `side`, the first half of it going `way`. */
function hasCorner(
  slants: Slants,
  room: Room,
  side: Corner,
  way: WayRound,
): boolean {
  const beside = stepped(room, STEPS[side]);
  const corner = turnedCorner(cornerBefore(side, way), way === 'on' ? 3 : 1);
  const beyond = cutOn(slants.cutsOf(beside), corner)?.beyond ?? null;
  return beyond !== null && roomKey(beyond) === roomKey(room);
}

/** A board beside an opening, and how good a place it is: the more, the better. */
type Wayside = WallMounted & { fitness: number };

/**
 * Where a board hangs on the closed wall on `side` of `room`, the first one
 * going `way` from the opening before it: on that wall, better whole than
 * half; where the half by the opening is gone, on the slanted wall of the
 * corner the room has beyond; or else past the gap. Null where all of that is
 * gone.
 */
export function besideOpening(
  slants: Slants,
  walls: WallsIn,
  room: Room,
  side: Corner,
  way: WayRound,
): Wayside | null {
  const middle = SIDE_MIDDLE[side];
  if (isFirstIn(walls.halves, side, way)) {
    const isWhole = isFirstIn(walls.halves, side, AGAINST[way]);
    return {
      ...hungAlong(CORNER_AT[cornerBefore(side, way)], middle, way),
      fitness: isWhole ? 3 : 2,
    };
  }
  if (hasCorner(slants, room, side, way)) {
    const [du, dv] = STEPS[side];
    const { u, v } = SIDE_MIDDLE[sideAfter(side, AGAINST[way])];
    return { ...hungAlong({ u: u + du, v: v + dv }, middle, way), fitness: 1 };
  }
  const past = pastGap(walls, side, way);
  return past === null ? null : { ...past, fitness: 0 };
}
