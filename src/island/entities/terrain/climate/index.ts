/**
 * A world's climate: warmth and rain worked out once for the whole planet from
 * where its land and mountains lie, then read at any place and height, with the
 * biome that grows there. The winds and belts that every world shares are
 * `circulation`'s.
 */

export { type Biome, BIOMES, type Climate, climateAt } from './point';
export { buildClimate } from './solve';
