/**
 * A field over the whole planet as a sum of waves, spherical harmonics from
 * broad to fine: from the size of each wave to the field's values on `grid`,
 * and back.
 */

export {
  analyze,
  harmonicSlot,
  type SphereTransform,
  sphereTransform,
  synthesize,
} from './model/sphere-series';
