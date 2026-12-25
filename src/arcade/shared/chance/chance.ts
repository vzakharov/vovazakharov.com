import { roll, worldHash } from '@/dice/shared/roll';

const SHARE = roll.uniform(0, 1);

const hashOf = (seed: number) => worldHash(String(seed >>> 0));

// A running game draws thousands of times a second, nearly always by the seed
// it drew by last, and a seed's hash takes longer to make than to ask.
let last = { seed: 0, hash: hashOf(0) };

/**
 * On [0, 1), throw `nth` of the dice of `seed`. A game keeps `nth` in its own
 * state and counts it up, so that whoever copies the state copies its future.
 */
export function chanceAt(seed: number, nth: number): number {
  if (seed !== last.seed) last = { seed, hash: hashOf(seed) };
  return SHARE.decode(last.hash(nth));
}
