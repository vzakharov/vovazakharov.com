import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Location } from '@/cube/shared/backend-protocol';
import {
  carried,
  DROP,
  EXIT,
  type Facing,
  holeMiddle,
  type InRoom,
  isRoom,
  type Room,
  roomKey,
  roomNamed,
  under,
  wayThrough,
} from '@/cube/entities/world';

import { type Course, endOf, runsFor, sampled, standing } from './course';
import type { Jump } from './jumps';
import type { Plan } from './life';
import { firstOf, roomBefore, route } from './route';
import type { Hole, Senses } from './senses';
import { DOOR_MIDDLE, type Ending, type Gait, threaded } from './thread';

/** The longest course laid at once, in rooms: at a hunter's pace, some five minutes. */
const ROOMS_MOST = 96;

const MIDDLE = { u: 0.5, v: 0.5 };

/** A walk being laid: from where, when, and with what gait. */
export type Going = { senses: Senses; at: Location; now: number; gait: Gait };

/**
 * The course from `at` to `to` in `room` of its floor, or as much of the way
 * as one course holds, `whole` where it is all of it.
 */
export function walkTo(
  { senses, at, now, gait }: Going,
  room: Room,
  to: Ending,
  most: number = ROOMS_MOST,
): { course: Course; whole: boolean } {
  const from = roomNamed(at.room);
  const way = route(senses.rolled, from.n, from, room);
  const { steps, whole } = firstOf(way, most);
  const course = threaded(at, steps, whole ? to : MIDDLE, gait, now);
  return { course, whole };
}

/** `after`, setting out where `before` ends, as one course with it. */
function joined(before: Course, after: Course): Course {
  const [from, to] = [roomNamed(before.room), roomNamed(after.room)];
  const [east, south] = [Number(to.x - from.x), Number(to.y - from.y)];
  const runs = (after.starts - before.starts) / 1000;
  return {
    ...before,
    faces: after.faces,
    marks: [
      ...before.marks,
      ...after.marks.map((mark) => ({
        ...mark,
        t: mark.t + runs,
        east: mark.east + east,
        south: mark.south + south,
      })),
    ],
  };
}

/** How near its wall's line a being comes before it is through: any nearer is a rounding away from past it. */
const BRINK = 1e-6;

/** The middle of `door`'s doorway, from the room it is gone through from. */
function brinkOf({ isEast, toward }: Facing): InRoom {
  const line = toward === 1 ? 1 - BRINK : BRINK;
  return isEast
    ? { u: line, v: DOOR_MIDDLE }
    : { u: DOOR_MIDDLE, v: line };
}

const waysOf = ({ isEast, toward }: Facing): number =>
  isEast ? (toward === 1 ? 0 : Math.PI) : (toward * Math.PI) / 2;

/** The circles one that cannot stand still runs before a shut door, in room sides. */
const CIRCLE = { round: 0.2, points: 12 } as const;

/** A body running circles about its room's middle for `seconds`, whole ones. */
function circling(at: Location, now: number, seconds: number, pace: number): Course {
  const lap = (2 * Math.PI * CIRCLE.round) / pace;
  const laps = Math.floor(seconds / lap);
  if (laps === 0) return standing(at, now, seconds);
  const count = laps * CIRCLE.points;
  return {
    room: at.room,
    starts: now,
    yaw: at.yaw,
    faces: null,
    marks: Array.from({ length: count + 1 }, (_, point) => {
      const angle = (2 * Math.PI * point) / CIRCLE.points;
      return {
        t: (seconds * point) / count,
        east: 0.5 + CIRCLE.round * Math.cos(angle),
        south: 0.5 + CIRCLE.round * Math.sin(angle),
        up: 0,
        scale: 1,
      };
    }),
  };
}

/** Seconds early at a door under which a body just comes a little late to it. */
const PUNCTUAL = 1;

/**
 * The way to `jump`'s door and through it at its moment. One that is early
 * waits in the room before it: `frantic`, in circles, else still, facing it.
 */
export function throughDoor(
  going: Going,
  { door, at: opens }: Jump,
  frantic: boolean,
): Plan {
  const { gait } = going;
  const before = roomBefore(door);
  const { n, x, y, isEast, toward } = door;
  const then: Plan['then'] = {
    do: 'through',
    door: { room: roomKey({ n, x, y }), isEast, toward },
  };
  const straight = walkTo(going, before, brinkOf(door), Infinity).course;
  if (endOf(straight) >= opens - 1000 * PUNCTUAL) {
    return { course: delayed(straight, opens), then };
  }
  const faces = waysOf(door);
  const wait = frantic
    ? { u: 0.5 + CIRCLE.round, v: 0.5 }
    : { ...MIDDLE, faces };
  const come = walkTo(going, before, wait, Infinity).course;
  const stood = sampled(come, endOf(come));
  const goes = (now: number) => threaded(stood, [], brinkOf(door), gait, now);
  const last = runsFor(goes(0));
  const spare = Math.max(0, (opens - endOf(come)) / 1000 - last);
  const waited = frantic
    ? circling(stood, endOf(come), spare, gait.pace)
    : standing(stood, endOf(come), spare, faces);
  const course = joined(joined(come, waited), goes(endOf(waited)));
  return { course: delayed(course, opens), then };
}

/** `course` ending no sooner than `at`: the body stands at its end till then. */
function delayed(course: Course, at: number): Course {
  const last = course.marks.at(-1);
  if (last === undefined || endOf(course) >= at) return course;
  const t = (at - course.starts) / 1000;
  return { ...course, marks: [...course.marks, { ...last, t }] };
}

/** `at`, on `near`'s brink, as it stands once through it and out of `far`. */
export function comeOut(at: Location, near: Facing, far: Facing): Location {
  const { n, x, y } = roomNamed(at.room);
  const { u, v, yaw, eyeAbove, scale } = at;
  const out = carried(
    { n, x, y, u, v, yaw, eyeAbove, scale, elevation: 0 },
    near,
    far,
  );
  const held = (w: number) => Math.min(1 - BRINK, Math.max(BRINK, w));
  return {
    room: roomKey(out),
    u: held(out.u),
    v: held(out.v),
    eyeAbove,
    scale,
    yaw: out.yaw,
  };
}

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
  if (!whole) return { course, then: { do: 'look' } };
  const frame = roomNamed(course.room);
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
    then: {
      do: 'come-out',
      at: footed(
        { room: roomKey(below), ...MIDDLE, yaw: 0, eyeAbove: 0, scale: 1 },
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
  const { course, whole } = walkTo(going, under(room, quarter), MIDDLE);
  if (!whole) return { course, then: { do: 'look' } };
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
    then: {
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
  const { course } = walkTo(going, inside, { ...spot, faces });
  const there = sampled(course, endOf(course));
  return {
    course: joined(course, standing(there, endOf(course), seconds, faces)),
    then: { do: 'look' },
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
  const here = roomNamed(going.at.room);
  const { n, x, y } = here;
  for (const far of ROAMS.far) {
    for (const veer of VEERS) {
      const way = heading + (veer * Math.PI) / 2;
      const room = {
        n,
        x: x + BigInt(Math.round(far * Math.cos(way))),
        y: y + BigInt(Math.round(far * Math.sin(way))),
      };
      if (!isRoom(n, room.x, room.y)) continue;
      const { course, whole } = walkTo(going, room, MIDDLE, ROAMS.most);
      if (whole) return { course, heading: way };
    }
  }
  return { course: standing(going.at, going.now, 1), heading };
}
