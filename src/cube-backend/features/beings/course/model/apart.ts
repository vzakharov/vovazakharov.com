import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt, roomKey } from '@/cube/entities/world';

import { type Course, endOf, sampled } from './course';
import type { Life } from './life';
import { STIRRED } from './pace';
import { distance } from './thread';

/** How far its quarry may have moved, as a share of the way to it, before an avenger aims anew. */
const ASTRAY = 0.15;

/** Whether the quarry has left where `life`, now `at`, was going to: for one that hides, the room it hides from. */
export function isAstray(
  { quarry, aimed, hides }: Life,
  at: Location,
): boolean {
  if (quarry === aimed) return false;
  if (quarry === null || aimed === null) return true;
  if (hides && quarry.room === aimed.room) return false;
  const moved = distance(quarry, aimed);
  if (moved === Infinity) return true;
  const far = distance(at, quarry);
  return far !== Infinity && moved > Math.max(STIRRED, ASTRAY * far);
}

/** Whether `course` leads to another place. */
export const isWalk = (course: Course): boolean =>
  distance(sampled(course, course.starts), sampled(course, endOf(course))) > 0;

/** The rooms `life` has yet to walk through at `now`, by key; none for one that stands. */
function roomsAhead(life: Life, now: number): string[] {
  const { course } = life.plan;
  const { room, starts, marks } = course;
  if (!isWalk(course)) return [];
  const { n, x, y } = roomAt(room);
  return marks.flatMap(({ t, east, south }, index) => {
    if (starts + 1000 * t <= now) return [];
    // A mark may lie on a wall's line; between two of them is one room.
    const was = marks[index - 1] ?? { east, south };
    const [across, down] = [(was.east + east) / 2, (was.south + south) / 2];
    return roomKey({
      n,
      x: x + BigInt(Math.floor(across)),
      y: y + BigInt(Math.floor(down)),
    });
  });
}

/** The rooms any of `pack` has yet to walk through at `now`, by key, but for those about to choose their ways anew. */
export const waysOf = (
  pack: readonly Life[],
  now: number,
): ReadonlySet<string> =>
  new Set(
    pack
      .filter((life) => !isAstray(life, sampled(life.plan.course, now)))
      .flatMap((life) => roomsAhead(life, now)),
  );

/** Whether the one of `pack` that shows itself has come to cross the way `life` is on at `now`: all that hide make way for it. */
export function isCrossed(
  life: Life,
  pack: readonly Life[],
  now: number,
): boolean {
  const ways = waysOf(
    pack.filter(({ hides }) => !hides),
    now,
  );
  const here = sampled(life.plan.course, now).room;
  return roomsAhead(life, now).some((key) => key !== here && ways.has(key));
}
