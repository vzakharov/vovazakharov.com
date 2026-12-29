import type { Named } from '@/kernel/shared/typings';

import type { PinnedThere } from '@/cube/entities/ledger';

/**
 * A creature, by the drawing it climbs out of: the name of the world that hangs
 * in, the `name` its code goes by, in kebab-case, and what it is, in a sentence.
 */
export type Creature = Named &
  PinnedThere & {
    hangsIn: string;
    whatItIs: string;
  };

/** Every creature there is, in the order they were made. */
export const CREATURES: readonly Creature[] = [
  {
    name: 'dancing-one',
    restroom: '22/35/64',
    pinnedAt: 1_798_190_598_944,
    hangsIn: 'preview',
    whatItIs:
      'A big one in bell-bottoms whom the paper ended before the feet of, and the feet, drawn over its head instead, which dance the night away without it while it tries to learn how, and once a night let it.',
  },
];
