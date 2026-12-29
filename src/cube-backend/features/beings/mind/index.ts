/**
 * What a being decides to do next: run for water, go after its player, hide
 * from them, keep out of a room they bought, or go home. The walking is
 * `course`'s, and the choice of a portal is `jumps`'.
 */

export {
  arrived,
  chosen,
  gaitOf,
  homing,
  type Knowing,
  rollsOf,
  type WithSeen,
} from './model/brain';
export { hidersOf, isToMove } from './model/hiding';
export { isTrespassing } from './model/refuge';
