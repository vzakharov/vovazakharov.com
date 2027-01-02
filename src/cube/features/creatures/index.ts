/**
 * The creatures made of players' drawings: the drawing and the home of each,
 * when it is out of its paper and in which rooms, and the link to it. What one
 * looks like and does there is the page's `creatures`.
 */

export { JARREN } from './config/jarren';
export { creatureInFragment, creatureLink } from './lib/creature-link';
export { asDrawing } from './model/drawn';
export type { Climber, Kicking, Trailing } from './model/habits';
export { homeOf } from './model/home';
<<<<<<< HEAD
export { type Creature, CREATURES, type OfCreature } from './model/made';
=======
>>>>>>> origin/main
export {
  type Creature,
  CREATURES,
  FISH_IN_SHOES,
  type OfCreature,
} from './model/made';
export { nextNightOf, visitsOf } from './model/night';
export {
  type Climbed,
  type Climbing,
  hungIn,
  type IntoNight,
  madeOf,
  type Outing,
  outingOf,
} from './model/outing';
export {
  begunBy,
  type Lasting,
  type NightOut,
  type Stay,
  stayAt,
  staysAsTold,
  staysOf,
  type Strolled,
  strollOf,
} from './model/stays';
export { type StrollAsked, strollIn, type Visit } from './model/stroll';
export { strayedTo } from './model/whereabouts';
