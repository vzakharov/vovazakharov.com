/**
<<<<<<< HEAD:src/cube/features/happenings/creatures/index.ts
 * The creatures made of players' drawings: which there are, the drawing and the
 * restroom of each, when it is out of its paper, and which rooms it is in then.
 * What one looks like and does there is the page's `creatures`.
=======
 * The creatures made of players' drawings: which there are, and when each is
 * out of its paper. What one looks like and does is the page's `creatures`,
 * and what stirs in a room by itself is `happenings`.
>>>>>>> origin/creatures:src/cube/features/creatures/index.ts
 */

export { asDrawing } from './model/drawn';
export { homeOf } from './model/home';
export { type Creature, CREATURES } from './model/made';
export { type Climbing, madeOf, type Outing, outingOf } from './model/outing';
export {
  type NightOut,
  type Stay,
  stayAt,
  staysOf,
  strollOf,
} from './model/stays';
export { type StrollAsked, strollIn, type Visit } from './model/stroll';
