import type { Location } from '@/cube/shared/backend-protocol';
import {
  firstOf,
  type InRoom,
  isRoom,
  type Passing,
  type Room,
  roomAt,
  roomKey,
  roomsTo,
  route,
} from '@/cube/entities/world';

import {
  type Amid,
  type Course,
  endOf,
  type Gait,
  runsFor,
  sampled,
  standing,
  threaded,
} from '../../course';
import { entryOn } from './refuge';

/** The longest course laid at once, in rooms: at a revenant's pace, some five minutes. */
export const COURSE_ROOMS = 96;

/** The middle of a room. */
export const ROOM_MIDDLE = { u: 0.5, v: 0.5 };

/** A walk being laid: from where, when, and with what gait. */
export type Going = Amid & Gait & { at: Location; sets: number };

/**
 * The course from `at` by `way` to `to` in the room it ends in, or as much of
 * the way as one course holds, `whole` where it is all of it.
 */
export function along(
  { at, sets, sidesPerSecond, berth }: Going,
  way: Iterable<Passing>,
  to: InRoom,
  most: number = COURSE_ROOMS,
): { course: Course; whole: boolean } {
  const { steps, whole } = firstOf(way, most);
  const course = threaded(
    at,
    steps,
    whole ? to : ROOM_MIDDLE,
    { sidesPerSecond, berth },
    sets,
  );
  return { course, whole };
}

/** The course `along` the shortest way from `at` to `to` in `room` of its floor. */
export function walkTo(
  going: Going,
  room: Room,
  to: InRoom,
  most?: number,
): { course: Course; whole: boolean } {
  const { senses, at } = going;
  const from = roomAt(at.room);
  return along(going, route(senses.rolled, from.n, from, room), to, most);
}

/** `going` as it goes on from the end of `course`. */
export function goingOn(going: Going, course: Course): Going {
  const sets = endOf(course);
  return { ...going, at: sampled(course, sets), sets };
}

/** `after`, setting out where `before` ends, as one course with it. */
export function joined(before: Course, after: Course): Course {
  const { room, starts, faces, marks } = after;
  const [from, to] = [roomAt(before.room), roomAt(room)];
  const [east, south] = [Number(to.x - from.x), Number(to.y - from.y)];
  const runs = (starts - before.starts) / 1000;
  return {
    ...before,
    faces,
    marks: [
      ...before.marks,
      ...marks.map((mark) => ({
        ...mark,
        t: mark.t + runs,
        east: mark.east + east,
        south: mark.south + south,
      })),
    ],
  };
}

/** The room `far` off `from` by `angle`. */
export const offFrom = (
  { n, x, y }: Room,
  angle: number,
  far: number,
): Room => ({
  n,
  x: x + BigInt(Math.round(far * Math.cos(angle))),
  y: y + BigInt(Math.round(far * Math.sin(angle))),
});

/** Rooms from one look around to the next, by how much is tried first, and the most of walking they may take. */
const ROAMS = { far: [10, 6, 3], most: 30 } as const;

/** Quarter turns off a heading, in the order they are tried. */
const VEERS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2] as const;

/**
 * A run on along `heading`, to a room some way off, and the heading it leaves
 * the being with: the same where the walls and the floor's edge let it, else
 * the least turn off it that leads anywhere on foot, by no room of its
 * quarry's own.
 */
export function roamOn(
  going: Going,
  heading: number,
): { course: Course; heading: number } {
  const { rolled } = going.senses;
  const here = roomAt(going.at.room);
  for (const far of ROAMS.far) {
    for (const veer of VEERS) {
      const way = heading + (veer * Math.PI) / 2;
      const room = offFrom(here, way, far);
      if (!isRoom(room.n, room.x, room.y)) continue;
      if (going.isOwn(roomKey(room))) continue;
      // Counted first, as nothing past `most` is searched for the count.
      if (roomsTo(rolled, here, room, ROAMS.most) === Infinity) continue;
      const steps = [...route(rolled, here.n, here, room)];
      if (entryOn(going, steps) !== -1) continue;
      const { course } = along(going, steps, ROOM_MIDDLE);
      return { course, heading: way };
    }
  }
  return { course: standing(going.at, going.sets, 1), heading };
}

/** The seconds of one course of a being that wanders: one nobody sees is looked at no oftener. */
const WANDERS_FOR = 300;

/** Runs on along `heading`, turned by `drift` after each, as one course of some `WANDERS_FOR` seconds. */
export function wander(
  going: Going,
  heading: number,
  drift: (run: number) => number,
): { course: Course; heading: number } {
  let on = roamOn(going, heading);
  for (let run = 1; runsFor(on.course) < WANDERS_FOR; run += 1) {
    const { course, heading: left } = roamOn(
      goingOn(going, on.course),
      on.heading + drift(run),
    );
    on = { course: joined(on.course, course), heading: left };
  }
  return on;
}
