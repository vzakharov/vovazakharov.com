/**
 * The creatures made of players' drawings: which there are, and when each is
 * out of its paper. What one looks like and does is the page's `creatures`,
 * and what stirs in a room by itself is `happenings`.
 */

export { type Creature, CREATURES, type OfCreature } from './model/made';
export {
  CLIMBS,
  madeOf,
  type OffPaper,
  type Outing,
  outingOf,
} from './model/outing';
