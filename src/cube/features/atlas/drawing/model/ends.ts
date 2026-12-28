import { pick } from '@/kernel/shared/lib/collections';

import {
  type Cell,
  holesOf,
  type InQuarter,
  isLanding,
  parent,
  type Room,
  type World,
} from '@/cube/entities/world';

import { type Known, placeOf } from '../../chart';

/** The room with a floor's hole, and the one the hole over it drops a body into, each null until known. */
export type Ends = {
  hole: (Cell & InQuarter) | null;
  landing: Cell | null;
};

/** How many rooms are looked in at once: each takes eight hashes, and a map asks every frame. */
const LOOKED_IN = 8;

type Floor = Ends & {
  /** The rooms looked in, by the key a map holds them by. */
  asked: Set<string>;
  /** Whether some are being looked in. */
  isLooking: boolean;
};

/**
 * Finds the ends of the floors of `world` in the rooms a map says were stood
 * in: finding the hole is the quest, and it is easily missed from another room,
 * though the map may have that room. The rooms are looked in a few at each call,
 * the last of them once `isWhole`.
 */
export function endsFrom(
  world: World,
): (n: number, known: Known) => Ends & { isWhole: boolean } {
  const floors = new Map<number, Floor>();

  const look = async (floor: Floor, rooms: readonly Room[]): Promise<void> => {
    const over = rooms.map((room) => parent(room));
    const holeOf = await holesOf(world, [...rooms, ...over]);
    for (const room of rooms) {
      const quarter = holeOf(room);
      const cell = pick(room, 'x', 'y');
      if (quarter !== null) floor.hole = { ...cell, quarter };
      if (isLanding(room, holeOf)) floor.landing = cell;
    }
    floor.isLooking = false;
  };

  return (n, { rooms, walked }) => {
    const floor = floors.get(n) ?? {
      hole: null,
      landing: null,
      asked: new Set<string>(),
      isLooking: false,
    };
    floors.set(n, floor);
    // A floor has one of each, so there is nothing to look for past both.
    const isFound = floor.hole !== null && floor.landing !== null;
    if (!isFound && !floor.isLooking) {
      const next: Room[] = [];
      for (const key of walked) {
        if (next.length === LOOKED_IN) break;
        const room = rooms.get(key);
        if (room === undefined || floor.asked.has(key)) continue;
        floor.asked.add(key);
        next.push({ n, ...pick(room, 'x', 'y') });
      }
      if (next.length > 0) {
        floor.isLooking = true;
        look(floor, next).catch((error: unknown) => {
          reportError(error);
        });
      }
    }
    // The floors are the page's, and what was stood in is one player's.
    const stood = <Of extends Cell>(found: Of | null): Of | null =>
      found !== null && walked.has(placeOf(found)) ? found : null;
    return {
      hole: stood(floor.hole),
      landing: stood(floor.landing),
      isWhole: !floor.isLooking,
    };
  };
}
