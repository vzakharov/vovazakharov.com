import type { Location } from '@/cube/shared/backend-protocol';
import {
  firstOf,
  type Passing,
  type Room,
  roomAt,
  roomBefore,
  roomBeyond,
  roomKey,
  route,
} from '@/cube/entities/world';

import {
  distance,
  endOf,
  grounded,
  headingTo,
  isHunting,
  isStill,
  type Life,
  PACE,
  runsFor,
  sampled,
  type Senses,
  stepsFrom,
  type WayIn,
  waysIn,
} from '../../course';
import type { FreeFrom } from '../../jumps';
import { along, COURSE_ROOMS, type Going, ROOM_MIDDLE } from './ways';

/** Those of `others` that hunt the player `life` does. */
export const packOf = (life: Life, others: readonly Life[]): Life[] =>
  others.filter((other) => other.by === life.by && isHunting(other));

/** Where the course of `life` leaves it. */
export const endsAt = ({ plan: { course } }: Life): Location =>
  sampled(course, endOf(course));

/** Milliseconds between one being and the next through one portal. */
const FOLLOWS_MS = 3000;

/**
 * When a portal is there for one more being: whoever picks one has it till it
 * is through or thinks better of it, and the next comes `FOLLOWS_MS` after.
 */
export function freeFrom({ others }: Going): FreeFrom {
  const taken = others.flatMap(({ plan: { course, next } }) =>
    next.do === 'through' ? [{ ...next.door, goes: endOf(course) }] : [],
  );
  return (wall) =>
    Math.max(
      0,
      ...taken
        .filter(
          ({ room, isEast }) =>
            isEast === wall.isEast && room === roomKey(wall),
        )
        .map(({ goes }) => goes + FOLLOWS_MS),
    );
}

/** Whether another being stands under the water of a room, or is on its way there. */
export function hasBather({ others }: Going): (room: string) => boolean {
  const wet = new Set(
    others.flatMap((other) =>
      other.being.state === 'doused' || other.plan.next.do === 'douse'
        ? [endsAt(other).room]
        : [],
    ),
  );
  return (room) => wet.has(room);
}

/** Rooms of walking one goes round to come by a way in that nobody nearer comes by, for each of them that does. */
const GOES_ROUND = 40;

/** Room sides at which two places are the same. */
export const SAME = 0.02;

/** Whether `life` is where its course leaves it already. */
const isThere = (life: Life, now: number): boolean =>
  distance(sampled(life.plan.course, now), endsAt(life)) < SAME;

/** The room sides `life` has yet to walk to `quarry`, by the course it is on and straight on from its end. */
function leftOf(life: Life, quarry: Location, now: number): number {
  const { course } = life.plan;
  const ends = endsAt(life);
  const walks = isThere(life, now)
    ? 0
    : ((endOf(course) - now) / 1000) * PACE.hunting;
  return walks + distance(ends, quarry);
}

/** The room next to `room` that `life` comes into it from, or stands by, by the course it is on. */
function sideOf(senses: Senses, life: Life, room: Room): string | null {
  const { course } = life.plan;
  const [key, ends] = [roomKey(room), grounded(senses, endsAt(life))];
  if (ends.room !== key) {
    const from = roomAt(ends.room);
    const last = firstOf(
      route(senses.rolled, room.n, from, room),
      COURSE_ROOMS,
    ).steps.at(-1);
    return last === undefined ? null : roomKey(roomBefore(last));
  }
  const came = course.marks
    .map(({ t }) => sampled(course, course.starts + 1000 * t))
    .findLast((at) => grounded(senses, at).room !== key)?.room;
  if (came !== undefined) return came;
  const middleOf = (out: Passing): Location => ({
    ...ends,
    room: roomKey(roomBeyond(out)),
    ...ROOM_MIDDLE,
  });
  const [nearest] = stepsFrom(senses, room)
    .map((out) => middleOf(out))
    .toSorted((a, b) => distance(ends, a) - distance(ends, b));
  return nearest?.room ?? null;
}

/**
 * The walk of `life` to `quarry`: the shortest, but where others after the
 * same player are nearer to them than it is, or stand by them, by a way into
 * their room that those do not come by, if one is to be had by going round.
 */
export function wayTo(
  life: Life,
  going: Going,
  quarry: Location,
): Iterable<Passing> {
  const { senses, at, sets, others, sidesPerSecond } = going;
  const [here, there] = [roomAt(at.room), roomAt(quarry.room)];
  const shortest = () => route(senses.rolled, here.n, here, there);
  const rivals = packOf(life, others).filter(
    ({ plan: { course } }) => roomAt(course.room).n === here.n,
  );
  if (rivals.length === 0 || at.room === quarry.room) return shortest();
  const { steps, whole } = firstOf(shortest(), COURSE_ROOMS);
  if (!whole) return shortest();
  const isStood = isStill(life, sets);
  const left = runsFor(along(going, steps, quarry).course) * sidesPerSecond;
  const sides = rivals
    .filter((other) => {
      // Whoever stands by has its side, however near this one has come.
      if (isStood && isThere(other, sets)) return true;
      const theirs = leftOf(other, quarry, sets);
      return theirs < left || (theirs === left && other.id < life.id);
    })
    .map((other) => sideOf(senses, other, there));
  if (sides.length === 0) return steps;
  const costOf = ({ into, steps: way }: WayIn) => {
    const side = roomKey(roomBefore(into));
    return (
      way.length + GOES_ROUND * sides.filter((taken) => taken === side).length
    );
  };
  const ways = waysIn(senses, steps, here);
  return ways.toSorted((a, b) => costOf(a) - costOf(b))[0]?.steps ?? steps;
}

/** How near `place`, in room sides, a body's stand has to do with whoever stands there. */
const ABOUT = 3;

/** Where the others about `place` come to a stand, or stand, but for those that keep out of its sight. */
export const restsBy = ({ others }: Going, place: Location): Location[] =>
  others
    .filter(({ hides }) => !hides)
    .map((other) => endsAt(other))
    .filter((rest) => distance(rest, place) < ABOUT);

/** Room sides between two bodies that stand, at the least: a body is 0.12 wide. */
const APART = 0.3;

const degrees = (radians: number): number => (radians * 180) / Math.PI;

/**
 * How well a stand at `spot` keeps to a side of `middle` that is its own among
 * `rests`: up to 120, the degrees to the nearest of them there, and under
 * nought where it is all but inside another body.
 */
export function asideOf(
  rests: readonly Location[],
  middle: Location,
  spot: Location,
): number {
  const clear = Math.min(...rests.map((rest) => distance(rest, spot)));
  if (clear < APART) return 100 * (clear / APART - 2);
  const way = headingTo(middle, spot);
  const turns = rests.map((rest) =>
    degrees(Math.acos(Math.cos(headingTo(middle, rest) - way))),
  );
  return Math.min(120, ...turns);
}
