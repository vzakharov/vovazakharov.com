import { z } from 'zod';

import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import { type Location, locationSchema } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import { type Room, roomAt, roomKey } from '@/cube/entities/world';

const { room: ROOM } = locationSchema.shape;

/**
 * A point of a course: `t` seconds into it, `east` and `south` of the
 * north-west corner of the course's room in room sides.
 */
const markSchema = z.object({
  t: z.number(),
  east: z.number(),
  south: z.number(),
});

export type Mark = z.infer<typeof markSchema>;

/**
 * A being's way over one floor: where it is at any moment from `starts`, in
 * milliseconds since the epoch, is read off its marks, so nothing moves it
 * between two looks. `room` is the frame its marks are in, `yaw` how it
 * stood when it set out, and `faces` how it turns once it has come to a stand
 * at the end, null where it keeps the way it came. `isBackwards`, it is
 * walked with its back to the way it goes.
 */
export const courseSchema = z.object({
  room: ROOM,
  starts: z.number(),
  yaw: z.number(),
  faces: z.number().nullable(),
  isBackwards: z.boolean().optional(),
  marks: z.array(markSchema).min(1),
});

export type Course = z.infer<typeof courseSchema>;

/** How long a course runs, in seconds. */
export const runsFor = ({ marks }: Course): number => marks.at(-1)?.t ?? 0;

/** When a course ends, in milliseconds since the epoch. */
export const endOf = (course: Course): number =>
  course.starts + 1000 * runsFor(course);

/** The mark a body is at `t` seconds in, between the two it was given. */
function markAt({ marks }: Course, t: number): Mark {
  // The first mark past `t`, by halving: a course is sampled ten times a second.
  let [lo, hi] = [0, marks.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((marks[mid]?.t ?? Infinity) > t) hi = mid;
    else lo = mid + 1;
  }
  const to = marks[lo] ?? marks.at(-1);
  const from = marks[lo - 1] ?? to;
  if (from === undefined || to === undefined) {
    throw new Error('A course with no marks');
  }
  const k = to.t > from.t ? clamp01((t - from.t) / (to.t - from.t)) : 1;
  const mix = (a: number, b: number) => lerp(a, b, k);
  return {
    t,
    east: mix(from.east, to.east),
    south: mix(from.south, to.south),
  };
}

/**
 * The seconds either side of a moment a body's heading is taken over, so it
 * leans into a corner before the corner and out of it after.
 */
const LEANS = 0.18;
/** The seconds a body takes to turn from how it stood to the way it goes. */
const TURNS = 0.4;
/** How far a body goes in two `LEANS` at the least to have a heading. */
const STIRS = 1e-3;
/** How far apart two marks are at the least for a body to go from one to the other. */
const MOVES = 1e-6;

const towards = (from: number, to: number, k: number): number =>
  from + shortTurn(to - from) * smooth(k);

/** How a body on a course is turned as it goes from `from` to `to`, null where it goes less than `least`. */
const headingOf = (
  { isBackwards = false }: Course,
  from: Mark,
  to: Mark,
  least: number,
): number | null => {
  const [east, south] = [to.east - from.east, to.south - from.south];
  if (Math.hypot(east, south) < least) return null;
  return Math.atan2(south, east) + (isBackwards ? Math.PI : 0);
};

type Stood = { faced: number; ends: number };

/** How a body that `faced` one way as it came to a stand is turned `t` seconds in, on its way round to `next`. */
const turning = ({ faced, ends }: Stood, next: number, t: number): number =>
  towards(faced, next, (t - ends - LEANS) / TURNS);

/**
 * How a body that stands still `t` seconds in is turned: it keeps the way it
 * came while it turns to the way it goes next, or at the last to `faces`.
 */
function stoodAt(course: Course, t: number): number {
  const { yaw, faces, marks } = course;
  let came = { faced: yaw, ends: -LEANS };
  for (const [index, to] of marks.entries()) {
    const from = marks[index - 1];
    const heading =
      from === undefined ? null : headingOf(course, from, to, MOVES);
    if (from === undefined || heading === null) continue;
    if (to.t > t) return turning(came, heading, t);
    came = { faced: heading, ends: to.t };
  }
  return faces === null ? came.faced : turning(came, faces, t);
}

function yawAt(course: Course, t: number): number {
  // Setting out, it turns to one heading, the one it will have by then: to
  // follow a heading as it swings past its back would turn it about at once.
  const at = Math.max(t, Math.min(TURNS, runsFor(course)));
  const [from, to] = [markAt(course, at - LEANS), markAt(course, at + LEANS)];
  const going = headingOf(course, from, to, STIRS) ?? stoodAt(course, at);
  return towards(course.yaw, going, t / TURNS);
}

/** A place on a floor, `east` and `south` of the corner of its `room`. */
export type Point = readonly [east: number, south: number];

/** `at` in the frame of `frame`, a room of its floor. */
export const pointIn = (frame: Room, at: Location): Point => {
  const { x, y } = roomAt(at.room);
  return [Number(x - frame.x) + at.u, Number(y - frame.y) + at.v];
};

/** The room a point in the frame of `frame` lies in, by key. */
export const roomUnder = ({ n, x, y }: Room, [east, south]: Point): string =>
  roomKey({
    n,
    x: x + BigInt(Math.floor(east)),
    y: y + BigInt(Math.floor(south)),
  });

/** What is left of one coordinate past whole rooms, as `locationSchema` has it. */
const pastRooms = (w: number): number =>
  // The difference rounds to 1 for a `w` a hair under a room's edge.
  Math.min(w - Math.floor(w), 1 - Number.EPSILON);

/** Where the body of `course` is at `now`, before its start or past its end at either's mark. */
export function sampled(course: Course, now: number): Location {
  const t = Math.min(
    runsFor(course),
    Math.max(0, (now - course.starts) / 1000),
  );
  const { east, south } = markAt(course, t);
  return {
    room: roomUnder(roomAt(course.room), [east, south]),
    u: pastRooms(east),
    v: pastRooms(south),
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: yawAt(course, t),
  };
}

/** A course that stands at `at` for `seconds`, turned to `faces`. */
export function standing(
  at: Location,
  starts: number,
  seconds: number,
  faces: number | null = null,
): Course {
  const { room, u, v, yaw } = at;
  const mark = { east: u, south: v };
  return {
    room,
    starts,
    yaw,
    faces,
    marks: [
      { t: 0, ...mark },
      { t: seconds, ...mark },
    ],
  };
}

/** `course` broken off at `at`, a moment of it. */
export function brokenOff(course: Course, at: number): Course {
  const t = (at - course.starts) / 1000;
  const marks = course.marks.filter((mark) => mark.t < t);
  return { ...course, marks: [...marks, markAt(course, t)] };
}
