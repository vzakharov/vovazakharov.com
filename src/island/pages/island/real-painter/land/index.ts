/**
 * The real look's ground: its tiles packed for the GPU, the layer that draws
 * them, the numbers its shaders work by. What the ground is made of is the
 * page's own `land`; the water over it is `sea`'s and `rivers`'.
 */

export { LAND_VERTEX, packTile } from './lib/pack-tile';
export { LAND_CONSTANTS } from './ui/land-constants';
export { type GpuMesh, landTiles } from './ui/land-tiles';
