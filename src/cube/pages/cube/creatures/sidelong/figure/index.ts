/**
 * Sidelong as a solid: the drawing's own lines, each with a depth, held in
 * whatever frame it stands in and as far off its paper as it has come.
 */

export {
  drawnOut,
  type Foot,
  type Footed,
  type Grown,
  HIP_HEIGHT,
  legEnd,
  type Part,
  type Peeling,
  PIXEL_OUT,
  type Reach,
  type WalkingLeg,
} from './lib/body';
export { DRAWN_LEGS, FOOT_OF_IT, PEN_INKS, PICTURE } from './lib/drawn';
export {
  type Frame,
  type Held,
  heldOver,
  midway,
  turnedFrame,
} from './lib/frame';
export type { Bearing } from './lib/head';
