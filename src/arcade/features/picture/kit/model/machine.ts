import type { Rolls } from '@/arcade/shared/rolls';
import type { Tongue } from '@/arcade/shared/tongue';
import type { Design, Words } from '@/arcade/entities/game';

/** What a picture of a machine is made for: its game, what is said of it and in what tongue, and its dice. */
export type Machine = {
  design: Design;
  words: Words;
  /** Null for a machine that speaks English. */
  tongue: Tongue | null;
  rolls: Rolls;
};
