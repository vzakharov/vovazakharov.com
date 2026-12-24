import type { Drawn } from '@/cube/entities/world';

import { type Cued, NO_CUES } from './cue';
import { rise } from './ease';

/** Seconds a matchbox takes up before the eyes. */
export const UP_BY = 0.45;

/** When a matchbox looked at is shut again and goes, in seconds from when it began to come up. */
export const LOOKED_OVER_BY = 2.9;

/** When the other hand comes to the drawer and goes, twice over, and moves it between. */
const DRAWER = {
  opens: { comes: [0.6, 0.95], moves: [1, 1.3], goes: [1.35, 1.65] },
  shuts: { comes: [2, 2.3], moves: [2.35, 2.6], goes: [2.6, LOOKED_OVER_BY] },
} as const;

/** How far another hand is on its way to a matchbox's drawer, and how far out the drawer is, each 0 to 1. */
export type Helped = Drawn & { helping: number };

/**
 * A matchbox looked at for `t` seconds: the other hand `helping` of the way to
 * its drawer, which is `drawn` of the way out.
 */
export function drawerAt(t: number): Helped {
  const { opens, shuts } = DRAWER;
  return {
    helping:
      rise(t, ...opens.comes) -
      rise(t, ...opens.goes) +
      rise(t, ...shuts.comes) -
      rise(t, ...shuts.goes),
    drawn: rise(t, ...opens.moves) - rise(t, ...shuts.moves),
  };
}

/** The drawer heard, where it slides open between `before` and `t`. */
export function drawerCues(before: number, t: number): Cued['cues'] {
  const [opensAt] = DRAWER.opens.moves;
  return before < opensAt && t >= opensAt ? [{ cue: 'matchbox' }] : NO_CUES;
}
