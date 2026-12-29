/**
 * A numbered world's land, the same each time: its coast, climate, rivers and
 * height, and the tiles that make a mesh of it. Places are directions from the
 * planet's centre; heights are metres above the sea.
 */

export {
  type Biome,
  BIOMES,
  buildClimate,
  type Climate,
  climateAt,
} from './climate';
export {
  sampleSphereField,
  type SignedDistances,
  type SphereField,
} from './coast-field';
export {
  buildDrainage,
  cellAt,
  cellCentre,
  cellCount,
  cellEdge,
  cellGrounds,
  cellPoint,
  channelDepth,
  course,
  deltaArms,
  floodOf,
  lakes,
  lakeShown,
  lakeWaterAt,
  NOWHERE,
  type Reach,
  reaches,
  type RiverNetwork,
  riverWidth,
  SECONDS_A_YEAR,
  STATION,
  waterAt,
  worldBends,
} from './drainage';
export {
  type CoastDistance,
  detailedCoast,
  heightAtSphere,
  noiseSalt,
  sandAtSphere,
  shoreAtSphere,
  valueNoise3,
} from './height';
export {
  cubeDetailCut,
  type Filled,
  frustumOf,
  neighbourLevels,
  selectCubeTiles,
} from './quadtree';
export { landHeight, worldRivers } from './river';
export {
  borderLoop,
  capGap,
  CUBE_MIN_LEVEL,
  cubeTileId,
  fillCubeTile,
  fillStitchedCubeTile,
  type NeighbourLevels,
  TILE_GRID,
  tileBuffers,
  tileCap,
  tileHolds,
  type TileKeyed,
  type TileMesh,
} from './tile';
export {
  analyze,
  decodePinnedRow,
  encodePinnedRow,
  fieldGrids,
  fieldOf,
  harmonicSlot,
  kneeEnvelope,
  LAND_DEGREE,
  landmasses,
  landSeries,
  landShare,
  openSphereWorld,
  OUR_WORLD,
  type PinnedRow,
  pinnedRow,
  pinnedSeries,
  type RingGrid,
  rollWorld,
  type SphereTransform,
  sphereTransform,
  synthesize,
} from './world';
