import { lerp, smoothstep } from '@/scene/shared/lib/ease';

import type { Pushed } from '@/cube/shared/backend-protocol';
import {
  type Ajar,
  type Facing,
  fromOtherSide,
  isSameWall,
  type Pose,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  wayThrough,
} from '@/cube/entities/world';

import type { Rooms } from './watching';

/**
 * How a being's door swings, in seconds from when it begins to: flung open
 * ahead of the body, and shut again before the next room's door, which a
 * lunge reaches in a second.
 */
const SWING = { open: 0.3, shuts: 0.45, shut: 0.95 } as const;

/** How far a being throws a leaf, in radians. */
const FLUNG = Math.PI / 2;

/** The angle a leaf that began to swing at `opens` has turned to at `now`, both in milliseconds. */
function flungTo(opens: number, now: number): number {
  const t = (now - opens) / 1000;
  const shutting = smoothstep(SWING.shuts, SWING.shut, t);
  return FLUNG * lerp(smoothstep(0, SWING.open, t), 0, shutting);
}

const isOver = ({ opens }: Pushed, now: number): boolean =>
  now >= opens + 1000 * SWING.shut;

/**
 * The doors of one being once it is told of with `told` at `now`: those, and
 * of the ones it had `before` each that has begun to swing and is not shut. A
 * being that turned back opens no door it was only coming to.
 */
export function doorsKept(
  before: readonly Pushed[],
  told: readonly Pushed[],
  now: number,
): Pushed[] {
  const isTold = ({ room, isEast }: Pushed): boolean =>
    told.some((door) => door.room === room && door.isEast === isEast);
  return [
    ...before.filter((door) => door.opens <= now && !isTold(door)),
    ...told,
  ].filter((door) => !isOver(door, now));
}

const wayOf = ({ room, isEast, toward }: Pushed): Facing => ({
  ...roomAt(room),
  isEast,
  toward,
});

/** How far the middle of `room` is from the eye at `pose`, in room sides. */
const awayFrom = ({ x, y, u, v }: Pose, room: Room): number =>
  Math.hypot(Number(room.x - x) + 0.5 - u, Number(room.y - y) + 0.5 - v);

/** The one of `doors` an eye at `pose` sees swing: the nearest in its `seen` rooms on its own floor. */
export function nearestAjar(
  doors: Iterable<Ajar>,
  pose: Pose,
  seen: Rooms,
): Ajar | null {
  let nearest: Ajar | null = null;
  let least = Infinity;
  for (const door of doors) {
    if (door.n !== pose.n) continue;
    // The room on the eye's side, which it sees the door from.
    const near = roomBeyond(fromOtherSide(wayThrough(door, pose)));
    if (!seen.has(roomKey(near))) continue;
    const away = awayFrom(pose, near);
    if (away < least) {
      least = away;
      nearest = door;
    }
  }
  return nearest;
}

/**
 * `nearestAjar` of the `doors` of beings at `now`. One is there from when it is
 * told of, shut yet, so that what is behind it is built by the time it opens.
 */
export const pushedOpen = (
  doors: readonly Pushed[],
  pose: Pose,
  seen: Rooms,
  now: number,
): Ajar | null =>
  nearestAjar(
    doors
      .filter((door) => !isOver(door, now))
      .map((door) => ({ ...wayOf(door), angle: flungTo(door.opens, now) })),
    pose,
    seen,
  );

/** The door a frame draws open: the body's `own`, unless a being has thrown the same one wider or it holds none. */
export function widerOf(own: Ajar | null, pushed: Ajar | null): Ajar | null {
  if (own === null || pushed === null) return own ?? pushed;
  return isSameWall(own, pushed) && pushed.angle > own.angle ? pushed : own;
}
