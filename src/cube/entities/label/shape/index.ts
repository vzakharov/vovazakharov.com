/**
 * The cut-outs a matchbox label is printed from: flat patches of one ink, made,
 * joined, turned and cropped. Places are measured from the label's middle in
 * half its height, along the box and up the print, and angles in radians
 * counter-clockwise. The labels themselves are `print`'s.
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
