/**
 * How a hand takes hold of a small thing, a matchbox above all: the pinch, the
 * way the hand comes to it, and how the thing travels in it. Places are given
 * as the eye has them, ahead, right and up, in room sides.
 */

export { BOX_OUT, fromEye, inHand, MATCH_GRIP, ON_BOX } from './model/boxed';
export { carriedBetween, leading, thingBetween } from './model/carried';
export { labelOf, labelWelcome } from './model/label-of';
export {
  acrossPinch,
  type Coming,
  comingAxes,
  palmFor,
  PINCH_AXIS,
  pinchingHand,
  RAISED_ELBOW,
  SHOULDER,
  shutAround,
  touchingHand,
} from './model/pinch';
export { lookedOver } from './model/viewed';
