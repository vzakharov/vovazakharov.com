import type { Location, WithDeath } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';
import {
  type InRoomOf,
  parent,
  PORTALS,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import {
  closeBy,
  distance,
  endOf,
  feetOf,
  FLAILING,
  isStill,
  isWary,
  type Life,
  LUNGE,
  PACE,
  sampled,
  SEIZES,
  type Senses,
  standing,
  STANDS_BY,
  STANDS_OVER,
  TOUCH,
  type Ward,
} from '../../course';
import {
  arrived,
  chosen,
  gaitOf,
  homing,
  rollsOf,
  type Seen,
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
    stirred: now,
    aimed: null,
    fallen: null,
    loose: false,
    refuge: false,
    burns: 0,
    rests: 0,
  };
}

/** What a look at a being comes to: how it is now, and the death it dealt, if it did. */
export type Looked = WithDeath & { life: Life };

/** How long a being asleep for days is caught up on in one look, in courses. */
const CATCH_UP = 12;

/** How far its quarry may have moved, as a share of the way to it, before an avenger aims anew. */
const ASTRAY = 0.15;

/** Room sides at the least a quarry has to move for an avenger to aim anew. */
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
function sated(life: Life, now: number): Life {
  const at = sampled(life.plan.course, now);
  const over = homing(life, now);
  if (!isAfoot(at)) return over;
  const course = standing(at, now, STANDS_OVER);
  return { ...over, plan: { course, next: { do: 'home' } } };
}

/**
 * An avenger at `at` with its quarry at arm's length: it has it, or lunges, or
 * stands spent; null where the quarry is not so near, or stands still, or a
 * wall is between, or a room of their own or a lit match keeps it off.
 */
function closing(
  life: Life,
  senses: Senses,
  at: Location,
  now: number,
  isHeld: boolean,
): Looked | null {
  const { quarry, being, rests, aimed, legs, refuge } = life;
  const lunges = being.state === 'lunging';
  if (quarry === null || refuge || !isAfoot(at)) return null;
  // A lunge once begun has them, whatever they do.
  if (!lunges && (isStill(life, now) || isWary(life, now))) return null;
  const far = distance(at, quarry);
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
  const gait = { ...gaitOf(life), sidesPerSecond: PACE.lunging };
  const close = closeBy(senses.rolled, at, quarry, gait, now);
  if (close === null) return null;
  const { course, isSeen, isInRoom } = close;
  if (now < rests || isHeld) {
    const left = Math.max(0.5, (rests - now) / 1000);
    return { life: stands(life, at, now, left), death: null };
  }
  if (far <= (lunges && isInRoom ? SEIZES : TOUCH)) {
    return {
      life: sated(life, now),
      death: { pose: quarry, by: at, at: now },
    };
  }
  if (lunges && aimed !== null && distance(aimed, quarry) < STIRRED) {
    return null;
  }
  // It bares its face to one it sees; past a leaf or a corner it walks on.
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
  !life.loose &&
  (life.being.state === 'hunting' || life.being.state === 'lunging') &&
  !isHomeward(life);

/**
 * Whether a step of its quarry's at `now` is the end of them: `life` has them
 * within a lunge, or is in the middle of one, and nothing keeps it off.
 */
export function isUpon(life: Life, senses: Senses, now: number): boolean {
  const { quarry, being, plan, refuge } = life;
  if (!isHunting(life) || quarry === null || refuge) return false;
  if (being.state === 'lunging') return true;
  if (isWary(life, now)) return false;
  const at = sampled(plan.course, now);
  const gait = { ...gaitOf(life), sidesPerSecond: PACE.lunging };
  return (
    isAfoot(at) &&
    distance(at, quarry) <= LUNGE.from &&
    closeBy(senses.rolled, at, quarry, gait, now) !== null
  );
}

/** `life` with a lunge that lost its quarry given up. */
const settled = (life: Life, now: number): Life =>
  life.being.state === 'lunging'
    ? { ...life, being: { state: 'hunting', since: now } }
    : life;

/** `life` whose quarry another has had by `now`: an avenger leaves off, and one yet to hunt will not begin. */
export function bereft(life: Life, senses: Senses, now: number): Life {
  const loose = { ...settled(life, now), loose: true };
  const at = sampled(life.plan.course, now);
  return isHunting(life) && isAfoot(at)
    ? chosen(loose, senses, at, now)
    : loose;
}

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
  seen: Seen,
  isHeld: boolean,
): Looked {
  let life = was;
  for (let course = 0; course < CATCH_UP; course += 1) {
    const ends = endOf(life.plan.course);
    if (ends > now || isSettling(life)) break;
    const met = isHunting(life) ? closingAtEnd(life, senses, isHeld) : null;
    if (met?.death) return met;
    life = met?.life ?? arrived(settled(life, ends), senses, seen);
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

/** `life` told what keeps it off; it chooses its way anew where that has changed, but no match stops a lunge. */
export function wardedOff(life: Life, { refuge, burns }: Ward): Life {
  if (life.refuge === refuge && life.burns === burns) return life;
  const isUnstopped = life.being.state === 'lunging' && !refuge;
  const aimed = isUnstopped ? life.aimed : null;
  return { ...life, refuge, burns, aimed };
}

/** Whether a `quarry` is within reach of a wanderer: on its own floor, or on any that portals lead to. */
function isInReach({ plan }: Life, quarry: Location, now: number): boolean {
  const { n } = roomAt(quarry.room);
  return n >= PORTALS.first || n === roomAt(sampled(plan.course, now).room).n;
}

/** `life` told at `now` where its quarry is, null for out on the island. */
export function toldOf(life: Life, quarry: Location | null, now: number): Life {
  const { quarry: was, loose } = life;
  const isStep =
    was === null || quarry === null || distance(was, quarry) >= STANDS_BY.step;
  const isFound = loose && quarry !== null && isInReach(life, quarry, now);
  const told = {
    ...life,
    quarry,
    ...(isStep && { stirred: now }),
    ...(isFound && { loose: false, aimed: null }),
  };
  if (was === null || quarry === null || was.room === quarry.room) return told;
  const { room } = was;
  const [from, to] = [roomAt(room), roomAt(quarry.room)];
  if (from.n === to.n) return told;
  const fell = to.n > 1 && roomKey(parent(to)) === room;
  return {
    ...told,
    fallen: fell ? { room, into: quarry.room } : null,
  };
}
