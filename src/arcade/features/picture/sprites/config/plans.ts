import type { Figure } from '@/arcade/entities/game';

import type { Plan } from '../model/growth';
import { GOODS } from './goods';
import { LIVING } from './living';
import { PLACES } from './places';
import { THINGS } from './things';

/** How each figure a name asks for is built. */
export const PLANS: Record<Figure, Plan> = {
  ...LIVING,
  ...THINGS,
  ...GOODS,
  ...PLACES,
};
