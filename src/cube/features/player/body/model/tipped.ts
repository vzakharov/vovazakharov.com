import { climbTipAt } from './climb';
import type { Player } from './player';
import { slipTip } from './slip';

/** Radians the head of `player` is tipped clockwise about its gaze. */
export const headTipOf = ({ act, slips }: Player): number =>
  slipTip(slips) + (act?.act === 'climbing' ? climbTipAt(act.actFor) : 0);
