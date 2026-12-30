/**
 * The creatures made of players' drawings: which there are, the drawing and the
 * restroom of each, and when it is out of its paper. What one looks like and
 * does is the page's `creatures`.
 */

export { asDrawing } from './model/drawn';
export { homeOf } from './model/home';
export { type Creature, CREATURES } from './model/made';
export {
  CLIMBS,
  madeOf,
  type OffPaper,
  type Outing,
  outingOf,
} from './model/outing';
