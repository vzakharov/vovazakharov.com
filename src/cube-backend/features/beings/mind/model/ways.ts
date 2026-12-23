import type { Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  carried,
  DROP,
  EXIT,
  type Facing,
  holeMiddle,
  type InRoom,
  isRoom,
  type Room,
  roomAt,
  roomKey,
  type Spotted,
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
  roomBefore,
  roomsTo,
  route,
  runsFor,
  sampled,
  standing,
  threaded,
  type WithSenses,
} from '../../course';
import type { Jump } from '../../jumps';

/** The longest course laid at once, in rooms: at a hunter's pace, some five minutes. */
const ROOMS_MOST = 96;

const MIDDLE = { u: 0.5, v: 0.5 };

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
    whole ? to : MIDDLE,
    { sidesPerSecond, berth },
    sets,
  );
  return { course, whole };
}

/** `after`, setting out where `before` ends, as one course with it. */
function joined(before: Course, after: Course): Course {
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

/** How near its wall's line a being comes before it is through: any nearer is a rounding away from past it. */
const BRINK = 1e-6;

/** The middle of `door`'s doorway, from the room it is gone through from. */
function brinkOf({ isEast, toward }: Facing): InRoom {
  const line = toward === 1 ? 1 - BRINK : BRINK;
  return isEast ? { u: line, v: DOOR_MIDDLE } : { u: DOOR_MIDDLE, v: line };
}

const waysOf = ({ isEast, toward }: Facing): number =>
  isEast ? (toward === 1 ? 0 : Math.PI) : (toward * Math.PI) / 2;

/** How one that waits for a door's minute goes about the rooms around it, giving away neither which door nor that it waits. */
const PROWLS = {
  /** How far off the door's room the middle of its round is: a watcher who finds that middle has not found the door. */
  aside: 2,
  /** How far off that middle each way the rooms it goes to are, tried in turn. */
  far: [3, 2, 4, 1],
  /** The rooms of walking to one at most, over those back to the door's. */
  most: 10,
  /** The ways off tried for each leg, each this much further round than the last, in radians. */
  ways: 5,
  round: 2.4,
  /** How far off its room's middle one across it ends, in room sides. */
  across: 0.28,
  /** The seconds it stops at the end of each, time to turn right round in. */
  stops: 0.8,
} as const;

/** The room `far` off `from` by `angle`. */
const offFrom = ({ n, x, y }: Room, angle: number, far: number): Room => ({
  n,
  x: x + BigInt(Math.round(far * Math.cos(angle))),
  y: y + BigInt(Math.round(far * Math.sin(angle))),
});

/** Where the `leg`th leg of one in `here` that waits about `home` may go, `heading` being the way of the first, likeliest first. */
function prowlsFrom(
  here: Room,
  home: Room,
  heading: number,
  leg: number,
): Spotted[] {
  const { aside, far, ways, round, across } = PROWLS;
  const angles = Array.from(
    { length: ways },
    (_, way) => heading + (leg + way) * round,
  );
  const middles = [offFrom(home, heading, aside), home];
  const rooms = middles.flatMap((middle) =>
    angles.flatMap((angle, way) => {
      const off = far[(leg + way) % far.length] ?? 0;
      return { ...offFrom(middle, angle, off), ...MIDDLE };
    }),
  );
  return [
    ...rooms.filter(({ n, x, y }) => isRoom(n, x, y)),
    ...angles.map((angle) => ({
      ...here,
      u: 0.5 + across * Math.cos(angle),
      v: 0.5 + across * Math.sin(angle),
    })),
  ];
}

/**
 * Legs about the rooms around `home`, a stop after each, for as long as one
 * going from their end by `goes` is there by `opens`, and no longer.
 */
function prowling(
  going: Going,
  home: Room,
  heading: number,
  goes: (from: Going) => Course,
  opens: number,
): Course {
  const { rolled } = going.senses;
  const { stops, across, most } = PROWLS;
  const endsOf = (ran: Course): Going => {
    const ends = endOf(ran);
    return { ...going, at: sampled(ran, ends), sets: ends };
  };
  /** The seconds left once it has gone from the end of `ran`. */
  const spareAfter = (ran: Course): number =>
    (opens - endOf(goes(endsOf(ran)))) / 1000;
  const stood = (ran: Course, seconds: number): Course => {
    const { at, sets } = endsOf(ran);
    return joined(ran, standing(at, sets, seconds));
  };
  const on = (ran: Course, spot: Spotted): Course => {
    const { course } = walkTo(endsOf(ran), spot, spot, Infinity);
    return stood(joined(ran, course), stops);
  };
  const off = (ran: Course, leg: number): Course => {
    const { room, u, v } = endsOf(ran).at;
    const here = roomAt(room);
    const reach = most + roomsTo(rolled, here, home, Infinity);
    const isFit = (spot: Spotted): boolean => {
      const steps = Math.hypot(spot.u - u, spot.v - v);
      if (roomKey(spot) === room && steps < across) return false;
      const rooms = roomsTo(rolled, here, spot, reach);
      return rooms < Infinity && spareAfter(on(ran, spot)) >= 0;
    };
    const next = prowlsFrom(here, home, heading, leg).find((spot) =>
      isFit(spot),
    );
    return next === undefined
      ? stood(ran, spareAfter(ran))
      : off(on(ran, next), leg + 1);
  };
  const { at, sets } = going;
  const still = standing(at, sets, 0);
  return off(stood(still, Math.min(stops, spareAfter(still))), 0);
}

/** Seconds early at a door under which a body just comes a little late to it. */
const PUNCTUAL = 1;

/**
 * The way to `jump`'s door and through it at its moment. One that is early
 * goes about the rooms around till then, first by `heading`: neither to the
 * door nor away from it, so nobody watching learns which door it is.
 */
export function throughDoor(
  going: Going,
  { door, opens }: Jump,
  heading: number,
): Plan {
  const before = roomBefore(door);
  const { n, x, y, isEast, toward } = door;
  const next: Plan['next'] = {
    do: 'through',
    door: { room: roomKey({ n, x, y }), isEast, toward },
  };
  const goes = (from: Going): Course =>
    walkTo(from, before, brinkOf(door), Infinity).course;
  const straight = goes(going);
  if (endOf(straight) >= opens - 1000 * PUNCTUAL) {
    return { course: delayed(straight, opens), next };
  }
  const waited = prowling(going, before, heading, goes, opens);
  const ends = endOf(waited);
  const way = goes({ ...going, at: sampled(waited, ends), sets: ends });
  return { course: delayed(joined(waited, way), opens), next };
}

/** `course` ending no sooner than `at`: the body stands at its end till then. */
function delayed(course: Course, at: number): Course {
  const last = course.marks.at(-1);
  if (last === undefined || endOf(course) >= at) return course;
  const t = (at - course.starts) / 1000;
  return { ...course, marks: [...course.marks, { ...last, t }] };
}

/** `w` short of either edge of a room, so that rounding leaves it in the room. */
const held = (w: number): number => Math.min(1 - BRINK, Math.max(BRINK, w));

/** `at`, on `near`'s brink, as it stands once through it and out of `far`. */
export function comeOut(at: Location, near: Facing, far: Facing): Location {
  const { n, x, y } = roomAt(at.room);
  const { eyeAbove, scale } = at;
  const { u, v, yaw, ...room } = carried(
    { ...at, n, x, y, elevation: 0 },
    near,
    far,
  );
  return {
    room: roomKey(room),
    u: held(u),
    v: held(v),
    eyeAbove,
    scale,
    yaw,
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
  return { course: standing(going.at, going.sets, 1), heading };
}
