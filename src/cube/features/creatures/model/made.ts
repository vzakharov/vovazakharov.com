import type { Named, Titled, WithLede } from '@/kernel/shared/typings';

import type { PinnedThere } from '@/cube/entities/ledger';

import { CAT_IN_A_MUG } from '../config/cat-in-a-mug';
import { DANCING_ONE } from '../config/dancing-one';
import { FISH_OUTLINED } from '../config/fish-in-shoes';
import { FISH_FILLED_IN } from '../config/fish-in-shoes-filled';
import {
  CAT_IN_A_MUG_HABITS,
  DANCING_ONE_HABITS,
  FISH_IN_SHOES_HABITS,
  JARREN_HABITS,
  NOBODY_IN_IT_HABITS,
  SIDELONG_HABITS,
} from '../config/habits';
import { JARREN } from '../config/jarren';
import { NOBODY_IN_IT } from '../config/nobody-in-it';
import { SIDELONG } from '../config/sidelong';
import type { Drawn } from './drawn';
import type { Habits } from './habits';
import type { Homed } from './home';

/**
 * A creature: the `name` its code goes by, in kebab-case, the drawing it climbs
 * out of, the restroom a player pinned that in and when, its habits, and what the
 * creature is, in a sentence, for whoever makes the next one. Its card has the
 * rest: what it is called, a few words under that, and a lede, which gives away
 * nothing worth going to see. `drawnBy` is the name its player goes by, where
 * the live site has no receipt of theirs to tell it, the drawing having been
 * pinned in another world.
 */
export type Creature = Named &
  Titled &
  WithLede &
  PinnedThere &
  Homed &
  Habits & {
    lines: Drawn;
    whatItIs: string;
    byline: string;
    drawnBy?: string;
  };

/** Whose it is: which creature's. */
export type OfCreature = { creature: Creature };

/** What `fish-in-shoes` climbs out of, in the order it was drawn. */
export const FISH_IN_SHOES = { ...FISH_OUTLINED, ...FISH_FILLED_IN };

/** Every creature there is, in the order they were made. */
export const CREATURES: readonly Creature[] = [
  {
    name: 'sidelong',
    lines: SIDELONG,
    ...SIDELONG_HABITS,
    restroom: '26/57/43',
    hangsAt: '58/17949970610933402/2933603431434178',
    drawnBy: 'Foc Muqwib',
    pinnedAt: 1_798_197_216_259,
    whatItIs:
      'Six thin legs under a box, its long neck folded into a tied sack so that its grinning face lies on its side: it has only ever seen the world sideways, climbs the wall to have it upright, and once a night gets the knot undone and stands its head up.',
    title: 'Sidelong',
    byline: 'Has only ever seen the world sideways',
    lede: 'Six thin legs under a box, and a long neck folded into a tied sack, so that its grin lies on its side. It does know one way to see a room upright, so look up.',
  },
  {
    name: 'dancing-one',
    lines: DANCING_ONE,
    ...DANCING_ONE_HABITS,
    restroom: '22/35/64',
    hangsAt: '38/71546711872/122434770197',
    drawnBy: 'Foc Muqwib',
    pinnedAt: 1_798_190_598_944,
    whatItIs:
      'A big one in bell-bottoms whom the paper ended before the feet of, and the feet, drawn over its head instead, which dance the night away without it while it tries to learn how, and once a night let it.',
    title: 'The dancing one',
    byline: 'So far, only its feet are',
    lede: 'There was no room left on the paper for its feet, so they were drawn over its head. They turned out to be the talented ones.',
  },
  {
    name: 'cat-in-a-mug',
    lines: CAT_IN_A_MUG,
    ...CAT_IN_A_MUG_HABITS,
    restroom: '22/36/25',
    hangsAt: '21/875618/836929',
    drawnBy: 'Foc Muqwib',
    pinnedAt: 1_798_190_325_888,
    whatItIs:
      'A mug with a cat in it, which it holds by the ear, that fills itself at the basin all night and goes about looking for somebody thirsty.',
    title: 'Refill',
    byline: 'Half cat, half full',
    lede: 'A mug with a cat in it, which it holds by the ear. It goes about all night looking for somebody thirsty. The cat would rather be dry.',
  },
  {
    name: 'nobody-in-it',
    lines: NOBODY_IN_IT,
    ...NOBODY_IN_IT_HABITS,
    restroom: '25/7311889/7530304',
    pinnedAt: 1_798_730_571_014,
    whatItIs:
      'Glasses, a nose, a beard, lips and eleven hairs on two short legs, a whole disguise whose maker never drew the head: it puts itself on whatever in a room has no face, holds forth as that until it slips off, and goes to look for a head that fits.',
    title: 'Nobody',
    byline: 'Disguise seeks head',
    lede: 'Glasses, a nose, a beard, lips and eleven hairs, and no head drawn for them to go on. It is trying on whatever it can find.',
  },
  {
    name: 'jarren',
    lines: JARREN,
    ...JARREN_HABITS,
    restroom: '14/5438/4282',
    pinnedAt: 1_798_729_515_742,
    whatItIs:
      'A furious woman with no body between her neck and her trousers, who has been kept waiting and says so all night, every word of it going up like a question: she turns about on two huge trainers that point apart like a pair of compasses, taps a toe at one thing after another until her patience runs out, kicks it, and leaves her tick on it.',
    title: 'Jarren',
    byline: 'Has been waiting long enough',
    lede: 'A furious face, two enormous trainers and no body to speak of in between. She gives everything a fair chance to hurry up.',
  },
  {
    name: 'fish-in-shoes',
    lines: FISH_IN_SHOES,
    ...FISH_IN_SHOES_HABITS,
    restroom: '32/188901643/337147660',
    pinnedAt: 1_798_823_927_952,
    whatItIs:
      'A glum fish that has to go on foot, with both its eyes on one side and all the water it has in its laced-up shoes: it trudges through one room after another, and wherever it stays a while it tries the air with a toe, lets the water out until the room is full of it, and swims.',
    title: 'Sole',
    byline: 'A fish that has to go on foot',
    lede: 'Both its eyes are on one side, and all the water it has is in its laced-up shoes. It trudges through one room after another, and now and then stops to try the air with a toe.',
  },
];
