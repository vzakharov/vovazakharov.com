/**
 * One square patch of the planet's ground: its place on a cube face, its size
 * in metres, and its mesh, stitched to a coarser neighbour so that no crack
 * shows. Which patches to draw is `quadtree`'s.
 */

export { cubeLevelSpacing, fillCubeTile } from './model/cube-fill';
export {
  type Corner,
  fillStitchedCubeTile,
  type NeighbourLevels,
} from './model/cube-stitch';
export {
  capGap,
  capsApart,
  CUBE_MAX_LEVEL,
  CUBE_MIN_LEVEL,
  cubeTileId,
  cubeTileSide,
  faceLattice,
  type TileCap,
  tileCap,
  tileHolds,
} from './model/cube-tile';
export { SPLIT_RATIO, TILE_GRID, type TileKeyed } from './model/tile';
export { borderLoop, tileBuffers, type TileMesh } from './model/tile-mesh';
