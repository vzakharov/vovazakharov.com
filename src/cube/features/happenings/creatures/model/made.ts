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
    hangsIn: 'preview',
    restroom: '22/36/25',
    pinnedAt: 1_798_190_325_888,
    name: 'cat-in-a-mug',
    whatItIs:
      'A mug with a cat in it, which it holds by the ear, that fills itself at the basin all night and goes about looking for somebody thirsty.',
  },
];
