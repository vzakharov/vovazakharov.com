import type { Deeds } from '@/cube/entities/ledger';
import { world } from '@/cube/widgets/session';

import { isLaid } from './maze-ahead';
import { isHeld } from './still-held';

const NONE: Deeds = new Map();

/** What every map of the planted cube reads of the page as it is drawn, besides whose each room is. */
export const MAPPED = {
  isLaid,
  isHeld,
  deeds: (): Deeds => world.told().purse?.deeds ?? NONE,
};
