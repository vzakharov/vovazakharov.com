import type { Location } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  type Room,
  roomAt,
  roomBeyond,
} from '@/cube/entities/world';

import {
  brokenOff,
  type Course,
  distance,
  endOf,
  headingTo,
  type Life,
  PACE,
  type Plan,
  roomsTo,
  sampled,
  spotsIn,
  standing,
  stepsFrom,
} from '../../course';
import { asideOf, restsBy } from './pack';
import { entryOn } from './refuge';
import { nearestOn, SPOTS } from './standing-by';
import { along, type Going, ROOM_MIDDLE } from './ways';

/** Room sides farther off that a way off leads at the least. */
const THERE = 0.02;

/** What a revenant that has seen a lit match keeps to, in room sides unless said. */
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
  /** The seconds of one course of a revenant still coming, so that it stops in time. */
  looks: 1,
} as const;

/** The corners of a room one with no better way off backs into. */
const CORNERS: readonly InRoom[] = [0.15, 0.85].flatMap((u) =>
  [0.15, 0.85].map((v) => ({ u, v })),
);

/** What a room side farther from their quarry is worth to one of several backing off, in `asideOf`'s degrees. */
const FARTHER = 20;

/**
 * The way off from `quarry`, walked backwards, that does not lead past them:
 * the one that ends farthest from them, or, where others stand about them, on
 * a side that none of those has, and, for one that `isOut` of the rooms of
 * their own, not into those. Null for one cornered.
 */
function backing(going: Going, quarry: Location, isOut: boolean) {
  const { senses, at } = going;
  const here = roomAt(at.room);
  const far = distance(at, quarry);
  const pace = far < WARY.runs ? PACE.lit : PACE.hunting;
  const from = { ...going, sidesPerSecond: pace };
  const rests = restsBy(going, quarry);
  const spotsOf = (room: Room): InRoom[] =>
    rests.length === 0
      ? [ROOM_MIDDLE]
      : [ROOM_MIDDLE, ...spotsIn(senses, room, SPOTS)];
  const goals = [
    ...stepsFrom(senses, here)
      .filter((step) => entryOn(going, [step]) === -1)
      .flatMap((step) =>
        spotsOf(roomBeyond(step)).map((to) => ({ steps: [step], to })),
      ),
    ...(isOut
      ? spotsIn(senses, here, CORNERS).map((to) => ({ steps: [], to }))
      : []),
  ];
  const [best] = goals
    .map(({ steps, to }) => {
      const { course } = along(from, steps, to);
      const rest = sampled(course, endOf(course));
      const ends = distance(rest, quarry);
      const worth =
        rests.length === 0
          ? ends
          : asideOf(rests, quarry, rest) + FARTHER * ends;
      return { course, ends, worth };
    })
    .filter(
      ({ course, ends }) =>
        ends > far + THERE && nearestOn(course, quarry) >= WARY.past * far,
    )
    .toSorted((a, b) => b.worth - a.worth);
  return best === undefined ? null : { ...best.course, isBackwards: true };
}

/**
 * The next way of a revenant near a `quarry` whose match burns: it stands till
 * the match is out, and backs off facing them where they are too near. Null
 * for one too far off to have seen it.
 */
export function shyOf(
  life: Life,
  going: Going,
  quarry: Location,
): Course | null {
  const { senses, at, sets } = going;
  const { burns, plan } = life;
  const [here, there] = [roomAt(at.room), roomAt(quarry.room)];
  if (here.n !== there.n) return null;
  if (roomsTo(senses.rolled, here, there, WARY.rooms) === Infinity) return null;
  const isOut = !going.isOwn(at.room);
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
