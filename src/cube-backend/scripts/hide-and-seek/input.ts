/** What a player does at one tick of a round, as coarse as it is written down. */
import { shortTurn } from '@/cube/shared/lib/turn';

import type { Running, Steer } from './stride';

/** The ways one may go or look, a full turn of them, so that each is one letter of a round written down. */
export const WAYS = 64;

/** A way to go and one to look, each null for none. */
export type Ways = { go: number | null; look: number | null };

/** The ways of a tick, each one of `WAYS`, whether at a run, and whether a match is struck. */
export type Input = Running & Ways & { strikes: boolean };

export const IDLE: Input = {
  go: null,
  look: null,
  isRunning: false,
  strikes: false,
};

const STEP = (2 * Math.PI) / WAYS;

/**
 * How far off the last way, in steps, a new one is still taken for it, so that
 * a hand between two of them does not fill a round with its trembling. A look
 * is written the coarser: no avenger goes by it.
 */
export const TREMBLES = { go: 0.8, look: 2 } as const;

/** The way of `WAYS` nearest to `angle`, in radians east to south; `was`, the last one, while it is within `keeps`. */
export function wayOf(
  angle: number | null,
  was: number | null,
  keeps: number,
): number | null {
  if (angle === null) return null;
  const isNear =
    was !== null && Math.abs(shortTurn(angle - was * STEP)) < keeps * STEP;
  return isNear ? was : ((Math.round(angle / STEP) % WAYS) + WAYS) % WAYS;
}

export const steerOf = ({ go, look, isRunning }: Input): Steer => ({
  east: go === null ? 0 : Math.cos(go * STEP),
  south: go === null ? 0 : Math.sin(go * STEP),
  isRunning,
  looks: look === null ? null : look * STEP,
});
