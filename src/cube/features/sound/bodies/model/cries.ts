import type { Turned } from '@/kernel/shared/typings';

import { pathHash } from '@/dice/shared/roll';

/**
 * Seconds from one scream's turn to the next one's, and from the fire taking
 * to the first. A scream starts anywhere in its turn that leaves room for the
 * whole of it, so the turns are not heard.
 */
const TURN = 2.7;
const FIRST_CRY = 0.3;

/** A mannequin's turn to scream: which of its screams, and where in the turn. */
export type Cry = Turned & {
  which: number;
  /** Where in the turn's spare time it begins, 0 to 1. */
  late: number;
};

/**
 * The scream the being of `seed` has for `turn`, of the `count` it has in it.
 * Neighbouring turns draw from two halves of them, and a half is gone through
 * in an order of its own each time round before any of it is heard again.
 * Every draw is the being's own, so everyone hears the same one.
 */
export function cryAt(seed: number, turn: number, count: number): Cry {
  const word = pathHash(String(seed));
  const drawn = (name: string): number =>
    word(`cry/${String(turn)}/${name}`) / 2 ** 32;
  const half = Math.floor(count / 2);
  const even = turn % 2 === 0;
  const pool = even ? count - half : half;
  const nth = Math.floor(turn / 2);
  const round = String(Math.floor(nth / pool));
  const order = Array.from({ length: pool }, (_, cry) => ({
    cry,
    drawn: word(`order/${round}/${String(even)}/${String(cry)}`),
  })).toSorted((a, b) => a.drawn - b.drawn);
  return {
    turn,
    which: 2 * (order[nth % pool]?.cry ?? 0) + (even ? 0 : 1),
    late: turn === 0 ? 0 : drawn('late'),
  };
}

/** The turn it is `seconds` after the fire took. */
export const turnAt = (seconds: number): number =>
  Math.max(0, Math.floor((seconds - FIRST_CRY) / TURN));

/** Seconds after the fire took at which `cry`, `lasts` seconds long, begins. */
export const beginsAt = ({ turn, late }: Cry, lasts: number): number =>
  FIRST_CRY + turn * TURN + late * Math.max(0, TURN - lasts);
