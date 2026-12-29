/**
 * How far every place on a world is from the coast: metres along the ground,
 * positive inland, kept on a grid of latitude and longitude. The bends finer
 * than that grid are added by `height`; where the land lies is `world`'s.
 */

export {
  gridFrame,
  type LatLonGrid,
  nodeOf,
  nodePosition,
} from './model/lat-lon';
export {
  sampleSphereField,
  type SignedDistances,
  sphereDistanceField,
  type SphereField,
} from './model/sphere-field';
