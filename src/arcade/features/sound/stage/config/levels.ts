import type { BoardName, Part } from '../../chip';

/** How loud a part is, and the most it may peak at. */
type Level = { loudShare: number; most: number };

/** The levels of a board whose parts have a channel each: all of them at once stay under a half. */
export const LEVELS: Record<Part, Level> = {
  lead: { loudShare: 0.05, most: 0.13 },
  chord: { loudShare: 0.026, most: 0.08 },
  bass: { loudShare: 0.036, most: 0.13 },
  drums: { loudShare: 0.032, most: 0.1 },
  tone: { loudShare: 0.075, most: 0.13 },
  burst: { loudShare: 0.062, most: 0.11 },
};

/** What a board's levels are multiplied by, for all boards to be as loud: the fewer its channels, the more each has to say and the higher it may peak. */
export const TRIMS: Record<BoardName, Level> = {
  squares: { loudShare: 1.15, most: 1 },
  console: { loudShare: 1.08, most: 1 },
  tables: { loudShare: 1, most: 1 },
  bells: { loudShare: 0.8, most: 1 },
  pair: { loudShare: 1.25, most: 1.4 },
  beeper: { loudShare: 1.3, most: 2 },
  circuits: { loudShare: 1.2, most: 1 },
};
