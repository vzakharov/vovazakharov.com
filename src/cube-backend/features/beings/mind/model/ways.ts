import type { Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  DROP,
  EXIT,
  type Facing,
  holeMiddle,
  type InRoom,
  isRoom,
  type Room,
  roomAt,
  roomKey,
  under,
  wayThrough,
} from '@/cube/entities/world';

import {
  type Course,
  DOOR_MIDDLE,
  endOf,
  firstOf,
  type Gait,
  type Hole,
  type Plan,
  route,
  runsFor,
  sampled,
  standing,
  threaded,
  type WithSenses,
} from '../../course';

/** The longest course laid at once, in rooms: at an avenger's pace, some five minutes. */
const ROOMS_MOST = 96;

/** The middle of a room. */
export const ROOM_MIDDLE = { u: 0.5, v: 0.5 };

/** A walk being laid: from where, when, and with what gait. */
export type Going = WithSenses & Gait & { at: Location; sets: number };

/**
 * The course from `at` to `to` in `room` of its floor, or as much of the way
 * as one course holds, `whole` where it is all of it.
 */
export function walkTo(
  { senses, at, sets, sidesPerSecond, berth }: Going,
  room: Room,
  to: InRoom,
  most: number = ROOMS_MOST,
): { course: Course; whole: boolean } {
  const from = roomAt(at.room);
  const way = route(senses.rolled, from.n, from, room);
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

const waysOf = ({ isEast, toward }: Facing): number =>
  isEast ? (toward === 1 ? 0 : Math.PI) : (toward * Math.PI) / 2;

/** The scale a body goes down a hole at, as a player that took a pill does. */
const SMALL = 0.5;
/** The seconds it shrinks for beside a hole, and falls for in it. */
const HOLES = { shrinks: 0.9, falls: 1.1, rises: 0.5, beside: 0.12 } as const;

/** `at` with its feet `up` over the slab, at `scale`. */
const footed = (at: Location, up: number, scale: number): Location => ({
  ...at,
  scale,
  eyeAbove: up + EYE_HEIGHT * scale,
});

/** The way to the hole in `hole`'s room, small, and down it to the floor below. */
export function downHole(going: Going, { room, quarter }: Hole): Plan {
  const { u, v } = holeMiddle(quarter);
  // Beside it on the way to the room's middle, where the slab is whole.
  const beside = {
    u: u + Math.sign(0.5 - u) * HOLES.beside,
    v: v + Math.sign(0.5 - v) * HOLES.beside,
  };
  const { course, whole } = walkTo(going, room, beside);
  if (!whole) return { course, next: { do: 'look' } };
  const frame = roomAt(course.room);
  const [east, south] = [Number(room.x - frame.x), Number(room.y - frame.y)];
  const runs = runsFor(course);
  const small = runs + HOLES.shrinks;
  const from = { east: east + beside.u, south: south + beside.v };
  const into = { east: east + u, south: south + v, scale: SMALL };
  const below = under(room, quarter);
  return {
    course: {
      ...course,
      marks: [
        ...course.marks,
        { t: small, ...from, up: 0, scale: SMALL },
        { t: small + 0.3, ...into, up: 0.02 },
        { t: small + HOLES.falls, ...into, up: -DROP },
      ],
    },
    next: {
      do: 'come-out',
      at: footed(
        { room: roomKey(below), ...ROOM_MIDDLE, yaw: 0, eyeAbove: 0, scale: 1 },
        0,
        1,
      ),
    },
  };
}

/** How high over the slab a rising body's feet are when its eye passes the ceiling. */
const RISEN = 0.18;

/** The way to the room under `hole`, and up through its ceiling to the floor above. */
export function upHole(going: Going, { room, quarter }: Hole): Plan {
  const { course, whole } = walkTo(going, under(room, quarter), ROOM_MIDDLE);
  if (!whole) return { course, next: { do: 'look' } };
  const last = course.marks.at(-1);
  const t = runsFor(course) + HOLES.rises;
  return {
    course: {
      ...course,
      marks: [
        ...course.marks,
        ...(last === undefined ? [] : [{ ...last, t, up: RISEN }]),
      ],
    },
    next: {
      do: 'come-out',
      at: footed(
        {
          room: roomKey(room),
          ...holeMiddle(quarter),
          yaw: 0,
          eyeAbove: 0,
          scale: SMALL,
        },
        RISEN * SMALL - DROP,
        SMALL,
      ),
    },
  };
}

/** How far short of the outer face of the cube's wall one waiting in its doorway stands. */
const SILL = 0.03;

/** The way to the cube's one way out, to stand in it looking at the sand, `seconds` long. */
export function toExit(going: Going, seconds: number): Plan {
  const { wall } = EXIT;
  const inside: Room = { n: 1, x: 0n, y: 0n };
  const out = wayThrough(wall, inside);
  const line = out.toward === 1 ? 1 - SILL : SILL;
  const spot = out.isEast
    ? { u: line, v: DOOR_MIDDLE }
    : { u: DOOR_MIDDLE, v: line };
  const faces = waysOf(out);
  const { course } = walkTo(going, inside, spot);
  const there = sampled(course, endOf(course));
  return {
    course: joined(course, standing(there, endOf(course), seconds, faces)),
    next: { do: 'look' },
  };
}

/** Rooms from one look around to the next, by how much is tried first, and the most of walking they may take. */
const ROAMS = { far: [10, 6, 3], most: 30 } as const;

/** Quarter turns off a heading, in the order they are tried. */
const VEERS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2] as const;

/**
 * A run on along `heading`, to a room some way off, and the heading it leaves
 * the being with: the same where the walls and the floor's edge let it, else
 * the least turn off it that leads anywhere on foot.
 */
export function roamOn(
  going: Going,
  heading: number,
): { course: Course; heading: number } {
  const here = roomAt(going.at.room);
  for (const far of ROAMS.far) {
    for (const veer of VEERS) {
      const way = heading + (veer * Math.PI) / 2;
      const room = offFrom(here, way, far);
      if (!isRoom(room.n, room.x, room.y)) continue;
      const { course, whole } = walkTo(going, room, ROOM_MIDDLE, ROAMS.most);
      if (whole) return { course, heading: way };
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
    const sets = endOf(on.course);
    const at = sampled(on.course, sets);
    const { course, heading: left } = roamOn(
      { ...going, at, sets },
      on.heading + drift(run),
    );
    on = { course: joined(on.course, course), heading: left };
  }
  return on;
}
