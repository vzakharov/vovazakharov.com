/**
 * What the ground is made of, for every look to shade: its colours by height,
 * the climate belts laid over them, and the lattices its grain is drawn from,
 * shifted so that no two worlds match. The ground's shape is `terrain`'s, and
 * the shading each painter's own `land`.
 */

export {
  bakeBelts,
  BELT_LAYERS,
  type BeltTable,
  TEMPERATE,
} from './lib/climate-belts';
export {
  BAND_HEIGHTS,
  GROUND_STOPS,
  LAND_PALETTE,
  linearOf,
  type Rgb,
  SEA_COLOUR,
  SHORE_TOP,
} from './lib/land-colour';
export {
  anchorOf,
  LAND_OCTAVES,
  type LandOctave,
  LATTICE_WRAP,
  PLAIN_OCTAVES,
  ripplePhaseOf,
  SAND_RIPPLE,
} from './lib/land-octaves';
export { latticeShift } from './lib/lattice-shift';
