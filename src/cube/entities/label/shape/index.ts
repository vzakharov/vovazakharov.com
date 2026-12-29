/**
 * The cut-outs a matchbox label is printed from. Places are in halves of the
 * label's height from its middle, along the box and up the print; angles in
 * radians, counter-clockwise. The labels themselves are `print`'s.
 */

export { type Dice, oneOf, whole } from './model/dice';
export {
  areaOf,
  band,
  counted,
  cropped,
  disc,
  HALF_TURN,
  lens,
  ngon,
  polar,
  rect,
  rule,
  set,
  type Shape,
  stroke,
} from './model/shapes';
