import type { Location } from '@/cube/shared/backend-protocol';
import { type RolledMaze, roomAt } from '@/cube/entities/world';

import { type Course, runsFor } from './course';
import { LUNGE } from './pace';
import { firstOf, route } from './route';
import { distance, type Gait, threaded } from './thread';

/** A way through one wall's opening at most, or round one corner, and whether the one at its end is in sight along it. */
export type Close = { course: Course; isSeen: boolean; isInRoom: boolean };

/**
 * The way from `at` to `to` from `now`, where they are in one room or next to
 * each other by an open way; null where a wall is between them. One past a
 * leaf or round a corner is near, and not in sight.
 */
export function closeBy(
  rolled: RolledMaze,
  at: Location,
  to: Location,
  gait: Gait,
  now: number,
): Close | null {
  const [from, into] = [roomAt(at.room), roomAt(to.room)];
  if (from.n !== into.n) return null;
  const { steps, whole } = firstOf(route(rolled, from.n, from, into), 2);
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
