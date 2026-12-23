import type { Location, WithDeath } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';
import { type InRoomOf, parent, roomAt, roomKey } from '@/cube/entities/world';

import {
  distance,
  endOf,
  feetOf,
  firstOf,
  FLAILING,
  type Life,
  LUNGE,
  PACE,
  route,
  runsFor,
  sampled,
  SEIZES,
  type Senses,
  standing,
  STANDS_OVER,
  threaded,
  TOUCH,
} from '../../course';
import {
  arrived,
  chosen,
  gaitOf,
  homing,
  rollsOf,
  type Watched,
} from '../../mind';

/** A mannequin just set alight: its room and beat, where it stands, and who lit it. */
export type Lit = InRoomOf & Counted & { feet: Location; by: string };

/** The being `lit` becomes at `now`, which way to run yet to be chosen. */
export function ignited(lit: Lit, now: number): Life {
  const { room, beat, feet, by } = lit;
  const home = { room: roomKey(room), beat, stood: feet };
  const { heading } = rollsOf(home);
  const id = `being:${home.room}/${beat}`;
  return {
    id,
    by,
    home,
    being: { state: 'lit', since: now },
    plan: { course: standing(feet, now, FLAILING), next: { do: 'look' } },
    heading,
    legs: 0,
    // Whoever strikes a match stands by, until word comes of them elsewhere.
    quarry: feet,
    aimed: null,
    fallen: null,
    rests: 0,
  };
}

/** What a look at a being comes to: how it is now, and the death it dealt, if it did. */
export type Looked = WithDeath & { life: Life };

/** How long a being asleep for days is caught up on in one look, in courses. */
const CATCH_UP = 12;

/** How far its quarry may have moved, as a share of the way to it, before a hunter aims anew. */
const ASTRAY = 0.15;

/** Room sides at the least a quarry has to move for a hunter to aim anew. */
const STIRRED = 0.03;

/** Whether the quarry has left where `life` was going to. */
function isAstray({ quarry, aimed }: Life, at: Location): boolean {
  if (quarry === aimed) return false;
  if (quarry === null || aimed === null) return true;
  const moved = distance(quarry, aimed);
  if (moved === Infinity) return true;
  const far = distance(at, quarry);
  return far !== Infinity && moved > Math.max(STIRRED, ASTRAY * far);
}

/** Whether a body is on its feet, whole: one in a hole goes on through it. */
const isAfoot = (at: Location): boolean =>
  at.scale === 1 && Math.abs(feetOf(at)) < 1e-9;

/** `life` standing at `at` for `seconds`, looking at its quarry. */
const stands = (life: Life, at: Location, now: number, seconds: number) => ({
  ...life,
  aimed: life.quarry,
  plan: {
    course: standing(at, now, seconds),
    next: { do: 'look' as const },
  },
});

/** `life` over with its quarry: it stands a while, or is first out of the hole it is in, then goes home. */
export function sated(life: Life, now: number): Life {
  const at = sampled(life.plan.course, now);
  const over = homing(life, now);
  if (!isAfoot(at)) return over;
  const course = standing(at, now, STANDS_OVER);
  return { ...over, plan: { course, next: { do: 'home' } } };
}

/**
 * A hunter at `at` with its quarry at arm's length: it has it, or lunges, or
 * stands spent; null where the quarry is not so near, or a wall is between.
 */
function closing(
  life: Life,
  senses: Senses,
  at: Location,
  now: number,
  isHeld: boolean,
): Looked | null {
  const { quarry, being, rests, aimed, legs } = life;
  if (quarry === null || !isAfoot(at)) return null;
  const far = distance(at, quarry);
  const lunges = being.state === 'lunging';
  const spent = lunges && now - being.since >= 1000 * LUNGE.lasts;
  if (spent) {
    const calm = {
      ...life,
      being: { state: 'hunting' as const, since: now },
      rests: now + 1000 * LUNGE.rests,
    };
    return { life: stands(calm, at, now, LUNGE.rests), death: null };
  }
  if (far > LUNGE.from * (lunges ? 1.5 : 1)) return null;
  const [from, to] = [roomAt(at.room), roomAt(quarry.room)];
  const { steps, whole } = firstOf(route(senses.rolled, from.n, from, to), 2);
  const isOpen =
    whole && steps.length <= (from.x !== to.x && from.y !== to.y ? 2 : 1);
  if (!isOpen) return null;
  if (now < rests || isHeld) {
    const left = Math.max(0.5, (rests - now) / 1000);
    return { life: stands(life, at, now, left), death: null };
  }
  if (far <= (lunges && steps.length === 0 ? SEIZES : TOUCH)) {
    return {
      life: sated(life, now),
      death: { pose: quarry, by: at, at: now },
    };
  }
  if (lunges && aimed !== null && distance(aimed, quarry) < STIRRED) {
    return null;
  }
  const gait = { ...gaitOf(life), sidesPerSecond: PACE.lunging };
  const { u, v } = quarry;
  const course = threaded(at, steps, { u, v }, gait, now);
  // It bares its face to one it sees; past a leaf or a corner it walks on.
  const isSeen =
    steps.every(({ hasLeaf }) => !hasLeaf) &&
    runsFor(course) * PACE.lunging <= LUNGE.straight * far;
  if (!lunges && !isSeen) return null;
  return {
    life: {
      ...life,
      being: lunges ? being : { state: 'lunging', since: now },
      aimed: quarry,
      legs: legs + 1,
      plan: { course, next: { do: 'look' } },
    },
    death: null,
  };
}

/**
 * How far short of the very spot of its quarry, where its course ends, one has
 * hold of them, in room sides: a third of a room for a lunge with no wall
 * between, else an arm's length.
 */
const HOLDS_AT = [0.9 * SEIZES, 0.9 * TOUCH];

/** What `closing` comes to at the end of the course `life` is on: a death falls when it first has hold. */
function closingAtEnd(
  life: Life,
  senses: Senses,
  isHeld: boolean,
): Looked | null {
  const { course } = life.plan;
  const ends = endOf(course);
  const at = (then: number) =>
    closing(life, senses, sampled(course, then), then, isHeld);
  const met = at(ends);
  if (!met?.death) return met;
  const pace = life.being.state === 'lunging' ? PACE.lunging : PACE.hunting;
  for (const short of HOLDS_AT) {
    const held = at(Math.max(course.starts, ends - (1000 * short) / pace));
    if (held?.death) return held;
  }
  return met;
}

/** Whether `life` is over but for its going home: a row may say so by its plan alone. */
export const isHomeward = ({ being, plan }: Life): boolean =>
  being.state === 'homing' || plan.next.do === 'home';

/** Whether `life` is on its stand for good once its course ends. */
export const isSettling = ({ plan }: Life): boolean =>
  plan.next.do === 'settle';

/** Whether `life` is after its quarry now. */
export const isHunting = (life: Life): boolean =>
  (life.being.state === 'hunting' || life.being.state === 'lunging') &&
  !isHomeward(life);

/** `life` with a lunge that lost its quarry given up. */
const settled = (life: Life, now: number): Life =>
  life.being.state === 'lunging'
    ? { ...life, being: { state: 'hunting', since: now } }
    : life;

/**
 * `life` as it is at `now`: every course that has ended since it was last
 * looked at followed by the next, its aim put right where its quarry has
 * moved, a lunge begun, spent or driven home. `isHeld` keeps it from lunging
 * while another has the same quarry in its reach. One left far behind is
 * brought on a dozen courses at a time, so its end may still lie in the past.
 */
export function lookedAt(
  was: Life,
  senses: Senses,
  now: number,
  watched: Watched,
  isHeld: boolean,
): Looked {
  let life = was;
  for (let course = 0; course < CATCH_UP; course += 1) {
    const ends = endOf(life.plan.course);
    if (ends > now || isSettling(life)) break;
    const met = isHunting(life) ? closingAtEnd(life, senses, isHeld) : null;
    if (met?.death) return met;
    life = met?.life ?? arrived(settled(life, ends), senses, watched);
  }
  if (!isHunting(life) || endOf(life.plan.course) <= now) {
    return { life, death: null };
  }
  const at = sampled(life.plan.course, now);
  const met = closing(life, senses, at, now, isHeld);
  if (met !== null) return met;
  if (!isAfoot(at) || !isAstray(life, at)) return { life, death: null };
  return { life: chosen(settled(life, now), senses, at, now), death: null };
}

/** `life` told where its quarry is now, null for out on the island. */
export function toldOf(life: Life, quarry: Location | null): Life {
  const { quarry: was } = life;
  if (was === null || quarry === null || was.room === quarry.room) {
    return { ...life, quarry };
  }
  const { room } = was;
  const [from, to] = [roomAt(room), roomAt(quarry.room)];
  if (from.n === to.n) return { ...life, quarry };
  const fell = to.n > 1 && roomKey(parent(to)) === room;
  return {
    ...life,
    quarry,
    fallen: fell ? { room, into: quarry.room } : null,
  };
}
