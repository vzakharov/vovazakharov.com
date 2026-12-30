import { pick } from '@/kernel/shared/lib/collections';
import type { Angled } from '@/kernel/shared/typings';

import { METRE, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  type Setting,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';

import { againstWall } from '../../place';
import { DRYER_MOUTH } from '../config/fixtures';
import {
  type BasinParts,
  basinParts,
  type Before,
  outAndUp,
} from '../config/sinks';
import { PAN_SEAT, panAlong } from '../config/stalls';
import { restroomPlan } from './plan';
import { DRAINED } from './restroom';
import { midwayOf, type OnWall } from './runs';

/** A basin and its tap. */
export type Basin = WallMounted & BasinParts;

/**
 * What there is in a restroom to use, everything in room sides: `at` is on the
 * tiles, `facing` straight out of them, and whatever is off its wall is that far
 * from there.
 */
export type Fitted = {
  basins: readonly Basin[];
  /** The drain in the floor, `facing` away from the sinks it is before. */
  drain: WallMounted;
  /** Where the hand dryer blows straight down from; null where none hangs. */
  dryer: (WallMounted & Before) | null;
  /** The middle of the way into each stall but the one a drawing hangs in, `at` the front of it, and how far in its door has swung: 0 where it is shut. */
  stalls: ReadonlyArray<WallMounted & Angled>;
  /** How far the front of the stalls is from the wall a drawing hangs on. */
  stallsDeep: number;
  /** What stands by a wall in its bucket; null where nothing does. */
  mop: WallMounted | null;
  /** Where one stands on the pan in a drawing's stall, which is not always right under it. */
  pan: WallMounted & Before;
};

/** The spot `along` the wall `on` and `out` of it, both in metres. */
function spotOn({ wall }: OnWall, along: number, out = 0): WallMounted {
  const { point, direction } = againstWall(
    wall,
    along / ROOM_METRES,
    WALL_HALF,
  );
  const [u, , v] = point([0, 0, out * METRE]);
  const [east, , south] = direction([0, 0, 1]);
  return { at: { u, v }, facing: { u: east, v: south } };
}

/** What there is to use in `setting`'s restroom; null in any other room. */
export function fittedIn(setting: Setting): Fitted | null {
  if (!setting.isRestroom) return null;
  const { bank, sinks, hung, mop } = restroomPlan(setting);
  const parts = basinParts(sinks);
  const dryer = hung.find(({ as }) => as === 'dryer');
  const forDrawing = bank.stalls.find(({ isForDrawing }) => isForDrawing);
  if (forDrawing === undefined) throw new Error('No stall for a drawing');
  return {
    basins: sinks.middles.map((along) => ({
      ...spotOn(sinks, along),
      ...parts,
    })),
    drain: spotOn(sinks, midwayOf(sinks), DRAINED),
    dryer:
      dryer === undefined
        ? null
        : {
            ...spotOn(dryer, dryer.midway),
            ...outAndUp(DRYER_MOUTH.out, DRYER_MOUTH.up),
          },
    stalls: bank.stalls
      .filter((stall) => stall !== forDrawing)
      .map(({ door }) => ({
        ...pick(door, 'angle'),
        ...spotOn(bank, door.midway, bank.deep),
      })),
    stallsDeep: bank.deep * METRE,
    mop: mop === null ? null : spotOn(mop, mop.midway),
    pan: {
      ...spotOn(bank, panAlong(forDrawing)),
      ...outAndUp(PAN_SEAT.out, PAN_SEAT.up),
    },
  };
}
