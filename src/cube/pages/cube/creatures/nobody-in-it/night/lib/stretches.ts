import type { Ranged } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';
import { begunBy, type Creature } from '@/cube/features/creatures';
import { fittedIn, pinSpotIn } from '@/cube/features/decor';

import {
  type End,
  facingYaw,
  type Going,
  goingOver,
  outFromWall,
  type Spot,
  standingStill,
  type Stepped,
  thresholdOf,
} from '../../../roam';
import { eachNight } from '../../../scene';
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

/** How far before the stall its sheet is in its nights in that room begin and end. */
const BEFORE_STALL = 0.105;

/** Where it is once it is out of its stall, `null` in any room it has none in. */
export function stallSpotIn(setting: Setting): Spot | null {
  const [pinned, fitted] = [pinSpotIn(setting), fittedIn(setting)];
  if (pinned === null || fitted === null) return null;
  const at = outFromWall(pinned, fitted.stallsDeep + BEFORE_STALL);
  return { at: { ...at, yaw: facingYaw(pinned) + Math.PI / 2 }, via: at };
}

/** A room on its way as it goes about it: one stretch after another from its coming in, or out of its stall, to its going. */
export type Round = { spells: readonly Stretch[] };

function roundIn(
  setting: Setting,
  { during, acts }: Planned,
  creature: Creature,
  night: number,
  nth: number,
): Round {
  const { climbTakes, strolls } = creature;
  const { elbows } = FIGURE_SIZE;
  const around = aroundIn(setting, creature);
  const gait = { speed: strolls?.speed ?? 0, elbows };
  const { from, to, enters, leaves } = during;
  const stallEnd = (): End => {
    const spot = stallSpotIn(setting);
    if (spot === null) throw new Error('A disguise out of no drawing');
    return spot;
  };
  const course: Stretch[] = [];
  let at = enters === null ? stallEnd() : thresholdOf(enters, true);
  let now = from + (enters === null ? climbTakes : 0);
  const walk = (end: End, until: number): void => {
    const way = { from: now, to: until };
    course.push({
      ...way,
      does: 'walk',
      going: goingOver(around.floor, [at, end], gait, until - now),
      says: mutteredOn(way, night, nth, course.length),
    });
    now = until;
  };
  const worn = new Set<Head>();
  for (const deed of acts) {
    const errand = errandIn(around, deed, night, at, worn);
    if (errand.does === 'wear') worn.add(errand.head);
    const { from: begins, to: ends } = deed;
    walk(errand.spot, begins);
    const says = saidDoing(errand, deed, night);
    course.push({ ...errand, from: begins, to: ends, says });
    at = errand.after;
    now = ends;
  }
  walk(
    leaves === null ? stallEnd() : thresholdOf(leaves, false),
    to - (leaves === null ? climbTakes : 0),
  );
  return { spells: course };
}

/** One night of it: all it means to do, and each room of it as it is gone about. */
export const nobodysNight = eachNight((creature, night, stays) => {
  const planned = timetableOf(stays, creature);
  return [
    { planned },
    (setting, _, nth): Round => {
      const plan = planned[nth];
      if (plan === undefined) throw new Error('A stay with no plan');
      return roundIn(setting, plan, creature, night, nth);
    },
  ];
});

/** The stretch of a round that `t` falls in. */
export function stretchAt({ spells }: Round, t: number): Stretch {
  return begunBy(spells, t);
}

/** Where it stands at `t` of a stretch, or is about to go from. */
export const steppedAt = (stretch: Stretch, t: number): Stepped =>
  stretch.does === 'walk'
    ? stretch.going.at(t - stretch.from)
    : standingStill(stretch.spot.at);
