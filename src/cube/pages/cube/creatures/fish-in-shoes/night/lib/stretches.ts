import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { OfNight, Setting } from '@/cube/entities/world';
import { begunBy, type Creature } from '@/cube/features/creatures';
import { groundIn } from '@/cube/features/decor';

import {
  type End,
  type Going,
  goingOver,
  routed,
  type Spot,
  type Standing,
  thresholdOf,
} from '../../../roam';
import { eachNight, type NightOf, type RoundOf } from '../../../scene';
import { type Doing, DOING_TAKES, FLOODS } from './doings';
import { beforeStall, FISH_SIZE, placeFor } from './spots';
import { type Swim, swimIn } from './swim';
import { type Planned, timetableOf } from './timetable';

/** Room sides a second. */
const SPEED = 0.066;

/** Seconds it has both feet on the floor before it does anything, and after: longer than a step and a half of it. */
const STANDS = 2.1;

/** A stretch of its stay in a room, in seconds since dusk: something it does, or the way there. */
export type Stretch = Ranged &
  (
    | { does: 'walk'; going: Going }
    | { does: 'flood'; spot: Spot; swim: Swim }
    | { does: Exclude<Doing, 'flood'>; spot: Spot }
  );

/** A room on its way as it goes about it: one stretch after another from its coming in, or out of its stall, to its going. */
export type Round = RoundOf<Stretch>;

/** Whether it stops for a breath in the middle of the `nth` room of a night, if that is one it only crosses. */
const sips = rollWith(
  roll.over(
    roll.key({ night: roll.int, nth: roll.int }),
    roll.struct({ stops: roll.uniform(0, 1), early: roll.uniform(-1, 1) }),
  ),
  (path) => pathHash('0')(`cube/creatures/fish-in-shoes/sip/${path}`),
);

/** One of the rooms of one of its nights, counted from dusk. */
type WhichStay = OfNight & { stayOfNight: number };

/** How many of the rooms it crosses it stops in, and how near the middle of the way, as a share of that. */
const STOPS = 0.6;
const ABOUT_HALF = 0.12;
/** How much faster than it likes it walks for having stopped. */
const HURRIES = 0.85;

/** The breath it stops for on its way across a room, and where that is, null where it goes on. */
function sipOnWay(
  setting: Setting,
  { during: { from, to, enters, leaves } }: Planned,
  { night, stayOfNight: nth }: WhichStay,
): { spot: Spot; from: number; to: number } | null {
  const { stops, early } = sips.at({ night, nth });
  if (enters === null || leaves === null || stops > STOPS) return null;
  const floor = groundIn(setting, FISH_SIZE);
  const ends = [thresholdOf(enters, true), thresholdOf(leaves, false)] as const;
  const way = routed(floor, ends, {
    speed: SPEED,
    ...pick(FISH_SIZE, 'elbows'),
  });
  const spare = to - from - DOING_TAKES.sip;
  if (spare < way.wants * HURRIES + 2 * STANDS) return null;
  const share = 0.5 + ABOUT_HALF * early;
  const { u, v, yaw } = way.goneIn(1).at(share);
  const begins = from + spare * share;
  return {
    spot: { at: { u, v, yaw }, via: { u, v } },
    from: begins,
    to: begins + DOING_TAKES.sip,
  };
}

function roundIn(
  setting: Setting,
  plan: Planned,
  { climbTakes }: Creature,
  which: WhichStay,
): Round {
  const { during, deeds } = plan;
  const { night } = which;
  const floor = groundIn(setting, FISH_SIZE);
  const { from, to, enters, leaves, isErrand } = during;
  const stallEnd = (isOut: boolean): End => {
    const spot = beforeStall(setting, isOut);
    if (spot === null) throw new Error('A fish out of no drawing');
    return spot;
  };
  const course: Stretch[] = [];
  let at = enters === null ? stallEnd(true) : thresholdOf(enters, true);
  let now = from + (enters === null ? climbTakes : 0);
  const walk = (end: End, until: number): void => {
    const goer = { speed: SPEED, ...pick(FISH_SIZE, 'elbows') };
    const before = 'on' in at ? 0 : STANDS;
    const lasts = until - now - before - ('on' in end ? 0 : STANDS);
    const gone = goingOver(floor, [at, end], goer, lasts);
    const going: Going = { at: (t) => gone.at(clamp(t - before, 0, lasts)) };
    course.push({ does: 'walk', going, from: now, to: until });
    [at, now] = [end, until];
  };
  const sip = isErrand ? null : sipOnWay(setting, plan, which);
  if (sip !== null) {
    walk(sip.spot, sip.from);
    course.push({ does: 'sip', ...sip });
    now = sip.to;
  }
  for (const deed of deeds) {
    const spot = placeFor(setting, deed, night, at);
    walk(spot, deed.from);
    const { does, to: until } = deed;
    if (does === 'flood') {
      const lasts = until - now - FLOODS.swims - FLOODS.back;
      const swim = swimIn(setting, spot, lasts, { night, ...deed });
      course.push({ does, spot, swim, from: now, to: until });
    } else course.push({ does, spot, from: now, to: until });
    now = until;
  }
  walk(
    leaves === null ? stallEnd(false) : thresholdOf(leaves, false),
    to - (leaves === null ? climbTakes : 0),
  );
  return { course };
}

/** One night of it: all it means to do, and each room of it as it is gone about. */
export type Night = NightOf<Planned, Round>;

export const fishsNight = eachNight((creature, night, stays) => {
  const planned = timetableOf(night, stays, creature);
  return [
    { planned },
    (setting, _, nth): Round => {
      const plan = planned[nth];
      if (plan === undefined) throw new Error('A stay with no plan');
      return roundIn(setting, plan, creature, { night, stayOfNight: nth });
    },
  ];
});

/** The stretch of a round that `t` falls in. */
export const stretchAt = ({ course }: Round, t: number): Stretch =>
  begunBy(course, t);

/** Where it stands at `t` of a round, wherever its water takes it meanwhile. */
export function stoodAt(round: Round, t: number): Standing {
  const stretch = stretchAt(round, t);
  if (stretch.does !== 'walk') return stretch.spot.at;
  const { u, v, yaw } = stretch.going.at(
    Math.min(t, stretch.to) - stretch.from,
  );
  return { u, v, yaw };
}
