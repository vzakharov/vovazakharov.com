/**
 * The sea's surface laid out and lit: a sheet over each tile with water on it,
 * carrying the height of the bed under it, and the sea's sphere wherever
 * nothing else is drawn, with the foam on both. The waves on it are `waves`';
 * how any water is lit, a river's too, is `water`'s.
 */

export { SHEET_BUFFERS, tileSea } from './ui/tile-sea';
export { TILE_SEA } from './ui/tile-sea.shader.generated';
