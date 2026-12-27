import {
  type Doors,
  type DoorWall,
  shutOf,
  stepped,
  STEPS,
  wallAcross,
  type Walls,
} from '@/cube/entities/world';

import { type Found, FOUND_NONE, placeOf, wallKey } from './found';

/**
 * What a map made in another maze is in the one of `walls`: every room stood
 * in, and of those only seen, the ones still joined to one stood in by rooms of
 * the map; about them all, the walls as they are now and the ways between them.
 * A way on to a room the map has not is left untold, as one nobody has looked
 * through; the doors opened there and the portals found are none of this maze's.
 */
export function carried(walls: Walls & Doors, { rooms, walked }: Found): Found {
  const had = new Map(rooms.map((room) => [placeOf(room), room]));
  const stays = new Map(walked.map((room) => [placeOf(room), room]));
  const shut = new Map<string, DoorWall>();
  const crossed = new Map<string, DoorWall>();
  // A room that joins on the way is gone through in its turn.
  for (const room of stays.values()) {
    for (const step of STEPS) {
      const wall = wallAcross(room, step);
      const beyond = placeOf(stepped(room, step));
      const next = stays.get(beyond) ?? had.get(beyond);
      if (shutOf(walls, wall) !== null) shut.set(wallKey(wall), wall);
      else if (next !== undefined) {
        stays.set(beyond, next);
        crossed.set(wallKey(wall), wall);
      }
    }
  }
  return {
    ...FOUND_NONE,
    rooms: [...stays.values()],
    walls: [...shut.values()],
    crossed: [...crossed.values()],
    walked,
  };
}

/** A room by every wall about `rooms`, the one the maze has it by, each once. */
export const holdersAbout = ({ rooms, walked }: Found): DoorWall[] => [
  ...new Map(
    [...rooms, ...walked]
      .flatMap((room) => STEPS.map((step) => wallAcross(room, step)))
      .map((wall) => [placeOf(wall), wall]),
  ).values(),
];
