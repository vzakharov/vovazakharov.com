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
export const CREATURES: readonly Creature[] = [];
