/**
 * The open sea's waves, before any shore: swell and local wind summed into one
 * spectrum, laid out as repeating tiles of height and slope. How the water
 * looks is `seaface`; the ordered train that reaches the beach is `swell`.
 */

export { amplitudesOf, bin, CASCADES, CHOP, TILE } from './cascade';
export { SWELL_DIES_OVER, TRAIN_ENDS } from './sea-shore-numbers';
export { SEAS, UNSEEN_SPREAD } from './sea-state';
export { RINGS, SEA_TABLES, SPOKES } from './sea-tables';
export { createWaveField } from './sea-wave-field';
