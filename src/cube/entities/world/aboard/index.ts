/**
 * Trains with bodies about them: what of a carriage is in the way, what there
 * is to stand on in it, and where in it somebody rides.
 */

export { besideCoaches, shutIn } from './model/alongside';
export {
  type Barrier,
  barriersRound,
  carriageOf,
  type Coach,
  coachesOf,
  doorsAjar,
  isOpen as isCoachOpen,
  type WithAjar,
} from './model/coach';
export { aboardAt, carriedBy, seatIn } from './model/riding';
export { type Stride, strideOf } from './model/stride';
export { type Sway, swayOf, thrownBy } from './model/sway';
