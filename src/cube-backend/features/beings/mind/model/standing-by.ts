import { lerp } from '@/scene/shared/lib/ease';

import type { Location } from '@/cube/shared/backend-protocol';
import {
  type InRoom,
  type Passing,
  roomAt,
  roomBeyond,
} from '@/cube/entities/world';

import {
  brokenOff,
  closeBy,
  type Course,
  distance,
  endOf,
  headingTo,
  isStill,
  type Life,
  runsFor,
  sampled,
  spotsIn,
  standing,
  STANDS_BY,
  stepsFrom,
} from '../../course';
import { asideOf, restsBy } from './pack';
import { entryOn } from './refuge';
import { along, type Going, goingOn, joined, ROOM_MIDDLE } from './ways';

/** Milliseconds of a way not worth setting out on: the same way measured again comes out as much longer. */
const A_HAIR = 50;

/** The spots of a room stands are tried at, beside its middle: clear of its walls, the way round it. */
export const SPOTS: readonly InRoom[] = [
  [0.16, 0.16],
  [0.5, 0.16],
  [0.84, 0.16],
  [0.84, 0.5],
  [0.84, 0.84],
  [0.5, 0.84],
  [0.16, 0.84],
  [0.16, 0.5],
].map(([u = 0, v = 0]) => ({ u, v }));

/** What a stand is weighed by, in degrees of the turn from it to the next body about the quarry. */
const WEIGHS = {
  /** For a stand it comes to by its own way. */
  own: 25,
  /** For the one it is at: more than any other gets, so that each it leaves is for a better, and it comes to rest. */
  stays: 60,
  /** Against each side of walking to it, up to so many. */
  walk: 3,
  walks: 10,
  /** Against each side past where they are stood by. */
  past: 40,
} as const;

/** How near its quarry a way round them to a stand may lead, in room sides. */
const ROUND = 0.3;

/** The least distance to `quarry` along `course`. */
export const nearestOn = (course: Course, quarry: Location): number =>
  Math.min(
    ...Array.from({ length: 9 }, (_, part) => {
      const at = course.starts + (part / 8) * 1000 * runsFor(course);
      return distance(sampled(course, at), quarry);
    }),
  );

/**
 * The ways on from the end of `first`, at the `index`th of `spots`, to the
 * others along the walls, either way round, as far as they keep `near` off
 * `quarry`.
 */
function roundBy(
  going: Going,
  spots: readonly InRoom[],
  first: Course,
  index: number,
  quarry: Location,
  near: number,
): Course[] {
  return ([1, -1] as const).flatMap((turn) => {
    const ways: Course[] = [];
    let on = first;
    for (let hop = 1; hop < spots.length; hop += 1) {
      const spot = spots.at((index + turn * hop) % spots.length) ?? ROOM_MIDDLE;
      const { course } = along(goingOn(going, on), [], spot);
      if (nearestOn(course, quarry) < near) break;
      on = joined(on, course);
      ways.push(on);
    }
    return ways;
  });
}

/**
 * The ways through `steps` to stands in the room they end in that keep off
 * `quarry`: straight to each, and round by the walls to those they are before.
 */
export function spotsBy(
  going: Going,
  steps: readonly Passing[],
  quarry: Location,
): Course[] {
  const near = Math.min(ROUND, 0.9 * distance(going.at, quarry));
  const wayTo = (spot: InRoom) => along(going, steps, spot).course;
  const isClear = (course: Course) => nearestOn(course, quarry) >= near;
  const last = steps.at(-1);
  const room = last === undefined ? roomAt(going.at.room) : roomBeyond(last);
  const spots = spotsIn(going.senses, room, SPOTS);
  const straight = spots
    .map((spot, index) => ({ course: wayTo(spot), index }))
    .filter(({ course }) => isClear(course))
    .toSorted((a, b) => runsFor(a.course) - runsFor(b.course));
  const [first] = straight;
  return [
    ...[wayTo(ROOM_MIDDLE)].filter((course) => isClear(course)),
    ...straight.map(({ course }) => course),
    ...(first === undefined
      ? []
      : roundBy(going, spots, first.course, first.index, quarry, near)),
  ];
}

/**
 * Of `own`, the ways it would go by itself, the likeliest first, and `about`,
 * ways to other stands near, the one to the stand most on a side of `quarry`
 * of its own among `rests`; `own`'s first where that does as well.
 */
export function apartFrom(
  rests: readonly Location[],
  { at, sidesPerSecond }: Going,
  quarry: Location,
  own: readonly Course[],
  about: readonly Course[],
): Course | null {
  const [farthest] = STANDS_BY.far;
  const worthOf = (course: Course, isOwn: boolean) => {
    const ends = sampled(course, endOf(course));
    const isStood = distance(at, ends) === 0;
    const walk = isStood ? 0 : runsFor(course) * sidesPerSecond;
    const byItself = isOwn ? WEIGHS.own : 0;
    const bonus = isStood ? WEIGHS.stays : byItself;
    const past = Math.max(0, distance(ends, quarry) - farthest);
    const worth =
      asideOf(rests, quarry, ends) +
      bonus -
      WEIGHS.walk * Math.min(WEIGHS.walks, walk) -
      WEIGHS.past * past;
    return { course, worth };
  };
  const [best] = [
    ...own.map((course) => worthOf(course, true)),
    ...about.map((course) => worthOf(course, false)),
  ].toSorted((a, b) => b.worth - a.worth);
  return best?.course ?? null;
}

/**
 * Room sides from its quarry within which one chooses its stand among others.
 * One farther off comes to so many `short` of them along its way, to choose
 * there.
 */
const CHOOSES = { near: 3.5, short: 5 } as const;

/** Room sides from one stand along a way to the next one tried short of it, and how many are. */
const SHORT = { by: 0.3, times: 8 } as const;

/**
 * The way of a revenant on `course` through `steps` to `quarry`, broken off
 * short of a lunge where it first has them in sight, or, where others stand
 * about them, where it has a side of them for itself. One that is there
 * already stands by, or, where they are on the move out of its sight, goes on
 * a stride at a time.
 */
export function closingIn(
  life: Life,
  going: Going,
  steps: readonly Passing[],
  course: Course,
  quarry: Location,
): Course {
  const { senses, at, sets, sidesPerSecond, berth } = going;
  const { far, near, still, stands } = STANDS_BY;
  const [farthest, nearest] = far;
  const ends = endOf(course);
  const shortBy = (sides: number): number =>
    ends - (1000 * sides) / sidesPerSecond;
  const first = lerp(farthest, nearest, berth);
  const seen = [first, (first + near) / 2].find((sides) => {
    const from = sampled(course, shortBy(sides));
    const gait = { sidesPerSecond, berth };
    return closeBy(senses, from, quarry, gait, sets)?.isSeen === true;
  });
  const stops = shortBy(seen ?? near);
  const stays = standing(at, sets, stands, headingTo(at, quarry));
  const isComing = stops > sets + A_HAIR;
  if (!isStill(life, sets)) {
    return brokenOff(
      course,
      isComing ? stops : Math.min(ends, sets + 1000 * still),
    );
  }
  const own = isComing ? brokenOff(course, stops) : stays;
  const rests = restsBy(going, quarry);
  if (rests.length === 0) return own;
  const isNear = distance(at, quarry) < CHOOSES.near;
  const comes = shortBy(CHOOSES.short);
  if (!isNear && comes > sets + A_HAIR) {
    return brokenOff(course, comes);
  }
  const shorter = Array.from(
    { length: SHORT.times },
    (_, step) => stops - (1000 * SHORT.by * (step + 1)) / sidesPerSecond,
  ).filter((moment) => moment > sets + A_HAIR);
  const about = isNear
    ? [[], ...stepsFrom(senses, roomAt(at.room)).map((out) => [out])].filter(
        (way) => entryOn(going, way) === -1,
      )
    : [];
  return (
    apartFrom(rests, going, quarry, isNear ? [own, stays] : [own], [
      ...shorter.map((moment) => brokenOff(course, moment)),
      ...[steps, ...about].flatMap((way) => spotsBy(going, way, quarry)),
    ]) ?? own
  );
}
