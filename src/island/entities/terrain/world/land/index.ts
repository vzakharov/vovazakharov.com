/**
 * Where a world has land: a sum of waves, stored for the pinned worlds and
 * rolled from the number for the rest; the field it makes, land wherever that
 * is above zero; and the distance to the coast.
 */

export { landmasses, landShare } from './model/land-measure';
export { kneeEnvelope, landSeries } from './model/land-series';
export { OUR_WORLD } from './model/our-world';
export {
  decodePinnedRow,
  encodePinnedRow,
  type PinnedRow,
  pinnedRow,
  pinnedSeries,
} from './model/pinned-row';
export { fieldGrids, fieldOf, openSphereWorld } from './model/sphere-world';
export { LAND_DEGREE, rollWorld } from './model/world-schema';
