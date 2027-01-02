import { parent, type Room, roomKey } from '../../room';
import type { View } from '../../sight';
import { type HoleOf, type Laid, under } from '../../wall';
import { walledRooms } from './geometry';
import { type Hung, wallMount } from './mount';

/**
 * Whether `room` is the one the floor above's hole drops a body into; `holeOf`
 * must know the room over it, so floor 1's rooms, under nothing, never are.
 */
export function isLanding(room: Room, holeOf: HoleOf): boolean {
  if (room.n < 2) return false;
  const over = parent(room);
  const quarter = holeOf(over);
  return quarter !== null && roomKey(under(over, quarter)) === roomKey(room);
}

/** The landing rooms among those whose walls `view` draws, but for restrooms, whose walls are taken. */
export const landingsSeen = (walls: Laid, view: View, holeOf: HoleOf): Hung[] =>
  walledRooms(view)
    .filter((room) => isLanding(room, holeOf) && !walls.isRestroom(room))
    .map((room) => ({ room, mount: wallMount(walls, room) }));
