/**
 * How the player's hand comes to a small thing, a matchbox above all, and how
 * the thing travels in it; the pinch itself is `world`'s. Places are given as
 * the eye has them, ahead, right and up, in room sides.
 */

export { BOX_OUT, fromEye, inHand, ON_BOX } from './model/boxed';
export { carriedBetween, leading, thingBetween } from './model/carried';
export {
  type Coming,
  comingAxes,
  pinchingHand,
  RAISED_ELBOW,
  SHOULDER,
  touchingHand,
} from './model/coming';
export { labelOf, labelWelcome } from './model/label-of';
export { lookedOver } from './model/viewed';
