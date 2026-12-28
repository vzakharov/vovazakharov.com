/**
 * The ground before any river: hills, mountains, dunes and the sea floor, in
 * metres above the sea, and where the shore is sand or bare rock. The land with
 * its valleys cut is `river`'s.
 */

export { type CoastDistance, detailedCoast } from './model/coast-detail';
export {
  cutSpread,
  groundSpread,
  heightAtSphere,
  sandAtSphere,
  shoreAtSphere,
} from './model/height-sphere';
export { HIGHEST_GROUND, LOWEST_GROUND } from './model/relief-numbers';
export { noiseSalt, valueNoise3 } from './model/value-noise';
