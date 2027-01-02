/**
 * The strokes of the drawing, and what any part is made of them with: flat
 * patches, hulls and tubes, in the sheet's own units.
 */

export {
  dense,
  type Dot,
  FISH_PENS,
  GROUND,
  LEGS_ROOT,
  type Line,
  lineDrawn,
  type LineName,
  MARKER_HALF,
  PEN_HALF,
  spanAt,
} from './lib/drawn';
export { along, type Cut, type Hull, hullOf } from './lib/hull';
export {
  dabbed,
  type Patch,
  type Placing,
  shownAs,
  type Side,
  stretches,
  turnedOut,
} from './lib/patch';
export { tube } from './lib/tube';
