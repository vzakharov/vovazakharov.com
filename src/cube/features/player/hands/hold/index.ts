/**
 * How a hand takes hold of a small thing, a matchbox above all: the pinch, the
 * way the hand comes to it, and how the thing travels in it. Places are given
 * as the eye has them, ahead, right and up, in room sides.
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
