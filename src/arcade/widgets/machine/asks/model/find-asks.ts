import type { WithKey } from '@/kernel/shared/typings';

import type { Slot } from '@/arcade/entities/game';

import type { Known } from '../../holding';

/** What a machine asks the critic, who works beside the page so that no glass waits for it. */
export type Sought = WithKey &
  (
    | { ask: 'find'; slot: Slot }
    /** What a sentence's game is like to play. */
    | { ask: 'judge'; text: string }
  );

/** The same, or whether the browser has kept what was found of a machine before. */
export type Ask = Sought | (WithKey & { ask: 'recall' });

/** Which machines the critic is to see to, the first of them first, and none but these. */
export type Order = { order: readonly string[] };

/** What was found; null for nothing kept, which only a recall is answered with. */
export type Answer = WithKey & ({ found: Known | null } | { failed: string });
