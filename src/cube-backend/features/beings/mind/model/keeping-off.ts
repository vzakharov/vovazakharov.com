import { lerp } from '@/scene/shared/lib/ease';

import type { Location } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  isRoom,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  stepped,
  STEPS,
} from '@/cube/entities/world';

import {
  brokenOff,
  closeBy,
  type Course,
  distance,
  DOOR_MIDDLE,
  endOf,
  firstOf,
  headingTo,
  isStill,
  type Life,
  PACE,
  type Passing,
  type Plan,
  roomBefore,
  roomsTo,
  route,
  runsFor,
  sampled,
  type Senses,
  standing,
  STANDS_BY,
} from '../../course';
import { type Going, ROOM_MIDDLE, walkTo } from './ways';

/** Milliseconds of a way not worth setting out on: the same way measured again comes out as much longer. */
const A_HAIR = 50;

/**
 * The way of an avenger on `course` to `quarry`, broken off short of a lunge
 * where it first has them in sight. One that is there already stands by, or,
 * where they are on the move out of its sight, goes on a stride at a time.
 */
export function closingIn(
  life: Life,
  { senses, at, sets, sidesPerSecond, berth }: Going,
  course: Course,
  quarry: Location,
): Course {
  const { far, near, still, stands } = STANDS_BY;
  const [farthest, nearest] = far;
  const ends = endOf(course);
  const shortBy = (sides: number): number =>
    ends - (1000 * sides) / sidesPerSecond;
  const first = lerp(farthest, nearest, berth);
  const seen = [first, (first + near) / 2].find((sides) => {
    const from = sampled(course, shortBy(sides));
    const gait = { sidesPerSecond, berth };
    return closeBy(senses.rolled, from, quarry, gait, sets)?.isSeen === true;
  });
  const stops = shortBy(seen ?? near);
  if (stops > sets + A_HAIR) return brokenOff(course, stops);
  return isStill(life, sets)
    ? standing(at, sets, stands, headingTo(at, quarry))
    : brokenOff(course, Math.min(ends, sets + 1000 * still));
}

/** Room sides short of the wall of its quarry's own room at which an avenger stands, clear of the jambs. */
const OUTSIDE = 0.2;

/** Room sides from its spot at which it is there already. */
const THERE = 0.02;

/** What an avenger that has seen a lit match keeps to, in room sides unless said. */
const WARY = {
  /** The rooms of walking within which it comes no nearer. */
  rooms: 4,
  /** How near its quarry may come before it backs off, over a lunge's reach, and how far it then backs. */
  from: 1.1,
  to: 1.4,
  /** Nearer than this it backs off at a run. */
  runs: 0.7,
  /** How much nearer to them its way off may take it, as a share of how far they are. */
  past: 0.85,
  /** The seconds of one course of an avenger still coming, so that it stops in time. */
  looks: 1,
} as const;

/** The corners of a room one with no better way off backs into. */
const CORNERS: readonly InRoom[] = [0.15, 0.85].flatMap((u) =>
  [0.15, 0.85].map((v) => ({ u, v })),
);

/** The one step into each room next to `room` that is open to it. */
const stepsFrom = ({ rolled }: Senses, room: Room): Passing[] =>
  STEPS.flatMap((step) => {
    const next = stepped(room, step);
    if (!isRoom(next.n, next.x, next.y)) return [];
    const { steps, whole } = firstOf(route(rolled, room.n, room, next), 1);
    return whole ? steps : [];
  });

/** The spot just outside the way in that `into` is, in the frame of the room it is gone through from. */
function spotBefore({ isEast, toward, hasLeaf }: Passing): InRoom {
  const across = toward === 1 ? 1 - OUTSIDE : OUTSIDE;
  const along = hasLeaf ? DOOR_MIDDLE : 0.5;
  return isEast ? { u: across, v: along } : { u: along, v: across };
}

const placed = (at: Location, room: Room, spot: InRoom): Location => ({
  ...at,
  room: roomKey(room),
  ...spot,
});

/** The way into the room of `quarry` that an avenger stands outside of: the last of its walk there, or the nearest to it once it is inside. */
function wayInto({ senses, at }: Going, quarry: Location): Passing | null {
  const [here, there] = [roomAt(at.room), roomAt(quarry.room)];
  if (at.room !== quarry.room) {
    return [...route(senses.rolled, here.n, here, there)].at(-1) ?? null;
  }
  const ways = stepsFrom(senses, here).map(
    (out): Passing => ({
      ...out,
      toward: out.toward === 1 ? -1 : 1,
    }),
  );
  const farTo = (way: Passing) =>
    distance(at, placed(at, roomBefore(way), spotBefore(way)));
  return ways.toSorted((a, b) => farTo(a) - farTo(b))[0] ?? null;
}

/**
 * The next way of an avenger whose quarry is in a room of their own, a walk
 * away on this floor: to just outside it, to stand there looking in.
 */
export function outsideOf(going: Going, quarry: Location): Course {
  const { at, sets } = going;
  const stays = standing(at, sets, STANDS_BY.stands, headingTo(at, quarry));
  const way = wayInto(going, quarry);
  if (way === null) return stays;
  const [room, spot] = [roomBefore(way), spotBefore(way)];
  return distance(at, placed(at, room, spot)) < THERE
    ? stays
    : walkTo(going, room, spot).course;
}

/** The least distance to `quarry` along `course`. */
const nearestOn = (course: Course, quarry: Location): number =>
  Math.min(
    ...Array.from({ length: 9 }, (_, part) => {
      const at = course.starts + (part / 8) * 1000 * runsFor(course);
      return distance(sampled(course, at), quarry);
    }),
  );

/** The way off from `quarry` that ends farthest from them and does not lead past them, walked backwards; null for one cornered. */
function backing(going: Going, quarry: Location, isOut: boolean) {
  const { senses, at } = going;
  const here = roomAt(at.room);
  const far = distance(at, quarry);
  const pace = far < WARY.runs ? PACE.lit : PACE.hunting;
  const from = { ...going, sidesPerSecond: pace };
  const goals = [
    ...stepsFrom(senses, here).map((step) => ({
      room: roomBeyond(step),
      to: ROOM_MIDDLE,
    })),
    ...(isOut ? CORNERS.map((to) => ({ room: here, to })) : []),
  ];
  const [best] = goals
    .map(({ room, to }) => {
      const { course } = walkTo(from, room, to);
      const ends = distance(sampled(course, endOf(course)), quarry);
      return { course, ends };
    })
    .filter(
      ({ course, ends }) =>
        ends > far + THERE && nearestOn(course, quarry) >= WARY.past * far,
    )
    .toSorted((a, b) => b.ends - a.ends);
  return best === undefined ? null : { ...best.course, isBackwards: true };
}

/**
 * The next way of an avenger near a `quarry` whose match burns: it stands till
 * the match is out, and backs off facing them where they are too near. Null
 * for one too far off to have seen it.
 */
export function shyOf(
  life: Life,
  going: Going,
  quarry: Location,
): Course | null {
  const { senses, at, sets } = going;
  const { burns, refuge, plan } = life;
  const [here, there] = [roomAt(at.room), roomAt(quarry.room)];
  if (here.n !== there.n) return null;
  if (roomsTo(senses.rolled, here, there, WARY.rooms) === Infinity) return null;
  const isOut = !refuge || at.room !== quarry.room;
  const keeps = plan.course.isBackwards === true ? WARY.to : WARY.from;
  const off =
    isOut && distance(at, quarry) >= keeps
      ? null
      : backing(going, quarry, isOut);
  const left = (burns - sets) / 1000;
  if (off === null) return standing(at, sets, left, headingTo(at, quarry));
  return endOf(off) > burns ? brokenOff(off, burns) : off;
}

/** `plan` broken off soon where it is a walk, so that one still coming sees in time that it is near. */
export function warily<P extends Plan>(plan: P, sets: number): P {
  const { course, next } = plan;
  const looks = sets + 1000 * WARY.looks;
  return next.do === 'look' && endOf(course) > looks
    ? { ...plan, course: brokenOff(course, looks) }
    : plan;
}
