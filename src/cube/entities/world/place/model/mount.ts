import type { Sized } from '@/kernel/shared/typings';

import { scaled as times, type Vec3 } from '@/gpu/shared/view';

import { WALL_HALF } from '@/cube/shared/lib/room-shape';

import {
  box,
  type Facet,
  facet,
  type InRoom,
  type InRoomOf,
  type Quad,
  type Room,
  type Sided,
  type Step,
  stepped,
  STEPS,
  wallAcross,
  type WallMounted,
} from '../../room';
import { type Placed, wallsIn } from '../../setting';
import {
  CORNERS,
  type Doored,
  doorSides,
  opens,
  STRAIGHT,
  turnedCorner,
  type WithArches,
} from '../../wall';
import { besideOpening, sideAfter, WAYS_ROUND } from './wayside';

/**
 * Where a board hangs: on a wall, or, `onPost`, on a post standing at `at`,
 * readable from both faces.
 */
export type SignMount = WallMounted & { onPost: boolean };

/** Whatever has a board, by where the board hangs. */
type Mounted = { mount: SignMount };

/** A room with a board, and where in it the board hangs. */
export type Hung = InRoomOf & Mounted;

/** Hung flat, its middle `hungAt` room sides over the slab. */
export type HungFlat = { hungAt: number };

/**
 * A board's size and height, in room sides: a post under it is as tall as it
 * hangs high. It hangs on its wall's face, or `proud` of the wall's line.
 */
export type BoardShape = Sized & HungFlat & { proud?: number };

/**
 * One side of a room: a wall, a wall with a door, an opening onto a bought
 * room, or open; and which halves of it are there to hang a board on.
 */
export type Side = Sided & {
  is: 'wall' | 'door' | 'bought' | 'open';
  stands: readonly [left: boolean, right: boolean];
};

/** `room`'s sides in the order of `STEPS`, each a wall, a door or open. */
export function sidesOf(walls: Doored, room: Room): Side[] {
  const doors = doorSides(walls, room);
  const {
    closed,
    halves: [lefts, rights],
  } = wallsIn(walls, room);
  return STEPS.map((step, side) => {
    const isWall = closed[side] === true;
    return {
      step,
      is: isWall ? (doors[side] === true ? 'door' : 'wall') : 'open',
      stands: [lefts[side] === true, rights[side] === true],
    };
  });
}

/**
 * How far a post stands in from the doorway it faces away from, in room sides:
 * 1 m on floor 1, so a body walks round it rather than through its doorway.
 */
const POST_IN = 0.2;

/** The way facing back along `(u, v)`: `0 - d`, not `-d`, so no negative zero. */
const against = (u: number, v: number): InRoom => ({ u: 0 - u, v: 0 - v });

/**
 * The board of a room on the side across `step`, facing into the room: on
 * that side's wall, or on a post standing `POST_IN` in from it.
 */
function mountedOn([dx, dy]: Step, onPost: boolean): SignMount {
  const into = onPost ? POST_IN : 0;
  return {
    at: { u: (1 + dx) / 2 - dx * into, v: (1 + dy) / 2 - dy * into },
    facing: against(dx, dy),
    onPost,
  };
}

/** Where a board hangs over each arch out of `room`, and the side it is on. */
export const archMounts = (
  { isArch }: WithArches,
  room: Room,
): Array<Mounted & { step: Step }> =>
  STEPS.filter((step) => isArch(wallAcross(room, step))).map((step) => ({
    step,
    mount: mountedOn(step, false),
  }));

/** Where a board hangs on each of `room`'s walls that are whole and hold no door. */
export const wholeWallMounts = (walls: Doored, room: Room): SignMount[] =>
  sidesOf(walls, room).flatMap(({ step, is, stands }) =>
    is === 'wall' && !stands.includes(false) ? [mountedOn(step, false)] : [],
  );

/**
 * Where a board hangs just inside `room`, on the wall to one side of its
 * `opening`: the better place of the two `besideOpening` gives, then the one
 * seen on the way through the room before, then the first in the order of
 * `STEPS`. Null where neither side has any.
 */
function insideOf(
  walls: Doored,
  room: Room,
  sides: readonly Side[],
  opening: Side,
): SignMount | null {
  const { slants = STRAIGHT } = walls;
  const from = CORNERS.find((side) => sides[side] === opening);
  if (from === undefined) return null;
  const within = wallsIn(walls, room);
  const before = stepped(room, opening.step);
  const [best] = WAYS_ROUND.flatMap((way) => {
    const side = sideAfter(from, way);
    if (sides[side]?.is !== 'wall') return [];
    const beside = besideOpening(slants, within, room, side, way);
    if (beside === null) return [];
    const { fitness, ...mount } = beside;
    const isSeen = opens(walls, before, STEPS[turnedCorner(side, 2)]);
    return [{ mount, side, fitness: 2 * fitness + (isSeen ? 1 : 0) }];
  }).toSorted((a, b) => b.fitness - a.fitness || a.side - b.side);
  return best === undefined ? null : { ...best.mount, onPost: false };
}

/**
 * Where the board of `room` hangs, facing in from across `opening`: the first
 * plain wall clockwise from the side opposite it that is whole, or with no
 * `opening` from the east; with none, the first wall holding a door, whose
 * doorway is clear of a board's middle; with neither, just inside the first
 * opening that has a wall by it, or else, no wall being left at all, on a post
 * in from that first side.
 */
function farSide(
  walls: Doored,
  room: Room,
  sides: readonly Side[],
  opening?: Side,
): SignMount {
  // STEPS run clockwise, so two on from a step is the one across from it.
  const start = opening === undefined ? 0 : (sides.indexOf(opening) + 2) % 4;
  const turn = [...sides.slice(start), ...sides.slice(0, start)];
  const wall =
    turn.find(({ is, stands }) => is === 'wall' && !stands.includes(false)) ??
    turn.find(({ is }) => is === 'door');
  if (wall !== undefined) return mountedOn(wall.step, false);
  const [across = { step: STEPS[0] }] = turn;
  const [beside] = turn.flatMap((side) =>
    side.is === 'open' || side.is === 'bought'
      ? (insideOf(walls, room, sides, side) ?? [])
      : [],
  );
  return beside ?? mountedOn(across.step, true);
}

/**
 * Where the board of `room` hangs that is read on the way in, `sides` being
 * its own as they stand to whoever comes: just inside its opening, or, with no
 * other left open, the first one onto a bought room. With no wall there it
 * hangs as `farSide` has it.
 */
export function mountInside(
  walls: Doored,
  room: Room,
  sides: readonly Side[],
): SignMount {
  const opening =
    sides.find(({ is }) => is === 'open') ??
    sides.find(({ is }) => is === 'bought');
  const inside =
    opening === undefined ? null : insideOf(walls, room, sides, opening);
  return inside ?? farSide(walls, room, sides, opening);
}

/** Where the board of `room` hangs that is read from its middle, whichever way one looks. */
export const wallMount = (walls: Doored, room: Room): SignMount =>
  farSide(walls, room, sidesOf(walls, room));

/**
 * How far a board stands off its wall's face or its post, in room sides:
 * 1 cm on floor 1, so the two do not tie in depth.
 */
const BOARD_OFF = 0.002;
/** Half a post's side, in room sides: 5 cm on floor 1. */
const POST_HALF = 0.01;

/**
 * One board of `shape` facing `facing`, its foot `off` room sides out from
 * `at`, in a room placed at `origin` with room side `side`.
 */
function board(
  at: WallMounted['at'],
  facing: WallMounted['facing'],
  off: number,
  { width, height, hungAt }: BoardShape,
  room: Room,
  { origin, roomSide: side }: Placed,
): Facet {
  // Rightward for a reader facing the board, so (along, up) faces them.
  const along: Vec3 = [facing.v, 0, -facing.u];
  const offset = (axis: 0 | 2, foot: number, out: number): number =>
    origin[axis] + (foot + out * off - (along[axis] * width) / 2) * side;
  const corner: Vec3 = [
    offset(0, at.u, facing.u),
    origin[1] + (hungAt - height / 2) * side,
    offset(2, at.v, facing.v),
  ];
  return facet(corner, times(along, width * side), [0, height * side, 0], room);
}

/**
 * The board of `shape` hung at `mount` in `room`, placed at `place` in the
 * eye's frame: one facet facing into the room off a wall, or, on a post, two
 * back to back either side of it, so it reads from every opening. Each
 * facet's first corner is the bottom left as a reader facing it sees it, then
 * bottom right, top right and top left.
 */
export function boardFacets(
  { at, facing, onPost }: SignMount,
  shape: BoardShape,
  room: Room,
  place: Placed,
): Facet[] {
  if (!onPost) {
    const { proud = WALL_HALF } = shape;
    return [board(at, facing, proud + BOARD_OFF, shape, room, place)];
  }
  const off = POST_HALF + BOARD_OFF;
  return [
    board(at, facing, off, shape, room, place),
    board(at, against(facing.u, facing.v), off, shape, room, place),
  ];
}

/**
 * The post under a board of `shape` at `mount`, if it stands on one: a thin
 * box of trim from the slab up to the board's middle, in `room` placed at
 * `place` in the eye's frame.
 */
export function boardPost(
  { at, onPost }: SignMount,
  { hungAt }: BoardShape,
  room: Room,
  { origin, roomSide: side }: Placed,
): Quad[] {
  if (!onPost) return [];
  const width = 2 * POST_HALF * side;
  return box(
    [
      origin[0] + (at.u - POST_HALF) * side,
      origin[1],
      origin[2] + (at.v - POST_HALF) * side,
    ],
    [
      [width, 0, 0],
      [0, hungAt * side, 0],
      [0, 0, width],
    ],
    room,
    'trim',
  );
}
