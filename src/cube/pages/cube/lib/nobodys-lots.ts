import { pick } from '@/kernel/shared/lib/collections';

import { UNALTERED } from '@/cube/entities/ledger';
import type { Lots } from '@/cube/entities/world';

/** The rooms nobody has bought: none, and nobody looks at them. */
export const NOBODYS_LOTS: Lots = {
  ...pick(UNALTERED, 'sold'),
  viewer: null,
};
