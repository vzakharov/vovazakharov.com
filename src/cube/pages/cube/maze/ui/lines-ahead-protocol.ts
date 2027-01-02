import type { GridSquare, RolledMaze } from '@/cube/entities/world';

import type { SquareAsked } from './maze-ahead-protocol';

export type LinesAhead = {
  /** The square the metro's lines by which are wanted, but for those `known`, by number. */
  question: SquareAsked & { known: readonly number[] };
  answer: GridSquare & ReturnType<RolledMaze['servicesToTell']>;
};
