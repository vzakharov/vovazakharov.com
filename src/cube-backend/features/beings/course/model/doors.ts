import type { Pushed } from '@/cube/shared/backend-protocol';
import {
  type Doors,
  type Facing,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import { type Course, endOf, type Mark } from './course';
import type { Plan } from './life';

/** Milliseconds before a body is in a doorway that its leaf begins to swing, to be out of its way. */
const LEAF_LEADS = 300;

/** Milliseconds ahead that a door is told of, for a page to build what is seen through it. */
const TOLD_AHEAD = 1000;

/** Milliseconds after a leaf begins to swing that its door is still told of. */
const TOLD_AFTER = 1000;

/** How near a wall's line a course begins that comes out of a door in it. */
const ON_LINE = 1e-5;

const pushed = (
  { isEast, toward, ...wall }: Facing,
  opens: number,
): Pushed => ({
  room: roomKey(wall),
  isEast,
  toward,
  opens,
});

/** The walls a body crosses from `a` to `b`, each with the seconds into its course. */
function crossed(
  { room }: Course,
  a: Mark,
  b: Mark,
): Array<{ wall: Facing; t: number }> {
  const { n, x, y } = roomAt(room);
  return [true, false].flatMap((isEast) => {
    const [from, to] = isEast ? [a.east, b.east] : [a.south, b.south];
    const [was, is] = [Math.floor(from), Math.floor(to)];
    // A door is gone through square, from a mark before it to one after.
    if (Math.abs(is - was) !== 1) return [];
    const line = Math.max(was, is);
    const share = (line - from) / (to - from);
    const along = isEast
      ? a.south + share * (b.south - a.south)
      : a.east + share * (b.east - a.east);
    const [east, south] = isEast
      ? [line - 1, Math.floor(along)]
      : [Math.floor(along), line - 1];
    const wall: Facing = {
      n,
      x: x + BigInt(east),
      y: y + BigInt(south),
      isEast,
      toward: is > was ? 1 : -1,
    };
    return [{ wall, t: a.t + share * (b.t - a.t) }];
  });
}

/** The wall a course that begins on the line of one came out of, if any. */
function cameOutOf({ room, marks }: Course): Facing | null {
  const [first] = marks;
  if (first === undefined) return null;
  const { n, x, y } = roomAt(room);
  const { east, south } = first;
  if (east < ON_LINE) return { n, x: x - 1n, y, isEast: true, toward: 1 };
  if (east > 1 - ON_LINE) return { n, x, y, isEast: true, toward: -1 };
  if (south < ON_LINE) return { n, x, y: y - 1n, isEast: false, toward: 1 };
  if (south > 1 - ON_LINE) return { n, x, y, isEast: false, toward: -1 };
  return null;
}

/**
 * The doors on the way of `plan` that are opening, open or shutting at `now`
 * or soon will be. One it comes out of a portal by begins to swing as it
 * does, the leaf going before it.
 */
export function doorsAt(
  { course, next }: Plan,
  { isDoor }: Doors,
  now: number,
): Pushed[] {
  const { starts, marks } = course;
  const isTold = (opens: number): boolean =>
    opens < now + TOLD_AHEAD && opens > now - TOLD_AFTER;
  const out = isTold(starts) ? cameOutOf(course) : null;
  const doors = out !== null && isDoor(out) ? [pushed(out, starts)] : [];
  for (const [index, b] of marks.entries()) {
    const a = marks[index - 1];
    if (a === undefined || !isTold(starts + 1000 * b.t - LEAF_LEADS)) continue;
    for (const { wall, t } of crossed(course, a, b)) {
      const opens = starts + 1000 * t - LEAF_LEADS;
      if (isTold(opens) && isDoor(wall)) doors.push(pushed(wall, opens));
    }
  }
  const last = endOf(course) - LEAF_LEADS;
  if (next.do === 'through' && isTold(last)) {
    doors.push({ ...next.door, opens: last });
  }
  return doors;
}
