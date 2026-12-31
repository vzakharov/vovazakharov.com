/**
 * The two of them: the big one that was drawn, and the feet drawn over it, each
 * as it holds itself at an instant and as that is put together of its lines.
 */

export { type BodyPart, bodyQuads, onBody } from './lib/body';
export { FEET_PIXEL, type FeetPart, feetQuads } from './lib/feet';
export {
  type Body,
  bodyBetween,
  bodyOn,
  type Feet,
  feetBetween,
  feetOn,
  type Grown,
  type Held,
  type Limbs,
  type Mark,
  moved,
  type Pair,
  PIXEL,
  type Scaled,
  type Side,
  strided,
} from './lib/pose';
export { SHEET_FOOT, STANCE_MIDDLE } from './lib/sheet';
