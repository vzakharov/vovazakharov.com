import type { Ranged, WithSpeed } from '@/kernel/shared/typings';

/** How far behind the first of a creature the last of it comes, in room sides. */
export type Trailing = { trails: number };

/** Whether a creature kicks a door open when it is at it, rather than push at it on its way up to it. */
export type Kicking = { kicks?: boolean };

/** How a creature strolls: `speed` in room sides a second, and the seconds it stays where it went to. */
export type Strolling = WithSpeed & {
  stays: Ranged;
  /** The most rooms it goes through to get to the next, that one counted; whatever its night is long enough for where it says none. */
  withinRooms?: number;
};

/** Told of the seconds it takes to climb out of a drawing at nightfall, and to climb back in before dawn. */
export type Climber = { climbTakes: number };

/** What a creature is like, night after night. */
export type Habits = Climber & {
  /**
   * How many seconds into the climb each line of its drawing leaves the sheet:
   * from then on the creature has that line on itself. One not told of stays
   * on the paper all night.
   */
  leaves: Readonly<Record<string, number>>;
  /** How it goes out into the maze, and the seconds it is about at home before it does and once it is back; null for one that stays at home. */
  strolls:
    | (Strolling & Trailing & Kicking & { before: number; after: number })
    | null;
};
