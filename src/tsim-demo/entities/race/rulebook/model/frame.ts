import { clamp } from '@/scene/shared/lib/ease';
import type { Wide } from '@/scene/shared/lib/plane';

import { NEURONS } from '../config/settings';

/** The picture the track is laid out on, in pixels. You stay in one place in it and the track moves. */
export type Frame = Wide & {
  fullHeight: number;
  /** From one layer to the next. */
  layer: number;
  /** From one strand of a wire to the next. */
  strand: number;
  /** Where the track starts, and how much of its height it takes. */
  trackTop: number;
  trackDown: number;
};

/** How far across the picture you are. */
export const YOUR_PLACE = 0.18;

export function frameOf(
  across: number,
  fullHeight: number,
  trackTop: number,
  trackDown: number,
): Frame {
  return {
    across,
    fullHeight,
    layer: clamp(across / 2.15, 300, 620),
    strand: clamp(trackDown / NEURONS / 7.4, 7, 13),
    trackTop,
    trackDown,
  };
}
