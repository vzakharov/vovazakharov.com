import type { Location } from '@/cube/shared/backend-protocol';
import {
  carried,
  type Facing,
  type InRoom,
  isRoom,
  type Room,
  roomAt,
  roomKey,
  type Spotted,
} from '@/cube/entities/world';

import {
  type Course,
  DOOR_MIDDLE,
  endOf,
  type Plan,
  roomBefore,
  roomsTo,
  sampled,
  standing,
} from '../../course';
import type { Jump } from '../../jumps';
import { type Going, joined, offFrom, ROOM_MIDDLE, walkTo } from './ways';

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
    angles.map((angle, way) => {
      const off = far[(leg + way) % far.length] ?? 0;
      return { ...offFrom(middle, angle, off), ...ROOM_MIDDLE };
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

/** How near its wall's line a being comes before it is through: any nearer is a rounding away from past it. */
const BRINK = 1e-6;

/** The middle of `door`'s doorway, from the room it is gone through from. */
function brinkOf({ isEast, toward }: Facing): InRoom {
  const line = toward === 1 ? 1 - BRINK : BRINK;
  return isEast ? { u: line, v: DOOR_MIDDLE } : { u: DOOR_MIDDLE, v: line };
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
