/**
 * The noise the three.js looks' ground is broken up by, its octaves named for
 * what the eye reads in them, from a country down to a grain, and the ways a
 * material is mixed from them: edges, patches, mottling. What each band of
 * ground is made of is `bands`'; the octaves' sizes are the page's own
 * `land`'s.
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
