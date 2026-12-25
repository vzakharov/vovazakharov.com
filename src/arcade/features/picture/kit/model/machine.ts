import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, Words } from '@/arcade/entities/game';

import type { Glyphs } from '../../type';

/** What a picture of a machine is made for: its game, what is said of it and in what letters, and its dice. */
export type Machine = {
  design: Design;
  words: Words;
  /** Null for Latin letters. */
  glyphs: Glyphs | null;
  rolls: Rolls;
};
