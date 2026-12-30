import type { Ranged } from '@/kernel/shared/typings';

import { smoothstep } from '@/scene/shared/lib/ease';

import type { InRoom, Setting } from '@/cube/entities/world';
import type { Creature, Stay } from '@/cube/features/creatures';
import { fittedIn, pinSpotIn } from '@/cube/features/decor';

import {
  type End,
  type Going,
  goingOver,
  groundIn,
  type Spot,
  type Stepped,
  thresholdOf,
} from '../../../roam';
import { type Filled, fullIn } from './doings';
import { besideStall, type Errand, errandIn, SIZE } from './spots';
import { type Planned, timetableOf } from './timetable';

/** Room sides a second, empty and full. */
const SPEED = { empty: 0.055, full: 0.05 };

/** A stretch of its stay in a room, in seconds since dusk: something it does, or the way there. */
export type Stretch = Ranged &
  Filled & {
    /** Which of the room's stretches it is. */
    inTurn: number;
  } & (Errand | { does: 'walk'; going: Going });

/** Where it is once it is out of its stall, `null` in any room it has none in. */
export function stallSpotIn(setting: Setting): Spot | null {
  const [pinned, fitted] = [pinSpotIn(setting), fittedIn(setting)];
  if (pinned === null || fitted === null) return null;
  return besideStall(pinned, fitted.stallsDeep);
}

/** How near a basin, in room sides, it folds its arm in, and at what distance it starts to. */
const FOLDS = { whole: 0.1, from: 0.2 };

/** A room on its way as it goes about it: one stretch after another from its coming in, or out of its stall, to its going. */
export type Round = {
  stretches: readonly Stretch[];
  /** How far in its arm is, 0 to 1, at such a place: by a basin it would have its elbow in it. */
  foldedAt: (at: InRoom) => number;
};

function roundIn(
  setting: Setting,
  { during, deeds, brimful: comes }: Planned,
  { climbTakes }: Creature,
  night: number,
): Round {
  const floor = groundIn(setting, SIZE);
  const { elbows } = SIZE;
  const { from, to, enters, leaves } = during;
  const stallEnd = (): End => {
    const spot = stallSpotIn(setting);
    if (spot === null) throw new Error('A cat out of no drawing');
    return spot;
  };
  const stretches: Stretch[] = [];
  let at = enters === null ? stallEnd() : thresholdOf(enters, true);
  let now = from + (enters === null ? climbTakes : 0);
  let brimful = comes;
  const walk = (end: End, until: number): void => {
    const speed = brimful > 0.5 ? SPEED.full : SPEED.empty;
    const goer = { speed, elbows };
    const going = goingOver(floor, [at, end], goer, until - now);
    const inTurn = stretches.length;
    stretches.push({
      does: 'walk',
      going,
      from: now,
      to: until,
      brimful,
      inTurn,
    });
    at = end;
    now = until;
  };
  const basins: Spot[] = [];
  for (const deed of deeds) {
    const errand = errandIn(setting, deed, night, at);
    if (errand.does === 'fill') basins.push(errand.spot);
    walk(errand.spot, deed.from);
    const { to: until } = deed;
    const inTurn = stretches.length;
    stretches.push({ ...errand, from: now, to: until, brimful, inTurn });
    now = until;
    brimful = fullIn(errand.does, Infinity, brimful);
  }
  walk(
    leaves === null ? stallEnd() : thresholdOf(leaves, false),
    to - (leaves === null ? climbTakes : 0),
  );
  return {
    stretches,
    foldedAt: ({ u, v }) => {
      const offs = basins.map((spot) =>
        Math.hypot(u - spot.at.u, v - spot.at.v),
      );
      return 1 - smoothstep(FOLDS.whole, FOLDS.from, Math.min(...offs, 1));
    },
  };
}

/** One night of it: all it means to do, and each room of it as it is gone about once somebody sees that room. */
export type Night = {
  planned: readonly Planned[];
  /** `setting` is the room of `stay`, which is one no slab has a hole in: found once, whoever has that room. */
  roundOf: (stay: Stay, setting: Setting) => Round;
};

const nights = new WeakMap<readonly Stay[], Night>();

/** The night whose `stays` these are, the same one for as long as they are asked about. */
export function nightOf(
  creature: Creature,
  night: number,
  stays: readonly Stay[],
): Night {
  const known = nights.get(stays);
  if (known !== undefined) return known;
  const planned = timetableOf(night, stays, creature);
  const rounds = new Map<Stay, Round>();
  const made: Night = {
    planned,
    roundOf: (stay, setting) => {
      const found = rounds.get(stay);
      if (found !== undefined) return found;
      const plan = planned.find((one) => one.during === stay);
      if (plan === undefined) throw new Error('A stay of another night');
      const round = roundIn(setting, plan, creature, night);
      rounds.set(stay, round);
      return round;
    },
  };
  nights.set(stays, made);
  return made;
}

/** The stretch of a round that `t` falls in. */
export function stretchAt({ stretches }: Round, t: number): Stretch {
  const found = stretches.findLast(({ from }) => t >= from) ?? stretches[0];
  if (found === undefined) throw new Error('A room with nothing done in it');
  return found;
}

/** Where it stands at `t` of a stretch. */
export function stoodAt(stretch: Stretch, t: number): Stepped {
  if (stretch.does === 'walk') return stretch.going.at(t - stretch.from);
  return {
    ...stretch.spot.at,
    covered: 0,
    swivelled: 0,
    bears: 0,
    briskness: 0,
  };
}
