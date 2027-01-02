import type { Emptied } from '@/cube/entities/ledger';

import type { InsideSet } from '../../../start';

/** The rooms a staged frame wants nothing left lying in, or null for the world's own. */
export const stagedEmptiedOf = ({ emptied }: InsideSet): Emptied | null =>
  emptied === undefined
    ? null
    : { taken: new Set(emptied), pens: new Set(emptied) };
