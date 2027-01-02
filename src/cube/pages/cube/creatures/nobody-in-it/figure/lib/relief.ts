import { clamp01, lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

/** How far out to whoever it faces the figure is at a spot of the sheet, everything in the sheet's units. */
export type Relief = (spot: Point) => number;

/** The jaw there is not: how far round it the beard goes, and from where down it goes under it. */
const JAW = { across: 352, round: 185, under: 500, below: 420 };

/** How far back of its middle the beard is, so far `aside` of that. */
export const behindAt = (aside: number): number =>
  (aside * aside) / (2 * JAW.round);

/** On the beard, so far out of it. */
export const onBeard =
  (out: number): Relief =>
  ({ x, y }) => {
    const under = Math.max(0, y - JAW.under);
    return out - behindAt(x - JAW.across) - (under * under) / (2 * JAW.below);
  };

/** The nose from its top to its wings: the ridge of it, how far to either side it slopes, and how far out it stands. */
const NOSE = {
  from: 352,
  to: 470,
  ridge: [321, 337],
  half: [13, 52],
  out: [6, 66],
} as const;

/** On the nose, and past its sides on the beard, so far out of that. */
export const overNose =
  (out: number): Relief =>
  (spot) => {
    const down = clamp01((spot.y - NOSE.from) / (NOSE.to - NOSE.from));
    const at = ([from, to]: readonly [number, number], ease = 1): number =>
      lerp(from, to, down ** ease);
    const aside = Math.abs(spot.x - at(NOSE.ridge)) / at(NOSE.half);
    return onBeard(out)(spot) + at(NOSE.out, 1.5) * clamp01(1 - aside);
  };

/** The glasses: flatter than a face, and their bridge bowed out over the nose. */
const LENSES = { across: 343, round: 430, bridge: 331, half: 62, bows: 30 };

/** Where the glasses sit, so far out of that. */
export const lensesAt =
  (out: number): Relief =>
  ({ x }) => {
    const aside = x - LENSES.across;
    const over = clamp01(1 - Math.abs(x - LENSES.bridge) / LENSES.half);
    return out + 22 - (aside * aside) / (2 * LENSES.round) + LENSES.bows * over;
  };
