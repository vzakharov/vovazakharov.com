/**
 * The creatures made of players' drawings: the drawing and the home of each,
 * and when it is out of its paper and in which rooms. What one looks like and
 * does there is the page's `creatures`; what else stirs is `happenings`.
 */

export { KAREN } from './config/karen';
export { asDrawing } from './model/drawn';
export type { Climber, Kicking, Trailing } from './model/habits';
export { homeOf } from './model/home';
export { type Creature, CREATURES, FISH_IN_SHOES } from './model/made';
export {
  type Climbed,
  type Climbing,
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
