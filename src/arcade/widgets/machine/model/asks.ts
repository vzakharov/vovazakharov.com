import type { Found, Slot } from '@/arcade/entities/game';

/** What a machine asks the critic, who works beside the page so that no glass waits for it. */
export type Ask = { key: string } & (
  | { ask: 'find'; slot: Slot }
  /** What a sentence's game is like to play. */
  | { ask: 'judge'; text: string }
);

export type Answer = { key: string } & ({ found: Found } | { failed: string });
