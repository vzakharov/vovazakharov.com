import type { Location, WithDeath } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';
import {
  hasPortals,
  type InRoomOf,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import {
  closeBy,
  distance,
  endOf,
  FLAILING,
  isAstray,
  isHomeward,
  isHunting,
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
  STIRRED,
  TOUCH,
  type Ward,
} from '../../course';
import {
  arrived,
  chosen,
  gaitOf,
  homing,
  isToMove,
  isTrespassing,
  type Knowing,
  rollsOf,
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
    refuge: false,
    burns: 0,
    hides: false,
    rests: 0,
    behind: null,
  };
}

/** What a look at a being comes to: how it is now, and the death it dealt, if it did. */
export type Looked = WithDeath & { life: Life };

/** How long a being asleep for days is caught up on in one look, in courses. */
const CATCH_UP = 12;

/** `life` standing at `at` for `seconds`, looking at its quarry. */
const stands = (life: Life, at: Location, now: number, seconds: number) => ({
  ...life,
  aimed: life.quarry,
  plan: {
    course: standing(at, now, seconds),
    next: { do: 'look' as const },
  },
});

/** `life` over with its quarry: it stands a while, then goes home. */
function sated(life: Life, now: number): Life {
  const at = sampled(life.plan.course, now);
  const course = standing(at, now, STANDS_OVER);
  return { ...homing(life, now), plan: { course, next: { do: 'home' } } };
}

/** `life` with a lunge that lost its quarry given up. */
const settled = (life: Life, now: number): Life =>
  life.being.state === 'lunging'
    ? { ...life, being: { state: 'hunting', since: now } }
    : life;

/** The lunge of `life` at `quarry` from `at`, if they are close enough for one. */
const lungeOf = (
  life: Life,
  { rolled }: Senses,
  at: Location,
  quarry: Location,
  now: number,
) => {
  const gait = { ...gaitOf(life), sidesPerSecond: PACE.lunging };
  return closeBy(rolled, at, quarry, gait, now);
};

/**
 * A revenant at `at` with its quarry at arm's length: it has it, or lunges, or
 * stands spent; null where the quarry is not so near, or stands still, or a
 * wall is between, or a room of their own, a lit match or a nearer one keeps
 * it off.
 */
function closing(
  life: Life,
  senses: Senses,
  at: Location,
  now: number,
  isHeld: boolean,
): Looked | null {
  const { quarry, being, rests, aimed, legs, refuge, hides } = life;
  const lunges = being.state === 'lunging';
  if (quarry === null || refuge || hides) return null;
  // A lunge once begun has them, whatever they do.
  if (!lunges && (isStill(life, now) || isWary(life, now))) return null;
  const far = distance(at, quarry);
  const spent = lunges && now - being.since >= 1000 * LUNGE.lasts;
  if (spent) {
    const calm = { ...settled(life, now), rests: now + 1000 * LUNGE.rests };
    return { life: stands(calm, at, now, LUNGE.rests), death: null };
  }
  if (far > LUNGE.from * (lunges ? 1.5 : 1)) return null;
  const close = lungeOf(life, senses, at, quarry, now);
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

/** Whether `life` is on its stand for good once its course ends. */
export const isSettling = ({ plan }: Life): boolean =>
  plan.next.do === 'settle';

/**
 * Whether a step of its quarry's at `now` is the end of them: `life` has them
 * within a lunge, or is in the middle of one, and nothing keeps it off.
 */
export function isUpon(life: Life, senses: Senses, now: number): boolean {
  const { quarry, being, plan, refuge, hides } = life;
  if (!isHunting(life) || quarry === null || refuge || hides) return false;
  if (being.state === 'lunging') return true;
  if (isWary(life, now)) return false;
  const at = sampled(plan.course, now);
  return (
    distance(at, quarry) <= LUNGE.from &&
    lungeOf(life, senses, at, quarry, now) !== null
  );
}

/**
 * `life` with no quarry to be had from `now` on: a revenant stops where it is,
 * to choose anew at the next look, and one yet to hunt will not begin.
 */
export function bereft(life: Life, now: number): Life {
  const lost = { ...settled(life, now), quarry: null };
  if (!isHunting(life)) return lost;
  const course = standing(sampled(life.plan.course, now), now, 0);
  return { ...lost, plan: { course, next: { do: 'look' } } };
}

/**
 * `life` with whoever lit it gone for good at `now`, and nothing of them left
 * in it: a revenant is over with them as after a kill, one under the water goes
 * home from there, and one that burns runs on to its water first.
 */
export function released(life: Life, now: number): Life {
  if (isHomeward(life)) return { ...life, by: null };
  const { state } = life.being;
  const free = {
    ...life,
    by: null,
    quarry: null,
    aimed: null,
    refuge: false,
    burns: 0,
    hides: false,
  };
  if (state === 'lit') return free;
  if (state !== 'doused') return sated(free, now);
  const { course } = life.plan;
  return { ...free, plan: { course, next: { do: 'home' } } };
}

/**
 * `life` as it is at `now`: every course that has ended since it was last
 * looked at followed by the next, its aim put right where its quarry has
 * moved, a lunge begun, spent or driven home. It does not lunge while another
 * is in a lunge at the same quarry. One left far behind is brought on
 * `CATCH_UP` courses at a time, so its end may still lie in the past.
 */
export function lookedAt(was: Life, knowing: Knowing, now: number): Looked {
  const { senses, others } = knowing;
  const isHeld = others.some(
    ({ by, being }) => by === was.by && being.state === 'lunging',
  );
  let life = was;
  for (let course = 0; course < CATCH_UP; course += 1) {
    const ends = endOf(life.plan.course);
    if (ends > now || isSettling(life)) break;
    const met = isHunting(life) ? closingAtEnd(life, senses, isHeld) : null;
    if (met?.death) return met;
    life = met?.life ?? arrived(settled(life, ends), knowing);
  }
  if (!isHunting(life) || endOf(life.plan.course) <= now) {
    return { life, death: null };
  }
  const at = sampled(life.plan.course, now);
  const met = closing(life, senses, at, now, isHeld);
  if (met !== null) return met;
  const isToChoose =
    isAstray(life, at) ||
    isToMove(life, knowing, now) ||
    isTrespassing(life, knowing, now);
  if (!isToChoose) return { life, death: null };
  return { life: chosen(settled(life, now), knowing, at, now), death: null };
}

/** `life` told at `now` what keeps it off; it chooses its way anew where that has changed, but no match stops a lunge. */
export function wardedOff(life: Life, ward: Ward, now: number): Life {
  const { refuge, burns, hides } = ward;
  const isComeUpon = life.hides && !hides;
  if (life.refuge === refuge && life.burns === burns && life.hides === hides) {
    return life;
  }
  const isUnstopped = life.being.state === 'lunging' && !refuge;
  return {
    ...life,
    ...ward,
    aimed: isUnstopped ? life.aimed : null,
    rests: isComeUpon ? now + 1000 * LUNGE.startles : life.rests,
  };
}

/**
 * `life` told at `now` where its quarry is, null for out on the island: it
 * wanders while they are there, or on a floor without portals.
 */
export function toldOf(life: Life, quarry: Location | null, now: number): Life {
  const { quarry: was } = life;
  if (quarry === null || !hasPortals(roomAt(quarry.room).n)) {
    return was === null ? life : bereft(life, now);
  }
  const isStep = was === null || distance(was, quarry) >= STANDS_BY.step;
  return { ...life, quarry, ...(isStep && { stirred: now }) };
}
