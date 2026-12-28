/**
 * What the three.js clouds are worked out with: noise in waves, cells and
 * puffs, with how much of a wave an eye that far off tells apart, and where a
 * ray from the eye meets the heights clouds lie at. What cloud stands where is
 * `march`'s; the shift that tells one world's noise from another's is
 * `lattice`'s.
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
