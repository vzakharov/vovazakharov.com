export { colourHeights } from './lib/colour-heights';
export { startTilePool, type TilePool } from './lib/tile-pool';
export type { FilledTile } from './lib/tile-protocol';
export { coastOf, groundOf, SEA_LEVEL, treeGround } from './lib/world-ground';
export { indicesOutside } from './model/piece-indices';
export {
  type Built,
  type Placed,
  STAND_IN_PUSH,
  type TileStore,
  tileStore,
  type TileSurfaces,
} from './ui/tile-store';
export { type TileView, tileView } from './ui/tile-view';
