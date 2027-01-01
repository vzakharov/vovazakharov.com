import type { Ranged } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';
import { begunBy, type Creature } from '@/cube/features/creatures';

import {
  type End,
  type Going,
  goingOver,
  outsideStall,
  type Spot,
  standingStill,
  type Stepped,
  thresholdOf,
} from '../../../roam';
import {
  eachPlannedNight,
  outOfPaper,
  type RoundOf,
  type WhichStay,
} from '../../../scene';
import { FIGURE_SIZE, type Head } from '../../heads';
import type { Saying } from '../../speech';
import { aroundIn, type Errand, errandIn } from './errands';
import { mutteredOn, saidDoing } from './sayings';
import { type Planned, timetableOf } from './timetable';

/** A stretch of its stay in a room, in seconds since dusk: something it does, or the way there, and what it says meanwhile. */
export type Stretch = Ranged & { says: readonly Saying[] } & (
    | Errand
    | { does: 'walk'; going: Going }
  );

/** Where it is once it is out of its stall, its left side to that; `null` in any room it has none in. */
export function stallSpotIn(setting: Setting): Spot | null {
  return outsideStall(setting, { beyond: 0.105, veers: Math.PI / 2 });
}

/** A room on its way as it goes about it: one stretch after another from its coming in, or out of its stall, to its going. */
export type Round = RoundOf<Stretch>;

function roundIn(
  setting: Setting,
  { during, deeds }: Planned,
  creature: Creature,
  { night, stayOfNight }: WhichStay,
): Round {
  const { strolls } = creature;
  const { elbows } = FIGURE_SIZE;
  const around = aroundIn(setting, creature);
  const gait = { speed: strolls?.speed ?? 0, elbows };
  const { enters, leaves } = during;
  const { from, to } = outOfPaper(during, creature);
  const stallEnd = (): End => {
    const spot = stallSpotIn(setting);
    if (spot === null) throw new Error('A disguise out of no drawing');
    return spot;
  };
  const course: Stretch[] = [];
  let at = enters === null ? stallEnd() : thresholdOf(enters, true);
  let now = from;
  const walk = (end: End, until: number): void => {
    const way = { from: now, to: until };
    course.push({
      ...way,
      does: 'walk',
      going: goingOver(around.floor, [at, end], gait, until - now),
      says: mutteredOn(way, night, stayOfNight, course.length),
    });
    now = until;
  };
  const worn = new Set<Head>();
  for (const deed of deeds) {
    const errand = errandIn(around, deed, night, at, worn);
    if (errand.does === 'wear') worn.add(errand.head);
    const { from: begins, to: ends } = deed;
    walk(errand.spot, begins);
    const says = saidDoing(errand, deed, night);
    course.push({ ...errand, from: begins, to: ends, says });
    at = errand.after;
    now = ends;
  }
  walk(leaves === null ? stallEnd() : thresholdOf(leaves, false), to);
  return { course };
}

/** One night of it: all it means to do, and each room of it as it is gone about. */
export const nobodysNight = eachPlannedNight(
  (creature, _, stays) => timetableOf(stays, creature),
  roundIn,
);

/** The stretch of a round that `t` falls in. */
export function stretchAt({ course }: Round, t: number): Stretch {
  return begunBy(course, t);
}

/** Where it stands at `t` of a stretch, or is about to go from. */
export const steppedAt = (stretch: Stretch, t: number): Stepped =>
  stretch.does === 'walk'
    ? stretch.going.at(t - stretch.from)
    : standingStill(stretch.spot.at);
