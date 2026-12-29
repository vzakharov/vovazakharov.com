import type { PinnedThere } from '@/cube/entities/ledger';

/**
 * A creature, by the drawing it climbs out of: the name of the world that hangs
 * in, the `folder` of `creatures/` that is its code, and what it is, in a
 * sentence.
 */
export type Creature = PinnedThere & {
  hangsIn: string;
  folder: string;
  whatItIs: string;
};

/** Every creature there is, in the order they were made. */
export const CREATURES: readonly Creature[] = [];
