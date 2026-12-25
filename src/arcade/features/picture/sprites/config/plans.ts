import type { Figure } from '@/arcade/entities/game';

import type { Plan } from '../model/growth';
import { GOODS } from './goods';
import { LIVING } from './living';
import { PLACE_PLANS } from './places';
import { THINGS } from './things';

/** How each figure a name asks for is built. */
export const FIGURE_PLANS: Record<Figure, Plan> = {
  ...LIVING,
  ...THINGS,
  ...GOODS,
  ...PLACE_PLANS,
};
