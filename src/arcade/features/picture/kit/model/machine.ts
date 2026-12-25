import type { Design } from '@/arcade/entities/game';
import type { Rolls } from '@/arcade/shared/rolls';

import type { Told } from '../../signs';
import type { Tongue } from '../../type';

/** What a picture of a machine is made for: its game, what is said of it and in what tongue, and its dice. */
export type Machine = {
  design: Design;
  words: Told;
  /** Null for a machine that speaks English. */
  tongue: Tongue | null;
  rolls: Rolls;
};
