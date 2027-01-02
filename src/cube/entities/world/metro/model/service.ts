/**
 * The service passages behind the doors of a tunnel: from the room behind a
 * door, every way on for as long as there is only one, up to the first opening
 * with a choice after it. That opening has a door in it, and whatever is this
 * side of it is a backroom.
 */
import type { MetroRoom } from './rooms';

/** How many rooms on from a door a passage goes at the most, so that all of it is in reach of the track. */
const MOST_ON = 9;
/** The most rooms of a dead end that is taken for a part of the passage it is off, and for no way on. */
const DEAD_END = 3;

/** The rooms of a region round its tunnels. */
export type Behind = {
  beside: ReadonlyMap<MetroRoom, readonly MetroRoom[]>;
  /** How many openings a room has out of its region. */
  waysOut: (room: MetroRoom) => number;
  /** Whether a room has a station's own door in it, which is for everybody. */
  isPublic: (room: MetroRoom) => boolean;
};

/** The rooms of the passages behind the doors in the rooms of `starts`. */
export function servicePassages(
  starts: Iterable<MetroRoom>,
  { beside, waysOut, isPublic }: Behind,
): ReadonlySet<MetroRoom> {
  const staffed = new Set<MetroRoom>();
  const onwardOf = (room: MetroRoom, from: MetroRoom): MetroRoom[] =>
    (beside.get(room) ?? []).filter((to) => to !== from);

  /** The rooms from `room` on, come to from `from`, where there are few and no way out of them; null where they lead on. */
  function deadEnd(room: MetroRoom, from: MetroRoom): MetroRoom[] | null {
    const rooms = new Set([room]);
    for (const one of rooms) {
      if (rooms.size > DEAD_END || waysOut(one) > 0 || isPublic(one))
        return null;
      for (const to of beside.get(one) ?? [])
        if (to !== from && !staffed.has(to)) rooms.add(to);
    }
    return [...rooms];
  }

  /** Takes in the passage that goes from `from`, a room of it, to `room`. */
  function follow(room: MetroRoom, from: MetroRoom): void {
    let [at, was] = [room, from];
    for (let on = 1; on <= MOST_ON; on += 1) {
      if (staffed.has(at) || isPublic(at)) return;
      const ways: MetroRoom[] = [];
      const ends: MetroRoom[] = [];
      for (const to of onwardOf(at, was)) {
        const end = deadEnd(to, at);
        if (end === null) ways.push(to);
        else ends.push(...end);
      }
      if (ways.length + waysOut(at) > 1) return;
      for (const one of [at, ...ends]) staffed.add(one);
      const [next] = ways;
      if (next === undefined) return;
      [at, was] = [next, at];
    }
  }

  for (const start of starts) {
    if (isPublic(start)) continue;
    staffed.add(start);
    for (const to of beside.get(start) ?? []) follow(to, start);
  }
  return staffed;
}
