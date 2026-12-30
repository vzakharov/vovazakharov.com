import type {
  Death,
  LastPlace,
  Location,
  WithSold,
} from '@/cube/shared/backend-protocol';
import type { Holdings, Purse } from '@/cube/entities/ledger';
import {
  arrivedHome,
  arrivedOn,
  lotMount,
  type Room,
  roomAt,
  type Suite,
  suiteOf,
  wayOut,
} from '@/cube/entities/world';
import { EYE_HEIGHT, plantedWalls } from '@/cube/features/player';

import { eyeOf } from '../../others';
import { type Start, walkable } from './start';

/** The rooms along either axis an address written as somebody left may be off from where they did. */
const LAGS = 1n;

/** Twice where `room`'s middle is along each axis of floor `n`, in its rooms. */
function middleOn(n: number, room: Room): readonly [bigint, bigint] {
  const [x, y] = [2n * room.x + 1n, 2n * room.y + 1n];
  const by = BigInt(Math.abs(n - room.n));
  return n < room.n ? [x >> by, y >> by] : [x << by, y << by];
}

/** Which of `rooms` is nearest `from`: by floors first, then by rooms across its own. */
export function nearestRoom(rooms: Iterable<Room>, from: Room): Room | null {
  let nearest: { room: Room; floors: number; across: bigint } | null = null;
  for (const room of rooms) {
    const floors = Math.abs(room.n - from.n);
    const [x, y] = middleOn(room.n, from);
    const [dx, dy] = [2n * room.x + 1n - x, 2n * room.y + 1n - y];
    const across = dx * dx + dy * dy;
    if (
      nearest === null ||
      floors < nearest.floors ||
      (floors === nearest.floors && across < nearest.across)
    ) {
      nearest = { room, floors, across };
    }
  }
  return nearest?.room ?? null;
}

/**
 * A walk that starts in `room` by no hole: as a portal would carry it there
 * from floor 1, which is an address wherever `room` is.
 */
export const carriedTo = (room: Room): Start => ({
  pose: { ...arrivedOn(room.n), ...room },
  hatch: null,
  fell: 1,
  resumable: true,
  ashore: null,
});

<<<<<<< HEAD
/** A walk that starts in `room` as one from its address does, which the world may tax. */
export const arrivingIn = (room: Room): Start => ({
  ...carriedTo(room),
  isArrival: true,
});

/** A walk that starts in the player's own `room`, before the `board` that says so. */
const homeTo = (room: Room, board: SignMount): Start => ({
  ...carriedTo(room),
  pose: arrivedHome(room, board),
});

=======
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998
/** Where a page opened by somebody dead starts: where they died, which no URL is to keep. */
export function fallenAt(death: Death): Start {
  const pose = walkable(eyeOf(death.pose));
  return { ...carriedTo(pose), pose, resumable: false };
}

/** A walk on from `left`, somebody's place in the world, on their feet. */
function onFrom(left: Location): Start {
  const pose = walkable({ ...eyeOf(left), eyeAbove: EYE_HEIGHT, scale: 1 });
  return { ...carriedTo(pose), pose };
}

/** Where whoever would rather not pay for turning up somewhere goes on: at `back`, where they were, or, null, on the island. */
export const backWhere = (back: Location | null): Start =>
  back === null
    ? { ...carriedTo(arrivedOn(1)), ashore: 'awake' }
    : onFrom(back);

const apart = (a: bigint, b: bigint): bigint => (a > b ? a - b : b - a);

/**
 * Where whoever `left` starts, `start` being where their URL has them: there,
 * but one that leads to no room goes on from where they left. Whoever
 * `isHunted` starts on the very spot, on their feet, since a step off it is
 * the step a being waits for, unless their URL leads elsewhere; that of a
 * cheated walk names a floor and no place on it.
 */
export function backFrom(
  start: Start,
  left: LastPlace,
  isHunted: boolean,
): Start {
  if (left === 'ashore') {
    return start.ashore === null ? start : { ...start, ashore: 'awake' };
  }
  const on = onFrom(left);
  if (start.ashore !== null) return on;
  if (!isHunted) return start;
  const { pose } = on;
  const { n, x, y } = start.pose;
  const isNear = apart(x, pose.x) <= LAGS && apart(y, pose.y) <= LAGS;
  const isThere = n === pose.n && (isNear || !start.resumable);
  return isThere ? { ...start, pose } : start;
}

/**
 * A walk that starts in `suite`, the player's own of the rooms sold: in the
 * room of it one leaves it by, wherever in it they were last.
 */
export function backIn(suite: Suite, lots: WithSold): Start {
  const { room } = wayOut(plantedWalls, suite);
  const board = lotMount(plantedWalls, lots, room);
  return { ...carriedTo(room), pose: arrivedHome(room, board) };
}

/**
 * Where whoever has `purse` and died in `room` comes back: the suite of theirs
 * whose room is nearest, or the shore, asleep.
 */
export function risenFrom(
  room: Room,
  purse: Purse | null,
  lots: WithSold,
): Start {
  const own: Holdings = purse?.holdings ?? new Set();
  const nearest = nearestRoom(
    [...own].map((key) => roomAt(key)),
    room,
  );
  if (nearest === null) {
    return { ...carriedTo(arrivedOn(1)), ashore: 'asleep' };
  }
  return backIn(
    suiteOf(plantedWalls, nearest, (key) => own.has(key)),
    lots,
  );
}
