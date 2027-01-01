import type { Named } from '@/kernel/shared/typings';

import type { PinnedThere } from '@/cube/entities/ledger';

import { CAT_IN_A_MUG } from '../config/cat-in-a-mug';
import { DANCING_ONE } from '../config/dancing-one';
import {
  CAT_IN_A_MUG_HABITS,
  DANCING_ONE_HABITS,
  NOBODY_IN_IT_HABITS,
  SIDELONG_HABITS,
} from '../config/habits';
import { NOBODY_IN_IT } from '../config/nobody-in-it';
import { SIDELONG } from '../config/sidelong';
import type { Drawn } from './drawn';
import type { Habits } from './habits';
import type { Homed } from './home';

/**
 * A creature: the `name` its code goes by, in kebab-case, the drawing it climbs
 * out of, the restroom a player pinned that in and when, the floor it is at
 * home on elsewhere, its habits, and what the creature is, in a sentence.
 */
export type Creature = Named &
  PinnedThere &
  Homed &
  Habits & {
    lines: Drawn;
    whatItIs: string;
  };

/** Whose it is: which creature's. */
export type OfCreature = { creature: Creature };

/** Every creature there is, in the order they were made. */
export const CREATURES: readonly Creature[] = [
  {
    name: 'sidelong',
    lines: SIDELONG,
    ...SIDELONG_HABITS,
    restroom: '26/57/43',
    homeFloor: 58,
    pinnedAt: 1_798_197_216_259,
    whatItIs:
      'Six thin legs under a box, its long neck folded into a tied sack so that its grinning face lies on its side: it has only ever seen the world sideways, climbs the wall to have it upright, and once a night gets the knot undone and stands its head up.',
  },
  {
    name: 'dancing-one',
    lines: DANCING_ONE,
    ...DANCING_ONE_HABITS,
    restroom: '22/35/64',
    pinnedAt: 1_798_190_598_944,
    whatItIs:
      'A big one in bell-bottoms whom the paper ended before the feet of, and the feet, drawn over its head instead, which dance the night away without it while it tries to learn how, and once a night let it.',
  },
  {
    name: 'cat-in-a-mug',
    lines: CAT_IN_A_MUG,
    ...CAT_IN_A_MUG_HABITS,
    restroom: '22/36/25',
    pinnedAt: 1_798_190_325_888,
    whatItIs:
      'A mug with a cat in it, which it holds by the ear, that fills itself at the basin all night and goes about looking for somebody thirsty.',
  },
  {
    name: 'nobody-in-it',
    lines: NOBODY_IN_IT,
    ...NOBODY_IN_IT_HABITS,
    restroom: '25/7311889/7530304',
    homeFloor: 25,
    pinnedAt: 1_798_730_571_014,
    whatItIs:
      'Glasses, a nose, a beard, lips and eleven hairs on two short legs, a whole disguise whose maker never drew the head: it puts itself on whatever in a room has no face, holds forth as that until it slips off, and goes to look for a head that fits.',
  },
];
