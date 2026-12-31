import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  type Corner,
  dot,
  type InRoom,
  minus,
  plus,
  slantLine,
  times,
  UP,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';

/** The walls along a room's sides, in the order those are told in. */
export const ALONG_SIDES = ['east', 'south', 'west', 'north'] as const;

/** The slanted walls there may be across its corners, in the order of `CORNERS`. */
export const ACROSS_CORNERS = [
  'south-east',
  'south-west',
  'north-west',
  'north-east',
] as const;

/** Every wall a room may have. */
export const WALL_FACES = [...ALONG_SIDES, ...ACROSS_CORNERS] as const;

/** Everything in a room that can be walked on. */
export const FACES = ['floor', 'ceiling', ...WALL_FACES] as const;
export type Face = (typeof FACES)[number];

/** Told which of them something is on. */
export type OnFace = { face: Face };

/** Whether it is a wall, hanging down from the ceiling. */
export const isWall = (face: Face): boolean =>
  face !== 'floor' && face !== 'ceiling';

/**
 * A flat thing to walk on: a place on it is so far `over` and so far `down`
 * from the point it starts `from`, as if it lay on the floor, and `out` is
 * straight off it. The three are always as they are on the floor, so that who
 * can stand on one can stand on any.
 */
export type Plane = Record<'from' | 'over' | 'down' | 'out', Vec3>;

const EAST: Vec3 = [1, 0, 0];
const SOUTH: Vec3 = [0, 0, 1];
const [WEST, NORTH, DOWN] = [times(EAST, -1), times(SOUTH, -1), times(UP, -1)];
const [NEAR, FAR, TOP] = [WALL_HALF, 1 - WALL_HALF, CEILING_HEIGHT];

/** The slanted wall across `corner`, from its left end as one facing it sees that. */
function across(corner: Corner): Plane {
  const [left, right] = slantLine(corner);
  const over: Vec3 = times([right.u - left.u, 0, right.v - left.v], Math.SQRT2);
  const out: Vec3 = [-over[2], 0, over[0]];
  return {
    from: plus([left.u, TOP, left.v], times(out, WALL_HALF)),
    over,
    down: DOWN,
    out,
  };
}

/** Every face in the frame of its room. A wall hangs down from the ceiling. */
export const PLANES: Readonly<Record<Face, Plane>> = {
  floor: { from: [0, 0, 0], over: EAST, down: SOUTH, out: UP },
  ceiling: { from: [0, TOP, 1], over: EAST, down: NORTH, out: DOWN },
  east: { from: [FAR, TOP, 0], over: SOUTH, down: DOWN, out: WEST },
  south: { from: [1, TOP, FAR], over: WEST, down: DOWN, out: NORTH },
  west: { from: [NEAR, TOP, 1], over: NORTH, down: DOWN, out: EAST },
  north: { from: [0, TOP, NEAR], over: EAST, down: DOWN, out: SOUTH },
  'south-east': across(0),
  'south-west': across(1),
  'north-west': across(2),
  'north-east': across(3),
};

/** The point of the room a place on a plane is. */
export const pointOn = ({ from, over, down }: Plane, { u, v }: InRoom): Vec3 =>
  plus(from, plus(times(over, u), times(down, v)));

/** The place on a plane right under a point of the room. */
export function placeUnder({ from, over, down }: Plane, point: Vec3): InRoom {
  const off = minus(point, from);
  return { u: dot(off, over), v: dot(off, down) };
}

/** How far off a plane a point is, less than nothing being behind it. */
export const heightOver = ({ from, out }: Plane, point: Vec3): number =>
  dot(minus(point, from), out);
