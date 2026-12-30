import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import { type Course, pointIn, runsFor, standing } from './course';
import { grounded, isAcrossGap } from './ground';
import { LUNGE } from './pace';
import { firstOf, route } from './route';
import type { Senses } from './senses';
import { distance, type Gait, threaded } from './thread';

/** A way through one wall's opening at most, or round one corner, and whether the one at its end is in sight along it. */
export type Close = { course: Course; isSeen: boolean; isInRoom: boolean };

/** The way straight from `at` to `to` from `now`, through whatever is between them. */
function straightTo(
  at: Location,
  to: Location,
  { sidesPerSecond }: Gait,
  now: number,
): Course {
  const course = standing(at, now, distance(at, to) / sidesPerSecond);
  const [east, south] = pointIn(roomAt(at.room), to);
  const [first, last] = course.marks;
  if (first === undefined || last === undefined) return course;
  return { ...course, marks: [first, { ...last, east, south }] };
}

/**
 * The way from `one` to `other` from `now`, where they are in one room, next
 * to each other by an open way or either side of a gap a slanted wall left;
 * null where a wall is between them. One past a leaf or round a corner is
 * near, and not in sight.
 */
export function closeBy(
  senses: Senses,
  one: Location,
  other: Location,
  gait: Gait,
  now: number,
): Close | null {
  const [at, to] = [grounded(senses, one), grounded(senses, other)];
  const [from, into] = [roomAt(at.room), roomAt(to.room)];
  if (from.n !== into.n) return null;
  if (isAcrossGap(senses, at, to)) {
    const course = straightTo(at, to, gait, now);
    return { course, isInRoom: true, isSeen: true };
  }
  const { steps, whole } = firstOf(route(senses.rolled, from.n, from, into), 2);
  const isCorner = from.x !== into.x && from.y !== into.y;
  if (!whole || steps.length > (isCorner ? 2 : 1)) return null;
  const course = threaded(at, steps, to, gait, now);
  const walks = runsFor(course) * gait.sidesPerSecond;
  return {
    course,
    isInRoom: steps.length === 0,
    isSeen:
      steps.every(({ hasLeaf }) => !hasLeaf) &&
      walks <= LUNGE.straight * distance(at, to),
  };
}
