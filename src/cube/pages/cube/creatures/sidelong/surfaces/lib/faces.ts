import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  dot,
  type InRoom,
  minus,
  plus,
  times,
  UP,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';

/** The walls of a room, in the order its sides are told in. */
export const WALLS = ['east', 'south', 'west', 'north'] as const;

/** Everything in a room that can be walked on. */
export const FACES = ['floor', 'ceiling', ...WALLS] as const;
export type Face = (typeof FACES)[number];

/** Told which of them something is on. */
export type OnFace = { face: Face };

const ROUND_IT: readonly Face[] = WALLS;

/** Which of a room's sides one is, in the order those are told in; -1 for the floor and the ceiling. */
export const nthWall = (face: Face): number => ROUND_IT.indexOf(face);

/** Whether it is a side of the room, hanging down from the ceiling. */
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

/** Every face in the frame of its room. A wall hangs down from the ceiling. */
export const PLANES: Readonly<Record<Face, Plane>> = {
  floor: { from: [0, 0, 0], over: EAST, down: SOUTH, out: UP },
  ceiling: { from: [0, TOP, 1], over: EAST, down: NORTH, out: DOWN },
  east: { from: [FAR, TOP, 0], over: SOUTH, down: DOWN, out: WEST },
  south: { from: [1, TOP, FAR], over: WEST, down: DOWN, out: NORTH },
  west: { from: [NEAR, TOP, 1], over: NORTH, down: DOWN, out: EAST },
  north: { from: [0, TOP, NEAR], over: EAST, down: DOWN, out: SOUTH },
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
