import type { Passing } from '@/cube/entities/world';
import type { Floor, PinSpot } from '@/cube/features/decor';

import {
  facingYaw,
  movedBy,
  outFromWall,
  type Threshold,
  thresholdOf,
} from '../../../roam';
import { shortOf, type Stance } from '../../gait';

/** How much of the floor there is to be for somebody of her height, in room sides. */
export const HER_HEIGHT = 0.38;

/** How far out of the wall her sheet hangs on she may stand before it, and how far to either side of it where a wall is too near. */
const OUT = { from: 0.36, to: 0.5 };
const ASIDE = [0, 0.015, -0.015, 0.03, -0.03, 0.045, -0.045];

/** Where she stands before her sheet, out of the stall it hangs in and looking at it. */
export function homeBy(floor: Floor, spot: PinSpot): Stance {
  const yaw = facingYaw(spot) + Math.PI;
  const places = ASIDE.flatMap((by) =>
    Array.from({ length: 15 }, (_, nth) => {
      const out = OUT.from + (nth * (OUT.to - OUT.from)) / 14;
      const at = movedBy(outFromWall(spot, out), by, yaw + Math.PI / 2);
      return { ...at, yaw, headYaw: yaw };
    }),
  );
  const most = Math.max(...places.map((each) => shortOf(floor, each)));
  const best = places.find((each) => shortOf(floor, each) >= most - 1e-9);
  if (best === undefined) throw new Error('Nowhere before her sheet');
  return best;
}

const wayOf = ({ inwards }: Threshold): number =>
  Math.atan2(inwards.v, inwards.u);

/** How she is on the line of a wall she goes through: one foot past it, whichever room she is seen from. */
export function crossingAt(passing: Passing, isInto: boolean): Stance {
  const threshold = thresholdOf(passing, isInto);
  const looks = wayOf(threshold) + (isInto ? 0 : Math.PI);
  return { ...threshold.on, yaw: looks - Math.PI / 2, headYaw: looks };
}

/** How far before a door she waits for it to be opened. */
const BEFORE_DOOR = 0.17;

/** How she waits before the way through `passing`, which she came in by or goes out by. */
export function beforeDoor(passing: Passing, isInto: boolean): Stance {
  const threshold = thresholdOf(passing, isInto);
  const way = wayOf(threshold);
  const yaw = way + Math.PI;
  return { ...movedBy(threshold.on, BEFORE_DOOR, way), yaw, headYaw: yaw };
}
