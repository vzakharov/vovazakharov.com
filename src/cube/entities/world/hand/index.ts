/**
 * A hand, a player's own or another body's, and the ways it can be held. Points
 * on it are in centimetres of a whole body, in the hand's own axes; the
 * finished hand is in room sides. The things it holds are `thing`'s.
 */

export { armsHand, armsPinch } from './model/arms-hand';
export { grippingHand, handAxes, type WhichHand } from './model/grip';
export { type Axes, CM, hand, inAxes, padOf, turnedAbout } from './model/hand';
export {
  BALL_AT,
  HAND_LOOSE,
  HAND_PINCH,
  type HandPose,
  heldBetween,
  OVER_BALL,
  PRESSING,
} from './model/hand-shape';
export { loft, type Lofted, type Ring } from './model/loft';
export {
  acrossPinch,
  palmFor,
  PINCH_AT,
  PINCH_AXIS,
  pinched,
  shutAround,
} from './model/pinch';
