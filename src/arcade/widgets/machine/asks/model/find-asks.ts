import type { WithKey } from '@/kernel/shared/typings';

import type { Slot } from '@/arcade/entities/game';

import type { Known } from '../../holding';

/** What a machine asks the critic, who works beside the page so that no glass waits for it. */
export type Ask = WithKey &
  (
    | { ask: 'find'; slot: Slot }
    /** What a sentence's game is like to play. */
    | { ask: 'judge'; text: string }
  );

export type Answer = WithKey & ({ found: Known } | { failed: string });
