/**
 * What the three.js clouds are worked out with: their noise, and where a ray
 * from the eye meets the heights they lie at. What cloud stands where is
 * `march`'s; the lattices the noise is read off are `lattice`'s.
 */

export {
  edgeOf,
  type F,
  noise,
  puffs,
  seenTo,
  toldFrom,
  turnedTo,
  type V,
} from './ui/cloud-noise';
export {
  type CloudRays,
  cloudRays,
  type EyeFrame,
  type Stretch,
} from './ui/cloud-rays';
