import type { Turned } from '@/kernel/shared/typings';

import { pathHash } from '@/dice/shared/roll';

/**
 * Seconds from one scream's turn to the next one's, and from the fire taking
 * to the first. A scream starts anywhere in its turn that leaves room for the
 * whole of it, so the turns are not heard.
 */
const TURN = 2.7;
const FIRST_CRY = 0.3;

/** A mannequin's turn to scream, and where in it the scream begins. */
export type Cry = Turned & {
  /** Where in the turn's spare time it begins, 0 to 1. */
  late: number;
};

/** The being of `seed`'s own `turn`, the same for everyone who hears it. */
export const cryAt = (seed: number, turn: number): Cry => ({
  turn,
  late:
    turn === 0
      ? 0
      : pathHash(String(seed))(`cry/${String(turn)}/late`) / 2 ** 32,
});

/** The turn it is `seconds` after the fire took. */
export const turnAt = (seconds: number): number =>
  Math.max(0, Math.floor((seconds - FIRST_CRY) / TURN));

/** Seconds after the fire took at which `cry`, `lasts` seconds long, begins. */
export const beginsAt = ({ turn, late }: Cry, lasts: number): number =>
  FIRST_CRY + turn * TURN + late * Math.max(0, TURN - lasts);
