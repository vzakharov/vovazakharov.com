/**
 * The clouds at any one point, before a ray crosses them: the weather there,
 * the heaps standing over it, the water the deck holds, and the noise, wind and
 * bindings they are read by. Marching and lighting them is `march`'s; the
 * weather map is baked by `weather`, the noise volumes by `noise`.
 */

export { CLOUDS_BLOCK } from './ui/clouds-block.shader.generated';
export { CLOUDS_DECK } from './ui/clouds-deck.shader.generated';
export { CLOUDS_FIELD } from './ui/clouds-field.shader.generated';
export { CLOUDS_HEAPS } from './ui/clouds-heaps.shader.generated';
export {
  ANCHORED,
  CLOUDS_NUMBERS,
  CROSS_TURN,
  NOISE_SIZES,
  PERIODS,
  WIND,
} from './ui/clouds-numbers';
