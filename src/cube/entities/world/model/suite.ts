import type { Sides } from '@/cube/shared/lib/sides';

import { type Room, roomKey } from './room';
import { type Step, stepped, STEPS } from './rooms';

/**
 * Rooms of one floor that share sides, whatever stands between them, and whose
 * owner has them as one: north to south, then west to east, so that everybody
 * who finds the same rooms finds the same suite.
 */
export type Suite = readonly [Room, ...Room[]];

/** The suite `room` is in, of the rooms whose keys `has`. */
export function suiteOf(room: Room, has: (key: string) => boolean): Suite {
  const found = new Map([[roomKey(room), room]]);
  // A map's walk goes on to what is added on the way.
  for (const from of found.values()) {
    for (const step of STEPS) {
      const beside = stepped(from, step);
      const key = roomKey(beside);
      if (has(key)) found.set(key, beside);
    }
  }
  const [first = room, ...rest] = [...found.values()].toSorted(
    (a, b) => Number(a.y - b.y) || Number(a.x - b.x),
  );
  return [first, ...rest];
}

/**
 * Which of the rooms around one are its suite's: through its sides, and across
 * its corners, corner `c` being between side `c` and the one after it. A suite
 * ends by the sides where none is, and turns in at a corner with both its
 * sides joined and none across it.
 */
export type Joined = { beside: Sides; across: Sides };

/** What of the suite of `room` is around it, of the rooms whose keys `has`. */
export function joinedTo(room: Room, has: (key: string) => boolean): Joined {
  const [east, south, west, north] = STEPS;
  const isIn = (...steps: Step[]): boolean => {
    let on = room;
    for (const step of steps) on = stepped(on, step);
    return has(roomKey(on));
  };
  return {
    beside: [isIn(east), isIn(south), isIn(west), isIn(north)],
    across: [
      isIn(east, south),
      isIn(south, west),
      isIn(west, north),
      isIn(north, east),
    ],
  };
}

/** The suites `rooms` make up. */
export function suitesOf(rooms: readonly Room[]): Suite[] {
  const left = new Map(rooms.map((room) => [roomKey(room), room]));
  const suites: Suite[] = [];
  for (const room of left.values()) {
    const suite = suiteOf(room, (key) => left.has(key));
    for (const own of suite) left.delete(roomKey(own));
    suites.push(suite);
  }
  return suites;
}
