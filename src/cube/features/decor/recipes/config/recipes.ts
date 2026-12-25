import type { Thing } from '@/cube/shared/lib/thing';

<<<<<<<< HEAD:src/cube/features/decor/recipes/config/recipes.ts
import { CABINETS } from '../../cabinet';
========
>>>>>>>> origin/main:src/cube/features/decor/things/config/recipes.ts
import type { Recipe } from '../../tools';
import { CLUTTER } from './clutter';
import { FITTINGS } from './fittings';
import { DOMESTIC } from './home';
import { LEISURE } from './leisure';
import { OFFICE } from './office';
import { WORKS } from './works';

export const RECIPES: Readonly<Record<Thing, Recipe>> = {
  ...OFFICE,
  ...FITTINGS,
  ...CLUTTER,
  ...DOMESTIC,
  ...LEISURE,
  ...WORKS,
  ...CABINETS,
};
