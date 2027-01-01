import { clamp } from '@/scene/shared/lib/ease';

import type { Measured } from '@/cube/features/decor';

import { gapBetween } from '../../../roam';
import { HER_STRIDE, type Side } from '../../figure';
import { feetUnder, otherOf, type Stance } from './feet';
import { CARRIED_NEAR, type Step, TOE_OUT } from './steps';

/** How many times her foot is put down on the way once round the other. */
const A_ROUND = 3;

/** How much room there is to be about the foot that stays. */
const ROOMY = 0.12;

/**
 * Once round on the spot, as a pair of compasses goes: the foot on the other
 * `side` stays where it is, and she ends as she began. Nothing where there is no
 * room for it.
 */
export function ringAt(
  stance: Stance,
  side: Side,
  floor: Measured,
): readonly Step[] {
  const feet = feetUnder(stance);
  const [about, goes] = [feet[otherOf(side)], feet[side]];
  const clear = floor.clearAt(about);
  if (clear < ROOMY) return [];
  const starts = Math.atan2(goes.v - about.v, goes.u - about.u);
  const by = ((side === 'left' ? 1 : -1) * 2 * Math.PI) / A_ROUND;
  const stride = gapBetween(about, goes);
  const held = clamp(clear - TOE_OUT, CARRIED_NEAR, HER_STRIDE);
  return Array.from({ length: A_ROUND }, (_, nth): Step => {
    const [isFirst, isLast] = [nth === 0, nth === A_ROUND - 1];
    return {
      side,
      about,
      starts: starts + nth * by,
      by,
      far: [isFirst ? stride : held, held, isLast ? stride : held],
      headYaw: [stance.headYaw + nth * by, stance.headYaw + (nth + 1) * by],
    };
  });
}
