/**
 * A tree of the real look before it is drawn: its limbs, foliage and crown, the
 * colour and light of its surface, how trees are packed by the block, and how
 * far off each is gone, where the canopy's crowns take over. Drawing it is
 * `near`'s and `canopy`'s; where it stands is `forest`'s.
 */

export {
  blockCentre,
  blocksAround,
  type ByShape,
  cellsOf,
  DRAWN_HEIGHTS,
  goneShareAt,
  INSTANCE_FLOATS,
  type InstanceRange,
  packTrees,
  standingIn,
  tierOf,
  type TreeSpan,
} from './model/tree-blocks';
export {
  type Card,
  type Crown,
  TREE_MATERIALS,
  type TreeSkeleton,
  type Tube,
} from './model/tree-skeleton';
export {
  BLOCK_SLOTS,
  SHAPE_SKELETONS,
  TREE_CONSTANTS,
} from './ui/tree-constants';
export { TREE_LIGHT } from './ui/tree-light.shader.generated';
export { TREE_SURFACE } from './ui/tree-surface.shader.generated';
