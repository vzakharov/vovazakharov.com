/**
 * The forest as it grows, before anyone draws it: where trees cover the ground,
 * and where each one stands, with the bushes, dune grass and fallen logs among
 * them. The same spot grows the same plant on every visit. How they look is up
 * to each painter's `trees`.
 */

export {
  coniferShare,
  type Seeded,
  stature,
  tileCover,
  tileShore,
  TREELINE,
} from './model/forest-cover';
export { FLOOR_COVER, floorIn } from './model/forest-floor';
export {
  cellKey,
  cellsAround,
  FINEST_LEVEL,
  type Slope,
  slopeAt,
  tangentsAt,
  tierCell,
  tierReach,
  type Tree,
  TREE_KINDS,
  TREE_TIERS,
  type TreeGround,
  type TreeKind,
  treesIn,
} from './model/tree-placing';
export { undergrowthIn } from './model/undergrowth';
