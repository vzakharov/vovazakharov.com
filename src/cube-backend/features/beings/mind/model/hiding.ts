import type { WithId } from '@/kernel/shared/typings';

import { type Memo, memo } from '@/dice/shared/lib/memo';

import type { Location } from '@/cube/shared/backend-protocol';
import { HALF_LOOK } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import { roomAt, roomBeyond, roomKey, seenFrom } from '@/cube/entities/world';

import {
  type Amid,
  type Course,
  distance,
  endOf,
  firstOf,
  headingTo,
  isCrossed,
  isHunting,
  isWalk,
  isWary,
  type Life,
  type Met,
  outward,
  PACE,
  roomsTo,
  sampled,
  type Senses,
  standing,
  STANDS_BY,
  waysOf,
  wayToMet,
} from '../../course';
import { endsAt, wayTo } from './pack';
import { along, COURSE_ROOMS, type Going, ROOM_MIDDLE } from './ways';

/** Rooms of walking past which how far off a quarry is is told by the crow. */
const PACED = 64;

/** Room sides one that hides has to be nearer than the one that shows itself, to take its place. */
const KEEPS = 0.5;

/** How far `life` has to its quarry, on their floor, for the one that shows itself; `Infinity` for one on another. */
function farOff({ rolled }: Senses, life: Life, now: number): number {
  const { plan, quarry, hides } = life;
  if (!isHunting(life) || quarry === null) return Infinity;
  const at = sampled(plan.course, now);
  const crow = distance(at, quarry);
  if (crow === Infinity) return Infinity;
  const rooms = roomsTo(rolled, roomAt(at.room), roomAt(quarry.room), PACED);
  const walk = Math.max(crow, Math.min(PACED, rooms <= 1 ? 0 : rooms));
  return walk + (hides ? KEEPS : 0);
}

/**
 * Of `lives`, those that keep at `now` from being seen in one look with
 * another: all on their player's floor but one, the nearest, or whichever is
 * in a lunge.
 */
export function hidersOf(
  senses: Senses,
  lives: Iterable<Life>,
  now: number,
): ReadonlySet<string> {
  const packs = new Map<string, Array<WithId & { far: number }>>();
  for (const life of lives) {
    const { id, by, being } = life;
    const far = being.state === 'lunging' ? 0 : farOff(senses, life, now);
    if (far === Infinity) continue;
    packs.set(by, [...(packs.get(by) ?? []), { id, far }]);
  }
  return new Set(
    [...packs.values()].flatMap((pack) =>
      pack
        .toSorted((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1))
        .slice(1)
        .map(({ id }) => id),
    ),
  );
}

/** Room sides an eye sees along a floor. */
const SEES = 24;

/** The rooms it is kept of what is seen from them. */
const PLACES = 64;

const kept = new WeakMap<Senses, Memo<ReadonlySet<string>>>();

/** The rooms seen into from anywhere in `room`, by key. */
function seenBy(senses: Senses, room: string): ReadonlySet<string> {
  const seen = kept.get(senses) ?? memo<ReadonlySet<string>>(PLACES);
  kept.set(senses, seen);
  return seen(
    room,
    () =>
      new Set(
        seenFrom(roomAt(room), SEES, senses.walls).map((other) =>
          roomKey(other),
        ),
      ),
  );
}

/**
 * How far an eye turns from one body to the next, in radians, for a look
 * straight at the one not to take in the other. A place is chosen with some to
 * `spare`, since its quarry stirs.
 */
const LOOK = { holds: HALF_LOOK, spares: 1.4 * HALF_LOOK };

/** Room sides from its quarry outside which the last of an avenger's way tells the side it comes by. */
const COMES_BY = 0.5;

/** Where `other` stands in its quarry's sight, or comes into it by. */
function sideOf({ hides, plan: { course } }: Life, quarry: Location): Location {
  const ends = sampled(course, endOf(course));
  if (hides || distance(ends, quarry) >= COMES_BY) return ends;
  return (
    course.marks
      .map(({ t }) => sampled(course, course.starts + 1000 * t))
      .findLast((at) => distance(at, quarry) >= COMES_BY) ?? ends
  );
}

/** Whether an eye at `from` that looks at `a` has `b` within `turn` of it. */
const isBeside = (from: Location, a: Location, b: Location, turn: number) =>
  Math.abs(shortTurn(headingTo(from, a) - headingTo(from, b))) < turn;

/** Those of `others` that hunt the player `life` does. */
const packOf = (life: Life, others: readonly Life[]): Life[] =>
  others.filter((other) => other.by === life.by && isHunting(other));

/** The seconds one that hides keeps to what it has chosen, whatever the others do. */
const SETTLES = 1;

/**
 * Whether `life`, which hides, is at `now` to choose its room anew: where it
 * has come to share a look of its quarry's with the one that shows itself, or
 * with another that hides nearer to them; or, once it stands, where another
 * has set out since, so that a room nearer to them may be free; or, where they
 * keep apart, where the one that shows itself has come to cross its way.
 */
export function isToMove(
  life: Life,
  { senses, others, isApart }: Amid,
  now: number,
): boolean {
  const { quarry, hides, plan, id } = life;
  const { starts } = plan.course;
  if (!hides || quarry === null || now < starts + 1000 * SETTLES) return false;
  const pack = packOf(life, others);
  const isOutdated =
    !isWalk(plan.course) &&
    pack.some(
      (other) => other.plan.course.starts > starts && isWalk(other.plan.course),
    );
  if (isOutdated || (isApart && isCrossed(life, pack, now))) return true;
  const at = sideOf(life, quarry);
  const far = distance(at, quarry);
  const isYielding = pack.some((other) => {
    const side = sideOf(other, quarry);
    const theirs = distance(side, quarry);
    const isFirst =
      !other.hides || theirs < far || (theirs === far && other.id < id);
    return isFirst && isBeside(quarry, side, at, LOOK.holds);
  });
  return isYielding && seenBy(senses, quarry.room).has(at.room);
}

/** Rooms of walking about its quarry within which one that hides looks for a room, and about itself. */
const LOOKS = { near: 8, far: 20 } as const;

/** The rooms longer that a way counts for each on it that shows it in one look with another. */
const SHOWN = 2;

/** The rooms within `most` of walking from `room`, without going through `barred`, by key, and how many steps lead to each. */
function about(
  senses: Senses,
  room: string,
  barred: readonly string[],
  most: number,
) {
  const found = new Map<string, Met & { far: number }>();
  let far = 0;
  for (const ring of outward(senses, roomAt(room), barred)) {
    for (const met of ring) found.set(roomKey(met.room), { ...met, far });
    far += 1;
    if (far > most) break;
  }
  return found;
}

/**
 * The course of one that has yet to come near `quarry`, to as near as `isNear`
 * has it or the last room before one that `isShut` to it, or to the last one
 * free on the way there. Null where none is.
 */
function coming(
  life: Life,
  going: Going,
  quarry: Location,
  isNear: (room: string) => boolean,
  isShut: (room: string) => boolean,
  isTaken: (room: string) => boolean,
): Course | null {
  const { steps } = firstOf(wayTo(life, going, quarry), COURSE_ROOMS);
  const rooms = steps.map((step) => roomKey(roomBeyond(step)));
  const first = rooms.findIndex((room) => isShut(room) || isNear(room));
  const last = rooms[first];
  if (last === undefined) return along(going, steps, ROOM_MIDDLE).course;
  const short = isShut(last) ? first : first + 1;
  const free = rooms.slice(0, short).findLastIndex((room) => !isTaken(room));
  return free === -1
    ? null
    : along(going, steps.slice(0, free + 1), ROOM_MIDDLE).course;
}

/** Whether a body in the middle of a room would be in one look of `quarry`'s with one of `pack`: anywhere in sight, once `life` has seen a match lit. */
function shownIn(
  life: Life,
  { senses, sets }: Going,
  quarry: Location,
  pack: readonly Life[],
): (room: string) => boolean {
  const seen = seenBy(senses, quarry.room);
  if (isWary(life, sets)) return (room) => seen.has(room);
  const middleOf = (room: string): Location => ({
    ...quarry,
    room,
    ...ROOM_MIDDLE,
  });
  const middle = middleOf(quarry.room);
  const sides = pack.map((other) => sideOf(other, quarry));
  return (room) =>
    seen.has(room) &&
    sides.some(
      (side) =>
        seen.has(side.room) &&
        (isBeside(quarry, side, middleOf(room), LOOK.holds) ||
          isBeside(middle, side, middleOf(room), LOOK.spares)),
    );
}

/**
 * The next way of one that another shows itself in place of: to the room
 * nearest to `quarry`, in rooms of walking, that no other is in or bound for,
 * where no look of theirs takes in it and another, and that it gets to
 * without going through theirs or any of `ways`; to stand there turned to
 * them. So several come to stand all about one at a crossroad, and a corridor
 * holds one either way. One far off comes near first. Null for one in a look
 * with another and with nowhere to go.
 */
function hidingBy(
  life: Life,
  going: Going,
  quarry: Location,
  ways: ReadonlySet<string>,
): Course | null {
  const { senses, at, sets, others } = going;
  const pack = packOf(life, others);
  const isShown = shownIn(life, going, quarry, pack);
  const taken = new Set(pack.map((other) => endsAt(other).room));
  const near = about(senses, quarry.room, [], LOOKS.near);
  const [best] = [...about(senses, at.room, [quarry.room, ...ways], LOOKS.far)]
    .flatMap(([key, met]) => {
      if (isShown(key) || taken.has(key)) return [];
      const off = near.get(key)?.far ?? LOOKS.near + 1;
      const steps = wayToMet(met);
      const shows = steps.filter((step) => isShown(roomKey(roomBeyond(step))));
      const walk = steps.length + SHOWN * shows.length;
      return [{ key, steps, off, walk }];
    })
    .toSorted((a, b) => a.off - b.off || a.walk - b.walk);
  const isShownHere = isShown(at.room);
  if (!isShownHere && (best === undefined || best.off > LOOKS.near)) {
    const comes = coming(
      life,
      going,
      quarry,
      (room) => near.has(room),
      (room) => isShown(room) || ways.has(room),
      (room) => taken.has(room),
    );
    if (comes !== null) return comes;
  }
  if (best === undefined && isShownHere) return null;
  if (best === undefined || best.key === at.room) {
    const stands = isWary(life, sets)
      ? (life.burns - sets) / 1000
      : STANDS_BY.stands;
    return standing(at, sets, stands, headingTo(at, quarry));
  }
  const sidesPerSecond = isShownHere ? PACE.lit : going.sidesPerSecond;
  return along({ ...going, sidesPerSecond }, best.steps, ROOM_MIDDLE).course;
}

/** The seconds one that others' ways hold up stands before it looks for a way again. */
const WAITS = 2;

const NO_WAYS: ReadonlySet<string> = new Set();

/**
 * The next way of one that another shows itself in place of, as `hidingBy` has
 * it. Where they keep apart, it goes through no room that another has yet to,
 * and stands till a way comes free; but it never stays in a look with another
 * for that.
 */
export function hiding(
  life: Life,
  going: Going,
  quarry: Location,
): Course | null {
  const { at, sets, others, isApart } = going;
  const ways = isApart ? waysOf(packOf(life, others), sets) : NO_WAYS;
  const course = hidingBy(life, going, quarry, ways);
  if (ways.size === 0 || (course !== null && isWalk(course))) return course;
  const free = hidingBy(life, going, quarry, NO_WAYS);
  if (course === null || free === null || !isWalk(free)) return free;
  return standing(at, sets, WAITS, headingTo(at, quarry));
}
