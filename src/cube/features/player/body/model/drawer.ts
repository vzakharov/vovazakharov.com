import type { Drawn } from '@/cube/entities/world';

import { rise } from './ease';

/** Seconds a thing takes up before the eyes. */
export const UP_BY = 0.45;

/** When a thing looked into is shut again and goes, in seconds from when it began to come up. */
export const LOOKED_OVER_BY = 2.9;

/** When the other hand comes to what is drawn out and goes, twice over, and moves it between. */
const DRAWER = {
  opens: { comes: [0.6, 0.95], moves: [1, 1.3], goes: [1.35, 1.65] },
  shuts: { comes: [2, 2.3], moves: [2.35, 2.6], goes: [2.6, LOOKED_OVER_BY] },
} as const;

/** How far another hand is on its way to what is drawn out, and how far out that is, each 0 to 1. */
export type Helped = Drawn & { helping: number };

/**
 * A thing looked into for `t` seconds: the other hand `helping` of the way to
 * its matchbox's drawer or its pen's cap, which is `drawn` of the way out. The
 * hand lets a drawer alone while it is out; a cap, which `isLoose`, it keeps.
 */
export function drawerAt(t: number, isLoose: boolean): Helped {
  const { opens, shuts } = DRAWER;
  const away = isLoose ? 0 : rise(t, ...opens.goes) - rise(t, ...shuts.comes);
  return {
    helping: rise(t, ...opens.comes) - away - rise(t, ...shuts.goes),
    drawn: rise(t, ...opens.moves) - rise(t, ...shuts.moves),
  };
}

/** Whether what is drawn out of a thing looked into comes out between `before` and `t`. */
export function isDrawnBetween(before: number, t: number): boolean {
  const [opensAt] = DRAWER.opens.moves;
  return before < opensAt && t >= opensAt;
}
