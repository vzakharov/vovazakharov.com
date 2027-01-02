import { type Room, roomKey, stepped, STEPS } from '../../room';
import { STRAIGHT, throughCorners } from './corner';
import type { Doored } from './doorway';

/**
 * Rooms of one floor that share sides, whatever stands between them, or a
 * corner's floor, and whose owner has them as one: north to south, then west to
 * east, so that everybody who finds the same rooms finds the same suite.
 */
export type Suite = readonly [Room, ...Room[]];

/**
 * Whether `room` is no room any more, the world having made something else of
 * it: a tunnel of the metro's, where a station's room is still one, to buy and
 * to have. Nobody buys one that is lost. Of one bought before, the purchase
 * stands in the ledger and the sign on its wall; whatever else a bought room
 * gives its owner is over.
 */
export const isLost = ({ groundOf }: Doored, room: Room): boolean =>
  groundOf?.(room) === 'tunnel';

/**
 * The suite `room` is in, of the rooms whose keys `has`: a room that `isLost`
 * is in none with one that is not.
 */
export function suiteOf(
  walls: Doored,
  room: Room,
  has: (key: string) => boolean,
): Suite {
  const { slants = STRAIGHT } = walls;
  const wasLost = isLost(walls, room);
  const found = new Map([[roomKey(room), room]]);
  // A map's walk goes on to what is added on the way.
  for (const from of found.values()) {
    const adjoining = [
      ...STEPS.map((step) => stepped(from, step)),
      ...throughCorners(slants, from),
    ];
    for (const beside of adjoining) {
      const key = roomKey(beside);
      if (has(key) && isLost(walls, beside) === wasLost) found.set(key, beside);
    }
  }
  const [first = room, ...rest] = [...found.values()].toSorted(
    (a, b) => Number(a.y - b.y) || Number(a.x - b.x),
  );
  return [first, ...rest];
}

/** The suites `rooms` make up. */
export function suitesOf(walls: Doored, rooms: readonly Room[]): Suite[] {
  const left = new Map(rooms.map((room) => [roomKey(room), room]));
  const suites: Suite[] = [];
  for (const room of left.values()) {
    const suite = suiteOf(walls, room, (key) => left.has(key));
    for (const own of suite) left.delete(roomKey(own));
    suites.push(suite);
  }
  return suites;
}
