import { rollsOf } from '@/arcade/shared/rolls';
import type { Slot } from '@/arcade/entities/game';

/** How a machine's tube comes on: in a way of its own, the same each time and for everybody. */
export type Waking = {
  /** Where its beam strikes the glass, off the middle, -1 to 1 across and up. */
  struckAt: readonly [number, number];
  /** How large the dot it strikes is, beside the common one. */
  dotSize: number;
  /** How far the line the dot is drawn out to leans, in radians. */
  lineTilt: number;
  /** The power of how far on the machine is that its beam goes by: one over 1 dawdles and then hurries, one under 1 the other way round. */
  dawdle: number;
  /** How warm the bare beam's white is, from 0, a cold blue, to 1, a lamp's. */
  warmth: number;
  /** Whether the dot is drawn out up and down, not across. */
  isUpright: boolean;
};

export type WithWaking = { waking: () => Waking };

/** One tube in this many draws its line up and down. */
const DRAWN_UPRIGHT = 6;

/** How the tube of the machine in `slot` comes on. */
export function wakingOf({ number }: Slot): Waking {
  const rolls = rollsOf(number).under('tube/waking');
  /** From -1 to 1, and the likelier the nearer to 0. */
  const astray = (name: string): number =>
    rolls.share(`${name}/one`) + rolls.share(`${name}/other`) - 1;
  return {
    struckAt: [0.4 * astray('across'), 0.35 * astray('up')],
    dotSize: 0.6 + 1.2 * rolls.share('size') ** 2,
    lineTilt: 0.1 * astray('lineTilt'),
    dawdle: 0.8 + 0.5 * rolls.share('dawdle'),
    warmth: rolls.share('warmth'),
    isUpright: rolls.happens('upright', 1 / DRAWN_UPRIGHT),
  };
}
