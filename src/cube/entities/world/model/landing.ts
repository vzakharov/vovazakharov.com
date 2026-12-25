import type { Laid } from './doorway';
import { walledRooms } from './geometry';
import { type HoleOf, under } from './hole';
import { type Hung, wallMount } from './mount';
import { type Room, roomKey } from './room';
import { parent, type View } from './rooms';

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
