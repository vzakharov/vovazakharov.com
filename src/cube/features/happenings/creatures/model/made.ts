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

/** Whose it is: which creature's. */
export type OfCreature = { creature: Creature };

/** Every creature there is, in the order they were made. */
export const CREATURES: readonly Creature[] = [
  {
    name: 'sidelong',
    hangsIn: 'preview',
    restroom: '26/57/43',
    pinnedAt: 1_798_197_216_259,
    whatItIs:
      'Six thin legs under a box, its long neck folded into a tied sack so that its grinning face lies on its side: it has only ever seen the world sideways, climbs the wall to have it upright, and once a night gets the knot undone and stands its head up.',
  },
  {
    name: 'dancing-one',
    restroom: '22/35/64',
    pinnedAt: 1_798_190_598_944,
    hangsIn: 'preview',
    whatItIs:
      'A big one in bell-bottoms whom the paper ended before the feet of, and the feet, drawn over its head instead, which dance the night away without it while it tries to learn how, and once a night let it.',
  },
  {
    name: 'cat-in-a-mug',
    restroom: '22/36/25',
    pinnedAt: 1_798_190_325_888,
    hangsIn: 'preview',
    whatItIs:
      'A mug with a cat in it, which it holds by the ear, that fills itself at the basin all night and goes about looking for somebody thirsty.',
  },
];
