/**
 * The noise the three.js looks' ground is broken up by, and the ways a material
 * is mixed from it. What each band of ground is made of is `bands`'; the sizes
 * of the noise's octaves are the page's own `land`'s.
 */

export {
  type Band,
  COUNTRY,
  DISTRICT,
  FIELD,
  GRAIN,
  type Ground,
  HAND,
  HILL,
  mixerOf,
  paint,
  type Parts,
  PATCH,
  type Ragged,
  REGION,
  SLOPE,
  STEP,
} from './ui/land-mix';
export {
  ABSENT,
  type Following,
  landNoise,
  noiseAt,
  type OctaveNoise,
  QUIET,
} from './ui/land-noise';
