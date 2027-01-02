import {
  opens,
  type Room,
  roomKey,
  type RoomSide,
  stepped,
  STEPS,
  type Walls,
} from '@/cube/entities/world';

import { FAR } from '../../lens';
import type { Rooms } from '../../others';

/** How many rooms short of the farthest an eye sees an end is let be: there the dark has it. */
const IN_THE_DARK = 4n;

const isNear = (a: bigint, b: bigint): boolean => {
  const off = a < b ? b - a : a - b;
  return off <= BigInt(FAR) - IN_THE_DARK;
};

/** Every side of `room`. */
export const allRound = (room: Room): RoomSide[] =>
  STEPS.map((step) => ({ room, step }));

/**
 * The open sides of `near`, as seen from any of `seats`, past which no room of
 * `rooms` is. None is in sight from those, which `near` is the view of: only who
 * has gone farther can see one.
 */
export const openEnds = (
  walls: Walls,
  seats: readonly Room[],
  near: readonly Room[],
  rooms: Rooms,
): RoomSide[] =>
  near
    .filter(({ x, y }) =>
      seats.some((seat) => isNear(x, seat.x) && isNear(y, seat.y)),
    )
    .flatMap((room) => allRound(room))
    .filter(
      ({ room, step }) =>
        opens(walls, room, step) && !rooms.has(roomKey(stepped(room, step))),
    );
