import type { Figure } from '@/arcade/entities/game';

import { type Plan, THINGS } from '../../../growth';
import { GOODS } from './goods';
import { LIVING } from './living';
import { PLACE_PLANS } from './places';

/** How each figure a name asks for is built. */
export const FIGURE_PLANS: Record<Figure, Plan> = {
  ...LIVING,
  ...THINGS,
  ...GOODS,
  ...PLACE_PLANS,
};
