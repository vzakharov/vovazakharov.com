/**
 * A world by its number: 0 is Earth, 1 is our island, and every other is
 * rolled. It says where the land lies; how high it stands is `height`'s. The
 * `world` in `nature` has no land of its own, only what a scene must say about
 * one.
 */

export { type RingGrid } from './grid';
export {
  decodePinnedRow,
  encodePinnedRow,
  fieldGrids,
  fieldOf,
  kneeEnvelope,
  LAND_DEGREE,
  landmasses,
  landSeries,
  landShare,
  openSphereWorld,
  OUR_WORLD,
  type PinnedRow,
  pinnedRow,
  pinnedSeries,
  rollWorld,
} from './land';
export {
  analyze,
  harmonicSlot,
  type SphereTransform,
  sphereTransform,
  synthesize,
} from './spectrum';
