import type { Named } from '@/kernel/shared/typings';

import type { Genome } from '../../grammar';
import { ANCESTORS } from '../config/ancestors';
import { likenessOf } from '../lib/likeness';

/** The known game nearest to one, and how alike they are, 1 being the same laws. */
export type Kin = Named & { likeness: number };

export function nearestTo(genome: Genome): Kin {
  let nearest: Kin = { name: '', likeness: -1 };
  for (const [name, ancestor] of Object.entries(ANCESTORS)) {
    const likeness = likenessOf(genome, ancestor);
    if (likeness > nearest.likeness) nearest = { name, likeness };
  }
  return nearest;
}
