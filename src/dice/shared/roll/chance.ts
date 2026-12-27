import { worldHash } from './hash';
import { roll } from './roll';

const SHARE = roll.uniform(0, 1);

const hashOf = (seed: number) => worldHash(String(seed >>> 0));

// A world that throws thousands of times a second throws nearly always by the
// seed it threw by last, and a seed's hash takes longer to make than to ask.
let last = { seed: 0, hash: hashOf(0) };

/**
 * On (0, 1), throw `nth` of the dice of `seed`: for what throws as it goes and
 * has no name for each throw. Whoever keeps `nth` in a state of theirs and
 * counts it up has every copy of the state throw alike.
 */
export function chanceAt(seed: number, nth: number): number {
  if (seed !== last.seed) last = { seed, hash: hashOf(seed) };
  return SHARE.decode(last.hash(nth));
}
