import type { Ranged, WithSpeed } from '@/kernel/shared/typings';

/** How a creature strolls: `speed` in room sides a second, and the seconds it stays where it went to. */
export type Strolling = WithSpeed & { stays: Ranged };

/** What a creature is like, night after night. */
export type Habits = {
  /** The seconds it takes to climb out of its drawing at nightfall, and to climb back in before dawn. */
  climbTakes: number;
  /**
   * How many seconds into the climb each line of its drawing leaves the sheet:
   * from then on the creature has that line on itself. One not told of stays
   * on the paper all night.
   */
  leaves: Readonly<Record<string, number>>;
  /** How it goes out into the maze, and the seconds it is about at home before it does and once it is back; null for one that stays at home. */
  strolls: (Strolling & { before: number; after: number }) | null;
};
