import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { InRoom, InSetting, Setting } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import {
  fittedIn,
  freePlace,
  groundIn,
  type WithFloor,
} from '@/cube/features/decor';

import {
  type AtSpot,
  type End,
  facingYaw,
  gapBetween,
  type Spot,
  spotBy,
  waysOut,
} from '../../../roam';
import { FIGURE_SIZE, type Head, headsIn } from '../../heads';
import type { Deed, Pursuit } from './doings';

/** Where a thing is done, where that leaves it, and with whatever it is done to. */
export type Errand = AtSpot & { after: Spot } & (
    | { does: 'wear'; head: Head }
    | { does: Exclude<Pursuit, 'wear'> }
  );

/** How far from a basin's front edge it stands before the mirror over that. */
const BEFORE_BASIN = { standsOff: 0.05, sidles: 0.11, veers: Math.PI };

/** As much room as it likes about it where it stands in the middle of nothing. */
const ELBOW_ROOM = 0.13;

/** Where it finds a place for each of what it does on a night, and which head of those there are. */
const placed = rollWith(
  roll.over(
    roll.key({ night: roll.int, nth: roll.int }),
    roll.struct({
      which: roll.uniform(0, 1),
      where: roll.uniform(0, 1),
      yaw: roll.uniform(-Math.PI, Math.PI),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/nobody-in-it/place/${path}`),
);

/** A room as it is gone about: what there is in it to be, and the floor of it. */
export type Around = InSetting & WithFloor & { heads: readonly Head[] };

export const aroundIn = (setting: Setting, creature: Creature): Around => ({
  setting,
  floor: groundIn(setting, FIGURE_SIZE),
  heads: headsIn(setting, creature),
});

const lookingFrom = (at: InRoom, to: InRoom): number =>
  Math.atan2(to.v - at.v, to.u - at.u);

/** Where on `night` it does `deed`, coming from `from`, having `worn` some of the heads there are already; what it does in its stead where there is nothing to do it with. */
export function errandIn(
  { setting, floor, heads }: Around,
  { does, inNight }: Deed,
  night: number,
  from: End,
  worn: ReadonlySet<Head>,
): Errand {
  const { which, where, yaw } = placed.at({ night, nth: inNight });
  const one = <T>(all: readonly T[]): T | undefined =>
    all[Math.floor(which * all.length)];
  if (does === 'wear') {
    const fresh = heads.filter((head) => !worn.has(head));
    const head = one(fresh.length > 0 ? fresh : heads);
    if (head !== undefined) {
      const { spot, on } = head;
      const ends = { ...spot, at: { ...spot.at, yaw: facingYaw(on) } };
      return { does, head, spot, after: ends };
    }
  }
  if (does === 'mirror') {
    const basin = one(fittedIn(setting)?.basins ?? []);
    if (basin !== undefined) {
      const { standsOff, ...to } = BEFORE_BASIN;
      const spot = spotBy(basin, {
        ...to,
        standsOff: basin.lip.offWall + standsOff,
      });
      return { does, spot, after: spot };
    }
  }
  const start = 'inside' in from ? from.inside : from.via;
  const { elbows } = FIGURE_SIZE;
  const room = { elbows, roomy: ELBOW_ROOM };
  const at = freePlace(floor, start, room, where);
  const standing = (looking: number): Spot => ({
    at: { ...at, yaw: looking },
    via: at,
  });
  const nearest = waysOut(setting).toSorted(
    (a, b) => gapBetween(at, a.on) - gapBetween(at, b.on),
  )[0];
  if (does !== 'offer' || nearest === undefined) {
    return { does: 'count', spot: standing(yaw), after: standing(yaw) };
  }
  // To whoever comes in.
  const spot = standing(lookingFrom(at, nearest.on));
  return { does, spot, after: spot };
}
