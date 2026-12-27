import {
  type Doored,
  type DoorWall,
  type Room,
  shutOf,
  stepped,
  STEPS,
  wallAcross,
} from '@/cube/entities/world';

import { type Found, placeOf, wallKey } from './found';

/** A maze as a map is drawn from it: its walls and doors, and which of these are portals. */
export type Plan = Doored & { isPortal: (door: DoorWall) => boolean };

/**
 * What a map made in another maze is in that of `plan`: every room stood in, and
 * of those only seen, the ones still joined to one stood in by rooms of the map;
 * about them all, the walls as they are now and the ways between them. A door
 * opened stays opened while one is there, and is a portal found if it is one now.
 * A way on to a room the map has not is left untold, as one nobody has looked
 * through.
 */
export function remade(
  plan: Plan,
  { rooms, walked, opened: doors, portals: led }: Found,
): Found {
  const had = new Map(rooms.map((room) => [placeOf(room), room]));
  const stays = new Map(walked.map((room) => [placeOf(room), room]));
  const wereOpened = new Set([...doors, ...led].map((door) => wallKey(door)));
  const walls: DoorWall[] = [];
  const opened: DoorWall[] = [];
  const portals: DoorWall[] = [];
  const crossed: DoorWall[] = [];

  /** Whether `wall`, taken in as it is now, lets through to the room behind it. */
  const letsThrough = (wall: DoorWall): boolean => {
    const kind = shutOf(plan, wall);
    if (kind === null) return true;
    walls.push(wall);
    if (kind === 'wall' || !wereOpened.has(wallKey(wall))) return false;
    opened.push(wall);
    // One that leads nowhere for now is a door to the room behind it.
    if (plan.isPortal(wall)) portals.push(wall);
    return true;
  };

  // A room that joins on the way is gone through in its turn.
  for (const room of stays.values()) {
    for (const step of STEPS) {
      const wall = wallAcross(room, step);
      const beyond = placeOf(stepped(room, step));
      const next = stays.get(beyond) ?? had.get(beyond);
      if (!letsThrough(wall) || next === undefined) continue;
      stays.set(beyond, next);
      crossed.push(wall);
    }
  }
  const joined = [...stays.values()];
  return { rooms: joined, walls, opened, portals, crossed, walked };
}

/** The rooms the maze has every wall about `rooms` by, each once. */
export const holdersAbout = ({ rooms, walked }: Found): Room[] => [
  ...new Map(
    [...rooms, ...walked]
      .flatMap((room) => STEPS.map((step) => wallAcross(room, step)))
      .map((wall) => [placeOf(wall), wall]),
  ).values(),
];
