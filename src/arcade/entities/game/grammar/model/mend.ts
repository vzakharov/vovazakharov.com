import type { Rolls } from '@/arcade/shared/rolls';

import type { Genome } from '../config/genes';
import { complete, type Said } from './invent';

/** How many genes are taken out of a sentence at most, past which it says too little to be the same one. */
const TAKEN = 8;

const without = <T extends string>(
  genes: readonly T[] | null,
  gene: string,
): T[] | null => genes?.filter((one) => one !== gene) ?? null;

/**
 * `said` made into a whole game even where some of it does not fit together:
 * what stands in the way is taken out, and the dice say what is missing. Null
 * where that comes to nothing.
 */
export function mended(said: Said, rolls: Rolls): Genome | null {
  let now = said;
  for (let taken = 0; taken <= TAKEN; taken += 1) {
    const whole = complete(now, rolls);
    if ('aim' in whole) return whole;
    const { gene } = whole;
    now = {
      ...now,
      chain: without(now.chain, gene),
      perils: without(now.perils, gene),
      twists: without(now.twists, gene),
      control: now.control === gene ? null : now.control,
      plan: now.plan === gene ? null : now.plan,
    };
    // It is stuck between two genes that each fit alone.
    if (gene === '') now = { ...now, control: null, plan: null };
  }
  return null;
}
