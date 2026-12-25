import type { BoardName, Part } from '../../chip';

/** How loud a part is, and the most it may peak at. */
type Level = { loudness: number; most: number };

/** The levels of a board whose parts have a channel each: all of them at once stay under a half. */
export const LEVELS: Record<Part, Level> = {
  lead: { loudness: 0.05, most: 0.13 },
  chord: { loudness: 0.026, most: 0.08 },
  bass: { loudness: 0.036, most: 0.13 },
  drums: { loudness: 0.032, most: 0.1 },
  tone: { loudness: 0.075, most: 0.13 },
  burst: { loudness: 0.062, most: 0.11 },
};

/** What a board's levels are multiplied by, for all boards to be as loud: the fewer its channels, the more each has to say and the higher it may peak. */
export const TRIMS: Record<BoardName, Level> = {
  squares: { loudness: 1.15, most: 1 },
  console: { loudness: 1.08, most: 1 },
  tables: { loudness: 1, most: 1 },
  bells: { loudness: 0.8, most: 1 },
  pair: { loudness: 1.25, most: 1.4 },
  beeper: { loudness: 1.3, most: 2 },
  circuits: { loudness: 1.2, most: 1 },
};
