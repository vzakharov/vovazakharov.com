import type { Loud } from '../../band';
import type { BoardName, Part } from '../../board';

/** How loud a part is, and the most it may peak at. */
type Level = Loud & { peakCap: number };

/** The levels of a board whose parts have a channel each: all of them at once stay under a half. */
export const LEVELS: Record<Part, Level> = {
  lead: { loudShare: 0.05, peakCap: 0.13 },
  chord: { loudShare: 0.026, peakCap: 0.08 },
  bass: { loudShare: 0.036, peakCap: 0.13 },
  drums: { loudShare: 0.032, peakCap: 0.1 },
  tone: { loudShare: 0.075, peakCap: 0.13 },
  burst: { loudShare: 0.062, peakCap: 0.11 },
};

/** What a board's levels are multiplied by, for all boards to be as loud: the fewer its channels, the more each has to say and the higher it may peak. */
export const TRIMS: Record<BoardName, Level> = {
  squares: { loudShare: 1.15, peakCap: 1 },
  console: { loudShare: 1.08, peakCap: 1 },
  tables: { loudShare: 1, peakCap: 1 },
  bells: { loudShare: 0.8, peakCap: 1 },
  pair: { loudShare: 1.25, peakCap: 1.4 },
  beeper: { loudShare: 1.3, peakCap: 2 },
  circuits: { loudShare: 1.2, peakCap: 1 },
};
