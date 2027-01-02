import { pick } from '@/kernel/shared/lib/collections';

import type { Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import type { Standing } from '../../../roam';
import {
  FISH_PER_UNIT,
  type Foot,
  LACED_UP,
  type Leg,
  type Posing,
  STANCE_DRAWN,
  type Stands,
  type UnheldShoe,
} from '../../figure';

/** How far the end of a lace is drawn out to the fish's mouth, 0 to 1. */
export type Pulled = { pulls: number };

/** A shoe as it is, and what the fish makes of its lace. */
type Kept = UnheldShoe & Pulled;

/** Water on the floor: how far ahead of it and to its right, how wide it is from its middle, and from what second on it is seen. */
export type Pool = Record<'ahead' | 'right' | 'wide', number>;

/** The fish as it is at an instant, out of its paper. */
export type Being = Posing & {
  stands: Stands;
  /** How far on its tail is in its swing, in radians. */
  wags: number;
  /** How far its knees are ahead of the straight way from its hips to its feet, in the sheet's units. */
  knees: number;
  feet: Record<Leg, Foot>;
  /** Where it has left either of its shoes, null for one it has on. */
  left: Record<Leg, Foot | null>;
  /** How far its toes are spread, where they are out. */
  toes: number;
  shoes: Record<Leg, Kept>;
  pool: Pool | null;
};

const LACED: Kept = {
  ...pick(LACED_UP, 'filledUp', 'sloshes', 'tied'),
  pulls: 0,
};

/** How far to its own side of its middle either foot stands, and how far ahead of its hips, in the sheet's units. */
const ASIDE: Record<Leg, number> = { front: -27, back: 27 };
const AHEAD = -6;

/** A place so far ahead of it, so high and so far to its right, in the sheet's units, as it stands at `at`. */
export function from(
  { u, v, yaw }: Standing,
  [ahead, up, right]: Vec3,
  size = FISH_PER_UNIT,
): Vec3 {
  const [east, high, south] = heading(yaw)([
    ahead * size,
    up * size,
    right * size,
  ]);
  return [u + east, high, v + south];
}

/** Where either foot of one who stands at `at` is, or so far off that, in the sheet's units. */
export const soleAt = (
  at: Standing,
  leg: Leg,
  [ahead, up, right]: Vec3 = [0, 0, 0],
): Foot => ({
  at: from(at, [AHEAD + ahead, up, ASIDE[leg] + right]),
  ...pick(at, 'yaw'),
  tips: 0,
  hangs: 0,
});

/** How far a sole goes on past what it is tipped over, in the sheet's units. */
const PAST = 13;

/** `foot` tipped over its toe by so much, or under 0 back on its heel, and held that far off the floor by what of its sole is past that. */
export const tippedBy = (foot: Foot, tips: number): Foot => {
  const [u, up, v] = foot.at;
  return {
    ...foot,
    at: [u, up + PAST * FISH_PER_UNIT * Math.abs(Math.sin(tips)), v],
    tips,
  };
};

/** It as it stands still at `at`, its shoes on. */
export const atStand = (at: Standing): Being => ({
  stands: { at: [at.u, 0, at.v], ...pick(at, 'yaw'), perUnit: FISH_PER_UNIT },
  holds: STANCE_DRAWN,
  wags: 0,
  knees: 14,
  feet: { front: soleAt(at, 'front'), back: soleAt(at, 'back') },
  left: { front: null, back: null },
  toes: 0,
  shoes: { front: LACED, back: LACED },
  pool: null,
});
