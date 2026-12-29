/**
 * What furniture is built with: boxes, prisms and the like. They take metres in
 * the thing's own frame, x along the wall behind it from its middle, y up from
 * the floor, z out from the wall, and give back pieces in room sides.
 */

export {
  BRUSHED,
  JET,
  LAYER,
  type OnFront,
  painted,
  PLATED,
  PORCELAIN,
  shifted,
} from './lib/finish';
export {
  oneOf,
  type Recipe,
  type Sheet,
  type Tools,
  toolsFor,
  type Varied,
  type Vary,
} from './lib/tools';
