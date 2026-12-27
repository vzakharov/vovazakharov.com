/**
 * One frame of play inside the cube: what a press of the hand would do from
 * where the player looks, and what comes of the frame, shrinking and falling
 * included. What each deed is by itself is `body`'s; out of doors it is
 * `abroad`.
 */

export {
  type Aim,
  aimFor,
  aimOf,
  type Around,
  NONE_AROUND,
  type Pressed,
  type Priceable,
  targetOf,
} from './model/aim';
export { play } from './model/play';
